import { Spinner } from "./ui/Spinner";

export function PageFallback() {
  return (
    <div className="grid min-h-[40vh] place-items-center gap-3 text-sm text-muted">
      <Spinner className="size-7 text-brand-500" />
      Memuat halaman…
    </div>
  );
}
