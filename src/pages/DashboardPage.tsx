import { MySalaryCard } from '../attendance/MySalaryCard';
import { PunchCard } from '../attendance/PunchCard';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { BackupNotice } from '../backup/BackupNotice';
import { AdminDashboard } from '../dashboard/AdminDashboard';
import { ArtistDashboard } from '../dashboard/ArtistDashboard';
import { OwnerDashboard } from '../dashboard/OwnerDashboard';
import { useLayout } from '../layout/AppLayout';
import { formatDate } from '../utils/dates';
import { useToday } from '../utils/useToday';

function greeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  return hour < 17 ? 'Good afternoon' : 'Good evening';
}

/** The first page after login. Each role sees what matters for its own work. */
export function DashboardPage() {
  const { place } = useLayout();
  const me = useSignedInUser();
  const today = useToday();

  return (
    <>
      <p className="page-label">{formatDate(today)}</p>
      <div className="page-title">
        <h1>
          {greeting(new Date().getHours())}, <em>Vyuooha</em>
        </h1>
        <p>
          {me.name}, {place}
        </p>
      </div>
      {can(me, 'attend') && <PunchCard />}
      {can(me, 'attend') && <MySalaryCard />}
      {can(me, 'work') && <BackupNotice />}
      {can(me, 'manage') ? (
        <OwnerDashboard />
      ) : can(me, 'artist') ? (
        <ArtistDashboard />
      ) : (
        <AdminDashboard />
      )}
    </>
  );
}
