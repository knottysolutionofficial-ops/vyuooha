import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { usePopover } from '../components/usePopover';
import type { BranchFilter } from '../types/lead';
import { useLeads } from '../leads/LeadsContext';
import { artistOf } from '../leads/workflow';
import { askPermission, permission } from '../notifications/device';
import { remember } from '../notifications/remembered';
import { useDeviceNotices } from '../notifications/useDeviceNotices';
import { useNotices } from '../notifications/useNotices';
import { useReminders } from './useReminders';

const TITLE = 'Vyuooha Tattoo Studio CRM';

/** On every page: what was missed, what is due today and news about leave and payslips. The same number is in the
    browser tab's title and on the icon of the installed app. */
export function ReminderBell({ branch }: { branch: BranchFilter }) {
  const me = useSignedInUser();
  const { leads } = useLeads();
  const reminders = useReminders(branch);
  const { today } = reminders;
  const notices = useNotices();
  const [allowed, setAllowed] = useState(permission);
  // Artists do not manage the calls and bookings, only their own customers of today
  const works = can(me, 'work');
  const groups = works ? reminders.groups : [];
  const mine = works
    ? 0
    : leads.filter(
        (lead) =>
          lead.bookingStatus === 'Advance Received' && lead.appointmentDate === today && artistOf(lead) === me.name,
      ).length;
  const missed = works ? reminders.missed : 0;
  const dueToday = works ? reminders.dueToday : mine;
  const { open, setOpen, container, trigger } = usePopover();
  const work = missed + dueToday;
  const count = work + notices.length;
  useDeviceNotices({
    notices,
    count,
    allowed: allowed === 'granted',
    work:
      work > 0
        ? {
            key: `work-${today}`,
            title: works ? `Work waiting: ${missed} missed, ${dueToday} for today` : `Your appointments today: ${mine}`,
            to: '/dashboard',
            news: false,
          }
        : null,
  });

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
        aria-label={`Reminders: ${missed} missed, ${dueToday} today${notices.length ? `, ${notices.length} about leave and salary` : ''}`}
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
          {notices.length > 0 && (
            <ul>
              {notices.map(({ key, title, to, news }) => (
                <li key={key}>
                  <Link
                    to={to}
                    className="reminder-link level-today"
                    onClick={() => {
                      if (news) remember('read', me.userId, [key]);
                      setOpen(false);
                    }}
                  >
                    <span>{title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {mine > 0 && (
            <Link to="/my-bookings" className="reminder-link level-today" onClick={() => setOpen(false)}>
              <span>Your appointments today</span>
              <strong>{mine}</strong>
            </Link>
          )}
          {groups.length === 0 && notices.length + mine > 0 ? null : groups.length === 0 ? (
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
          {allowed === 'default' && (
            <Button
              className="button-secondary button-small card-button"
              onClick={async () => setAllowed(await askPermission())}
            >
              Turn on notifications
            </Button>
          )}
          {(allowed === 'denied' || allowed === 'missing') && (
            <p className="muted bell-note">
              {allowed === 'denied'
                ? 'Notifications are blocked. Allow them for this site in the browser settings.'
                : 'For notifications on an iPhone, add the CRM to the home screen and open it there.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
