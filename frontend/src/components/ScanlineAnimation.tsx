import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ScanlineAnimationProps {
  children: ReactNode;
  className?: string;
}

export function ScanlineAnimation({ children, className }: ScanlineAnimationProps) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      {children}
      <div className="pointer-events-none absolute inset-0">
        <div className="h-px w-full bg-accent/80 shadow-glow-cyan animate-scan-y" />
      </div>
    </div>
  );
}
