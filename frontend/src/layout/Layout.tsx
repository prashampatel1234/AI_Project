import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ChevronRight,
  Clock,
  LogOut,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ModelBadge } from "@/components/ModelBadge";
import { AnimatedButton } from "@/components/AnimatedButton";
import { useAuth } from "@/context/AuthContext";
import { checkHealth } from "@/api/studyai";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const navItems = [
  { to: "/chat", label: "Chat", icon: MessageSquare, color: "text-primary" },
  { to: "/upload", label: "Upload", icon: Upload, color: "text-accent" },
  { to: "/history", label: "History", icon: Clock, color: "text-gold" },
  { to: "/settings", label: "Settings", icon: Settings, color: "text-muted-foreground" },
];

const titles: Record<string, string> = {
  "/chat": "Chat",
  "/upload": "Upload",
  "/history": "History",
  "/settings": "Settings",
};

function getInitials(name?: string, email?: string): string {
  const source = (name || email || "U").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function formatModelLabel(modelId?: string): string {
  if (!modelId) return "GPT-OSS 120B";
  if (modelId.includes("gpt-oss-120b")) return "GPT-OSS 120B";
  if (modelId.includes("gpt-oss-20b")) return "GPT-OSS 20B";
  if (modelId.includes("qwen")) return "Qwen 3.8";
  return modelId.split("/").pop() || modelId;
}

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const basePath = "/" + (location.pathname.split("/")[1] || "chat");
  const title = titles[basePath] ?? "StudyAI";

  const [modelName, setModelName] = useState("GPT-OSS 120B");
  const [backendOnline, setBackendOnline] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void checkHealth().then((info) => {
      if (!active) return;
      setBackendOnline(info.status === "ok");
      if (info.text_model) setModelName(formatModelLabel(info.text_model));
    });
    return () => {
      active = false;
    };
  }, []);

  // Close mobile drawer on navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Keyboard shortcuts: Ctrl+K -> New chat, Ctrl+U -> Upload
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navigate("/chat");
        window.dispatchEvent(new Event("studyai:new-chat"));
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "u") {
        e.preventDefault();
        navigate("/upload");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate]);

  const handleNewChat = () => {
    navigate("/chat");
    window.dispatchEvent(new Event("studyai:new-chat"));
  };

  const handleClear = () => {
    window.dispatchEvent(new Event("studyai:clear-chat"));
  };

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out successfully");
    navigate("/login", { replace: true, state: null });
  };

  const initials = getInitials(user?.name, user?.email);

  const renderSidebarContent = (showLabels: boolean) => (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <motion.div
            whileHover={{ rotate: 8, scale: 1.06 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary shadow-glow-indigo"
          >
            <span className="font-display text-lg font-extrabold text-primary-foreground">S</span>
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent animate-pulse-dot shadow-glow-cyan" />
          </motion.div>
          <AnimatePresence>
            {showLabels && (
              <motion.span
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18 }}
                className="whitespace-nowrap font-display text-lg font-bold"
              >
                Study<span className="text-gradient-cyan">AI</span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        {mobileOpen && (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="mt-2 flex flex-1 flex-col gap-1.5 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.to}
              className="relative"
              onMouseEnter={() => setHoveredNav(item.to)}
              onMouseLeave={() => setHoveredNav(null)}
            >
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "relative flex h-11 items-center gap-3.5 rounded-xl px-3 text-sm font-medium transition-all duration-200",
                    "text-sidebar-foreground/65 hover:text-foreground",
                    isActive && "bg-primary/12 text-foreground shadow-[0_0_20px_hsl(var(--primary)/0.22)]",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId={mobileOpen ? "nav-rail-mobile" : "nav-rail"}
                        className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-gradient-to-b from-primary to-accent shadow-glow-indigo"
                      />
                    )}
                    {hoveredNav === item.to && !isActive && !mobileOpen && (
                      <motion.span
                        layoutId="nav-hover-bg"
                        className="absolute inset-0 rounded-xl bg-secondary/45"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14 }}
                      />
                    )}
                    <Icon
                      className={cn(
                        "relative h-5 w-5 shrink-0 transition-colors duration-200",
                        isActive ? item.color : "",
                      )}
                    />
                    <AnimatePresence>
                      {showLabels && (
                        <motion.span
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -6 }}
                          transition={{ duration: 0.16 }}
                          className="relative whitespace-nowrap"
                        >
                          {item.label}
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {!showLabels && hoveredNav === item.to && (
                      <motion.div
                        initial={{ opacity: 0, x: -4, scale: 0.95 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        exit={{ opacity: 0 }}
                        className="pointer-events-none absolute left-[calc(100%+12px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-border bg-elevated px-3 py-1.5 text-xs font-medium text-foreground shadow-elevated"
                      >
                        {item.label}
                        <ChevronRight className="ml-1 inline h-3 w-3 text-muted-foreground" />
                      </motion.div>
                    )}
                  </>
                )}
              </NavLink>
            </div>
          );
        })}
      </nav>

      {/* User & Logout */}
      <div className="space-y-3 border-t border-sidebar-border p-3">
        <div className="flex items-center gap-3 px-1">
          <div className="relative shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-primary font-display text-xs font-extrabold text-primary-foreground ring-2 ring-primary/30">
              {initials}
            </div>
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-sidebar bg-emerald-400" />
          </div>
          <AnimatePresence>
            {showLabels && (
              <motion.div
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.16 }}
                className="min-w-0 flex-1 overflow-hidden"
              >
                <p className="truncate text-sm font-semibold text-sidebar-foreground">
                  {user?.name || "Student"}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {user?.email || ""}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <button
          onClick={handleLogout}
          title="Sign out"
          aria-label="Logout"
          className={cn(
            "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all",
            "text-muted-foreground hover:bg-destructive/12 hover:text-destructive",
            !showLabels && "justify-center px-0",
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {showLabels && <span className="whitespace-nowrap">Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen w-full bg-background text-foreground">
      <div className="grid-bg" aria-hidden />

      {/* Desktop Sidebar */}
      <aside
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className={cn(
          "fixed left-0 top-0 z-40 hidden h-screen border-r border-sidebar-border bg-sidebar/90 backdrop-blur-2xl transition-[width] duration-300 ease-out md:block",
          expanded ? "w-[240px]" : "w-[72px]",
          "shadow-[2px_0_40px_-10px_hsl(var(--primary)/0.4)]",
        )}
      >
        <div className="absolute right-0 top-0 bottom-0 w-px bg-gradient-to-b from-primary/0 via-primary/30 to-accent/0" />
        {renderSidebarContent(expanded)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-background/70 backdrop-blur-sm md:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="fixed left-0 top-0 z-50 h-screen w-[256px] border-r border-sidebar-border bg-sidebar/95 backdrop-blur-2xl md:hidden"
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main column */}
      <div className="flex min-h-screen w-full flex-col md:pl-[72px]">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/50 bg-background/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-muted-foreground hover:bg-secondary hover:text-foreground md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="relative flex items-center gap-2">
              <span className="hidden font-display text-muted-foreground/50 sm:inline">/</span>
              <span className="truncate font-display text-lg font-semibold text-foreground">{title}</span>
              <span className="absolute -bottom-1 left-0 hidden h-[2px] w-10 rounded-full bg-gradient-primary sm:left-4 sm:block" />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:block">
              <ModelBadge model={modelName} provider="Groq" online={backendOnline} />
            </div>
            <AnimatedButton
              size="sm"
              variant="filled"
              icon={<Plus className="h-4 w-4" />}
              onClick={handleNewChat}
              className="px-3 sm:px-4"
            >
              <span className="hidden sm:inline">New Chat</span>
            </AnimatedButton>
            {basePath === "/chat" && (
              <button
                onClick={handleClear}
                className="rounded-xl p-2 text-muted-foreground transition-all hover:bg-destructive/10 hover:text-destructive"
                aria-label="Clear chat"
                title="Clear chat"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-surface/60 px-2.5 py-2 text-xs font-medium text-muted-foreground transition-all hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive sm:px-3"
              aria-label="Logout"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden lg:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
