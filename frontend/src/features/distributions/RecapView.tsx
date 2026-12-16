import { useEffect, useState } from "react";
import { PageHeader } from "../../components/PageHeader";
import { FormField } from "../../components/FormField";
import { ErrorState, LoadingState } from "../../components/feedback";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { jakartaToday } from "../../lib/dates";
import { apiFetch, errorMessage } from "../../lib/http";
import type { ClassSummary, Recap } from "../../lib/types";
import { fetchRecap } from "./api";
import { StatusBadge } from "./StatusBadge";
import { SummaryStats } from "./SummaryStats";

type RecapState = { status: "loading" | "ready" | "error"; recap: Recap | null; message?: string };

interface RecapViewProps {
  title: string;
  description?: string;
}

export function RecapView({ title, description }: RecapViewProps) {
  const [date, setDate] = useState(() => jakartaToday());
  const [classId, setClassId] = useState("");
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [classesError, setClassesError] = useState<string | null>(null);
  const [recapState, setRecapState] = useState<RecapState>({ status: "loading", recap: null });
  const [reloadKey, setReloadKey] = useState(0);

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
  }

  function changeClass(next: string) {
    setClassId(next === "all" ? "" : next);
    setRecapState({ status: "loading", recap: null });
  }

  function retry() {
    setRecapState({ status: "loading", recap: null });
    setReloadKey((key) => key + 1);
  }

  const recap = recapState.recap;

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader title={title} description={description} />

      <Card className="gap-0 py-0">
        <CardContent className="grid grid-cols-2 gap-3 px-3 py-3 sm:gap-4 sm:px-5 sm:py-5">
          <FormField label="Tanggal" htmlFor="recap-date">
            <Input
              id="recap-date"
              type="date"
              value={date}
              onChange={(event) => changeDate(event.target.value)}
              className="h-10 px-3 text-sm"
            />
          </FormField>
          <FormField
            label="Kelas"
            htmlFor="recap-class"
            error={classesError ? "Kelas gagal dimuat." : undefined}
          >
            <Select value={classId || "all"} onValueChange={changeClass} disabled={Boolean(classesError)}>
              <SelectTrigger id="recap-class" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kelas & staff</SelectItem>
                {classes.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </CardContent>
      </Card>

      {recapState.status === "loading" ? (
        <LoadingState label="Memuat rekap…" />
      ) : recapState.status === "error" ? (
        <ErrorState message={recapState.message ?? "Rekap gagal dimuat."} onRetry={retry} />
      ) : recap ? (
        <div className="space-y-4 sm:space-y-6">
          <Card className="gap-0 py-0">
            <CardContent className="px-3 py-3 sm:px-5 sm:py-4">
              <SummaryStats summary={recap.summary} />
            </CardContent>
          </Card>

          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="flex! items-center justify-between px-4 py-3">
              <CardTitle className="text-base">Daftar distribusi</CardTitle>
              <span className="text-xs text-muted-foreground">{recap.distributions.length} distribusi</span>
            </CardHeader>
            {recap.distributions.length === 0 ? (
              <CardContent className="border-t px-4 py-6 text-center text-sm text-muted-foreground">
                Belum ada distribusi pada tanggal ini.
              </CardContent>
            ) : (
              <>
                <div className="divide-y divide-outline-variant/70 border-t sm:hidden">
                  {recap.distributions.map((distribution) => {
                    const name = distribution.class?.name ?? distribution.user?.name ?? "Tanpa nama";
                    const kind = distribution.classId ? "Kelas" : "Staff";
                    const missing = distribution.totalPickedUp - distribution.totalReturned;
                    return (
                      <article key={distribution.id} className="space-y-3 px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-medium">{name}</h3>
                            <p className="text-xs text-muted-foreground">{kind}</p>
                          </div>
                          <StatusBadge status={distribution.status} />
                        </div>
                        <dl className="grid grid-cols-3 gap-2">
                          <div>
                            <dt className="text-[11px] text-muted-foreground">Diambil</dt>
                            <dd className="text-sm font-medium tabular-nums">{distribution.totalPickedUp}</dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted-foreground">Kembali</dt>
                            <dd className="text-sm font-medium tabular-nums">{distribution.totalReturned}</dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-muted-foreground">Selisih</dt>
                            <dd className={`text-sm tabular-nums ${missing > 0 ? "font-semibold text-destructive" : "font-medium"}`}>
                              {missing}
                            </dd>
                          </div>
                        </dl>
                      </article>
                    );
                  })}
                </div>

                <div className="hidden overflow-x-auto border-t sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama</TableHead>
                      <TableHead>Jenis</TableHead>
                      <TableHead className="text-right">Diambil</TableHead>
                      <TableHead className="text-right">Kembali</TableHead>
                      <TableHead className="text-right">Selisih</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recap.distributions.map((distribution) => {
                      const name = distribution.class?.name ?? distribution.user?.name ?? "Tanpa nama";
                      const kind = distribution.classId ? "Kelas" : "Staff";
                      const missing = distribution.totalPickedUp - distribution.totalReturned;
                      return (
                        <TableRow key={distribution.id}>
                          <TableCell className="font-medium">{name}</TableCell>
                          <TableCell className="text-muted-foreground">{kind}</TableCell>
                          <TableCell className="text-right tabular-nums">{distribution.totalPickedUp}</TableCell>
                          <TableCell className="text-right tabular-nums">{distribution.totalReturned}</TableCell>
                          <TableCell className={`text-right tabular-nums ${missing > 0 ? "font-medium text-destructive" : ""}`}>
                            {missing}
                          </TableCell>
                          <TableCell><StatusBadge status={distribution.status} /></TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                </div>
              </>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
