import { useEffect, useState, type CSSProperties } from 'react';
import { Icon } from '../components/Icon';
import { usePopover } from '../components/usePopover';
import { AddSetDialog } from '../removals/AddSetDialog';
import { isRemoval, openSets } from '../removals/sittings';
import type { Lead } from '../types/lead';
import { LeadLink } from './LeadCells';
import { isBooked } from './workflow';

/** View, Edit and Bill behind three dots, for rows that already have a main button.
    The panel is placed on the screen and not in the row, because the table would cut it off. */
export function LeadMenu({ lead }: { lead: Lead }) {
  const { open, setOpen, container, trigger } = usePopover();
  const [place, setPlace] = useState<CSSProperties>({});
  const [adding, setAdding] = useState(false);
  const name = lead.customerName;
  const removal = isRemoval(lead) && isBooked(lead.bookingStatus) ? lead : null;
  const next = removal ? openSets(removal)[0] : undefined;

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
        aria-label={`More for ${name}`}
        title="View, edit or bill"
        aria-expanded={open}
        onClick={toggle}
      >
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div className="lead-menu-panel" style={place}>
          <LeadLink lead={lead} page="view" className="row-action" label={`View ${name}`}>
            <Icon name="view" size={18} /> View
          </LeadLink>
          <LeadLink lead={lead} className="row-action" label={`Edit ${name}`}>
            <Icon name="edit" size={18} /> Edit
          </LeadLink>
          <LeadLink lead={lead} page="bill" className="row-action" label={`Bill for ${name}`}>
            <Icon name="bill" size={18} /> Bill
          </LeadLink>
          {next && (
            <button
              type="button"
              className="row-action"
              aria-label={`Add ${next} for ${name}`}
              onClick={() => {
                setOpen(false);
                setAdding(true);
              }}
            >
              <Icon name="removals" size={18} /> Add {next}
            </button>
          )}
        </div>
      )}
      {adding && removal && <AddSetDialog lead={removal} onClose={() => setAdding(false)} />}
    </div>
  );
}
