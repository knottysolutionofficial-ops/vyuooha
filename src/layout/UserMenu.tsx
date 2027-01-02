import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { usePopover } from '../components/usePopover';
import { useTheme } from '../theme/theme';
import type { BranchFilter } from '../types/lead';

/** Who is signed in and for which branch, at the bottom of the menu. It opens dark mode and the logout. */
export function UserMenu({ branch }: { branch: BranchFilter }) {
  const { user, logout } = useAuth();
  const { open, setOpen, container, trigger } = usePopover();
  const { theme, toggle } = useTheme();

  if (!user) return null;

  return (
    <div className="user-menu" ref={container}>
      {open && (
        <div className="user-panel">
          <button type="button" onClick={toggle}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          <button type="button" onClick={logout}>
            <Icon name="logout" size={18} />
            Log out
          </button>
        </div>
      )}
      <button
        ref={trigger}
        type="button"
        className="user-trigger"
        aria-label={`Account menu for ${user.name}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="avatar" aria-hidden="true">
          {user.name.charAt(0).toUpperCase()}
        </span>
        <span className="user-text">
          {user.name}
          {user.name !== user.role && <span>{user.role}</span>}
          <span>{branch === 'All' ? 'All branches' : `${branch} branch`}</span>
        </span>
        <Icon name="chevron" size={16} />
      </button>
    </div>
  );
}
