import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Package, RefreshCw, RotateCcw } from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import { ProgressBlock } from "../../components/ProgressBlock";
import { AppAlert, ErrorState } from "../../components/feedback";
import { PullToRefresh } from "../../components/PullToRefresh";
import { SafeUntilCountdown } from "../../components/SafeUntilCountdown";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateLong, formatDateTime, jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import { REQUEST_TYPE_LABELS } from "../../lib/labels";
import type {
  ClassSummary,
  Distribution,
  DistributionRequest,
  Menu,
} from "../../lib/types";
import { cn } from "@/lib/utils";
import { useAuth } from "../auth/auth-context";
import { fetchMyClass } from "../distributions/api";
import { StatusBadge } from "../distributions/StatusBadge";
import { MenuCard } from "../menu/MenuCard";
import { LogisticsStepper } from "../menu/LogisticsStepper";
import { fetchTodayMenu } from "../menu/api";
import { transactionsOpen } from "../menu/transaction-window";
import { listClassRequests, listMyRequests } from "../requests/api";
import { RequestStatusBadge } from "../requests/RequestStatusBadge";

type MenuState = { status: "loading" | "ready" | "error"; menu: Menu | null; message?: string };
type ClassState = {
  status: "loading" | "ready" | "error";
  data: { class: ClassSummary; distribution: Distribution | null } | null;
  message?: string;
};
type ListState = { status: "loading" | "ready" | "error"; requests: DistributionRequest[]; message?: string };

interface HeroModel {
  title: string;
  description: string;
  action: { to: string; label: string } | null;
  tone: "primary" | "amber" | "emerald" | "destructive" | "neutral";
  retryClass: boolean;
}

