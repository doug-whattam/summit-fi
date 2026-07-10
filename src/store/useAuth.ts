import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AuthState {
  isLoggedIn: boolean;
  user: { name: string; email: string } | null;
  login: (name: string, email: string) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      isLoggedIn: false,
      user: null,
      login: (name, email) => set({ isLoggedIn: true, user: { name, email } }),
      logout: () => set({ isLoggedIn: false, user: null }),
    }),
    { name: 'summit-fi-auth' }
  )
);
