import axios from 'axios';
import type { IAuthResponse } from 'shared';
import { useAuthStore } from '@/store/authStore';

export const baseURL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const api = axios.create({ baseURL, withCredentials: true, timeout: 95000 });
export function message(error: unknown) {
  if (axios.isAxiosError(error))
    return String(
      error.response?.data?.error ||
        'Cannot reach the server. It may be starting up. Please retry shortly.',
    );
  return error instanceof Error ? error.message : 'Please try again.';
}
let session: Promise<void> | undefined;
export function restore() {
  if (!session) {
    const refresh = async () => {
      const state = useAuthStore.getState();
      const { data } = await api.post<{ data: IAuthResponse | null }>('/auth/session');
      if (state.user && state.user._id !== data.data?.user._id) {
        state.logout();
        return;
      }
      if (data.data) state.setAuth(data.data.user, data.data.accessToken);
      else state.logout();
    };
    session = (
      navigator.locks ? navigator.locks.request('career-session', refresh) : refresh()
    ).finally(() => {
      session = undefined;
    });
  }
  return session;
}
api.interceptors.request.use((request) => {
  const token = useAuthStore.getState().accessToken;
  if (token) request.headers.Authorization = 'Bearer ' + token;
  return request;
});
api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const req = error.config;
    const before = useAuthStore.getState();
    if (
      error.response?.status === 401 &&
      req &&
      !req._retry &&
      before.user &&
      !/^\/auth\/(login|signup|session|refresh)/.test(req.url)
    ) {
      req._retry = true;
      if (req.headers.Authorization === 'Bearer ' + before.accessToken) await restore();
      if (useAuthStore.getState().user?._id === before.user._id) return api(req);
    }
    throw error;
  },
);
export default api;
