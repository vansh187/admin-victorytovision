export function ChartSkeleton({ height = 240, legend = false }: { height?: number; legend?: boolean }) {
  return (
    <div aria-busy="true" aria-label="Loading chart" style={{ display: 'grid', gap: 10 }}>
      <span className="skeleton" style={{ height }} />
      {legend && <span className="skeleton" style={{ height: 14, width: '60%', justifySelf: 'center' }} />}
    </div>
  );
}
