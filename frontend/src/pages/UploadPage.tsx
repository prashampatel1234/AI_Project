import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  FileText,
  HardDrive,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Trash2,
  Upload as UploadIcon,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { GlassCard } from "@/components/GlassCard";
import { useAuth } from "@/context/AuthContext";
import type { RecentFile } from "@/types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function relTime(ts: number) {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d > 1 ? "s" : ""} ago`;
}

function fmtSize(bytes: number) {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

const formats = [
  {
    icon: FileText,
    color: "text-destructive",
    iconBg: "bg-destructive/15",
    borderColor: "border-l-destructive/60",
    glowColor: "hover:shadow-[0_0_24px_hsl(var(--destructive)/0.25)]",
    title: "PDF Documents",
    desc: "Textbooks, papers, notes, assignments",
    badge: "Active",
    badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  {
    icon: ImageIcon,
    color: "text-accent",
    iconBg: "bg-accent/15",
    borderColor: "border-l-accent/60",
    glowColor: "hover:shadow-glow-cyan",
    title: "Images & Photos",
    desc: "Diagrams, charts, handwritten notes, screenshots",
    badge: "Active",
    badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  },
  {
    icon: Lock,
    color: "text-muted-foreground",
    iconBg: "bg-muted/30",
    borderColor: "border-l-border",
    glowColor: "",
    title: "More Formats",
    desc: "DOCX, PPTX, TXT planned",
    badge: "Soon",
    badgeColor: "bg-gold/15 text-gold border-gold/30",
    soon: true,
  },
];

export default function UploadPage() {
  const { user } = useAuth();
  const storageKey = user ? `studyai.recent_files.${user.id}` : "studyai.recent_files";
  const [files, setFiles] = useState<RecentFile[]>([]);
  const [hover, setHover] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setFiles(raw ? (JSON.parse(raw) as RecentFile[]) : []);
    } catch {
      setFiles([]);
    }
  }, [storageKey]);

  const persist = (list: RecentFile[]) => {
    setFiles(list);
    localStorage.setItem(storageKey, JSON.stringify(list));
  };

  const onFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files];
    let added = 0;
    Array.from(list).forEach((f) => {
      const isImage = f.type.startsWith("image/");
      const isPdf = f.type === "application/pdf";
      if (!isImage && !isPdf) {
        toast.error(`Skipped ${f.name}`, { description: "Unsupported format" });
        return;
      }
      next.unshift({
        id: Math.random().toString(36).slice(2),
        name: f.name,
        type: isPdf ? "pdf" : "image",
        size: f.size,
        uploadedAt: Date.now(),
      });
      added += 1;
    });
    if (added > 0) {
      persist(next.slice(0, 12));
      toast.success("File tracked", { description: "Attach it inside Chat to analyze with AI." });
    }
  };

  const removeFile = (id: string) => {
    persist(files.filter((f) => f.id !== id));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3 }}
      className="container py-8 sm:py-12"
    >
      {/* Page header */}
      <div className="mb-10">
        <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary/90">
          <HardDrive className="h-3 w-3" /> Document Hub
        </span>
        <h1 className="font-display text-3xl font-extrabold sm:text-5xl">Upload Your Files</h1>
        <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
          Keep track of study materials here, or attach PDFs and images directly in Chat for instant analysis.
        </p>
      </div>

      {/* Drop zone */}
      <motion.div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setHover(true);
        }}
        onDragLeave={() => setHover(false)}
        onDrop={(e) => {
          e.preventDefault();
          setHover(false);
          onFiles(e.dataTransfer.files);
        }}
        animate={hover ? { scale: 1.01 } : { scale: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className={cn(
          "relative mx-auto flex h-[280px] w-full max-w-2xl cursor-pointer items-center justify-center overflow-hidden rounded-3xl transition-all duration-300 sm:h-[300px]",
          hover ? "bg-accent/5 shadow-glow-cyan" : "bg-surface/50 hover:bg-surface/70",
        )}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="border-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={hover ? "hsl(187 100% 52%)" : "hsl(244 100% 70%)"} />
              <stop offset="50%" stopColor={hover ? "hsl(210 100% 62%)" : "hsl(265 100% 70%)"} />
              <stop offset="100%" stopColor={hover ? "hsl(187 100% 52%)" : "hsl(244 100% 70%)"} />
            </linearGradient>
          </defs>
          <rect
            x="4"
            y="4"
            width="calc(100% - 8px)"
            height="calc(100% - 8px)"
            rx="24"
            fill="none"
            stroke="url(#border-grad)"
            strokeWidth={hover ? "2" : "1.5"}
            strokeDasharray="10 8"
          />
        </svg>

        <AnimatePresence>
          {hover && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 rounded-3xl bg-gradient-to-br from-accent/10 via-primary/5 to-accent/8"
            />
          )}
        </AnimatePresence>

        <div className="relative z-10 flex flex-col items-center gap-4 px-8 text-center">
          <motion.div
            animate={hover ? { scale: 1.08, rotate: 4 } : { scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-primary p-4 shadow-glow-indigo sm:h-[72px] sm:w-[72px]"
          >
            <UploadIcon className="h-7 w-7 text-primary-foreground sm:h-8 sm:w-8" />
          </motion.div>
          <div>
            <p className="font-display text-xl font-bold sm:text-2xl">
              {hover ? "Release to add file!" : "Drag & Drop your files"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              or <span className="font-medium text-accent">click to browse</span>
            </p>
          </div>
          <p className="font-mono text-xs text-muted-foreground/70">PDF · PNG · JPG · WEBP</p>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.png,.jpg,.jpeg,.webp"
          multiple
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
      </motion.div>

      {/* Format cards */}
      <div className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-3">
        {formats.map((f, i) => {
          const Icon = f.icon;
          return (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07 }}
            >
              <GlassCard
                className={cn(
                  "relative h-full overflow-hidden border-l-2 p-5 transition-all duration-300",
                  f.borderColor,
                  f.glowColor,
                  f.soon && "opacity-65",
                )}
              >
                <div className="flex items-start justify-between">
                  <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", f.iconBg, f.color)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className={cn("rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold", f.badgeColor)}>
                    {f.badge}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-lg font-bold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
              </GlassCard>
            </motion.div>
          );
        })}
      </div>

      {/* Recent files */}
      <div className="mx-auto mt-14 max-w-5xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
            <Clock className="h-4 w-4" />
          </div>
          <h2 className="font-display text-2xl font-bold">Recent Files</h2>
          <span className="ml-auto rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-xs text-muted-foreground">
            {files.length} {files.length === 1 ? "file" : "files"}
          </span>
        </div>

        {files.length === 0 ? (
          <GlassCard className="p-10 text-center">
            <p className="text-sm text-muted-foreground">
              No files added yet. Upload a PDF or image above to keep track of it here, or attach files directly inside{" "}
              <button onClick={() => navigate("/chat")} className="font-medium text-accent hover:underline">
                Chat
              </button>
              .
            </p>
          </GlassCard>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {files.map((f, idx) => (
              <motion.div
                key={f.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
              >
                <GlassCard className="group relative overflow-hidden p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-elevated">
                  <div
                    className={cn(
                      "absolute inset-x-0 top-0 h-[2px] opacity-0 transition-opacity duration-300 group-hover:opacity-100",
                      f.type === "pdf" ? "bg-gradient-to-r from-destructive/60 to-destructive/30" : "bg-gradient-cyan",
                    )}
                  />

                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                        f.type === "pdf" ? "bg-destructive/15 text-destructive" : "bg-accent/15 text-accent",
                      )}
                    >
                      {f.type === "pdf" ? <FileText className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{f.name}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{fmtSize(f.size)}</span>
                        <span className="text-border">·</span>
                        <span>{relTime(f.uploadedAt)}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => removeFile(f.id)}
                      className="rounded-lg p-1.5 text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Remove ${f.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <motion.button
                    onClick={() => navigate("/chat")}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className={cn(
                      "mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-semibold transition-all",
                      f.type === "pdf"
                        ? "border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15"
                        : "border border-accent/30 bg-accent/10 text-accent hover:bg-accent/15",
                    )}
                  >
                    <MessageSquare className="h-4 w-4" />
                    Open in Chat
                  </motion.button>
                </GlassCard>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
