import { apiClient } from '@/lib/axios';
import type { AuthResponse, AuthUserDto } from '@/types/api';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

// Derive backend origin for /oauth2/authorization/google (outside /api/v1)
export const BACKEND_ORIGIN = API_BASE.replace(/\/api\/v1\/?$/, '');
export const GOOGLE_OAUTH2_URL = `${BACKEND_ORIGIN}/oauth2/authorization/google`;

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },
  register: async (payload: RegisterPayload): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },
  refresh: async (): Promise<AuthResponse> => {
    const { data } = await apiClient.post<AuthResponse>('/auth/refresh', {});
    return data;
  },
  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout', {});
  },
  me: async (tokenOverride?: string): Promise<AuthUserDto> => {
    const { data } = await apiClient.get<AuthUserDto>(
      '/auth/me',
      tokenOverride
        ? { headers: { Authorization: `Bearer ${tokenOverride}` } }
        : undefined,
    );
    return data;
  },
};
