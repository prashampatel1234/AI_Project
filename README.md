# StudyAI — Full-Stack AI Student Assistant

<p align="center">
  An AI-powered study companion featuring real-time streaming chat, PDF &amp; image analysis, JWT authentication, and persistent per-user conversational memory.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Backend-FastAPI-009688?logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Frontend-React_18-61DAFB?logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/Language-TypeScript-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Database-SQLite-003B57?logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/Auth-JWT_%2B_bcrypt-6C63FF" alt="JWT + bcrypt" />
  <img src="https://img.shields.io/badge/Inference-Groq_API-F55036" alt="Groq API" />
</p>

---

## Overview

**StudyAI** is a full-stack educational AI web application built with **FastAPI**, **SQLite**, **React 18**, **TypeScript**, and **Groq** inference models.

Students can create an account, upload PDFs or images (diagrams, charts, handwritten notes), and hold multi-turn conversations that stream in real time. Each user's chat history, reactions, and uploaded document context are persisted in SQLite and strictly isolated per account.

---

## Features

- **Real-Time Streaming Chat:** Token-by-token responses via Server-Sent Events (SSE) with graceful API/stream error surfacing instead of blank responses.
- **Rich Markdown Rendering:** Supports GitHub Flavored Markdown (`remark-gfm`)—tables, lists, inline code, and syntax-highlighted code blocks with one-click copy.
- **Document & Image Understanding:**
  - **PDFs:** Text extraction via PyMuPDF (`pymupdf`), stored in session context so follow-up questions keep working without re-uploading.
  - **Images:** Base64 multimodal analysis (`PNG`, `JPG`, `GIF`, `WebP`) automatically routed to a vision-capable Groq model.
- **Authentication & Route Protection:**
  - Register, Sign In, Sign Out, and session restore (`/auth/register`, `/auth/login`, `/auth/logout`, `/auth/me`).
  - Passwords hashed with `bcrypt` (12 rounds).
  - Signed JWTs (`PyJWT`) supporting both `HttpOnly` (`SameSite=Lax`) cookies and `Authorization: Bearer` headers, with **server-side token revocation** on logout.
  - Protected routes redirect unauthenticated users to `/login`.
- **Persistent Conversational Memory & Isolation:**
  - SQLite database (`WAL` mode, foreign keys enabled) stores `users`, `revoked_tokens`, `chat_sessions`, and `messages`.
  - **Context window management:** Retrieves recent messages bounded by both message count (`MEMORY_MAX_MESSAGES`) and character budget (`MEMORY_MAX_CHARS`).
  - Strict `user_id` ownership enforcement across all session, message, and reaction endpoints (`403`/`404` on cross-user access).
- **Conversation History & Management:** Browse, search, resume (`/chat/:sessionId`), react to messages, and delete saved sessions.
- **Responsive Dark UI:** Built with Tailwind CSS, Radix/shadcn UI primitives, Framer Motion, mobile drawer navigation, drag-and-drop file uploads, and keyboard shortcuts (`Ctrl+K` for new chat, `Ctrl+U` for upload).

---

## Architecture

```mermaid
flowchart LR
    U["Browser (React + Vite :8080)"] -->|"/auth, /sessions, /chat, /chat-with-file, /health"| API["FastAPI Backend (:8000)"]
    API --> AUTH["JWT + bcrypt Auth"]
    API --> DB[("SQLite (studyai.db)")]
    API --> PDF["PyMuPDF Text Extractor"]
    API -->|"SSE Stream"| GROQ["Groq OpenAI-Compatible API"]
```

---

## Tech Stack

### Frontend
- **React 18** + **TypeScript** + **Vite 5**
- **Tailwind CSS** + **shadcn/ui (Radix UI)** + **Framer Motion** + **Lucide Icons**
- **React Router v6** (protected routes & session deep links)
- **react-markdown** + **remark-gfm** + **react-syntax-highlighter**
- **Sonner** (toast notifications)

### Backend
- **FastAPI** + **Uvicorn** + **Pydantic**
- **HTTPX** (async streaming to Groq API)
- **SQLite** (Python `sqlite3` with WAL mode & foreign keys)
- **PyJWT** + **bcrypt** (authentication, hashing, server-side logout revocation)
- **PyMuPDF (`pymupdf`)** (PDF text extraction)
- **python-dotenv** (environment configuration)

### Default AI Models (Groq)
- **Text & PDF Chat:** `openai/gpt-oss-120b` (configurable via `GROQ_MODEL`)
- **Image Vision:** `qwen/qwen3.8-27b` (configurable via `GROQ_VISION_MODEL`)

---

## Project Structure

