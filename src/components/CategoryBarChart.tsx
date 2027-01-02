import type { ReactNode } from 'react';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { prefersReducedMotion } from '../motion/reducedMotion';
import type { CategoryCount } from '../utils/leads';

interface CategoryBarChartProps {
  label: string;
  data: CategoryCount[];
  /** What is counted, for the box that appears on hover. */
  name?: string;
  format?: (value: number) => string;
  /** A 16 pixel picture in front of each name. */
  logoOf?: (label: string) => ReactNode;
}

const ROW_HEIGHT = 32;

export function CategoryBarChart({
  label,
  data,
  name = 'Leads',
  format = String,
  logoOf,
}: CategoryBarChartProps) {
  // Room beside the longest bar for its number
  const widest = Math.max(...data.map(({ count }) => format(count).length));
  return (
    <>
      <div aria-hidden="true">
        <ResponsiveContainer width="100%" height={data.length * ROW_HEIGHT}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 16 + widest * 8, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis
              type="category"
              dataKey="label"
              width={112}
              axisLine={false}
              tickLine={false}
              tick={
                logoOf
                  ? ({ x, y, payload }) => (
                      <g transform={`translate(${Number(x)}, ${Number(y)})`}>
                        <g transform="translate(-100, -8)">{logoOf(String(payload.value))}</g>
                        <text x={-76} dy="0.355em" fill="var(--color-ink)" fontSize={13}>
                          {payload.value}
                        </text>
                      </g>
                    )
                  : { fill: 'var(--color-ink)', fontSize: 13 }
              }
            />
            <Tooltip
              cursor={false}
              formatter={(value) => format(Number(value))}
              contentStyle={{
                background: 'var(--color-surface)',
                border: '1px solid var(--color-line)',
                borderRadius: 'var(--radius)',
                boxShadow: 'var(--shadow-raised)',
              }}
              itemStyle={{ color: 'var(--color-ink)' }}
            />
            <Bar
              dataKey="count"
              name={name}
              fill="var(--color-chart)"
              barSize={12}
              radius={[0, 4, 4, 0]}
              background={{ fill: 'var(--color-page)', radius: 4 }}
              isAnimationActive={!prefersReducedMotion()}
              animationDuration={700}
              animationEasing="ease-out"
            >
              <LabelList
                dataKey="count"
                position="right"
                fill="var(--color-ink)"
                fontSize={13}
                formatter={(value) => format(Number(value))}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only" aria-label={label}>
        <tbody>
          {data.map((item) => (
            <tr key={item.label}>
              <th scope="row">{item.label}</th>
              <td>{format(item.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
