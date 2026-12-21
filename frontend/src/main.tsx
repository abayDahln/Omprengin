import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "@fontsource-variable/inter";
import "@fontsource-variable/newsreader/opsz.css";
import { AuthProvider } from "./features/auth/AuthProvider";
import { MenuDraftProvider } from "./features/menu/menu-draft";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Toaster } from "./components/ui/sonner";
import { AppRouter } from "./app/router";
import "./index.css";

// The service worker only exists in the production build; registering it in dev would
// request a file the dev server does not generate.
if (import.meta.env.PROD) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <MenuDraftProvider>
          <AppRouter />
          <Toaster position="top-center" richColors />
        </MenuDraftProvider>
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);
