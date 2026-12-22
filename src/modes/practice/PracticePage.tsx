import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PAPER_STYLES, type Level, type PaperStyle } from '../../data/difficulty'
import { FIELDS, orderFields, type FieldKey } from '../../data/fields'
import { randomSeed } from '../../data/rng'
import { FormViewer, type FormViewerHandle } from '../../forms/FormViewer'
import { Grid, type GridHandle } from '../../grid/Grid'
import { compareField, displayExpected } from '../../scoring/compare'
import { useHistory } from '../../store/history'
import { useProgress } from '../../store/progress'
import { configFor, useSettings } from '../../store/settings'
import { SplitPane } from '../../components/SplitPane'
import { DiffView } from '../../components/DiffView'
import { FICTIONAL, FictionalNote } from '../../components/Disclaimer'
import { SelectField } from '../../components/Field'
import { useExamSource } from '../exam/useExamSource'
import { scoringOptionsFor } from '../exam/submitExam'
import { useCustomSetList } from '../custom/customSetStore'
import { useIsSmallScreen } from '../../components/useIsSmallScreen'

interface Check {
  correct: boolean
  typed: string
  expected: string
}

interface PracticeRun {
  seed: string
  level: Level
  customSetId?: string
}

export default function PracticePage() {
  const settings = useSettings()
  const [run, setRun] = useState<PracticeRun | null>(null)
  const [level, setLevel] = useState<Level>(settings.defaultLevel)
  const [seed, setSeed] = useState(randomSeed())
  const [source, setSource] = useState('generated')
  const customSets = useCustomSetList()

  if (run) return <PracticeRunView run={run} onExit={() => setRun(null)} />

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="text-2xl font-bold">Practice Mode</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-300">
        One form at a time with no clock. Each cell is checked when you leave it, and the hint
        button explains the rule that helps.
      </p>
      <FictionalNote className="mt-1" />
      <div className="card mt-6 grid gap-5 p-5 sm:grid-cols-2">
        <SelectField<string>
          label="Forms"
          value={source}
          onChange={setSource}
          options={[
            { value: 'generated', label: 'Generated forms' },
            ...customSets.map((c) => ({ value: c.id, label: `Custom set: ${c.name}` })),
          ]}
          help={
            <>
              Add your own on the{' '}
              <Link className="underline" to="/custom">
                custom sets
              </Link>{' '}
              page. Only use forms filled in with made-up information.
            </>
          }
        />
        <SelectField<Level>
          label="Difficulty"
          value={level}
          onChange={setLevel}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'normal', label: 'Normal' },
            { value: 'hard', label: 'Hard' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        <div className="sm:col-span-2">
          <SelectField<PaperStyle>
            label="Form style"
            value={settings.paper}
            onChange={(paper) => settings.set({ paper })}
            options={PAPER_STYLES.map((p) => ({ value: p.id, label: p.title }))}
            help={PAPER_STYLES.find((p) => p.id === settings.paper)?.blurb}
          />
        </div>
        <label className="block sm:col-span-2">
          <span className="label">Seed</span>
          <div className="mt-1 flex gap-2">
            <input
              className="input flex-1"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
            />
            <button type="button" className="btn-secondary" onClick={() => setSeed(randomSeed())}>
              Random
            </button>
          </div>
        </label>
        <div className="sm:col-span-2">
          <button
            type="button"
            className="btn-primary px-6 py-2.5"
            onClick={() =>
              setRun({
                seed: seed.trim() || randomSeed(),
                level,
                customSetId: source === 'generated' ? undefined : source,
              })
            }
          >
            Start practice
          </button>
        </div>
      </div>
    </div>
  )
}

