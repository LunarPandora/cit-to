export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b border-line pb-6">
        <div className="h-2.5 w-20 animate-pulse rounded bg-line" />
        <div className="h-7 w-52 animate-pulse rounded bg-line" />
        <div className="h-3 w-full max-w-lg animate-pulse rounded bg-line/70" />
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="bg-surface px-4 py-3.5">
            <div className="h-2.5 w-16 animate-pulse rounded bg-line" />
            <div className="mt-2.5 h-6 w-10 animate-pulse rounded bg-line" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="h-10 w-full max-w-[20rem] animate-pulse rounded-[10px] bg-line/70" />
        <div className="h-10 w-28 animate-pulse rounded-[10px] bg-line/70" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="h-9 border-b border-line bg-canvas/60" />
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className="flex items-center gap-6 border-b border-line/70 px-4 py-4 last:border-0"
          >
            <div className="h-3 w-28 animate-pulse rounded bg-line" />
            <div className="h-3 flex-1 animate-pulse rounded bg-line/70" />
            <div className="h-3 w-20 animate-pulse rounded bg-line/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
