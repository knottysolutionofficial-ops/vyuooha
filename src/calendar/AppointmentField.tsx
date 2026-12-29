import type { ComponentProps } from 'react';
import { TextField } from '../components/TextField';
import { useLeads } from '../leads/LeadsContext';
import type { Branch, IsoDate } from '../types/lead';
import { formatDate } from '../utils/dates';
import { filterByBranch } from '../utils/leads';
import { appointmentsByDay, whoComes } from './appointments';
import { MonthCalendar } from './MonthCalendar';

interface AppointmentFieldProps extends Omit<ComponentProps<typeof TextField>, 'label' | 'type'> {
  value: IsoDate;
  min: IsoDate;
  branch: Branch;
  /** The lead being booked, so it is not counted against itself. */
  leadId?: string | undefined;
  onPick: (date: IsoDate) => void;
  time: string;
  onTime: (time: string) => void;
}

/** The appointment day and time. The day is typed or chosen on a calendar that shows how busy each day is. */
export function AppointmentField({ branch, leadId, onPick, time, onTime, ...field }: AppointmentFieldProps) {
  const { leads } = useLeads();
  const days = appointmentsByDay(
    filterByBranch(leads, branch).filter((lead) => lead.leadId !== leadId),
  );
  const sameDay = days.get(field.value) ?? [];
  return (
    <div className="appointment-field">
      <TextField {...field} label="Appointment date" type="date" />
      <MonthCalendar
        label={`Appointments in ${branch}`}
        selected={field.value}
        onSelect={onPick}
        countOn={(date) => days.get(date)?.length ?? 0}
        min={field.min}
      />
      <TextField
        label="Appointment time"
        hint="Leave empty if not fixed yet"
        type="time"
        step={900}
        value={time}
        onChange={(event) => onTime(event.target.value)}
      />
      {field.value && (
        <p className="field-hint" role="status">
          {sameDay.length === 0
            ? `No one else is booked on ${formatDate(field.value)}.`
            : `Also booked on ${formatDate(field.value)}: ${whoComes(sameDay)}.`}
        </p>
      )}
    </div>
  );
}
