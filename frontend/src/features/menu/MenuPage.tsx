import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, ImagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { FormField } from "../../components/FormField";
import { ErrorState, LoadingState } from "../../components/feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDateLong, formatDateMedium, fromJakartaInput, jakartaToday, toJakartaInput } from "../../lib/dates";
import { assetUrl, ApiError, errorMessage } from "../../lib/http";
import type { Menu } from "../../lib/types";
import { cn } from "@/lib/utils";
import { fetchMenu, removeMenuImage, saveMenu, uploadMenuImage, type MenuInput } from "./api";
import { useMenuDraft, type MenuFormState as FormState } from "./menu-draft-context";

type FieldErrors = Partial<Record<keyof FormState, string>>;
type ValidationResult = { errors: FieldErrors; focusId: string };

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
  };
}

export function MenuPage() {
  const { drafts, saveDraft, clearDraft } = useMenuDraft();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [date, setDate] = useState(() => {
    const normalized = (params.get("date") ?? "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(normalized) ? normalized : jakartaToday();
  });
  const dateInputRef = useRef<HTMLInputElement>(null);
  const restoredDraft = drafts[date];
  const [menu, setMenu] = useState<Menu | null>(null);
  const [form, setForm] = useState<FormState>(() => restoredDraft?.form ?? emptyForm(date));
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [file, setFile] = useState<File | null>(() => restoredDraft?.file ?? null);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [confirmDeleteImage, setConfirmDeleteImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const draftsRef = useRef(drafts);

  useEffect(() => {
    draftsRef.current = drafts;
  });

  useEffect(() => {
    const controller = new AbortController();
    const draft = draftsRef.current[date];
    fetchMenu(date, controller.signal)
      .then((loaded) => {
        if (controller.signal.aborted) return;
        setMenu(loaded);
        if (draft) {
          setForm(draft.form);
          setFile(draft.file);
        } else {
          setForm(loaded ? formFromMenu(loaded) : emptyForm(date));
          setFile(null);
        }
        setStatus("ready");
      })
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setLoadError(errorMessage(caught));
        setStatus("error");
      });
    return () => controller.abort();
  }, [date, reloadKey]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function persistDraft(nextForm: FormState, nextFile: File | null) {
    saveDraft(date, { form: nextForm, file: nextFile });
  }

  function chooseFile(next: File | null) {
    setFile(next);
    persistDraft(form, next);
  }

  function changeDate(next: string) {
    if (!next) return;
    setDate(next);
    setParams({ date: next });
    setStatus("loading");
    setLoadError(null);
    setFieldErrors({});
    setFileError(null);
    setConfirmDeleteImage(false);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function retry() {
    setStatus("loading");
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function clearFieldError(key: keyof FormState) {
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    const nextForm = { ...form, [key]: value };
    setForm(nextForm);
    persistDraft(nextForm, file);
    clearFieldError(key);
  }

  function updateItem(index: number, value: string) {
    const nextForm = {
      ...form,
      items: form.items.map((item, position) => (position === index ? value : item)),
    };
    setForm(nextForm);
    persistDraft(nextForm, file);
    clearFieldError("items");
  }

  function addItem() {
    if (form.items.length >= 30) return;
    const nextForm = { ...form, items: [...form.items, ""] };
    setForm(nextForm);
    persistDraft(nextForm, file);
  }

  function removeItem(index: number) {
    if (form.items.length <= 1) return;
    const nextForm = { ...form, items: form.items.filter((_, position) => position !== index) };
    setForm(nextForm);
    persistDraft(nextForm, file);
  }

  function selectFile(next: File | null) {
    setFileError(null);
    if (!next) {
      chooseFile(null);
      return;
    }
    if (!ALLOWED_TYPES.includes(next.type)) {
      setFileError("Gunakan file JPEG, PNG, atau WebP.");
      chooseFile(null);
      return;
    }
    if (next.size > MAX_IMAGE_BYTES) {
      setFileError("Ukuran foto maksimal 5 MB.");
      chooseFile(null);
      return;
    }
    chooseFile(next);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    selectFile(event.target.files?.[0] ?? null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function validate(): ValidationResult | null {
    const errors: FieldErrors = {};
    let focusId = "";

    const filledItems = form.items.map((item) => item.trim()).filter(Boolean);
    if (filledItems.length === 0) {
      errors.items = "Isi minimal satu nama makanan.";
      const firstEmpty = form.items.findIndex((item) => !item.trim());
      focusId = `menu-item-${firstEmpty === -1 ? 0 : firstEmpty}`;
    } else if (filledItems.length > 30) {
      errors.items = "Maksimal 30 makanan.";
      focusId = "menu-item-0";
    }

    const total = Number(form.totalProduced);
    if (form.totalProduced === "" || !Number.isInteger(total) || total < 0) {
      errors.totalProduced = "Total produksi harus bilangan bulat 0 atau lebih.";
      if (!focusId) focusId = "total-produced";
    }

    for (const field of NUTRIENT_FIELDS) {
      const raw = form[field.key];
      if (raw !== "" && (!Number.isFinite(Number(raw)) || Number(raw) < 0)) {
        errors[field.key] = `${field.label} harus 0 atau lebih.`;
        if (!focusId) focusId = `nutrition-${field.key}`;
      }
    }

    if (!form.safeUntil) {
      errors.safeUntil = "Isi batas aman konsumsi.";
      if (!focusId) focusId = "safe-until";
    } else if (form.safeUntil <= `${date}T00:00`) {
      errors.safeUntil = "Batas aman harus setelah awal tanggal menu.";
      if (!focusId) focusId = "safe-until";
    }

    if (Object.keys(errors).length === 0) return null;
    return { errors, focusId };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const invalid = validate();
    if (invalid) {
      setFieldErrors(invalid.errors);
      window.requestAnimationFrame(() => {
        const target = document.getElementById(invalid.focusId);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.focus();
      });
      return;
    }
    setFieldErrors({});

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
    };

    setSaving(true);
    try {
      let saved = await saveMenu(payload);
      if (file) {
        try {
          saved = await uploadMenuImage(saved.id, file);
        } catch {
          setMenu(saved);
          setForm(formFromMenu(saved));
          toast.error("Menu tersimpan, tetapi foto gagal diunggah.");
          return;
        }
        setFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      setMenu(saved);
      setForm(formFromMenu(saved));
      clearDraft(date);
      toast.success("Menu berhasil disimpan.");
      navigate("/admin/menu");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        toast.error("Total produksi tidak boleh lebih kecil dari jumlah yang sudah diambil pada tanggal itu.");
      } else {
        toast.error(errorMessage(caught));
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteImage() {
    if (!menu) return;
    setSaving(true);
    try {
      const updated = await removeMenuImage(menu.id);
      setMenu(updated);
      setConfirmDeleteImage(false);
      toast.success("Foto menu dihapus.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  const previewSrc = preview ?? assetUrl(menu?.imageUrl);

  return (
    <div className="space-y-6">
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
      <PageHeader title="Tambah/Edit menu" />

      {status === "loading" ? (
        <LoadingState label="Memuat menu…" />
      ) : status === "error" ? (
        <ErrorState message={loadError ?? "Menu gagal dimuat."} onRetry={retry} />
      ) : (
        <div className="space-y-6">
          <form className="space-y-6" onSubmit={handleSubmit} noValidate>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Menu hari ini</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Foto menu</h3>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="Pilih atau tarik foto menu"
                    aria-disabled={saving}
                    onClick={() => {
                      if (!saving) fileInputRef.current?.click();
                    }}
                    onKeyDown={(event) => {
                      if (saving) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (!saving) setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragActive(false);
                      if (!saving) selectFile(event.dataTransfer.files?.[0] ?? null);
                    }}
                    className={cn(
                      "relative grid min-h-64 w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed p-4 text-center outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40",
                      dragActive
                        ? "border-primary bg-primary-container/40"
                        : "border-outline-variant bg-surface-container-low",
                      saving && "pointer-events-none opacity-60",
                    )}
                  >
                    {previewSrc ? (
                      <img src={previewSrc} alt="Pratinjau foto menu" className="max-h-80 w-full object-contain" />
                    ) : (
                      <div className="space-y-2 text-sm text-muted-foreground">
                        <ImagePlus className="mx-auto size-8 text-primary" />
                        <p className="font-medium text-foreground">Belum ada foto</p>
                        <p className="text-xs">JPEG, PNG, atau WebP. Maksimal 5 MB.</p>
                      </div>
                    )}
                    <Input
                      ref={fileInputRef}
                      id="menu-image"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileChange}
                      disabled={saving}
                      tabIndex={-1}
                      className="sr-only"
                    />
                  </div>

                  {fileError ? <p className="text-xs text-destructive">{fileError}</p> : null}

                  <div className="flex flex-wrap gap-2">
                    {preview ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          chooseFile(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                      >
                        Batalkan pilihan foto
                      </Button>
                    ) : null}

                    {menu?.imageUrl && !preview ? (
                      <AlertDialog open={confirmDeleteImage} onOpenChange={setConfirmDeleteImage}>
                        <AlertDialogTrigger asChild>
                          <Button type="button" variant="outline" size="sm" disabled={saving}>
                            Hapus foto tersimpan
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Hapus foto menu?</AlertDialogTitle>
                            <AlertDialogDescription>Foto akan dihapus dari menu tanggal ini.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel disabled={saving}>Batal</AlertDialogCancel>
                            <AlertDialogAction
                              className="bg-destructive text-white hover:bg-destructive/90"
                              onClick={() => void handleDeleteImage()}
                            >
                              Ya, hapus
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    ) : null}
                  </div>
                </section>

                <section className="space-y-3">
                  <FormField label="Tanggal" htmlFor="menu-date">
                    <div className="relative">
                      <Button
                        type="button"
                        variant="outline"
                        className="h-12 w-full justify-between text-sm font-normal"
                        onClick={() => {
                          const input = dateInputRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
                          if (!input) return;
                          if (typeof input.showPicker === "function") input.showPicker();
                          else input.focus();
                        }}
                        disabled={saving}
                      >
                        <span className="hidden sm:inline">{formatDateLong(date)}</span>
                        <span className="sm:hidden">{formatDateMedium(date)}</span>
                        <CalendarDays className="size-4 text-muted-foreground" />
                      </Button>
                      <input
                        ref={dateInputRef}
                        id="menu-date"
                        type="date"
                        value={date}
                        onChange={(event) => changeDate(event.target.value)}
                        disabled={saving}
                        tabIndex={-1}
                        className="sr-only"
                      />
                    </div>
                  </FormField>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Makanan</h3>
                  <FormField label="Daftar makanan" htmlFor="menu-item-0" error={fieldErrors.items}>
                    <div className="space-y-2">
                    {form.items.map((item, index) => (
                      <div key={index} className="flex gap-2">
                        <Input
                          id={`menu-item-${index}`}
                          aria-label={`Makanan ${index + 1}`}
                          aria-invalid={fieldErrors.items && !item.trim() ? true : undefined}
                          type="text"
                          maxLength={120}
                          value={item}
                          onChange={(event) => updateItem(index, event.target.value)}
                          placeholder={`Makanan ${index + 1}`}
                          disabled={saving}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeItem(index)}
                          disabled={saving || form.items.length === 1}
                          aria-label={`Hapus makanan ${index + 1}`}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={addItem}
                      disabled={saving || form.items.length >= 30}
                    >
                      <Plus className="size-4" />
                      Tambah makanan
                    </Button>
                  </div>
                  </FormField>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Gizi per porsi</h3>
                  <div className="flex flex-wrap gap-3">
                    {NUTRIENT_FIELDS.map((field) => (
                      <div key={field.key} className="min-w-[7.5rem] flex-1">
                        <FormField
                          label={`${field.label} (${field.unit})`}
                          htmlFor={`nutrition-${field.key}`}
                          error={fieldErrors[field.key]}
                        >
                          <Input
                            id={`nutrition-${field.key}`}
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            aria-invalid={fieldErrors[field.key] ? true : undefined}
                            value={form[field.key]}
                            onChange={(event) => setField(field.key, event.target.value)}
                            disabled={saving}
                          />
                        </FormField>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-medium">Produksi & batas aman</h3>
                  <div className="flex flex-wrap gap-3">
                    <div className="min-w-[12rem] flex-1">
                      <FormField
                        label="Total produksi"
                        htmlFor="total-produced"
                        error={fieldErrors.totalProduced}
                      >
                        <Input
                          id="total-produced"
                          type="number"
                          min="0"
                          step="1"
                          inputMode="numeric"
                          aria-invalid={fieldErrors.totalProduced ? true : undefined}
                          value={form.totalProduced}
                          onChange={(event) => setField("totalProduced", event.target.value)}
                          placeholder="Jumlah porsi"
                          disabled={saving}
                        />
                      </FormField>
                    </div>
                    <div className="min-w-[12rem] flex-1">
                      <FormField
                        label="Batas aman konsumsi"
                        htmlFor="safe-until"
                        hint="WIB"
                        error={fieldErrors.safeUntil}
                      >
                        <Input
                          id="safe-until"
                          type="datetime-local"
                          aria-invalid={fieldErrors.safeUntil ? true : undefined}
                          value={form.safeUntil}
                          onChange={(event) => setField("safeUntil", event.target.value)}
                          disabled={saving}
                        />
                      </FormField>
                    </div>
                  </div>
                </section>

                <Button type="submit" loading={saving} className="w-full sm:w-auto">
                  {saving ? "Menyimpan…" : "Simpan menu"}
                </Button>
              </CardContent>
            </Card>
          </form>
        </div>
      )}
    </div>
  );
}
