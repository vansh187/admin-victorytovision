import { useMemo, useState } from 'react';
import { useElementWidth } from '@/hooks/useElementWidth';
import { labelEvery, niceTicks } from './scale';
import styles from './Chart.module.css';

export interface BarSeries<K extends string> {
  key: K;
  label: string;
  color: string;
}

interface Props<K extends string> {
  data: Array<{ label: string; tooltipLabel?: string } & Record<K, number>>;
  series: BarSeries<K>[];
  height?: number;
  formatAxis: (v: number) => string;
  formatValue: (v: number) => string;
  ariaLabel: string;
}

const PAD = { top: 8, right: 8, bottom: 26, left: 48 };

export function StackedBarChart<K extends string>({ data, series, height = 240, formatAxis, formatValue, ariaLabel }: Props<K>) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const totals = useMemo(() => data.map((d) => series.reduce((sum, s) => sum + (d[s.key] ?? 0), 0)), [data, series]);
  const ticks = useMemo(() => niceTicks(Math.max(0, ...totals)), [totals]);
  const yMax = ticks[ticks.length - 1];

  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const slot = data.length ? innerW / data.length : 0;
  const barW = Math.max(2, Math.min(18, slot * 0.62));
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const every = labelEvery(data.length, Math.max(2, Math.floor(innerW / 56)));

  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className={styles.wrap}>
      <div ref={ref} className={styles.canvas} style={{ height }} onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={ariaLabel}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className={styles.grid} />
                <text x={PAD.left - 8} y={y(t)} className={styles.axisY} dy="0.32em">
                  {formatAxis(t)}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = PAD.left + slot * i + slot / 2;
              let acc = 0;
              return (
                <g key={d.label + i} opacity={hover === null || hover === i ? 1 : 0.45}>
                  {series.map((s, si) => {
                    const v = d[s.key] ?? 0;
                    const y0 = y(acc);
                    acc += v;
                    const h = Math.max(0, y0 - y(acc));
                    const isTop = si === series.length - 1;
                    return (
                      <rect
                        key={s.key}
                        x={cx - barW / 2}
                        y={y(acc)}
                        width={barW}
                        height={h}
                        fill={s.color}
                        rx={isTop ? 2 : 0}
                      />
                    );
                  })}
                  {i % every === 0 && (
                    <text x={cx} y={height - 6} className={styles.axisX}>
                      {d.label}
                    </text>
                  )}
                  {/* Full-height hit area for easier hovering */}
                  <rect
                    x={PAD.left + slot * i}
                    y={PAD.top}
                    width={slot}
                    height={innerH}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                  />
                </g>
              );
            })}
          </svg>
        )}
        {hovered && hover !== null && (
          <div
            className={styles.tooltip}
            style={{
              left: Math.min(Math.max(PAD.left + slot * hover + slot / 2, 90), width - 90),
              top: Math.max(4, y(totals[hover]) - 8),
            }}
          >
            <div className={styles.ttTitle}>{hovered.tooltipLabel ?? hovered.label}</div>
            {[...series].reverse().map((s) => (
              <div key={s.key} className={styles.ttRow}>
                <span className={styles.dot} style={{ background: s.color }} />
                <span>{s.label}</span>
                <b className="tabular">{formatValue(hovered[s.key] ?? 0)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
      <ul className={styles.legend}>
        {series.map((s) => (
          <li key={s.key}>
            <span className={styles.swatch} style={{ background: s.color }} />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
