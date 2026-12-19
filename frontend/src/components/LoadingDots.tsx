import { cn } from "@/lib/utils";

export function LoadingDots({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)} aria-label="Loading">
      <span className="h-1.5 w-1.5 rounded-full bg-accent animate-typing-dot" style={{ animationDelay: "0ms" }} />
      <span className="h-1.5 w-1.5 rounded-full bg-accent animate-typing-dot" style={{ animationDelay: "180ms" }} />
      <span className="h-1.5 w-1.5 rounded-full bg-accent animate-typing-dot" style={{ animationDelay: "360ms" }} />
    </span>
  );
}
