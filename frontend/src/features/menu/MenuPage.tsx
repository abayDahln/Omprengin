import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { fromJakartaInput, jakartaToday, toJakartaInput } from "../../lib/dates";
import { assetUrl, ApiError, errorMessage } from "../../lib/http";
import { LOGISTICS_OPTIONS } from "../../lib/labels";
import type { LogisticsStatus, Menu } from "../../lib/types";
import { fetchMenu, removeMenu, removeMenuImage, saveMenu, uploadMenuImage, type MenuInput } from "./api";

interface FormState {
  items: string[];
  totalProduced: string;
  calories: string;
  protein: string;
  carbohydrates: string;
  fat: string;
  fiber: string;
  safeUntil: string;
  logisticsStatus: LogisticsStatus;
}

const NUTRIENT_FIELDS = [
  { key: "calories", label: "Kalori", unit: "kkal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbohydrates", label: "Karbohidrat", unit: "g" },
  { key: "fat", label: "Lemak", unit: "g" },
  { key: "fiber", label: "Serat", unit: "g" },
] as const;

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function emptyForm(date: string): FormState {
  return {
    items: [""],
    totalProduced: "",
    calories: "0",
    protein: "0",
    carbohydrates: "0",
    fat: "0",
    fiber: "0",
    safeUntil: `${date}T23:59`,
    logisticsStatus: "no_activity",
  };
}

function formFromMenu(menu: Menu): FormState {
  return {
    items: menu.menuItems.length ? menu.menuItems : [""],
    totalProduced: String(menu.totalProduced),
    calories: String(Number(menu.calories)),
    protein: String(Number(menu.protein)),
    carbohydrates: String(Number(menu.carbohydrates)),
    fat: String(Number(menu.fat)),
    fiber: String(Number(menu.fiber)),
    safeUntil: toJakartaInput(menu.safeUntil),
    logisticsStatus: menu.logisticsStatus,
  };
}

