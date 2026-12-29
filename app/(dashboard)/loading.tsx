export default function DashboardLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-jade border-t-transparent" />
        <p className="text-sm font-medium text-slate-600">Loading…</p>
      </div>
    </div>
  );
}
