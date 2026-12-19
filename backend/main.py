import base64
import json
import os
import re
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Dict, List, Optional

from dotenv import load_dotenv

# Load environment variables from backend/.env before importing auth/db
load_dotenv(Path(__file__).resolve().parent / ".env")

import httpx
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from auth import (
    clear_auth_cookie,
    create_access_token,
    decode_token,
    extract_token,
    get_current_user,
    hash_password,
    set_auth_cookie,
    verify_password,
)
from db import (
    SessionAccessError,
    add_message,
    create_user,
    delete_session,
    ensure_session,
    get_recent_context,
    get_session_with_messages,
    get_user_by_email,
    init_db,
    list_sessions,
    revoke_token,
    set_message_reaction,
)

# PDF extraction
try:
    import pymupdf  # PyMuPDF
    PDF_SUPPORT = True
except ImportError:
    PDF_SUPPORT = False


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="StudyAI — Student AI Assistant API", lifespan=lifespan)

_cors_origins_env = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:8080,http://127.0.0.1:8080,http://localhost:5173,http://127.0.0.1:5173",
)
CORS_ORIGINS = [o.strip() for o in _cors_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Session-Id"],
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_BASE_URL = "https://api.groq.com/openai/v1"

# Models (configurable via backend/.env)
TEXT_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
VISION_MODEL = os.getenv("GROQ_VISION_MODEL", "qwen/qwen3.8-27b")

SYSTEM_PROMPT = """You are an expert Student AI Assistant. You help students:
- Understand complex topics simply and clearly
- Analyze documents, PDFs, and images they upload
- Answer questions about course material
- Explain concepts step-by-step
- Help with assignments and research

When analyzing uploaded files:
- For PDFs: summarize key points, answer questions about the content
- For images: describe what you see and answer questions about it
- Always be encouraging, educational, and thorough

Use clean markdown formatting (headings, lists, tables, code blocks) in your responses."""

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def _format_groq_error(response: httpx.Response) -> str:
    """Read an error body from Groq and return a user-friendly message."""
    body = await response.aread()
    try:
        data = json.loads(body.decode("utf-8", errors="replace"))
        err = data.get("error")
        if isinstance(err, dict):
            return err.get("message") or str(err)
        if err:
            return str(err)
    except Exception:
        pass
    text = body.decode("utf-8", errors="replace").strip()
    return text or response.reason_phrase or "Unknown error"


async def _stream_groq(
    messages: List[Dict],
    model: str,
    session_id: str,
    user_id: str,
    timeout: int = 60,
):
    """
    Stream SSE content deltas from Groq, surfacing HTTP/stream errors clearly,
    and persist the completed assistant message to SQLite for the user's session.
    """
    yield f"data: {json.dumps({'session_id': session_id})}\n\n"
    collected: List[str] = []
    had_error = False

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            async with client.stream(
                "POST",
                f"{GROQ_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "stream": True,
                    "temperature": 0.7,
                    "max_tokens": 2048,
                },
            ) as response:
                if response.status_code != 200:
                    had_error = True
                    err_msg = await _format_groq_error(response)
                    print(f"[Groq API error {response.status_code}] model={model}: {err_msg}")
                    yield f"data: {json.dumps({'content': f'**API Error ({response.status_code}):** {err_msg}'})}\n\n"
                    yield "data: [DONE]\n\n"
                    return

                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data = line[6:]
                        if data == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data)
                            delta = chunk["choices"][0]["delta"].get("content", "")
                            if delta:
                                collected.append(delta)
                                yield f"data: {json.dumps({'content': delta})}\n\n"
                        except Exception:
                            continue
    except Exception as exc:
        had_error = True
        print(f"[Groq stream exception] model={model}: {exc}")
        yield f"data: {json.dumps({'content': f'**Stream Error:** {exc}'})}\n\n"
    finally:
        full_reply = "".join(collected).strip()
        if full_reply and not had_error:
            try:
                add_message(
                    session_id=session_id,
                    user_id=user_id,
                    role="assistant",
                    content=full_reply,
                )
            except Exception as db_exc:
                print(f"[DB] Failed to save assistant message: {db_exc}")
        yield "data: [DONE]\n\n"


