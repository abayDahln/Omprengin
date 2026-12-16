import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "../../components/PageHeader";
import { FormField } from "../../components/FormField";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, apiFetch, assetUrl, errorMessage } from "../../lib/http";
import { formatDateLong } from "../../lib/dates";
import type { User } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { ROLE_LABEL } from "../auth/role-home";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface ProfileForm {
  name: string;
  username: string;
  email: string;
}

type FieldErrors = Partial<Record<keyof ProfileForm, string>>;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfilePage() {
  const { session, updateUser, logout } = useAuth();
  const [form, setForm] = useState<ProfileForm>(() => ({
    name: session?.user.name ?? "",
    username: session?.user.username ?? "",
    email: session?.user.email ?? "",
  }));
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  if (!session) return null;
  const { user } = session;

  function setField<K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function startEdit() {
    setForm({ name: user.name, username: user.username, email: user.email ?? "" });
    setFieldErrors({});
    setConfirmRemove(false);
    setEditing(true);
  }

  function cancelEdit() {
    setForm({ name: user.name, username: user.username, email: user.email ?? "" });
    setFieldErrors({});
    setConfirmRemove(false);
    setEditing(false);
  }

  function validate(): FieldErrors | null {
    const errors: FieldErrors = {};

    const name = form.name.trim();
    if (name.length < 2) errors.name = "Nama minimal 2 karakter.";
    else if (name.length > 160) errors.name = "Nama maksimal 160 karakter.";

    const username = form.username.trim().toLowerCase();
    if (username.length < 3 || username.length > 30) errors.username = "Username 3–30 karakter.";
    else if (!USERNAME_PATTERN.test(username)) {
      errors.username = "Gunakan huruf kecil, angka, titik, garis bawah, atau tanda hubung.";
    }

    const email = form.email.trim();
    if (email && !EMAIL_PATTERN.test(email)) errors.email = "Format email tidak valid.";

    return Object.keys(errors).length > 0 ? errors : null;
  }

  async function patch(
    payload: { name?: string; username?: string; email?: string | null },
    successMessage: string,
  ) {
    setSaving(true);
    try {
      const { user: updated } = await apiFetch<{ user: User }>("/auth/me", {
        method: "PATCH",
        body: payload,
      });
      updateUser(updated);
      setForm({ name: updated.name, username: updated.username, email: updated.email ?? "" });
      setFieldErrors({});
      setEditing(false);
      toast.success(successMessage);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        const message = caught.message.toLowerCase();
        if (message.includes("username")) {
          setFieldErrors({ username: "Username sudah dipakai." });
        } else {
          setFieldErrors({ email: "Email sudah dipakai." });
        }
      } else {
        toast.error(errorMessage(caught));
      }
    } finally {
      setSaving(false);
      setConfirmRemove(false);
    }
  }

  async function uploadAvatar(file: File) {
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      toast.error("Gunakan file JPEG, PNG, atau WebP.");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error("Ukuran foto maksimal 5 MB.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const { user: updated } = await apiFetch<{ user: User }>("/auth/me/avatar", {
        method: "POST",
        formData,
        timeoutMs: 120_000,
      });
      updateUser(updated);
      toast.success("Foto profil diperbarui.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const next = event.target.files?.[0] ?? null;
    if (avatarInputRef.current) avatarInputRef.current.value = "";
    if (next) void uploadAvatar(next);
  }

  async function removeAvatar() {
    setUploadingAvatar(true);
    try {
      const { user: updated } = await apiFetch<{ user: User }>("/auth/me/avatar", { method: "DELETE" });
      updateUser(updated);
      toast.success("Foto profil dihapus.");
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate();
    if (errors) {
      setFieldErrors(errors);
      const focusId = errors.name
        ? "profile-name"
        : errors.username
          ? "profile-username"
          : "profile-email";
      window.requestAnimationFrame(() => {
        const target = document.getElementById(focusId);
        target?.scrollIntoView({ behavior: "smooth", block: "center" });
        target?.focus();
      });
      return;
    }

    const payload: { name?: string; username?: string; email?: string | null } = {
      name: form.name.trim(),
      username: form.username.trim().toLowerCase(),
    };
    const email = form.email.trim();
    if ((user.email ?? "") !== email) payload.email = email || null;

    void patch(payload, "Perubahan disimpan.");
  }

  const avatarSrc = assetUrl(user.avatarUrl);

  return (
    <div className="space-y-6">
      <PageHeader title="Profil" />

      <Card>
        <CardHeader className="flex! items-center justify-end">
          {!editing ? (
            <Button type="button" variant="ghost" size="sm" onClick={startEdit}>
              Edit profil
            </Button>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="relative">
              <Avatar className="size-24">
                {avatarSrc ? <AvatarImage src={avatarSrc} alt={user.name} /> : null}
                <AvatarFallback className="bg-primary text-2xl font-semibold text-primary-foreground">
                  {initials(user.name)}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar || saving}
                aria-label="Ubah foto profil"
                className="absolute right-0 bottom-0 grid size-8 place-items-center rounded-full border bg-surface text-on-surface-variant shadow-sm transition-colors hover:bg-surface-container disabled:opacity-50"
              >
                <Pencil className="size-4" />
              </button>
              <Input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleAvatarChange}
                disabled={uploadingAvatar || saving}
                className="sr-only"
              />
            </div>
            <div>
              <h2 className="text-xl font-medium">{user.name}</h2>
              <p className="text-sm text-muted-foreground">@{user.username}</p>
            </div>
            {user.avatarUrl ? (
              <button
                type="button"
                onClick={() => void removeAvatar()}
                disabled={uploadingAvatar || saving}
                className="text-xs text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
              >
                Hapus foto
              </button>
            ) : null}
          </div>

          {editing ? (
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <FormField label="Nama lengkap" htmlFor="profile-name" error={fieldErrors.name}>
                <Input
                  id="profile-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  maxLength={160}
                  value={form.name}
                  onChange={(event) => setField("name", event.target.value)}
                  aria-invalid={fieldErrors.name ? true : undefined}
                  disabled={saving}
                />
              </FormField>

              <FormField
                label="Username"
                htmlFor="profile-username"
                hint="3–30 karakter, huruf kecil, angka, titik, garis bawah, atau tanda hubung."
                error={fieldErrors.username}
              >
                <Input
                  id="profile-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={30}
                  value={form.username}
                  onChange={(event) => setField("username", event.target.value)}
                  aria-invalid={fieldErrors.username ? true : undefined}
                  disabled={saving}
                />
              </FormField>

              <FormField
                label="Email"
                htmlFor="profile-email"
                hint="Opsional, bisa dipakai untuk login."
                error={fieldErrors.email}
              >
                <Input
                  id="profile-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.email}
                  onChange={(event) => setField("email", event.target.value)}
                  aria-invalid={fieldErrors.email ? true : undefined}
                  placeholder="nama@contoh.com"
                  disabled={saving}
                />
              </FormField>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="submit" loading={saving}>
                  {saving ? "Menyimpan…" : "Simpan perubahan"}
                </Button>
                <Button type="button" variant="ghost" onClick={cancelEdit} disabled={saving}>
                  Batal
                </Button>

                {user.email ? (
                  confirmRemove ? (
                    <>
                      <Button
                        type="button"
                        variant="destructive"
                        onClick={() => void patch({ email: null }, "Email dihapus.")}
                        loading={saving}
                      >
                        Ya, hapus email
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setConfirmRemove(false)}
                        disabled={saving}
                      >
                        Batal
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setConfirmRemove(true)}
                      disabled={saving}
                    >
                      Hapus email
                    </Button>
                  )
                ) : null}
              </div>

              {confirmRemove ? (
                <p className="text-xs text-muted-foreground">Email akan dihapus.</p>
              ) : null}
            </form>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd className="mt-0.5 text-sm font-medium">{user.email ?? "Belum ada"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Peran</dt>
                <dd className="mt-0.5 text-sm font-medium">{ROLE_LABEL[user.role]}</dd>
              </div>
              {user.class ? (
                <div>
                  <dt className="text-xs text-muted-foreground">Kelas</dt>
                  <dd className="mt-0.5 text-sm font-medium">{user.class.name}</dd>
                </div>
              ) : null}
              {user.createdAt ? (
                <div>
                  <dt className="text-xs text-muted-foreground">Terdaftar sejak</dt>
                  <dd className="mt-0.5 text-sm font-medium">{formatDateLong(user.createdAt)}</dd>
                </div>
              ) : null}
            </dl>
          )}

          <div className="pt-1">
            <Button type="button" variant="destructive" onClick={() => void logout()}>
              Keluar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
