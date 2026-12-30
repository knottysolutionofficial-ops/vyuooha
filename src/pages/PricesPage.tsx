import { useState, type FormEvent } from 'react';
import { can } from '../auth/access';
import { useSignedInUser } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ChoiceField } from '../components/ChoiceField';
import { TextField } from '../components/TextField';
import { useNotify } from '../layout/NoticeContext';
import { parseAmount } from '../leads/leadForm';
import { PriceCalculator } from '../pricing/PriceCalculator';
import {
  loadPriceList,
  PRICED_SERVICES,
  RATES,
  savePriceList,
  type Prices,
  type RateId,
  type SavedPrices,
} from '../pricing/prices';
import type { Service } from '../types/lead';
import { formatDate, toIsoDate } from '../utils/dates';
import { formatRupees } from '../utils/money';

const NO_CHOICE = { kind: '', size: '' };

/** The calculator on its own for a quick answer, beside the price list. The MD and managers change the prices here. */
export function PricesPage() {
  const me = useSignedInUser();
  const notify = useNotify();
  const [saved, setSaved] = useState(loadPriceList);
  const [editing, setEditing] = useState(false);
  const [service, setService] = useState<Service>('Tattoo');
  const [choice, setChoice] = useState(NO_CHOICE);

  const store = (next: SavedPrices) => {
    savePriceList(next);
    setSaved(next);
  };

  return (
    <>
      <div className="page-title">
        <h1>Price calculator</h1>
        <p>For quick reference. Nothing here is saved to a customer.</p>
      </div>
      <div className="charts prices-layout">
        <Card title="Work out a price">
          <div className="price-tool">
            <ChoiceField
              label="Service"
              name="service"
              options={PRICED_SERVICES}
              value={service}
              required
              onChange={(event) => {
                setService(PRICED_SERVICES.find((item) => item === event.target.value) ?? 'Tattoo');
                setChoice(NO_CHOICE);
              }}
            />
            <PriceCalculator service={service} choice={choice} onChange={setChoice} onPrice={() => {}} />
          </div>
        </Card>
        {editing ? (
          <PriceForm
            prices={saved.prices}
            onCancel={() => setEditing(false)}
            onSave={(prices) => {
              store({ prices, changedBy: me.name, changedOn: toIsoDate(new Date()) });
              setEditing(false);
              notify('Prices updated. New bookings and bills use them.', () => store(saved));
            }}
          />
        ) : (
          <Card
            title="Price list"
            description={
              saved.changedOn
                ? `Changed ${formatDate(saved.changedOn)} by ${saved.changedBy}`
                : 'Same for both branches'
            }
          >
            {PRICED_SERVICES.map((group) => (
              <section key={group} className="price-group" aria-label={`${group} prices`}>
                <h3>{group}</h3>
                <dl>
                  {RATES.filter((rate) => rate.service === group).map((rate) => (
                    <div key={rate.id}>
                      <dt>{rate.label}</dt>
                      <dd>
                        {formatRupees(saved.prices[rate.id])}
                        {rate.perInch && <span className="muted"> per inch</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            {can(me, 'manage') && (
              <Button className="button-secondary button-small" onClick={() => setEditing(true)}>
                Change prices
              </Button>
            )}
          </Card>
        )}
      </div>
    </>
  );
}

interface PriceFormProps {
  prices: Prices;
  onSave: (prices: Prices) => void;
  onCancel: () => void;
}

function PriceForm({ prices, onSave, onCancel }: PriceFormProps) {
  const [texts, setTexts] = useState(
    () => Object.fromEntries(RATES.map(({ id }) => [id, String(prices[id])])) as Record<RateId, string>,
  );
  const [submitted, setSubmitted] = useState(false);
  // No minimum and no extra for colour are fine. Work for nothing is a typing mistake
  const valid = (id: RateId) => {
    const amount = parseAmount(texts[id]);
    return amount !== null && (amount > 0 || id === 'minimum' || id === 'colour');
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    const wrong = RATES.find(({ id }) => !valid(id));
    if (wrong) {
      const field = event.currentTarget.elements.namedItem(wrong.id);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    onSave(
      Object.fromEntries(RATES.map(({ id }) => [id, parseAmount(texts[id]) ?? 0])) as Prices,
    );
  };

  return (
    <Card title="Change prices" description="In rupees">
      <form onSubmit={handleSubmit} noValidate autoComplete="off">
        {PRICED_SERVICES.map((group) => (
          <section key={group} className="price-group" aria-label={`${group} prices`}>
            <h3>{group}</h3>
            <div className="form-grid">
              {RATES.filter((rate) => rate.service === group).map(({ id, label, perInch }) => (
                <TextField
                  key={id}
                  name={id}
                  label={perInch ? `${label}, per inch` : label}
                  inputMode="decimal"
                  required
                  value={texts[id]}
                  onChange={(event) => setTexts({ ...texts, [id]: event.target.value })}
                  error={submitted && !valid(id) ? 'Enter an amount in rupees, such as 400' : undefined}
                />
              ))}
            </div>
          </section>
        ))}
        <p className="muted">Bills and bookings already saved keep their old price.</p>
        <div className="dialog-actions">
          <Button className="button-secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">Save prices</Button>
        </div>
      </form>
    </Card>
  );
}
