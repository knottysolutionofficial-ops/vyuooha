import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { TextAreaField } from '../components/TextAreaField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { useLeads } from '../leads/LeadsContext';
import type { Lead } from '../types/lead';

export type TattooLead = Extract<Lead, { service: 'Tattoo' }>;

/** What the artist fills in. It is the same information as in the lead form. */
export function TattooDetailsDialog({ lead, onClose }: { lead: TattooLead; onClose: () => void }) {
  const { replaceLead } = useLeads();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const saved = lead.tattooDetails;
  const [tattooType, setType] = useState(saved?.tattooType ?? '');
  const [bodyPlacement, setPlacement] = useState(saved?.bodyPlacement ?? '');
  const [size, setSize] = useState(saved?.size ?? '');
  const [designDescription, setDesign] = useState(saved?.designDescription ?? '');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const typeError = tattooType.trim() ? undefined : 'Enter the tattoo type, such as Mandala';

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (typeError) return;
    const undo = replaceLead({
      ...lead,
      tattooDetails: {
        artist: saved?.artist || lead.artist,
        date: saved?.date ?? lead.bookingCompletedDate,
        tattooType: tattooType.trim(),
        bodyPlacement: bodyPlacement.trim(),
        size: size.trim(),
        designDescription: designDescription.trim(),
      },
    });
    notify(`Tattoo details saved for ${lead.customerName}.`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="tattoo-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <div>
          <h2 id="tattoo-title">Tattoo details for {lead.customerName}</h2>
          <p className="muted">{lead.leadId}</p>
        </div>
        <TextField
          label="Tattoo type"
          required
          value={tattooType}
          onChange={(event) => setType(event.target.value)}
          error={submitted ? typeError : undefined}
        />
        <TextField
          label="Body placement"
          value={bodyPlacement}
          onChange={(event) => setPlacement(event.target.value)}
        />
        <TextField label="Size" value={size} onChange={(event) => setSize(event.target.value)} />
        <TextAreaField
          label="Design description"
          value={designDescription}
          onChange={(event) => setDesign(event.target.value)}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save details</Button>
        </div>
      </form>
    </dialog>
  );
}
