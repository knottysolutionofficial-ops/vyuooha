import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Branch } from '../types/lead';
import type { User } from '../types/user';

const STORAGE_KEY = 'vyuooha-crm-users-v1';

const FIRST_USERS: readonly User[] = [
  {
    userId: 'U-1',
    name: 'Admin',
    username: 'admin',
    role: 'Admin',
    branch: 'All',
    active: true,
    password: null,
  },
  {
    userId: 'U-2',
    name: 'Executive Coimbatore',
    username: 'cbe',
    role: 'Executive',
    branch: 'Coimbatore',
    active: true,
    password: null,
  },
  {
    userId: 'U-3',
    name: 'Executive Coimbatore SPL',
    username: 'cbespl',
    role: 'Executive',
    branch: 'Coimbatore',
    active: true,
    password: null,
  },
  {
    userId: 'U-4',
    name: 'Executive Ramnad',
    username: 'ramnad',
    role: 'Executive',
    branch: 'Ramanathapuram',
    active: true,
    password: null,
  },
];

interface UsersValue {
  users: readonly User[];
  /** Adds a user, or replaces the one with the same userId. */
  saveUser: (user: Omit<User, 'userId'> & { userId?: string | undefined }) => void;
}

const UsersContext = createContext<UsersValue | null>(null);

/** Stands in for the user table. Passwords are kept only as hashes, and only in this browser tab. */
export function UsersProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<readonly User[]>(() => {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (!saved) return FIRST_USERS;
    // Users saved before passwords existed have none
    return (JSON.parse(saved) as User[]).map((user) => ({ ...user, password: user.password ?? null }));
  });

  useEffect(() => sessionStorage.setItem(STORAGE_KEY, JSON.stringify(users)), [users]);

  const value = useMemo<UsersValue>(
    () => ({
      users,
      saveUser: ({ userId, ...rest }) =>
        setUsers((current) =>
          userId
            ? current.map((user) => (user.userId === userId ? { userId, ...rest } : user))
            : [...current, { userId: `U-${current.length + 1}`, ...rest }],
        ),
    }),
    [users],
  );

  return <UsersContext.Provider value={value}>{children}</UsersContext.Provider>;
}

export function useUsers(): UsersValue {
  const value = useContext(UsersContext);
  if (!value) throw new Error('useUsers must be used inside UsersProvider');
  return value;
}

/** Who can be given a lead in this branch. */
export function executivesIn(users: readonly User[], branch: Branch): string[] {
  return users
    .filter((user) => user.active && user.role === 'Executive' && user.branch === branch)
    .map((user) => user.name);
}
