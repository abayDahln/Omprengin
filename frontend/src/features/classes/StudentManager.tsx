import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Pencil, Search } from "lucide-react";
import { toast } from "sonner";
import { AppAlert, ErrorState, LoadingState } from "../../components/feedback";
import { FormField } from "../../components/FormField";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import type { ClassSummary, Student } from "../../lib/types";
import { createStudent, listClasses, listStudents, updateStudent } from "./api";

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;
const PAGE_SIZE = 100;
const SEARCH_DEBOUNCE_MS = 300;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function StudentManager({
  onCreateActionChange,
}: {
  onCreateActionChange?: (action: { label: string; onClick: () => void; disabled?: boolean } | null) => void;
}) {
  const [students, setStudents] = useState<Student[]>([]);
  const [total, setTotal] = useState(0);
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [classesError, setClassesError] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [classFilter, setClassFilter] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [classId, setClassId] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);


  // Guards "load more" against a filter change that happens while it is in flight.
  const filterKeyRef = useRef("");
  useEffect(() => {
    filterKeyRef.current = `${classFilter}|${debouncedQuery}`;
  }, [classFilter, debouncedQuery]);

  useEffect(() => {
    const controller = new AbortController();
    listClasses(controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        setClasses(list);
        setClassesError(null);
      })
      .catch((caught) => {
        if (!controller.signal.aborted) setClassesError(errorMessage(caught));
      });
    return () => controller.abort();
  }, [reloadKey]);

  // Search is debounced so typing does not fire one request per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    listStudents({
      class_id: classFilter ? Number(classFilter) : undefined,
      q: debouncedQuery || undefined,
      limit: PAGE_SIZE,
    }, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setStudents(page.students);
        setTotal(page.total);
        setStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setLoadError(errorMessage(caught));
        setStatus("error");
      });
    return () => controller.abort();
  }, [classFilter, debouncedQuery, reloadKey]);

  async function loadMore() {
    if (loadingMore || students.length >= total) return;
    const key = filterKeyRef.current;
    setLoadingMore(true);
    setLoadError(null);
    try {
      const page = await listStudents({
        class_id: classFilter ? Number(classFilter) : undefined,
        q: debouncedQuery || undefined,
        limit: PAGE_SIZE,
        offset: students.length,
      });
      // The filter changed while the request was in flight; discard the stale page.
      if (filterKeyRef.current !== key) return;
      setStudents((current) => [...current, ...page.students]);
      setTotal(page.total);
    } catch (caught) {
      setLoadError(errorMessage(caught));
    } finally {
      setLoadingMore(false);
    }
  }

  const openCreate = useCallback(() => {
    setEditingId(null);
    setName("");
    setUsername("");
    setClassId(classFilter || "");
    setPassword("");
    setFormOpen(true);
  }, [classFilter]);

  useEffect(() => {
    onCreateActionChange?.({ label: "Tambah siswa", onClick: openCreate, disabled: classes.length === 0 });
    return () => onCreateActionChange?.(null);
  }, [classes.length, onCreateActionChange, openCreate]);

  function openEdit(student: Student) {
    setEditingId(student.id);
    setName(student.name);
    setUsername(student.username);
    setClassId(String(student.classId));
    setPassword("");
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const trimmedName = name.trim();
    const trimmedUsername = username.trim();
    if (!trimmedName) {
      toast.error("Nama siswa wajib diisi.");
      return;
    }
    if (trimmedName.length > 160) {
      toast.error("Nama maksimal 160 karakter.");
      return;
    }
    if (
      trimmedUsername.length < 3
      || trimmedUsername.length > 30
      || !USERNAME_PATTERN.test(trimmedUsername)
    ) {
      toast.error("Username 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.");
      return;
    }
    if (!classId) {
      toast.error("Pilih kelas siswa.");
      return;
    }
    if (editingId === null && password.length < 8) {
      toast.error("Password minimal 8 karakter.");
      return;
    }
    if (password && (password.length < 8 || password.length > 128)) {
      toast.error("Password 8–128 karakter.");
      return;
    }

    setSaving(true);
    try {
      const base = {
        name: trimmedName,
        username: trimmedUsername,
        class_id: Number(classId),
      };
      if (editingId === null) {
        await createStudent({ ...base, password });
        toast.success("Siswa dibuat.");
      } else {
        await updateStudent(editingId, { ...base, ...(password ? { password } : {}) });
        toast.success(password ? "Siswa diperbarui dan password direset." : "Siswa diperbarui.");
      }
      setFormOpen(false);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        toast.error("Username sudah dipakai.");
      } else if (caught instanceof ApiError && caught.status === 404) {
        toast.error("Kelas tidak ditemukan.");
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
    setClassesError(null);
    setReloadKey((key) => key + 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {status === "ready" ? `${students.length} dari ${total} siswa` : ""}
        </p>
      </div>

      {status === "ready" && classes.length === 0 ? (
        <AppAlert tone="info">Buat kelas dulu.</AppAlert>
      ) : null}

      <div className="space-y-2">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="student-query"
              type="search"
              className="h-10 min-w-0 rounded-md pl-9 text-sm"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setLoadError(null);
              }}
              placeholder="Cari siswa"
              aria-label="Cari siswa berdasarkan nama, username, atau email"
            />
          </div>
          <Select
            value={classFilter || "all"}
            onValueChange={(value) => {
              setClassFilter(value === "all" ? "" : value);
              setLoadError(null);
            }}
            disabled={Boolean(classesError)}
          >
            <SelectTrigger
              id="student-class-filter"
              size="sm"
              className="h-10 w-[128px] shrink-0 rounded-md px-2.5 text-xs sm:w-44 sm:px-3 sm:text-sm"
              aria-label="Filter kelas"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua kelas</SelectItem>
              {classes.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {classesError ? (
        <p className="text-xs text-amber-700">Kelas gagal dimuat.</p>
      ) : null}

      <Dialog open={formOpen} onOpenChange={(open) => (open ? setFormOpen(true) : closeForm())}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-lg p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle>{editingId === null ? "Siswa baru" : "Ubah siswa"}</DialogTitle>
            <DialogDescription>Data akun siswa.</DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleSubmit} noValidate>
            <FormField label="Nama lengkap" htmlFor="student-name">
              <Input
                id="student-name"
                type="text"
                maxLength={160}
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={saving}
              />
            </FormField>

            <FormField
              label="Username"
              htmlFor="student-username"
              hint="3–30 karakter, huruf kecil, angka, titik, garis bawah, atau tanda hubung."
            >
              <Input
                id="student-username"
                type="text"
                maxLength={30}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoCapitalize="none"
                spellCheck={false}
                disabled={saving}
              />
            </FormField>

            <FormField label="Kelas" htmlFor="student-class">
              <Select value={classId} onValueChange={setClassId} disabled={saving}>
                <SelectTrigger id="student-class" className="w-full">
                  <SelectValue placeholder="Pilih kelas" />
                </SelectTrigger>
                <SelectContent>
                  {classes.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label={editingId === null ? "Password" : "Password baru (opsional)"}
              htmlFor="student-password"
              hint={editingId === null
                ? "Minimal 8 karakter."
                : "Kosongkan jika tidak diubah."}
            >
              <Input
                id="student-password"
                type="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={saving}
              />
            </FormField>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeForm} disabled={saving}>Batal</Button>
              <Button type="submit" loading={saving}>
                {editingId === null ? "Simpan siswa" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {status === "loading" ? (
        <LoadingState label="Memuat siswa…" />
      ) : status === "error" ? (
        <ErrorState message={loadError ?? "Siswa gagal dimuat."} onRetry={retry} />
      ) : students.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          Tidak ada siswa pada filter ini.
        </div>
      ) : (
        <>
          <div className="divide-y divide-outline-variant/70 overflow-hidden rounded-md border border-outline-variant/70 bg-card sm:hidden">
            {students.map((student) => (
              <div key={student.id} className="flex items-center gap-3 px-3 py-3">
                <Avatar className="size-10 shrink-0">
                  <AvatarFallback className="bg-secondary-container text-xs font-semibold text-on-secondary-container">
                    {initials(student.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{student.name}</p>
                  <p className="truncate text-xs text-muted-foreground">@{student.username} · {student.class.name}</p>
                  {student.email ? <p className="truncate text-xs text-muted-foreground">{student.email}</p> : null}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-11 shrink-0"
                  onClick={() => openEdit(student)}
                  aria-label={`Ubah data ${student.name}`}
                >
                  <Pencil className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <Card className="hidden gap-0 overflow-hidden py-0 sm:flex">
            <div className="overflow-x-auto">
              <Table className="table-fixed">
                <colgroup>
                  <col className="w-1/4" />
                  <col className="w-1/4" />
                  <col className="hidden w-1/4 sm:table-column" />
                  <col className="w-1/4" />
                </colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHead>Siswa</TableHead>
                    <TableHead>Kelas</TableHead>
                    <TableHead className="hidden sm:table-cell">Email</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {students.map((student) => (
                    <TableRow key={student.id}>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                              {initials(student.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{student.name}</p>
                            <p className="truncate text-xs text-muted-foreground">@{student.username}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{student.class.name}</TableCell>
                      <TableCell className="hidden text-sm text-muted-foreground sm:table-cell">
                        {student.email ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEdit(student)}>Ubah</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>

          {students.length < total ? (
            <div className="flex justify-center">
              <Button type="button" variant="outline" onClick={() => void loadMore()} loading={loadingMore}>
                {loadingMore ? "Memuat…" : `Muat ${Math.min(PAGE_SIZE, total - students.length)} siswa lagi`}
              </Button>
            </div>
          ) : null}
        </>
      )}

      {loadError && status === "ready" ? <AppAlert>{loadError}</AppAlert> : null}
    </div>
  );
}
