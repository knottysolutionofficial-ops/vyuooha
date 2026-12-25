import { Icon } from './Icon';

interface ShowHideButtonProps {
  /** What the field holds, as in "Show password" */
  what: string;
  shown: boolean;
  onToggle: () => void;
}

/** The eye inside a hidden field. The icon is what a click does: open eye shows, crossed eye hides. */
export function ShowHideButton({ what, shown, onToggle }: ShowHideButtonProps) {
  const label = `${shown ? 'Hide' : 'Show'} ${what}`;
  return (
    <button type="button" className="field-action" aria-label={label} title={label} onClick={onToggle}>
      <Icon name={shown ? 'hide' : 'view'} />
    </button>
  );
}
