import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingState } from "../../components/feedback";
import { SafeUntilCountdown } from "../../components/SafeUntilCountdown";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateLong, jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import type { Menu, Recap } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { fetchRecap } from "../distributions/api";
import { SummaryStats } from "../distributions/SummaryStats";
import { LogisticsStepper } from "../menu/LogisticsStepper";
import { MenuCard } from "../menu/MenuCard";
import { fetchTodayMenu } from "../menu/api";

type MenuState = { status: "loading" | "ready" | "error"; menu: Menu | null; message?: string };
type RecapState = { status: "loading" | "ready" | "error"; recap: Recap | null; message?: string };

function menuStatusText(menu: Menu | null): { title: string; description: string } {
  if (!menu) return { title: "MBG belum aktif hari ini", description: "Menu belum tersedia." };
  switch (menu.logisticsStatus) {
    case "cooking":
      return { title: "MBG sedang dimasak", description: "Makanan sedang disiapkan." };
    case "in_transit":
      return { title: "MBG dalam perjalanan ke sekolah", description: "Ompreng sedang dikirim ke sekolah." };
    case "arrived":
      return { title: "MBG sudah sampai di sekolah", description: "Menunggu pengambilan kelas." };
    case "containers_returned":
      return { title: "Distribusi MBG hari ini selesai", description: "Ompreng sudah dikembalikan." };
    default:
      return { title: "MBG belum aktif hari ini", description: "Menu belum tersedia." };
  }
}

export function StaffHomePage() {
  const { session } = useAuth();
  const [menuState, setMenuState] = useState<MenuState>({ status: "loading", menu: null });
  const [recapState, setRecapState] = useState<RecapState>({ status: "loading", recap: null });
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

    return () => controller.abort();
  }, [reloadKey]);

  function retry() {
    setMenuState({ status: "loading", menu: null });
    setRecapState({ status: "loading", recap: null });
    setReloadKey((key) => key + 1);
  }

  const menu = menuState.menu;
  const status = menuStatusText(menu);

  const menuCard = (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex! flex-wrap items-center justify-between gap-2 border-b border-outline-variant/70 px-4 py-4 sm:px-5">
        <CardTitle className="text-base">Menu hari ini</CardTitle>
        {menu ? <SafeUntilCountdown safeUntil={menu.safeUntil} /> : null}
      </CardHeader>
      {menuState.status === "loading" ? (
        <div className="px-4 py-5 sm:px-5">
          <LoadingState label="Memuat menu…" />
        </div>
      ) : menuState.status === "error" ? (
        <div className="px-4 py-5 sm:px-5">
          <ErrorState message={menuState.message ?? "Menu gagal dimuat."} onRetry={retry} />
        </div>
      ) : menu ? (
        <MenuCard menu={menu} showLogistics={false} embedded />
      ) : (
        <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">Menu belum tersedia.</p>
      )}
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Halo, ${session?.user.name ?? "Staff"}`}
        description={formatDateLong(jakartaToday())}
      />

      <Card className="gap-0 py-0">
        <CardHeader className="flex! items-center justify-between px-4 py-3">
          <CardTitle className="text-base">Kondisi MBG</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/staff/recap">Lihat rekap</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 px-4 pb-4">
          {menuState.status === "loading" ? (
            <LoadingState label="Memuat menu…" className="py-4" />
          ) : menuState.status === "error" ? (
            <ErrorState message={menuState.message ?? "Menu gagal dimuat."} onRetry={retry} />
          ) : (
            <>
              <LogisticsStepper status={menu?.logisticsStatus ?? "no_activity"} />
              <div className="space-y-1">
                <h2 className="text-lg font-medium">{status.title}</h2>
                <p className="text-sm text-muted-foreground">{status.description}</p>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {menu ? <Link to="/staff/menu" className="block">{menuCard}</Link> : menuCard}

      <Card className="gap-0 py-0">
        <CardHeader className="flex! items-center justify-between px-4 py-3">
          <CardTitle className="text-base">Rekap hari ini</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/staff/recap">Buka rekap</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-3 px-4 pb-4">
          {recapState.status === "loading" ? (
            <LoadingState label="Memuat rekap…" className="py-4" />
          ) : recapState.status === "error" ? (
            <ErrorState message={recapState.message ?? "Rekap gagal dimuat."} onRetry={retry} />
          ) : recapState.recap ? (
            <SummaryStats summary={recapState.recap.summary} />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
