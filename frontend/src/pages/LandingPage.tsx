import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, BookOpen, Cpu, Eye, FileScan, Github, Lock, Shield, Sparkles, Waves, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { ParticleBackground } from "@/components/ParticleBackground";
import { TypewriterText } from "@/components/TypewriterText";
import { GlassCard } from "@/components/GlassCard";
import { AnimatedButton } from "@/components/AnimatedButton";
import { useAuth } from "@/context/AuthContext";

const features = [
  {
    icon: BookOpen,
    title: "Read Any Document",
    desc: "Upload PDFs of textbooks, research papers, or lecture notes. StudyAI extracts text and keeps it in session context for follow-up questions.",
    gradient: "from-primary/20 to-primary/5",
    iconBg: "bg-primary/15 text-primary",
    accentLine: "bg-gradient-primary",
  },
  {
    icon: Eye,
    title: "Understand Diagrams & Images",
    desc: "Attach photos of charts, equations, or handwritten notes. The vision model analyzes visuals and explains concepts step-by-step.",
    gradient: "from-accent/20 to-accent/5",
    iconBg: "bg-accent/15 text-accent",
    accentLine: "bg-gradient-cyan",
  },
  {
    icon: Waves,
    title: "Real-Time Streaming",
    desc: "Responses stream token-by-token over Server-Sent Events with formatted markdown, tables, and syntax-highlighted code blocks.",
    gradient: "from-gold/20 to-gold/5",
    iconBg: "bg-gold/15 text-gold",
    accentLine: "bg-gradient-gold",
  },
];

const steps = [
  {
    n: "01",
    title: "Sign In",
    desc: "Create your account to keep every chat session and document context strictly private.",
    icon: Lock,
    color: "text-accent",
    iconBg: "bg-accent/15",
  },
  {
    n: "02",
    title: "Upload & Ask",
    desc: "Drop in a PDF or image and ask questions in plain language—follow-ups remember context.",
    icon: Sparkles,
    color: "text-primary",
    iconBg: "bg-primary/15",
  },
  {
    n: "03",
    title: "Learn Faster",
    desc: "Get structured markdown explanations, tables, and code streamed live and saved to history.",
    icon: Zap,
    color: "text-gold",
    iconBg: "bg-gold/15",
  },
];

const capabilities = ["GPT-OSS 120B", "Qwen 3.8 Vision", "Persistent Memory", "PDF & Images"];

