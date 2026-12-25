import { cn } from "@/lib/utils";

export function Brand({ subtitle, className }: { subtitle?: string; className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <img
        src="/images/brand-mark.png"
        alt=""
        aria-hidden="true"
        width={36}
        height={36}
        className="size-9 shrink-0 rounded-lg"
      />
      <span className="leading-tight">
        <span className="block text-base font-semibold tracking-tight">Omprengin</span>
        {subtitle ? <span className="block text-xs text-muted-foreground">{subtitle}</span> : null}
      </span>
    </div>
  );
}
