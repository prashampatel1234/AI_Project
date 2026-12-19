import type {
  AuthResponse,
  ChatSession,
  ChatSessionSummary,
  HealthInfo,
  Message,
  Reaction,
  User,
} from "@/types";

const API_BASE = (import.meta.env.VITE_API_URL as string) || "";
const TOKEN_KEY = "studyai.auth_token";

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token = getStoredToken();
  const headers: Record<string, string> = { ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === "string") return data.detail;
    if (Array.isArray(data?.detail) && data.detail[0]?.msg) return data.detail[0].msg;
  } catch {
    // fallback below
  }
  return res.statusText || `Request failed (${res.status})`;
}

// ---------------------------------------------------------------------------
// Auth API
// ---------------------------------------------------------------------------

export async function registerUser(name: string, email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
  const data = (await res.json()) as AuthResponse;
  setStoredToken(data.access_token);
  return data;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
  const data = (await res.json()) as AuthResponse;
  setStoredToken(data.access_token);
  return data;
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: authHeaders(),
    });
  } finally {
    setStoredToken(null);
  }
}

export async function fetchCurrentUser(): Promise<User | null> {
  const res = await fetch(`${API_BASE}/auth/me`, {
    method: "GET",
    credentials: "include",
    headers: authHeaders(),
  });
  if (res.status === 401) {
    setStoredToken(null);
    return null;
  }
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
  const data = await res.json();
  return data.user as User;
}

// ---------------------------------------------------------------------------
// Sessions API (persisted per authenticated user on backend)
// ---------------------------------------------------------------------------

export async function fetchSessions(): Promise<ChatSessionSummary[]> {
  const res = await fetch(`${API_BASE}/sessions`, {
    credentials: "include",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
  const data = await res.json();
  return (data.sessions ?? []) as ChatSessionSummary[];
}

export async function fetchSession(sessionId: string): Promise<ChatSession> {
  const res = await fetch(`${API_BASE}/sessions/${encodeURIComponent(sessionId)}`, {
    credentials: "include",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
  const data = await res.json();
  return data.session as ChatSession;
}

export async function deleteSessionApi(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
    credentials: "include",
    headers: authHeaders(),
  });
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
}

export async function saveReactionApi(
  sessionId: string,
  messageId: string,
  reaction: Reaction | null,
): Promise<void> {
  const res = await fetch(
    `${API_BASE}/sessions/${encodeURIComponent(sessionId)}/messages/${encodeURIComponent(messageId)}/reaction`,
    {
      method: "PATCH",
      credentials: "include",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ reaction }),
    },
  );
  if (!res.ok) throw new ApiError(await parseErrorMessage(res), res.status);
}

// ---------------------------------------------------------------------------
// Streaming Chat API
// ---------------------------------------------------------------------------

async function consumeSSE(
  response: Response,
  onChunk: (chunk: string) => void,
  onDone: () => void,
  onError: (err: Error) => void,
  onSessionId?: (sessionId: string) => void,
) {
  if (!response.ok || !response.body) {
    const msg = await parseErrorMessage(response);
    onError(new ApiError(msg, response.status));
    return;
  }
  const headerSessionId = response.headers.get("X-Session-Id");
  if (headerSessionId) onSessionId?.(headerSessionId);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let doneCalled = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === "[DONE]") {
          doneCalled = true;
          onDone();
          return;
        }
        try {
          const obj = JSON.parse(payload);
          if (obj.session_id) onSessionId?.(obj.session_id);
          const content = obj.content ?? obj.delta ?? "";
          if (content) onChunk(content);
        } catch {
          // ignore parse errors on heartbeats
        }
      }
    }
    if (!doneCalled) onDone();
  } catch (err) {
    onError(err instanceof Error ? err : new Error(String(err)));
  }
}

export async function streamChat(
  messages: Message[],
  sessionId: string,
  onChunk: (chunk: string) => void,
  onDone: () => void,
  onError: (err: Error) => void,
  onSessionId?: (sessionId: string) => void,
): Promise<void> {
  try {
    const res = await fetch(`${API_BASE}/chat`, {
      method: "POST",
      credentials: "include",
      headers: authHeaders({
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      }),
      body: JSON.stringify({
        session_id: sessionId,
        messages: messages.map(({ role, content }) => ({ role, content })),
      }),
    });
    await consumeSSE(res, onChunk, onDone, onError, onSessionId);
  } catch (err) {
    onError(err instanceof Error ? err : new Error(String(err)));
  }
}

export interface FileUploadHandle {
  cancel: () => void;
}

export function streamChatWithFile(
  messages: Message[],
  file: File,
  sessionId: string,
  onChunk: (chunk: string) => void,
  onDone: () => void,
  onError: (err: Error) => void,
  onProgress?: (pct: number) => void,
  onUploadComplete?: () => void,
  onSessionId?: (sessionId: string) => void,
): FileUploadHandle {
  const xhr = new XMLHttpRequest();
  let cancelled = false;

  const formData = new FormData();
  formData.append("file", file);
  formData.append("session_id", sessionId);
  formData.append(
    "messages",
    JSON.stringify(messages.map(({ role, content }) => ({ role, content }))),
  );

  xhr.open("POST", `${API_BASE}/chat-with-file`, true);
  xhr.withCredentials = true;
  xhr.setRequestHeader("Accept", "text/event-stream");
  const token = getStoredToken();
  if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
  xhr.responseType = "text";

  if (xhr.upload) {
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };
    xhr.upload.onload = () => {
      onProgress?.(100);
      onUploadComplete?.();
    };
  }

  let lastIndex = 0;
  let buffer = "";
  let finished = false;
  const flushBuffer = (text: string) => {
    buffer += text;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") {
        finished = true;
        onDone();
        return;
      }
      try {
        const obj = JSON.parse(payload);
        if (obj.session_id) onSessionId?.(obj.session_id);
        const content = obj.content ?? obj.delta ?? "";
        if (content) onChunk(content);
      } catch {
        // ignore
      }
    }
  };

  xhr.onreadystatechange = () => {
    if (xhr.readyState >= 3 && xhr.status >= 200 && xhr.status < 300 && xhr.responseText) {
      const newText = xhr.responseText.slice(lastIndex);
      lastIndex = xhr.responseText.length;
      if (newText) flushBuffer(newText);
    }
  };

  xhr.onload = () => {
    if (cancelled || finished) return;
    if (xhr.status < 200 || xhr.status >= 300) {
      let msg = xhr.statusText || `Request failed: ${xhr.status}`;
      try {
        const data = JSON.parse(xhr.responseText);
        if (typeof data?.detail === "string") msg = data.detail;
      } catch {
        // ignore
      }
      onError(new ApiError(msg, xhr.status));
      return;
    }
    onDone();
  };

  xhr.onerror = () => {
    if (cancelled) return;
    onError(new Error("Network error during file upload"));
  };

  xhr.onabort = () => {
    if (!finished) onError(new Error("Upload cancelled"));
  };

  try {
    xhr.send(formData);
  } catch (err) {
    onError(err instanceof Error ? err : new Error(String(err)));
  }

  return {
    cancel: () => {
      cancelled = true;
      try {
        xhr.abort();
      } catch {
        // ignore
      }
    },
  };
}

export async function checkHealth(): Promise<HealthInfo> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return { status: "offline" };
    return (await res.json()) as HealthInfo;
  } catch {
    return { status: "offline" };
  }
}
