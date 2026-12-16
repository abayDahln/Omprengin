import { Utensils } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Utensils className="size-4.5" />
      </span>
      <span className="leading-tight">
        <span className="block text-base font-semibold tracking-tight">Omprengin</span>
        {subtitle ? <span className="block text-xs text-muted-foreground">{subtitle}</span> : null}
      </span>
    </div>
  );
}
