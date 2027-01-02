import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { hideOnDevice, setIconCount, showOnDevice } from './device';
import type { Notice } from './notices';
import { remember, remembered } from './remembered';

interface Waiting {
  notices: readonly Notice[];
  /** Everything in the bell */
  count: number;
  /** Shown once a day, when there is work that is late or for today */
  work: Notice | null;
  allowed: boolean;
}

/** Keeps the app icon and the device's notifications the same as the bell. It runs only while the CRM is
    open, also in the background: news for a closed app has to be sent by a server. */
export function useDeviceNotices({ notices, count, work, allowed }: Waiting) {
  const { userId } = useSignedInUser();
  const navigate = useNavigate();
  const all = work ? [...notices, work] : notices;
  const current = JSON.stringify(all);

  useEffect(() => setIconCount(count), [count]);
  // After a logout the icon and the device must not show someone else's work
  useEffect(
    () => () => {
      setIconCount(0);
      void hideOnDevice([]).catch(() => undefined);
    },
    [userId],
  );

  useEffect(() => {
    if (!allowed) return;
    const now = JSON.parse(current) as Notice[];
    const shown = remembered('shown', userId);
    const fresh = now.filter(({ key }) => !shown.includes(key));
    remember('shown', userId, fresh.map(({ key }) => key));
    void hideOnDevice(now.map(({ key }) => key))
      .then(() => Promise.all(fresh.map(showOnDevice)))
      .catch(() => undefined);
  }, [current, allowed, userId]);

  // A click on a notification opens its page here
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = ({ data }: MessageEvent<{ to?: unknown }>) => {
      if (typeof data?.to === 'string' && data.to.startsWith('/')) void navigate(data.to);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);
}
