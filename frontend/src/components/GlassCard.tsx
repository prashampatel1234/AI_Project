import { cn } from "@/lib/utils";
import type { HTMLAttributes, ReactNode } from "react";

interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  glowColor?: "indigo" | "cyan" | "gold" | "violet" | "none";
  variant?: "default" | "premium" | "neon";
}

const glowMap = {
  indigo: "hover:shadow-glow-indigo",
  cyan: "hover:shadow-glow-cyan",
  gold: "hover:shadow-glow-gold",
  violet: "hover:shadow-glow-violet",
  none: "",
};

const variantMap = {
  default: "glass-card",
  premium: "glass-premium",
  neon: "glass-neon",
};

export function GlassCard({
  children,
  className,
  glowColor = "none",
  variant = "default",
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={cn(
        variantMap[variant],
        "transition-all duration-300",
        glowMap[glowColor],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
