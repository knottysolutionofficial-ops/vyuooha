import { useState } from 'react';
import { Button } from '../components/Button';
import { CustomerCell, LeadLink } from '../leads/LeadCells';
import type { IsoDate, Lead } from '../types/lead';
import { useToday } from '../utils/useToday';
import { AppointmentCalendar } from './AppointmentCalendar';
import { BookDayDialog } from './BookDayDialog';
import { SetDayDialog } from './SetDayDialog';
import { useServiceFilter } from './ServiceFilter';

/** The calendar where appointments are booked, moved and completed. */
export function BookingCalendar({ leads }: { leads: readonly Lead[] }) {
  const today = useToday();
  const { service, matches } = useServiceFilter();
  const [moving, setMoving] = useState<Lead | null>(null);
  const [bookingOn, setBookingOn] = useState<{ day: IsoDate; time: string | null } | null>(null);

  return (
    <>
      <AppointmentCalendar
        // Only what is shown is filtered. Booking still needs every customer and appointment.
        leads={leads.filter(matches)}
        emptyMessage={service ? `No ${service} appointments on this day.` : undefined}
        renderName={(lead) => <CustomerCell lead={lead} />}
        renderActions={(lead) => (
          <>
            <LeadLink
              lead={lead}
              complete
              section="booking"
              className="button button-secondary button-small"
              label={`Complete: ${lead.customerName}`}
            >
              Complete
            </LeadLink>
            <button
              type="button"
              className="text-button"
              aria-label={`${lead.appointmentDate ? 'Change' : 'Set'} the day: ${lead.customerName}`}
              onClick={() => setMoving(lead)}
            >
              {lead.appointmentDate ? 'Change the day' : 'Set the day'}
            </button>
          </>
        )}
        onBook={(day, time) => setBookingOn({ day, time })}
        dayAction={(day) =>
          day >= today && <Button onClick={() => setBookingOn({ day, time: null })}>Book on this day</Button>
        }
      />
      {moving && <SetDayDialog lead={moving} onClose={() => setMoving(null)} />}
      {bookingOn && (
        <BookDayDialog {...bookingOn} leads={leads} onClose={() => setBookingOn(null)} />
      )}
    </>
  );
}
