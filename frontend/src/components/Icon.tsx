import type { ComponentType } from "react";
import {
  ChartColumn,
  History,
  Home,
  Inbox,
  LogOut,
  QrCode,
  ScanLine,
  User,
  Users,
  Utensils,
  type LucideProps,
} from "lucide-react";

export type IconName =
  | "home"
  | "utensils"
  | "user"
  | "qr"
  | "inbox"
  | "users"
  | "chart"
  | "scan"
  | "history"
  | "logout";

const ICONS: Record<IconName, ComponentType<LucideProps>> = {
  home: Home,
  utensils: Utensils,
  user: User,
  qr: QrCode,
  inbox: Inbox,
  users: Users,
  chart: ChartColumn,
  scan: ScanLine,
  history: History,
  logout: LogOut,
};

export function Icon({ name, ...props }: { name: IconName } & LucideProps) {
  const Component = ICONS[name];
  return <Component aria-hidden="true" {...props} />;
}
