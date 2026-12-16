import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthLayout } from "../../components/AuthLayout";
import { AppAlert } from "../../components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError, apiFetch, errorMessage } from "../../lib/http";
import type { ClassSummary } from "../../lib/types";
import { useAuth } from "./auth-context";
import { roleHome } from "./role-home";

const USERNAME_PATTERN = /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/;

interface ClassesState {
  status: "loading" | "ready" | "error";
  items: ClassSummary[];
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
  const [submitting, setSubmitting] = useState(false);

  const retryClasses = useCallback(() => {
    setClasses({ status: "loading", items: [] });
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ classes: ClassSummary[] }>("/classes", { auth: false, signal: controller.signal })
      .then(({ classes: list }) => setClasses({ status: "ready", items: list }))
      .catch((caught) => {
        if (controller.signal.aborted) return;
        const message = errorMessage(caught);
        setClasses({ status: "error", items: [] });
        toast.error("Kelas gagal dimuat", {
          description: message,
          action: { label: "Coba lagi", onClick: retryClasses },
          duration: 10000,
        });
      });
    return () => controller.abort();
  }, [reloadKey, retryClasses]);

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
      toast.error(invalid);
      return;
    }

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
        toast.error("Username sudah dipakai. Coba username lain.");
      } else {
        toast.error(errorMessage(caught));
      }
    } finally {
      setSubmitting(false);
    }
  }

  const loadingClasses = classes.status === "loading";
  const noClasses = classes.status === "ready" && classes.items.length === 0;

  return (
    <AuthLayout
      title="Daftar"
      description="Isi data berikut untuk membuat akun siswa."
      footer={<>Sudah punya akun? <Link to="/login" className="font-medium text-primary underline underline-offset-4">Masuk</Link></>}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="space-y-2">
          <Label htmlFor="name">Nama lengkap</Label>
          <Input
            id="name"
            name="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Masukkan nama lengkap"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            name="username"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="Masukkan username"
          />
          <p className="text-xs text-muted-foreground">3–30 karakter.</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Masukkan password"
          />
          <p className="text-xs text-muted-foreground">Password minimal 8 karakter.</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="class_id">Kelas</Label>
          <Select value={classId} onValueChange={setClassId} disabled={loadingClasses || classes.items.length === 0}>
            <SelectTrigger id="class_id" className="w-full">
              <SelectValue placeholder={loadingClasses ? "Memuat kelas…" : "Pilih kelas"} />
            </SelectTrigger>
            <SelectContent>
              {classes.items.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {noClasses ? <AppAlert tone="info" className="rounded-xl">Belum ada kelas. Hubungi Staff Sekolah.</AppAlert> : null}
        </div>

        <Button type="submit" className="w-full" loading={submitting} disabled={loadingClasses || classes.status !== "ready" || classes.items.length === 0}>
          {submitting ? "Membuat akun…" : "Daftar"}
        </Button>
      </form>
    </AuthLayout>
  );
}