function PracticeRunView({ run, onExit }: { run: PracticeRun; onExit: () => void }) {
  const settings = useSettings()
  const customSets = useCustomSetList()
  const cfg = configFor(run.level, settings)
  const customSet = customSets.find((c) => c.id === run.customSetId)
  const input = useMemo(
    () => ({
      seed: run.seed,
      config: { ...cfg, fileCount: Math.min(cfg.fileCount, 12) },
      fields: customSet ? customSet.fields : orderFields(cfg.fields),
      customSetId: run.customSetId,
    }),
    // Settings changes during a run should not regenerate the forms.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run],
  )
  const src = useExamSource(input)
  const options = useMemo(() => scoringOptionsFor(cfg.strict), [cfg.strict])
  const [file, setFile] = useState(0)
  const [typed, setTyped] = useState<Record<number, string[]>>({})
  const [checks, setChecks] = useState<Record<string, Check>>({})
  const [last, setLast] = useState<{ field: FieldKey; check: Check } | null>(null)
  const [col, setCol] = useState(0)
  const [hint, setHint] = useState<FieldKey | null>(null)
  const [done, setDone] = useState<null | { accuracy: number; checked: number }>(null)
  const viewer = useRef<FormViewerHandle>(null)
  const grid = useRef<GridHandle>(null)
  const typedRef = useRef(typed)
  typedRef.current = typed
  const small = useIsSmallScreen()
  const addHistory = useHistory((s) => s.add)
  const markActive = useProgress((s) => s.markActive)

  // Put the cursor in the sheet once the forms are ready and on each new file.
  useEffect(() => {
    if (!src.ready) return
    const t = window.setTimeout(() => grid.current?.focus(), 50)
    return () => window.clearTimeout(t)
  }, [src.ready, file])

  const fields = src.fields
  const count = src.answers.length
  const columns = useMemo(
    () => fields.map((f) => ({ header: FIELDS[f].header, width: FIELDS[f].width })),
    [fields],
  )
  const form = src.forms[file]
  const row = typed[file] ?? fields.map(() => '')

  const check = (c: number, value?: string) => {
    const f = fields[c]
    if (!f) return
    const t = (value ?? typedRef.current[file]?.[c] ?? '').trim()
    const expected = src.answers[file]?.[f] ?? ''
    const res = compareField(f, expected, t, options)
    const ch: Check = {
      correct: res.correct,
      typed: t,
      expected: displayExpected(FIELDS[f].kind, expected, options),
    }
    setChecks((m) => ({ ...m, [`${file}:${c}`]: ch }))
    setLast({ field: f, check: ch })
  }

  const showHint = () => {
    const f = fields[col]
    setHint(f)
    const r = form?.rects[f]
    if (r) viewer.current?.focusRect(r)
  }

  const finish = () => {
    const all = Object.entries(checks)
    const perField: Partial<Record<FieldKey, { correct: number; total: number }>> = {}
    for (const [k, v] of all) {
      const f = fields[Number(k.split(':')[1])]
      const st = (perField[f] ??= { correct: 0, total: 0 })
      st.total++
      if (v.correct) st.correct++
    }
    const correct = all.filter(([, v]) => v.correct).length
    const accuracy = all.length ? Math.round((correct / all.length) * 1000) / 10 : 0
    if (all.length) {
      addHistory({
        mode: 'practice',
        label: `${run.customSetId ? 'Custom set' : run.level[0].toUpperCase() + run.level.slice(1)} practice, ${new Set(all.map(([k]) => k.split(':')[0])).size} files`,
        level: run.level,
        durationMs: 0,
        accuracy,
        perField,
      })
      markActive()
    }
    setDone({ accuracy, checked: all.length })
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <h1 className="text-2xl font-bold">Practice complete</h1>
        <p className="mt-2 text-lg">
          {done.checked ? (
            <>
              {done.accuracy}% of {done.checked} checked cells were correct.
            </>
          ) : (
            'No cells were checked.'
          )}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" className="btn-secondary" onClick={onExit}>
            Practise again
          </button>
          <Link to="/exam" className="btn-primary">
            Try a timed exam
          </Link>
        </div>
      </div>
    )
  }

  if (src.error) return <p className="p-8 text-center">{src.error}</p>

  const fileChecks = fields.map((_, c) => checks[`${file}:${c}`])
  const correctHere = fileChecks.filter((x) => x?.correct).length

  return (
    <div className="flex h-[calc(100dvh-49px)] flex-col">
      {small && (
        <p className="bg-amber-100 px-4 py-2 text-sm text-amber-900">
          Practice Mode works best on a computer with a keyboard.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          className="btn-secondary px-2.5 py-1"
          onClick={() => setFile((f) => Math.max(0, f - 1))}
          disabled={file === 0}
        >
          ‹ Prev
        </button>
        <span className="text-sm font-semibold" aria-live="polite">
          File {file + 1} of {count}
        </span>
        <button
          type="button"
          className="btn-secondary px-2.5 py-1"
          onClick={() => setFile((f) => Math.min(count - 1, f + 1))}
          disabled={file >= count - 1}
        >
          Next ›
        </button>
        <span className="text-sm text-slate-500">
          {correctHere} of {fields.length} correct on this form
        </span>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs text-slate-500 lg:inline">{FICTIONAL}</span>
          <button
            type="button"
            className="btn-secondary py-1.5"
            onClick={showHint}
            title="Zoom to the current field and explain the rule"
          >
            Hint for {FIELDS[fields[col]]?.header ?? 'field'}
          </button>
          <button
            type="button"
            className="btn-secondary py-1.5"
            onClick={() => fields.forEach((_, c) => check(c))}
          >
            Check all
          </button>
          <button type="button" className="btn-primary py-1.5" onClick={finish}>
            Finish
          </button>
        </div>
      </div>
      <SplitPane
        storageKey="itt-split-practice"
        left={
          <FormViewer
            ref={viewer}
            src={form?.url ?? null}
            width={form?.width ?? 1200}
            height={form?.height ?? 1553}
            label={`Form ${file + 1}`}
            className="flex-1"
          />
        }
        right={
          <div className="flex min-h-0 flex-1 flex-col">
            {count > 0 && (
              <Grid
                key={file}
                ref={grid}
                className="h-28 shrink-0"
                theme={settings.gridTheme}
                columns={columns}
                initialData={[row]}
                ariaLabel={`Answer row for file ${file + 1}`}
                onChange={(data) => setTyped((t) => ({ ...t, [file]: data[0] }))}
                onLeaveCell={(_r, c) => check(c)}
                onActiveChange={(_r, c) => {
                  setCol(c)
                  setHint(null)
                }}
                onCommit={(_r, c, v) => check(c, v)}
                cellClass={(_r, c) => {
                  const ch = checks[`${file}:${c}`]
                  return ch ? (ch.correct ? 'bg-emerald-100' : 'bg-red-100') : undefined
                }}
              />
            )}
            <div
              className="min-h-0 flex-1 space-y-4 overflow-y-auto border-t border-slate-200 p-4 dark:border-slate-700"
              aria-live="polite"
            >
              {hint && (
                <div className="rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm text-sky-950 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100">
                  <strong>{FIELDS[hint].header}:</strong> {FIELDS[hint].hint}
                </div>
              )}
              {last && (
                <div
                  className={`rounded-lg border p-3 ${last.check.correct ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950' : 'border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950'}`}
                >
                  <p className="mb-2 text-sm font-semibold">
                    {FIELDS[last.field].header}: {last.check.correct ? 'Correct' : 'Not quite'}
                  </p>
                  {!last.check.correct && (
                    <DiffView expected={last.check.expected} typed={last.check.typed} />
                  )}
                  {!last.check.correct && <p className="mt-2 text-sm">{FIELDS[last.field].hint}</p>}
                </div>
              )}
              <p className="text-xs text-slate-500">
                Type as in the exam: Tab moves right, and each cell is checked when you leave it.
                Press <span className="kbd">Alt+U</span> to flag a cell you are unsure of.
              </p>
            </div>
          </div>
        }
      />
    </div>
  )
}
