import { useEffect, useState, type ReactNode } from "react";
import {
  getMe,
  getToken,
  login as apiLogin,
  setToken,
  signup as apiSignup,
  type User,
} from "./api";
import { AuthContext } from "./auth-context";

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(() => Boolean(getToken()));

  useEffect(() => {
    let cancelled = false;

    if (!getToken()) return;

    getMe()
      .then((response) => {
        if (!cancelled) setUser(response.user);
      })
      .catch(() => {
        if (!cancelled) {
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string): Promise<void> {
    const response = await apiLogin(email, password);
    setToken(response.token);
    setUser(response.user);
  }

  async function signup(email: string, password: string): Promise<void> {
    const response = await apiSignup(email, password);
    setToken(response.token);
    setUser(response.user);
  }

  function logout(): void {
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, checking, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
