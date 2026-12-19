import { ThumbsUp, ThumbsDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Reaction } from "@/types";

interface MessageReactionsProps {
  reaction?: Reaction;
  onReact: (r: Reaction) => void;
  className?: string;
}

export function MessageReactions({ reaction, onReact, className }: MessageReactionsProps) {
  return (
    <div className={cn("mt-3 flex items-center gap-1.5 border-t border-border/40 pt-2", className)}>
      <span className="mr-1 text-xs text-muted-foreground">Was this helpful?</span>
      <button
        type="button"
        onClick={() => onReact("up")}
        aria-label="Thumbs up"
        aria-pressed={reaction === "up"}
        className={cn(
          "rounded-full p-1.5 transition-all",
          reaction === "up"
            ? "bg-accent/20 text-accent shadow-glow-cyan"
            : "text-muted-foreground hover:bg-secondary hover:text-accent",
        )}
      >
        <ThumbsUp className={cn("h-3.5 w-3.5", reaction === "up" && "fill-current")} />
      </button>
      <button
        type="button"
        onClick={() => onReact("down")}
        aria-label="Thumbs down"
        aria-pressed={reaction === "down"}
        className={cn(
          "rounded-full p-1.5 transition-all",
          reaction === "down"
            ? "bg-destructive/20 text-destructive"
            : "text-muted-foreground hover:bg-secondary hover:text-destructive",
        )}
      >
        <ThumbsDown className={cn("h-3.5 w-3.5", reaction === "down" && "fill-current")} />
      </button>
    </div>
  );
}