def extract_pdf_text(file_bytes: bytes) -> str:
    """Extract text from PDF bytes using PyMuPDF."""
    if not PDF_SUPPORT:
        return "[PDF extraction not available - install PyMuPDF: pip install pymupdf]"

    try:
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
        text_parts = []
        for page_num, page in enumerate(doc, 1):
            text = page.get_text()
            if text.strip():
                text_parts.append(f"--- Page {page_num} ---\n{text.strip()}")
        doc.close()

        if not text_parts:
            return "[PDF appears to contain only images or no extractable text]"

        full_text = "\n\n".join(text_parts)
        if len(full_text) > 12000:
            full_text = full_text[:12000] + "\n\n[... document truncated for length ...]"
        return full_text
    except Exception as e:
        return f"[Error extracting PDF: {str(e)}]"


def _build_system_prompt(file_name: Optional[str], file_context: Optional[str]) -> str:
    if file_context:
        label = file_name or "attached document"
        return (
            f"{SYSTEM_PROMPT}\n\n"
            f"The student has attached the following document in this session ({label}). "
            f"Use it to answer follow-up questions accurately:\n\n{file_context}"
        )
    return SYSTEM_PROMPT


# ---------------------------------------------------------------------------
# Request / Response Models
# ---------------------------------------------------------------------------

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)


class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: Optional[List[Message]] = None
    message: Optional[str] = None
    session_id: Optional[str] = None
    stream: bool = True


class ReactionRequest(BaseModel):
    reaction: Optional[str] = None  # "up" | "down" | null


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "pdf_support": PDF_SUPPORT,
        "text_model": TEXT_MODEL,
        "vision_model": VISION_MODEL,
    }


# ---------------------------------------------------------------------------
# Authentication Endpoints
# ---------------------------------------------------------------------------

