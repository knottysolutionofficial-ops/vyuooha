import { useAuth } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { usePopover } from '../components/usePopover';

export function UserMenu() {
  const { user, logout } = useAuth();
  const { open, setOpen, container, trigger } = usePopover();

  if (!user) return null;

  return (
    <div className="user-menu" ref={container}>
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
        <span className="user-name">{user.name}</span>
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="user-panel">
          <p>
            Signed in as <strong>{user.name}</strong>, {user.role}
          </p>
          <button type="button" onClick={logout}>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
