import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearSession, readSession, saveSession, saveUser } from "../../lib/auth-storage";
import { UNAUTHORIZED_EVENT, apiFetch } from "../../lib/http";
import type { AuthResponse, Session, User } from "../../lib/types";
import { AuthContext, type AuthContextValue, type RegisterInput } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readSession());

  const accept = useCallback((next: AuthResponse) => {
    const value: Session = { token: next.token, user: next.user };
    saveSession(value);
    setSession(value);
    return value;
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const response = await apiFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: { identifier, password },
      auth: false,
    });
    return accept(response);
  }, [accept]);

  const register = useCallback(async (input: RegisterInput) => {
    const response = await apiFetch<AuthResponse>("/auth/register", {
      method: "POST",
      body: input,
      auth: false,
    });
    return accept(response);
  }, [accept]);

  const updateUser = useCallback((user: User) => {
    saveUser(user);
    setSession((current) => (current ? { ...current, user } : current));
  }, []);

  const logout = useCallback(async () => {
    // Clear the device immediately; a slow or offline revoke call must never leave the
    // user stuck on a shared device. The request still runs and revokes server-side.
    void apiFetch<void>("/auth/logout", { method: "POST" }).catch(() => {
      // The token may already be revoked; clearing locally is still correct.
    });
    clearSession();
    setSession(null);
  }, []);

  // Re-read the profile so a role or class change on the server takes effect.
  // A 401 here is already handled by apiFetch (clear + event).
  const userId = session?.user.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    apiFetch<{ user: User }>("/auth/me")
      .then(({ user }) => {
        if (!active) return;
        saveUser(user);
        setSession((current) => (current ? { ...current, user } : current));
      })
      .catch(() => {
        // Offline or transient errors keep the cached profile.
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    const onUnauthorized = () => setSession(null);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ session, login, register, logout, updateUser }),
    [session, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
