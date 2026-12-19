import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface TypewriterTextProps {
  texts: string[];
  speed?: number;
  pause?: number;
  loop?: boolean;
  className?: string;
}

export function TypewriterText({
  texts,
  speed = 110,
  pause = 1400,
  loop = true,
  className,
}: TypewriterTextProps) {
  const [index, setIndex] = useState(0);
  const [sub, setSub] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = texts[index] ?? "";
    let timer: number;
    if (!deleting && sub === current) {
      timer = window.setTimeout(() => setDeleting(true), pause);
    } else if (deleting && sub === "") {
      const next = (index + 1) % texts.length;
      if (!loop && next === 0) return;
      setDeleting(false);
      setIndex(next);
    } else {
      timer = window.setTimeout(
        () => {
          setSub(deleting ? current.slice(0, sub.length - 1) : current.slice(0, sub.length + 1));
        },
        deleting ? speed / 2 : speed,
      );
    }
    return () => window.clearTimeout(timer);
  }, [sub, deleting, index, texts, speed, pause, loop]);

  return (
    <span className={cn("inline-flex items-center", className)}>
      <span>{sub}</span>
      <span className="ml-1 inline-block h-[0.85em] w-[3px] bg-accent animate-blink" aria-hidden />
    </span>
  );
}
