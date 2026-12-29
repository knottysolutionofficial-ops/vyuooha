import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ARTISTS_IN, EXECUTIVE_IN, OLD_EXECUTIVES, SPL_EXECUTIVE } from '../data/staff';
import { BRANCHES, type Branch, type BranchFilter } from '../types/lead';
import type { Role, User } from '../types/user';
import { seesBothBranches, takesLeads } from './access';

const STORAGE_KEY = 'vyuooha-crm-users-v4';
/** Saved before there was a second executive in Coimbatore. */
const V3_STORAGE_KEY = 'vyuooha-crm-users-v3';
/** Saved before the MD and manager had their own passwords. */
const V2_STORAGE_KEY = 'vyuooha-crm-users-v2';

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
  firstUser(3, EXECUTIVE_IN.Coimbatore, 'admin1', 'Lead Admin', 'Coimbatore'),
  firstUser(4, EXECUTIVE_IN.Ramanathapuram, 'admin2', 'Lead & Post Admin', 'Ramanathapuram'),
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
  // Last, because the user IDs before it are already saved in browsers
  firstUser(9, SPL_EXECUTIVE, 'admin3', 'Lead Admin', 'Coimbatore'),
];

interface UsersValue {
  users: readonly User[];
  /** Adds a user, or replaces the one with the same userId. */
  saveUser: (user: Omit<User, 'userId'> & { userId?: string | undefined }) => void;
}

const UsersContext = createContext<UsersValue | null>(null);

/** Gives the first two executives the names from the studio's sheet, unless the MD renamed them. */
function withSheetName(user: User): User {
  const first = FIRST_USERS.find((item) => item.userId === user.userId);
  return first && OLD_EXECUTIVES.includes(user.name) ? { ...user, name: first.name } : user;
}

/** Adds the second Coimbatore executive to users saved before, unless the MD already did. */
function withSplExecutive(users: readonly User[]): readonly User[] {
  if (users.some((user) => user.name === SPL_EXECUTIVE)) return users;
  const username = users.some((user) => user.username === 'admin3') ? 'cbe.spl' : 'admin3';
  return [...users, firstUser(users.length + 1, SPL_EXECUTIVE, username, 'Lead Admin', 'Coimbatore')];
}

/** Earlier the first two executives saw both branches. Now each has their own. */
function withOwnBranch(user: User): User {
  const first = FIRST_USERS.find(
    (item) => item.userId === user.userId && item.username === user.username,
  );
  return first && user.branch === 'All' && !seesBothBranches(user.role)
    ? { ...user, branch: first.branch }
    : user;
}

const readUsers = () => savedUsers().map(withOwnBranch);

function savedUsers(): readonly User[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved) as User[];
  const v3 = localStorage.getItem(V3_STORAGE_KEY);
  if (v3) return withSplExecutive((JSON.parse(v3) as User[]).map(withSheetName));
  const old = localStorage.getItem(V2_STORAGE_KEY);
  if (!old) return FIRST_USERS;
  // Keeps the users added before, and gives the MD and manager their new logins
  const users = (JSON.parse(old) as User[]).map(withSheetName).map((user) => {
    const first = FIRST_USERS.find((item) => item.userId === user.userId);
    return first?.password
      ? { ...user, username: first.username, password: first.password, active: true }
      : user;
  });
  return withSplExecutive(users);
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
    .filter((user) => user.branch === branch)
    .map((user) => user.name);
}

/** The artists of a branch. */
export const artistsIn = (users: readonly User[], branch: Branch) =>
  users
    .filter((user) => user.active && user.role === 'Artist' && user.branch === branch)
    .map(({ name }) => name);

/** Who can be given a customer. An older choice stays in the list after that artist is switched off. */
export function artistChoices(users: readonly User[], branch: Branch, chosen: string): string[] {
  const names = artistsIn(users, branch);
  return chosen && !names.includes(chosen) ? [...names, chosen] : names;
}
