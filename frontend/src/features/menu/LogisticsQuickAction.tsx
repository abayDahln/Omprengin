import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { errorMessage } from "../../lib/http";
import { LOGISTICS_OPTIONS } from "../../lib/labels";
import type { LogisticsStatus, Menu } from "../../lib/types";
import { updateMenuLogistics } from "./api";
import { LogisticsStepper } from "./LogisticsStepper";

export function LogisticsQuickAction({
  menu,
  onUpdated,
}: {
  menu: Menu | null;
  onUpdated: (menu: Menu) => void;
}) {
  const [pending, setPending] = useState<LogisticsStatus | null>(null);
  // Status is progressive: once the admin advances (or skips) ahead, the earlier
  // steps are locked so the workflow cannot move backwards.
  const currentIndex = menu
    ? LOGISTICS_OPTIONS.findIndex((option) => option.value === menu.logisticsStatus)
    : 0;

  async function changeStatus(status: LogisticsStatus) {
    if (!menu || status === menu.logisticsStatus || pending) return;
    setPending(status);
    try {
      onUpdated(await updateMenuLogistics(menu.id, status));
      toast.success("Status MBG diperbarui.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="px-4 py-3">
        <CardTitle className="text-base">Status MBG</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 px-4 pb-4">
        <LogisticsStepper status={menu?.logisticsStatus ?? "no_activity"} />

        {!menu ? <p className="text-sm text-muted-foreground">Menu belum dibuat.</p> : null}

        <div className="grid grid-cols-5 gap-2">
          {LOGISTICS_OPTIONS.map((option, index) => {
            const active = menu
              ? option.value === menu.logisticsStatus
              : option.value === "no_activity";
            const passed = index < currentIndex;
            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={active ? "secondary" : "outline"}
                loading={pending === option.value}
                disabled={!menu || passed || (pending !== null && pending !== option.value)}
                className="h-auto w-full py-2 text-xs leading-tight whitespace-normal"
                onClick={() => void changeStatus(option.value)}
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
