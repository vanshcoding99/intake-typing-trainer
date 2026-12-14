import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Grid, type GridHandle } from '../../grid/Grid'
import { computeDisplay } from '../../grid/formula'
import { useHistory } from '../../store/history'
import { useProgress } from '../../store/progress'
import { useSettings } from '../../store/settings'
import { READING, TASKS, type SkillTask } from './tasks'

function keyName(e: React.KeyboardEvent): string | null {
  const ctrl = e.ctrlKey || e.metaKey
  if (['Control', 'Meta', 'Shift', 'Alt'].includes(e.key)) return null
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key
  return `${ctrl ? 'Ctrl+' : ''}${e.shiftKey && e.key.length > 1 ? 'Shift+' : ''}${k}`
}

export default function SheetSkillsPage() {
  const done = useProgress((s) => s.sheetSkills)
  const [id, setId] = useState(TASKS[0].id)
  const task = TASKS.find((t) => t.id === id)
  const reading = READING.find((r) => r.id === id)
  const total = TASKS.length + READING.length
  const count = [...TASKS, ...READING].filter((t) => done[t.id]).length

  return (
    <div className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[260px_1fr]">
      <nav aria-label="Sheet skills" className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Sheet Skills</h1>
          <p className="mt-1 text-sm text-slate-500">
            {count} of {total} done
          </p>
        </div>
        {(['Navigation', 'Filling', 'Cleanup'] as const).map((g) => (
          <div key={g}>
            <h2 className="label mb-1">{g}</h2>
            <ul className="space-y-0.5">
              {TASKS.filter((t) => t.group === g).map((t) => (
                <SideItem
                  key={t.id}
                  label={t.title}
                  active={id === t.id}
                  done={!!done[t.id]}
                  onClick={() => setId(t.id)}
                />
              ))}
            </ul>
          </div>
        ))}
        <div>
          <h2 className="label mb-1">Reading</h2>
          <ul className="space-y-0.5">
            {READING.map((r) => (
              <SideItem
                key={r.id}
                label={r.title}
                active={id === r.id}
                done={!!done[r.id]}
                onClick={() => setId(r.id)}
              />
            ))}
          </ul>
        </div>
        <Link
          to="/sandbox"
          className="block text-sm text-accent-700 underline dark:text-accent-500"
        >
          Free practice sheet
        </Link>
      </nav>
      <div className="min-w-0">
        {task && <TaskView key={task.id} task={task} />}
        {reading && (
          <section className="card p-6">
            <h2 className="text-xl font-semibold">{reading.title}</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed">
              {reading.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <ReadButton id={reading.id} />
          </section>
        )}
      </div>
    </div>
  )
}

function SideItem({
  label,
  active,
  done,
  onClick,
}: {
  label: string
  active: boolean
  done: boolean
  onClick(): void
}) {
  return (
    <li>
      <button
        type="button"
        aria-current={active ? 'true' : undefined}
        onClick={onClick}
        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm ${active ? 'bg-accent-50 font-semibold dark:bg-accent-800/30' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
      >
        <span
          aria-label={done ? 'done' : 'not done'}
          className={done ? 'text-emerald-600' : 'text-slate-300'}
        >
          {done ? '✓' : '○'}
        </span>
        {label}
      </button>
    </li>
  )
}

function ReadButton({ id }: { id: string }) {
  const done = useProgress((s) => !!s.sheetSkills[id])
  const complete = useProgress((s) => s.completeSkill)
  return (
    <button type="button" className="btn-primary mt-5" disabled={done} onClick={() => complete(id)}>
      {done ? 'Marked as read' : 'Mark as read'}
    </button>
  )
}

function TaskView({ task }: { task: SkillTask }) {
  const theme = useSettings((s) => s.gridTheme)
  const complete = useProgress((s) => s.completeSkill)
  const markActive = useProgress((s) => s.markActive)
  const addHistory = useHistory((s) => s.add)
  const [run, setRun] = useState(0)
  const [raw, setRaw] = useState(task.data)
  const [active, setActive] = useState(task.start)
  const [keys, setKeys] = useState<Set<string>>(new Set())
  const [clicked, setClicked] = useState(false)
  const [solved, setSolved] = useState(false)
  const grid = useRef<GridHandle>(null)
  const startAt = useRef(Date.now())
  const ctx = useMemo(
    () => ({ raw, display: computeDisplay(task.headers, raw), active, keys, clicked }),
    [raw, active, keys, clicked, task.headers],
  )

  useEffect(() => {
    const t = setTimeout(() => {
      grid.current?.select(task.start.r, task.start.c)
      grid.current?.focus()
    }, 0)
    return () => clearTimeout(t)
  }, [run, task])

  useEffect(() => {
    if (solved || !task.check(ctx)) return
    setSolved(true)
    complete(task.id)
    markActive()
    addHistory({
      mode: 'sheet-skills',
      label: task.title,
      durationMs: Date.now() - startAt.current,
      accuracy: 100,
    })
  }, [ctx, solved, task, complete, markActive, addHistory])

  const reset = () => {
    setRun((r) => r + 1)
    setRaw(task.data)
    setActive(task.start)
    setKeys(new Set())
    setClicked(false)
    setSolved(false)
    startAt.current = Date.now()
  }

  const hint = solved ? null : task.hint(ctx)
  return (
    <div className="space-y-4">
      <section className="card p-5">
        <p className="label">{task.group}</p>
        <h2 className="text-xl font-semibold">{task.title}</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          {task.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <div aria-live="polite" className="mt-3 min-h-6 text-sm">
          {solved ? (
            <p className="font-semibold text-emerald-700 dark:text-emerald-400">
              Done. Nicely handled.
            </p>
          ) : hint ? (
            <p className="text-amber-700 dark:text-amber-400">{hint}</p>
          ) : null}
        </div>
        <button type="button" className="btn-secondary mt-2" onClick={reset}>
          Reset task
        </button>
      </section>
      <div
        className="card flex h-[360px] overflow-hidden"
        onKeyDownCapture={(e) => {
          const k = keyName(e)
          if (k) setKeys((s) => (s.has(k) ? s : new Set(s).add(k)))
        }}
      >
        <Grid
          key={run}
          ref={grid}
          className="flex-1"
          theme={theme}
          columns={task.headers.map((h) => ({ header: h, width: 170 }))}
          initialData={task.data}
          onChange={(d) => setRaw(d)}
          onActiveChange={(r, c) => setActive({ r, c })}
          onCellClick={() => setClicked(true)}
          ariaLabel={`Practice sheet for ${task.title}`}
        />
      </div>
    </div>
  )
}
