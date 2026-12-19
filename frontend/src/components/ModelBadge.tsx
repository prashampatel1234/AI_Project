interface ModelBadgeProps {
  model?: string;
  provider?: string;
  online?: boolean;
}

export function ModelBadge({ model = "GPT-OSS 120B", provider = "Groq", online = true }: ModelBadgeProps) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-elevated/70 px-3 py-1.5 text-xs font-medium backdrop-blur">
      <span className="relative flex h-2 w-2">
        <span
          className={`absolute inline-flex h-full w-full rounded-full ${online ? "bg-emerald-400" : "bg-muted-foreground"} opacity-75 ${online ? "animate-pulse-dot" : ""}`}
        />
        <span className={`relative inline-flex h-2 w-2 rounded-full ${online ? "bg-emerald-400" : "bg-muted-foreground"}`} />
      </span>
      <span className="font-mono text-foreground">{model}</span>
      <span className="text-muted-foreground">·</span>
      <span className="text-muted-foreground">{online ? provider : "Offline"}</span>
    </div>
  );
}
