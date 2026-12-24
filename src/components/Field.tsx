import { useId, type ReactNode } from 'react';

export interface FieldProps {
  label: string;
  error?: string | undefined;
  /** Short help shown under the control. */
  hint?: string | undefined;
}

interface ControlProps {
  id: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

interface FieldShellProps extends FieldProps {
  required?: boolean | undefined;
  /** Receives the props that connect the control to its label, hint and error. */
  children: (control: ControlProps) => ReactNode;
}

/** Label, control, hint and error. The text, select and textarea fields all use it. */
export function Field({ label, error, hint, required, children }: FieldShellProps) {
  const id = useId();
  const note = error ?? hint;
  const noteId = `${id}-note`;

  return (
    <div className="field">
      <label htmlFor={id} className={required ? 'required' : undefined}>
        {label}
      </label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? noteId : undefined,
      })}
      {note && (
        <p id={noteId} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </div>
  );
}
