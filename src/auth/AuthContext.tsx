import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { User } from '../types/user';
import { matchesPassword } from './password';
import { useUsers } from './UsersContext';

const STORAGE_KEY = 'vyuooha-crm-user-id';

export type LoginResult = 'ok' | 'unknown-user' | 'wrong-password';

interface AuthValue {
  user: User | null;
  login: (username: string, password: string) => Promise<LoginResult>;
  /** Skips the password, for the demo buttons in development. */
  loginAs: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Mock login, remembered for this browser tab. Real access control has to happen in the backend. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { users } = useUsers();
  const [userId, setUserId] = useState(() => sessionStorage.getItem(STORAGE_KEY));

  const value = useMemo<AuthValue>(() => {
    const loginAs = (user: User) => {
      sessionStorage.setItem(STORAGE_KEY, user.userId);
      setUserId(user.userId);
    };
    return {
      user: users.find((item) => item.userId === userId && item.active) ?? null,
      loginAs,
      login: async (username, password) => {
        const found = users.find((item) => item.username === username.toLowerCase() && item.active);
        if (!found) return 'unknown-user';
        if (found.password && !(await matchesPassword(password, found.password))) {
          return 'wrong-password';
        }
        loginAs(found);
        return 'ok';
      },
      logout: () => {
        sessionStorage.removeItem(STORAGE_KEY);
        setUserId(null);
      },
    };
  }, [users, userId]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

/** The signed-in user. Only for screens inside AppLayout, which sends everyone else to login. */
export function useSignedInUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useSignedInUser must be used inside AppLayout');
  return user;
}
