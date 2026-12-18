import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { IUser } from 'shared';
import { queryClient } from '@/lib/queryClient';

interface AuthState {
  user: IUser | null;
  accessToken: string | null;
  isLoading: boolean;
  isDarkMode: boolean;
  isSidebarCollapsed: boolean;
  setAuth: (user: IUser, accessToken: string) => void;
  setUser: (user: IUser) => void;
  logout: () => void;
  toggleDarkMode: () => void;
  toggleSidebar: () => void;
}
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isLoading: true,
      isDarkMode: matchMedia('(prefers-color-scheme: dark)').matches,
      isSidebarCollapsed: false,
      setAuth: (user, accessToken) => set({ user, accessToken, isLoading: false }),
      setUser: (user) => set({ user }),
      logout: () => {
        queryClient.clear();
        set({ user: null, accessToken: null, isLoading: false });
      },
      toggleDarkMode: () => set((s) => ({ isDarkMode: !s.isDarkMode })),
      toggleSidebar: () => set((s) => ({ isSidebarCollapsed: !s.isSidebarCollapsed })),
    }),
    {
      name: 'career-preferences',
      partialize: (s) => ({ isDarkMode: s.isDarkMode, isSidebarCollapsed: s.isSidebarCollapsed }),
    },
  ),
);
