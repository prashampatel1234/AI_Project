import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";

type Variant = "filled" | "ghost" | "glow" | "cyan" | "premium" | "danger";
type Size = "sm" | "md" | "lg";

interface AnimatedButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  children?: ReactNode;
}

const variantClasses: Record<Variant, string> = {
  filled:
    "bg-gradient-primary text-primary-foreground shadow-[0_0_24px_hsl(var(--primary)/0.45)] hover:shadow-glow-indigo relative overflow-hidden",
  ghost:
    "bg-transparent border border-accent/50 text-accent hover:bg-accent/10 hover:border-accent hover:shadow-[0_0_20px_hsl(var(--accent)/0.3)]",
  glow:
    "bg-primary text-primary-foreground shadow-glow-indigo animate-glow-pulse",
  cyan:
    "bg-gradient-cyan text-accent-foreground shadow-[0_0_20px_hsl(var(--accent)/0.5)] hover:shadow-glow-cyan",
  premium:
    "text-primary-foreground relative overflow-hidden bg-gradient-gold shadow-glow-gold hover:shadow-[0_0_40px_hsl(43_100%_55%/0.6)]",
  danger:
    "bg-destructive/90 text-destructive-foreground hover:bg-destructive shadow-[0_0_20px_hsl(var(--destructive)/0.35)]",
};

const sizeClasses: Record<Size, string> = {
  sm: "h-9 px-4 text-sm gap-1.5",
  md: "h-11 px-6 text-base gap-2",
  lg: "h-14 px-8 text-lg gap-2.5",
};

export function AnimatedButton({
  variant = "filled",
  size = "md",
  icon,
  iconPosition = "left",
  children,
  className,
  ...rest
}: AnimatedButtonProps) {
  return (
    <motion.button
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 500, damping: 28 }}
      className={cn(
        "relative inline-flex items-center justify-center rounded-full font-semibold font-display tracking-wide transition-all duration-300",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:opacity-50 disabled:pointer-events-none",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...rest}
    >
      {/* Light-ray shimmer sweep */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full overflow-hidden"
        aria-hidden
      >
        <span className="absolute inset-0 translate-x-[-120%] skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/15 to-transparent transition-transform duration-700 hover:translate-x-[120%] group-hover:translate-x-[120%]" />
      </span>

      {icon && iconPosition === "left" && (
        <span className="relative inline-flex shrink-0">{icon}</span>
      )}
      {children && <span className="relative">{children}</span>}
      {icon && iconPosition === "right" && (
        <span className="relative inline-flex shrink-0">{icon}</span>
      )}
    </motion.button>
  );
}
