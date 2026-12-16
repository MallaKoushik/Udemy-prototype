import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { User, UserRole } from "@/types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginWithTokens: (access: string, refresh: string, user: User) => void;
  demoLogin: (role: UserRole) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem("lms_access_token");
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const res = await api.get("/auth/me/");
      setUser(res.data);
    } catch {
      localStorage.removeItem("lms_access_token");
      localStorage.removeItem("lms_refresh_token");
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const loginWithTokens = useCallback(
    (access: string, refresh: string, userData: User) => {
      localStorage.setItem("lms_access_token", access);
      localStorage.setItem("lms_refresh_token", refresh);
      setUser(userData);
      queryClient.invalidateQueries();
    },
    [queryClient]
  );

  const demoLogin = useCallback(
    async (role: UserRole) => {
      const res = await api.post("/auth/demo-login/", { role });
      loginWithTokens(res.data.access, res.data.refresh, res.data.user);
      return res.data.user as User;
    },
    [loginWithTokens]
  );

  const logout = useCallback(() => {
    localStorage.removeItem("lms_access_token");
    localStorage.removeItem("lms_refresh_token");
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: !!user,
        loginWithTokens,
        demoLogin,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
