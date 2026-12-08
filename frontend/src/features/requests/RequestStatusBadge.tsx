import { REQUEST_STATUS_LABELS, REQUEST_STATUS_TONES } from "../../lib/labels";
import type { RequestStatus } from "../../lib/types";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${REQUEST_STATUS_TONES[status]}`}>
      {REQUEST_STATUS_LABELS[status]}
    </span>
  );
}
