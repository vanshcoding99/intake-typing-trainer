import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FIELDS } from '../../data/fields'
import { FormViewer, type FormViewerHandle } from '../../forms/FormViewer'
import { Grid } from '../../grid/Grid'
import { cellName } from '../../grid/address'
import { useHistory } from '../../store/history'
import { useSettings } from '../../store/settings'
import { scoreExam } from '../../scoring/results'
import { describeConfusion } from '../../scoring/confusion'
import { formatClock } from '../../components/useNow'
import { Bar, Stat } from '../../components/Stat'
import { DiffView } from '../../components/DiffView'
import { FictionalNote } from '../../components/Disclaimer'
import { BenchmarkBar } from './BenchmarkBar'
import { useExamSource } from '../exam/useExamSource'
import { retryExam } from '../exam/startHelpers'

export default function ResultsPage() {
  const { id } = useParams()
  const entry = useHistory((s) => s.entries.find((e) => e.id === id))
  const navigate = useNavigate()
  const gridTheme = useSettings((s) => s.gridTheme)
  const d = entry?.exam
  const score = useMemo(
    () =>
      d
        ? scoreExam({
            fields: d.fields,
            answers: d.answers,
            typed: d.typed,
            flags: new Set(d.flags),
            durationMs: entry.durationMs,
            grossKeystrokes: d.grossKeystrokes,
            options: d.options,
          })
        : null,
    [d, entry?.durationMs],
  )
  const source = useExamSource(
    d
      ? {
          seed: d.seed,
          config: d.config,
          fields: d.fields,
          genExtra: d.genExtra,
          customSetId: d.customSetId,
        }
      : null,
  )
  const [sel, setSel] = useState<{ r: number; c: number } | null>(null)
  const viewer = useRef<FormViewerHandle>(null)
  const columns = useMemo(
    () => (d ? d.fields.map((f) => ({ header: FIELDS[f].header, width: FIELDS[f].width })) : []),
    [d],
  )
  const formIdx = sel?.r ?? 0
  const form = source.forms[formIdx]
  const rect = sel && form && d ? form.rects[d.fields[sel.c]] : null
  // Zoom to the selected field once its form image is ready.
  const formReady = !!form
  useEffect(() => {
    if (formReady && rect) viewer.current?.focusRect(rect)
    // rect is derived from sel and form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formReady, sel?.r, sel?.c])

  if (!entry) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="text-lg">That result was not found.</p>
        <Link className="btn-primary mt-4" to="/progress">
          See all results
        </Link>
      </div>
    )
  }
  if (!d || !score) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <h1 className="text-2xl font-bold">{entry.label}</h1>
        <p className="mt-2 text-slate-600">
          Net KPH {entry.netKph?.toLocaleString() ?? 'n/a'}, accuracy {entry.accuracy}%. Detailed
          cells are only kept for recent exams.
        </p>
      </div>
    )
  }

  const s = score.summary
  const selCell = sel ? score.cells[sel.r]?.[sel.c] : null
  const perField = d.fields.map((f) => ({ f, ...(s.perField[f] ?? { correct: 0, total: 0 }) }))

  const select = (r: number, c: number) => {
    if (r >= score.cells.length) return
    setSel({ r, c })
  }

  const intr = d.interruptions ?? []
  const avg = (xs: number[]) =>
    xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length / 100) / 10 : 0

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Results: {entry.label}</h1>
          <p className="text-sm text-slate-500">
            {new Date(entry.date).toLocaleString()} · Seed <code>{d.seed}</code> ·{' '}
            {d.options.strict ? 'Strict' : 'Forgiving'} formatting
          </p>
          <FictionalNote />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              retryExam(d, true)
              navigate('/exam/run')
            }}
          >
            Retry same seed
          </button>
          <Link to="/exam" className="btn-secondary">
            New test
          </Link>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              retryExam(d, false, true)
              navigate('/exam/run')
            }}
            disabled={!!d.customSetId}
            title={
              d.customSetId
                ? 'Not available for custom sets'
                : 'A new test weighted toward the fields and characters you missed'
            }
          >
            Practice my weak spots
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Total time" value={formatClock(s.durationMs)} />
        <Stat label="Net KPH" value={s.netKph.toLocaleString()} sub="correct keystrokes per hour" />
        <Stat
          label="Gross KPH"
          value={s.grossKph.toLocaleString()}
          sub={`${s.grossKeystrokes.toLocaleString()} keystrokes`}
        />
        <Stat label="WPM equivalent" value={s.wpm} sub="net KPH ÷ 5 ÷ 60" />
        <Stat
          label="Field accuracy"
          value={`${s.accuracy}%`}
          sub={s.flaggedWrong ? `${s.flaggedWrong} flagged mistakes counted as half` : undefined}
        />
        <Stat label="Files 100% correct" value={`${s.filesPerfect} / ${s.fileCount}`} />
      </div>

      <BenchmarkBar netKph={s.netKph} accuracy={s.accuracy} />

      <section aria-labelledby="cells-h" className="space-y-2">
        <h2 id="cells-h" className="font-semibold">
          Your sheet
        </h2>
        <p className="text-sm text-slate-500">
          <span className="mr-1 inline-block size-3 rounded-sm bg-emerald-200 align-middle" />{' '}
          correct
          <span className="ml-3 mr-1 inline-block size-3 rounded-sm bg-red-200 align-middle" />{' '}
          wrong
          <span className="ml-3 mr-1 inline-block size-3 rounded-sm bg-yellow-200 align-middle" />{' '}
          flagged and wrong. Click a cell to compare it and zoom the form to that field.
        </p>
        <div className="card flex h-[560px] overflow-hidden">
          <div className="flex w-[42%] min-w-0 flex-col border-r border-slate-200 dark:border-slate-700">
            <FormViewer
              ref={viewer}
              src={form?.url ?? null}
              width={form?.width ?? 1200}
              height={form?.height ?? 1553}
              label={`Form for file ${formIdx + 1}`}
              highlight={rect ?? null}
              highlightColor={selCell?.correct ? '#10b981' : '#ef4444'}
              className="flex-1"
            />
            <div className="border-t border-slate-200 p-3 dark:border-slate-700" aria-live="polite">
              {selCell && sel ? (
                <div>
                  <div className="mb-2 text-sm">
                    <strong>
                      {cellName(sel.r, sel.c)} · File {sel.r + 1} · {FIELDS[selCell.field].header}
                    </strong>{' '}
                    <span className={selCell.correct ? 'text-emerald-700' : 'text-red-700'}>
                      {selCell.correct ? 'Correct' : 'Wrong'}
                    </span>
                    {selCell.flagged && <span className="ml-2 text-amber-700">Flagged</span>}
                    {FIELDS[selCell.field].kind === 'freetext' && selCell.expected && (
                      <span className="ml-2 text-xs text-slate-500">
                        {Math.round(selCell.similarity * 100)}% similar
                      </span>
                    )}
                  </div>
                  {selCell.correct && selCell.typed !== selCell.expectedShown ? (
                    <div className="space-y-1 text-sm">
                      <p>
                        <span className="text-slate-500">Expected</span>{' '}
                        <code>{selCell.expectedShown || '(blank)'}</code> ·{' '}
                        <span className="text-slate-500">You typed</span>{' '}
                        <code>{selCell.typed || '(blank)'}</code>
                      </p>
                      <p className="text-xs text-slate-500">
                        Accepted: same value, written differently. Strict formatting would require
                        the exact form.
                      </p>
                    </div>
                  ) : (
                    <DiffView expected={selCell.expectedShown} typed={selCell.typed} />
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Select a cell to see the expected value.</p>
              )}
            </div>
          </div>
          <Grid
            className="min-w-0 flex-1"
            theme={gridTheme}
            columns={columns}
            initialData={d.typed}
            initialFlags={new Set(d.flags)}
            readOnly
            formulas={false}
            highlightRow={sel?.r ?? null}
            ariaLabel="Marked answer sheet"
            onActiveChange={select}
            cellClass={(r, c) => {
              const cell = score.cells[r]?.[c]
              if (!cell) return undefined
              return cell.correct ? 'bg-emerald-100' : cell.flagged ? 'bg-yellow-200' : 'bg-red-100'
            }}
            cellTitle={(r, c) => {
              const cell = score.cells[r]?.[c]
              return cell && !cell.correct
                ? `Expected: ${cell.expectedShown || '(blank)'}`
                : undefined
            }}
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5" aria-labelledby="pf-h">
          <h2 id="pf-h" className="mb-3 font-semibold">
            Accuracy by field
          </h2>
          <ul className="space-y-2.5">
            {perField
              .sort((a, b) => a.correct / a.total - b.correct / b.total)
              .map((x) => {
                const pct = x.total ? Math.round((x.correct / x.total) * 100) : 0
                return (
                  <li key={x.f}>
                    <div className="flex justify-between text-sm">
                      <span>{FIELDS[x.f].header}</span>
                      <span className="tabular-nums">
                        {pct}%{' '}
                        <span className="text-slate-400">
                          ({x.correct}/{x.total})
                        </span>
                      </span>
                    </div>
                    <Bar
                      value={pct}
                      label={`${FIELDS[x.f].header} accuracy`}
                      color={
                        pct >= 95 ? 'bg-emerald-500' : pct >= 80 ? 'bg-amber-500' : 'bg-red-500'
                      }
                    />
                  </li>
                )
              })}
          </ul>
        </section>
        <section className="card p-5" aria-labelledby="cf-h">
          <h2 id="cf-h" className="mb-3 font-semibold">
            Confusion report
          </h2>
          {s.confusions.length ? (
            <ul className="space-y-1.5 text-sm">
              {s.confusions.slice(0, 12).map((c, i) => (
                <li key={i} className="flex items-center gap-2">
                  <span className="kbd">{c.expected || '·'}</span>
                  <span aria-hidden="true">→</span>
                  <span className="kbd">{c.typed || '·'}</span>
                  <span className="text-slate-600 dark:text-slate-300">{describeConfusion(c)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No character mix-ups found.</p>
          )}
        </section>
        <section className="card p-5" aria-labelledby="tips-h">
          <h2 id="tips-h" className="mb-3 font-semibold">
            Tips from your mistakes
          </h2>
          {s.tips.length ? (
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {s.tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              Nothing to fix. Try a harder level or a time limit.
            </p>
          )}
        </section>
      </div>

      {d.tricks && (
        <section className="card p-5" aria-labelledby="tricks-h">
          <h2 id="tricks-h" className="mb-1 font-semibold">
            Manager mind games
          </h2>
          {d.tricks.results.length ? (
            <>
              <p className="text-sm">
                Handled:{' '}
                <strong>
                  {d.tricks.results.filter((r) => r.ok).length} of{' '}
                  {d.tricks.results.filter((r) => r.ok !== null).length}
                </strong>
                . Files that never came back or were never entered also cost you cells in the
                accuracy score above.{' '}
                <Link
                  className="text-accent-700 underline dark:text-accent-500"
                  to="/learn/mindgames"
                >
                  Read about the mind games
                </Link>
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {d.tricks.results.map((r, i) => (
                  <li key={i} className="flex gap-2">
                    <span
                      className={
                        r.ok === null
                          ? 'text-slate-500'
                          : r.ok
                            ? 'text-emerald-700'
                            : 'text-red-700'
                      }
                      aria-label={r.ok === null ? 'No action needed' : r.ok ? 'Passed' : 'Missed'}
                    >
                      {r.ok === null ? '•' : r.ok ? '✓' : '✗'}
                    </span>
                    <span>
                      <strong>{r.title}.</strong> {r.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-slate-500">
              The test ended before the manager tried anything. Type a few more files next time.
            </p>
          )}
        </section>
      )}

      {d.interruptions && (
        <section className="card p-5" aria-labelledby="int-h">
          <h2 id="int-h" className="mb-3 font-semibold">
            Interruptions
          </h2>
          {intr.length ? (
            <>
              <p className="text-sm">
                Handled correctly:{' '}
                <strong>
                  {intr.filter((x) => x.correct).length} of {intr.length}
                </strong>{' '}
                · Average response <strong>{avg(intr.map((x) => x.responseMs))} s</strong> · Average
                time back to typing{' '}
                <strong>
                  {avg(intr.filter((x) => x.resumeMs !== null).map((x) => x.resumeMs as number))} s
                </strong>
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {intr.map((x, i) => (
                  <li key={i}>
                    <span className={x.correct ? 'text-emerald-700' : 'text-red-700'}>
                      {x.correct ? '✓' : '✗'}
                    </span>{' '}
                    {x.kind === 'call' ? 'Phone call' : 'Counter'}: {x.detail}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-sm text-slate-500">No interruptions came up during this test.</p>
          )}
        </section>
      )}
    </div>
  )
}
