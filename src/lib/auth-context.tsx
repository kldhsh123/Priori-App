import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";
import { registerForPushNotifications } from "./push";
import {
  getAccessToken,
  getServerUrl,
  setAccessToken,
  setRegisteredDeviceId,
  setServerUrl,
  setSyncCursor,
} from "./storage";
import type { AuthResponse, User } from "./types";

export type SignInOutcome =
  | { requires2fa: false }
  | { requires2fa: true; mfaToken: string; serverUrl: string };

type AuthContextValue = {
  user: User | null;
  serverUrl: string;
  loading: boolean;
  signIn: (server: string, email: string, password: string) => Promise<SignInOutcome>;
  verify2fa: (server: string, mfaToken: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [serverUrl, setServerUrlState] = useState("http://localhost:3000");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void (async () => {
      try {
        const url = await getServerUrl();
        setServerUrlState(url);
        const token = await getAccessToken();
        if (token) {
          const me = await api<User>("/auth/me", {}, url);
          setUser(me);
        }
      } catch {
        await setAccessToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(
    async (server: string, email: string, password: string): Promise<SignInOutcome> => {
      const cleanUrl = server.trim().replace(/\/+$/, "");
      const res = await api<AuthResponse>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password }),
        },
        cleanUrl
      );
      if (res.requires_2fa && res.mfa_token) {
        return { requires2fa: true, mfaToken: res.mfa_token, serverUrl: cleanUrl };
      }
      if (!res.access_token || !res.user) {
        throw new Error("unknown");
      }
      await setServerUrl(cleanUrl);
      await setAccessToken(res.access_token);
      setServerUrlState(cleanUrl);
      setUser(res.user);
      void registerForPushNotifications().catch(() => {});
      return { requires2fa: false };
    },
    []
  );

  const verify2fa = useCallback(async (server: string, mfaToken: string, code: string) => {
    const cleanUrl = server.trim().replace(/\/+$/, "");
    const res = await api<AuthResponse>(
      "/auth/login/2fa",
      {
        method: "POST",
        body: JSON.stringify({ mfa_token: mfaToken, code: code.trim() }),
      },
      cleanUrl
    );
    if (!res.access_token || !res.user) {
      throw new Error("unknown");
    }
    await setServerUrl(cleanUrl);
    await setAccessToken(res.access_token);
    setServerUrlState(cleanUrl);
    setUser(res.user);
    void registerForPushNotifications().catch(() => {});
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // ignore network failure on sign out
    }
    await setAccessToken(null);
    await setSyncCursor(null);
    await setRegisteredDeviceId(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, serverUrl, loading, signIn, verify2fa, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider required");
  return ctx;
}
