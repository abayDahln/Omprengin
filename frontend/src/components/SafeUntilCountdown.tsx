import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime } from "../lib/dates";

function remainingLabel(remainingMs: number): string {
  const minutes = Math.max(0, Math.ceil(remainingMs / 60_000));
  if (minutes < 1) return "kurang dari 1 menit";
  if (minutes < 60) return `${minutes} menit`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} jam ${rest} menit` : `${hours} jam`;
}

/** PRD FR-05: the safe-to-eat deadline must count down and turn red once passed. */
export function SafeUntilCountdown({
  safeUntil,
  className,
}: {
  safeUntil: string;
  className?: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const deadline = new Date(safeUntil).getTime();
  if (!Number.isFinite(deadline)) return null;

  const remaining = deadline - now;
  const expired = remaining <= 0;
  const time = formatTime(safeUntil);

  return (
    <span
      title={`Batas aman konsumsi ${time} WIB`}
      className={cn("inline-flex flex-wrap items-center gap-1.5 text-xs", className)}
    >
      <Clock3 className={cn("size-3.5 shrink-0", expired ? "text-destructive" : "text-muted-foreground")} />
      <span className="text-muted-foreground">Batas aman konsumsi</span>
      <span className={cn("font-medium", expired ? "text-destructive" : "text-foreground")}>
        {expired ? "sudah lewat" : `sisa ${remainingLabel(remaining)}`}
      </span>
      <span className="text-muted-foreground">· {time} WIB</span>
    </span>
  );
}
