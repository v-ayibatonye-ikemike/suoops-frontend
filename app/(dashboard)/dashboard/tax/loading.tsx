export default function TaxLoading() {
  return (
    <div role="status" className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <span className="sr-only">Loading tax records…</span>
      <div className="h-44 rounded-2xl bg-brand-evergreen motion-safe:animate-pulse" />
      <div className="h-64 rounded-2xl bg-white motion-safe:animate-pulse" />
    </div>
  );
}
