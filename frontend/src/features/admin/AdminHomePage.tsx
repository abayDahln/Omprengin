import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../../components/Icon";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";
import { jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import { formatNumber } from "../../lib/format";
import type { Menu, Recap } from "../../lib/types";
import { fetchRecap } from "../distributions/api";
import { SummaryStats } from "../distributions/SummaryStats";
import { fetchMenu } from "../menu/api";
import { MenuCard } from "../menu/MenuCard";

type MenuState = { status: "loading" | "ready" | "error"; menu: Menu | null; message?: string };
type RecapState = { status: "loading" | "ready" | "error"; recap: Recap | null; message?: string };

export function AdminHomePage() {
  const [menuState, setMenuState] = useState<MenuState>({ status: "loading", menu: null });
  const [recapState, setRecapState] = useState<RecapState>({ status: "loading", recap: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const date = jakartaToday();

    fetchMenu(date, controller.signal)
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

    return () => controller.abort();
  }, [reloadKey]);

  function retry() {
    setMenuState({ status: "loading", menu: null });
    setRecapState({ status: "loading", recap: null });
    setReloadKey((key) => key + 1);
  }

  const menu = menuState.menu;
  const recap = recapState.recap;
  const progress = menu && menu.totalProduced > 0
    ? Math.min(100, Math.round(((recap?.summary.picked_up ?? 0) / menu.totalProduced) * 100))
    : 0;

  return (
    <div className="space-y-7">
      <header>
        <h1 className="page-title">Dapur hari ini</h1>
        <p className="page-subtitle">Menu yang tampil ke sekolah dan rekap distribusi hari ini.</p>
      </header>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Menu hari ini</h2>
          <Link to="/admin/menu" className="link-more">
            {menu ? "Ubah menu" : "Isi menu"}
            <span aria-hidden="true">→</span>
          </Link>
        </div>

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
          ) : menu ? (
            <MenuCard menu={menu} />
          ) : (
            <div className="rounded-3xl border border-dashed border-brand-200 bg-white/70 p-8 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <Icon name="utensils" className="size-6" />
              </span>
              <p className="mt-4 text-sm font-semibold text-ink">Menu hari ini belum diisi</p>
              <p className="mt-1 text-sm text-muted">Siswa belum bisa melihat menu sampai menu dibuat.</p>
              <Link
                to="/admin/menu"
                className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-brand-500 px-5 text-sm font-semibold text-white shadow-float transition hover:bg-brand-600"
              >
                Isi menu hari ini
              </Link>
            </div>
          )}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="section-title">Rekap distribusi</h2>
          <Link to="/admin/rekap" className="link-more">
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
          ) : recap ? (
            <>
              <SummaryStats summary={recap.summary} />

              {menu ? (
                <div className="mt-5">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>Terambil dari total produksi</span>
                    <span className="font-semibold text-ink">
                      {formatNumber(recap.summary.picked_up)} / {formatNumber(menu.totalProduced)} porsi
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand-100">
                    <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              ) : null}

              <p className="mt-4 text-xs leading-relaxed text-muted">Rekap mencakup makan staff dan distribusi kelas.</p>
            </>
          ) : null}
        </div>
      </section>
    </div>
  );
}
