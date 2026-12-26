import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { usePopover } from '../components/usePopover';
import type { BranchFilter } from '../types/lead';
import { useReminders } from './useReminders';

const TITLE = 'Vyuooha Tattoo Studio CRM';

/** On every page: what was missed and what is due today, also in the browser tab's title. */
export function ReminderBell({ branch }: { branch: BranchFilter }) {
  const { groups, missed, dueToday } = useReminders(branch);
  const { open, setOpen, container, trigger } = usePopover();
  const count = missed + dueToday;

  useEffect(() => {
    document.title = count > 0 ? `(${count}) ${TITLE}` : TITLE;
    return () => {
      document.title = TITLE;
    };
  }, [count]);

  return (
    <div className="bell" ref={container}>
      <button
        ref={trigger}
        type="button"
        className="icon-button bell-button"
        aria-label={`Reminders: ${missed} missed, ${dueToday} today`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="bell" />
        {count > 0 && (
          <span className={missed > 0 ? 'bell-count bell-missed' : 'bell-count'}>
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <div className="bell-panel">
          <h2>Reminders</h2>
          {groups.length === 0 ? (
            <p className="muted">Nothing is waiting.</p>
          ) : (
            <ul>
              {groups.map(({ kind, title, level, to, leads }) => (
                <li key={kind}>
                  <Link to={to} className={`reminder-link level-${level}`} onClick={() => setOpen(false)}>
                    <span>{title}</span>
                    <strong>{leads.length}</strong>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
