import type { FollowUpRecord } from '../types/lead';
import { formatDate, formatTime } from '../utils/dates';
import { recordDay } from './callLog';

/** 30 Dec 2026, 4:30 PM */
export function whenText(record: FollowUpRecord): string {
  const at = new Date(record.at);
  return `${formatDate(recordDay(record))}, ${formatTime(`${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`)}`;
}

/** What happened, and whether a call was really logged. */
export function WhatHappened({ record }: { record: FollowUpRecord }) {
  return (
    <>
      <strong>{record.what}</strong>
      {!record.call && record.what !== 'Date set' && <span className="cell-note late">No call logged</span>}
      {record.undone && <span className="cell-note late">Undone afterwards</span>}
      {record.note && <span className="cell-note">{record.note}</span>}
    </>
  );
}
