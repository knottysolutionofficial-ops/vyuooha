import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from './Icon';
import { usePopover } from './usePopover';

interface RowMenuProps {
  label: string;
  title: string;
  /** The entries, as links or buttons with the class row-action. Buttons call close first. */
  children: (close: () => void) => ReactNode;
}

/** More actions behind three dots. The panel is placed on the screen and not in the row, because a
    table would cut it off. */
export function RowMenu({ label, title, children }: RowMenuProps) {
  const { open, setOpen, container, trigger } = usePopover();
  const [place, setPlace] = useState<CSSProperties>({});

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open, setOpen]);

  const toggle = () => {
    const box = trigger.current?.getBoundingClientRect();
    if (box) {
      const right = document.documentElement.clientWidth - box.right;
      // Near the bottom of the screen it opens upwards
      setPlace(
        box.bottom + 220 > window.innerHeight
          ? { right, bottom: window.innerHeight - box.top + 4 }
          : { right, top: box.bottom + 4 },
      );
    }
    setOpen(!open);
  };

  return (
    <div
      className="lead-menu"
      ref={container}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        className="icon-button"
        aria-label={label}
        title={title}
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div className="lead-menu-panel" style={place}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
