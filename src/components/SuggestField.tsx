import { useId, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { TextField } from './TextField';

export interface Suggestion {
  key: string;
  content: ReactNode;
}

interface SuggestFieldProps extends ComponentProps<typeof TextField> {
  /** What fits the text typed so far. Nothing shows while this is empty. */
  suggestions: readonly Suggestion[];
  onPick: (key: string) => void;
}

/** A text field that lists matches under it while someone types. Anything else can still be typed. */
export function SuggestField({ suggestions, onPick, onChange, ...props }: SuggestFieldProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const shown = open && suggestions.length > 0;
  const optionId = (index: number) => `${listId}-${index}`;

  const pick = (key: string) => {
    onPick(key);
    setOpen(false);
    setActive(-1);
  };
  const handleKey = (event: KeyboardEvent) => {
    if (!shown) return;
    const count = suggestions.length;
    if (event.key === 'ArrowDown') setActive((active + 1) % count);
    else if (event.key === 'ArrowUp') setActive(active <= 0 ? count - 1 : active - 1);
    else if (event.key === 'Escape') setOpen(false);
    else if (event.key === 'Enter' && suggestions[active]) pick(suggestions[active].key);
    else return;
    // Enter must choose the match and not send the form
    event.preventDefault();
  };

  return (
    <div className="suggest">
      <TextField
        {...props}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={shown}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown && active >= 0 ? optionId(active) : undefined}
        autoComplete="off"
        onChange={(event) => {
          setOpen(true);
          setActive(-1);
          onChange?.(event);
        }}
        onKeyDown={handleKey}
        onBlur={() => setOpen(false)}
      />
      {shown && (
        <ul id={listId} role="listbox" aria-label={`${props.label} suggestions`} className="suggestions">
          {suggestions.map(({ key, content }, index) => (
            <li
              key={key}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              // Keeps the field focused, so the list is still there for the click
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(key)}
            >
              {content}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
