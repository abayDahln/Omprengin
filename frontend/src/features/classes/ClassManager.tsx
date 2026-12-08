import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { ApiError, errorMessage } from "../../lib/http";
import type { ClassSummary } from "../../lib/types";
import { createClass, listClasses, updateClass } from "./api";

export function ClassManager() {
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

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

  function openCreate() {
    setEditingId(null);
    setName("");
    setCapacity("");
    setFormError(null);
    setNotice(null);
    setFormOpen(true);
  }

  function openEdit(item: ClassSummary) {
    setEditingId(item.id);
    setName(item.name);
    setCapacity(String(item.studentCapacity));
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

    const trimmed = name.trim();
    if (!trimmed) {
      setFormError("Nama kelas wajib diisi.");
      return;
    }
    if (trimmed.length > 100) {
      setFormError("Nama kelas maksimal 100 karakter.");
      return;
    }
    const value = Number(capacity);
    if (!Number.isInteger(value) || value < 1) {
      setFormError("Kapasitas harus bilangan bulat minimal 1.");
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      if (editingId === null) {
        await createClass({ name: trimmed, student_capacity: value });
        setNotice("Kelas dibuat.");
      } else {
        await updateClass(editingId, { name: trimmed, student_capacity: value });
        setNotice("Kelas diperbarui.");
      }
      setFormOpen(false);
      setReloadKey((key) => key + 1);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setFormError(caught.message.toLowerCase().includes("capacity")
          ? "Kapasitas tidak boleh lebih kecil dari porsi yang sudah diambil hari ini."
          : "Nama kelas sudah dipakai.");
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
    setReloadKey((key) => key + 1);
  }

  return (
    <div>
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{status === "ready" ? `${classes.length} kelas` : ""}</p>
        <Button type="button" onClick={openCreate}>Tambah kelas</Button>
      </div>

      {formOpen ? (
        <form className="mt-3 space-y-3 card p-4 sm:p-5" onSubmit={handleSubmit} noValidate>
          <h2 className="section-title">{editingId === null ? "Kelas baru" : "Ubah kelas"}</h2>
          {formError ? <Alert>{formError}</Alert> : null}

          <Field label="Nama kelas" htmlFor="class-name">
            <input
              id="class-name"
              type="text"
              maxLength={100}
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="mis. 10 RPL"
              disabled={saving}
            />
          </Field>

          <Field label="Kapasitas porsi harian" htmlFor="class-capacity" hint="Tidak boleh lebih kecil dari porsi yang sudah diambil hari ini.">
            <input
              id="class-capacity"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              className={inputClass}
              value={capacity}
              onChange={(event) => setCapacity(event.target.value)}
              placeholder="mis. 36"
              disabled={saving}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saving}>{editingId === null ? "Simpan kelas" : "Simpan perubahan"}</Button>
            <Button type="button" variant="ghost" onClick={closeForm} disabled={saving}>Batal</Button>
          </div>
        </form>
      ) : null}

      {status === "loading" ? (
        <div className="mt-3 grid place-items-center gap-2 card p-10 text-sm text-muted">
          <Spinner className="size-6 text-brand-600" />
          Memuat kelas…
        </div>
      ) : status === "error" ? (
        <div className="mt-3 space-y-3">
          <Alert>{loadError ?? "Kelas gagal dimuat."}</Alert>
          <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {classes.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 transition hover:border-brand-200">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Icon name="users" className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{item.name}</p>
                  <p className="text-xs text-muted">Kapasitas {item.studentCapacity} porsi</p>
                </div>
              </div>
              <Button type="button" variant="secondary" onClick={() => openEdit(item)}>Ubah</Button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-muted">Tidak ada aksi hapus untuk kelas.</p>
    </div>
  );
}
