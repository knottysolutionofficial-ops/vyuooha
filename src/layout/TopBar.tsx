import type { Ref } from 'react';
import { Icon } from '../components/Icon';
import type { BranchFilter } from '../types/lead';
import { ReminderBell } from '../reminders/ReminderBell';
import { UserMenu } from './UserMenu';

interface TopBarProps {
  branch: BranchFilter;
  /** Artists have no follow-ups or bookings to manage. */
  showReminders: boolean;
  menuOpen: boolean;
  onMenuOpen: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}

export function TopBar({
  branch,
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
      <p className="topbar-message">Welcome to Vyuooha Tattoo Studio</p>
      <p className="topbar-branch">
        <Icon name="place" size={16} />
        {branch === 'All' ? 'All branches' : `${branch} branch`}
      </p>
      {showReminders && <ReminderBell branch={branch} />}
      <UserMenu />
    </header>
  );
}
