import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLayout } from "../../components/AuthLayout";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Field, inputClass } from "../../components/ui/Field";
import { ApiError, errorMessage } from "../../lib/http";
import { useAuth } from "./auth-context";
import { roleHome } from "./role-home";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSubmitting(true);
    try {
      const session = await login(identifier.trim(), password);
      const from = (location.state as { from?: unknown } | null)?.from;
      const target = typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
        ? from
        : roleHome(session.user.role);
      navigate(target, { replace: true });
    } catch (caught) {
      setError(caught instanceof ApiError && caught.status === 401
        ? "Username/email atau password salah."
        : errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Masuk"
      description="Gunakan username atau email yang terdaftar."
      footer={<>Belum punya akun? <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700">Daftar sebagai siswa</Link></>}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert>{error}</Alert> : null}

        <Field label="Username atau email" htmlFor="identifier">
          <input
            id="identifier"
            name="identifier"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            className={inputClass}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            placeholder="mis. kelas-10-rpl"
          />
        </Field>

        <Field label="Password" htmlFor="password">
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={inputClass}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
          />
        </Field>

        <Button type="submit" className="w-full" loading={submitting}>
          {submitting ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>
    </AuthLayout>
  );
}
