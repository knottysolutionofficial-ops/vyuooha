import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSignedInUser } from '../auth/AuthContext';
import { adminsIn, artistChoices, artistsIn, useUsers } from '../auth/UsersContext';
import { AppointmentField } from '../calendar/AppointmentField';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CheckboxField } from '../components/CheckboxField';
import { ChoiceField, RatingField } from '../components/ChoiceField';
import { QuickDates } from '../components/QuickDates';
import { SelectField } from '../components/SelectField';
import { TextAreaField } from '../components/TextAreaField';
import { ShowHideButton } from '../components/ShowHideButton';
import { sourceName } from '../components/SourceLogo';
import { TextField } from '../components/TextField';
import { useLayout } from '../layout/AppLayout';
import { useNotify } from '../layout/NoticeContext';
import {
  aadhaarDigits,
  changeField,
  emptyLeadForm,
  leadToForm,
  returningCustomer,
  mobileDigits,
  paymentNeeded,
  STAGES,
  stageOf,
  validateLeadForm,
  visibleSections,
  type LeadFormValues,
  type Stage,
} from '../leads/leadForm';
import { personOf, type Person } from '../clients/people';
import { LeadLink } from '../leads/LeadCells';
import { LeadNotFound, useBackPath } from '../leads/LeadRoute';
import { LeadSummary, type FormSection } from '../leads/LeadSummary';
import { useLeads } from '../leads/LeadsContext';
import { CALL_STATUSES, isCallStatus } from '../leads/workflow';
import { EXECUTIVE_IN } from '../data/staff';
import { PriceCalculator } from '../pricing/PriceCalculator';
import { PRICE_LISTS, PRICED_SERVICES, priceOf, TATTOO_SIZES, TATTOO_STYLES, withSaved } from '../pricing/prices';
import { isRemoval } from '../removals/sittings';
import {
  BRANCHES,
  OCCUPATIONS,
  PAYMENT_METHODS,
  SERVICES,
  SETS,
  SOURCES,
  type Branch,
  type Lead,
} from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch, formatServiceNumber, lastActualId } from '../utils/leads';
import { formatRupees } from '../utils/money';

type TextName = {
  [K in keyof LeadFormValues]: LeadFormValues[K] extends string ? K : never;
}[keyof LeadFormValues];
type CheckName = Exclude<keyof LeadFormValues, TextName>;

const SECTIONS = {
  enquiry: {
    id: 'enquiry',
    title: 'Enquiry',
    fields: [
      'date',
      'executive',
      'customerName',
      'mobile',
      'whatsapp',
      'aadhaarNumber',
      'source',
      'service',
      'set',
      'budget',
      'preferredDate',
      'followUpDate',
    ],
  },
  booking: {
    id: 'booking',
    title: 'Booking and payment',
    fields: [
      'bookingStatus',
      'actualBudget',
      'paymentAmount',
      'bookingConfirmedDate',
      'appointmentDate',
      'bookingCompletedDate',
    ],
  },
  tattoo: { id: 'tattoo-details', title: 'Tattoo details', fields: [] },
} as const satisfies Record<string, FormSection>;

const STAGE_NOTES: Record<string, string> = {
  'Open enquiry': 'Nothing paid yet',
  Booked: 'Advance received',
  Completed: 'Fully paid',
  Cancelled: 'Lost or cancelled',
} satisfies Record<Stage, string>;

/** /leads/new adds a lead and /leads/CBE-TAT-0001 edits one. With ?complete=1 the booking starts as Completed. */
export function LeadFormPage() {
  const { leadId } = useParams();
  const { leads } = useLeads();
  const { branch } = useSignedInUser();
  const mine = filterByBranch(leads, branch);
  const lead = mine.find((item) => item.leadId === leadId);

  // /leads/new?client=CBE-TAT-0001 is a new visit by the customer of that lead
  const clientId = useSearchParams()[0].get('client');
  const client = leadId ? undefined : mine.find((item) => item.leadId === clientId);

  if (leadId && !lead) return <LeadNotFound leadId={leadId} />;
  return (
    <LeadForm
      key={leadId ?? `new ${client?.leadId}`}
      lead={lead}
      client={client && personOf(mine, client)}
    />
  );
}

