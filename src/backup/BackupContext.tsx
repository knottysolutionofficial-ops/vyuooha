import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { can } from '../auth/access';
import { useAuth } from '../auth/AuthContext';
import { useLeads } from '../leads/LeadsContext';
import type { Lead } from '../types/lead';
import { toIsoDate } from '../utils/dates';
import { rememberedFolder, rememberFolder, writeToFolder } from './folder';
import { backupDue, backupName, NO_BACKUP, REFRESH_MS, type BackupSettings } from './schedule';
import { backupSheets } from './workbook';
import { buildXlsx } from './xlsx';

const STORAGE_KEY = 'vyuooha-crm-backup-v1';
const CHECK_MS = 60_000;
const EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** blocked: the browser wants a click before it may use the folder again. */
export type BackupProblem = 'blocked' | 'failed' | null;

interface BackupValue {
  settings: BackupSettings;
  problem: BackupProblem;
  /** Asks for a folder and saves the first backup in it. False when nothing was chosen. */
  chooseFolder: () => Promise<boolean>;
  useDownloads: () => Promise<boolean>;
  /** Saves now, in the chosen place. Also gives the browser the click it may be waiting for. */
  backUpNow: () => Promise<boolean>;
  turnOff: () => void;
  /** Saves one file in Downloads, whatever is set up. */
  downloadCopy: () => void;
}

const BackupContext = createContext<BackupValue | null>(null);

function readSettings(): BackupSettings {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as BackupSettings) : NO_BACKUP;
}

const makeFile = (leads: readonly Lead[], today: string) =>
  new Blob([buildXlsx(backupSheets(leads, today))], { type: EXCEL });

function download(leads: readonly Lead[]) {
  const today = toIsoDate(new Date());
  const url = URL.createObjectURL(makeFile(leads, today));
  const link = document.createElement('a');
  link.href = url;
  link.download = backupName(today);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves the daily Excel backup while any admin, manager or MD has the CRM open in this browser.
    With a backend, the server should do this instead, so it does not depend on an open page. */
export function BackupProvider({ children }: { children: ReactNode }) {
  const { leads } = useLeads();
  const { user } = useAuth();
  const [settings, setSettings] = useState(readSettings);
  const [problem, setProblem] = useState<BackupProblem>(null);
  const saving = useRef(false);
  /** The leads in the last backup, to know whether anything changed since. */
  const savedLeads = useRef<readonly Lead[] | null>(null);
  const failedAt = useRef(0);
  const allowed = user !== null && can(user, 'work');

  const change = useCallback((patch: Partial<BackupSettings>) => {
    const next = { ...readSettings(), ...patch };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSettings(next);
  }, []);

  const save = useCallback(
    async (clicked: boolean): Promise<boolean> => {
      if (saving.current) return false;
      saving.current = true;
      try {
        const { mode } = readSettings();
        if (mode === 'folder') {
          const folder = await rememberedFolder();
          if (!folder) throw new Error('The backup folder is not remembered');
          const wanted = { mode: 'readwrite' } as const;
          // Browsers only ask for permission after a click
          const permission = clicked
            ? await folder.requestPermission(wanted)
            : await folder.queryPermission(wanted);
          if (permission !== 'granted') {
            setProblem('blocked');
            return false;
          }
          const today = toIsoDate(new Date());
          await writeToFolder(folder, backupName(today), makeFile(leads, today));
        } else {
          download(leads);
        }
        savedLeads.current = leads;
        change({ lastDay: toIsoDate(new Date()), lastAt: Date.now() });
        setProblem(null);
        return true;
      } catch (error) {
        console.error('Backup failed', error);
        failedAt.current = Date.now();
        setProblem('failed');
        return false;
      } finally {
        saving.current = false;
      }
    },
    [leads, change],
  );

  useEffect(() => {
    if (!allowed) return;
    const check = () => {
      // Read again, because another tab may have just saved today's backup
      const current = readSettings();
      const now = Date.now();
      if (now - failedAt.current < REFRESH_MS) return;
      if (backupDue(current, toIsoDate(new Date()), now, savedLeads.current !== leads)) {
        void save(false);
      }
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    return () => clearInterval(timer);
  }, [allowed, leads, save, settings.mode]);

  const value = useMemo<BackupValue>(
    () => ({
      settings,
      problem,
      chooseFolder: async () => {
        try {
          const folder = await window.showDirectoryPicker?.({
            id: 'vyuooha-backup',
            mode: 'readwrite',
            startIn: 'documents',
          });
          if (!folder) return false;
          await rememberFolder(folder);
          change({ mode: 'folder', folderName: folder.name });
        } catch (error) {
          // Closing the folder window is not a failure
          if (!(error instanceof DOMException && error.name === 'AbortError')) setProblem('failed');
          return false;
        }
        return save(true);
      },
      useDownloads: () => {
        change({ mode: 'download', folderName: '' });
        return save(true);
      },
      backUpNow: () => save(true),
      turnOff: () => {
        change({ mode: null, folderName: '' });
        setProblem(null);
      },
      downloadCopy: () => download(leads),
    }),
    [settings, problem, leads, save, change],
  );

  return <BackupContext.Provider value={value}>{children}</BackupContext.Provider>;
}

export function useBackup(): BackupValue {
  const value = useContext(BackupContext);
  if (!value) throw new Error('useBackup must be used inside BackupProvider');
  return value;
}
