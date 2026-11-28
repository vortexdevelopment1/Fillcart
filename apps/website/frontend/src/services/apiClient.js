import axios from "axios";
import authClient, { getAccessToken, clearAccessToken } from "./authClient.js";

// Customer Website Backend API URL (default http://127.0.0.1:4100/api/v1)
const rawWebsiteApiUrl =
  import.meta.env.VITE_WEBSITE_API_URL ||
  (import.meta.env.PROD
    ? "https://fillcarts-backend.onrender.com/api/v1"
    : "http://127.0.0.1:4100/api/v1");

const API_BASE_URL = rawWebsiteApiUrl.trim().replace(/\/+$/, "");

const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach Authorization header using in-memory Central Auth access token
http.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: unwraps { success, data } -> data, extracts error { code, message }, and handles 401 retry
http.interceptors.response.use(
  (response) => {
    // If backend response matches { success: true, data: ... }, unwrap and return data
    if (response.data && typeof response.data === "object" && "success" in response.data) {
      if (response.data.success) {
        return response.data.data !== undefined ? response.data.data : response.data;
      }
    }
    return response.data;
  },
  async (error) => {
    const originalRequest = error.config;

    // 401 Unauthorized handling: try single rolling refresh, retry once, then redirect to login
    if (
      error.response &&
      error.response.status === 401 &&
      originalRequest &&
      !originalRequest._retry
    ) {
      originalRequest._retry = true;
      try {
        const refreshedToken = await authClient.refreshAccessToken();
        if (refreshedToken) {
          originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          return http(originalRequest);
        }
      } catch (refreshErr) {
        clearAccessToken();
        if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
          const returnTo = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `/login?redirect=${returnTo}&returnTo=${returnTo}`;
        }
        return Promise.reject(formatApiError(refreshErr));
      }
    }

    return Promise.reject(formatApiError(error));
  }
);

function formatApiError(err) {
  const backendError = err?.response?.data?.error;
  const message =
    backendError?.message ||
    err?.response?.data?.message ||
    (typeof err?.response?.data === "string" ? err.response.data : null) ||
    err?.message ||
    "An unexpected error occurred.";

  const code = backendError?.code || (err?.response ? `HTTP_${err.response.status}` : "NETWORK_ERROR");
  const status = err?.response?.status || 500;

  const errorObj = new Error(message);
  errorObj.code = code;
  errorObj.status = status;
  errorObj.raw = err?.response?.data;
  return errorObj;
}

export const apiClient = {
  get: (url, config) => http.get(url, config),
  post: (url, data, config) => http.post(url, data, config),
  patch: (url, data, config) => http.patch(url, data, config),
  put: (url, data, config) => http.put(url, data, config),
  delete: (url, config) => http.delete(url, config),
  raw: http,
};

export default apiClient;
