import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { ArrowUp, BookOpen, Brain, Check, Copy, Loader2, Paperclip, Sparkles, Zap } from "lucide-react";
import { useChat } from "@/hooks/useChat";
import { useAuth } from "@/context/AuthContext";
import { GlassCard } from "@/components/GlassCard";
import { FileAttachment } from "@/components/FileAttachment";
import { LoadingDots } from "@/components/LoadingDots";
import { UploadProgress } from "@/components/UploadProgress";
import { MessageReactions } from "@/components/MessageReactions";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const quickPrompts = [
  {
    icon: BookOpen,
    label: "Summarize my PDF",
    prompt: "Summarize the key points of the document I uploaded.",
    color: "text-primary",
    bg: "bg-primary/10 border-primary/20 hover:border-primary/50 hover:bg-primary/15",
    glow: "hover:shadow-[0_0_20px_hsl(var(--primary)/0.25)]",
  },
  {
    icon: Brain,
    label: "Explain a concept",
    prompt: "Explain the concept of cellular respiration in simple terms.",
    color: "text-accent",
    bg: "bg-accent/10 border-accent/20 hover:border-accent/50 hover:bg-accent/15",
    glow: "hover:shadow-glow-cyan",
  },
  {
    icon: Sparkles,
    label: "Quiz me",
    prompt: "Generate 5 quiz questions about the document, with answers.",
    color: "text-gold",
    bg: "bg-gold/10 border-gold/20 hover:border-gold/50 hover:bg-gold/15",
    glow: "hover:shadow-glow-gold",
  },
];

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export default function ChatPage() {
  const { sessionId: routeSessionId } = useParams<{ sessionId?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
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
  } = useChat();
  const [input, setInput] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Restore persisted conversation when visiting /chat/:sessionId
  useEffect(() => {
    if (routeSessionId) {
      void loadSession(routeSessionId);
    }
  }, [routeSessionId, loadSession]);

  useEffect(() => {
    const onNew = () => {
      reset();
      setInput("");
      if (routeSessionId) navigate("/chat", { replace: true });
    };
    window.addEventListener("studyai:new-chat", onNew);
    window.addEventListener("studyai:clear-chat", onNew);
    return () => {
      window.removeEventListener("studyai:new-chat", onNew);
      window.removeEventListener("studyai:clear-chat", onNew);
    };
  }, [reset, routeSessionId, navigate]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 200) + "px";
  }, [input]);

  // Drag & drop
  useEffect(() => {
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes("Files")) {
        e.preventDefault();
        setDragOver(true);
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.clientX === 0 && e.clientY === 0) setDragOver(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer?.files?.[0];
      if (f) handleFile(f);
    };
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  const handleFile = (f: File) => {
    const ok = ["application/pdf"].includes(f.type) || f.type.startsWith("image/");
    if (!ok) {
      toast.error("Unsupported file", { description: "PDF or image files only." });
      return;
    }
    setAttachedFile(f);
    toast.success(`Attached ${f.name}`);
  };

  const submit = () => {
    if (isStreaming) return;
    if (!input.trim() && !attachedFile) return;
    void send(input);
    setInput("");
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  const handleCopy = (text: string, id: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(null), 2000);
  };

  const firstName = user?.name?.trim().split(/\s+/)[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
      className="relative flex h-[calc(100vh-4rem)] flex-col"
    >
      {/* Drag overlay */}
      <AnimatePresence>
        {dragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 backdrop-blur-xl"
          >
            <motion.div
              initial={{ scale: 0.92 }}
              animate={{ scale: 1 }}
              className="m-8 flex h-[55vh] w-full max-w-2xl items-center justify-center rounded-3xl border-2 border-dashed border-accent shadow-glow-cyan"
            >
              <div className="text-center">
                <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-accent/15 text-accent shadow-glow-cyan animate-float">
                  <Zap className="h-10 w-10" />
                </div>
                <p className="font-display text-2xl font-bold">Drop your file to analyze it</p>
                <p className="mt-2 text-sm text-muted-foreground">PDF · PNG · JPG · WEBP</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Messages */}
      <div ref={scrollRef} className="dot-grid relative flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-3xl space-y-6">
          {isLoadingSession ? (
            <div className="flex flex-col items-center justify-center gap-3 py-24 text-muted-foreground">
              <Loader2 className="h-7 w-7 animate-spin text-accent" />
              <p className="font-mono text-xs">Loading conversation...</p>
            </div>
          ) : messages.length === 0 ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
            >
              <GlassCard variant="premium" className="p-6 text-center sm:p-10">
                <div className="relative mx-auto mb-6 h-16 w-16 sm:h-20 sm:w-20">
                  <div className="flex h-full w-full items-center justify-center rounded-2xl bg-gradient-primary shadow-glow-indigo">
                    <Sparkles className="h-8 w-8 text-primary-foreground sm:h-9 sm:w-9" />
                  </div>
                  <span className="absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-accent shadow-glow-cyan animate-orbit" />
                  <span className="absolute inset-0 rounded-2xl ring-2 ring-primary/30 animate-pulse-ring" />
                </div>
                <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
                  {firstName ? `Welcome, ${firstName}` : "Welcome to StudyAI"}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground sm:text-base">
                  Ask anything or attach a PDF/image. Your conversation context is saved securely to your account.
                </p>
                <div className="mt-8 grid gap-3 sm:grid-cols-3">
                  {quickPrompts.map((q) => {
                    const Icon = q.icon;
                    return (
                      <button
                        key={q.label}
                        onClick={() => setInput(q.prompt)}
                        className={cn(
                          "group flex flex-col items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-300",
                          "hover:-translate-y-1",
                          q.bg,
                          q.glow,
                        )}
                      >
                        <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl bg-background/40", q.color)}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold leading-snug">{q.label}</span>
                      </button>
                    );
                  })}
                </div>
              </GlassCard>
            </motion.div>
          ) : null}

          {messages.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
            >
              {m.role === "user" ? (
                <div className="group max-w-[85%] space-y-1 sm:max-w-[78%]">
                  <div className="rounded-2xl rounded-tr-sm border border-primary/25 bg-primary/20 px-4 py-3 text-sm leading-relaxed shadow-[0_0_24px_hsl(var(--primary)/0.16)]">
                    {m.fileName && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-accent/25 bg-background/40 px-2.5 py-0.5 text-xs text-accent">
                        <Paperclip className="h-3 w-3" />
                        {m.fileName}
                      </div>
                    )}
                    <div className="whitespace-pre-wrap">{m.content}</div>
                  </div>
                  <p className="pr-1 text-right font-mono text-[10px] text-muted-foreground/50 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                    {formatTime(m.createdAt)}
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-[95%] space-y-1 sm:max-w-[90%]">
                  <GlassCard className="overflow-hidden p-0">
                    {/* AI header */}
                    <div className="flex items-center justify-between gap-4 border-b border-border/40 bg-gradient-to-r from-primary/5 to-transparent px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full rounded-full bg-accent opacity-75 animate-pulse-ring" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                        </span>
                        <span className="font-mono text-xs font-semibold text-gradient-cyan">StudyAI</span>
                      </div>
                      <span className="font-mono text-[10px] text-muted-foreground/70">GPT-OSS 120B · Groq</span>
                    </div>
                    <div className="p-4 sm:p-5">
                      {m.content === "" && isStreaming ? (
                        <LoadingDots />
                      ) : (
                        <div className="prose prose-sm prose-invert max-w-none prose-headings:font-display prose-headings:font-bold prose-headings:text-foreground prose-strong:text-foreground prose-p:text-foreground/90 prose-li:text-foreground/90 prose-code:text-accent">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              table({ children }) {
                                return (
                                  <div className="my-4 overflow-x-auto rounded-xl border border-border/60 bg-surface/60">
                                    <table className="m-0 w-full border-collapse text-left text-xs sm:text-sm">
                                      {children}
                                    </table>
                                  </div>
                                );
                              },
                              thead({ children }) {
                                return (
                                  <thead className="border-b border-border/60 bg-primary/10 text-foreground">
                                    {children}
                                  </thead>
                                );
                              },
                              th({ children }) {
                                return (
                                  <th className="whitespace-nowrap px-3 py-2 font-display font-semibold text-foreground">
                                    {children}
                                  </th>
                                );
                              },
                              tr({ children }) {
                                return (
                                  <tr className="border-b border-border/40 last:border-b-0">
                                    {children}
                                  </tr>
                                );
                              },
                              td({ children }) {
                                return (
                                  <td className="px-3 py-2 align-top text-foreground/90">
                                    {children}
                                  </td>
                                );
                              },
                              code({ className, children, ...props }) {
                                const match = /language-(\w+)/.exec(className || "");
                                const text = String(children).replace(/\n$/, "");
                                const isInline = !match;
                                const blockId = `code-${m.id}-${text.slice(0, 16)}`;
                                if (isInline) {
                                  return (
                                    <code
                                      className="rounded-md border border-primary/10 bg-primary/10 px-1.5 py-0.5 font-mono text-xs text-accent"
                                      {...props}
                                    >
                                      {children}
                                    </code>
                                  );
                                }
                                return (
                                  <div className="group relative my-4 overflow-hidden rounded-xl border border-border/60 shadow-elevated">
                                    <div className="flex items-center justify-between border-b border-border/60 bg-gradient-to-r from-surface to-surface/70 px-4 py-2.5">
                                      <div className="flex items-center gap-2">
                                        <div className="flex gap-1.5">
                                          <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
                                          <span className="h-2.5 w-2.5 rounded-full bg-gold/70" />
                                          <span className="h-2.5 w-2.5 rounded-full bg-accent/70" />
                                        </div>
                                        <span className="font-mono text-xs text-muted-foreground">{match[1]}</span>
                                      </div>
                                      <button
                                        onClick={() => handleCopy(text, blockId)}
                                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground transition-all hover:bg-secondary hover:text-accent"
                                      >
                                        {copied === blockId ? (
                                          <>
                                            <Check className="h-3 w-3 text-emerald-400" />
                                            <span className="text-emerald-400">Copied!</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="h-3 w-3" /> Copy
                                          </>
                                        )}
                                      </button>
                                    </div>
                                    <SyntaxHighlighter
                                      language={match[1]}
                                      style={vscDarkPlus}
                                      PreTag="div"
                                      customStyle={{ margin: 0, background: "hsl(var(--surface))", fontSize: 13, padding: "1rem" }}
                                      showLineNumbers
                                    >
                                      {text}
                                    </SyntaxHighlighter>
                                  </div>
                                );
                              },
                            }}
                          >
                            {m.content}
                          </ReactMarkdown>
                          {isStreaming && m === messages[messages.length - 1] && (
                            <span className="-mb-1 ml-0.5 inline-block h-[1em] w-[3px] rounded-full bg-accent shadow-glow-cyan animate-blink" />
                          )}
                        </div>
                      )}
                      {m.content !== "" && !(isStreaming && m === messages[messages.length - 1]) && (
                        <div className="mt-3 flex items-center justify-between border-t border-border/30 pt-2">
                          <MessageReactions reaction={m.reaction ?? undefined} onReact={(r) => setReaction(m.id, r)} />
                          <span className="font-mono text-[10px] text-muted-foreground/50">{formatTime(m.createdAt)}</span>
                        </div>
                      )}
                    </div>
                  </GlassCard>
                </div>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* Input area */}
      <div className="border-t border-border/50 bg-background/75 backdrop-blur-2xl">
        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-8 sm:py-4">
          {uploadState && (
            <div className="mb-3">
              <UploadProgress state={uploadState} onCancel={cancelUpload} onRetry={retryUpload} />
            </div>
          )}
          {attachedFile && !uploadState && (
            <div className="mb-3">
              <FileAttachment file={attachedFile} variant="card" onRemove={() => setAttachedFile(null)} />
            </div>
          )}
          <GlassCard variant="premium" className="p-2.5 sm:p-3">
            <textarea
              ref={taRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKey}
              rows={1}
              placeholder="Ask anything or follow up on your conversation..."
              className="w-full resize-none bg-transparent px-2 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 focus:outline-none sm:text-base"
            />
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <button
                onClick={() => fileRef.current?.click()}
                className="rounded-xl p-2 text-muted-foreground transition-all hover:bg-accent/10 hover:text-accent"
                aria-label="Attach file"
                title="Attach PDF or image"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = "";
                }}
              />
              <div className="ml-auto flex items-center gap-3">
                {input.length > 0 && (
                  <span className={cn("font-mono text-[10px]", input.length > 3000 ? "text-destructive" : "text-muted-foreground/50")}>
                    {input.length}/4000
                  </span>
                )}
                <span className="hidden text-xs text-muted-foreground/50 sm:inline">Shift + Enter for new line</span>
                <motion.button
                  onClick={submit}
                  disabled={isStreaming || (!input.trim() && !attachedFile)}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 500, damping: 20 }}
                  className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 sm:h-10 sm:w-10",
                    "bg-gradient-primary text-primary-foreground shadow-glow-indigo",
                    "disabled:scale-100 disabled:opacity-35 disabled:shadow-none",
                  )}
                  aria-label="Send"
                >
                  <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
                </motion.button>
              </div>
            </div>
          </GlassCard>
        </div>
      </div>
    </motion.div>
  );
}
