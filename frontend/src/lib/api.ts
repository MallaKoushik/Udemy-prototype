import axios from "axios";

function normalizeApiBase(raw?: string): string {
  const val = (raw || "").trim().replace(/\/+$/, "");
  if (!val) return "/api";
  if (val.startsWith("/")) return val;
  const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
  return withProto.endsWith("/api") ? withProto : `${withProto}/api`;
}

const RAW_API_BASE = normalizeApiBase(import.meta.env.VITE_API_BASE_URL);
export const API_BASE_URL = RAW_API_BASE;

// Origin used to resolve backend-served /media/* and /api/* URLs when frontend and backend are on separate hosts (e.g., Render Static Site + Web Service)
function deriveBackendOrigin(): string {
  const explicitMediaBase = (import.meta.env.VITE_MEDIA_BASE_URL || "").trim().replace(/\/+$/, "");
  if (explicitMediaBase) return explicitMediaBase;
  if (/^https?:\/\//i.test(RAW_API_BASE)) {
    try {
      return new URL(RAW_API_BASE).origin;
    } catch {
      return "";
    }
  }
  return "";
}

export const BACKEND_ORIGIN = deriveBackendOrigin();

export function resolveApiUrl(path: string): string {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (clean.startsWith("/api/") && API_BASE_URL.endsWith("/api")) {
    return `${API_BASE_URL}${clean.slice(4)}`;
  }
  return BACKEND_ORIGIN ? `${BACKEND_ORIGIN}${clean}` : clean;
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return "";
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const clean = url.startsWith("/") ? url : `/${url}`;
  return BACKEND_ORIGIN ? `${BACKEND_ORIGIN}${clean}` : clean;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("lms_access_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const hasToken = !!localStorage.getItem("lms_access_token");
      if (hasToken && !error.config?.url?.includes("/auth/login")) {
        localStorage.removeItem("lms_access_token");
        localStorage.removeItem("lms_refresh_token");
      }
    }
    return Promise.reject(error);
  }
);

export function getErrorMessage(err: unknown, fallback = "Something went wrong."): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data;
    if (typeof data?.detail === "string") return data.detail;
    if (typeof data === "object" && data !== null) {
      const firstVal = Object.values(data)[0];
      if (Array.isArray(firstVal) && firstVal[0]) return String(firstVal[0]);
      if (typeof firstVal === "string") return firstVal;
    }
  }
  return fallback;
}
