"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { DemoAccount } from "./roles";

type AuthValue = {
  user: DemoAccount | null;
  ready: boolean;
  login: (account: DemoAccount) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthValue | null>(null);

const STORAGE_KEY = "medflow.demo-user";

// Lightweight in-app demo auth. Persists the chosen demo account to
// localStorage so role-based dashboards work WITHOUT any Supabase setup.
// (Swap for Supabase Auth in production — the role drives the same UI.)
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<DemoAccount | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setUser(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);

  const login = (account: DemoAccount) => {
    setUser(account);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(account));
    } catch {}

    // Send a one-time welcome email on first registration/login for this
    // account. Best-effort: only delivers if Brevo SMTP env is configured;
    // failures are ignored and never block sign-in.
    try {
      const welcomedKey = `navassist.welcomed.${account.id}`;
      if (account.email && !localStorage.getItem(welcomedKey)) {
        localStorage.setItem(welcomedKey, "1");
        fetch("/api/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: account.email,
            template: "welcome",
            data: { patientName: account.name },
          }),
        }).catch(() => {});
      }
    } catch {}
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
  };

  return (
    <AuthContext.Provider value={{ user, ready, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
