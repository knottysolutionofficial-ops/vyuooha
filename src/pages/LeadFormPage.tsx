import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { executivesIn, useUsers } from '../auth/UsersContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CheckboxField } from '../components/CheckboxField';
import { ChoiceField, RatingField } from '../components/ChoiceField';
import { QuickDates } from '../components/QuickDates';
import { SelectField } from '../components/SelectField';
import { TextAreaField } from '../components/TextAreaField';
import { TextField } from '../components/TextField';
import { ARTISTS } from '../data/staff';
import { useLayout } from '../layout/AppLayout';
import { useNotify } from '../layout/NoticeContext';
import {
  aadhaarDigits,
  changeField,
  emptyLeadForm,
  leadToForm,
  mobileDigits,
  paymentNeeded,
  validateLeadForm,
  visibleSections,
  type LeadFormValues,
} from '../leads/leadForm';
import { LeadLink } from '../leads/LeadCells';
import { LeadNotFound, useBackPath } from '../leads/LeadRoute';
import { LeadSummary, type FormSection } from '../leads/LeadSummary';
import { useLeads } from '../leads/LeadsContext';
import { CALL_STATUSES } from '../leads/workflow';
import { isRemoval } from '../removals/sittings';
import {
  BOOKING_STATUSES,
  BRANCHES,
  INTEREST_LEVELS,
  OCCUPATIONS,
  PAYMENT_METHODS,
  POST_STATUSES,
  SERVICES,
  SETS,
  SOURCES,
  type Branch,
  type Lead,
} from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch, formatTattooNumber, lastActualId } from '../utils/leads';
import { formatRupees } from '../utils/money';

type TextName = {
  [K in keyof LeadFormValues]: LeadFormValues[K] extends string ? K : never;
}[keyof LeadFormValues];
type CheckName = Exclude<keyof LeadFormValues, TextName>;

const SECTIONS = {
  customer: {
    id: 'customer',
    title: 'Customer',
    fields: ['customerName', 'mobile', 'whatsapp', 'aadhaarNumber'],
  },
  enquiry: {
    id: 'enquiry',
    title: 'Enquiry',
    fields: ['date', 'source', 'service', 'set', 'budget', 'executive'],
  },
  followUp: { id: 'follow-up', title: 'Follow-up', fields: ['followUpDate'] },
  booking: {
    id: 'booking',
    title: 'Booking',
    fields: [
      'bookingStatus',
      'bookingConfirmedDate',
      'appointmentDate',
      'actualBudget',
      'paymentAmount',
      'bookingCompletedDate',
    ],
  },
  tattoo: { id: 'tattoo-details', title: 'Tattoo details', fields: [] },
  posts: { id: 'posts', title: 'Social media posts', fields: [] },
} as const satisfies Record<string, FormSection>;

/** /leads/new adds a lead and /leads/LD-0001 edits one. With ?complete=1 the booking starts as Completed. */
export function LeadFormPage() {
  const { leadId } = useParams();
  const { leads } = useLeads();
  const { branch } = useSignedInUser();
  const lead = filterByBranch(leads, branch).find((item) => item.leadId === leadId);

  if (leadId && !lead) return <LeadNotFound leadId={leadId} />;
  return <LeadForm key={leadId ?? 'new'} lead={lead} />;
}

