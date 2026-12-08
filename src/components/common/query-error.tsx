export function QueryError({
  message,
  onRetry,
  retrying = false,
}: {
  message: string;
  onRetry: () => void;
  retrying?: boolean;
}) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4">
      <p role="alert" className="text-sm text-red-800">{message}</p>
      <button type="button" onClick={onRetry} disabled={retrying}
        className="mt-2 min-h-11 text-sm font-semibold text-brand-teal underline disabled:opacity-50">
        Retry
      </button>
    </div>
  );
}
