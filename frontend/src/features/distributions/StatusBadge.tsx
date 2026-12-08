import { DISTRIBUTION_STATUS_LABELS, DISTRIBUTION_STATUS_TONES } from "../../lib/labels";
import type { DistributionStatus } from "../../lib/types";

export function StatusBadge({ status }: { status: DistributionStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${DISTRIBUTION_STATUS_TONES[status]}`}>
      {DISTRIBUTION_STATUS_LABELS[status]}
    </span>
  );
}
