import { createContext, useContext } from "react";
import type { Session, User } from "../../lib/types";

export interface RegisterInput {
  name: string;
  username: string;
  password: string;
  class_id: number;
}

export interface AuthContextValue {
  session: Session | null;
  login: (identifier: string, password: string) => Promise<Session>;
  register: (input: RegisterInput) => Promise<Session>;
  logout: () => Promise<void>;
  updateUser: (user: User) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider.");
  return value;
}
