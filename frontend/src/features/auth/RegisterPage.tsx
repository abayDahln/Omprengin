import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { Spinner } from "../../components/ui/Spinner";
import { ApiError, apiFetch, errorMessage } from "../../lib/http";
import type { ClassSummary } from "../../lib/types";
import { useAuth } from "./auth-context";
import { roleHome } from "./role-home";

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

interface ClassesState {
  status: "loading" | "ready" | "error";
  items: ClassSummary[];
  message?: string;
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [classes, setClasses] = useState<ClassesState>({ status: "loading", items: [] });
  const [reloadKey, setReloadKey] = useState(0);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [classId, setClassId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ classes: ClassSummary[] }>("/classes", { auth: false, signal: controller.signal })
      .then(({ classes: list }) => setClasses({ status: "ready", items: list }))
      .catch((caught) => {
        if (controller.signal.aborted) return;
        setClasses({ status: "error", items: [], message: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [reloadKey]);

  function retryClasses() {
    setClasses({ status: "loading", items: [] });
    setReloadKey((key) => key + 1);
  }

  function validate(): string | null {
    if (name.trim().length < 2) return "Nama minimal 2 karakter.";
    const handle = username.trim();
    if (handle.length < 3 || handle.length > 30 || !USERNAME_PATTERN.test(handle)) {
      return "Username 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung, diawali dan diakhiri huruf/angka.";
    }
    if (password.length < 8) return "Password minimal 8 karakter.";
    if (!classId) return "Pilih kelas terlebih dahulu.";
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const session = await register({
        name: name.trim(),
        username: username.trim(),
        password,
        class_id: Number(classId),
      });
      navigate(roleHome(session.user.role), { replace: true });
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setError("Username sudah dipakai. Coba username lain.");
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const loadingClasses = classes.status === "loading";
  const classesError = classes.status === "error" ? classes.message : null;

  return (
    <AuthLayout
      title="Daftar siswa"
      description="Buat akun dengan username dan kelas. Email tidak diminta saat registrasi."
      footer={<>Sudah punya akun? <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">Masuk</Link></>}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert>{error}</Alert> : null}
        {classesError ? (
          <Alert>
            <div className="space-y-2">
              <p>Daftar kelas gagal dimuat. {classesError}</p>
              <button type="button" className="font-semibold underline" onClick={retryClasses}>
                Coba lagi
              </button>
            </div>
          </Alert>
        ) : null}

        <Field label="Nama lengkap" htmlFor="name">
          <input
            id="name"
            name="name"
            type="text"
            required
            autoComplete="name"
            className={inputClass}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama sesuai daftar kelas"
          />
        </Field>

        <Field
          label="Username"
          htmlFor="username"
          hint="3–30 karakter, huruf kecil, angka, titik, garis bawah, atau tanda hubung."
        >
          <input
            id="username"
            name="username"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="mis. budi-santoso"
          />
        </Field>

        <Field label="Password" htmlFor="password" hint="Minimal 8 karakter.">
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            className={inputClass}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
          />
        </Field>

        <Field label="Kelas" htmlFor="class_id" hint={loadingClasses ? undefined : "Kelas menentukan kapasitas porsi harian."}>
          <div className="relative">
            <select
              id="class_id"
              name="class_id"
              required
              className={`${inputClass} appearance-none pr-9`}
              value={classId}
              onChange={(event) => setClassId(event.target.value)}
              disabled={loadingClasses || classes.items.length === 0}
            >
              <option value="">{loadingClasses ? "Memuat kelas…" : "Pilih kelas"}</option>
              {classes.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} (kapasitas {item.studentCapacity})
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-muted/70">
              {loadingClasses ? <Spinner /> : "▾"}
            </span>
          </div>
        </Field>

        {!loadingClasses && !classesError && classes.items.length === 0 ? (
          <Alert tone="info">Belum ada kelas yang bisa dipilih. Hubungi Staff Sekolah untuk membuat kelas.</Alert>
        ) : null}

        <Button type="submit" className="w-full" loading={submitting} disabled={loadingClasses || classes.items.length === 0}>
          {submitting ? "Membuat akun…" : "Daftar"}
        </Button>

        <p className="text-center text-xs text-muted">Email bisa ditambahkan nanti dari halaman Profil.</p>
      </form>
    </AuthLayout>
  );
}
