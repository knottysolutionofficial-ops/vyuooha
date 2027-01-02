import type { Notice } from './notices';

/** missing: an iPhone shows notifications only for an app on the home screen. */
export type Permission = NotificationPermission | 'missing';

const worker = () => (typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker : null);

export const permission = (): Permission =>
  typeof Notification === 'undefined' || !worker() ? 'missing' : Notification.permission;

/** Has to come from a click, or browsers refuse to ask. */
export const askPermission = async (): Promise<Permission> =>
  permission() === 'missing' ? 'missing' : Notification.requestPermission();

/** Shows it on the device, outside the page. Android puts a dot on the app icon until it is read. */
export async function showOnDevice({ key, title, to }: Pick<Notice, 'key' | 'title' | 'to'>) {
  if (permission() !== 'granted') return;
  await worker()?.register('/sw.js');
  const ready = await worker()?.ready;
  await ready?.showNotification('Vyuooha CRM', {
    body: title,
    tag: key,
    icon: '/img/app-icon-192.png',
    data: { to },
  });
}

/** Takes a read notification off the device too, and with it the dot on Android. */
export async function hideOnDevice(stillThere: readonly string[]) {
  if (permission() !== 'granted') return;
  const registration = await worker()?.getRegistration();
  const shown = (await registration?.getNotifications()) ?? [];
  shown.filter(({ tag }) => !stillThere.includes(tag)).forEach((item) => item.close());
}

/** The number on the icon of the installed app. Windows, Mac and iPhone show it, Android does not. */
export function setIconCount(count: number) {
  if (!('setAppBadge' in navigator)) return;
  (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => undefined);
}
