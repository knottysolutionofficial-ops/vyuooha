import type { Ref } from 'react';
import { Icon } from '../components/Icon';
import { BRANCHES, type BranchFilter } from '../types/lead';
import { ReminderBell } from '../reminders/ReminderBell';
import { UserMenu } from './UserMenu';

const CHOICES: readonly BranchFilter[] = ['All', ...BRANCHES];

interface TopBarProps {
  branch: BranchFilter;
  /** Only for the MD and managers. Everyone else sees the name of their branch. */
  onBranchChange?: ((branch: BranchFilter) => void) | undefined;
  /** Artists have no follow-ups or bookings to manage. */
  showReminders: boolean;
  menuOpen: boolean;
  onMenuOpen: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}

export function TopBar({
  branch,
  onBranchChange,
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
      {onBranchChange ? (
        <div className="segments branch-switch" role="group" aria-label="Show branch">
          {CHOICES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === branch}
              onClick={() => onBranchChange(item)}
            >
              {item === 'All' ? 'Both branches' : item}
            </button>
          ))}
        </div>
      ) : (
        <p className="topbar-branch">
          <Icon name="place" size={16} />
          {branch === 'All' ? 'All branches' : `${branch} branch`}
        </p>
      )}
      {showReminders && <ReminderBell branch={branch} />}
      <UserMenu />
    </header>
  );
}
