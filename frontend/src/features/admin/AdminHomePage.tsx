import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Utensils } from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import { ProgressBlock } from "../../components/ProgressBlock";
import { ErrorState, LoadingState } from "../../components/feedback";
import { SafeUntilCountdown } from "../../components/SafeUntilCountdown";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { formatDateLong, jakartaToday } from "../../lib/dates";
import { errorMessage } from "../../lib/http";
import type { Menu, Recap } from "../../lib/types";
import { fetchRecap } from "../distributions/api";
import { SummaryStats } from "../distributions/SummaryStats";
import { fetchMenu } from "../menu/api";
import { LogisticsQuickAction } from "../menu/LogisticsQuickAction";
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

  const menuCard = (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex! flex-wrap items-center justify-between gap-2 border-b border-outline-variant/70 px-4 py-4 sm:px-5">
        <CardTitle className="text-base">Menu hari ini</CardTitle>
        {menu ? <SafeUntilCountdown safeUntil={menu.safeUntil} /> : null}
      </CardHeader>
      {menuState.status === "loading" ? (
        <div className="px-4 py-6 sm:px-5">
          <LoadingState label="Memuat menu…" />
        </div>
      ) : menuState.status === "error" ? (
        <div className="px-4 py-5 sm:px-5">
          <ErrorState message={menuState.message ?? "Menu gagal dimuat."} onRetry={retry} />
        </div>
      ) : menu ? (
        <MenuCard menu={menu} showLogistics={false} embedded />
      ) : (
        <Empty className="px-4 py-8 sm:px-5">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Utensils /></EmptyMedia>
            <EmptyTitle>Menu hari ini belum diisi</EmptyTitle>
            <EmptyDescription>Menu belum dibuat.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/admin/menu/edit">Isi menu hari ini</Link>
            </Button>
          </EmptyContent>
        </Empty>
      )}
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Dapur hari ini" description={formatDateLong(jakartaToday())} />

      {menuState.status === "ready" ? (
        <LogisticsQuickAction
          menu={menu}
          onUpdated={(next) => setMenuState({ status: "ready", menu: next })}
        />
      ) : null}

      {menu ? <Link to="/admin/menu/edit" className="block">{menuCard}</Link> : menuCard}

      <Card className="gap-0 py-0">
        <CardHeader className="flex! items-center justify-between px-4 py-3">
          <CardTitle className="text-base">Rekap distribusi hari ini</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/rekap">Buka rekap</Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4 px-4 pb-4">
          {recapState.status === "loading" ? (
            <LoadingState label="Memuat rekap…" className="py-6" />
          ) : recapState.status === "error" ? (
            <ErrorState message={recapState.message ?? "Rekap gagal dimuat."} onRetry={retry} />
          ) : recap ? (
            <>
              <SummaryStats summary={recap.summary} />

              {menu ? (
                <div className="space-y-3">
                  <ProgressBlock
                    label="Diambil"
                    value={recap.summary.picked_up}
                    max={menu.totalProduced}
                    hint={
                      menu.totalProduced - recap.summary.picked_up > 0
                        ? `Sisa ${menu.totalProduced - recap.summary.picked_up} porsi`
                        : "Semua porsi sudah diambil"
                    }
                  />
                  <ProgressBlock
                    label="Dikembalikan"
                    value={recap.summary.returned}
                    max={recap.summary.picked_up}
                    hint={
                      recap.summary.picked_up - recap.summary.returned > 0
                        ? `${recap.summary.picked_up - recap.summary.returned} ompreng belum kembali`
                        : "Semua ompreng sudah kembali"
                    }
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
