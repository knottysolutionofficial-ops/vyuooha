import type { ComponentProps } from 'react';

export function CheckboxField({ label, ...props }: { label: string } & ComponentProps<'input'>) {
  return (
    <label className="checkbox">
      <input {...props} type="checkbox" />
      {label}
    </label>
  );
}
