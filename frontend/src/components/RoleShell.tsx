import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { LogOut } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Brand } from "./Brand";
import { Icon } from "./Icon";
import { OfflineBanner } from "./OfflineBanner";
import { PageFallback } from "./PageFallback";
import { useAuth } from "../features/auth/auth-context";
import { ROLE_LABEL } from "../features/auth/role-home";
import { MOBILE_NAV_ITEMS, NAV_ITEMS, SCAN_ACTION, type NavItem } from "../features/navigation/nav-items";
import { streamPendingCount } from "../features/requests/api";
import { cn } from "@/lib/utils";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function RequestBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground",
        className,
      )}
      aria-label={count > 99 ? "Lebih dari 99 request menunggu" : `${count} request menunggu`}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function DesktopNav({ item, badge = 0 }: { item: NavItem; badge?: number }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          "flex h-12 items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors",
          isActive
            ? "bg-secondary-container text-on-secondary-container"
            : "text-on-surface-variant hover:bg-on-surface/8 hover:text-on-surface",
        )
      }
    >
      <Icon name={item.icon} className="size-4.5" />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      <RequestBadge count={badge} />
    </NavLink>
  );
}

function MobileTab({ item, badge = 0 }: { item: NavItem; badge?: number }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className="flex flex-col items-center justify-center gap-1 px-1 py-1 text-[11px] font-medium transition-colors"
    >
      {({ isActive }) => (
        <>
          <span className="relative">
            <span
              className={cn(
                "grid h-8 min-w-16 place-items-center rounded-full transition-colors",
                isActive
                  ? "bg-secondary-container text-on-secondary-container"
                  : "text-on-surface-variant",
              )}
            >
              <Icon name={item.icon} className={cn("size-5", isActive ? "stroke-[2.4]" : "")} />
            </span>
            <RequestBadge count={badge} className="absolute -top-1 right-1" />
          </span>
          <span className={cn("max-w-full truncate", isActive ? "text-on-surface" : "text-on-surface-variant")}>
            {item.label}
          </span>
        </>
      )}
    </NavLink>
  );
}

export function RoleShell() {
  const { session, logout } = useAuth();
  const role = session?.user.role;
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    if (role !== "STAFF_SEKOLAH") return;

    const controller = new AbortController();
    let stopped = false;
    let retryTimer: number | undefined;

    const connect = async () => {
      if (stopped || controller.signal.aborted) return;
      try {
        await streamPendingCount((count) => {
          if (!stopped) setPendingCount(count);
        }, controller.signal);
      } catch {
        // Reconnect below; the badge keeps its last value in the meantime.
      }
      if (stopped || controller.signal.aborted) return;
      retryTimer = window.setTimeout(() => {
        retryTimer = undefined;
        void connect();
      }, 2000);
    };

    void connect();
    return () => {
      stopped = true;
      controller.abort();
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [role, session?.token]);

  if (!session) return null;
  const { user } = session;
  const items = NAV_ITEMS[user.role];
  const mobileItems = MOBILE_NAV_ITEMS[user.role];
  const scan = SCAN_ACTION[user.role];
  const leftCount = Math.ceil(mobileItems.length / 2);
  const columns = mobileItems.length + (scan ? 1 : 0);
  const badgeFor = (item: NavItem) => (item.to === "/staff/requests" ? pendingCount : 0);

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-outline-variant/60 bg-card text-sidebar-foreground lg:flex">
        <div className="flex h-16 items-center px-4">
          <Brand subtitle="Distribusi ompreng MBG" />
        </div>

        <div className="px-3 py-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-secondary-container p-3">
            <Avatar className="size-8">
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                {initials(user.name)}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{user.name}</span>
              <span className="block text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</span>
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-1" aria-label="Navigasi utama">
          {items.map((item) => (
            <DesktopNav key={item.to} item={item} badge={badgeFor(item)} />
          ))}
        </nav>

        <div className="p-3">
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start text-muted-foreground"
            onClick={() => void logout()}
          >
            <LogOut className="size-4.5" />
            Keluar
          </Button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-4xl bg-surface px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          <OfflineBanner />
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 lg:hidden" aria-label="Navigasi bawah">
        <div className="relative mx-auto max-w-lg">
          {scan ? (
            <NavLink
              to={scan.to}
              aria-label={scan.label}
              className="absolute -top-5 left-1/2 z-10 grid size-14 -translate-x-1/2 place-items-center rounded-2xl bg-primary-container text-on-primary-container shadow-elevation-2 transition active:scale-95"
            >
              <Icon name={scan.icon} className="size-6" />
            </NavLink>
          ) : null}

          <div className="safe-bottom rounded-t-[28px] border-t border-outline-variant/60 bg-card pt-2 backdrop-blur">
            <div
              className="grid items-stretch"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {scan ? (
                <>
                  {mobileItems.slice(0, leftCount).map((item) => (
                    <MobileTab key={item.to} item={item} badge={badgeFor(item)} />
                  ))}
                  <span aria-hidden="true" className="flex flex-col items-center justify-end truncate px-1 py-1 text-[11px] font-semibold text-foreground">
                    {scan.text}
                  </span>
                  {mobileItems.slice(leftCount).map((item) => (
                    <MobileTab key={item.to} item={item} badge={badgeFor(item)} />
                  ))}
                </>
              ) : (
                mobileItems.map((item) => <MobileTab key={item.to} item={item} badge={badgeFor(item)} />)
              )}
            </div>
          </div>
        </div>
      </nav>
    </div>
  );
}
