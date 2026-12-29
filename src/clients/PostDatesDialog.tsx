import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { CheckboxField } from '../components/CheckboxField';
import { ChoiceField } from '../components/ChoiceField';
import { MoreFields } from '../components/MoreFields';
import { QuickDates } from '../components/QuickDates';
import { TextField } from '../components/TextField';
import { POST_STATUSES, type Lead, type PostStatus } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { useMarkDone } from './useMarkDone';

interface PostDatesDialogProps {
  lead: Lead;
  /** What was just picked in the list. It is saved together with the dates. */
  choice: PostStatus | null;
  onClose: () => void;
}

/** Everything about one post in one step. Most work is posted the day it is done, so the date starts
    as today. */
export function PostDatesDialog({ lead, choice, onClose }: PostDatesDialogProps) {
  const mark = useMarkDone(lead);
  const dialog = useRef<HTMLDialogElement>(null);
  const [face, setFace] = useState<string>(choice ?? '');
  const [igFb, setIgFb] = useState(lead.igFbPostDate ?? toIsoDate(new Date()));
  const [youTube, setYouTube] = useState(lead.ytPostDate ?? '');
  const [mainPage, setMainPage] = useState(lead.mainPageDate ?? '');
  const [uploaded, setUploaded] = useState(lead.postUploaded);
  const [shared, setShared] = useState(lead.clientPostShared);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => dialog.current?.showModal(), []);

  const postStatus = POST_STATUSES.find((item) => item === face);

  const wanted = postStatus !== "Don't Post";

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!postStatus || (wanted && !igFb)) return;
    if (!wanted) {
      mark(
        {
          postStatus,
          igFbPostDate: null,
          ytPostDate: null,
          mainPageDate: null,
          postUploaded: false,
          clientPostShared: false,
        },
        `${lead.customerName}: ${postStatus}.`,
      );
      onClose();
      return;
    }
    mark(
      {
        postStatus,
        igFbPostDate: igFb,
        ytPostDate: youTube || null,
        mainPageDate: mainPage || null,
        postUploaded: uploaded,
        clientPostShared: shared,
      },
      `${lead.customerName}: ${postStatus}, ${uploaded ? 'posted' : 'post'} on ${formatDate(igFb)}.`,
    );
    onClose();
  };

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="post-dates-title" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        <h2 id="post-dates-title">Post for {lead.customerName}</h2>
        <ChoiceField
          label="Post"
          name="face"
          options={POST_STATUSES}
          required
          value={face}
          onChange={(event) => setFace(event.target.value)}
          error={submitted && !postStatus ? 'Ask the customer, then choose one' : undefined}
        />
        {wanted && (
          <>
        <div>
          <TextField
            label="Instagram/Facebook post date"
            type="date"
            required
            value={igFb}
            onChange={(event) => setIgFb(event.target.value)}
            error={submitted && !igFb ? 'Choose the post date' : undefined}
          />
          <QuickDates today onPick={setIgFb} />
        </div>
        <CheckboxField
          label="Uploaded to social media"
          checked={uploaded}
          onChange={(event) => setUploaded(event.target.checked)}
        />
        <CheckboxField
          label="Shared with client"
          checked={shared}
          onChange={(event) => setShared(event.target.checked)}
        />
        <MoreFields label="More: YouTube and main page">
        <TextField
          label="YouTube post date"
          hint="Leave empty if not needed"
          type="date"
          value={youTube}
          onChange={(event) => setYouTube(event.target.value)}
        />
        <TextField
          label="Main page date"
          hint="Leave empty if not needed"
          type="date"
          value={mainPage}
          onChange={(event) => setMainPage(event.target.value)}
        />
        </MoreFields>
          </>
        )}
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save post</Button>
        </div>
      </form>
    </dialog>
  );
}
