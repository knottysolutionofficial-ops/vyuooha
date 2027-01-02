/** How full the stock is: full at three times the warning number, and red from that number down. The number
    itself stands beside it. */
export function StockBar({ have, lowAt }: { have: number; lowAt: number }) {
  const full = Math.max(lowAt, 1) * 3;
  const share = Math.min(Math.max(have / full, 0), 1);
  return (
    <span className={have <= lowAt ? 'stock-bar stock-bar-low' : 'stock-bar'} aria-hidden="true">
      <span style={{ width: `${share * 100}%` }} />
    </span>
  );
}
