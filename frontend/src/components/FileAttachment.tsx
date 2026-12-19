import { FileText, Image as ImageIcon, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface FileAttachmentProps {
  file: File | null;
  onRemove?: () => void;
  variant?: "pill" | "card";
  className?: string;
}

export function FileAttachment({ file, onRemove, variant = "pill", className }: FileAttachmentProps) {
  const [thumb, setThumb] = useState<string | null>(null);

  useEffect(() => {
    if (file && file.type.startsWith("image/")) {
      const url = URL.createObjectURL(file);
      setThumb(url);
      return () => URL.revokeObjectURL(url);
    }
    setThumb(null);
  }, [file]);

  if (!file) return null;
  const isImage = file.type.startsWith("image/");
  const sizeKb = (file.size / 1024).toFixed(1);

  if (variant === "card") {
    return (
      <div className={cn("glass-card p-3 flex items-center gap-3 max-w-sm", className)}>
        {isImage && thumb ? (
          <div className="relative h-16 w-20 overflow-hidden rounded-md border border-border">
            <img src={thumb} alt={file.name} className="h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="h-px w-full bg-accent shadow-glow-cyan animate-scan-y" />
            </div>
          </div>
        ) : (
          <div className="flex h-16 w-12 items-center justify-center rounded-md bg-destructive/15 text-destructive">
            <FileText className="h-6 w-6" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
          <p className="text-xs text-muted-foreground">{sizeKb} KB · {isImage ? "Image" : "PDF"}</p>
        </div>
        {onRemove && (
          <button
            onClick={onRemove}
            className="rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            aria-label="Remove file"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-2 rounded-full border border-border bg-elevated/80 px-3 py-1.5 text-xs", className)}>
      {isImage ? <ImageIcon className="h-3.5 w-3.5 text-accent" /> : <FileText className="h-3.5 w-3.5 text-destructive" />}
      <span className="max-w-[160px] truncate text-foreground">{file.name}</span>
      <span className="text-muted-foreground">{sizeKb} KB</span>
      {onRemove && (
        <button onClick={onRemove} className="ml-1 text-muted-foreground hover:text-foreground" aria-label="Remove file">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