function HeroCard({
  hero,
  menu,
  menuStatus,
  onRetryClass,
}: {
  hero: HeroModel;
  menu: Menu | null;
  menuStatus: MenuState["status"];
  onRetryClass: () => void;
}) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardContent className="space-y-3 p-4">
        {menuStatus !== "error" ? (
          <div className="space-y-2">
            <span className="text-xs font-medium text-muted-foreground">Kondisi MBG</span>
            {menuStatus === "loading" ? (
              <Skeleton className="h-12 w-full rounded-lg" />
            ) : (
              <LogisticsStepper status={menu?.logisticsStatus ?? "no_activity"} />
            )}
          </div>
        ) : null}

        <div className="space-y-1">
          <h2 className="text-lg font-semibold leading-tight">{hero.title}</h2>
          <p className="text-sm text-muted-foreground">{hero.description}</p>
        </div>

        {hero.action || hero.retryClass ? (
          <div className="flex flex-wrap gap-2">
            {hero.action ? (
              <Button asChild>
                <Link to={hero.action.to}>{hero.action.label}</Link>
              </Button>
            ) : null}
            {hero.retryClass ? (
              <Button type="button" variant="outline" onClick={onRetryClass}>
                Coba lagi
              </Button>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function StudentHomePage() {
  const { session } = useAuth();
  const [menuState, setMenuState] = useState<MenuState>({ status: "loading", menu: null });
  const [classState, setClassState] = useState<ClassState>({ status: "loading", data: null });
  const [activityState, setActivityState] = useState<ListState>({ status: "loading", requests: [] });
  const [pendingState, setPendingState] = useState<ListState>({ status: "loading", requests: [] });
  const [refreshing, setRefreshing] = useState(false);
  const [reloading, setReloading] = useState(false);

  const controllers = useRef<AbortController[]>([]);
  const menuAbort = useRef<AbortController | null>(null);
  const classAbort = useRef<AbortController | null>(null);
  const activityAbort = useRef<AbortController | null>(null);
  const pendingAbort = useRef<AbortController | null>(null);

  const startRequest = useCallback((target: typeof menuAbort) => {
    target.current?.abort();
    const controller = new AbortController();
    target.current = controller;
    controllers.current.push(controller);
    return controller;
  }, []);

  const finishRequest = useCallback((controller: AbortController) => {
    controllers.current = controllers.current.filter((item) => item !== controller);
  }, []);

  const loadMenu = useCallback(async (silent = false) => {
    const controller = startRequest(menuAbort);
    if (!silent) setMenuState({ status: "loading", menu: null });
    try {
      const menu = await fetchTodayMenu(controller.signal);
      if (!controller.signal.aborted) setMenuState({ status: "ready", menu });
    } catch (caught) {
      if (!controller.signal.aborted) {
        setMenuState({ status: "error", menu: null, message: errorMessage(caught) });
      }
    } finally {
      finishRequest(controller);
    }
  }, [finishRequest, startRequest]);

  const loadClass = useCallback(async (silent = false) => {
    const controller = startRequest(classAbort);
    if (!silent) setClassState({ status: "loading", data: null });
    try {
      const data = await fetchMyClass(controller.signal);
      if (!controller.signal.aborted) setClassState({ status: "ready", data });
    } catch (caught) {
      if (!controller.signal.aborted) {
        setClassState({ status: "error", data: null, message: errorMessage(caught) });
      }
    } finally {
      finishRequest(controller);
    }
  }, [finishRequest, startRequest]);

  const loadActivities = useCallback(async (silent = false) => {
    const controller = startRequest(activityAbort);
    if (!silent) setActivityState({ status: "loading", requests: [] });
    try {
      const requests = await listClassRequests(
        { date: jakartaToday(), limit: 500 },
        controller.signal,
      );
      if (!controller.signal.aborted) setActivityState({ status: "ready", requests });
    } catch (caught) {
      if (!controller.signal.aborted) {
        setActivityState({ status: "error", requests: [], message: errorMessage(caught) });
      }
    } finally {
      finishRequest(controller);
    }
  }, [finishRequest, startRequest]);

  const loadPending = useCallback(async (silent = false) => {
    const controller = startRequest(pendingAbort);
    if (!silent) setPendingState({ status: "loading", requests: [] });
    try {
      const requests = await listMyRequests(
        { status: "PENDING", date: jakartaToday(), limit: 100 },
        controller.signal,
      );
      if (!controller.signal.aborted) setPendingState({ status: "ready", requests });
    } catch (caught) {
      if (!controller.signal.aborted) {
        setPendingState({ status: "error", requests: [], message: errorMessage(caught) });
      }
    } finally {
      finishRequest(controller);
    }
  }, [finishRequest, startRequest]);

  const loadAll = useCallback(async (silent = false) => {
    await Promise.allSettled([
      loadMenu(silent),
      loadClass(silent),
      loadActivities(silent),
      loadPending(silent),
    ]);
  }, [loadActivities, loadClass, loadMenu, loadPending]);

  useEffect(() => {
    // Initial state is already "loading"; a silent load avoids a redundant state write in the effect.
    void loadAll(true);
    return () => {
      controllers.current.forEach((controller) => controller.abort());
      controllers.current = [];
    };
  }, [loadAll]);

  const handlePullRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadAll(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadAll]);

  const handleReload = useCallback(async () => {
    setReloading(true);
    try {
      await loadAll(true);
    } finally {
      setReloading(false);
    }
  }, [loadAll]);

  const classInfo = classState.data?.class ?? session?.user.class ?? null;
  const distribution = classState.data?.distribution ?? null;
  const menu = menuState.menu;
  const pickedUp = distribution?.totalPickedUp ?? 0;
  const returned = distribution?.totalReturned ?? 0;
  const outstanding = Math.max(0, pickedUp - returned);
  const remainingQuota = classInfo ? Math.max(0, classInfo.studentCapacity - pickedUp) : 0;
  const pendingPickup = pendingState.requests.find((request) => request.type === "PICKUP") ?? null;
  const pendingReturn = pendingState.requests.find((request) => request.type === "RETURN") ?? null;

  const hero: HeroModel = (() => {
    if (classState.status === "error") {
      return {
        title: "Status kelas gagal dimuat",
        description: classState.message ?? "Coba lagi nanti.",
        action: null,
        tone: "destructive",
        retryClass: true,
      };
    }

    if (!classInfo) {
      return {
        title: "Akun belum terhubung ke kelas",
        description: "Hubungi Staff Sekolah.",
        action: null,
        tone: "neutral",
        retryClass: false,
      };
    }

    if (!distribution) {
      if (menuState.status === "loading") {
        return {
          title: "Memuat kondisi MBG…",
          description: "Tunggu beberapa saat.",
          action: null,
          tone: "neutral",
          retryClass: false,
        };
      }

      if (menuState.status === "error") {
        return {
          title: "Status MBG belum tersedia",
          description: "Coba lagi nanti.",
          action: null,
          tone: "destructive",
          retryClass: false,
        };
      }

      if (!menu) {
        return {
          title: "MBG belum aktif hari ini",
          description: "Menu belum tersedia.",
          action: null,
          tone: "neutral",
          retryClass: false,
        };
      }

      if (menu.logisticsStatus === "cooking") {
        return {
          title: "MBG sedang dimasak",
          description: "Makanan sedang disiapkan.",
          action: null,
          tone: "amber",
          retryClass: false,
        };
      }

      if (menu.logisticsStatus === "in_transit") {
        return {
          title: "MBG dalam perjalanan ke sekolah",
          description: "Ompreng sedang dikirim ke sekolah.",
          action: null,
          tone: "amber",
          retryClass: false,
        };
      }

      if (menu.logisticsStatus === "arrived") {
        if (pendingPickup) {
          return {
            title: "Menunggu persetujuan pengambilan",
            description: `Pengajuan ${pendingPickup.quantity} porsi untuk ${classInfo.name} sedang menunggu tinjauan Staff Sekolah.`,
            action: { to: "/siswa/riwayat", label: "Lihat status pengajuan" },
            tone: "amber",
            retryClass: false,
          };
        }
        return {
          title: "MBG sudah sampai di sekolah",
          description: "Kelasmu belum mengambil ompreng.",
          action: { to: "/siswa/scan", label: "Scan QR pengambilan" },
          tone: "primary",
          retryClass: false,
        };
      }

      if (menu.logisticsStatus === "containers_returned") {
        return {
          title: "Distribusi MBG hari ini selesai",
          description: "Ompreng sudah dikembalikan.",
          action: null,
          tone: "emerald",
          retryClass: false,
        };
      }

      return {
        title: "MBG belum aktif",
        description: "Tunggu beberapa saat.",
        action: null,
        tone: "neutral",
        retryClass: false,
      };
    }

    if (outstanding > 0) {
      if (menuState.status === "loading") {
        return {
          title: "Memuat kondisi MBG…",
          description: "Tunggu beberapa saat.",
          action: null,
          tone: "neutral",
          retryClass: false,
        };
      }

      if (menuState.status === "error") {
        return {
          title: "Status MBG belum tersedia",
          description: "Coba lagi nanti.",
          action: null,
          tone: "destructive",
          retryClass: false,
        };
      }

      if (!transactionsOpen(menu)) {
        return {
          title: "Transaksi ditutup",
          description: menu ? "Hanya bisa saat MBG sudah sampai." : "Menu belum tersedia.",
          action: null,
          tone: "neutral",
          retryClass: false,
        };
      }

      if (pendingReturn) {
        return {
          title: "Menunggu persetujuan pengembalian",
          description: `Pengajuan pengembalian ${pendingReturn.quantity} porsi sedang ditinjau.`,
          action: { to: "/siswa/riwayat", label: "Lihat status pengajuan" },
          tone: "amber",
          retryClass: false,
        };
      }
      return {
        title: `${outstanding} ompreng belum kembali`,
        description: "Kembalikan lewat QR pengembalian.",
        action: { to: "/siswa/scan", label: "Scan QR pengembalian" },
        tone: "amber",
        retryClass: false,
      };
    }

    return {
      title: "Semua ompreng kelas sudah kembali",
      description: "Tidak ada ompreng tersisa.",
      action: { to: "/siswa/riwayat", label: "Lihat riwayat" },
      tone: "emerald",
      retryClass: false,
    };
  })();

  return (
    <PullToRefresh onRefresh={handlePullRefresh} refreshing={refreshing}>
      <div className="space-y-6">
        <PageHeader
          title={`Halo, ${session?.user.name ?? "Siswa"}`}
          description={classInfo ? `${classInfo.name} · ${formatDateLong(jakartaToday())}` : formatDateLong(jakartaToday())}
          actions={
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => void handleReload()}
              disabled={reloading}
              aria-label="Muat ulang data"
              title="Muat ulang data"
              className="hidden lg:inline-flex"
            >
              <RefreshCw className={cn("size-4", reloading && "animate-spin")} />
            </Button>
          }
        />

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <div className="space-y-4">
            {classState.status === "loading" ? (
              <Card className="gap-0 py-0">
                <CardContent className="space-y-3 p-4">
                  <div className="flex gap-2">
                    <Skeleton className="h-6 w-28 rounded-full" />
                    <Skeleton className="h-6 w-36 rounded-full" />
                  </div>
                  <Skeleton className="h-5 w-52" />
                  <Skeleton className="h-4 w-full max-w-xs" />
                  <Skeleton className="h-9 w-40" />
                </CardContent>
              </Card>
            ) : (
              <HeroCard
                hero={hero}
                menu={menu}
                menuStatus={menuState.status}
                onRetryClass={() => void loadClass()}
              />
            )}

            <Link to="/siswa/menu" className="block">
              <Card className="gap-0 py-0">
                <CardHeader className="flex! flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <CardTitle className="text-base">Menu hari ini</CardTitle>
                  {menu ? <SafeUntilCountdown safeUntil={menu.safeUntil} /> : null}
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  {menuState.status === "loading" ? (
                    <div className="space-y-3">
                      <Skeleton className="h-24 w-full rounded-lg" />
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  ) : menuState.status === "error" ? (
                    <ErrorState
                      message={menuState.message ?? "Menu gagal dimuat."}
                      onRetry={() => void loadMenu()}
                    />
                  ) : menu ? (
                    <MenuCard menu={menu} compact />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Menu belum tersedia.
                    </p>
                  )}
                </CardContent>
              </Card>
            </Link>
          </div>

          <div className="space-y-4">
            <Card className="gap-0 py-0">
              <CardHeader className="flex! items-center justify-between px-4 py-3">
                <CardTitle className="text-base">Status kelas</CardTitle>
                {distribution ? <StatusBadge status={distribution.status} /> : null}
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-4">
                {classState.status === "loading" ? (
                  <div className="space-y-3">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-2.5 w-full" />
                    <Skeleton className="h-2.5 w-full" />
                  </div>
                ) : classState.status === "error" ? (
                  <ErrorState
                    message={classState.message ?? "Status kelas gagal dimuat."}
                    onRetry={() => void loadClass()}
                  />
                ) : !classInfo ? (
                  <AppAlert>Akun belum terhubung ke kelas. Hubungi Staff Sekolah.</AppAlert>
                ) : distribution ? (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {classInfo.name} · kapasitas {classInfo.studentCapacity} porsi
                    </p>
                    <ProgressBlock
                      label="Diambil"
                      value={pickedUp}
                      max={classInfo.studentCapacity}
                      hint={remainingQuota > 0 ? `Sisa jatah kelas ${remainingQuota} porsi` : "Jatah kelas terpenuhi"}
                    />
                    <ProgressBlock
                      label="Dikembalikan"
                      value={returned}
                      max={pickedUp}
                      hint={outstanding > 0 ? `${outstanding} ompreng belum kembali` : "Semua ompreng sudah kembali"}
                    />
                  </>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Kelas {classInfo.name} belum mengambil ompreng hari ini.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Kapasitas {classInfo.studentCapacity} porsi.
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="gap-0 py-0">
              <CardHeader className="flex! items-center justify-between px-4 py-3">
                <CardTitle className="text-base">Aktivitas kelas hari ini</CardTitle>
              </CardHeader>

              {activityState.status === "loading" ? (
                <div className="space-y-3 px-4 pb-4">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : activityState.status === "error" ? (
                <div className="px-4 pb-4">
                  <ErrorState
                    message={activityState.message ?? "Aktivitas gagal dimuat."}
                    onRetry={() => void loadActivities()}
                  />
                </div>
              ) : activityState.requests.length === 0 ? (
                <p className="px-4 pb-4 text-sm text-muted-foreground">
                  Belum ada aktivitas.
                </p>
              ) : (
                <ul className="divide-y border-t">
                  {activityState.requests.map((request) => {
                    const isPickup = request.type === "PICKUP";
                    const ActivityIcon = isPickup ? Package : RotateCcw;
                    return (
                      <li
                        key={request.id}
                        className={cn(
                          "flex items-start gap-3 px-4 py-3",
                          request.status === "PENDING" && "bg-amber-50/60",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full",
                            isPickup ? "bg-primary/10 text-primary" : "bg-sky-50 text-sky-700",
                          )}
                        >
                          <ActivityIcon className="size-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-sm font-medium">
                              {REQUEST_TYPE_LABELS[request.type]} · {request.quantity} porsi
                            </p>
                            <RequestStatusBadge status={request.status} />
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {request.requester.name} · {formatDateTime(request.createdAt)}
                          </p>
                          {request.rejectionReason ? (
                            <p className="text-xs text-destructive">Alasan: {request.rejectionReason}</p>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </div>
    </PullToRefresh>
  );
}
