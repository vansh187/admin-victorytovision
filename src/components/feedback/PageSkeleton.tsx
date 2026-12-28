/** Shown by <Suspense> while a route chunk downloads. Mirrors the page layout so nothing jumps. */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: 'grid', gap: 16 }}>
      <span className="skeleton" style={{ height: 28, width: 260 }} />
      <span className="skeleton" style={{ height: 16, width: 380 }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginTop: 8 }}>
        {Array.from({ length: 4 }, (_, i) => (
          <span key={i} className="skeleton" style={{ height: 96, borderRadius: 12 }} />
        ))}
      </div>
      <span className="skeleton" style={{ height: 300, borderRadius: 12 }} />
    </div>
  );
}
