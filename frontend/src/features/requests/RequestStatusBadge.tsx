import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { REQUEST_STATUS_LABELS, REQUEST_STATUS_TONES } from "../../lib/labels";
import type { RequestStatus } from "../../lib/types";

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <Badge variant="outline" className={cn("font-medium", REQUEST_STATUS_TONES[status])}>
      {REQUEST_STATUS_LABELS[status]}
    </Badge>
  );
}
