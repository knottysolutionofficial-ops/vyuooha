import { useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
import { SuggestField } from '../components/SuggestField';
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
  stageOf,
  stagesFor,
  validateLeadForm,
  visibleSections,
  type LeadFormValues,
  type Stage,
} from '../leads/leadForm';
import { byAadhaar, byCity, byNameOrMobile, knownAs, personSuggestion } from '../clients/findCustomer';
import { clientTypeOf, groupPeople, personOf, type Person } from '../clients/people';
import { LeadLink } from '../leads/LeadCells';
import { LeadNotFound, useBackPath } from '../leads/LeadRoute';
import { FollowUpDates } from '../leads/FollowUpDates';
import { LeadSummary } from '../leads/LeadSummary';
import { useLeads } from '../leads/LeadsContext';
import { CALL_STATUSES, followUpDatesOf, isCallStatus } from '../leads/workflow';
import { CITIES } from '../data/cities';
import { EXECUTIVE_IN } from '../data/staff';
import { PriceCalculator } from '../pricing/PriceCalculator';
import { PRICE_LISTS, PRICED_SERVICES, priceOf, TATTOO_SIZES } from '../pricing/prices';
import { SizeField } from '../pricing/SizeField';
import { isRemoval } from '../removals/sittings';
import {
  BRANCHES,
  CLIENT_TYPES,
  OCCUPATIONS,
  PAYMENT_METHODS,
  SERVICES,
  SETS,
  SOURCES,
  type Branch,
  type Lead,
} from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { filterByBranch, formatServiceNumber } from '../utils/leads';
import { formatRupees } from '../utils/money';

type TextName = {
  [K in keyof LeadFormValues]: LeadFormValues[K] extends string ? K : never;
}[keyof LeadFormValues];
type CheckName = Exclude<keyof LeadFormValues, TextName>;

