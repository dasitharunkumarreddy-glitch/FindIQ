export function LoadingState({ rows = 6 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading reports">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-72 animate-pulse rounded-2xl border border-slate-700/60 bg-slate-800/60" />
      ))}
    </div>
  );
}
