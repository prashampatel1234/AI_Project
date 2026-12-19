import { FileText, X, RotateCcw, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { UploadState } from "@/hooks/useChat";

interface UploadProgressProps {
  state: UploadState;
  onCancel: () => void;
  onRetry: () => void;
  className?: string;
}

export function UploadProgress({ state, onCancel, onRetry, className }: UploadProgressProps) {
  const { fileName, progress, status, error } = state;

  const statusLabel =
    status === "uploading"
      ? `Uploading… ${progress}%`
      : status === "processing"
        ? "Processing on server…"
        : status === "done"
          ? "Upload complete"
          : status === "cancelled"
            ? "Upload cancelled"
            : `Upload failed${error ? ` — ${error}` : ""}`;

  const Icon =
    status === "done"
      ? CheckCircle2
      : status === "error" || status === "cancelled"
        ? AlertTriangle
        : status === "processing"
          ? Loader2
          : FileText;

  const iconClass =
    status === "done"
      ? "text-accent"
      : status === "error" || status === "cancelled"
        ? "text-destructive"
        : status === "processing"
          ? "text-accent animate-spin"
          : "text-accent";

  const isActive = status === "uploading" || status === "processing";
  const isFailed = status === "error" || status === "cancelled";

  return (
    <div className={cn("glass-card p-3 space-y-2", className)} role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary/60">
          <Icon className={cn("h-4 w-4", iconClass)} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{fileName}</p>
          <p
            className={cn(
              "text-xs",
              isFailed ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {statusLabel}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {isFailed && (
            <button
              onClick={onRetry}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs text-foreground hover:border-accent/50 hover:text-accent transition-colors"
              aria-label="Retry upload"
            >
              <RotateCcw className="h-3 w-3" /> Retry
            </button>
          )}
          {isActive && (
            <button
              onClick={onCancel}
              className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-xs text-foreground hover:border-destructive/60 hover:text-destructive transition-colors"
              aria-label="Cancel upload"
            >
              <X className="h-3 w-3" /> Cancel
            </button>
          )}
        </div>
      </div>
      {(isActive || status === "done") && (
        <Progress
          value={progress}
          className={cn(
            "h-1.5",
            status === "processing" && "animate-pulse",
          )}
        />
      )}
    </div>
  );
}
