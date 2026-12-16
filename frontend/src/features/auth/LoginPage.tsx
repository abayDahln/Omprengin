import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthLayout } from "../../components/AuthLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, errorMessage } from "../../lib/http";
import { useAuth } from "./auth-context";
import { roleHome } from "./role-home";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
      const session = await login(identifier.trim(), password);
      const from = (location.state as { from?: unknown } | null)?.from;
      const target = typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
        ? from
        : roleHome(session.user.role);
      navigate(target, { replace: true });
    } catch (caught) {
      toast.error(caught instanceof ApiError && caught.status === 401
        ? "Username/email atau password salah."
        : errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Selamat Datang di Omprengin"
      description="Masuk ke akunmu untuk lanjut."
      footer={<>Belum punya akun? <Link to="/register" className="font-medium text-primary underline underline-offset-4">Daftar sebagai siswa</Link></>}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="space-y-2">
          <Label htmlFor="identifier">Username atau email</Label>
          <Input
            id="identifier"
            name="identifier"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="Masukkan username atau email"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Masukkan password"
          />
        </div>

        <Button type="submit" className="w-full" loading={submitting}>
          {submitting ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>
    </AuthLayout>
  );
}
