import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse, ProblemDetail } from '@/types/api';

const BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export const apiClient = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface InterceptorCallbacks {
  getAccessToken: () => string | null;
  onRefreshSuccess: (auth: AuthResponse) => void;
  onAuthFailure: () => void;
}

let callbacks: InterceptorCallbacks | null = null;

export function setupAxiosInterceptors(cbs: InterceptorCallbacks): void {
  callbacks = cbs;
}

// Single-flight refresh promise so concurrent 401s share one POST /auth/refresh call
let refreshPromise: Promise<string | null> | null = null;

async function performSingleFlightRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = axios
    .post<AuthResponse>(
      `${BASE_URL}/auth/refresh`,
      {},
      { withCredentials: true, timeout: 10000 },
    )
    .then((res) => {
      callbacks?.onRefreshSuccess(res.data);
      return res.data.accessToken;
    })
    .catch(() => {
      callbacks?.onAuthFailure();
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

function parseRetryAfter(headerValue: unknown): number | undefined {
  if (!headerValue) return undefined;
  const raw = String(headerValue).trim();
  const seconds = Number.parseInt(raw, 10);
  if (Number.isFinite(seconds) && seconds > 0) {
    return seconds;
  }
  const dateMs = Date.parse(raw);
  if (Number.isFinite(dateMs)) {
    const diff = Math.ceil((dateMs - Date.now()) / 1000);
    return diff > 0 ? diff : undefined;
  }
  return undefined;
}

function normalizeError(error: AxiosError<ProblemDetail>): ProblemDetail {
  const status = error.response?.status ?? 500;
  const data = error.response?.data;
  const retryAfterSeconds = parseRetryAfter(
    error.response?.headers?.['retry-after'],
  );

  if (data && typeof data === 'object' && 'detail' in data) {
    return {
      ...data,
      status: data.status ?? status,
      retryAfterSeconds,
    };
  }

  if (error.code === 'ECONNABORTED') {
    return {
      status: 408,
      title: 'Request Timeout',
      errorCode: 'REQUEST_TIMEOUT',
      detail: 'The server took too long to respond. Please try again.',
    };
  }

  if (status === 429) {
    return {
      status: 429,
      title: 'Too Many Requests',
      errorCode: 'RATE_LIMIT_EXCEEDED',
      detail: retryAfterSeconds
        ? `Rate limit exceeded. Please retry in ${retryAfterSeconds} seconds.`
        : 'Rate limit exceeded. Please try again shortly.',
      retryAfterSeconds,
    };
  }

  return {
    status,
    title: 'Request Failed',
    errorCode: 'NETWORK_ERROR',
    detail: error.message || 'Unable to reach Bazaarly servers.',
  };
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = callbacks?.getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ProblemDetail>) => {
    const originalRequest = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url ?? '';

    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      const newToken = await performSingleFlightRefresh();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
    }

    return Promise.reject(normalizeError(error));
  },
);
