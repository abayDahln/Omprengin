import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Utensils } from "lucide-react";
import { PageHeader } from "../../components/PageHeader";
import { ErrorState, LoadingState } from "../../components/feedback";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { errorMessage } from "../../lib/http";
import type { Menu } from "../../lib/types";
import { MenuCard } from "./MenuCard";
import { fetchTodayMenu } from "./api";

type MenuState = { status: "loading" | "ready" | "error"; menu: Menu | null; message?: string };

export function MenuDetailPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<MenuState>({ status: "loading", menu: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchTodayMenu(controller.signal)
      .then((menu) => {
        if (!controller.signal.aborted) setState({ status: "ready", menu });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setState({ status: "error", menu: null, message: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [reloadKey]);

  function retry() {
    setState({ status: "loading", menu: null });
    setReloadKey((key) => key + 1);
  }

  return (
    <div className="flex min-h-[70dvh] flex-col gap-6">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-ml-2 w-fit"
        onClick={() => navigate(-1)}
      >
        <ArrowLeft className="size-4" />
        Kembali
      </Button>
      <PageHeader title="Menu hari ini" />
      {state.status === "loading" ? (
        <LoadingState label="Memuat menu…" />
      ) : state.status === "error" ? (
        <ErrorState message={state.message ?? "Menu gagal dimuat."} onRetry={retry} />
      ) : state.menu ? (
        <MenuCard menu={state.menu} showLogistics={false} />
      ) : (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Utensils /></EmptyMedia>
            <EmptyTitle>Menu belum tersedia</EmptyTitle>
            <EmptyDescription>Coba lagi nanti.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
    </div>
  );
}
