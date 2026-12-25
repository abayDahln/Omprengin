import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { hasSeenOnboarding } from "../../lib/onboarding";
import type { Role } from "../../lib/types";
import { useAuth } from "./auth-context";
import { roleHome } from "./role-home";

export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { session } = useAuth();
  const location = useLocation();

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(session.user.role)) {
    return <Navigate to={roleHome(session.user.role)} replace />;
  }
  return <>{children}</>;
}

export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  if (session) return <Navigate to={roleHome(session.user.role)} replace />;
  return <>{children}</>;
}

export function RootRedirect() {
  const { session } = useAuth();
  if (!hasSeenOnboarding()) return <Navigate to="/welcome" replace />;
  return <Navigate to={session ? roleHome(session.user.role) : "/login"} replace />;
}

// Show the intro ahead of login/register, including on a deep link.
export function RequireOnboarding({ children }: { children: ReactNode }) {
  if (!hasSeenOnboarding()) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}

// The intro is never shown twice to the same browser.
export function WelcomeRoute({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  if (hasSeenOnboarding()) {
    return <Navigate to={session ? roleHome(session.user.role) : "/login"} replace />;
  }
  return <>{children}</>;
}
