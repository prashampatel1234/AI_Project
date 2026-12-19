"""
backend/db.py
SQLite persistence layer for users, revoked JWTs, chat sessions, and messages.
All session/message queries are strictly scoped by user_id to guarantee isolation.
"""

import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "studyai.db"
DB_PATH = Path(os.getenv("DB_PATH", str(DEFAULT_DB_PATH)))
if not DB_PATH.is_absolute():
    DB_PATH = BASE_DIR / DB_PATH

MEMORY_MAX_MESSAGES = int(os.getenv("MEMORY_MAX_MESSAGES", "20"))
MEMORY_MAX_CHARS = int(os.getenv("MEMORY_MAX_CHARS", "16000"))


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def utc_now_ms() -> int:
    return int(datetime.now(timezone.utc).timestamp() * 1000)


@contextmanager
def get_conn():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> None:
    """Create database tables and indexes if they do not exist."""
    with get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                created_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS revoked_tokens (
                jti TEXT PRIMARY KEY,
                expires_at INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_sessions (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                file_name TEXT,
                file_context TEXT,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_sessions_user_updated
                ON chat_sessions (user_id, updated_at DESC);

            CREATE TABLE IF NOT EXISTS messages (
                seq INTEGER PRIMARY KEY AUTOINCREMENT,
                id TEXT NOT NULL UNIQUE,
                session_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
                content TEXT NOT NULL,
                file_name TEXT,
                reaction TEXT CHECK (reaction IN ('up', 'down') OR reaction IS NULL),
                created_at INTEGER NOT NULL,
                FOREIGN KEY (session_id) REFERENCES chat_sessions (id) ON DELETE CASCADE,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE INDEX IF NOT EXISTS idx_messages_session_user
                ON messages (session_id, user_id, seq ASC);
            """
        )


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------

def create_user(name: str, email: str, password_hash: str) -> Dict:
    user_id = uuid.uuid4().hex
    created_at = utc_now_ms()
    clean_email = email.strip().lower()
    clean_name = name.strip()
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
            (user_id, clean_name, clean_email, password_hash, created_at),
        )
    return {
        "id": user_id,
        "name": clean_name,
        "email": clean_email,
        "createdAt": created_at,
    }


def get_user_by_email(email: str) -> Optional[Dict]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_hash, created_at FROM users WHERE email = ? COLLATE NOCASE",
            (email.strip().lower(),),
        ).fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "password_hash": row["password_hash"],
        "createdAt": row["created_at"],
    }


def get_user_by_id(user_id: str) -> Optional[Dict]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, name, email, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "createdAt": row["created_at"],
    }


# ---------------------------------------------------------------------------
# Token revocation
# ---------------------------------------------------------------------------

def revoke_token(jti: str, expires_at: int) -> None:
    now_sec = int(datetime.now(timezone.utc).timestamp())
    with get_conn() as conn:
        conn.execute("DELETE FROM revoked_tokens WHERE expires_at < ?", (now_sec,))
        conn.execute(
            "INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)",
            (jti, expires_at),
        )


def is_token_revoked(jti: str) -> bool:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT 1 FROM revoked_tokens WHERE jti = ?",
            (jti,),
        ).fetchone()
    return row is not None


# ---------------------------------------------------------------------------
# Chat sessions & messages (strictly isolated by user_id)
# ---------------------------------------------------------------------------

class SessionAccessError(PermissionError):
    """Raised when a session ID belongs to another user."""


def ensure_session(
    session_id: str,
    user_id: str,
    title: str,
    file_name: Optional[str] = None,
    file_context: Optional[str] = None,
) -> Dict:
    """
    Fetch or create a session owned by user_id.
    Raises SessionAccessError if session_id already exists under a different user.
    """
    now = utc_now_ms()
    clean_title = (title or "New chat").strip()[:80] or "New chat"
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, user_id, title, file_name, file_context, created_at, updated_at "
            "FROM chat_sessions WHERE id = ?",
            (session_id,),
        ).fetchone()
        if row:
            if row["user_id"] != user_id:
                raise SessionAccessError("You do not have access to this chat session.")
            new_file_name = file_name or row["file_name"]
            new_file_context = file_context if file_context is not None else row["file_context"]
            conn.execute(
                "UPDATE chat_sessions SET updated_at = ?, file_name = ?, file_context = ? "
                "WHERE id = ? AND user_id = ?",
                (now, new_file_name, new_file_context, session_id, user_id),
            )
            return {
                "id": row["id"],
                "title": row["title"],
                "fileName": new_file_name,
                "fileContext": new_file_context,
                "createdAt": row["created_at"],
                "updatedAt": now,
            }

        conn.execute(
            "INSERT INTO chat_sessions (id, user_id, title, file_name, file_context, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (session_id, user_id, clean_title, file_name, file_context, now, now),
        )
        return {
            "id": session_id,
            "title": clean_title,
            "fileName": file_name,
            "fileContext": file_context,
            "createdAt": now,
            "updatedAt": now,
        }


def add_message(
    session_id: str,
    user_id: str,
    role: str,
    content: str,
    file_name: Optional[str] = None,
    message_id: Optional[str] = None,
) -> Dict:
    msg_id = message_id or uuid.uuid4().hex
    now = utc_now_ms()
    with get_conn() as conn:
        row = conn.execute(
            "SELECT user_id FROM chat_sessions WHERE id = ?",
            (session_id,),
        ).fetchone()
        if not row or row["user_id"] != user_id:
            raise SessionAccessError("You do not have access to this chat session.")
        conn.execute(
            "INSERT INTO messages (id, session_id, user_id, role, content, file_name, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)",
            (msg_id, session_id, user_id, role, content, file_name, now),
        )
        conn.execute(
            "UPDATE chat_sessions SET updated_at = ? WHERE id = ? AND user_id = ?",
            (now, session_id, user_id),
        )
    return {
        "id": msg_id,
        "role": role,
        "content": content,
        "fileName": file_name,
        "createdAt": now,
    }


def list_sessions(user_id: str) -> List[Dict]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT s.id, s.title, s.file_name, s.created_at, s.updated_at,
                   COUNT(m.id) AS message_count,
                   (SELECT content FROM messages m2
                    WHERE m2.session_id = s.id AND m2.user_id = s.user_id
                    ORDER BY m2.seq DESC LIMIT 1) AS last_message
            FROM chat_sessions s
            LEFT JOIN messages m ON m.session_id = s.id AND m.user_id = s.user_id
            WHERE s.user_id = ?
            GROUP BY s.id
            ORDER BY s.updated_at DESC
            """,
            (user_id,),
        ).fetchall()
    return [
        {
            "id": r["id"],
            "title": r["title"],
            "fileName": r["file_name"],
            "createdAt": r["created_at"],
            "updatedAt": r["updated_at"],
            "messageCount": r["message_count"],
            "lastMessage": (r["last_message"] or "")[:140],
        }
        for r in rows
    ]


def get_session_with_messages(session_id: str, user_id: str) -> Optional[Dict]:
    with get_conn() as conn:
        session = conn.execute(
            "SELECT id, title, file_name, file_context, created_at, updated_at "
            "FROM chat_sessions WHERE id = ? AND user_id = ?",
            (session_id, user_id),
        ).fetchone()
        if not session:
            return None
        msg_rows = conn.execute(
            "SELECT id, role, content, file_name, reaction, created_at "
            "FROM messages WHERE session_id = ? AND user_id = ? ORDER BY seq ASC",
            (session_id, user_id),
        ).fetchall()
    return {
        "id": session["id"],
        "title": session["title"],
        "fileName": session["file_name"],
        "createdAt": session["created_at"],
        "updatedAt": session["updated_at"],
        "messages": [
            {
                "id": m["id"],
                "role": m["role"],
                "content": m["content"],
                "fileName": m["file_name"],
                "reaction": m["reaction"],
                "createdAt": m["created_at"],
            }
            for m in msg_rows
        ],
    }


def get_recent_context(
    session_id: str,
    user_id: str,
    max_messages: Optional[int] = None,
    max_chars: Optional[int] = None,
) -> List[Dict]:
    """
    Retrieve the most recent conversation messages for a user's session,
    trimmed to stay within both message count and character budgets.
    """
    limit_msgs = max_messages if max_messages is not None else MEMORY_MAX_MESSAGES
    limit_chars = max_chars if max_chars is not None else MEMORY_MAX_CHARS
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT role, content FROM messages "
            "WHERE session_id = ? AND user_id = ? "
            "ORDER BY seq DESC LIMIT ?",
            (session_id, user_id, max(limit_msgs, 1)),
        ).fetchall()

    selected: List[Dict] = []
    total_chars = 0
    for r in rows:
        content = r["content"] or ""
        if selected and total_chars + len(content) > limit_chars:
            break
        selected.append({"role": r["role"], "content": content})
        total_chars += len(content)

    selected.reverse()
    return selected


def delete_session(session_id: str, user_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute(
            "DELETE FROM chat_sessions WHERE id = ? AND user_id = ?",
            (session_id, user_id),
        )
    return cur.rowcount > 0


def set_message_reaction(
    session_id: str,
    message_id: str,
    user_id: str,
    reaction: Optional[str],
) -> bool:
    if reaction not in (None, "up", "down"):
        raise ValueError("Invalid reaction value.")
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE messages SET reaction = ? WHERE id = ? AND session_id = ? AND user_id = ?",
            (reaction, message_id, session_id, user_id),
        )
    return cur.rowcount > 0