export function MenuPage() {
  const [date, setDate] = useState(() => jakartaToday());
  const [menu, setMenu] = useState<Menu | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(jakartaToday()));
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [confirmDeleteImage, setConfirmDeleteImage] = useState(false);
  const [confirmDeleteMenu, setConfirmDeleteMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchMenu(date, controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) return;
        setMenu(loaded);
        setForm(loaded ? formFromMenu(loaded) : emptyForm(date));
        setStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setLoadError(errorMessage(caught));
        setStatus("error");
      });
    return () => controller.abort();
  }, [date, reloadKey]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  function chooseFile(next: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(next ? URL.createObjectURL(next) : null);
    setFile(next);
  }

  function changeDate(next: string) {
    if (!next) return;
    setDate(next);
    setStatus("loading");
    setLoadError(null);
    setError(null);
    setNotice(null);
    setFileError(null);
    setConfirmDeleteImage(false);
    setConfirmDeleteMenu(false);
    chooseFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function retry() {
    setStatus("loading");
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateItem(index: number, value: string) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, position) => (position === index ? value : item)),
    }));
  }

  function addItem() {
    setForm((current) => (
      current.items.length >= 30 ? current : { ...current, items: [...current.items, ""] }
    ));
  }

  function removeItem(index: number) {
    setForm((current) => (
      current.items.length <= 1
        ? current
        : { ...current, items: current.items.filter((_, position) => position !== index) }
    ));
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    setFileError(null);
    if (!next) {
      chooseFile(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(next.type)) {
      setFileError("Gunakan file JPEG, PNG, atau WebP.");
      event.target.value = "";
      chooseFile(null);
      return;
    }
    if (next.size > MAX_IMAGE_BYTES) {
      setFileError("Ukuran foto maksimal 5 MB.");
      event.target.value = "";
      chooseFile(null);
      return;
    }
    chooseFile(next);
  }

  function validate(): string | null {
    const items = form.items.map((item) => item.trim()).filter(Boolean);
    if (items.length === 0) return "Isi minimal satu lauk.";
    if (items.length > 30) return "Maksimal 30 lauk.";

    const total = Number(form.totalProduced);
    if (form.totalProduced === "" || !Number.isInteger(total) || total < 0) {
      return "Total produksi harus bilangan bulat 0 atau lebih.";
    }
    for (const field of NUTRIENT_FIELDS) {
      const raw = form[field.key];
      if (raw !== "" && (!Number.isFinite(Number(raw)) || Number(raw) < 0)) {
        return `${field.label} harus 0 atau lebih.`;
      }
    }
    if (!form.safeUntil) return "Isi batas aman konsumsi.";
    if (form.safeUntil <= `${date}T00:00`) return "Batas aman harus setelah awal tanggal menu.";
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const invalid = validate();
    if (invalid) {
      setError(invalid);
      setNotice(null);
      return;
    }

    const items = form.items.map((item) => item.trim()).filter(Boolean);
    const payload: MenuInput = {
      date,
      menu_items: items,
      total_produced: Number(form.totalProduced),
      calories: Number(form.calories || 0),
      protein: Number(form.protein || 0),
      carbohydrates: Number(form.carbohydrates || 0),
      fat: Number(form.fat || 0),
      fiber: Number(form.fiber || 0),
      safe_until: fromJakartaInput(form.safeUntil),
      logistics_status: form.logisticsStatus,
    };

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      let saved = await saveMenu(payload);
      if (file) {
        try {
          saved = await uploadMenuImage(saved.id, file);
        } catch (caught) {
          setMenu(saved);
          setForm(formFromMenu(saved));
          setError(`Menu tersimpan, tetapi foto gagal diunggah. ${errorMessage(caught)}`);
          return;
        }
        chooseFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      setMenu(saved);
      setForm(formFromMenu(saved));
      setNotice("Menu berhasil disimpan.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError("Total produksi tidak boleh lebih kecil dari jumlah yang sudah diambil pada tanggal itu.");
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteImage() {
    if (!menu) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await removeMenuImage(menu.id);
      setMenu(updated);
      setConfirmDeleteImage(false);
      setNotice("Foto menu dihapus.");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteMenu() {
    if (!menu) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await removeMenu(menu.id);
      setMenu(null);
      setForm(emptyForm(date));
      setConfirmDeleteMenu(false);
      chooseFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice("Menu dihapus.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        setMenu(null);
        setForm(emptyForm(date));
        setNotice("Menu sudah tidak ada.");
      } else if (caught instanceof ApiError && caught.status === 409) {
        setError("Menu tidak bisa dihapus karena sudah ada distribusi atau request pada tanggal itu.");
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setSaving(false);
    }
  }

  const previewSrc = preview ?? assetUrl(menu?.imageUrl);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Menu harian</h1>
          <p className="page-subtitle">Satu menu per tanggal, lengkap dengan foto, gizi, dan logistik.</p>
        </div>
        <div className="w-full sm:w-52">
          <Field label="Tanggal" htmlFor="menu-date" hint="Mengganti tanggal memuat menu tanggal tersebut.">
            <input
              id="menu-date"
              type="date"
              className={inputClass}
              value={date}
              onChange={(event) => changeDate(event.target.value)}
              disabled={saving}
            />
          </Field>
        </div>
      </div>

      {status === "loading" ? (
        <section className="mt-6 grid place-items-center gap-2 card p-10 text-sm text-muted">
          <Spinner className="size-6 text-brand-600" />
          Memuat menu…
        </section>
      ) : status === "error" ? (
        <div className="mt-6 space-y-3">
          <Alert>{loadError ?? "Menu gagal dimuat."}</Alert>
          <Button type="button" variant="secondary" onClick={retry}>Coba lagi</Button>
        </div>
      ) : (
        <>
          {error ? <div className="mt-6"><Alert>{error}</Alert></div> : null}
          {notice ? <div className="mt-6"><Alert tone="success">{notice}</Alert></div> : null}
          {!menu ? (
            <div className="mt-6">
              <Alert tone="info">Belum ada menu untuk tanggal ini. Isi form lalu simpan untuk membuat menu baru.</Alert>
            </div>
          ) : null}

          <form className="mt-4 space-y-4" onSubmit={handleSubmit} noValidate>
            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Lauk & status logistik</h2>

              <div className="mt-4">
                <Field label="Daftar lauk" htmlFor="menu-item-0" hint="Urutan input menjadi urutan tampilan. Maksimal 30 lauk.">
                  <div className="space-y-2">
                    {form.items.map((item, index) => (
                      <div key={index} className="flex gap-2">
                        <input
                          id={index === 0 ? "menu-item-0" : undefined}
                          aria-label={`Lauk ${index + 1}`}
                          type="text"
                          maxLength={120}
                          className={inputClass}
                          value={item}
                          onChange={(event) => updateItem(index, event.target.value)}
                          placeholder={`Lauk ${index + 1}`}
                          disabled={saving}
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          disabled={saving || form.items.length === 1}
                          className="shrink-0 rounded-full px-3 py-2 text-xs font-semibold text-muted transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={addItem}
                      disabled={saving || form.items.length >= 30}
                    >
                      + Tambah lauk
                    </Button>
                  </div>
                </Field>
              </div>

              <div className="mt-4">
                <Field label="Status logistik" htmlFor="menu-logistics">
                  <select
                    id="menu-logistics"
                    className={inputClass}
                    value={form.logisticsStatus}
                    onChange={(event) => setField("logisticsStatus", event.target.value as LogisticsStatus)}
                    disabled={saving}
                  >
                    {LOGISTICS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
              </div>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Gizi per porsi</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {NUTRIENT_FIELDS.map((field) => (
                  <Field key={field.key} label={`${field.label} (${field.unit})`} htmlFor={`nutrition-${field.key}`}>
                    <input
                      id={`nutrition-${field.key}`}
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      className={inputClass}
                      value={form[field.key]}
                      onChange={(event) => setField(field.key, event.target.value)}
                      disabled={saving}
                    />
                  </Field>
                ))}
              </div>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Produksi & batas aman</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Total produksi (porsi)" htmlFor="total-produced" hint="Batas keras semua pengambilan pada tanggal ini.">
                  <input
                    id="total-produced"
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    className={inputClass}
                    value={form.totalProduced}
                    onChange={(event) => setField("totalProduced", event.target.value)}
                    placeholder="mis. 500"
                    disabled={saving}
                  />
                </Field>
                <Field label="Batas aman konsumsi" htmlFor="safe-until" hint="Waktu Asia/Jakarta (WIB).">
                  <input
                    id="safe-until"
                    type="datetime-local"
                    className={inputClass}
                    value={form.safeUntil}
                    onChange={(event) => setField("safeUntil", event.target.value)}
                    disabled={saving}
                  />
                </Field>
              </div>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Foto menu</h2>
              <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                <div className="sm:w-48">
                  {previewSrc ? (
                    <img src={previewSrc} alt="Pratinjau foto menu" className="aspect-[4/3] w-full rounded-2xl object-cover ring-1 ring-line" />
                  ) : (
                    <div className="grid aspect-[4/3] w-full place-items-center rounded-2xl border border-dashed border-brand-200 bg-cream text-xs text-muted/70">
                      Belum ada foto
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <label htmlFor="menu-image" className="block text-sm font-medium text-ink">
                    Pilih foto
                  </label>
                  <input
                    ref={fileInputRef}
                    id="menu-image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    disabled={saving}
                    className="block w-full text-sm text-muted file:mr-3 file:rounded-full file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
                  />
                  <p className="text-xs text-muted">JPEG, PNG, atau WebP. Maksimal 5 MB. Foto diunggah saat menu disimpan.</p>
                  {fileError ? <p className="text-xs text-red-600">{fileError}</p> : null}

                  {preview ? (
                    <button
                      type="button"
                      onClick={() => {
                        chooseFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="text-xs font-semibold text-muted underline"
                    >
                      Batalkan pilihan foto
                    </button>
                  ) : null}

                  {menu?.imageUrl && !preview ? (
                    confirmDeleteImage ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-muted">Hapus foto yang tersimpan?</span>
                        <Button type="button" variant="danger" onClick={() => void handleDeleteImage()} loading={saving}>Ya, hapus</Button>
                        <Button type="button" variant="ghost" onClick={() => setConfirmDeleteImage(false)} disabled={saving}>Batal</Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteImage(true)}
                        disabled={saving}
                        className="text-xs font-semibold text-red-600 underline"
                      >
                        Hapus foto
                      </button>
                    )
                  ) : null}
                </div>
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4">
              <Button type="submit" loading={saving} className="w-full sm:w-auto">{saving ? "Menyimpan…" : "Simpan menu"}</Button>
              <span className="text-xs leading-relaxed text-muted">Menyimpan akan membuat atau memperbarui menu tanggal ini.</span>
            </div>
          </form>

          {menu ? (
            <section className="mt-4 rounded-3xl border border-red-100 bg-red-50/50 p-5 sm:p-6">
              <h2 className="section-title">Hapus menu</h2>
              <p className="mt-1 text-xs text-muted">
                Hanya bisa dihapus jika belum ada distribusi atau request pada tanggal ini.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {confirmDeleteMenu ? (
                  <>
                    <Button type="button" variant="danger" onClick={() => void handleDeleteMenu()} loading={saving}>
                      Ya, hapus menu
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setConfirmDeleteMenu(false)} disabled={saving}>
                      Batal
                    </Button>
                  </>
                ) : (
                  <Button type="button" variant="danger" onClick={() => setConfirmDeleteMenu(true)} disabled={saving}>
                    Hapus menu
                  </Button>
                )}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
