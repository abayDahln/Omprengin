import { Suspense } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Brand } from "./Brand";
import { Icon } from "./Icon";
import { OfflineBanner } from "./OfflineBanner";
import { PageFallback } from "./PageFallback";
import { useAuth } from "../features/auth/auth-context";
import { ROLE_LABEL } from "../features/auth/role-home";
import { NAV_ITEMS } from "../features/navigation/nav-items";
import type { Role } from "../lib/types";

const ROLE_BADGE: Record<Role, string> = {
  ADMIN_DAPUR: "bg-brand-50 text-brand-700 ring-brand-100",
  STAFF_SEKOLAH: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  SISWA: "bg-sky-50 text-sky-700 ring-sky-100",
};

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function RoleShell() {
  const { session, logout } = useAuth();
  if (!session) return null;
  const { user } = session;
  const items = NAV_ITEMS[user.role];

  return (
    <div className="min-h-dvh bg-cream">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-white lg:flex">
        <div className="px-5 py-6">
          <Brand subtitle="Distribusi ompreng MBG" />
        </div>

        <div className="mx-3 mb-5 flex items-center gap-3 rounded-2xl bg-brand-50/70 p-3 ring-1 ring-brand-100">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-500 text-xs font-bold text-white">
            {initials(user.name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
            <span className="block text-xs text-muted">{ROLE_LABEL[user.role]}</span>
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Navigasi utama">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition ${
                isActive
                  ? "bg-brand-50 font-semibold text-brand-700 ring-1 ring-brand-100"
                  : "font-medium text-muted hover:bg-brand-50/60 hover:text-ink"
              }`}
            >
              <Icon name={item.icon} className="size-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={() => void logout()}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-muted transition hover:bg-brand-50/60 hover:text-ink"
          >
            <Icon name="logout" className="size-5" />
            Keluar
          </button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-10 border-b border-line bg-cream/90 backdrop-blur lg:hidden">
          <div className="mx-auto flex h-16 max-w-3xl items-center gap-3 px-4">
            <Brand />
            <span className={`ml-auto rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${ROLE_BADGE[user.role]}`}>
              {ROLE_LABEL[user.role]}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl px-4 py-6 pb-28 sm:px-5 lg:px-8 lg:py-10 lg:pb-14">
          <OfflineBanner />
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 backdrop-blur lg:hidden" aria-label="Navigasi bawah">
        <div className="mx-auto grid max-w-lg px-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `flex flex-col items-center gap-0.5 px-1 py-2 text-xs font-semibold transition ${
                isActive ? "text-brand-700" : "text-muted hover:text-ink"
              }`}
            >
              {({ isActive }) => (
                <>
                  <span className={`grid size-9 place-items-center rounded-2xl transition ${isActive ? "bg-brand-50 text-brand-600" : ""}`}>
                    <Icon name={item.icon} className="size-5" />
                  </span>
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
