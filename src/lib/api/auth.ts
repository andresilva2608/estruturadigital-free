import api from './client';

export interface LoginCredentials {
  email: string;
  password: string;
  role?: 'superadmin' | 'admin' | 'student';
}

export interface AuthResponse {
  token: string;
  redirect?: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
    companyId?: string;
    projectId?: string;
  };
}

export const authApi = {
  login: (data: LoginCredentials) => api.post<AuthResponse>('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  refresh: (token: string) => api.post<{ token: string }>('/auth/refresh', { token }),
  changePassword: (data: { currentPassword?: string; newPassword: string }) =>
    api.post<{ success: boolean; message: string }>('/auth/change-password', data),
  generateMagicLink: (data: { customerId: string; companyId: string; projectId: string; sendVia?: 'email' | 'whatsapp' }) =>
    api.post<{ magicLink: string; expiresIn: string }>('/auth/magic-link', data),
  verifyMagicLink: (token: string) => api.post<AuthResponse>('/auth/verify-magic-link', { token }),
};
