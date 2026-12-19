import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Clock, FileText, ImageIcon, Inbox, Loader2, MessageSquare, Paperclip, Search, Trash2, Zap } from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { AnimatedButton } from "@/components/AnimatedButton";
import { deleteSessionApi, fetchSessions } from "@/api/studyai";
import type { ChatSessionSummary } from "@/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function dateLabel(ts: number) {
  const d = new Date(ts);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const isYest = d.toDateString() === yesterday.toDateString();
  if (isToday) return "Today";
  if (isYest) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "long", day: "numeric" });
}

function timeLabel(ts: number) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function getCategoryBadge(s: ChatSessionSummary) {
  if (s.fileName) {
    const isPdf = s.fileName.toLowerCase().endsWith(".pdf");
    return isPdf
      ? { label: "PDF Chat", icon: FileText, color: "bg-destructive/15 text-destructive border-destructive/30" }
      : { label: "Image Analysis", icon: ImageIcon, color: "bg-accent/15 text-accent border-accent/30" };
  }
  return { label: "Text Chat", icon: MessageSquare, color: "bg-primary/15 text-primary border-primary/30" };
}

export default function HistoryPage() {
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchSessions();
      setSessions(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load conversation history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteSessionApi(id);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      toast.success("Conversation deleted");
    } catch (err) {
      toast.error("Failed to delete", {
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.lastMessage || "").toLowerCase().includes(q) ||
        (s.fileName || "").toLowerCase().includes(q),
    );
    const groups = new Map<string, ChatSessionSummary[]>();
    for (const s of filtered) {
      const k = dateLabel(s.updatedAt);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(s);
    }
    return Array.from(groups.entries());
  }, [sessions, query]);

  const totalMessages = sessions.reduce((acc, s) => acc + s.messageCount, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
      className="container py-8 sm:py-12"
    >
      {/* Header row */}
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
            <Clock className="h-3 w-3" /> Conversation Archive
          </span>
          <h1 className="font-display text-3xl font-extrabold sm:text-5xl">Your History</h1>
          {!loading && sessions.length > 0 && (
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{sessions.length}</span>{" "}
              {sessions.length === 1 ? "session" : "sessions"} ·{" "}
              <span className="font-semibold text-foreground">{totalMessages}</span>{" "}
              {totalMessages === 1 ? "message" : "messages"} saved
            </p>
          )}
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search
            className={cn(
              "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors duration-200",
              focused ? "text-accent" : "text-muted-foreground",
            )}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder="Search conversations..."
            className={cn(
              "glass-card w-full bg-transparent py-2.5 pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all duration-300",
              focused ? "border-accent/60 shadow-[0_0_20px_hsl(var(--accent)/0.2)]" : "border-primary/16",
            )}
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/60 transition-colors hover:text-foreground"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-24 flex flex-col items-center gap-3 text-muted-foreground"
          >
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="font-mono text-xs">Loading your saved chats...</p>
          </motion.div>
        ) : error ? (
          <motion.div
            key="error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-16 flex flex-col items-center gap-4 text-center"
          >
            <p className="text-sm text-destructive">{error}</p>
            <AnimatedButton size="sm" variant="ghost" onClick={() => void load()}>
              Try Again
            </AnimatedButton>
          </motion.div>
        ) : sessions.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="mt-20 flex flex-col items-center gap-6 text-center"
          >
            <div className="relative">
              <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/20 to-accent/15">
                <Inbox className="h-12 w-12 text-accent" />
              </div>
              <span className="absolute left-1/2 top-1/2 -ml-1.5 -mt-1.5 h-3 w-3 rounded-full bg-primary shadow-glow-indigo animate-orbit" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold">No conversations yet</h2>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Start chatting with StudyAI and your sessions will be saved privately to your account.
              </p>
            </div>
            <AnimatedButton onClick={() => navigate("/chat")} icon={<Zap className="h-4 w-4" />}>
              Start your first chat
            </AnimatedButton>
          </motion.div>
        ) : grouped.length === 0 ? (
          <motion.div
            key="no-results"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="mt-20 text-center text-muted-foreground"
          >
            <p className="font-display text-lg">
              No results for "<span className="text-foreground">{query}</span>"
            </p>
            <button onClick={() => setQuery("")} className="mt-3 text-sm text-accent hover:underline">
              Clear search
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative mx-auto max-w-3xl"
          >
            <div className="absolute bottom-0 left-5 top-0 w-px overflow-hidden">
              <div className="h-full w-full bg-gradient-to-b from-accent/0 via-primary/50 to-accent/20" />
            </div>

            <div className="space-y-10">
              {grouped.map(([day, list]) => (
                <div key={day} className="space-y-4">
                  <div className="ml-14 flex items-center gap-3">
                    <span className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-gold">{day}</span>
                    <div className="h-px flex-1 bg-gradient-to-r from-gold/30 to-transparent" />
                  </div>

                  {list.map((s, idx) => {
                    const cat = getCategoryBadge(s);
                    const CatIcon = cat.icon;
                    return (
                      <motion.div
                        key={s.id}
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.04 }}
                        className="relative pl-14"
                      >
                        <div className="absolute left-3 top-5">
                          <span className="relative flex h-5 w-5">
                            <span className="absolute inset-1 rounded-full bg-accent/35" />
                            <span className="absolute inset-[5px] rounded-full bg-accent shadow-glow-cyan" />
                          </span>
                        </div>

                        <GlassCard
                          glowColor="cyan"
                          className="overflow-hidden transition-all duration-300 hover:-translate-y-0.5"
                        >
                          <div className="h-[2px] w-full bg-gradient-to-r from-accent/60 via-primary/40 to-transparent" />

                          <div className="p-4 sm:p-5">
                            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold text-foreground">{s.title}</p>
                                {s.lastMessage && (
                                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground/80">
                                    {s.lastMessage}
                                  </p>
                                )}
                                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                  <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium", cat.color)}>
                                    <CatIcon className="h-3 w-3" />
                                    {cat.label}
                                  </span>
                                  {s.fileName && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-secondary/60 px-2 py-0.5">
                                      <Paperclip className="h-3 w-3" />
                                      <span className="max-w-[140px] truncate">{s.fileName}</span>
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1">
                                    <MessageSquare className="h-3 w-3" />
                                    {s.messageCount} msg
                                  </span>
                                  <span>·</span>
                                  <span>{timeLabel(s.updatedAt)}</span>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  onClick={() => void handleDelete(s.id)}
                                  disabled={deletingId === s.id}
                                  className="rounded-xl p-2 text-muted-foreground transition-all hover:bg-destructive/12 hover:text-destructive disabled:opacity-50"
                                  aria-label="Delete conversation"
                                  title="Delete conversation"
                                >
                                  {deletingId === s.id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </button>
                                <motion.button
                                  onClick={() => navigate(`/chat/${s.id}`)}
                                  whileHover={{ scale: 1.04 }}
                                  whileTap={{ scale: 0.96 }}
                                  className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-xs font-semibold text-accent transition-all hover:bg-accent/20 hover:shadow-glow-cyan"
                                >
                                  Continue →
                                </motion.button>
                              </div>
                            </div>
                          </div>
                        </GlassCard>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
