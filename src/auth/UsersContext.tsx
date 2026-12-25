import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ADMINS, ARTISTS_IN } from '../data/staff';
import { BRANCHES, type Branch, type BranchFilter } from '../types/lead';
import type { Role, User } from '../types/user';
import { takesLeads } from './access';

const STORAGE_KEY = 'vyuooha-crm-users-v2';

const firstUser = (
  number: number,
  name: string,
  username: string,
  role: Role,
  branch: BranchFilter = 'All',
): User => ({ userId: `U-${number}`, name, username, role, branch, active: true, password: null });

const FIRST_USERS: readonly User[] = [
  firstUser(1, 'MD', 'md', 'MD'),
  firstUser(2, 'Manager', 'manager', 'Manager'),
  firstUser(3, ADMINS[0], 'admin1', 'Lead Admin'),
  firstUser(4, ADMINS[1], 'admin2', 'Lead & Post Admin'),
  ...BRANCHES.flatMap((branch) => ARTISTS_IN[branch].map((name) => ({ name, branch }))).map(
    ({ name, branch }, index) =>
      firstUser(
        5 + index,
        name,
        name.replace(/^Artist | Sir$/g, '').toLowerCase(),
        'Artist',
        branch,
      ),
  ),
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
export function adminsIn(users: readonly User[], branch: Branch): string[] {
  return users
    .filter((user) => user.active && takesLeads(user.role))
    .filter((user) => user.branch === 'All' || user.branch === branch)
    .map((user) => user.name);
}

/** Who can be given a customer. An older choice stays in the list after that artist is switched off. */
export function artistChoices(users: readonly User[], chosen: string): string[] {
  const names = users.filter((user) => user.active && user.role === 'Artist').map(({ name }) => name);
  return chosen && !names.includes(chosen) ? [...names, chosen] : names;
}
