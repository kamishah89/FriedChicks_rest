import { createContext } from 'react';

export type AppUser = {
  user_id: string;
  username: string;
  role: 'admin' | 'user';
  must_change_password: boolean;
};

export type AuthContextValue = {
  user: AppUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<AppUser>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);
