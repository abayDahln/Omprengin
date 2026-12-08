import { useEffect, useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { jakartaToday } from "../../lib/dates";
import { apiFetch, errorMessage } from "../../lib/http";
import type { ClassSummary, Recap } from "../../lib/types";
import { closeDay, fetchRecap } from "./api";
import { StatusBadge } from "./StatusBadge";
import { SummaryStats } from "./SummaryStats";

type RecapState = { status: "loading" | "ready" | "error"; recap: Recap | null; message?: string };

interface RecapViewProps {
  title: string;
  description: string;
  canCloseDay?: boolean;
}

export function RecapView({ title, description, canCloseDay = false }: RecapViewProps) {
  const [date, setDate] = useState(() => jakartaToday());
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [classesError, setClassesError] = useState<string | null>(null);
  const [recapState, setRecapState] = useState<RecapState>({ status: "loading", recap: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [closing, setClosing] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const [closeNotice, setCloseNotice] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ classes: ClassSummary[] }>("/classes", { auth: false, signal: controller.signal })
      .then(({ classes: list }) => {
        if (!controller.signal.aborted) setClasses(list);
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setClassesError(errorMessage(caught));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchRecap(date, classId ? Number(classId) : undefined, controller.signal)
      .then((recap) => {
        if (!controller.signal.aborted) setRecapState({ status: "ready", recap });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setRecapState({ status: "error", recap: null, message: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [date, classId, reloadKey]);

  function changeDate(next: string) {
    if (!next) return;
    setDate(next);
    setRecapState({ status: "loading", recap: null });
    setConfirmClose(false);
    setCloseError(null);
    setCloseNotice(null);
  }

  function changeClass(next: string) {
    setClassId(next);
    setRecapState({ status: "loading", recap: null });
  }

  function retry() {
    setRecapState({ status: "loading", recap: null });
    setReloadKey((key) => key + 1);
  }

  async function handleCloseDay() {
    setClosing(true);
    setCloseError(null);
    setCloseNotice(null);
    try {
      const result = await closeDay(date);
      setCloseNotice(result.discrepancies_marked > 0
        ? `${result.discrepancies_marked} distribusi ditandai selisih.`
        : "Tidak ada distribusi yang perlu ditandai selisih.");
      setConfirmClose(false);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      setCloseError(errorMessage(caught));
    } finally {
      setClosing(false);
    }
  }

  const recap = recapState.recap;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </header>

      <section className="card p-5 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tanggal" htmlFor="recap-date">
            <input
              id="recap-date"
              type="date"
              className={inputClass}
              value={date}
              onChange={(event) => changeDate(event.target.value)}
            />
          </Field>
          <Field label="Kelas" htmlFor="recap-class">
            <select
              id="recap-class"
              className={inputClass}
              value={classId}
              onChange={(event) => changeClass(event.target.value)}
              disabled={Boolean(classesError)}
            >
              <option value="">Semua kelas dan staff</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </Field>
        </div>
        {classesError ? (
          <p className="mt-2 text-xs text-amber-700">Daftar kelas gagal dimuat. Filter kelas dinonaktifkan.</p>
        ) : null}
      </section>

      <section className="card p-5 sm:p-6">
        {recapState.status === "loading" ? (
          <div className="grid place-items-center gap-2 py-8 text-sm text-muted">
            <Spinner className="size-6 text-brand-500" />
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

            {canCloseDay ? (
              <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {confirmClose ? (
                    <>
                      <Button type="button" onClick={() => void handleCloseDay()} loading={closing}>
                        Ya, tutup hari
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setConfirmClose(false)} disabled={closing}>
                        Batal
                      </Button>
                    </>
                  ) : (
                    <Button type="button" variant="secondary" onClick={() => setConfirmClose(true)} disabled={closing}>
                      Tutup hari
                    </Button>
                  )}
                  <span className="text-xs leading-relaxed text-brand-800">
                    Menandai distribusi yang ompreng-nya belum kembali semua sebagai selisih.
                  </span>
                </div>
                {closeNotice ? <div className="mt-3"><Alert tone="success">{closeNotice}</Alert></div> : null}
                {closeError ? <div className="mt-3"><Alert>{closeError}</Alert></div> : null}
              </div>
            ) : null}

            <div className="mt-6 flex items-center justify-between gap-3">
              <h2 className="section-title">Daftar distribusi</h2>
              <span className="text-xs text-muted">{recap.distributions.length} baris</span>
            </div>

            {recap.distributions.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
                Belum ada distribusi pada tanggal ini.
              </div>
            ) : (
              <ul className="mt-3 space-y-2">
                {recap.distributions.map((distribution) => {
                  const name = distribution.class?.name ?? distribution.user?.name ?? "Tanpa nama";
                  const kind = distribution.classId ? "Distribusi kelas" : "Makan staff";
                  const missing = distribution.totalPickedUp - distribution.totalReturned;
                  return (
                    <li key={distribution.id} className="rounded-2xl border border-line bg-cream/50 p-3.5 transition hover:border-brand-200">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{name}</p>
                          <p className="text-xs text-muted">{kind}</p>
                        </div>
                        <StatusBadge status={distribution.status} />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                        <span>{distribution.totalPickedUp} diambil</span>
                        <span>{distribution.totalReturned} kembali</span>
                        <span className={missing > 0 ? "font-semibold text-red-600" : ""}>{missing} selisih</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : null}
      </section>
    </div>
  );
}
