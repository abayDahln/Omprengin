import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearSession } from "../lib/auth-storage";
import { Button } from "@/components/ui/button";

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
      <main className="grid min-h-dvh place-items-center bg-background px-4">
        <div className="w-full max-w-md text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Terjadi kesalahan</h1>
          <p className="mt-2 text-sm text-muted-foreground">Halaman gagal dimuat.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button type="button" onClick={this.reload}>Muat ulang</Button>
            <Button type="button" variant="outline" onClick={this.logout}>Keluar</Button>
          </div>
        </div>
      </main>
    );
  }
}