function LeadForm({ lead, client }: { lead: Lead | undefined; client: Person | undefined }) {
  const { branch } = useLayout();
  const { leads, saveLead, oldNumbers } = useLeads();
  const { users } = useUsers();
  const me = useSignedInUser();
  const notify = useNotify();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const back = useBackPath('/leads');
  const [today] = useState(() => toIsoDate(new Date()));
  /** Comes from the login. For the MD and managers it is the executive of the branch. */
  const executiveFor = (inBranch: Branch) => {
    const names = adminsIn(users, inBranch);
    const own = EXECUTIVE_IN[inBranch];
    return [me.name, own].find((name) => names.includes(name)) ?? names[0] ?? '';
  };
  const [values, setValues] = useState(() => {
    if (!lead) {
      const start = branch === 'All' ? (client?.leads[0].branch ?? 'Coimbatore') : branch;
      const empty = {
        ...emptyLeadForm(today, start, executiveFor(start)),
        ...(client && returningCustomer(client.leads)),
      };
      // Someone new, booked from a day on the calendar
      const day = params.get('day');
      return day
        ? changeField(
            changeField({ ...empty, appointmentTime: params.get('time') ?? '' }, 'leadStatus', 'Appointment Booked', today),
            'appointmentDate',
            day,
            today,
          )
        : empty;
    }
    const saved = leadToForm(lead);
    return params.has('complete') ? changeField(saved, 'bookingStatus', 'Completed', today) : saved;
  });
  const [submitted, setSubmitted] = useState(false);
  /** The calculator's choice for services other than tattoos, which keep theirs in the tattoo details. */
  const [priceChoice, setPriceChoice] = useState({ kind: '', size: '' });
  // A saved number stays hidden until someone asks for it
  const [showAadhaar, setShowAadhaar] = useState(!values.aadhaarNumber);

  // Errors wait for the first save, then update while typing.
  const problems = validateLeadForm(values, today, lead?.bill);
  const errors = submitted ? problems : {};
  const show = visibleSections(values);
  const due = paymentNeeded(values, lead?.bill ?? null);
  const sections = [
    SECTIONS.enquiry,
    SECTIONS.booking,
    ...(show.tattooDetails ? [SECTIONS.tattoo] : []),
  ];

  const service = SERVICES.find((item) => item === values.service);
  const formBranch = BRANCHES.find((item) => item === values.branch) ?? 'Coimbatore';
  const oldNumber = oldNumbers[formBranch];
  const tattooNumber =
    lead?.actualId && lead.service === 'Tattoo' && lead.branch === formBranch
      ? `Tattoo number ${formatServiceNumber(formBranch, lead.actualId)}`
      : `Will be ${formatServiceNumber(formBranch, lastActualId(leads, { branch: formBranch, service: 'Tattoo' }, oldNumber) + 1)}`;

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
      if (name !== 'branch' || !moved) return next;
      // Each branch has its own staff
      const keeps = (artist: string) => (artistsIn(users, moved).includes(artist) ? artist : '');
      return {
        ...next,
        executive: executiveFor(moved),
        artist: keeps(next.artist),
        tattooArtist: keeps(next.tattooArtist),
      };
    });
  const choice =
    service === 'Tattoo' ? { kind: values.tattooType, size: values.size } : priceChoice;
  /** A price worked out for one service means nothing for another. */
  const chooseService = (next: string) => {
    const last = service && priceOf(service, choice)?.amount;
    if (!lead?.bill && last && values.actualBudget === String(last)) change('actualBudget', '');
    setPriceChoice({ kind: '', size: '' });
    change('service', next);
  };
  // A direct visitor's work is on the day of the visit, unless another day was already fixed
  const needsDay = !values.directVisit || values.appointmentDate !== values.date;
  const withCalculator = service && PRICE_LISTS[service] && !lead?.bill;
  const stage = stageOf(values);
  const chooseStage = (next: string) => {
    if (next === 'Booked') change('bookingStatus', 'Advance Received');
    else if (next === 'Completed') change('bookingStatus', 'Completed');
    else if (next === 'Cancelled') change('leadStatus', 'Lost');
    else if (!lead) change('leadStatus', 'New');
    else change('leadStatus', isCallStatus(lead.leadStatus) ? lead.leadStatus : 'Contacted');
  };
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
      if (target instanceof HTMLElement) {
        target.focus();
      }
      return;
    }
    const saved = saveLead(values, lead);
    const given =
      saved.actualId === null
        ? ''
        : ` ${saved.service} number ${formatServiceNumber(saved.branch, saved.actualId)}.`;
    notify(`${saved.customerName} saved as ${saved.leadId}.${given}`);
    // The page to go back to may have the old ID in its address
    navigate(lead ? back.replace(lead.leadId, saved.leadId) : back);
  };

  return (
    <>
      <div className="page-title">
        <h1>
          {lead ? lead.customerName : client ? `New visit for ${client.leads[0].customerName}` : 'Add lead'}
        </h1>
        <p>
          {lead
            ? `${lead.leadId}. Last changed ${formatDate(lead.lastUpdated)}`
            : client
              ? 'Their details are filled in from earlier. Choose the source and service.'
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
          {/* The order of the Google Form the studio used before */}
          <Card id={SECTIONS.enquiry.id} title={SECTIONS.enquiry.title}>
            <div className="form-grid">
              <TextField label="Date" type="date" max={today} required {...text('date')} />
              {me.branch === 'All' ? (
                <SelectField label="Branch" options={BRANCHES} required {...text('branch')} />
              ) : (
                <TextField label="Branch" readOnly {...text('branch')} />
              )}
              <TextField label="Executive" readOnly {...text('executive')} />
              <TextField label="Customer name" required {...text('customerName')} />
              <TextField
                label="Mobile"
                type="tel"
                required
                hint={alsoOn(sameMobile)}
                {...text('mobile')}
              />
              <CheckboxField label="WhatsApp is the same number" {...check('whatsappSame')} />
              {!values.whatsappSame && (
                <TextField label="WhatsApp" type="tel" required {...text('whatsapp')} />
              )}
              <TextField label="City" {...text('city')} />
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
                  <ShowHideButton
                    what="Aadhaar number"
                    shown={showAadhaar}
                    onToggle={() => setShowAadhaar(!showAadhaar)}
                  />
                }
              />
              <CheckboxField label="Customer came directly to the studio" {...check('directVisit')} />
              <div className="span-all">
                <ChoiceField
                  label="Source"
                  hint={values.directVisit ? 'Ask where they heard about the studio' : undefined}
                  options={SOURCES}
                  required
                  renderOption={sourceName}
                  {...text('source')}
                />
              </div>
              <div className="span-all">
                <ChoiceField
                  label="Service"
                  options={SERVICES}
                  required
                  {...text('service')}
                  onChange={(event) => chooseService(event.target.value)}
                />
              </div>
              {earlierRemoval && (
                <p className="span-all callout">
                  This customer already has a removal on {earlierRemoval.leadId}.{' '}
                  <LeadLink lead={earlierRemoval} page="view">
                    Add the next set there
                  </LeadLink>
                </p>
              )}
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
              {/* Once booked, the calculator below asks for the size and the total replaces the budget */}
              {show.tattoo && !show.booked && (
                <SelectField
                  label="Tattoo size"
                  options={withSaved(TATTOO_SIZES, values.size)}
                  placeholder="Not set"
                  {...text('size')}
                />
              )}
              {show.tattoo && (
                <TextField label="Body placement" {...text('bodyPlacement')} />
              )}
              {show.wishes && !show.booked && (
                <TextField label="Budget (₹)" inputMode="decimal" {...text('budget')} />
              )}
              {show.wishes && (
                <TextField
                  label="Preferred appointment date"
                  hint="Only a wish. The advance books the appointment"
                  type="date"
                  min={values.date}
                  {...text('preferredDate')}
                />
              )}
              <SelectField
                label="Preferred artist"
                hint="They see this customer in their login once the advance is paid"
                options={artistChoices(users, formBranch, values.artist)}
                placeholder="Not set"
                {...text('artist')}
              />
              {show.wishes && !show.booked && (
                <div>
                  <TextField
                    label="Follow-up date"
                    type="date"
                    min={values.date}
                    {...text('followUpDate')}
                  />
                  <QuickDates onPick={(date) => change('followUpDate', date)} />
                </div>
              )}
              <div className="span-all">
                <TextAreaField label="Remarks" {...text('remarks')} />
              </div>
            </div>
          </Card>

          <Card id={SECTIONS.booking.id} title={SECTIONS.booking.title}>
            <div className="form-grid">
              <div className="span-all stages">
                <ChoiceField
                  label="Booking status"
                  hint={
                    stage === 'Booked' && show.finished
                      ? 'The work is done but a balance is left. Choose Completed once it is paid'
                      : undefined
                  }
                  options={STAGES}
                  required
                  name="bookingStatus"
                  value={stage}
                  error={errors.bookingStatus}
                  onChange={(event) => chooseStage(event.target.value)}
                  className="choice stage"
                  renderOption={(option) => (
                    <>
                      {option}
                      <small>{STAGE_NOTES[option]}</small>
                    </>
                  )}
                />
              </div>
              {/* A new lead starts as New, and Log call moves it on */}
              {lead && stage === 'Open enquiry' && (
                <SelectField label="Call status" options={CALL_STATUSES} {...text('leadStatus')} />
              )}
            </div>
            {show.booked && (
              <section className="form-section" aria-labelledby="payment-title">
                <h3 id="payment-title">Price and payment</h3>
                <div className="form-grid">
                  {/* The bill has its own calculator, so here the price is only shown after that */}
                  {withCalculator && (
                    <PriceCalculator
                      service={service}
                      choice={choice}
                      onChange={(next) => {
                        if (service !== 'Tattoo') return setPriceChoice(next);
                        change('tattooType', next.kind);
                        change('size', next.size);
                      }}
                      onPrice={(amount) => change('actualBudget', String(amount))}
                    />
                  )}
                  {/* Never an empty space: it says what is missing, or why there is no price */}
                  {!withCalculator && !lead?.bill && (
                    <fieldset className="calculator">
                      <legend>Price calculator</legend>
                      {service ? (
                        <p className="muted">
                          {service} is not on the price list. Type the total amount below.
                        </p>
                      ) : (
                        <>
                          <p className="muted">Choose the service to work out the price.</p>
                          <div className="choice-list">
                            {PRICED_SERVICES.map((item) => (
                              <Button
                                key={item}
                                className="button-secondary button-small"
                                onClick={() => chooseService(item)}
                              >
                                {item}
                              </Button>
                            ))}
                          </div>
                        </>
                      )}
                    </fieldset>
                  )}
                  <TextField
                    label="Total amount (₹)"
                    hint={lead?.bill ? 'Change it on the bill' : 'Final amount told to the customer'}
                    inputMode="decimal"
                    required
                    readOnly={Boolean(lead?.bill)}
                    {...text('actualBudget')}
                  />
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
                  {(needsDay || values.bookingConfirmedDate !== values.date) && (
                    <TextField
                      label="Booked on"
                      hint="The day the advance was paid"
                      type="date"
                      min={values.date}
                      max={today}
                      required
                      {...text('bookingConfirmedDate')}
                    />
                  )}
                </div>
              </section>
            )}
            {show.booked && !show.finished && needsDay && (
              <section className="form-section" aria-labelledby="appointment-title">
                <h3 id="appointment-title">Appointment</h3>
                <AppointmentField
                  hint="The day the customer will come"
                  branch={formBranch}
                  leadId={lead?.leadId}
                  min={values.date}
                  onPick={(date) => change('appointmentDate', date)}
                  time={values.appointmentTime}
                  onTime={(time) => change('appointmentTime', time)}
                  {...text('appointmentDate')}
                />
              </section>
            )}
            {show.finished && (
              <section className="form-section" aria-labelledby="completion-title">
                <h3 id="completion-title">Completion</h3>
                <div className="form-grid">
                  {needsDay && (
                    <>
                      <TextField
                        label="Appointment date"
                        type="date"
                        min={values.date}
                        {...text('appointmentDate')}
                      />
                      <TextField
                        label="Appointment time"
                        type="time"
                        step={900}
                        {...text('appointmentTime')}
                      />
                    </>
                  )}
                  <TextField
                    label="Work completed"
                    type="date"
                    min={values.date}
                    max={today}
                    required
                    {...text('bookingCompletedDate')}
                  />
                  <RatingField label="Star rating" {...text('starRating')} />
                </div>
              </section>
            )}
          </Card>

          {show.tattooDetails && (
            <Card
              id={SECTIONS.tattoo.id}
              title={SECTIONS.tattoo.title}
              description={tattooNumber}
            >
              <div className="form-grid">
                {lead?.bill && (
                  <>
                    <SelectField
                      label="Tattoo style"
                      options={withSaved(TATTOO_STYLES, values.tattooType)}
                      placeholder="Not set"
                      {...text('tattooType')}
                    />
                    <SelectField
                      label="Tattoo size"
                      options={withSaved(TATTOO_SIZES, values.size)}
                      placeholder="Not set"
                      {...text('size')}
                    />
                  </>
                )}
                <SelectField
                  label="Tattoo artist"
                  options={artistChoices(users, formBranch, values.tattooArtist || values.artist)}
                  placeholder="Not set"
                  {...text('tattooArtist')}
                  value={values.tattooArtist || values.artist}
                />
                {(needsDay || values.tattooDate) && (
                  <TextField
                    label="Tattoo date"
                    type="date"
                    {...text('tattooDate')}
                    value={values.tattooDate || values.bookingCompletedDate}
                  />
                )}
                <div className="span-all">
                  <TextAreaField label="Design description" {...text('designDescription')} />
                </div>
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
