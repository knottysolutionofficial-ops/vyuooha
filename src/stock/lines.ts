import { fullName, tidy, type Product, type StockLine } from './stock';

/** One row while it is typed. */
export interface LineDraft {
  key: number;
  /** The full name of the product, as in the list */
  product: string;
  quantity: string;
  /** The quantity is in full boxes */
  boxes: boolean;
  cost: string;
}

let lastKey = 0;
export const emptyLine = (): LineDraft => ({ key: ++lastKey, product: '', quantity: '', boxes: false, cost: '' });

export function draftsOf(lines: readonly StockLine[], products: readonly Product[]): LineDraft[] {
  return lines.flatMap(({ productId, quantity, cost }) => {
    const product = products.find(({ id }) => id === productId);
    if (!product) return [];
    return [{
      ...emptyLine(),
      product: fullName(product),
      quantity: String(Math.abs(quantity)),
      cost: cost === undefined ? '' : String(cost),
    }];
  });
}

/** A typed amount with up to 2 decimals. Null when it is not one. */
export function amountFrom(text: string): number | null {
  return /^\d{1,7}(\.\d{1,2})?$/.test(text.trim()) ? Number(text) : null;
}

export interface LineErrors {
  product?: string;
  quantity?: string;
  cost?: string;
}

const isBlank = ({ product, quantity, cost }: LineDraft) => !product && !quantity.trim() && !cost.trim();

/** The rows as stock lines. Rows left empty are skipped. `ok` is false while any row has a mistake. */
export function readLines(drafts: readonly LineDraft[], products: readonly Product[], withCost = false) {
  const errors = new Map<number, LineErrors>();
  const lines: StockLine[] = [];
  for (const draft of drafts) {
    if (isBlank(draft)) continue;
    const product = products.find((item) => fullName(item) === draft.product);
    const quantity = amountFrom(draft.quantity);
    const cost = draft.cost.trim() ? amountFrom(draft.cost) : undefined;
    const mistake: LineErrors = {
      ...(product ? {} : { product: 'Choose a product' }),
      ...(quantity ? {} : { quantity: 'Enter a number' }),
      ...(withCost && cost === null ? { cost: 'Enter rupees' } : {}),
    };
    if (!product || !quantity || cost === null) errors.set(draft.key, mistake);
    else
      lines.push({
        productId: product.id,
        quantity: tidy(draft.boxes && product.packSize ? quantity * product.packSize : quantity),
        ...(withCost && cost !== undefined ? { cost } : {}),
      });
  }
  return { lines, errors, ok: errors.size === 0 };
}
