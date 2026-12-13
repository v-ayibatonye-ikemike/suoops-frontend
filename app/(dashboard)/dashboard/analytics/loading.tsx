export default function AnalyticsLoading() {
  return (
    <div role="status" className="mx-auto max-w-6xl space-y-5 motion-safe:animate-pulse">
      <span className="sr-only">Loading insights…</span>
      <div className="h-56 rounded-3xl bg-brand-evergreen" />
      <div className="divide-y divide-brand-border rounded-2xl border border-brand-border bg-white">
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="p-5"><div className="h-5 w-1/2 rounded bg-brand-background" /></div>
        ))}
      </div>
    </div>
  );
}
