import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { Button } from '../components/Button';

interface StockDialogProps {
  title: string;
  saveLabel: string;
  onSave: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** The frame of every stock window: a title, the fields, Cancel and the save button. */
export function StockDialog({ title, saveLabel, onSave, onClose, children }: StockDialogProps) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);

  return (
    <dialog ref={dialog} className="dialog stock-dialog" aria-labelledby={titleId} onClose={onClose}>
      <form
        noValidate
        autoComplete="off"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          onSave();
        }}
      >
        <h2 id={titleId}>{title}</h2>
        {children}
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{saveLabel}</Button>
        </div>
      </form>
    </dialog>
  );
}
