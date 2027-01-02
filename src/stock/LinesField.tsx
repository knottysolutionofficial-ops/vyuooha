import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { emptyLine, type LineDraft, type LineErrors } from './lines';
import { countText, fullName, type Product } from './stock';

interface LinesFieldProps {
  label: string;
  drafts: readonly LineDraft[];
  onChange: (drafts: LineDraft[]) => void;
  /** What can be chosen */
  products: readonly Product[];
  /** How many there are now, to show under each row */
  stock?: ReadonlyMap<string, number>;
  /** Empty until someone tried to save */
  errors: ReadonlyMap<number, LineErrors>;
  /** For a purchase: the price of each row, and counting in full boxes */
  buying?: boolean;
  addLabel?: string;
}

/** Rows of a product and how many, as many as needed. */
export function LinesField({
  label,
  drafts,
  onChange,
  products,
  stock,
  errors,
  buying = false,
  addLabel = 'Add another product',
}: LinesFieldProps) {
  const change = (key: number, patch: Partial<LineDraft>) =>
    onChange(drafts.map((draft) => (draft.key === key ? { ...draft, ...patch } : draft)));
  const names = products.map(fullName).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

  return (
    <div role="group" aria-label={label} className="stock-lines">
      {drafts.map((draft, index) => {
        const product = products.find((item) => fullName(item) === draft.product);
        const error = errors.get(draft.key);
        const have = product && stock?.get(product.id);
        return (
          <div key={draft.key} className={buying ? 'stock-line stock-line-buying' : 'stock-line'}>
            <SelectField
              label="Product"
              placeholder="Choose"
              options={names}
              value={draft.product}
              onChange={(event) => change(draft.key, { product: event.target.value, boxes: false })}
              error={error?.product}
              hint={product && stock ? `${have === undefined ? 'Not counted yet' : `${countText(have, product.unit)} in stock`}` : undefined}
            />
            <TextField
              label={draft.boxes ? 'Boxes' : 'Quantity'}
              inputMode="decimal"
              value={draft.quantity}
              onChange={(event) => change(draft.key, { quantity: event.target.value })}
              error={error?.quantity}
              hint={
                draft.boxes && product?.packSize
                  ? `${product.packSize} in a box`
                  : product && !product.packSize
                    ? product.unit
                    : undefined
              }
            />
            {buying && product?.packSize && (
              <SelectField
                label="Count in"
                options={[product.unit, 'full box']}
                value={draft.boxes ? 'full box' : product.unit}
                onChange={(event) => change(draft.key, { boxes: event.target.value === 'full box' })}
              />
            )}
            {buying && (
              <TextField
                label="Price of this row (₹)"
                inputMode="decimal"
                value={draft.cost}
                onChange={(event) => change(draft.key, { cost: event.target.value })}
                error={error?.cost}
              />
            )}
            <button
              type="button"
              className="icon-button stock-line-remove"
              aria-label={`Remove row ${index + 1}${draft.product ? `, ${draft.product}` : ''}`}
              onClick={() => onChange(drafts.filter(({ key }) => key !== draft.key))}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        );
      })}
      <div>
        <Button className="button-secondary button-small" onClick={() => onChange([...drafts, emptyLine()])}>
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
