import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';

interface Notice {
  message: string;
  undo?: (() => void) | undefined;
}
type Notify = (message: string, undo?: () => void) => void;

const VISIBLE_MS = 8000;
const NoticeContext = createContext<Notify | null>(null);

/** One short message at the bottom of the screen after a change, with Undo where it is possible. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  const notify = useCallback<Notify>((message, undo) => setNotice({ message, undo }), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      <div className="notice-area">
        <div role="status">{notice && <p className="notice">{notice.message}</p>}</div>
        {notice?.undo && (
          <button
            type="button"
            className="notice-action"
            onClick={() => {
              notice.undo?.();
              setNotice(null);
            }}
          >
            Undo
          </button>
        )}
        {notice && (
          <button
            type="button"
            className="icon-button"
            aria-label="Dismiss message"
            onClick={() => setNotice(null)}
          >
            <Icon name="close" size={18} />
          </button>
        )}
      </div>
    </NoticeContext.Provider>
  );
}

export function useNotify(): Notify {
  const value = useContext(NoticeContext);
  if (!value) throw new Error('useNotify must be used inside NoticeProvider');
  return value;
}
