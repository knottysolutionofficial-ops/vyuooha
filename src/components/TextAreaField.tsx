import type { ComponentProps } from 'react';
import { Field, type FieldProps } from './Field';

type TextAreaFieldProps = FieldProps & ComponentProps<'textarea'>;

export function TextAreaField({ label, error, hint, ...props }: TextAreaFieldProps) {
  return (
    <Field label={label} error={error} hint={hint} required={props.required}>
      {(control) => <textarea rows={3} {...props} {...control} />}
    </Field>
  );
}
