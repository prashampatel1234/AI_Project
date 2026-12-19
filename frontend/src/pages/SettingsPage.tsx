import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Bot, CheckCircle2, Info, Keyboard, LogOut, Palette, User as UserIcon, XCircle } from "lucide-react";
import { GlassCard } from "@/components/GlassCard";
import { AnimatedButton } from "@/components/AnimatedButton";
import { checkHealth } from "@/api/studyai";
import { useAuth } from "@/context/AuthContext";
import type { HealthInfo } from "@/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Tab = "account" | "model" | "appearance" | "shortcuts" | "about";

const tabs: { id: Tab; label: string; icon: typeof Bot }[] = [
  { id: "account", label: "Account", icon: UserIcon },
  { id: "model", label: "AI Models", icon: Bot },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
  { id: "about", label: "About", icon: Info },
];

const accentColors = [
  { name: "Indigo", h: "244 100% 70%" },
  { name: "Cyan", h: "187 100% 50%" },
  { name: "Gold", h: "43 100% 50%" },
  { name: "Purple", h: "270 90% 65%" },
  { name: "Green", h: "150 80% 50%" },
  { name: "Rose", h: "340 90% 65%" },
];

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("account");
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [fontSize, setFontSize] = useState(16);
  const [accent, setAccent] = useState("244 100% 70%");

  useEffect(() => {
    void checkHealth().then(setHealth);
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("studyai.settings");
    if (saved) {
      try {
        const s = JSON.parse(saved);
        if (s.theme) setTheme(s.theme);
        if (s.fontSize) setFontSize(s.fontSize);
        if (s.accent) setAccent(s.accent);
      } catch {
        // ignore invalid saved prefs
      }
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    document.documentElement.style.setProperty("--primary", accent);
    document.documentElement.style.setProperty("--ring", accent);
    localStorage.setItem("studyai.settings", JSON.stringify({ theme, fontSize, accent }));
  }, [theme, fontSize, accent]);

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out successfully");
    navigate("/login", { replace: true, state: null });
  };

  const backendOnline = health?.status === "ok";
  const textModel = health?.text_model || "openai/gpt-oss-120b";
  const visionModel = health?.vision_model || "qwen/qwen3.8-27b";

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
      className="container py-8 sm:py-12"
    >
      <h1 className="mb-8 font-display text-3xl font-bold sm:mb-10 sm:text-5xl">Settings</h1>

      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        {/* Side nav */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-row gap-2 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-all",
                    tab === t.id
                      ? "bg-primary/15 text-foreground shadow-[0_0_20px_hsl(var(--primary)/0.25)]"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Panels */}
        <div>
          {tab === "account" && (
            <GlassCard className="space-y-6 p-6">
              <div>
                <h2 className="font-display text-xl font-semibold">Signed-In Account</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your chat history and document context are stored privately under this account.
                </p>
              </div>
              <div className="grid gap-3 rounded-xl border border-border/60 bg-surface/60 p-4 text-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:justify-between">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium text-foreground">{user?.name}</span>
                </div>
                <div className="flex flex-col gap-1 border-t border-border/40 pt-3 sm:flex-row sm:justify-between">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-mono text-foreground">{user?.email}</span>
                </div>
              </div>
              <div>
                <AnimatedButton
                  variant="danger"
                  size="sm"
                  onClick={() => void handleLogout()}
                  icon={<LogOut className="h-4 w-4" />}
                >
                  Sign Out
                </AnimatedButton>
              </div>
            </GlassCard>
          )}

          {tab === "model" && (
            <div className="space-y-6">
              <GlassCard className="p-6">
                <h2 className="mb-4 font-display text-xl font-semibold">Backend Connection</h2>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  {backendOnline ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" /> Connected to FastAPI backend
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-destructive">
                      <XCircle className="h-4 w-4" /> Backend offline
                    </span>
                  )}
                  <span className="font-mono text-xs text-muted-foreground">
                    PDF support: {health?.pdf_support ? "Enabled" : "Unavailable"}
                  </span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  The Groq API key and active models are configured securely on the server in{" "}
                  <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-accent">backend/.env</code>.
                </p>
              </GlassCard>

              <GlassCard className="p-6">
                <h2 className="mb-4 font-display text-xl font-semibold">Configured Models</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-accent/40 bg-accent/5 p-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-accent">Text &amp; PDF Chat</p>
                    <p className="mt-1 font-display text-base font-semibold">{textModel}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Used for standard chat, PDF analysis, and follow-up questions with session memory.
                    </p>
                  </div>
                  <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-primary">Image Vision</p>
                    <p className="mt-1 font-display text-base font-semibold">{visionModel}</p>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Automatically selected when you upload PNG, JPG, GIF, or WebP images.
                    </p>
                  </div>
                </div>
              </GlassCard>
            </div>
          )}

          {tab === "appearance" && (
            <div className="space-y-6">
              <GlassCard className="p-6">
                <h2 className="mb-4 font-display text-xl font-semibold">Theme</h2>
                <div className="flex gap-3">
                  {(["dark", "light"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setTheme(t)}
                      className={cn(
                        "flex-1 rounded-xl border p-4 text-left capitalize transition-all",
                        theme === t ? "border-accent bg-accent/5" : "border-border hover:border-accent/40",
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </GlassCard>

              <GlassCard className="p-6">
                <h2 className="mb-4 font-display text-xl font-semibold">Preview Text Size</h2>
                <input
                  type="range"
                  min={14}
                  max={20}
                  value={fontSize}
                  onChange={(e) => setFontSize(parseInt(e.target.value, 10))}
                  className="w-full accent-primary"
                />
                <p className="mt-3 text-muted-foreground" style={{ fontSize: `${fontSize}px` }}>
                  Sample reading text preview at {fontSize}px.
                </p>
              </GlassCard>

              <GlassCard className="p-6">
                <h2 className="mb-4 font-display text-xl font-semibold">Accent Color</h2>
                <div className="flex flex-wrap gap-3">
                  {accentColors.map((c) => (
                    <button
                      key={c.name}
                      onClick={() => setAccent(c.h)}
                      className={cn(
                        "h-10 w-10 rounded-full ring-2 ring-offset-2 ring-offset-background transition-all",
                        accent === c.h ? "scale-110 ring-foreground" : "ring-transparent",
                      )}
                      style={{ backgroundColor: `hsl(${c.h})` }}
                      aria-label={c.name}
                      title={c.name}
                    />
                  ))}
                </div>
              </GlassCard>
            </div>
          )}

          {tab === "shortcuts" && (
            <GlassCard className="overflow-hidden p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface/40">
                    <th className="p-4 text-left font-display font-semibold">Shortcut</th>
                    <th className="p-4 text-left font-display font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Enter", "Send message"],
                    ["Shift + Enter", "New line"],
                    ["Ctrl + K", "New chat"],
                    ["Ctrl + U", "Open upload page"],
                  ].map(([k, a]) => (
                    <tr key={k} className="border-b border-border/40 last:border-none">
                      <td className="p-4">
                        <kbd className="rounded-md border border-border bg-surface px-2 py-1 font-mono text-xs">{k}</kbd>
                      </td>
                      <td className="p-4 text-muted-foreground">{a}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </GlassCard>
          )}

          {tab === "about" && (
            <GlassCard className="space-y-4 p-6">
              <h2 className="font-display text-2xl font-semibold">About StudyAI</h2>
              <p className="text-sm text-muted-foreground">
                Your AI-powered learning companion with private per-user conversational memory.
              </p>
              <div className="grid gap-2 font-mono text-sm">
                <div className="flex justify-between border-b border-border/40 pb-2">
                  <span className="text-muted-foreground">Frontend</span>
                  <span>React · Vite · Tailwind</span>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-2">
                  <span className="text-muted-foreground">Backend</span>
                  <span>FastAPI · SQLite · JWT</span>
                </div>
                <div className="flex justify-between border-b border-border/40 pb-2">
                  <span className="text-muted-foreground">Text Model</span>
                  <span>{textModel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Vision Model</span>
                  <span>{visionModel}</span>
                </div>
              </div>
            </GlassCard>
          )}
        </div>
      </div>
    </motion.div>
  );
}
