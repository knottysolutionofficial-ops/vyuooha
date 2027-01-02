import type { Ref } from 'react';
import { Icon } from '../components/Icon';
import type { BranchFilter } from '../types/lead';
import { ReminderBell } from '../reminders/ReminderBell';
import { useTheme } from '../theme/theme';
import { UserMenu } from './UserMenu';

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
  const { theme, toggle } = useTheme();
  const other = theme === 'dark' ? 'Light mode' : 'Dark mode';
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
      <button
        type="button"
        className="icon-button theme-button"
        aria-label={other}
        title={other}
        onClick={toggle}
      >
        <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
      </button>
      <ReminderBell branch={branch} />
      <UserMenu />
    </header>
  );
}