function LeadForm({ lead }: { lead: Lead | undefined }) {
  const { branch } = useLayout();
  const { leads, saveLead, oldNumbers } = useLeads();
  const { users } = useUsers();
  const me = useSignedInUser();
  const notify = useNotify();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const back = useBackPath('/leads');
  const [today] = useState(() => toIsoDate(new Date()));
  /** Chosen already when it is the person adding the lead, or the branch has only one executive. */
  const defaultExecutive = (inBranch: Branch) => {
    const [first = '', ...others] = executivesIn(users, inBranch);
    if (me.role === 'Executive' && me.branch === inBranch) return me.name;
    return others.length === 0 ? first : '';
  };
  const [values, setValues] = useState(() => {
    if (!lead) {
      const start = branch === 'All' ? 'Coimbatore' : branch;
      return emptyLeadForm(today, start, defaultExecutive(start));
    }
    const saved = leadToForm(lead);
    return params.has('complete') ? changeField(saved, 'bookingStatus', 'Completed', today) : saved;
  });
  const [submitted, setSubmitted] = useState(false);
  // A saved number stays hidden until someone asks for it
  const [showAadhaar, setShowAadhaar] = useState(!lead?.aadhaarNumber);

  // Errors wait for the first save, then update while typing.
  const problems = validateLeadForm(values, today, lead?.bill);
  const errors = submitted ? problems : {};
  const show = visibleSections(values);
  const due = paymentNeeded(values, lead?.bill ?? null);
  const sections = [
    SECTIONS.customer,
    SECTIONS.enquiry,
    SECTIONS.followUp,
    SECTIONS.booking,
    ...(show.tattooDetails ? [SECTIONS.tattoo] : []),
    ...(show.finished ? [SECTIONS.posts] : []),
  ];

  const formBranch = BRANCHES.find((item) => item === values.branch) ?? 'Coimbatore';
  const executives = executivesIn(users, formBranch);
  // An older lead may belong to someone who has since been switched off
  if (values.executive && !executives.includes(values.executive)) executives.push(values.executive);

  const oldNumber = oldNumbers[formBranch];
  const tattooNumber =
    lead?.actualId && lead.branch === formBranch
      ? `Tattoo number ${formatTattooNumber(formBranch, lead.actualId)}`
      : oldNumber === null
        ? `Number waits for the last ${formBranch} number on paper`
        : `Will be ${formatTattooNumber(formBranch, lastActualId(leads, formBranch, oldNumber) + 1)}`;

  // The same person often enquires again, so this is a note and not an error.
  const digits = mobileDigits(values.mobile);
  const aadhaar = aadhaarDigits(values.aadhaarNumber);
  const others = filterByBranch(leads, me.branch).filter((item) => item.leadId !== lead?.leadId);
  const sameMobile = others.filter((item) => digits && mobileDigits(item.mobile) === digits);
  const sameAadhaar = others.filter(
    (item) => aadhaar.length === 12 && item.aadhaarNumber === aadhaar,
  );
  const history = others.filter((item) => sameMobile.includes(item) || sameAadhaar.includes(item));
  const alsoOn = (items: readonly Lead[]) =>
    items.length > 0
      ? `Also on ${items.map((item) => `${item.leadId} (${item.customerName})`).join(', ')}`
      : undefined;
  // The next set belongs on the ID the customer already has
  const earlierRemoval =
    !lead && show.set
      ? history.filter((item) => isRemoval(item) && item.leadStatus !== 'Lost').at(-1)
      : undefined;

  const change = <K extends keyof LeadFormValues>(name: K, value: LeadFormValues[K]) =>
    setValues((current) => {
      const next = changeField(current, name, value, today);
      const moved = BRANCHES.find((item) => item === next.branch);
      return name === 'branch' && moved ? { ...next, executive: defaultExecutive(moved) } : next;
    });
  const text = (name: TextName) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => change(name, event.target.value),
  });
  const check = (name: CheckName) => ({
    name,
    checked: values[name],
    onChange: (event: { target: { checked: boolean } }) => change(name, event.target.checked),
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const [firstError] = Object.keys(problems);
    if (firstError) {
      const control = event.currentTarget.elements.namedItem(firstError);
      // A group of radio buttons comes back as a list
      const target = control instanceof RadioNodeList ? control[0] : control;
      if (target instanceof HTMLElement) target.focus();
      return;
    }
    const saved = saveLead(values, lead);
    const given =
      saved.actualId === null
        ? ''
        : ` Tattoo number ${formatTattooNumber(saved.branch, saved.actualId)}.`;
    notify(`${saved.customerName} saved as ${saved.leadId}.${given}`);
    navigate(back);
  };

  return (
    <>
      <div className="page-title">
        <h1>{lead ? lead.customerName : 'Add lead'}</h1>
        <p>
          {lead
            ? `${lead.leadId}, last updated ${formatDate(lead.lastUpdated)}`
            : 'The lead ID is given when you save.'}{' '}
          Fields marked <span className="required-mark">*</span> are required.
        </p>
      </div>

      <div className="lead-layout">
        <LeadSummary
          values={values}
          sections={sections}
          problems={problems}
          showProblems={submitted}
          history={history}
          bill={lead?.bill ?? null}
        />
        <form className="lead-form" onSubmit={handleSubmit} noValidate autoComplete="off">
          <Card id={SECTIONS.customer.id} title={SECTIONS.customer.title}>
            <div className="form-grid">
              <TextField label="Customer name" required {...text('customerName')} />
              <TextField
                label="Mobile"
                type="tel"
                required
                hint={alsoOn(sameMobile)}
                {...text('mobile')}
              />
              {!values.whatsappSame && (
                <TextField label="WhatsApp" type="tel" required {...text('whatsapp')} />
              )}
              <CheckboxField label="WhatsApp is the same number" {...check('whatsappSame')} />
              <SelectField
                label="Occupation"
                options={OCCUPATIONS}
                placeholder="Not set"
                {...text('occupation')}
              />
              <TextField
                label="Aadhaar number"
                inputMode="numeric"
                maxLength={14}
                hint={alsoOn(sameAadhaar) ?? '12 digits'}
                autoComplete="off"
                className={showAadhaar ? undefined : 'concealed'}
                {...text('aadhaarNumber')}
                action={
                  <button
                    type="button"
                    className="field-action"
                    aria-label={showAadhaar ? 'Hide Aadhaar number' : 'Show Aadhaar number'}
                    onClick={() => setShowAadhaar(!showAadhaar)}
                  >
                    {showAadhaar ? 'Hide' : 'Show'}
                  </button>
                }
              />
            </div>
          </Card>

          <Card id={SECTIONS.enquiry.id} title={SECTIONS.enquiry.title}>
            <div className="form-grid">
              <div className="span-all">
                <ChoiceField label="Service" options={SERVICES} required {...text('service')} />
              </div>
              <div className="span-all">
                <ChoiceField label="Source" options={SOURCES} required {...text('source')} />
              </div>
              {earlierRemoval && (
                <p className="span-all callout">
                  This customer already has a removal on {earlierRemoval.leadId}.{' '}
                  <LeadLink lead={earlierRemoval} page="view">
                    Add the next set there
                  </LeadLink>
                </p>
              )}
              <TextField label="Date" type="date" max={today} required {...text('date')} />
              {show.set && (
                <SelectField
                  label="Set"
                  options={SETS}
                  placeholder="Not started"
                  hint="Which removal sitting this is"
                  required={show.finished}
                  {...text('set')}
                />
              )}
              <TextField label="Budget (₹)" inputMode="decimal" {...text('budget')} />
              <SelectField label="Branch" options={me.branch === 'All' ? BRANCHES : [me.branch]} required {...text('branch')} />
              <SelectField
                label="Executive"
                options={executives}
                placeholder="Choose"
                required
                {...text('executive')}
              />
            </div>
          </Card>

          <Card id={SECTIONS.followUp.id} title={SECTIONS.followUp.title}>
            <div className="form-grid">
              <div className="span-all">
                <ChoiceField label="Interest level" options={INTEREST_LEVELS} {...text('interest')} />
              </div>
              <SelectField
                label="Lead status"
                hint={
                  values.bookingStatus === 'Completed'
                    ? 'Becomes Completed when the post is finished'
                    : 'Appointment Booked needs an advance payment'
                }
                options={
                  values.bookingStatus === 'Completed'
                    ? [values.leadStatus]
                    : [...CALL_STATUSES, 'Appointment Booked', 'Lost']
                }
                {...text('leadStatus')}
              />
              <div>
                <TextField
                  label="Follow-up date"
                  type="date"
                  min={values.date}
                  {...text('followUpDate')}
                />
                <QuickDates onPick={(date) => change('followUpDate', date)} />
              </div>
              <div className="span-all">
                <TextAreaField label="Remarks" {...text('remarks')} />
              </div>
            </div>
          </Card>

          <Card id={SECTIONS.booking.id} title={SECTIONS.booking.title}>
            <div className="form-grid">
              <SelectField
                label="Booking status"
                hint="Completed means the work is done and fully paid"
                options={BOOKING_STATUSES}
                {...text('bookingStatus')}
              />
              <SelectField
                label="Preferred artist"
                options={ARTISTS}
                placeholder="Not set"
                {...text('artist')}
              />
              {show.booked && (
                <>
                  <TextField
                    label="Booked on"
                    hint="The day the advance was paid"
                    type="date"
                    min={values.date}
                    max={today}
                    required
                    {...text('bookingConfirmedDate')}
                  />
                  <TextField
                    label="Appointment date"
                    hint="The day the customer will come"
                    type="date"
                    min={values.date}
                    {...text('appointmentDate')}
                  />
                  <TextField
                    label="Total amount (₹)"
                    hint={lead?.bill ? 'Comes from the bill' : 'Final amount told to the customer'}
                    inputMode="decimal"
                    required
                    readOnly={Boolean(lead?.bill)}
                    {...text('actualBudget')}
                  />
                </>
              )}
              {due && (
                <>
                  <TextField
                    label={due.kind === 'advance' ? 'Advance received (₹)' : 'Full payment received (₹)'}
                    hint={
                      due.kind === 'advance'
                        ? 'Added to the bill'
                        : `Balance ${formatRupees(due.balance)}. Added to the bill`
                    }
                    inputMode="decimal"
                    required
                    {...text('paymentAmount')}
                  />
                  <SelectField label="Paid by" options={PAYMENT_METHODS} {...text('paymentMethod')} />
                </>
              )}
              {show.finished && (
                <>
                  <TextField
                    label="Work completed"
                    type="date"
                    min={values.date}
                    max={today}
                    required
                    {...text('bookingCompletedDate')}
                  />
                  <RatingField label="Star rating" {...text('starRating')} />
                </>
              )}
            </div>
          </Card>

          {show.tattooDetails && (
            <Card
              id={SECTIONS.tattoo.id}
              title={SECTIONS.tattoo.title}
              description={tattooNumber}
            >
              <div className="form-grid">
                <TextField label="Tattoo type" {...text('tattooType')} />
                <TextField label="Body placement" {...text('bodyPlacement')} />
                <TextField label="Size" {...text('size')} />
                <SelectField
                  label="Tattoo artist"
                  options={ARTISTS}
                  placeholder="Not set"
                  {...text('tattooArtist')}
                  value={values.tattooArtist || values.artist}
                />
                <TextField
                  label="Tattoo date"
                  type="date"
                  {...text('tattooDate')}
                  value={values.tattooDate || values.bookingCompletedDate}
                />
                <div className="span-all">
                  <TextAreaField label="Design description" {...text('designDescription')} />
                </div>
              </div>
            </Card>
          )}

          {show.finished && (
            <Card id={SECTIONS.posts.id} title={SECTIONS.posts.title}>
              <div className="form-grid">
                <div className="span-all">
                  <ChoiceField
                    label="Does the client want a post?"
                    options={POST_STATUSES}
                    {...text('postStatus')}
                  />
                </div>
                {show.postDates && (
                  <>
                    <TextField
                      label="Instagram/Facebook post date"
                      type="date"
                      {...text('igFbPostDate')}
                    />
                    <TextField label="YouTube post date" type="date" {...text('ytPostDate')} />
                    <TextField label="Main page date" type="date" {...text('mainPageDate')} />
                    <CheckboxField label="Uploaded to social media" {...check('postUploaded')} />
                    <CheckboxField label="Post shared with client" {...check('clientPostShared')} />
                  </>
                )}
              </div>
            </Card>
          )}

          <div className="form-actions">
            <Link to={back} className="button button-secondary">
              Cancel
            </Link>
            <Button type="submit">Save lead</Button>
          </div>
        </form>
      </div>
    </>
  );
}
