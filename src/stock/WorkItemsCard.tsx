import { useState } from 'react';
import { correctsItems } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import type { Lead } from '../types/lead';
import { formatDate } from '../utils/dates';
import { ItemsText } from './ItemsText';
import { jobsOf, type Job } from './stock';
import { useStock } from './StockContext';
import { jobName, WorkItemsDialog } from './WorkItemsDialog';

/** On a lead with finished work: what was used for it, and the free aftercare kit. */
export function WorkItemsCard({ lead }: { lead: Lead }) {
  const { products, entries } = useStock();
  const corrects = correctsItems(useSignedInUser().role);
  const [job, setJob] = useState<Job | null>(null);
  const jobs = jobsOf(lead);
  if (products.length === 0 || jobs.length === 0) return null;

  return (
    <Card title="Items used and aftercare kit" description="Taken off the stock. Never on the bill">
      <dl className="facts service-lists">
        {jobs.map((item) => {
          const entry = entries.find(({ jobKey }) => jobKey === item.key);
          return (
            <div key={item.key}>
              <dt>
                {jobName(item)}
                <span className="cell-note">{formatDate(item.date)}</span>
              </dt>
              <dd>
                {entry ? <ItemsText lines={entry.lines} /> : <span className="muted">Items not entered yet</span>}
                {(!entry || corrects) && (
                  <Button
                    className="button-secondary button-small"
                    aria-label={`${entry ? 'Edit items' : 'Enter items used'} for ${jobName(item)}`}
                    onClick={() => setJob(item)}
                  >
                    {entry ? 'Edit items' : 'Enter items used'}
                  </Button>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {job && <WorkItemsDialog job={job} onClose={() => setJob(null)} />}
    </Card>
  );
}

/** The same for an artist, in the list of their finished customers. What is saved they only see. */
export function WorkItemsButtons({ lead }: { lead: Lead }) {
  const { entries } = useStock();
  const [job, setJob] = useState<Job | null>(null);
  return (
    <div className="lead-buttons">
      {jobsOf(lead).map((item) => {
        const entry = entries.find(({ jobKey }) => jobKey === item.key);
        return entry ? (
          <div key={item.key}>
            {item.set && <strong>{item.set}</strong>}
            <ItemsText lines={entry.lines} />
          </div>
        ) : (
          <Button
            key={item.key}
            className="button-small"
            aria-label={`Enter items used for ${lead.customerName}, ${jobName(item)}`}
            onClick={() => setJob(item)}
          >
            Enter items used{item.set && `, ${item.set}`}
          </Button>
        );
      })}
      {job && <WorkItemsDialog job={job} onClose={() => setJob(null)} />}
    </div>
  );
}