```text
AI_Project/
├── backend/
│   ├── main.py             # FastAPI app, auth/session/chat endpoints, SSE streaming
│   ├── auth.py             # bcrypt hashing, JWT encode/decode, cookie helpers, revocation
│   ├── db.py               # SQLite schema, isolated CRUD, context window trimming
│   ├── requirements.txt    # Python dependencies
│   ├── .env.example        # Environment variable template
│   └── studyai.db          # Auto-created SQLite DB (gitignored)
├── frontend/
│   ├── src/
│   │   ├── api/studyai.ts          # Auth, session, health, and SSE streaming client
│   │   ├── context/AuthContext.tsx # Global auth state & session restore
│   │   ├── components/             # ProtectedRoute, ModelBadge, GlassCard, shadcn/ui
│   │   ├── hooks/useChat.ts        # Chat state, file upload progress, session sync
│   │   ├── layout/Layout.tsx       # Responsive sidebar/topbar shell + logout
│   │   ├── pages/                  # Landing, Login/Signup, Chat, Upload, History, Settings
│   │   └── router/Router.tsx       # Route definitions & protected route guards
│   ├── package.json
│   └── vite.config.ts      # Dev server (:8080) & API proxy with SPA refresh bypass
├── .gitignore
└── README.md
```

---

## Quick Start

### Prerequisites
- **Python 3.10+** (tested on Python 3.14)
- **Node.js 18+** & **npm**
- A **Groq API key** from [console.groq.com](https://console.groq.com)

### 1. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies:
```bash
pip install -r requirements.txt
```

Create `backend/.env` from `backend/.env.example`:
```bash
cp .env.example .env
```

Generate a strong `SECRET_KEY`:
```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Update `backend/.env` with your `GROQ_API_KEY` and `SECRET_KEY`, then start the server:
```bash
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`

### 2. Frontend Setup

In a second terminal:
```bash
cd frontend
npm install
npm run dev
```

*(On Windows PowerShell, if `npm.ps1` is blocked by execution policy, use `npm.cmd install` and `npm.cmd run dev`.)*

Open **http://localhost:8080/** in your browser. The Vite dev server automatically proxies `/auth`, `/sessions`, `/chat`, `/chat-with-file`, `/upload-analyze`, and `/health` to the backend at `http://127.0.0.1:8000`.

---

## Environment Variables (`backend/.env`)

| Variable | Default | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | *(required)* | API key from Groq Console |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Model used for text and PDF chat |
| `GROQ_VISION_MODEL` | `qwen/qwen3.8-27b` | Model used for image understanding |
| `SECRET_KEY` | *(required for persistent sessions)* | Secret key for signing JWT access tokens |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | JWT expiration duration in minutes |
| `COOKIE_SECURE` | `false` | Set to `true` when deploying behind HTTPS |
| `CORS_ORIGINS` | `http://localhost:8080,...` | Comma-separated allowed frontend origins |
| `DB_PATH` | `studyai.db` | Path to SQLite database file |
| `MEMORY_MAX_MESSAGES` | `20` | Max recent messages loaded per LLM call |
| `MEMORY_MAX_CHARS` | `16000` | Max character budget for conversation history |

---

## API Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Server status, PDF support, and active models |
| `POST` | `/auth/register` | Public | Create user account, hash password, issue JWT + cookie |
| `POST` | `/auth/login` | Public | Verify credentials, issue JWT + cookie |
| `POST` | `/auth/logout` | Public/Auth | Revoke current JWT `jti` and clear cookie |
| `GET` | `/auth/me` | Required | Return current authenticated user |
| `GET` | `/sessions` | Required | List current user's saved chat sessions |
| `GET` | `/sessions/{session_id}` | Required | Fetch one session and its ordered messages |
| `DELETE` | `/sessions/{session_id}` | Required | Delete a session owned by the user |
| `PATCH` | `/sessions/{session_id}/messages/{message_id}/reaction` | Required | Save thumbs-up/down reaction |
| `POST` | `/chat` | Required | Streaming chat with persistent session memory |
| `POST` | `/chat-with-file` | Required | Streaming chat with PDF or image upload + memory |
| `POST` | `/upload-analyze` | Required | Non-streaming file analysis endpoint |

---

## Security & Persistence Notes

- Passwords are never stored in plaintext—only salted `bcrypt` hashes are persisted.
- Logging out revokes the token ID (`jti`) inside the `revoked_tokens` SQLite table, invalidating both cookies and previously issued Bearer tokens.
- Every session/message SQL query filters by the authenticated user's `user_id`; attempts to access or write into another user's session return `403`/`404`.
- `backend/.env` and `*.db` files are excluded via `.gitignore`—never commit real API keys or user databases.

---

## Verification & Build Checks

- **Frontend type-check:** `cd frontend && npx tsc -p tsconfig.app.json --noEmit`
- **Frontend production build:** `cd frontend && npm run build`
- **Backend syntax check:** `cd backend && python -m py_compile db.py auth.py main.py`

---

## Future Improvements

- Refresh token rotation & password reset flow
- Support for DOCX, PPTX, and TXT document ingestion
- Vector search / RAG chunking for very large PDFs
- Automated CI checks & Docker deployment setup
- Voice input/output

---

## Author

**Prasham Patel**