@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, response: Response):
    clean_name = payload.name.strip()
    clean_email = payload.email.strip().lower()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Name is required.")
    if not EMAIL_RE.match(clean_email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    if get_user_by_email(clean_email):
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    password_hash = hash_password(payload.password)
    user = create_user(clean_name, clean_email, password_hash)
    token, _jti, _exp = create_access_token(user["id"], user["email"])
    set_auth_cookie(response, token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@app.post("/auth/login")
async def login(payload: LoginRequest, response: Response):
    clean_email = payload.email.strip().lower()
    record = get_user_by_email(clean_email)
    if not record or not verify_password(payload.password, record["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user = {
        "id": record["id"],
        "name": record["name"],
        "email": record["email"],
        "createdAt": record["createdAt"],
    }
    token, _jti, _exp = create_access_token(user["id"], user["email"])
    set_auth_cookie(response, token)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@app.post("/auth/logout")
async def logout(request: Request, response: Response):
    token = extract_token(request)
    if token:
        try:
            payload = decode_token(token)
            jti = payload.get("jti")
            exp = payload.get("exp")
            if jti and exp:
                revoke_token(jti, int(exp))
        except HTTPException:
            # Already expired/invalid — still clear cookie cleanly
            pass
    clear_auth_cookie(response)
    return {"message": "Signed out successfully."}


@app.get("/auth/me")
async def auth_me(current_user: Dict = Depends(get_current_user)):
    return {"user": current_user}


# ---------------------------------------------------------------------------
# Session & Memory Endpoints (strictly isolated per authenticated user)
# ---------------------------------------------------------------------------

@app.get("/sessions")
async def get_user_sessions(current_user: Dict = Depends(get_current_user)):
    return {"sessions": list_sessions(current_user["id"])}


@app.get("/sessions/{session_id}")
async def get_user_session(session_id: str, current_user: Dict = Depends(get_current_user)):
    session = get_session_with_messages(session_id, current_user["id"])
    if not session:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {"session": session}


@app.delete("/sessions/{session_id}")
async def remove_user_session(session_id: str, current_user: Dict = Depends(get_current_user)):
    deleted = delete_session(session_id, current_user["id"])
    if not deleted:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {"message": "Session deleted."}


@app.patch("/sessions/{session_id}/messages/{message_id}/reaction")
async def update_reaction(
    session_id: str,
    message_id: str,
    payload: ReactionRequest,
    current_user: Dict = Depends(get_current_user),
):
    try:
        updated = set_message_reaction(session_id, message_id, current_user["id"], payload.reaction)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if not updated:
        raise HTTPException(status_code=404, detail="Message not found.")
    return {"ok": True}


# ---------------------------------------------------------------------------
# Chat Endpoints (protected + persistent per-user conversational memory)
# ---------------------------------------------------------------------------

@app.post("/chat")
async def chat(
    request: ChatRequest,
    current_user: Dict = Depends(get_current_user),
):
    """Text streaming chat endpoint backed by persistent per-user session memory."""
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured")

    # Determine latest user message from either `message` or `messages`
    user_text = ""
    if request.message and request.message.strip():
        user_text = request.message.strip()
    elif request.messages:
        last_user = next((m for m in reversed(request.messages) if m.role == "user"), None)
        if last_user and last_user.content.strip():
            user_text = last_user.content.strip()

    if not user_text:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    session_id = (request.session_id or "").strip() or uuid.uuid4().hex
    user_id = current_user["id"]

    try:
        session = ensure_session(session_id=session_id, user_id=user_id, title=user_text[:60])
    except SessionAccessError as exc:
        raise HTTPException(status_code=403, detail=str(exc))

    # Persist user message first so context retrieval includes the full ordered history
    add_message(session_id=session_id, user_id=user_id, role="user", content=user_text)

    # Retrieve bounded recent conversation context strictly for this user + session
    recent_history = get_recent_context(session_id=session_id, user_id=user_id)
    system_prompt = _build_system_prompt(session.get("fileName"), session.get("fileContext"))
    api_messages = [{"role": "system", "content": system_prompt}, *recent_history]

    return StreamingResponse(
        _stream_groq(api_messages, TEXT_MODEL, session_id=session_id, user_id=user_id, timeout=60),
        media_type="text/event-stream",
        headers={"X-Session-Id": session_id},
    )


@app.post("/chat-with-file")
async def chat_with_file(
    messages: str = Form(...),
    file: Optional[UploadFile] = File(None),
    session_id: Optional[str] = Form(None),
    current_user: Dict = Depends(get_current_user),
):
    """Chat endpoint supporting PDF and image uploads with persistent per-user memory."""
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured")

    try:
        parsed_messages = json.loads(messages)
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid messages payload.")

    last_user = next((m for m in reversed(parsed_messages) if m.get("role") == "user"), None)
    user_text = (last_user.get("content") if last_user else "") or ""
    user_text = user_text.strip()

    filename: Optional[str] = None
    ext = ""
    file_bytes: Optional[bytes] = None
    file_context: Optional[str] = None

    if file:
        file_bytes = await file.read()
        filename = file.filename or "uploaded_file"
        ext = Path(filename).suffix.lower()
        if not user_text:
            user_text = f"Please analyze {filename}."

    if not user_text:
        raise HTTPException(status_code=400, detail="Message or file is required.")

    resolved_session_id = (session_id or "").strip() or uuid.uuid4().hex
    user_id = current_user["id"]
    model = TEXT_MODEL
    vision_user_content = None

    if file and file_bytes is not None and filename:
        if ext == ".pdf":
            pdf_text = extract_pdf_text(file_bytes)
            file_context = pdf_text
            model = TEXT_MODEL
        elif ext in (".jpg", ".jpeg", ".png", ".gif", ".webp"):
            b64_image = base64.b64encode(file_bytes).decode()
            media_type_map = {
                ".jpg": "image/jpeg",
                ".jpeg": "image/jpeg",
                ".png": "image/png",
                ".gif": "image/gif",
                ".webp": "image/webp",
            }
            media_type = media_type_map.get(ext, "image/jpeg")
            vision_user_content = [
                {"type": "image_url", "image_url": {"url": f"data:{media_type};base64,{b64_image}"}},
                {"type": "text", "text": user_text},
            ]
            model = VISION_MODEL
        else:
            try:
                text_content = file_bytes.decode("utf-8")[:8000]
                file_context = text_content
            except Exception:
                file_context = f"[Attached file: {filename} - binary file, cannot read as text]"
            model = TEXT_MODEL

    try:
        session = ensure_session(
            session_id=resolved_session_id,
            user_id=user_id,
            title=user_text[:60],
            file_name=filename,
            file_context=file_context,
        )
    except SessionAccessError as exc:
        raise HTTPException(status_code=403, detail=str(exc))

    # Persist the clean user message (PDF text lives in chat_sessions.file_context for follow-ups)
    add_message(
        session_id=resolved_session_id,
        user_id=user_id,
        role="user",
        content=user_text,
        file_name=filename,
    )

    recent_history = get_recent_context(session_id=resolved_session_id, user_id=user_id)
    system_prompt = _build_system_prompt(session.get("fileName"), session.get("fileContext"))
    api_messages: List[Dict] = [{"role": "system", "content": system_prompt}, *recent_history]

    # Replace the final text-only user message with multimodal content for vision requests
    if vision_user_content is not None and api_messages:
        api_messages[-1] = {"role": "user", "content": vision_user_content}

    return StreamingResponse(
        _stream_groq(
            api_messages,
            model,
            session_id=resolved_session_id,
            user_id=user_id,
            timeout=90,
        ),
        media_type="text/event-stream",
        headers={"X-Session-Id": resolved_session_id},
    )


@app.post("/upload-analyze")
async def upload_analyze(
    file: UploadFile = File(...),
    question: str = Form(default="Please analyze and summarize this file."),
    _current_user: Dict = Depends(get_current_user),
):
    """Quick file analysis endpoint (non-streaming, authenticated)."""
    if not GROQ_API_KEY:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured")

    file_bytes = await file.read()
    filename = file.filename or "file"
    ext = Path(filename).suffix.lower()

    if ext == ".pdf":
        pdf_text = extract_pdf_text(file_bytes)
        content = f"{question}\n\nPDF: {filename}\n\nCONTENT:\n{pdf_text}"
        model = TEXT_MODEL
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": content},
        ]
    elif ext in (".jpg", ".jpeg", ".png", ".gif", ".webp"):
        b64_image = base64.b64encode(file_bytes).decode()
        media_type_map = {
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".png": "image/png",
            ".gif": "image/gif",
            ".webp": "image/webp",
        }
        media_type = media_type_map.get(ext, "image/jpeg")
        model = VISION_MODEL
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "image_url", "image_url": {"url": f"data:{media_type};base64,{b64_image}"}},
                    {"type": "text", "text": question},
                ],
            },
        ]
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type")

    async with httpx.AsyncClient(timeout=90) as client:
        response = await client.post(
            f"{GROQ_BASE_URL}/chat/completions",
            headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
            json={"model": model, "messages": messages, "temperature": 0.7, "max_tokens": 2048},
        )
        data = response.json()

    if response.status_code != 200 or "error" in data:
        err_msg = data.get("error", {}).get("message", response.reason_phrase)
        raise HTTPException(status_code=response.status_code or 500, detail=err_msg)

    return {"analysis": data["choices"][0]["message"]["content"], "filename": filename}
