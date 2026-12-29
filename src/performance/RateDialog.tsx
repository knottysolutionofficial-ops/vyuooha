import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { RatingField } from '../components/ChoiceField';
import { TextAreaField } from '../components/TextAreaField';
import { useNotify } from '../layout/NoticeContext';
import type { Branch } from '../types/lead';
import type { User } from '../types/user';
import { toIsoDate } from '../utils/dates';
import type { MonthOption } from './performance';
import { useRatings } from './RatingsContext';

interface RateDialogProps {
  person: User;
  branch: Branch;
  month: MonthOption;
  onClose: () => void;
}

/** The manager or MD gives one person 1 to 5 stars for a month. */
export function RateDialog({ person, branch, month, onClose }: RateDialogProps) {
  const me = useSignedInUser();
  const { ratingOf, saveRating } = useRatings();
  const notify = useNotify();
  const dialog = useRef<HTMLDialogElement>(null);
  const before = ratingOf(person.userId, branch, month.key);
  const [stars, setStars] = useState(before ? String(before.stars) : '');
  const [note, setNote] = useState(before?.note ?? '');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!stars) return;
    const undo = saveRating({
      userId: person.userId,
      branch,
      month: month.key,
      stars: Number(stars),
      note: note.trim(),
      ratedBy: me.name,
      ratedOn: toIsoDate(new Date()),
    });
    notify(`${person.name} rated ${stars} of 5 for ${branch}, ${month.name}.`, undo);
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="rate-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="rate-title">Rate {person.name}</h2>
        <p className="muted">{branch} branch, work done in {month.name}</p>
        <RatingField
          label="Work performance"
          name="performance"
          required
          value={stars}
          onChange={(event) => setStars(event.target.value)}
          error={submitted && !stars ? 'Choose 1 to 5 stars' : undefined}
        />
        <TextAreaField
          label="Note"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          hint={`${person.name} can read this`}
        />
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save rating</Button>
        </div>
      </form>
    </dialog>
  );
}
