import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { DISTRIBUTION_STATUS_LABELS, DISTRIBUTION_STATUS_TONES } from "../../lib/labels";
import type { DistributionStatus } from "../../lib/types";

export function StatusBadge({ status }: { status: DistributionStatus }) {
  return (
    <Badge variant="outline" className={cn("font-medium", DISTRIBUTION_STATUS_TONES[status])}>
      {DISTRIBUTION_STATUS_LABELS[status]}
    </Badge>
  );
}
