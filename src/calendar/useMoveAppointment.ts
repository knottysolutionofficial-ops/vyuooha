import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate, formatTime } from '../utils/dates';
import { useToday } from '../utils/useToday';

/** Moves an appointment to another day or time, with Undo. */
export function useMoveAppointment() {
  const { updateLead } = useLeads();
  const notify = useNotify();
  const today = useToday();

  return (lead: Lead, date: IsoDate, time: string | null) => {
    if (date === lead.appointmentDate && time === (lead.appointmentTime ?? null)) return;
    if (date < today) {
      notify('An appointment can move only to today or a later day.');
      return;
    }
    const undo = updateLead(lead, {
      appointmentDate: date,
      appointmentTime: time,
    });
    const at = time ? `, ${formatTime(time)}` : '';
    notify(`${lead.customerName}: appointment on ${formatDate(date)}${at}.`, undo);
  };
}
