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

export async function refreshSignedMediaUrl(params: {
  lesson_id?: number;
  resource_id?: number;
  course_id?: number;
  url?: string;
}): Promise<string> {
  const res = await api.post("/media/refresh-url/", params);
  return res.data.url || "";
}

export async function uploadMediaAsset(
  file: File,
  options?: {
    fileType?: "video" | "image" | "pdf" | "document";
    folder?: string;
    onProgress?: (pct: number) => void;
  }
) {
  const mime = file.type || "";
  const inferredType =
    options?.fileType ||
    (mime.startsWith("video/")
      ? "video"
      : mime.startsWith("image/")
      ? "image"
      : mime === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
      ? "pdf"
      : "document");

  // Try signed direct upload first (used when STORAGE_PROVIDER=supabase so large videos bypass Django server)
  const initRes = await api.post("/admin/media/direct-upload-init/", {
    filename: file.name,
    file_type: inferredType,
    folder: options?.folder,
    content_type: mime,
    file_size: file.size,
  });

  if (initRes.data?.is_direct && initRes.data?.upload_url) {
    await axios.put(initRes.data.upload_url, file, {
      headers: {
        "Content-Type": initRes.data.content_type || mime || "application/octet-stream",
      },
      onUploadProgress: (ev) => {
        if (ev.total && options?.onProgress) {
          options.onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      },
    });
    const completeRes = await api.post("/admin/media/direct-upload-complete/", {
      title: file.name,
      file_url: initRes.data.file_url,
      file_type: inferredType,
      mime_type: initRes.data.content_type || mime,
      file_size: file.size,
    });
    return completeRes.data;
  }

  // Standard multipart upload through Django (local development fallback)
  const fd = new FormData();
  fd.append("file", file);
  fd.append("file_type", inferredType);
  fd.append("title", file.name);
  if (options?.folder) fd.append("folder", options.folder);
  const res = await api.post("/admin/media/", fd, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (ev) => {
      if (ev.total && options?.onProgress) {
        options.onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    },
  });
  return res.data;
}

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
