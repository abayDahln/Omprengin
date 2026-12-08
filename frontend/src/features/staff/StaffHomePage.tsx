import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { QuickLink } from "../../components/QuickLink";
import { Spinner } from "../../components/ui/Spinner";
import { formatTime, jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import { formatNumber } from "../../lib/format";
import type { Menu, Recap } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { fetchRecap } from "../distributions/api";
import { SummaryStats } from "../distributions/SummaryStats";
import { LogisticsBadge } from "../menu/LogisticsBadge";
import { fetchTodayMenu } from "../menu/api";
import { listStaffRequests } from "../requests/api";

type MenuState = { status: "loading" | "ready" | "error"; menu: Menu | null; message?: string };
type RecapState = { status: "loading" | "ready" | "error"; recap: Recap | null; message?: string };
type PendingState = { status: "loading" | "ready" | "error"; count: number; message?: string };

export function StaffHomePage() {
  const { session } = useAuth();
  const [menuState, setMenuState] = useState<MenuState>({ status: "loading", menu: null });
  const [recapState, setRecapState] = useState<RecapState>({ status: "loading", recap: null });
  const [pendingState, setPendingState] = useState<PendingState>({ status: "loading", count: 0 });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const date = jakartaToday();

    fetchTodayMenu(controller.signal)
      .then((menu) => {
        if (!controller.signal.aborted) setMenuState({ status: "ready", menu });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setMenuState({ status: "error", menu: null, message: errorMessage(caught) });
      });

    fetchRecap(date, undefined, controller.signal)
      .then((recap) => {
        if (!controller.signal.aborted) setRecapState({ status: "ready", recap });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setRecapState({ status: "error", recap: null, message: errorMessage(caught) });
      });

    listStaffRequests({ status: "PENDING", limit: 100 }, controller.signal)
      .then((requests) => {
        if (!controller.signal.aborted) setPendingState({ status: "ready", count: requests.length });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setPendingState({ status: "error", count: 0, message: errorMessage(caught) });
      });

    return () => controller.abort();
  }, [reloadKey]);

  function retry() {
    setMenuState({ status: "loading", menu: null });
    setRecapState({ status: "loading", recap: null });
    setPendingState({ status: "loading", count: 0 });
    setReloadKey((key) => key + 1);
  }

  const menu = menuState.menu;
  const pendingCount = pendingState.status === "ready" ? pendingState.count : null;

  return (
    <div className="space-y-7">
      <header>
        <h1 className="page-title">Halo, {session?.user.name ?? "Staff"}</h1>
        <p className="page-subtitle">Operasional ompreng hari ini.</p>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <QuickLink to="/staff/qr" icon="qr" title="QR saya" detail="Buat dan tampilkan QR" />
        <QuickLink to="/staff/qr?tab=scan" icon="scan" title="Scan QR" detail="Untuk siswa atau staff lain" />
        <QuickLink to="/staff/requests" icon="inbox" title="Antrean request" detail={pendingCount === null ? "Muat ulang untuk melihat" : `${pendingCount} menunggu`} />
        <QuickLink to="/staff/recap" icon="chart" title="Rekap harian" detail="Per kelas dan tutup hari" />
      </section>

      {pendingState.status === "error" ? (
        <Alert>{pendingState.message ?? "Antrean gagal dimuat."}</Alert>
      ) : pendingState.status === "ready" && pendingState.count > 0 ? (
        <Link
          to="/staff/requests"
          className="group flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4 transition hover:border-amber-200"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">
            {pendingState.count}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-amber-900">{pendingState.count} request menunggu persetujuan</span>
            <span className="mt-0.5 block text-xs text-amber-800">Hanya QR milik Anda yang bisa direview. Buka antrean.</span>
          </span>
          <span className="text-amber-700 transition group-hover:translate-x-0.5" aria-hidden="true">→</span>
        </Link>
      ) : null}

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Menu hari ini</h2>
          <Link to="/staff/recap" className="link-more">
            Lihat rekap
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="card mt-3 p-5 sm:p-6">
          {menuState.status === "loading" ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Spinner className="size-4" />
              Memuat menu…
            </div>
          ) : menuState.status === "error" ? (
            <div className="space-y-3">
              <Alert>{menuState.message ?? "Menu gagal dimuat."}</Alert>
              <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
            </div>
          ) : menu ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <LogisticsBadge status={menu.logisticsStatus} />
                <span className="text-xs text-muted">Batas aman {formatTime(menu.safeUntil)} WIB</span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {menu.menuItems.map((item, index) => (
                  <li key={`${item}-${index}`} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800 ring-1 ring-brand-100">
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
                <span className="text-muted">Total produksi</span>
                <span className="text-base font-bold text-brand-700">{formatNumber(menu.totalProduced)} porsi</span>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Menu hari ini belum diisi Admin Dapur.</p>
          )}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Rekap hari ini</h2>
          <Link to="/staff/recap" className="link-more">
            Buka rekap
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="card mt-3 p-5 sm:p-6">
          {recapState.status === "loading" ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Spinner className="size-4" />
              Memuat rekap…
            </div>
          ) : recapState.status === "error" ? (
            <div className="space-y-3">
              <Alert>{recapState.message ?? "Rekap gagal dimuat."}</Alert>
              <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
            </div>
          ) : recapState.recap ? (
            <>
              <SummaryStats summary={recapState.recap.summary} />
              <p className="mt-4 text-xs leading-relaxed text-muted">Rekap mencakup makan staff dan distribusi kelas.</p>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
