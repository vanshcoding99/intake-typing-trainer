import { useEffect, useMemo, useRef, useState } from 'react'
import { PRESETS, genOptionsFor } from '../../data/difficulty'
import { generateRecords } from '../../data/generator'
import { Rng, randomSeed } from '../../data/rng'
import { HandwrittenText } from '../../components/HandwrittenText'
import { FictionalNote } from '../../components/Disclaimer'
import { SelectField } from '../../components/Field'
import { formatClock, useNow } from '../../components/useNow'
import { useHistory } from '../../store/history'
import { useProgress } from '../../store/progress'
import { SPOT_FIELDS, SPOT_LABELS, makeSpotItem, type SpotField, type SpotItem } from './spot'
import { TrainerHeader } from './TrainerHeader'

const ROUND = 10

interface Tally {
  caught: number
  missed: number
  falseAlarms: number
  fieldsRight: number
  fieldsTotal: number
  nearEnd: number
  diffs: number
}

const EMPTY: Tally = {
  caught: 0,
  missed: 0,
  falseAlarms: 0,
  fieldsRight: 0,
  fieldsTotal: 0,
  nearEnd: 0,
  diffs: 0,
}

export default function SpotTrainer() {
  const [variant, setVariant] = useState<'hand' | 'typed'>('hand')
  const [seed, setSeed] = useState(randomSeed())
  const items = useMemo<SpotItem[]>(() => {
    const recs = generateRecords(
      genOptionsFor({ ...PRESETS.hard, fileCount: ROUND }, `spot:${seed}`),
    )
    const rng = new Rng(`spot-mut:${seed}`)
    return recs.map((r) => makeSpotItem(r, rng))
  }, [seed])
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<Set<SpotField>>(new Set())
  const [checked, setChecked] = useState(false)
  const [tally, setTally] = useState<Tally>(EMPTY)
  const [start, setStart] = useState<number | null>(null)
  const [end, setEnd] = useState<number | null>(null)
  const [summary, setSummary] = useState(false)
  const addHistory = useHistory((s) => s.add)
  const markActive = useProgress((s) => s.markActive)
  const now = useNow(500, !!start && !end)
  const box = useRef<HTMLDivElement>(null)
  const item = items[i]
  const diffFields = new Set(item?.diffs.map((d) => d.field))

  const toggle = (f: SpotField) => {
    if (checked) return
    if (!start) setStart(Date.now())
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(f)) n.delete(f)
      else n.add(f)
      return n
    })
  }

  const check = () => {
    if (!start) setStart(Date.now())
    const t = { ...tally }
    for (const f of SPOT_FIELDS) {
      const isDiff = diffFields.has(f)
      const sel = picked.has(f)
      t.fieldsTotal++
      if (isDiff === sel) t.fieldsRight++
      if (isDiff && sel) t.caught++
      if (isDiff && !sel) t.missed++
      if (!isDiff && sel) t.falseAlarms++
    }
    t.diffs += item.diffs.length
    t.nearEnd += item.diffs.filter((d) => d.nearEnd).length
    setTally(t)
    setChecked(true)
    if (i === ROUND - 1) {
      const e = Date.now()
      setEnd(e)
      addHistory({
        mode: 'spot',
        label: `${ROUND} records, ${variant === 'hand' ? 'handwritten vs typed' : 'typed vs typed'}`,
        durationMs: e - (start ?? e),
        accuracy: Math.round((t.fieldsRight / t.fieldsTotal) * 1000) / 10,
      })
      markActive()
    }
  }

  const next = () => {
    if (i >= ROUND - 1) {
      setSummary(true)
      return
    }
    setI((x) => x + 1)
    setPicked(new Set())
    setChecked(false)
  }

  const restart = (v = variant) => {
    setVariant(v)
    setSeed(randomSeed())
    setI(0)
    setPicked(new Set())
    setChecked(false)
    setTally(EMPTY)
    setStart(null)
    setEnd(null)
    setSummary(false)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.ctrlKey || e.metaKey || e.altKey) return
      const k = Number(e.key)
      if (k >= 1 && k <= SPOT_FIELDS.length) {
        e.preventDefault()
        toggle(SPOT_FIELDS[k - 1])
      } else if (e.key === 'Enter' && !summary) {
        e.preventDefault()
        if (checked) next()
        else check()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const done = summary
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <TrainerHeader
        title="Spot the Difference"
        blurb="Compare the original record with what was entered and select every field that differs. Typing errors usually hide in the last few digits."
      />
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-64">
          <SelectField<'hand' | 'typed'>
            label="Compare"
            value={variant}
            onChange={(v) => restart(v)}
            options={[
              { value: 'hand', label: 'Handwritten form vs typed row' },
              { value: 'typed', label: 'Typed vs typed' },
            ]}
          />
        </div>
        <p className="text-sm text-slate-500">
          Keys <span className="kbd">1</span> to <span className="kbd">5</span> select fields,{' '}
          <span className="kbd">Enter</span> checks and moves on.
        </p>
        <span className="ml-auto font-mono tabular-nums" role="timer">
          {formatClock(start ? (end ?? now) - start : 0)}
        </span>
      </div>

      {done ? (
        <div className="card space-y-2 p-8 text-center">
          <h2 className="text-xl font-bold">Round complete</h2>
          <p className="text-lg">
            {Math.round((tally.fieldsRight / tally.fieldsTotal) * 100)}% of fields judged correctly
            in {formatClock((end ?? 0) - (start ?? 0))}.
          </p>
          <p>
            Caught {tally.caught} of {tally.diffs} differences, {tally.falseAlarms} false alarm
            {tally.falseAlarms === 1 ? '' : 's'}.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {tally.nearEnd} of {tally.diffs} differences were in the last four characters. When you
            check long numbers, read the end twice.
          </p>
          <button type="button" className="btn-primary mt-3" onClick={() => restart()}>
            New round
          </button>
        </div>
      ) : (
        item && (
          <div ref={box} className="card p-5">
            <p className="mb-4 text-sm text-slate-500">
              Record {i + 1} of {ROUND} · there may be no differences, or several
            </p>
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-[140px_1fr_1fr]">
              <span className="hidden text-xs font-semibold uppercase text-slate-500 sm:block">
                Field
              </span>
              <span className="hidden text-xs font-semibold uppercase text-slate-500 sm:block">
                Original
              </span>
              <span className="hidden text-xs font-semibold uppercase text-slate-500 sm:block">
                Entered (click if different)
              </span>
              {SPOT_FIELDS.map((f, k) => {
                const sel = picked.has(f)
                const isDiff = diffFields.has(f)
                const state = !checked
                  ? ''
                  : isDiff && sel
                    ? 'caught'
                    : isDiff
                      ? 'missed'
                      : sel
                        ? 'false'
                        : 'ok'
                const ring =
                  state === 'caught'
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950'
                    : state === 'missed'
                      ? 'border-red-500 bg-red-50 dark:bg-red-950'
                      : state === 'false'
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950'
                        : sel
                          ? 'border-accent-600 bg-accent-50 dark:bg-accent-800/30'
                          : 'border-slate-200 dark:border-slate-700'
                return (
                  <div key={f} className="contents">
                    <span className="self-center text-sm font-medium">
                      <span className="kbd mr-2">{k + 1}</span>
                      {SPOT_LABELS[f]}
                    </span>
                    <div className="flex min-h-12 items-center">
                      {variant === 'hand' ? (
                        <HandwrittenText
                          text={item.original[f]}
                          seed={`${seed}-${i}-${f}`}
                          label={`Original ${SPOT_LABELS[f]}, handwritten`}
                          size={30}
                          fontPool="cursive"
                          blur={0.3}
                        />
                      ) : (
                        <span className="font-mono text-lg">{item.original[f]}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-pressed={sel}
                      onClick={() => toggle(f)}
                      className={`flex min-h-12 items-center justify-between rounded-lg border-2 px-3 text-left font-mono text-lg ${ring}`}
                    >
                      <span>{item.copy[f]}</span>
                      {checked && (
                        <span className="ml-2 font-sans text-xs">
                          {state === 'caught'
                            ? 'Caught'
                            : state === 'missed'
                              ? 'Missed'
                              : state === 'false'
                                ? 'Same, not different'
                                : ''}
                        </span>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
            <div aria-live="polite" className="mt-4 min-h-6 text-sm">
              {checked &&
                (item.diffs.length ? (
                  <ul className="list-disc pl-5">
                    {item.diffs.map((d) => (
                      <li key={d.field}>
                        <strong>{SPOT_LABELS[d.field]}:</strong> {d.explain}
                        {d.nearEnd ? ' (near the end)' : ''}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>This record was entered perfectly.</p>
                ))}
            </div>
            <div className="mt-4 flex justify-end">
              {checked ? (
                <button type="button" className="btn-primary" onClick={next}>
                  {i >= ROUND - 1 ? 'See results' : 'Next record'}
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={check}>
                  Check
                </button>
              )}
            </div>
          </div>
        )
      )}
      <FictionalNote />
    </div>
  )
}
