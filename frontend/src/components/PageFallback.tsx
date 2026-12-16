import { Loader2 } from "lucide-react";

export function PageFallback() {
  return (
    <div className="grid min-h-[40vh] place-items-center gap-3 text-sm text-muted-foreground">
      <Loader2 className="size-6 animate-spin text-primary" />
      Memuat halaman…
    </div>
  );
}
