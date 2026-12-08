import { LOGISTICS_LABELS, LOGISTICS_TONES } from "../../lib/labels";
import type { LogisticsStatus } from "../../lib/types";

export function LogisticsBadge({ status }: { status: LogisticsStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${LOGISTICS_TONES[status]}`}>
      {LOGISTICS_LABELS[status]}
    </span>
  );
}
