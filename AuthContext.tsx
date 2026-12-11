import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import { loginEmail, normalizeUsername } from '../../lib/auth.js';
import { supabase } from '../lib/supabase';
import { AuthContext, AppUser } from './auth-context';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const profile = (await api.get('/api/auth-me')) as AppUser;
    setUser(profile);
    return profile;
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (error) throw error;
        if (data.session) {
          const profile = (await api.get('/api/auth-me')) as AppUser;
          if (active) setUser(profile);
        }
      })
      .catch(async () => {
        await supabase.auth.signOut();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (username: string, password: string) => {
    const cleanUsername = normalizeUsername(username);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail(cleanUsername),
      password,
    });
    if (error) throw new Error('Invalid username or password.');
    try {
      await refreshUser();
    } catch (error) {
      await supabase.auth.signOut();
      throw error;
    }
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
