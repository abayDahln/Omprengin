import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, Utensils } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "../../components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDateLong, jakartaToday } from "../../lib/dates";
import { assetUrl, errorMessage } from "../../lib/http";
import { LOGISTICS_LABELS } from "../../lib/labels";
import type { Menu } from "../../lib/types";
import { listMenus, removeMenu } from "./api";

type ListState =
  | { status: "loading" }
  | { status: "ready"; menus: Menu[] }
  | { status: "error"; message: string };

export function AdminMenuListPage() {
  const [query, setQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState<ListState>({ status: "loading" });
  const [deleteTarget, setDeleteTarget] = useState<Menu | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listMenus({ limit: 100 }, controller.signal)
      .then((menus) => {
        if (!controller.signal.aborted) setState({ status: "ready", menus });
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setState({ status: "error", message: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [reloadKey]);

  const menus = state.status === "ready" ? state.menus : [];
  const text = query.trim().toLowerCase();
  const filtered = menus.filter((menu) => {
    if (dateFilter && menu.date.slice(0, 10) !== dateFilter) return false;
    if (!text) return true;
    return menu.menuItems.some((item) => item.toLowerCase().includes(text));
  });

  function retry() {
    setState({ status: "loading" });
    setReloadKey((key) => key + 1);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await removeMenu(deleteTarget.id);
      toast.success("Menu dihapus.");
      setDeleteTarget(null);
      retry();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="md-headline-small text-[22px] sm:text-2xl">Menu</h1>
        <Button asChild>
          <Link to={`/admin/menu/edit?date=${jakartaToday()}`}>
            <Plus className="size-4" />
            Tambah menu
          </Link>
        </Button>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari makanan"
          className="w-full"
          aria-label="Cari makanan"
        />
        <Input
          type="date"
          value={dateFilter}
          onChange={(event) => setDateFilter(event.target.value)}
          className="w-40 sm:w-44"
          aria-label="Filter tanggal"
        />
      </div>

      {state.status === "loading" ? (
        <LoadingState label="Memuat menu…" />
      ) : state.status === "error" ? (
        <ErrorState message={state.message} onRetry={retry} />
      ) : (
        <>
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Belum ada menu yang cocok.
            </p>
          ) : (
            <ul className="divide-y">
              {filtered.map((menu) => (
                <li key={menu.id} className="flex items-center gap-1">
                  <Link
                    to={`/admin/menu/edit?date=${menu.date.slice(0, 10)}`}
                    className="flex min-w-0 flex-1 items-center gap-3 py-3 transition-colors hover:bg-accent"
                  >
                    {assetUrl(menu.imageUrl) ? (
                      <img
                        src={assetUrl(menu.imageUrl) ?? undefined}
                        alt=""
                        className="size-14 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Utensils className="size-5" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{menu.menuItems.join(", ")}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {formatDateLong(menu.date)} · {menu.totalProduced} porsi ·{" "}
                        {LOGISTICS_LABELS[menu.logisticsStatus]}
                      </span>
                    </span>
                    <span className="inline-flex h-9 shrink-0 items-center rounded-full border border-outline px-4 text-sm font-medium text-primary">
                      Edit
                    </span>
                  </Link>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Hapus menu ${menu.date.slice(0, 10)}`}
                    onClick={() => setDeleteTarget(menu)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Hapus menu?</AlertDialogTitle>
                <AlertDialogDescription>
                  Menu tanggal {deleteTarget ? formatDateLong(deleteTarget.date) : ""} akan disembunyikan dari
                  daftar. Data distribusi yang sudah tercatat tetap tersimpan.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>Batal</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-white hover:bg-destructive/90"
                  disabled={deleting}
                  onClick={(event) => {
                    event.preventDefault();
                    void confirmDelete();
                  }}
                >
                  Ya, hapus
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </div>
  );
}
