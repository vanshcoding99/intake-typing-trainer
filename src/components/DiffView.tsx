import { diffChunks } from '../scoring/diff'

/** Character-level comparison of what the form said and what was typed. */
export function DiffView({ expected, typed }: { expected: string; typed: string }) {
  const chunks = diffChunks(expected, typed)
  const show = (s: string) => s.replace(/ /g, ' ')
  return (
    <div className="space-y-1 font-mono text-sm">
      <div className="flex items-baseline gap-2">
        <span className="w-16 shrink-0 font-sans text-xs text-slate-500">Expected</span>
        <span className="break-all">
          {expected ? (
            chunks.map((c, i) =>
              c.kind === 'same' ? (
                <span key={i}>{show(c.expected)}</span>
              ) : c.expected ? (
                <mark
                  key={i}
                  className={`rounded px-0.5 ${c.kind === 'missing' ? 'bg-amber-200 text-amber-950' : 'bg-emerald-200 text-emerald-950'}`}
                >
                  {show(c.expected)}
                </mark>
              ) : null,
            )
          ) : (
            <em className="font-sans text-slate-500">(blank)</em>
          )}
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="w-16 shrink-0 font-sans text-xs text-slate-500">You typed</span>
        <span className="break-all">
          {typed ? (
            chunks.map((c, i) =>
              c.kind === 'same' ? (
                <span key={i}>{show(c.typed)}</span>
              ) : c.typed ? (
                <mark
                  key={i}
                  className={`rounded px-0.5 ${c.kind === 'extra' ? 'bg-red-200 text-red-950 line-through' : 'bg-red-200 text-red-950'}`}
                >
                  {show(c.typed)}
                </mark>
              ) : (
                <mark
                  key={i}
                  className="mx-px inline-block w-1.5 rounded bg-amber-300"
                  aria-label="missing characters"
                >
                  {'​'}
                </mark>
              ),
            )
          ) : (
            <em className="font-sans text-slate-500">(blank)</em>
          )}
        </span>
      </div>
    </div>
  )
}
