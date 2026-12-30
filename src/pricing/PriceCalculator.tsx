import type { CSSProperties } from 'react';
import { SelectField } from '../components/SelectField';
import { useCountUp } from '../motion/useCountUp';
import type { Service } from '../types/lead';
import { formatRupees } from '../utils/money';
import { inchesOf, LARGEST, PRICE_LISTS, priceOf, withSaved, type PriceChoice } from './prices';

interface PriceCalculatorProps {
  service: Service;
  choice: PriceChoice;
  onChange: (choice: PriceChoice) => void;
  /** Called with the price as soon as enough is chosen. */
  onPrice: (amount: number) => void;
}

/** The price counts up or down to its new amount. Screen readers hear only the final one. */
function Amount({ amount }: { amount: number }) {
  return <strong aria-hidden="true">{formatRupees(useCountUp(amount))}</strong>;
}

/** A ruler that fills up to the chosen size. It only illustrates the Size dropdown. */
function Ruler({ size }: { size: string }) {
  const length = inchesOf(size);
  const scale = length > 12 ? LARGEST : 12;
  const style = { '--inches': length, '--scale': scale } as CSSProperties;
  return (
    <div className="ruler" style={style} aria-hidden="true">
      <div className="ruler-fill" />
      {length > 0 && <span className="ruler-mark">{length} in</span>}
    </div>
  );
}

/** Works out the total from the studio's price list. Shows nothing for services without prices.
    Only for places where the price can still change: the booking before its bill, and the bill. */
export function PriceCalculator({ service, choice, onChange, onPrice }: PriceCalculatorProps) {
  const list = PRICE_LISTS[service];
  if (!list) return null;
  const price = priceOf(service, choice);
  const choose = (next: PriceChoice) => {
    onChange(next);
    const found = priceOf(service, next);
    if (found) onPrice(found.amount);
  };

  return (
    <fieldset className={price ? 'calculator calculator-ready' : 'calculator'}>
      <legend>Price calculator</legend>
      <div className="calculator-fields">
        {list.kindLabel && (
          <SelectField
            label={list.kindLabel}
            options={withSaved(list.kinds, choice.kind)}
            placeholder="Choose"
            value={choice.kind}
            onChange={(event) => choose({ ...choice, kind: event.target.value })}
          />
        )}
        {list.sizes.length > 0 && (
          <SelectField
            label="Size"
            options={withSaved(list.sizes, choice.size)}
            placeholder="Choose"
            value={choice.size}
            onChange={(event) => choose({ ...choice, size: event.target.value })}
          />
        )}
      </div>
      {inchesOf(choice.size) > 0 && <Ruler size={choice.size} />}
        <p className="calculator-result" aria-live="polite">
          {price ? (
            <>
              <Amount amount={price.amount} />
              {/* The key starts the animation again for every new price */}
              <span key={price.working} className="calculator-working">
                <span className="sr-only">{formatRupees(price.amount)}: </span>
                {price.working}
              </span>
            </>
          ) : (
            <span className="muted">Choose above and the amount is filled in.</span>
          )}
        </p>
      {list.note && <p className="muted">{list.note}</p>}
    </fieldset>
  );
}
