import type { ComponentProps } from 'react';
import { Field, type FieldProps } from './Field';
import { Icon } from './Icon';

interface SelectFieldProps extends FieldProps, ComponentProps<'select'> {
  options: readonly string[];
  /** Adds an empty first choice with this text. */
  placeholder?: string;
}

export function SelectField({
  label,
  error,
  hint,
  options,
  placeholder,
  ...props
}: SelectFieldProps) {
  return (
    <Field label={label} error={error} hint={hint} required={props.required}>
      {(control) => (
        <div className="select">
          <select {...props} {...control}>
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
          <Icon name="chevron" size={16} />
        </div>
      )}
    </Field>
  );
}
