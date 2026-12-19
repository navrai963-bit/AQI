export function OverviewSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading weather and air quality data"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-pulse"
    >
      <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-7 min-h-[296px]">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2.5">
            <div className="h-9 w-48 bg-slate-200 dark:bg-slate-800 rounded-md" />
            <div className="h-4 w-72 bg-slate-100 dark:bg-slate-800/70 rounded" />
          </div>
          <div className="h-9 w-24 bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
        </div>
        <div className="flex items-end gap-6">
          <div className="h-16 w-28 bg-slate-200 dark:bg-slate-800 rounded-md" />
          <div className="space-y-2 flex-1">
            <div className="h-6 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-4 w-full max-w-sm bg-slate-100 dark:bg-slate-800/70 rounded" />
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full" />
          <div className="flex justify-between">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-3 w-6 bg-slate-100 dark:bg-slate-800/70 rounded" />
            ))}
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6 min-h-[296px]">
        <div className="flex items-start justify-between">
          <div className="space-y-2.5">
            <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800/70 rounded" />
            <div className="h-14 w-32 bg-slate-200 dark:bg-slate-800 rounded-md" />
            <div className="h-4 w-40 bg-slate-100 dark:bg-slate-800/70 rounded" />
          </div>
          <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800" />
        </div>
        <div className="grid grid-cols-2 gap-4 pt-5 border-t border-slate-100 dark:border-slate-800">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="h-3 w-16 bg-slate-100 dark:bg-slate-800/70 rounded" />
              <div className="h-5 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
