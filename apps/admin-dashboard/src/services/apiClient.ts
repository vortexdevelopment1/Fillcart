import axios, { AxiosInstance, AxiosResponse } from 'axios';

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  code?: string;
  message?: string;
}

export interface ApiError {
  success: false;
  code: string;
  message: string;
}

const isMockMode = (): boolean => {
  return import.meta.env.VITE_USE_MOCK_API === 'true' || import.meta.env.VITE_USE_MOCK_API === true;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

// Single Axios Instance with baseURL /api/v1/admin, JWT Auth Header & 401 Interceptor
export const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_BASE_URL}/admin`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Request Interceptor: Attach JWT Token
apiClient.interceptors.request.use(
  (config) => {
    const token =
      sessionStorage.getItem('fillkart_admin_token') ||
      localStorage.getItem('fillkart_admin_token') ||
      (isMockMode() ? 'mock_jwt_token_admin_sarah' : null);

    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: 401 Refresh Token Handler
apiClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        if (isMockMode()) {
          const refreshedToken = 'refreshed_mock_jwt_token_' + Date.now();
          sessionStorage.setItem('fillkart_admin_token', refreshedToken);
          localStorage.setItem('fillkart_admin_token', refreshedToken);
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${refreshedToken}`;
          }
          return apiClient(originalRequest);
        }

        const refreshToken =
          sessionStorage.getItem('fillkart_admin_refresh_token') ||
          localStorage.getItem('fillkart_admin_refresh_token');

        if (refreshToken) {
          const refreshRes = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refreshToken,
          });
          const newAccessToken = refreshRes.data?.accessToken;
          if (newAccessToken) {
            sessionStorage.setItem('fillkart_admin_token', newAccessToken);
            localStorage.setItem('fillkart_admin_token', newAccessToken);
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
            }
            return apiClient(originalRequest);
          }
        }
      } catch {
        sessionStorage.removeItem('fillkart_admin_token');
        sessionStorage.removeItem('fillkart_admin_refresh_token');
        localStorage.removeItem('fillkart_admin_token');
        localStorage.removeItem('fillkart_admin_refresh_token');
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

// Mock latency helper (300ms)
export const mockDelay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
