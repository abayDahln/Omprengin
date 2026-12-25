import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { LOGISTICS_LABELS } from "../../lib/labels";
import type { LogisticsStatus } from "../../lib/types";

const STEPS: { status: LogisticsStatus; label: string }[] = [
  { status: "no_activity", label: "Belum aktif" },
  { status: "cooking", label: "Dimasak" },
  { status: "in_transit", label: "Dikirim" },
  { status: "arrived", label: "Sampai" },
  { status: "containers_returned", label: "Dikembalikan" },
];

export function LogisticsStepper({
  status,
  className,
}: {
  status: LogisticsStatus;
  className?: string;
}) {
  const currentIndex = Math.max(
    0,
    STEPS.findIndex((step) => step.status === status),
  );
  const allDone = status === "containers_returned";

  return (
    <ol className={cn("flex w-full items-start", className)} aria-label="Tahapan MBG">
      {STEPS.map((step, index) => {
        const done = allDone || index < currentIndex;
        const active = !allDone && index === currentIndex;
        const last = index === STEPS.length - 1;

        return (
          <li key={step.status} className="relative flex flex-1 flex-col items-center gap-1.5">
            {!last ? (
              <span
                aria-hidden="true"
                className={cn(
                  "absolute top-3.5 left-1/2 h-0.5 w-full",
                  done || active ? "bg-primary" : "bg-outline-variant",
                )}
              />
            ) : null}

            <span
              aria-current={active ? "step" : undefined}
              className={cn(
                "relative z-10 grid size-7 place-items-center rounded-full border-2 text-[11px] font-semibold transition-colors",
                done
                  ? "border-primary bg-primary text-primary-foreground"
                  : active
                    ? "border-primary bg-surface text-primary ring-4 ring-primary/15"
                    : "border-outline-variant bg-surface text-on-surface-variant",
              )}
            >
              {done ? <Check className="size-3.5" /> : index + 1}
            </span>

            <span
              className={cn(
                "text-center text-[10px] leading-tight",
                active ? "font-semibold text-primary" : "text-on-surface-variant",
              )}
            >
              {step.label}
            </span>
            <span className="sr-only">
              {LOGISTICS_LABELS[step.status]}
              {done ? ", selesai" : active ? ", sedang berlangsung" : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
