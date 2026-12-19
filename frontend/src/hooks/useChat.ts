import { useCallback, useEffect, useRef, useState } from "react";
import type { Message, Reaction } from "@/types";
import {
  ApiError,
  fetchSession,
  saveReactionApi,
  streamChat,
  streamChatWithFile,
  type FileUploadHandle,
} from "@/api/studyai";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export interface UploadState {
  fileName: string;
  progress: number; // 0-100
  status: "uploading" | "processing" | "done" | "error" | "cancelled";
  error?: string;
}

export function useChat() {
  const { logout } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessionId, setSessionId] = useState<string>(() => uid());
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoadingSession, setIsLoadingSession] = useState(false);
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [uploadState, setUploadState] = useState<UploadState | null>(null);
  const sessionIdRef = useRef<string>(sessionId);
  const uploadHandleRef = useRef<FileUploadHandle | null>(null);
  const lastFailedRef = useRef<{ content: string; file: File | null; userMsgId: string; assistantId: string } | null>(null);

  const reset = useCallback(() => {
    uploadHandleRef.current?.cancel();
    uploadHandleRef.current = null;
    const nextId = uid();
    sessionIdRef.current = nextId;
    setSessionId(nextId);
    setMessages([]);
    setAttachedFile(null);
    setUploadState(null);
    setIsStreaming(false);
    setIsLoadingSession(false);
    lastFailedRef.current = null;
  }, []);

  // Automatically wipe in-memory chat state on logout
  useEffect(() => {
    const onLogout = () => reset();
    window.addEventListener("studyai:logout", onLogout);
    return () => window.removeEventListener("studyai:logout", onLogout);
  }, [reset]);

  const handleSessionId = useCallback((id: string) => {
    if (id && id !== sessionIdRef.current) {
      sessionIdRef.current = id;
      setSessionId(id);
    }
  }, []);

  const runRequest = useCallback(
    (history: Message[], assistantId: string, fileForRequest: File | null) => {
      const currentSessionId = sessionIdRef.current;
      const onChunk = (chunk: string) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m)),
        );
      };
      const onDone = () => {
        setIsStreaming(false);
        setUploadState((s) => (s ? { ...s, status: "done", progress: 100 } : null));
        setTimeout(() => setUploadState(null), 1200);
        uploadHandleRef.current = null;
        lastFailedRef.current = null;
      };
      const onError = (err: Error) => {
        setIsStreaming(false);
        uploadHandleRef.current = null;

        if (err instanceof ApiError && err.status === 401) {
          toast.error("Session expired", { description: "Please sign in again." });
          void logout();
          return;
        }

        const isCancelled = err.message.toLowerCase().includes("cancelled");
        setUploadState((s) =>
          s ? { ...s, status: isCancelled ? "cancelled" : "error", error: err.message } : null,
        );
        toast.error(isCancelled ? "Upload cancelled" : "Request failed", {
          description: err.message,
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: isCancelled
                    ? "Upload cancelled."
                    : `Could not reach StudyAI: ${err.message}`,
                }
              : m,
          ),
        );
      };

      if (fileForRequest) {
        setUploadState({ fileName: fileForRequest.name, progress: 0, status: "uploading" });
        const handle = streamChatWithFile(
          history,
          fileForRequest,
          currentSessionId,
          onChunk,
          onDone,
          onError,
          (pct) => {
            setUploadState((s) =>
              s ? { ...s, progress: pct, status: pct >= 100 ? "processing" : "uploading" } : s,
            );
          },
          () => {
            setUploadState((s) => (s ? { ...s, status: "processing", progress: 100 } : s));
          },
          handleSessionId,
        );
        uploadHandleRef.current = handle;
      } else {
        void streamChat(history, currentSessionId, onChunk, onDone, onError, handleSessionId);
      }
    },
    [handleSessionId, logout],
  );

  const send = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed && !attachedFile) return;

      const displayContent = trimmed || (attachedFile ? `Please analyze ${attachedFile.name}.` : "");
      const userMsgId = uid();
      const userMsg: Message = {
        id: userMsgId,
        role: "user",
        content: displayContent,
        createdAt: Date.now(),
        fileName: attachedFile?.name,
      };
      const assistantId = uid();
      const assistant: Message = {
        id: assistantId,
        role: "assistant",
        content: "",
        createdAt: Date.now(),
      };
      const next = [...messages, userMsg, assistant];
      setMessages(next);
      setIsStreaming(true);

      const fileForRequest = attachedFile;
      setAttachedFile(null);
      lastFailedRef.current = { content: displayContent, file: fileForRequest, userMsgId, assistantId };

      const history = next.filter((m) => m.id !== assistantId);
      runRequest(history, assistantId, fileForRequest);
    },
    [messages, attachedFile, runRequest],
  );

  const cancelUpload = useCallback(() => {
    uploadHandleRef.current?.cancel();
  }, []);

  const retryUpload = useCallback(() => {
    const failed = lastFailedRef.current;
    if (!failed) return;
    setIsStreaming(true);
    setMessages((prev) =>
      prev.map((m) => (m.id === failed.assistantId ? { ...m, content: "" } : m)),
    );
    setUploadState(failed.file ? { fileName: failed.file.name, progress: 0, status: "uploading" } : null);
    const history = messages.filter((m) => m.id !== failed.assistantId);
    runRequest(history, failed.assistantId, failed.file);
  }, [messages, runRequest]);

  const setReaction = useCallback((messageId: string, reaction: Reaction) => {
    let nextReaction: Reaction | null = reaction;
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== messageId) return m;
        nextReaction = m.reaction === reaction ? null : reaction;
        return { ...m, reaction: nextReaction };
      }),
    );
    void saveReactionApi(sessionIdRef.current, messageId, nextReaction).catch(() => {
      // ignore reaction persistence errors on freshly streamed messages whose server id differs
    });
  }, []);

  const loadSession = useCallback(
    async (id: string) => {
      if (!id) return;
      setIsLoadingSession(true);
      try {
        const session = await fetchSession(id);
        sessionIdRef.current = session.id;
        setSessionId(session.id);
        setMessages(session.messages);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          void logout();
          return;
        }
        toast.error("Could not load conversation", {
          description: err instanceof Error ? err.message : "Session not found.",
        });
        reset();
      } finally {
        setIsLoadingSession(false);
      }
    },
    [logout, reset],
  );

  return {
    sessionId,
    messages,
    isStreaming,
    isLoadingSession,
    attachedFile,
    setAttachedFile,
    uploadState,
    cancelUpload,
    retryUpload,
    setReaction,
    send,
    reset,
    loadSession,
  };
}
