import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ADMINS, ARTISTS_IN } from '../data/staff';
import { BRANCHES, type Branch, type BranchFilter } from '../types/lead';
import type { Role, User } from '../types/user';
import { takesLeads } from './access';

const STORAGE_KEY = 'vyuooha-crm-users-v3';
/** Saved before the MD and manager had their own passwords. */
const OLD_STORAGE_KEY = 'vyuooha-crm-users-v2';

const firstUser = (
  number: number,
  name: string,
  username: string,
  role: Role,
  branch: BranchFilter = 'All',
  password: User['password'] = null,
): User => ({ userId: `U-${number}`, name, username, role, branch, active: true, password });

export const FIRST_USERS: readonly User[] = [
  firstUser(1, 'MD', 'vyuooha.ceo', 'MD', 'All', {
    salt: 'c6fd2c518144761f1e9aad2b4c7dc343',
    hash: '7539c8f3050bcde9e742905afff4e8d3170ef609026f6df4fde6b3e6182c4631',
  }),
  firstUser(2, 'Manager', 'vyuooha.manager', 'Manager', 'All', {
    salt: '01d9efc966ca6dc3778c4b8a95e735de',
    hash: 'ca2b5cfdea88b28985fc6fa8f6396e6291438ba74f7cf03ec236ec1fbfd5c9a4',
  }),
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

function readUsers(): readonly User[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved) as User[];
  const old = localStorage.getItem(OLD_STORAGE_KEY);
  if (!old) return FIRST_USERS;
  // Keeps the users added before, and gives the MD and manager their new logins
  return (JSON.parse(old) as User[]).map((user) => {
    const first = FIRST_USERS.find((item) => item.userId === user.userId);
    return first?.password
      ? { ...user, username: first.username, password: first.password, active: true }
      : user;
  });
}

/** Stands in for the user table. Passwords are kept only as hashes, and only in this browser.
    Every tab shares the users, so someone added in one tab can log in from another. */
export function UsersProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState(readUsers);

  // Fires only for changes made in other tabs. The key is null when all storage is cleared
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === STORAGE_KEY || key === null) setUsers(readUsers());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const value = useMemo<UsersValue>(
    () => ({
      users,
      saveUser: ({ userId, ...rest }) => {
        // Read again, so a change just made in another tab is not lost
        const current = readUsers();
        const next = userId
          ? current.map((user) => (user.userId === userId ? { userId, ...rest } : user))
          : [...current, { userId: `U-${current.length + 1}`, ...rest }];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setUsers(next);
      },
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
