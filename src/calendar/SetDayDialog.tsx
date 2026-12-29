import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import type { Lead } from '../types/lead';
import { useToday } from '../utils/useToday';
import { AppointmentField } from './AppointmentField';
import { useMoveAppointment } from './useMoveAppointment';

/** Fixes or moves the day of a booking. */
export function SetDayDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const move = useMoveAppointment();
  const today = useToday();
  const dialog = useRef<HTMLDialogElement>(null);
  const [day, setDay] = useState(lead.appointmentDate ?? '');
  const [time, setTime] = useState(lead.appointmentTime ?? '');
  const [submitted, setSubmitted] = useState(false);
  const error = !day
    ? 'Choose a day'
    : day < today
      ? 'Choose today or a later day'
      : undefined;

  useEffect(() => dialog.current?.showModal(), []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (error) return;
    move(lead, day, time || null);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="day-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="day-title">Appointment for {lead.customerName}</h2>
        <AppointmentField
          required
          branch={lead.branch}
          leadId={lead.leadId}
          min={today}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          onPick={setDay}
          time={time}
          onTime={setTime}
          error={submitted ? error : undefined}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit">Save day</Button>
        </div>
      </form>
    </dialog>
  );
}
