import { useId, type ReactNode } from 'react';
import type { FieldProps } from './Field';
import { Icon } from './Icon';

interface ChoiceFieldProps extends FieldProps {
  name: string;
  value: string;
  options: readonly string[];
  required?: boolean;
  onChange: (event: { target: { value: string } }) => void;
  /** Replaces the option's text on screen. Its accessible name stays the option itself. */
  renderOption?: (option: string) => ReactNode;
  className?: string;
}

/** One choice from a short list, shown as buttons. Underneath they are ordinary radio inputs. */
export function ChoiceField({
  label,
  error,
  hint,
  name,
  value,
  options,
  required = false,
  onChange,
  renderOption,
  className = 'choice',
}: ChoiceFieldProps) {
  const noteId = useId();
  const note = error ?? hint;

  return (
    <fieldset
      role="radiogroup"
      className="choices"
      aria-required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={note ? noteId : undefined}
    >
      <legend className={required ? 'required' : undefined}>{label}</legend>
      <div className="choice-list">
        {options.map((option) => (
          <label key={option} className={className}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={onChange}
              aria-label={option}
            />
            {renderOption ? renderOption(option) : option}
          </label>
        ))}
        {!required && value && (
          <button
            type="button"
            className="text-button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => onChange({ target: { value: '' } })}
          >
            Clear
          </button>
        )}
      </div>
      {note && (
        <p id={noteId} className={error ? 'field-error' : 'field-hint'}>
          {note}
        </p>
      )}
    </fieldset>
  );
}

const STARS = ['1', '2', '3', '4', '5'] as const;

type RatingFieldProps = Omit<ChoiceFieldProps, 'options' | 'renderOption' | 'className'>;

export function RatingField(props: RatingFieldProps) {
  return (
    <ChoiceField
      {...props}
      options={STARS}
      className="star"
      renderOption={(star) => (
        <span className={Number(star) <= Number(props.value) ? 'star-on' : undefined}>
          <Icon name="star" size={28} />
        </span>
      )}
    />
  );
}
