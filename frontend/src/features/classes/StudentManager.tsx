import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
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

export function StudentManager() {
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
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  function openCreate() {
    setEditingId(null);
    setName("");
    setUsername("");
    setClassId(classFilter || "");
    setPassword("");
    setFormError(null);
    setNotice(null);
    setFormOpen(true);
  }

  function openEdit(student: Student) {
    setEditingId(student.id);
    setName(student.name);
    setUsername(student.username);
    setClassId(String(student.classId));
    setPassword("");
    setFormError(null);
    setNotice(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const trimmedName = name.trim();
    const trimmedUsername = username.trim();
    if (!trimmedName) {
      setFormError("Nama siswa wajib diisi.");
      return;
    }
    if (trimmedName.length > 160) {
      setFormError("Nama maksimal 160 karakter.");
      return;
    }
    if (
      trimmedUsername.length < 3
      || trimmedUsername.length > 30
      || !USERNAME_PATTERN.test(trimmedUsername)
    ) {
      setFormError("Username 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.");
      return;
    }
    if (!classId) {
      setFormError("Pilih kelas siswa.");
      return;
    }
    if (editingId === null && password.length < 8) {
      setFormError("Password minimal 8 karakter.");
      return;
    }
    if (password && (password.length < 8 || password.length > 128)) {
      setFormError("Password 8–128 karakter.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const base = {
        name: trimmedName,
        username: trimmedUsername,
        class_id: Number(classId),
      };
      if (editingId === null) {
        await createStudent({ ...base, password });
        setNotice("Siswa dibuat.");
      } else {
        await updateStudent(editingId, { ...base, ...(password ? { password } : {}) });
        setNotice(password ? "Siswa diperbarui dan password direset." : "Siswa diperbarui.");
      }
      setFormOpen(false);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setFormError("Username sudah dipakai.");
      } else if (caught instanceof ApiError && caught.status === 404) {
        setFormError("Kelas tidak ditemukan.");
      } else {
        setFormError(errorMessage(caught));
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
    <div>
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{status === "ready" ? `${students.length} dari ${total} siswa` : ""}</p>
        <Button type="button" onClick={openCreate} disabled={classes.length === 0}>Tambah siswa</Button>
      </div>

      {status === "ready" && classes.length === 0 ? (
        <div className="mt-3"><Alert tone="info">Buat kelas terlebih dahulu sebelum menambah siswa.</Alert></div>
      ) : null}

      <div className="mt-3 grid gap-3 card p-4 sm:p-5 sm:grid-cols-2">
        <Field label="Filter kelas" htmlFor="student-class-filter">
          <select
            id="student-class-filter"
            className={inputClass}
            value={classFilter}
            onChange={(event) => {
              setClassFilter(event.target.value);
              setLoadError(null);
            }}
            disabled={Boolean(classesError)}
          >
            <option value="">Semua kelas</option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Cari siswa" htmlFor="student-query">
          <input
            id="student-query"
            type="text"
            className={inputClass}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setLoadError(null);
            }}
            placeholder="Nama, username, atau email"
          />
        </Field>
      </div>

      {classesError ? (
        <p className="mt-2 text-xs text-amber-700">Daftar kelas gagal dimuat. {classesError}</p>
      ) : null}

      {formOpen ? (
        <form className="mt-3 space-y-3 card p-4 sm:p-5" onSubmit={handleSubmit} noValidate>
          <h2 className="section-title">{editingId === null ? "Siswa baru" : "Ubah siswa"}</h2>
          {formError ? <Alert>{formError}</Alert> : null}

          <Field label="Nama lengkap" htmlFor="student-name">
            <input
              id="student-name"
              type="text"
              maxLength={160}
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={saving}
            />
          </Field>

          <Field label="Username" htmlFor="student-username" hint="3–30 karakter, huruf kecil, angka, titik, garis bawah, atau tanda hubung.">
            <input
              id="student-username"
              type="text"
              maxLength={30}
              className={inputClass}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoCapitalize="none"
              spellCheck={false}
              disabled={saving}
            />
          </Field>

          <Field label="Kelas" htmlFor="student-class">
            <select
              id="student-class"
              className={inputClass}
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
              disabled={saving}
            >
              <option value="">Pilih kelas</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </Field>

          <Field
            label={editingId === null ? "Password" : "Password baru (opsional)"}
            htmlFor="student-password"
            hint={editingId === null
              ? "Minimal 8 karakter."
              : "Isi hanya jika ingin mereset password. Sesi siswa lama akan dicabut."}
          >
            <input
              id="student-password"
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              className={inputClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={saving}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saving}>{editingId === null ? "Simpan siswa" : "Simpan perubahan"}</Button>
            <Button type="button" variant="ghost" onClick={closeForm} disabled={saving}>Batal</Button>
          </div>
        </form>
      ) : null}

      {status === "loading" ? (
        <div className="mt-3 grid place-items-center gap-2 card p-10 text-sm text-muted">
          <Spinner className="size-6 text-brand-600" />
          Memuat siswa…
        </div>
      ) : status === "error" ? (
        <div className="mt-3 space-y-3">
          <Alert>{loadError ?? "Siswa gagal dimuat."}</Alert>
          <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
        </div>
      ) : students.length === 0 ? (
        <div className="mt-3 rounded-3xl border border-dashed border-brand-200 bg-white/70 p-6 text-center text-sm text-muted">
          Tidak ada siswa pada filter ini.
        </div>
      ) : (
        <>
          <ul className="mt-3 space-y-2">
            {students.map((student) => (
              <li key={student.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 transition hover:border-brand-200">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-700">
                    {initials(student.name)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{student.name}</p>
                    <p className="text-xs text-muted">@{student.username} · {student.class.name}</p>
                    <p className="text-xs text-muted">{student.email ?? "Email belum ada"}</p>
                  </div>
                </div>
                <Button type="button" variant="secondary" onClick={() => openEdit(student)}>Ubah</Button>
              </li>
            ))}
          </ul>

          {students.length < total ? (
            <div className="mt-3 flex justify-center">
              <Button type="button" variant="secondary" onClick={() => void loadMore()} loading={loadingMore}>
                {loadingMore ? "Memuat…" : `Muat ${Math.min(PAGE_SIZE, total - students.length)} siswa lagi`}
              </Button>
            </div>
          ) : null}
        </>
      )}

      {loadError && status === "ready" ? (
        <div className="mt-3"><Alert>{loadError}</Alert></div>
      ) : null}

      <p className="mt-4 text-xs text-muted">
        Tidak ada aksi hapus. Email siswa hanya bisa diubah siswa sendiri dari halaman Profil.
      </p>
    </div>
  );
}
