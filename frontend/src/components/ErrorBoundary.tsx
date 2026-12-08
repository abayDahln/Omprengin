import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearSession } from "../lib/auth-storage";
import { Button } from "./ui/Button";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Last-resort boundary for render errors and failed lazy chunks. The app has no
 * router access here, so recovery is a full reload (and a logout option in case
 * the stored session is what breaks rendering).
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Unhandled UI error", error, info.componentStack);
  }

  private reload = () => {
    window.location.reload();
  };

  private logout = () => {
    clearSession();
    window.location.assign("/login");
  };

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="grid min-h-dvh place-items-center bg-cream px-4">
        <div className="card w-full max-w-md p-6 text-center">
          <h1 className="text-2xl font-bold text-ink">Terjadi kesalahan</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Halaman gagal dimuat. Muat ulang aplikasi; jika masih gagal, keluar lalu masuk kembali.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-2xl bg-cream p-3 text-left text-xs text-muted">
            {this.state.error.message}
          </pre>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={this.reload}>Muat ulang</Button>
            <Button type="button" variant="secondary" onClick={this.logout}>Keluar</Button>
          </div>
        </div>
      </main>
    );
  }
}
