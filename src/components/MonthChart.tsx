import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { prefersReducedMotion } from '../motion/reducedMotion';

interface Series {
  name: string;
  color: string;
  /** One number for each month, in the same order */
  values: readonly number[];
}

interface MonthChartProps {
  label: string;
  /** Or days, or any other steps. Each needs its own short name. */
  months: readonly { short: string; name: string }[];
  /** What one column stands for. */
  step?: string;
  series: readonly Series[];
  format?: (value: number) => string;
  /** For the side of the chart, where long numbers do not fit. */
  shortFormat?: (value: number) => string;
}

/** Columns month by month. One series has its numbers on top; more have a legend and a scale. */
export function MonthChart({
  label,
  months,
  step = 'Month',
  series,
  format = String,
  shortFormat = format,
}: MonthChartProps) {
  const compare = series.length > 1;
  const data = months.map(({ short, name }, index) => ({
    short,
    name,
    ...Object.fromEntries(series.map((item) => [item.name, item.values[index] ?? 0])),
  }));

  return (
    <>
      {compare && (
        <ul className="legend" aria-hidden="true">
          {series.map(({ name, color }) => (
            <li key={name}>
              <span style={{ background: color }} />
              {name}
            </li>
          ))}
        </ul>
      )}
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={data}
            margin={{ top: 24, right: 0, bottom: 0, left: 0 }}
            barGap={2}
            accessibilityLayer={false}
          >
            {compare && <CartesianGrid vertical={false} stroke="var(--color-line)" />}
            <XAxis
              dataKey="short"
              axisLine={{ stroke: 'var(--color-line)' }}
              tickLine={false}
              tick={{ fill: 'var(--color-ink)', fontSize: 13 }}
            />
            <YAxis
              hide={!compare}
              width={48}
              axisLine={false}
              tickLine={false}
              tickCount={4}
              allowDecimals={false}
              tickFormatter={shortFormat}
              tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: 'var(--color-page)' }}
              labelFormatter={(short) => data.find((item) => item.short === short)?.name ?? short}
              formatter={(value) => format(Number(value))}
              contentStyle={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-line)',
                borderRadius: 'var(--radius)',
                boxShadow: 'var(--shadow-raised)',
              }}
              itemStyle={{ color: 'var(--color-ink)' }}
            />
            {series.map(({ name, color }) => (
              <Bar
                key={name}
                dataKey={name}
                fill={color}
                maxBarSize={24}
                radius={[4, 4, 0, 0]}
                isAnimationActive={!prefersReducedMotion()}
                animationDuration={700}
                animationEasing="ease-out"
              >
                {!compare && (
                  <LabelList
                    dataKey={name}
                    position="top"
                    fill="var(--color-ink)"
                    fontSize={13}
                    // Among many columns the empty ones speak for themselves
                    formatter={(value) =>
                      months.length > 12 && Number(value) === 0 ? '' : format(Number(value ?? 0))
                    }
                  />
                )}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only" aria-label={label}>
        <thead>
          <tr>
            <th scope="col">{step}</th>
            {series.map(({ name }) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {months.map(({ name }, index) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {series.map((item) => (
                <td key={item.name}>{format(item.values[index] ?? 0)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
