import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { Icon, type IconName } from "./Icon";

export function QuickLink({ to, icon, title, detail }: { to: string; icon: IconName; title: string; detail: string }) {
  return (
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-2xl bg-surface-container-low p-4 text-on-surface transition-colors hover:bg-surface-container"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-container text-on-primary-container">
        <Icon name={icon} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-on-surface-variant">{detail}</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
