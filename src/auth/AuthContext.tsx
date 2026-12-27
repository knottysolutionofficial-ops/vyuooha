import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { BRANCHES, type Branch } from '../types/lead';
import type { User } from '../types/user';
import { matchesPassword } from './password';
import { useUsers } from './UsersContext';

const STORAGE_KEY = 'vyuooha-crm-user-id';
const BRANCH_KEY = 'vyuooha-crm-branch';

export type LoginResult = 'ok' | 'unknown-user' | 'wrong-password';

interface AuthValue {
  user: User | null;
  /** Picked after login by staff of both branches. Null until then. */
  chosenBranch: Branch | null;
  chooseBranch: (branch: Branch) => void;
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
  const [chosenBranch, setChosenBranch] = useState<Branch | null>(
    () => BRANCHES.find((item) => item === sessionStorage.getItem(BRANCH_KEY)) ?? null,
  );

  const value = useMemo<AuthValue>(() => {
    const forgetBranch = () => {
      sessionStorage.removeItem(BRANCH_KEY);
      setChosenBranch(null);
    };
    const loginAs = (user: User) => {
      forgetBranch(); // asked again at every login
      sessionStorage.setItem(STORAGE_KEY, user.userId);
      setUserId(user.userId);
    };
    return {
      user: users.find((item) => item.userId === userId && item.active) ?? null,
      chosenBranch,
      chooseBranch: (branch) => {
        sessionStorage.setItem(BRANCH_KEY, branch);
        setChosenBranch(branch);
      },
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
        forgetBranch();
      },
    };
  }, [users, userId, chosenBranch]);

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
