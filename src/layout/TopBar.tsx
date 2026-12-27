import type { Ref } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import type { BranchFilter } from '../types/lead';
import { ReminderBell } from '../reminders/ReminderBell';
import { UserMenu } from './UserMenu';

interface TopBarProps {
  branch: BranchFilter;
  canChangeBranch: boolean;
  /** Artists have no follow-ups or bookings to manage. */
  showReminders: boolean;
  menuOpen: boolean;
  onMenuOpen: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}

export function TopBar({
  branch,
  canChangeBranch,
  showReminders,
  menuOpen,
  onMenuOpen,
  menuButtonRef,
}: TopBarProps) {
  return (
    <header className="topbar">
      <button
        ref={menuButtonRef}
        type="button"
        className="icon-button mobile-only"
        aria-label="Open menu"
        aria-controls="sidebar"
        aria-expanded={menuOpen}
        onClick={onMenuOpen}
      >
        <Icon name="menu" />
      </button>
      <p className="branch-filter">
        <span className="branch-label">Branch</span> <strong>{branch === 'All' ? 'Both' : branch}</strong>
        {canChangeBranch && (
          <Link to="/choose-branch" aria-label="Change branch">
            Change
          </Link>
        )}
      </p>
      {showReminders && <ReminderBell branch={branch} />}
      <UserMenu />
    </header>
  );
}
