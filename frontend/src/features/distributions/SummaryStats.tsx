import { formatNumber } from "../../lib/format";
import type { RecapSummary } from "../../lib/types";

export function SummaryStats({ summary }: { summary: RecapSummary }) {
  const items = [
    { label: "Distribusi", value: summary.count, tone: "border-brand-100 bg-brand-50 text-brand-700" },
    { label: "Diambil", value: summary.picked_up, tone: "border-sky-100 bg-sky-50 text-sky-700" },
    { label: "Kembali", value: summary.returned, tone: "border-emerald-100 bg-emerald-50 text-emerald-700" },
    {
      label: "Selisih",
      value: summary.missing,
      tone: summary.missing > 0 ? "border-red-100 bg-red-50 text-red-700" : "border-line bg-brand-50 text-ink",
    },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => (
        <div key={item.label} className={`rounded-2xl border p-3.5 ${item.tone}`}>
          <dt className="text-xs font-semibold uppercase tracking-[0.08em] opacity-80">{item.label}</dt>
          <dd className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(item.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
