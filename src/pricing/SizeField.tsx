import { useState } from 'react';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { inchesOf, sizeFrom, withSaved } from './prices';

const CUSTOM = 'Custom size';

interface SizeFieldProps {
  label: string;
  /** The sizes in the dropdown. Any other size is typed after choosing Custom size. */
  sizes: readonly string[];
  placeholder: string;
  value: string;
  error?: string | undefined;
  onChange: (size: string) => void;
}

export function SizeField({ label, sizes, placeholder, value, error, onChange }: SizeFieldProps) {
  // What is in the box, or null while the dropdown is used
  const [typed, setTyped] = useState<string | null>(null);
  const smallest = inchesOf(sizes[0] ?? '');
  const saved = inchesOf(value) > 0 && !sizes.includes(value) ? String(inchesOf(value)) : null;
  const text = typed !== null && sizeFrom(typed, smallest) === value ? typed : saved;
  const wrong = Boolean(text) && !sizeFrom(text ?? '', smallest);

  return (
    <>
      <SelectField
        label={label}
        options={[...(text === null ? withSaved(sizes, value) : sizes), CUSTOM]}
        placeholder={placeholder}
        value={text === null ? value : CUSTOM}
        error={error}
        onChange={(event) => {
          const chosen = event.target.value;
          if (chosen === CUSTOM) {
            const start = inchesOf(value) ? String(inchesOf(value)) : '';
            setTyped(start);
            onChange(sizeFrom(start, smallest));
          } else {
            setTyped(null);
            onChange(chosen);
          }
        }}
      />
      {text !== null && (
        <TextField
          label="Size in inches"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Such as 45 or 4.5"
          value={text}
          error={wrong ? `Type a number from ${smallest} to 999` : undefined}
          onChange={(event) => {
            setTyped(event.target.value);
            onChange(sizeFrom(event.target.value, smallest));
          }}
        />
      )}
    </>
  );
}
