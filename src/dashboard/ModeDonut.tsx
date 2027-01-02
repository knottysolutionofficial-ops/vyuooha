import { Cell, Pie, PieChart } from 'recharts';
import { prefersReducedMotion } from '../motion/reducedMotion';

const COLORS = [
  'var(--color-brand)',
  'var(--color-ink)',
  'var(--color-chart)',
  'var(--color-chart-soft)',
] as const;

/** The modes of payment as parts of a ring. The amounts stand beside it. */
export function ModeDonut({ modes }: { modes: readonly { method: string; amount: number }[] }) {
  if (modes.every(({ amount }) => amount === 0)) return null;
  const color = (index: number) => COLORS[index % COLORS.length] ?? COLORS[0];
  return (
    <div className="donut" aria-hidden="true">
      <PieChart width={150} height={150} accessibilityLayer={false}>
        <Pie
          data={modes.map((mode) => ({ ...mode }))}
          dataKey="amount"
          nameKey="method"
          innerRadius={46}
          outerRadius={72}
          stroke="var(--color-surface)"
          strokeWidth={2}
          isAnimationActive={!prefersReducedMotion()}
        >
          {modes.map(({ method }, index) => (
            <Cell key={method} fill={color(index)} />
          ))}
        </Pie>
      </PieChart>
      <ul className="legend">
        {modes.map(({ method }, index) => (
          <li key={method}>
            <span style={{ background: color(index) }} />
            {method}
          </li>
        ))}
      </ul>
    </div>
  );
}
