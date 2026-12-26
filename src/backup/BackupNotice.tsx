import { Link } from 'react-router-dom';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { useNotify } from '../layout/NoticeContext';
import { useBackup } from './BackupContext';

/** On the dashboard, only when the daily backup needs someone. */
export function BackupNotice() {
  const me = useSignedInUser();
  const notify = useNotify();
  const { settings, problem, backUpNow } = useBackup();

  if (problem) {
    return (
      <div className="callout callout-action" role="alert">
        <p>
          {problem === 'blocked'
            ? 'The browser needs your permission to save today’s backup.'
            : 'Today’s backup could not be saved. Check that the backup folder still exists.'}
        </p>
        <Button
          className="button-secondary button-small"
          onClick={async () => {
            if (await backUpNow()) notify('Backup saved.');
          }}
        >
          Back up now
        </Button>
      </div>
    );
  }
  if (settings.mode || !can(me, 'manage')) return null;
  return (
    <p className="callout">
      The daily Excel backup is off on this computer. <Link to="/backup">Set it up</Link>
    </p>
  );
}
