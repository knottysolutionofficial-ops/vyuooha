import type { IsoDate, Lead } from '../types/lead';
import { formatTime } from '../utils/dates';

export type AppointmentState = 'done' | 'missed' | 'open';

export const stateOf = (lead: Lead, today: IsoDate): AppointmentState =>
  lead.bookingCompletedDate ? 'done' : (lead.appointmentDate ?? '') < today ? 'missed' : 'open';

interface CalendarEventProps {
  lead: Lead;
  today: IsoDate;
  onOpen: () => void;
  /** Leave out where the appointment must not be moved. */
  onDrag?: ((lead: Lead) => void) | undefined;
}

/** One customer on the calendar. It can be dragged with a mouse. Everything else, also by keyboard,
    is in the list for the chosen day. */
export function CalendarEvent({ lead, today, onOpen, onDrag }: CalendarEventProps) {
  const state = stateOf(lead, today);
  const canMove = onDrag !== undefined && state !== 'done';
  const text = `${lead.appointmentTime ? `${formatTime(lead.appointmentTime)} ` : ''}${lead.customerName}`;
  return (
    <span
      className={`calendar-name name-${lead.branch.toLowerCase()} name-${state}`}
      title={canMove ? `${text}. Drag to change the day` : text}
      draggable={canMove}
      onClick={onOpen}
      onDragStart={(event) => {
        // Firefox starts a drag only when there is something to carry
        event.dataTransfer.setData('text/plain', lead.leadId);
        event.dataTransfer.effectAllowed = 'move';
        onDrag?.(lead);
      }}
    >
      {text}
    </span>
  );
}
