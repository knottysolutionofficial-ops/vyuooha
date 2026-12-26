import type { Ref } from 'react';
import { Icon } from '../components/Icon';
import { BRANCHES, type BranchFilter } from '../types/lead';
import { ReminderBell } from '../reminders/ReminderBell';
import { UserMenu } from './UserMenu';

const BRANCH_OPTIONS: readonly BranchFilter[] = ['All', ...BRANCHES];

interface TopBarProps {
  branch: BranchFilter;
  canChangeBranch: boolean;
  /** Artists have no follow-ups or bookings to manage. */
  showReminders: boolean;
  onBranchChange: (branch: BranchFilter) => void;
  menuOpen: boolean;
  onMenuOpen: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}

export function TopBar({
  branch,
  canChangeBranch,
  showReminders,
  onBranchChange,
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
      {canChangeBranch ? (
        <label className="branch-filter">
          <span className="branch-label">Branch</span>
          <span className="select">
            <select
              value={branch}
              onChange={(event) => {
                const next = BRANCH_OPTIONS.find((option) => option === event.target.value);
                if (next) onBranchChange(next);
              }}
            >
              {BRANCH_OPTIONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <Icon name="chevron" size={16} />
          </span>
        </label>
      ) : (
        <p className="branch-filter">
          <span className="branch-label">Branch</span> <strong>{branch === 'All' ? 'Both' : branch}</strong>
        </p>
      )}
      {showReminders && <ReminderBell branch={branch} />}
      <UserMenu />
    </header>
  );
}
