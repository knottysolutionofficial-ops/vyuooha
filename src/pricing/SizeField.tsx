import { useState } from 'react';
import { TextField } from '../components/TextField';
import { inchesOf, sizeFrom } from './prices';

interface SizeFieldProps {
  label: string;
  smallest: number;
  /** As it is kept, such as "6 inches" */
  value: string;
  error?: string | undefined;
  onChange: (size: string) => void;
}

/** Only the number is typed. The word inch always stays beside it. */
export function SizeField({ label, smallest, value, error, onChange }: SizeFieldProps) {
  const [typed, setTyped] = useState<string | null>(null);
  // What was typed, until the size is changed from outside. An old size in words is shown as it is.
  const own = typed !== null && sizeFrom(typed, smallest) === value ? typed : null;
  const text = own ?? (inchesOf(value) ? String(inchesOf(value)) : value);
  const wrong = Boolean(own?.trim()) && !value;

  return (
    <div className="size-field">
      <TextField
        label={label}
        inputMode="decimal"
        autoComplete="off"
        value={text}
        error={wrong ? `Type a number from ${smallest} to 999` : error}
        onChange={(event) => {
          setTyped(event.target.value);
          onChange(sizeFrom(event.target.value, smallest));
        }}
        action={<span className="size-unit">inch</span>}
      />
    </div>
  );
}
