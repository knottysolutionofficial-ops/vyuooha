import type { BookingStatus, InterestLevel, LeadStatus } from '../types/lead';

type Status = LeadStatus | BookingStatus | InterestLevel;
type Tone = 'info' | 'warm' | 'good' | 'bad' | 'neutral';

const TONES: Record<Status, Tone> = {
  New: 'info',
  Contacted: 'neutral',
  'Follow-up 1': 'neutral',
  'Follow-up 2': 'neutral',
  'Follow-up 3': 'neutral',
  'Appointment Booked': 'good',
  'Post Pending': 'warm',
  Completed: 'good',
  Lost: 'bad',
  'Not Answered': 'bad',
  Pending: 'neutral',
  'Advance Received': 'warm',
  Cancelled: 'bad',
  Hot: 'bad',
  Warm: 'warm',
  Cold: 'info',
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge-${TONES[status]}`}>{status}</span>;
}
