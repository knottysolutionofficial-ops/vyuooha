import { countText, fullName, type StockLine } from './stock';
import { useStock } from './StockContext';

/** Gloves Medium: 2 pairs. What belongs to the free kit comes after it, on its own line. */
export function ItemsText({ lines }: { lines: readonly StockLine[] }) {
  const { products } = useStock();
  const text = (kit: boolean) =>
    lines
      .filter((line) => Boolean(line.kit) === kit)
      .flatMap(({ productId, quantity }) => {
        const product = products.find(({ id }) => id === productId);
        return product ? [`${fullName(product)}: ${countText(Math.abs(quantity), product.unit)}`] : [];
      })
      .join(', ');
  const work = text(false);
  const kit = text(true);
  if (!work && !kit) return <span className="muted">Nothing from the stock</span>;
  return (
    <div>
      {work}
      {kit && <span className="cell-note">Aftercare kit: {kit}</span>}
    </div>
  );
}
