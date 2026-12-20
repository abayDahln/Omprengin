import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "../../lib/http";
import type { Menu } from "../../lib/types";
import { fetchTodayMenu } from "./api";

export type TodayMenuState = {
  status: "loading" | "ready" | "error";
  menu: Menu | null;
  message?: string;
};

export function useTodayMenu() {
  const [state, setState] = useState<TodayMenuState>({ status: "loading", menu: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchTodayMenu(controller.signal)
      .then((menu) => {
        if (!controller.signal.aborted) setState({ status: "ready", menu });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) {
          setState({ status: "error", menu: null, message: errorMessage(caught) });
        }
      });
    return () => controller.abort();
  }, [reloadKey]);

  const reload = useCallback(() => {
    setState({ status: "loading", menu: null });
    setReloadKey((key) => key + 1);
  }, []);

  return { state, reload };
}
