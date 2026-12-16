import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Search, Users } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ApiError, errorMessage } from "../../lib/http";
import type { ClassSummary } from "../../lib/types";
import { createClass, listClasses, updateClass } from "./api";

export function ClassManager({
  onCreateActionChange,
}: {
  onCreateActionChange?: (action: { label: string; onClick: () => void; disabled?: boolean } | null) => void;
}) {
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listClasses(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setClasses(list);
          setStatus("ready");
        }
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setLoadError(errorMessage(caught));
        setStatus("error");
      });
    return () => controller.abort();
  }, [reloadKey]);

  const openCreate = useCallback(() => {
    setEditingId(null);
    setName("");
    setCapacity("");
    setFormOpen(true);
  }, []);

  useEffect(() => {
    onCreateActionChange?.({ label: "Tambah kelas", onClick: openCreate });
    return () => onCreateActionChange?.(null);
  }, [onCreateActionChange, openCreate]);

  function openEdit(item: ClassSummary) {
    setEditingId(item.id);
    setName(item.name);
    setCapacity(String(item.studentCapacity));
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Nama kelas wajib diisi.");
      return;
    }
    if (trimmed.length > 100) {
      toast.error("Nama kelas maksimal 100 karakter.");
      return;
    }
    const value = Number(capacity);
    if (!Number.isInteger(value) || value < 1) {
      toast.error("Kapasitas harus bilangan bulat minimal 1.");
      return;
    }

    setSaving(true);
    try {
      if (editingId === null) {
        await createClass({ name: trimmed, student_capacity: value });
        toast.success("Kelas dibuat.");
      } else {
        await updateClass(editingId, { name: trimmed, student_capacity: value });
        toast.success("Kelas diperbarui.");
      }
      setFormOpen(false);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        toast.error(caught.message.toLowerCase().includes("capacity")
          ? "Kapasitas tidak boleh lebih kecil dari porsi yang sudah diambil hari ini."
          : "Nama kelas sudah dipakai.");
      } else {
        toast.error(errorMessage(caught));
      }
    } finally {
      setSaving(false);
    }
  }

  function retry() {
    setStatus("loading");
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  const filteredClasses = classes.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari kelas"
          aria-label="Cari kelas berdasarkan nama"
          className="h-10 rounded-md pl-9 text-sm"
        />
      </div>

      <Dialog open={formOpen} onOpenChange={(open) => (open ? setFormOpen(true) : closeForm())}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-lg p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle>{editingId === null ? "Kelas baru" : "Ubah kelas"}</DialogTitle>
            <DialogDescription>Nama dan kapasitas porsi harian kelas.</DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <FormField label="Nama kelas" htmlFor="class-name">
              <Input
                id="class-name"
                type="text"
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="mis. 10 RPL"
                disabled={saving}
              />
            </FormField>

            <FormField
              label="Kapasitas porsi harian"
              htmlFor="class-capacity"
              hint="Minimal sama dengan porsi yang sudah diambil."
            >
              <Input
                id="class-capacity"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                value={capacity}
                onChange={(event) => setCapacity(event.target.value)}
                placeholder="mis. 36"
                disabled={saving}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeForm} disabled={saving}>Batal</Button>
              <Button type="submit" loading={saving}>
                {editingId === null ? "Simpan kelas" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {status === "loading" ? (
        <LoadingState label="Memuat kelas…" />
      ) : status === "error" ? (
        <ErrorState message={loadError ?? "Kelas gagal dimuat."} onRetry={retry} />
      ) : (
        <>
            {filteredClasses.length > 0 ? (
            <div className="divide-y divide-outline-variant/70 overflow-hidden rounded-md border border-outline-variant/70 bg-card sm:hidden">
              {filteredClasses.map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-3 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary-container text-on-secondary-container">
                    <Users className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    <p className="text-xs text-muted-foreground">Kapasitas {item.studentCapacity} porsi</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="size-11 shrink-0"
                    onClick={() => openEdit(item)}
                    aria-label={`Ubah kelas ${item.name}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-outline-variant px-4 py-8 text-center sm:hidden">
              <p className="text-sm font-medium">{classes.length === 0 ? "Belum ada kelas" : "Kelas tidak ditemukan"}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {classes.length === 0 ? "Buat kelas untuk mulai mengelola data siswa." : "Coba kata kunci lain."}
              </p>
            </div>
          )}

          <Card className="hidden gap-0 overflow-hidden py-0 sm:flex">
          <div className="overflow-x-auto">
            <Table className="table-fixed">
              <colgroup>
                <col className="w-1/3" />
                <col className="w-1/3" />
                <col className="w-1/3" />
              </colgroup>
              <TableHeader>
                <TableRow>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Kapasitas</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClasses.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                          <Users className="size-4" />
                        </span>
                        <span className="font-medium">{item.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">{item.studentCapacity} porsi</TableCell>
                    <TableCell className="text-right">
                      <Button type="button" variant="outline" size="sm" onClick={() => openEdit(item)}>Ubah</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredClasses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-sm text-muted-foreground">
                      {classes.length === 0 ? "Belum ada kelas. Buat kelas untuk mulai mengelola data siswa." : "Kelas tidak ditemukan."}
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
          </Card>
        </>
      )}
    </div>
  );
}
