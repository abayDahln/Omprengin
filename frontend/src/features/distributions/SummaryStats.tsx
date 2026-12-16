import { formatNumber } from "../../lib/format";
import type { RecapSummary } from "../../lib/types";
import { cn } from "@/lib/utils";

/** A single typographic metric group; only a real discrepancy uses the error role. */
export function SummaryStats({ summary }: { summary: RecapSummary }) {
  const items = [
    { label: "Distribusi", value: summary.count, alert: false },
    { label: "Diambil", value: summary.picked_up, alert: false },
    { label: "Kembali", value: summary.returned, alert: false },
    { label: "Selisih", value: summary.missing, alert: summary.missing > 0 },
  ];

  return (
    <dl className="grid grid-cols-4">
      {items.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            "flex min-w-0 flex-col gap-1",
            index > 0 && "border-l border-outline-variant pl-2 sm:pl-4",
          )}
        >
          <dt className="truncate text-[11px] leading-4 font-medium text-muted-foreground sm:text-xs">{item.label}</dt>
          <dd className={cn("text-2xl leading-8 font-semibold tracking-tight tabular-nums sm:text-3xl", item.alert ? "text-destructive" : "text-foreground")}>
            {formatNumber(item.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
