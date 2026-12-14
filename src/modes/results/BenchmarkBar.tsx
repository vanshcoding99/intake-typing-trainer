const MAX = 16000

/** Where a net KPH sits against common data entry benchmarks. */
export function BenchmarkBar({ netKph, accuracy }: { netKph: number; accuracy: number }) {
  const pos = (v: number) => `${Math.min(100, (v / MAX) * 100)}%`
  return (
    <section className="card p-5" aria-labelledby="bench-h">
      <h2 id="bench-h" className="font-semibold">
        How this compares
      </h2>
      <div className="relative mt-8 h-6">
        <div className="absolute inset-0 flex overflow-hidden rounded-md text-[10px] font-semibold">
          <div className="bg-slate-200 dark:bg-slate-700" style={{ width: pos(8000) }} />
          <div
            className="bg-amber-200 dark:bg-amber-700/60"
            style={{ width: `${(2000 / MAX) * 100}%` }}
          />
          <div
            className="bg-lime-200 dark:bg-lime-700/50"
            style={{ width: `${(2000 / MAX) * 100}%` }}
          />
          <div className="flex-1 bg-emerald-300 dark:bg-emerald-700/60" />
        </div>
        <div className="absolute -top-7 -translate-x-1/2 text-center" style={{ left: pos(netKph) }}>
          <div className="whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-xs font-bold text-white dark:bg-white dark:text-slate-900">
            You: {netKph.toLocaleString()}
          </div>
          <div className="mx-auto h-9 w-0.5 bg-slate-900 dark:bg-white" />
        </div>
      </div>
      <div className="relative mt-1 h-5 text-[11px] text-slate-500">
        {[0, 4000, 8000, 10000, 12000, 16000].map((v) => (
          <span key={v} className="absolute -translate-x-1/2" style={{ left: pos(v) }}>
            {v / 1000}k
          </span>
        ))}
      </div>
      <ul className="mt-3 space-y-1 text-sm text-slate-600 dark:text-slate-300">
        <li>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-amber-300" /> 8,000 to 10,000
          net KPH at 95% or better is a common entry-level standard for typing from printed sources.
        </li>
        <li>
          <span className="mr-1 inline-block size-2.5 rounded-sm bg-emerald-400" /> 12,000 KPH and
          up is strong.
        </li>
      </ul>
      <p className="mt-3 text-xs text-slate-500">
        These are general industry benchmarks, not any employer's official pass mark. Reading
        handwriting is much slower than typing from print, so expect lower numbers here. Your
        accuracy this time was {accuracy}%.
      </p>
    </section>
  )
}