function SpotlightCard({
  children,
  className,
  ...rest
}: React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    ref.current.style.setProperty("--mouse-x", `${x}%`);
    ref.current.style.setProperty("--mouse-y", `${y}%`);
  };
  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      className={`spotlight-card ${className ?? ""}`}
      {...rest}
    >
      {children}
    </div>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const { scrollY } = useScroll();
  const headerBg = useTransform(scrollY, [0, 80], ["hsl(224 52% 4% / 0)", "hsl(224 52% 4% / 0.85)"]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
      className="relative min-h-screen overflow-hidden bg-background text-foreground"
    >
      <div className="grid-bg" aria-hidden />

      {/* Ambient orbs */}
      <div className="pointer-events-none fixed left-[10%] top-[20%] h-[500px] w-[500px] rounded-full bg-primary/6 blur-[120px]" aria-hidden />
      <div className="pointer-events-none fixed right-[5%] top-[60%] h-[400px] w-[400px] rounded-full bg-accent/5 blur-[100px]" aria-hidden />

      {/* Top nav */}
      <motion.header
        style={{ backgroundColor: headerBg as unknown as string }}
        className="fixed left-0 right-0 top-0 z-50 border-b border-border/30 backdrop-blur-xl"
      >
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link to="/" className="group flex items-center gap-2.5 font-display text-xl font-bold">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-primary shadow-glow-indigo transition-transform duration-300 group-hover:rotate-6">
              <span className="font-display text-base font-bold text-primary-foreground">S</span>
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent animate-pulse-dot" />
            </span>
            <span>
              Study<span className="text-gradient-cyan">AI</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
            <a href="#features" className="story-link transition-colors hover:text-foreground">Features</a>
            <a href="#how" className="story-link transition-colors hover:text-foreground">How it works</a>
            <a href="#preview" className="story-link transition-colors hover:text-foreground">Preview</a>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/chat">
                <AnimatedButton size="sm" variant="filled" icon={<ArrowRight className="h-4 w-4" />} iconPosition="right">
                  Open Chat
                </AnimatedButton>
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline">
                  Sign In
                </Link>
                <Link to="/signup">
                  <AnimatedButton size="sm" variant="filled" icon={<ArrowRight className="h-4 w-4" />} iconPosition="right">
                    Get Started
                  </AnimatedButton>
                </Link>
              </>
            )}
          </div>
        </div>
      </motion.header>

      {/* Hero */}
      <section className="relative flex min-h-[calc(100vh-1rem)] items-center justify-center overflow-hidden pt-20 pb-16">
        <ParticleBackground />
        <div className="container relative z-10 grid items-center gap-12 py-12 lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="flex flex-wrap items-center gap-2"
            >
              {capabilities.map((label, i) => (
                <motion.span
                  key={label}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 + i * 0.06 }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary/90 backdrop-blur"
                >
                  <span className="h-1 w-1 rounded-full bg-accent" />
                  {label}
                </motion.span>
              ))}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="font-display text-5xl font-extrabold leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl xl:text-[82px]"
            >
              <motion.span
                className="block"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.55 }}
              >
                STUDY{" "}
                <span className="inline-block text-gradient-aurora">
                  <TypewriterText texts={["SMARTER", "FASTER", "DEEPER"]} />
                </span>
              </motion.span>
              <motion.span
                className="block"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.55 }}
              >
                NOT{" "}
                <span className="relative inline-block">
                  HARDER
                  <span className="absolute -bottom-2 left-0 h-[3px] w-full rounded-full bg-gradient-to-r from-primary to-accent opacity-60" />
                </span>
              </motion.span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.28 }}
              className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg"
            >
              Upload PDFs or images and ask questions in natural language.{" "}
              <span className="font-medium text-foreground/85">StudyAI saves your conversation history privately</span>{" "}
              and answers with context-aware streaming powered by Groq.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.36 }}
              className="flex flex-wrap items-center gap-4"
            >
              <Link to={user ? "/chat" : "/signup"}>
                <AnimatedButton size="lg" variant="filled" icon={<ArrowRight className="h-5 w-5" />} iconPosition="right">
                  {user ? "Go to Chat" : "Create Free Account"}
                </AnimatedButton>
              </Link>
              <Link to="/login">
                <AnimatedButton size="lg" variant="ghost">
                  {user ? "Switch Account" : "Sign In"}
                </AnimatedButton>
              </Link>
            </motion.div>
          </div>

          {/* Hero visual — document analysis card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.24, duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative mx-auto flex h-[410px] w-full max-w-md items-center justify-center"
          >
            <div className="absolute inset-0 rounded-[40px] bg-gradient-aurora opacity-50 blur-3xl" />

            <GlassCard variant="neon" className="relative flex h-full w-full flex-col justify-between p-6 animate-float">
              <div className="flex items-center justify-between border-b border-border/50 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-destructive/20 text-destructive shadow-[0_0_12px_hsl(var(--destructive)/0.3)]">
                    <FileScan className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-mono text-xs font-medium text-foreground">study_notes.pdf</p>
                    <p className="font-mono text-[10px] text-muted-foreground">Session Document Context</p>
                  </div>
                </div>
                <span className="rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-accent">
                  READY
                </span>
              </div>

              <div className="relative my-5 space-y-2.5 overflow-hidden">
                {[92, 78, 86, 70, 88, 64, 80, 74, 90].map((w, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="font-mono text-[9px] text-muted-foreground/60">{String(i + 1).padStart(2, "0")}</span>
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${w}%`,
                        background: "linear-gradient(90deg, hsl(var(--primary) / 0.35), hsl(var(--accent) / 0.25))",
                        animation: `shimmerSlide 2.4s ease-in-out ${i * 0.12}s infinite`,
                      }}
                    />
                  </div>
                ))}
                <div className="pointer-events-none absolute inset-0">
                  <div className="h-px w-full bg-accent shadow-glow-cyan animate-scan-y" />
                </div>
              </div>

              <div className="space-y-3 border-t border-border/50 pt-3">
                <div className="grid grid-cols-3 gap-2">
                  {["Summaries", "Tables", "Q&A"].map((tag) => (
                    <div
                      key={tag}
                      className="rounded-lg border border-accent/30 bg-accent/10 p-2 text-center font-mono text-[10px] font-semibold text-accent"
                    >
                      {tag}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/10 px-3 py-2">
                  <Cpu className="h-3 w-3 shrink-0 text-primary" />
                  <span className="font-mono text-[10px] text-primary/90">Groq · GPT-OSS 120B</span>
                  <span className="ml-auto flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse-dot" />
                    STREAM
                  </span>
                </div>
              </div>
            </GlassCard>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="relative border-t border-border/30 py-24">
        <div className="container">
          <div className="mb-16 flex flex-col items-center gap-4 text-center">
            <motion.span
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent"
            >
              <Shield className="h-3 w-3" /> Built for Focused Studying
            </motion.span>
            <motion.h2
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="neon-underline font-display text-3xl font-extrabold sm:text-5xl"
            >
              What StudyAI Can Do
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.08 }}
              className="max-w-lg text-sm text-muted-foreground sm:text-base"
            >
              Your private AI study workspace with persistent conversation memory and multimodal file support.
            </motion.p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ delay: i * 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                >
                  <SpotlightCard className="glass-card group/card relative h-full overflow-hidden p-7 transition-all duration-300 hover:-translate-y-1.5">
                    <div className={`absolute inset-x-0 top-0 h-[2px] ${f.accentLine} opacity-0 transition-opacity duration-300 group-hover/card:opacity-100`} />
                    <div className={`absolute inset-0 bg-gradient-to-br ${f.gradient} opacity-0 transition-opacity duration-300 group-hover/card:opacity-100`} />
                    <div className="relative z-10">
                      <div className={`mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl ${f.iconBg} transition-transform duration-300 group-hover/card:scale-105`}>
                        <Icon className="h-7 w-7" />
                      </div>
                      <h3 className="mb-3 font-display text-xl font-bold">{f.title}</h3>
                      <p className="text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
                    </div>
                  </SpotlightCard>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="relative py-24">
        <div className="absolute inset-0 bg-gradient-mesh opacity-20" />
        <div className="container relative">
          <div className="mb-16 text-center">
            <motion.h2
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="font-display text-3xl font-extrabold sm:text-5xl"
            >
              Three Steps to <span className="text-gradient-primary">Mastery</span>
            </motion.h2>
          </div>

          <div className="relative grid gap-8 md:grid-cols-3">
            <svg
              className="pointer-events-none absolute left-0 right-0 top-10 hidden md:block"
              height="2"
              width="100%"
              aria-hidden
            >
              <defs>
                <linearGradient id="line-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="hsl(244 100% 70% / 0.8)" />
                  <stop offset="50%" stopColor="hsl(187 100% 52% / 0.6)" />
                  <stop offset="100%" stopColor="hsl(43 100% 55% / 0.6)" />
                </linearGradient>
              </defs>
              <line x1="15%" y1="1" x2="85%" y2="1" stroke="url(#line-grad)" strokeWidth="1.5" strokeDasharray="6 8" opacity="0.7" />
            </svg>

            {steps.map((s, i) => {
              const Icon = s.icon;
              return (
                <motion.div
                  key={s.n}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.12, duration: 0.45 }}
                >
                  <GlassCard variant="premium" className="relative h-full p-8 text-center">
                    <div className="relative mx-auto mb-5 inline-flex">
                      <div className={`flex h-16 w-16 items-center justify-center rounded-2xl ${s.iconBg}`}>
                        <Icon className={`h-8 w-8 ${s.color}`} />
                      </div>
                      <span className={`absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background font-mono text-[10px] font-bold ${s.color}`}>
                        {s.n}
                      </span>
                    </div>
                    <h3 className="mb-2 font-display text-2xl font-bold">{s.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
                  </GlassCard>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Preview */}
      <section id="preview" className="relative py-24">
        <div className="container max-w-3xl">
          <div className="mb-12 text-center">
            <motion.h2
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="font-display text-3xl font-extrabold sm:text-5xl"
            >
              See It In <span className="text-gradient-aurora">Action</span>
            </motion.h2>
            <p className="mt-3 text-sm text-muted-foreground sm:text-base">
              Example conversation format rendered with GFM markdown and session memory.
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <GlassCard variant="premium" className="overflow-hidden p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between border-b border-border/50 pb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-primary shadow-glow-indigo">
                    <Sparkles className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <span className="font-display font-semibold">StudyAI Chat</span>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">Preview Example</span>
              </div>

              <div className="space-y-4">
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm border border-primary/20 bg-primary/25 px-4 py-3 text-sm">
                    What are the three stages of cellular respiration?
                  </div>
                </div>

                <div className="flex justify-start">
                  <div className="max-w-[92%] space-y-2.5 rounded-2xl rounded-tl-sm border border-border/60 bg-elevated/80 px-5 py-4 text-sm backdrop-blur">
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-accent">
                        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                        StudyAI
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground/70">GPT-OSS 120B · Groq</span>
                    </div>
                    <ol className="ml-4 list-decimal space-y-1 text-muted-foreground">
                      <li><span className="font-semibold text-foreground">Glycolysis</span> — breaks glucose into pyruvate in the cytoplasm.</li>
                      <li><span className="font-semibold text-foreground">Krebs Cycle</span> — oxidizes pyruvate inside mitochondria.</li>
                      <li><span className="font-semibold text-foreground">Electron Transport Chain</span> — generates the majority of ATP.</li>
                    </ol>
                  </div>
                </div>
              </div>
            </GlassCard>
          </motion.div>

          <div className="mt-8 text-center">
            <Link to={user ? "/chat" : "/signup"}>
              <AnimatedButton size="lg" variant="filled" icon={<ArrowRight className="h-5 w-5" />} iconPosition="right">
                {user ? "Continue Studying" : "Try It Yourself"}
              </AnimatedButton>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative border-t border-border/30 py-10">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
        <div className="container flex flex-col items-center gap-5 text-center text-sm text-muted-foreground md:flex-row md:justify-between md:text-left">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-primary text-xs font-bold text-primary-foreground shadow-glow-indigo">
              S
            </span>
            <span className="font-display font-semibold text-foreground">StudyAI</span>
            <span className="text-border">·</span>
            <span>Your AI-Powered Learning Companion</span>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            <Zap className="h-3 w-3 text-accent" />
            <span>
              Powered by <span className="text-primary">Groq</span> + <span className="text-accent">FastAPI</span>
            </span>
          </div>
          <a
            href="https://github.com"
            target="_blank"
            rel="noreferrer"
            className="story-link inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
          >
            <Github className="h-4 w-4" />
            GitHub
          </a>
        </div>
      </footer>
    </motion.div>
  );
}
