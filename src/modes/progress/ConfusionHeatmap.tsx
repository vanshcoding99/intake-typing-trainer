/** Expected character (rows) against what was typed (columns). Single teal hue, darker means more often. */
export function ConfusionHeatmap({ confusion }: { confusion: Record<string, number> }) {
  const pairs = Object.entries(confusion)
    .map(([k, n]) => {
      const [e, t] = k.split('|')
      return { e, t, n }
    })
    .filter((p) => p.e && p.t && p.e.length <= 2 && p.t.length <= 2)
  if (!pairs.length)
    return (
      <p className="text-sm text-slate-500">
        No character mix-ups recorded yet. Exams and the Character Trainer fill this in.
      </p>
    )
  const top = (key: 'e' | 't') => {
    const m = new Map<string, number>()
    for (const p of pairs) m.set(p[key], (m.get(p[key]) ?? 0) + p.n)
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([k]) => k)
  }
  const rows = top('e')
  const cols = top('t')
  const max = Math.max(...pairs.map((p) => p.n))
  const get = (e: string, t: string) => pairs.find((p) => p.e === e && p.t === t)?.n ?? 0
  return (
    <div className="overflow-x-auto">
      <table className="border-separate text-center text-xs" style={{ borderSpacing: 2 }}>
        <caption className="mb-2 text-left text-xs text-slate-500">
          Rows: what the form said. Columns: what was typed.
        </caption>
        <thead>
          <tr>
            <th className="p-1" />
            {cols.map((c) => (
              <th key={c} scope="col" className="min-w-8 p-1 font-mono font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="p-1 font-mono font-semibold">
                {r}
              </th>
              {cols.map((c) => {
                const n = get(r, c)
                const a = n ? 0.15 + 0.85 * (n / max) : 0
                return (
                  <td
                    key={c}
                    className="h-8 min-w-8 rounded font-semibold tabular-nums"
                    style={{
                      background: n ? `rgba(13,148,136,${a})` : 'transparent',
                      color: a > 0.55 ? '#fff' : undefined,
                    }}
                    title={n ? `Read ${r} as ${c}: ${n} times` : undefined}
                    aria-label={n ? `${r} read as ${c}, ${n} times` : `${r} read as ${c}, never`}
                  >
                    {n || <span className="text-slate-300 dark:text-slate-700">·</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
