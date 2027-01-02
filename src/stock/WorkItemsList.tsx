import { useState } from 'react';
import { can, correctsItems } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DataTable, type Column } from '../components/DataTable';
import { SelectField } from '../components/SelectField';
import { LeadLink } from '../leads/LeadCells';
import { useLeads } from '../leads/LeadsContext';
import { SERVICES, type Branch, type Service } from '../types/lead';
import { formatDate } from '../utils/dates';
import { formatRupees } from '../utils/money';
import { useToday } from '../utils/useToday';
import { ItemsText } from './ItemsText';
import { ServiceListDialog } from './ServiceListDialog';
import { jobsOf, jobsToRecord, needsOf, valueOf, type Job } from './stock';
import { useStock } from './StockContext';
import { jobName, WorkItemsDialog } from './WorkItemsDialog';

const SAVED = 'Already written down';

/** Finished works whose items are not written down yet, and the ones that are. */
export function WorkItemsList({ branch }: { branch: Branch }) {
  const book = useStock();
  const { entries, lists } = book;
  const { leads } = useLeads();
  const me = useSignedInUser();
  const manages = can(me, 'manage');
  const month = useToday().slice(0, 7);
  const [show, setShow] = useState('');
  const [service, setService] = useState('');
  const [artist, setArtist] = useState('');
  const [job, setJob] = useState<Job | null>(null);
  const [list, setList] = useState<Service | null>(null);

  const waiting = jobsToRecord(leads, book, branch);
  const works = entries.filter((entry) => entry.kind === 'Work' && entry.branch === branch);
  const entryOf = (key: string) => works.find(({ jobKey }) => jobKey === key);
  const saved = leads
    .filter((lead) => lead.branch === branch)
    .flatMap(jobsOf)
    .filter(({ key }) => entryOf(key))
    .sort((a, b) => b.date.localeCompare(a.date));
  const all = show === SAVED ? saved : waiting;
  const rows = all.filter(
    (item) => (!service || item.service === service) && (!artist || item.artist === artist),
  );
  const kits = works
    .filter(({ date }) => date.startsWith(month))
    .map(({ lines }) => lines.filter(({ kit }) => kit))
    .filter((lines) => lines.length > 0);
  const given = kits.flat().map(({ productId, quantity }) => ({ productId, quantity: -quantity }));

  const columns: readonly Column<Job>[] = [
    { header: 'Done on', render: ({ date }) => formatDate(date) },
    {
      header: 'Customer',
      render: ({ lead }) => (
        <div>
          <LeadLink lead={lead} page="view">
            {lead.customerName}
          </LeadLink>
          <span className="cell-note">{lead.leadId}</span>
        </div>
      ),
    },
    { header: 'Service', render: jobName },
    { header: 'Artist', render: (item) => item.artist || <span className="muted">Not set</span> },
    ...(show === SAVED
      ? [{ header: 'Items', render: (item: Job) => <ItemsText lines={entryOf(item.key)?.lines ?? []} /> }]
      : []),
    ...(show !== SAVED || correctsItems(me.role)
      ? [{
          header: 'Action',
          render: (item: Job) => (
            <Button
              className={show === SAVED ? 'button-secondary button-small' : 'button-small'}
              aria-label={`${show === SAVED ? 'Edit items' : 'Write items'} for ${item.lead.customerName}, ${jobName(item)}`}
              onClick={() => setJob(item)}
            >
              {show === SAVED ? 'Edit items' : 'Write items'}
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <>
      <Card title="Items used for finished work" description={`${waiting.length} to write down`}>
        <div className="staff-filters">
          <SelectField
            label="Show"
            placeholder="Still to write down"
            options={[SAVED]}
            value={show}
            onChange={(event) => setShow(event.target.value)}
          />
          <SelectField
            label="Service"
            placeholder="All services"
            options={SERVICES}
            value={service}
            onChange={(event) => setService(event.target.value)}
          />
          <SelectField
            label="Artist"
            placeholder="All artists"
            options={[...new Set(all.map((item) => item.artist).filter(Boolean))].sort()}
            value={artist}
            onChange={(event) => setArtist(event.target.value)}
          />
        </div>
        <DataTable
          label="Work items"
          columns={columns}
          rows={rows}
          rowKey={({ key }) => key}
          emptyMessage={show === SAVED ? 'Nothing written down yet.' : 'All finished work is written down.'}
        />
      </Card>
      <Card
        title="What each service needs"
        description={`${kits.length} aftercare ${kits.length === 1 ? 'kit' : 'kits'} given this month${manages ? `, worth ${formatRupees(valueOf(entries, given))}` : ''}`}
      >
        <p className="muted">
          The window for a finished work starts with this list, so nobody types the same items again. The
          aftercare kit is free with every service and never on the bill.
        </p>
        <dl className="facts service-lists">
          {SERVICES.map((item) => {
            const needs = needsOf(lists, item);
            return (
              <div key={item}>
                <dt>{item}</dt>
                <dd>
                  {needs.work.length + needs.kit.length > 0 ? (
                    <ItemsText lines={[...needs.work, ...needs.kit.map((line) => ({ ...line, kit: true as const }))]} />
                  ) : (
                    <span className="muted">No list yet</span>
                  )}
                  {manages && (
                    <button
                      type="button"
                      className="text-button"
                      aria-label={`Change the list for ${item}`}
                      onClick={() => setList(item)}
                    >
                      Change
                    </button>
                  )}
                </dd>
              </div>
            );
          })}
        </dl>
      </Card>
      {job && <WorkItemsDialog job={job} onClose={() => setJob(null)} />}
      {list && <ServiceListDialog service={list} onClose={() => setList(null)} />}
    </>
  );
}
