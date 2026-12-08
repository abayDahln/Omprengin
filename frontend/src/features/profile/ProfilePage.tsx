import { useState, type FormEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { ApiError, apiFetch, errorMessage } from "../../lib/http";
import type { Role, User } from "../../lib/types";
import { useAuth } from "../auth/auth-context";
import { ROLE_LABEL } from "../auth/role-home";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ROLE_TONES: Record<Role, string> = {
  ADMIN_DAPUR: "bg-brand-50 text-brand-700 ring-brand-100",
  STAFF_SEKOLAH: "bg-emerald-50 text-emerald-700 ring-emerald-100",
  SISWA: "bg-sky-50 text-sky-700 ring-sky-100",
};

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
  const [email, setEmail] = useState(session?.user.email ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!session) return null;
  const { user } = session;

  async function patchEmail(next: string | null) {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const { user: updated } = await apiFetch<{ user: User }>("/auth/me", {
        method: "PATCH",
        body: { email: next },
      });
      updateUser(updated);
      setEmail(updated.email ?? "");
      setNotice(next ? "Email berhasil disimpan." : "Email berhasil dihapus.");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError("Email sudah dipakai akun lain.");
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setSaving(false);
      setConfirmRemove(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Masukkan email, atau gunakan tombol Hapus email.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("Format email tidak valid.");
      return;
    }
    void patchEmail(trimmed);
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="page-title">Profil</h1>
        <p className="page-subtitle">Kelola email dan lihat detail akun Anda.</p>
      </header>

      <section className="card p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand-500 text-lg font-bold text-white shadow-float">
            {initials(user.name)}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-ink">{user.name}</h2>
            <p className="truncate text-sm text-muted">@{user.username}</p>
          </div>
          <span className={`ml-auto shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${ROLE_TONES[user.role]}`}>
            {ROLE_LABEL[user.role]}
          </span>
        </div>

        {user.class ? (
          <dl className="mt-5 border-t border-line pt-4">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">Kelas</dt>
              <dd className="mt-0.5 text-sm font-medium text-ink">{user.class.name}</dd>
            </div>
          </dl>
        ) : null}

        <p className={`${user.class ? "mt-4" : "mt-5"} border-t border-line pt-3 text-xs leading-relaxed text-muted`}>
          Username dan nama dikelola oleh Staff Sekolah.
        </p>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="section-title">{user.email ? "Email" : "Tambah email"}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">Email opsional, bisa dipakai untuk login.</p>

        <form className="mt-4 space-y-3" onSubmit={handleSubmit} noValidate>
          {error ? <Alert>{error}</Alert> : null}
          {notice ? <Alert tone="success">{notice}</Alert> : null}

          <Field label="Alamat email" htmlFor="email">
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              className={inputClass}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@contoh.com"
              disabled={saving}
            />
          </Field>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saving}>
              {saving ? "Menyimpan…" : user.email ? "Simpan perubahan" : "Tambah email"}
            </Button>

            {user.email ? (
              confirmRemove ? (
                <>
                  <Button type="button" variant="danger" onClick={() => void patchEmail(null)} loading={saving}>
                    Ya, hapus
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setConfirmRemove(false)} disabled={saving}>
                    Batal
                  </Button>
                </>
              ) : (
                <Button type="button" variant="ghost" onClick={() => setConfirmRemove(true)} disabled={saving}>
                  Hapus email
                </Button>
              )
            ) : null}
          </div>

          {confirmRemove ? (
            <p className="text-xs leading-relaxed text-muted">Email akan dihapus dan tidak bisa dipakai untuk login sampai ditambahkan lagi.</p>
          ) : null}
        </form>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="section-title">Sesi</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Keluar akan mencabut token di perangkat ini dan semua token akun yang masih aktif.
        </p>
        <Button type="button" variant="danger" className="mt-4" onClick={() => void logout()}>
          Keluar
        </Button>
      </section>
    </div>
  );
}
