import { useSignedInUser } from '../auth/AuthContext';
import { useBackup } from '../backup/BackupContext';
import { canUseFolder } from '../backup/folder';
import { backupName } from '../backup/schedule';
import { StartFreshCard } from '../backup/StartFreshCard';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useNotify } from '../layout/NoticeContext';
import { useToday } from '../utils/useToday';

const SHEETS = [
  ['Summary', 'The day in numbers: enquiries, work done, money received, and what is waiting'],
  ['Changed today', 'Every lead added or changed that day'],
  ['Pending work', 'Missed calls, appointments, balances and posts, with phone numbers'],
  ['All leads', 'Every lead and client, with all details'],
  ['Bill items, Payments', 'Every line of every bill, and every payment'],
  ['Removal sets', 'Every finished removal sitting'],
  ['Stock, Stock history', 'What each branch has, and every change'],
  ['Purchases, Expenses', 'Everything the studio spent, without salaries'],
] as const;

const timeText = (time: number) =>
  new Date(time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function BackupPage() {
  const { settings, problem, chooseFolder, useDownloads, backUpNow, turnOff, downloadCopy } =
    useBackup();
  const me = useSignedInUser();
  const notify = useNotify();
  const today = useToday();
  const folders = canUseFolder();
  const { mode, folderName, lastAt, lastDay } = settings;

  const say = async (saving: Promise<boolean>) => {
    if (await saving) notify('Backup saved.');
  };

  const badge = !mode
    ? { text: 'Off', tone: 'bad' }
    : problem || lastDay !== today
      ? { text: 'Needs attention', tone: 'warm' }
      : { text: 'Up to date', tone: 'good' };

  return (
    <>
      <div className="page-title">
        <h1>Backup</h1>
        <p>An Excel file of the whole CRM, saved by itself every day.</p>
      </div>

      <Card title="Daily backup">
        <dl className="facts backup-facts">
          <div>
            <dt>Status</dt>
            <dd>
              <span className={`badge badge-${badge.tone}`}>{badge.text}</span>
            </dd>
          </div>
          <div>
            <dt>Saved in</dt>
            <dd>
              {mode === 'folder'
                ? `The folder “${folderName}” on this computer`
                : mode === 'download'
                  ? 'The Downloads folder of this device'
                  : 'Not chosen yet'}
            </dd>
          </div>
          <div>
            <dt>Last backup</dt>
            <dd>{lastAt ? timeText(lastAt) : 'None yet'}</dd>
          </div>
          <div>
            <dt>Today’s file</dt>
            <dd>{backupName(today)}</dd>
          </div>
        </dl>
        {problem && (
          <p className="callout" role="alert">
            {problem === 'blocked'
              ? 'The browser needs your permission again. Press Back up now, then choose Allow.'
              : 'The last backup could not be saved. Check that the folder still exists, or choose it again.'}
          </p>
        )}
        <div className="backup-actions">
          {mode && <Button onClick={() => say(backUpNow())}>Back up now</Button>}
          {folders && (
            <Button
              className={mode ? 'button-secondary' : ''}
              onClick={() => say(chooseFolder())}
            >
              {mode === 'folder' ? 'Change folder' : 'Choose a folder'}
            </Button>
          )}
          {mode !== 'download' && (
            <Button
              className={mode || folders ? 'button-secondary' : ''}
              onClick={() => say(useDownloads())}
            >
              Use Downloads instead
            </Button>
          )}
          {mode && (
            <button type="button" className="text-button" onClick={turnOff}>
              Turn off
            </button>
          )}
        </div>
        <p className="field-hint">
          {folders
            ? 'Tip: choose a folder inside Google Drive or OneDrive on this computer, and every backup is also kept online.'
            : 'This browser can only save to Downloads. Chrome or Edge on a computer can save to any folder.'}
        </p>
      </Card>

      <div className="charts">
        <Card title="What is in the file">
          <dl className="facts">
            {SHEETS.map(([name, about]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{about}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card title="Good to know">
          <ul className="notes">
            <li>The backup runs while the CRM is open on this computer. It cannot run while it is closed.</li>
            <li>
              Each day gets its own file. In a folder, today’s file is updated about every 10 minutes
              when something changes. Downloads get one file a day.
            </li>
            <li>The file has customers’ phone numbers and payments, so keep the folder private.</li>
            <li>Aadhaar numbers show only their last 4 digits.</li>
          </ul>
          <Button className="button-secondary button-small" onClick={downloadCopy}>
            Download a copy now
          </Button>
        </Card>
      </div>

      {me.role === 'MD' && <StartFreshCard />}
    </>
  );
}