/** The form is filled in one step at a time. Each step lists the fields that can be wrong in it. */
const STEPS = [
  {
    id: 'customer',
    title: 'Customer',
    fields: ['date', 'executive', 'customerName', 'mobile', 'whatsapp', 'aadhaarNumber', 'source'],
  },
  { id: 'service', title: 'Service', fields: ['service', 'set', 'budget'] },
  {
    id: 'booking',
    title: 'Booking and payment',
    fields: [
      'bookingStatus',
      'followUpDate',
      'actualBudget',
      'paymentAmount',
      'bookingConfirmedDate',
      'appointmentDate',
      'bookingCompletedDate',
    ],
  },
] as const satisfies readonly {
  id: string;
  title: string;
  fields: readonly (keyof LeadFormValues)[];
}[];
const LAST = STEPS.length - 1;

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

  // /leads/new?client=CBE-TAT-0001 books the customer of that lead again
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
  const { leads, saveLead } = useLeads();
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
    const saved = { ...leadToForm(lead), clientType: clientTypeOf(leads, lead) };
    return params.has('complete') ? changeField(saved, 'bookingStatus', 'Completed', today) : saved;
  });
  const linkState = useLocation().state as { section?: string } | null;
  // Links such as Complete open the booking at once
  const [step, setStep] = useState(() =>
    linkState?.section === 'booking' || params.has('complete') ? LAST : 0,
  );
  /** Steps someone has tried to leave. Their errors show, and then update while typing. */
  const [tried, setTried] = useState<readonly number[]>([]);
  const form = useRef<HTMLFormElement>(null);
  /** The calculator's choice for services other than tattoos, which keep theirs in the tattoo details. */
  const [priceChoice, setPriceChoice] = useState({ kind: '', size: '' });
  /** Not part of the lead: only for finding an existing client. */
  const [find, setFind] = useState('');
  // A saved number stays hidden until someone asks for it
  const [showAadhaar, setShowAadhaar] = useState(!values.aadhaarNumber);

  const problems = validateLeadForm(values, today, lead?.bill);
  const wrongIn = (index: number) => STEPS[index]?.fields.filter((name) => problems[name]) ?? [];
  const errors = Object.fromEntries(
    tried.flatMap(wrongIn).map((name) => [name, problems[name]]),
  ) as typeof problems;
  const show = visibleSections(values);
  const due = paymentNeeded(values, lead?.bill ?? null);

  const service = SERVICES.find((item) => item === values.service);
  const formBranch = BRANCHES.find((item) => item === values.branch) ?? 'Coimbatore';

  // The same person often enquires again, so this is a note and not an error.
  const digits = mobileDigits(values.mobile);
  const aadhaar = aadhaarDigits(values.aadhaarNumber);
  const others = filterByBranch(leads, me.branch).filter((item) => item.leadId !== lead?.leadId);
  const sameMobile = others.filter((item) => digits && mobileDigits(item.mobile) === digits);
  const sameAadhaar = others.filter(
    (item) => aadhaar.length === 12 && item.aadhaarNumber === aadhaar,
  );
  const cities = [...new Set([...others.map(({ city }) => city ?? ''), ...CITIES])].filter(Boolean).sort();
  /** Only a logged call moves a date that was already set. The MD and managers can correct it. */
  const dateLocked = Boolean(lead?.followUpDate) && me.branch !== 'All';
  const history = others.filter((item) => sameMobile.includes(item) || sameAadhaar.includes(item));
  const people = groupPeople(others);
  const personAt = (key: string) => people.find((person) => person.key === key);
  const onMobile = lead
    ? []
    : people.filter(
        (person) =>
          person.leads.some((item) => sameMobile.includes(item)) &&
          // Nothing to offer once their details are in
          (values.clientType !== 'Existing client' ||
            person.leads.every((item) => item.customerName !== values.customerName.trim())),
      );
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

  /** Fills in the rest of a customer who is already in the CRM. What was typed stays. */
  const pickCustomer = (person: Person | undefined) =>
    person &&
    setValues((current) => {
      const [known] = person.leads;
      const saved = returningCustomer(person.leads);
      return {
        ...current,
        clientType: 'Existing client',
        aadhaarNumber: saved.aadhaarNumber ?? current.aadhaarNumber,
        customerName: current.customerName || known.customerName,
        ...(current.mobile
          ? {}
          : {
              mobile: known.mobile,
              whatsappSame: saved.whatsappSame ?? true,
              whatsapp: saved.whatsapp ?? '',
            }),
        city: current.city || (saved.city ?? ''),
        occupation: current.occupation || (saved.occupation ?? ''),
      };
    });

  /** Chosen by name, so all of their details replace what was there. */
  const pickExisting = (key: string) => {
    const person = personAt(key);
    if (!person) return;
    setValues((current) => ({ ...current, ...returningCustomer(person.leads) }));
    setFind('');
  };

  /** Opens a step, but stops at the first one before it that still has something wrong. */
  const goTo = (target: number) => {
    const passed = STEPS.map((_, index) => index).filter((index) => index < target);
    const wrong = passed.find((index) => wrongIn(index).length > 0);
    const next = wrong ?? target;
    // The step has to be on screen before anything in it can be focused
    flushSync(() => {
      setTried((now) => [...new Set([...now, ...passed.filter((index) => index <= next)])]);
      setStep(next);
    });
    const [firstError] = wrong === undefined ? [] : wrongIn(wrong);
    const control = firstError ? form.current?.elements.namedItem(firstError) : null;
    // A group of radio buttons comes back as a list
    const field = control instanceof RadioNodeList ? control[0] : control;
    if (field instanceof HTMLElement) field.focus();
    else document.getElementById(STEPS[next]?.id ?? '')?.focus();
    return wrong === undefined;
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Enter in a new lead goes on to the next step, like the Next button
    if (!lead && step < LAST) {
      goTo(step + 1);
      return;
    }
    if (STEPS.some((_, index) => wrongIn(index).length > 0)) {
      goTo(STEPS.length);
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
          {lead ? lead.customerName : client ? `Book again for ${client.leads[0].customerName}` : 'Add lead'}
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
          problems={problems}
          history={history}
          bill={lead?.bill ?? null}
        />
        <form ref={form} className="lead-form" onSubmit={handleSubmit} noValidate autoComplete="off">
          <nav aria-label="Form steps">
            <ol className="steps">
              {STEPS.map(({ id, title }, index) => {
                const wrong = wrongIn(index).length;
                const toFix = tried.includes(index) && wrong > 0;
                const done = wrong === 0 && (lead !== undefined || index < step || tried.includes(index));
                return (
                  <li key={id} className={done ? 'step-done' : undefined}>
                    <button
                      type="button"
                      aria-current={index === step ? 'step' : undefined}
                      onClick={() => goTo(index)}
                    >
                      <span className="step-number" aria-hidden="true">
                        {done && index !== step ? '✓' : index + 1}
                      </span>
                      {title}
                      {toFix && <span className="to-fix">{wrong} to fix</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div id="customer" tabIndex={-1} hidden={step !== 0}>
            <Card title="Customer">
              <div className="form-grid">
                <div className="span-all">
                  <ChoiceField
                    label="Client type"
                    options={CLIENT_TYPES}
                    required
                    {...text('clientType')}
                  />
                </div>
                {!lead && values.clientType === 'Existing client' && (
                  <div className="span-all">
                    <SuggestField
                      label="Find existing client"
                      type="search"
                      placeholder="Type a name or mobile number"
                      hint="Choose them to fill in their details. Not listed? Type the details below"
                      value={find}
                      onChange={(event) => setFind(event.target.value)}
                      suggestions={byNameOrMobile(others, find).map((person) => personSuggestion(person))}
                      onPick={pickExisting}
                    />
                  </div>
                )}
                <TextField label="Date" type="date" max={today} required {...text('date')} />
                {/* An admin's branch and name come from the login and are already at the top */}
                {me.branch === 'All' ? (
                  <>
                    <SelectField label="Branch" options={BRANCHES} required {...text('branch')} />
                    <TextField label="Executive" readOnly {...text('executive')} />
                  </>
                ) : (
                  errors.executive && <p className="span-all field-error">{errors.executive}</p>
                )}
                <TextField label="Customer name" required {...text('customerName')} />
                <TextField
                  label="Mobile"
                  type="tel"
                  required
                  hint={alsoOn(sameMobile)}
                  {...text('mobile')}
                />
                {onMobile.map((person) => (
                  <p key={person.key} className="span-all callout callout-action">
                    <span>
                      This mobile belongs to {person.leads[0].customerName}. {knownAs(person)}.
                    </span>
                    <Button
                      className="button-secondary button-small"
                      onClick={() => pickExisting(person.key)}
                    >
                      Use their details
                    </Button>
                  </p>
                ))}
                <CheckboxField label="WhatsApp is the same number" {...check('whatsappSame')} />
                {!values.whatsappSame && (
                  <TextField label="WhatsApp" type="tel" required {...text('whatsapp')} />
                )}
                <SuggestField
                  label="City"
                  {...text('city')}
                  suggestions={byCity(cities, values.city).map((city) => ({ key: city, content: city }))}
                  onPick={(city) => change('city', city)}
                />
                <SelectField
                  label="Occupation"
                  options={OCCUPATIONS}
                  placeholder="Not set"
                  {...text('occupation')}
                />
                <SuggestField
                  label="Aadhaar number"
                  inputMode="numeric"
                  maxLength={14}
                  hint={alsoOn(sameAadhaar) ?? '12 digits. Existing clients are listed after 4'}
                  className={showAadhaar ? undefined : 'concealed'}
                  {...text('aadhaarNumber')}
                  action={
                    <ShowHideButton
                      what="Aadhaar number"
                      shown={showAadhaar}
                      onToggle={() => setShowAadhaar(!showAadhaar)}
                    />
                  }
                  suggestions={byAadhaar(others, values.aadhaarNumber).map((person) =>
                    personSuggestion(person, true),
                  )}
                  onPick={(key) => pickCustomer(personAt(key))}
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
              </div>
            </Card>
          </div>

          <div id="service" tabIndex={-1} hidden={step !== 1}>
            <Card title="Service">
              <div className="form-grid">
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
                {/* While booking, the calculator below asks for the size and the total replaces the budget */}
                {show.tattoo && (!show.booked || lead?.bill) && (
                  <SizeField
                    label="Tattoo size"
                    sizes={TATTOO_SIZES}
                    placeholder="Not set"
                    value={values.size}
                    error={errors.size}
                    onChange={(size) => change('size', size)}
                  />
                )}
                {show.tattoo && (
                  <TextField label="Body placement" {...text('bodyPlacement')} />
                )}
                {show.wishes && !show.booked && (
                  <TextField label="Budget (₹)" inputMode="decimal" {...text('budget')} />
                )}
                <SelectField
                  label="Preferred artist"
                  hint="They see this customer in their login once the advance is paid"
                  options={artistChoices(users, formBranch, values.tattooArtist || values.artist)}
                  placeholder="Not set"
                  {...text('artist')}
                  value={values.tattooArtist || values.artist}
                />
                <div className="span-all">
                  <TextAreaField label="Remarks" {...text('remarks')} />
                </div>
              </div>
            </Card>
          </div>

          <div id="booking" tabIndex={-1} hidden={step !== LAST}>
            <Card title="Booking and payment">
              <div className="form-grid">
                <div className="span-all stages">
                  <ChoiceField
                    label="Booking status"
                    hint={
                      stage === 'Booked' && show.finished
                        ? 'The work is done but a balance is left. Choose Completed once it is paid'
                        : undefined
                    }
                    options={stagesFor(values)}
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
                {lead && !values.directVisit && stage === 'Open enquiry' && me.branch === 'All' && (
                  <SelectField label="Call status" options={CALL_STATUSES} {...text('leadStatus')} />
                )}
                {show.wishes &&
                  !show.booked &&
                  (dateLocked ? (
                    <TextField
                      label="Follow-up date"
                      type="date"
                      readOnly
                      hint="Use Log call to change this date"
                      {...text('followUpDate')}
                    />
                  ) : (
                    <div>
                      <TextField
                        label="Follow-up date"
                        type="date"
                        min={values.date}
                        hint={
                          lead?.followUpDate
                            ? 'A new date is added to the list. Earlier dates stay'
                            : 'Left empty, the lead is listed to call today'
                        }
                        {...text('followUpDate')}
                      />
                      <QuickDates onPick={(date) => change('followUpDate', date)} />
                    </div>
                  ))}
                {show.wishes && !show.booked && lead && followUpDatesOf(lead).length > 0 && (
                  <dl className="facts">
                    <div>
                      <dt>All follow-up dates</dt>
                      <dd>
                        <FollowUpDates lead={lead} />
                      </dd>
                    </div>
                  </dl>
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
          </div>

          <div className="form-actions">
            <Link to={back} className="button button-secondary">
              Cancel
            </Link>
            {step > 0 && (
              <Button className="button-secondary" onClick={() => goTo(step - 1)}>
                Back
              </Button>
            )}
            {step < LAST && (
              <Button
                key="next"
                className={lead ? 'button-secondary' : ''}
                type={lead ? 'button' : 'submit'}
                onClick={lead ? () => goTo(step + 1) : undefined}
              >
                Next
              </Button>
            )}
            {(lead || step === LAST) && (
              <Button
                key="save"
                type="submit"
                // The second half of a double click on Next must not save
                onClick={(event) => event.detail > 1 && event.preventDefault()}
              >
                Save lead
              </Button>
            )}
          </div>
        </form>
      </div>
    </>
  );
}
