import { cn } from "@/lib/utils";

interface StreamingTextProps {
  text: string;
  isStreaming?: boolean;
  className?: string;
}

export function StreamingText({ text, isStreaming, className }: StreamingTextProps) {
  return (
    <span className={cn("whitespace-pre-wrap", className)}>
      {text}
      {isStreaming && (
        <span className="ml-0.5 inline-block h-[1em] w-[2px] -mb-1 bg-accent animate-blink" aria-hidden />
      )}
    </span>
  );
}
