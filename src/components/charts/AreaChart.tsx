import { useId, useMemo, useState, type MouseEvent } from 'react';
import { useElementWidth } from '@/hooks/useElementWidth';
import { labelEvery, niceTicks } from './scale';
import styles from './Chart.module.css';

interface Props {
  data: Array<{ label: string; tooltipLabel?: string; value: number }>;
  height?: number;
  color?: string;
  formatAxis: (v: number) => string;
  formatValue: (v: number) => string;
  ariaLabel: string;
}

const PAD = { top: 8, right: 12, bottom: 26, left: 52 };

export function AreaChart({ data, height = 240, color = '#2563eb', formatAxis, formatValue, ariaLabel }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const gradientId = useId();

  const ticks = useMemo(() => niceTicks(Math.max(0, ...data.map((d) => d.value))), [data]);
  const yMax = ticks[ticks.length - 1];
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => PAD.top + innerH - (v / yMax) * innerH;
  const every = labelEvery(data.length, Math.max(2, Math.floor(innerW / 64)));

  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('');
  const area = data.length ? `${line}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z` : '';

  const onMove = (e: MouseEvent<SVGSVGElement>) => {
    if (!data.length) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left - PAD.left) / (innerW || 1);
    setHover(Math.min(data.length - 1, Math.max(0, Math.round(rel * (data.length - 1)))));
  };

  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className={styles.wrap}>
      <div ref={ref} className={styles.canvas} style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className={styles.grid} />
                <text x={PAD.left - 8} y={y(t)} className={styles.axisY} dy="0.32em">
                  {formatAxis(t)}
                </text>
              </g>
            ))}
            <path d={area} fill={`url(#${CSS.escape(gradientId)})`} />
            <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {data.map((d, i) =>
              i % every === 0 ? (
                <text key={d.label + i} x={x(i)} y={height - 6} className={styles.axisX}>
                  {d.label}
                </text>
              ) : null,
            )}
            {hovered && hover !== null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} className={styles.guide} />
                <circle cx={x(hover)} cy={y(hovered.value)} r={4.5} fill="#fff" stroke={color} strokeWidth={2} />
              </g>
            )}
          </svg>
        )}
        {hovered && hover !== null && (
          <div
            className={styles.tooltip}
            style={{ left: Math.min(Math.max(x(hover), 80), width - 80), top: Math.max(4, y(hovered.value) - 12) }}
          >
            <div className={styles.ttTitle}>{hovered.tooltipLabel ?? hovered.label}</div>
            <div className={styles.ttRow}>
              <span className={styles.dot} style={{ background: color }} />
              <span>Cumulative</span>
              <b className="tabular">{formatValue(hovered.value)}</b>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
