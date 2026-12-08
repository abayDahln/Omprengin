import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { QuickLink } from "../../components/QuickLink";
import { Spinner } from "../../components/ui/Spinner";
import { errorMessage } from "../../lib/http";
import type { ClassSummary, Distribution, Menu } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { fetchMyClass } from "../distributions/api";
import { StatusBadge } from "../distributions/StatusBadge";
import { MenuCard } from "../menu/MenuCard";
import { fetchTodayMenu } from "../menu/api";
import { listMyRequests } from "../requests/api";

type MenuState = { status: "loading" | "ready" | "error"; menu: Menu | null; message?: string };
type ClassState = {
  status: "loading" | "ready" | "error";
  data: { class: ClassSummary; distribution: Distribution | null } | null;
  message?: string;
};
type PendingState = { status: "loading" | "ready" | "error"; count: number; message?: string };

function Progress({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{label}</span>
        <span className="font-semibold text-ink">{value} / {max}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-100">
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export function StudentHomePage() {
  const { session } = useAuth();
  const [menuState, setMenuState] = useState<MenuState>({ status: "loading", menu: null });
  const [classState, setClassState] = useState<ClassState>({ status: "loading", data: null });
  const [pendingState, setPendingState] = useState<PendingState>({ status: "loading", count: 0 });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchTodayMenu(controller.signal)
      .then((menu) => {
        if (!controller.signal.aborted) setMenuState({ status: "ready", menu });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setMenuState({ status: "error", menu: null, message: errorMessage(caught) });
      });

    fetchMyClass(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setClassState({ status: "ready", data });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setClassState({ status: "error", data: null, message: errorMessage(caught) });
      });

    listMyRequests({ status: "PENDING", limit: 100 }, controller.signal)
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
    setClassState({ status: "loading", data: null });
    setPendingState({ status: "loading", count: 0 });
    setReloadKey((key) => key + 1);
  }

  const classInfo = classState.data?.class ?? session?.user.class ?? null;
  const distribution = classState.data?.distribution ?? null;
  const remaining = distribution ? distribution.totalPickedUp - distribution.totalReturned : 0;

  return (
    <div className="space-y-7">
      <header>
        <h1 className="page-title">Halo, {session?.user.name ?? "Siswa"}</h1>
        <p className="page-subtitle">
          {classInfo ? `Kelas ${classInfo.name}` : "Lihat menu dan status ompreng kelas hari ini."}
        </p>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <QuickLink to="/siswa/scan" icon="scan" title="Scan QR" detail="Ambil atau kembalikan ompreng" />
        <QuickLink to="/siswa/riwayat" icon="history" title="Riwayat request" detail="Lihat status pengajuan" />
      </section>

      {pendingState.status === "error" ? (
        <Alert>{pendingState.message ?? "Request menunggu gagal dimuat."}</Alert>
      ) : pendingState.status === "ready" && pendingState.count > 0 ? (
        <Link
          to="/siswa/riwayat"
          className="group flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4 transition hover:border-amber-200"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">
            {pendingState.count}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-amber-900">{pendingState.count} request menunggu persetujuan</span>
            <span className="mt-0.5 block text-xs text-amber-800">Request Anda menunggu staff pembuat QR. Buka riwayat.</span>
          </span>
          <span className="text-amber-700 transition group-hover:translate-x-0.5" aria-hidden="true">→</span>
        </Link>
      ) : null}

      <section>
        <h2 className="section-title">Menu hari ini</h2>

        <div className="mt-3">
          {menuState.status === "loading" ? (
            <div className="card grid place-items-center gap-2 p-10 text-sm text-muted">
              <Spinner className="size-6 text-brand-500" />
              Memuat menu…
            </div>
          ) : menuState.status === "error" ? (
            <div className="card space-y-3 p-5">
              <Alert>{menuState.message ?? "Menu gagal dimuat."}</Alert>
              <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
            </div>
          ) : menuState.menu ? (
            <MenuCard menu={menuState.menu} />
          ) : (
            <div className="rounded-3xl border border-dashed border-brand-200 bg-white/70 p-8 text-center text-sm text-muted">
              Menu hari ini belum tersedia. Coba lagi nanti.
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Status kelas</h2>
          {distribution ? <StatusBadge status={distribution.status} /> : null}
        </div>

        <div className="card mt-3 p-5 sm:p-6">
          {classState.status === "loading" ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Spinner className="size-4" />
              Memuat status kelas…
            </div>
          ) : classState.status === "error" ? (
            <div className="space-y-3">
              <Alert>{classState.message ?? "Status kelas gagal dimuat."}</Alert>
              <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
            </div>
          ) : classInfo ? (
            distribution ? (
              <>
                <p className="text-xs text-muted">
                  {classInfo.name} · kapasitas {classInfo.studentCapacity} porsi
                </p>
                <div className="mt-4 space-y-3">
                  <Progress label="Diambil" value={distribution.totalPickedUp} max={classInfo.studentCapacity} />
                  <Progress label="Dikembalikan" value={distribution.totalReturned} max={distribution.totalPickedUp} />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-cream p-2.5">
                    <dt className="text-xs text-muted">Diambil</dt>
                    <dd className="text-lg font-bold text-ink">{distribution.totalPickedUp}</dd>
                  </div>
                  <div className="rounded-2xl bg-cream p-2.5">
                    <dt className="text-xs text-muted">Kembali</dt>
                    <dd className="text-lg font-bold text-ink">{distribution.totalReturned}</dd>
                  </div>
                  <div className="rounded-2xl bg-cream p-2.5">
                    <dt className="text-xs text-muted">Di kelas</dt>
                    <dd className={`text-lg font-bold ${remaining > 0 ? "text-amber-700" : "text-ink"}`}>{remaining}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="text-sm text-muted">
                Kelas {classInfo.name} belum mengambil ompreng hari ini.
              </p>
            )
          ) : null}

          <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-muted">
            Status ini untuk seluruh kelas, bukan porsi pribadi.
          </p>
        </div>
      </section>
    </div>
  );
}
