import Link from "next/link";

/** Subtle growth link shown on public buyer pages. */
export function PoweredByLink({ surface, className = "" }: { surface: string; className?: string }) {
  return (
    <p className={`text-center text-xs text-slate-500 ${className}`}>
      <Link
        href={`/register?utm_source=${encodeURIComponent(surface)}&utm_medium=powered_by`}
        className="inline-flex min-h-11 items-center underline-offset-4 hover:text-slate-700 hover:underline"
      >
        Take orders like this — free on SuoOps
      </Link>
    </p>
  );
}
