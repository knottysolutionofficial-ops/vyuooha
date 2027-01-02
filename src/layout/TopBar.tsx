import type { Ref } from 'react';
import { Link } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import type { BranchFilter } from '../types/lead';
import { ReminderBell } from '../reminders/ReminderBell';
import { TopSearch } from './TopSearch';

interface TopBarProps {
  branch: BranchFilter;
  menuOpen: boolean;
  onMenuOpen: () => void;
  menuButtonRef: Ref<HTMLButtonElement>;
}

export function TopBar({
  branch,
  menuOpen,
  onMenuOpen,
  menuButtonRef,
}: TopBarProps) {
  const works = can(useSignedInUser(), 'work');
  return (
    <header className={works ? 'topbar topbar-wide' : 'topbar'}>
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
      {works && <TopSearch />}
      <p className="topbar-message">Welcome to Vyuooha Tattoo Studio</p>
      <ReminderBell branch={branch} />
      {works && (
        <Link to="/leads/new" className="button new-booking">
          + New Booking
        </Link>
      )}
    </header>
  );
}
