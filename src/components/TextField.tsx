import type { ComponentProps, ReactNode } from 'react';
import { Field, type FieldProps } from './Field';

interface TextFieldProps extends FieldProps, ComponentProps<'input'> {
  /** Shown inside the right edge of the input, such as a show/hide button. */
  action?: ReactNode;
}

export function TextField({ label, error, hint, action, ...inputProps }: TextFieldProps) {
  return (
    <Field label={label} error={error} hint={hint} required={inputProps.required}>
      {(control) => (
        <div className="field-control">
          <input {...inputProps} {...control} />
          {action}
        </div>
      )}
    </Field>
  );
}
