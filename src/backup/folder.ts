/** Chrome and Edge on a computer can save into a folder the user picked. TypeScript does not know
    these functions yet. */
export interface BackupFolder extends FileSystemDirectoryHandle {
  queryPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
}
declare global {
  interface Window {
    showDirectoryPicker?: (options: {
      id: string;
      mode: 'readwrite';
      startIn: 'documents';
    }) => Promise<BackupFolder>;
  }
}

export const canUseFolder = () => typeof window.showDirectoryPicker === 'function';

/* A folder can only be remembered in IndexedDB, not in localStorage */

const DATABASE = 'vyuooha-crm-backup';
const STORE = 'folder';
const KEY = 'chosen';

function inStore<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        database.close();
        resolve(request.result);
      };
      transaction.onerror = () => {
        database.close();
        reject(transaction.error);
      };
    };
  });
}

export const rememberFolder = (folder: BackupFolder) =>
  inStore('readwrite', (store) => store.put(folder, KEY));
export const rememberedFolder = (): Promise<BackupFolder | undefined> =>
  inStore('readonly', (store) => store.get(KEY) as IDBRequest<BackupFolder | undefined>);

export async function writeToFolder(folder: BackupFolder, name: string, data: BlobPart) {
  const file = await folder.getFileHandle(name, { create: true });
  // The old file is replaced only when close() succeeds, so a failure never leaves half a backup
  const writer = await file.createWritable();
  await writer.write(data);
  await writer.close();
}
