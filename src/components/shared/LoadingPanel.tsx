/**
 * Static skeleton rendered inside a `<Suspense>` boundary while the
 * request-time section of a page is loading.
 */
export function LoadingPanel({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="h-24 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800"
        />
      ))}
    </div>
  );
}