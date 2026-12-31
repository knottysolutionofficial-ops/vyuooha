import { artistOf, isBooked, isCallStatus } from '../leads/workflow';
import type { IsoDate, Lead } from '../types/lead';
import { formatDate, formatTime } from '../utils/dates';

/** 31 Dec 2026, 4:30 PM. Null while no day is fixed. */
export function appointmentText({ appointmentDate, appointmentTime }: Lead): string | null {
  if (!appointmentDate) return null;
  const day = formatDate(appointmentDate);
  return appointmentTime ? `${day}, ${formatTime(appointmentTime)}` : day;
}

/** Everyone with a day fixed, finished or not. Cancelled bookings have no day. */
export function appointmentsByDay(leads: readonly Lead[]): Map<IsoDate, Lead[]> {
  const days = new Map<IsoDate, Lead[]>();
  for (const lead of leads) {
    if (!lead.appointmentDate || !isBooked(lead.bookingStatus)) continue;
    days.set(lead.appointmentDate, [...(days.get(lead.appointmentDate) ?? []), lead]);
  }
  // By time, and those without one last
  const time = (lead: Lead) => lead.appointmentTime ?? '99';
  for (const items of days.values()) items.sort((a, b) => time(a).localeCompare(time(b)));
  return days;
}

/** Whether the appointment is between two times, both included. An empty end is open. Without a time
    on the appointment, it only matches when no time is asked for. */
export function isWithinTimes({ appointmentTime }: Lead, from: string, to: string): boolean {
  if (!from && !to) return true;
  if (!appointmentTime) return false;
  return (!from || appointmentTime >= from) && (!to || appointmentTime <= to);
}

/** Advance paid, but nobody has fixed the day. */
export const withoutDay = (leads: readonly Lead[]) =>
  leads.filter(
    (lead) =>
      lead.bookingStatus === 'Advance Received' &&
      !lead.bookingCompletedDate &&
      !lead.appointmentDate,
  );

/** The day has passed and the work is not done. Longest ago first. */
export const missedBefore = (leads: readonly Lead[], today: IsoDate) =>
  leads
    .filter(
      (lead) =>
        lead.bookingStatus === 'Advance Received' &&
        !lead.bookingCompletedDate &&
        lead.appointmentDate !== null &&
        lead.appointmentDate < today,
    )
    .sort((a, b) => (a.appointmentDate ?? '').localeCompare(b.appointmentDate ?? ''));

/** Leads still being called, latest enquiry first. These can be booked. */
export const canBeBooked = (leads: readonly Lead[]) =>
  leads
    .filter((lead) => lead.bookingStatus === 'Pending' && isCallStatus(lead.leadStatus))
    .sort((a, b) => b.date.localeCompare(a.date));

/** Who is coming on a day, such as "Arun Kumar (4:30 PM, Artist Vetri)". */
export const whoComes = (leads: readonly Lead[]) =>
  leads
    .map((lead) => {
      const time = lead.appointmentTime ? `${formatTime(lead.appointmentTime)}, ` : '';
      return `${lead.customerName} (${time}${artistOf(lead) || 'no artist yet'})`;
    })
    .join(', ');
