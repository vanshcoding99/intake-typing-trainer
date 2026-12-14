import { useRef, useState } from 'react'
import { makeMembership } from '../../data/generator'
import { FIRST_NAMES, HARD_LAST_NAMES, LAST_NAMES } from '../../data/names'
import { Rng, randomSeed } from '../../data/rng'
import { FictionalNote } from '../../components/Disclaimer'
import { SelectField } from '../../components/Field'
import { formatClock } from '../../components/useNow'
import { useHistory } from '../../store/history'
import { useProgress } from '../../store/progress'
import { compareFiles, compareMembership, explainOrder, type MemberFile } from './filing'
import { TrainerHeader } from './TrainerHeader'

const TRICKY: [string, string][] = [
  ['MacDonald', 'McDonald'],
  ["O'Brien", 'Oakes'],
  ['Van der Berg', 'Vance'],
  ['Smith-Nakamura', 'Smithson'],
  ['MacLeod', 'Mackie'],
  ["O'Neill", 'Olsen'],
  ['St. Pierre', 'Stewart'],
  ['De Luca', 'Dean'],
]

export function makeFiles(seed: string, count: number): MemberFile[] {
  const rng = new Rng(`filing:${seed}`)
  const out: MemberFile[] = []
  const used = new Set<string>()
  const add = (last: string, first = rng.pick(FIRST_NAMES)) => {
    const k = `${last}|${first}`
    if (used.has(k)) return
    used.add(k)
    out.push({ id: `${out.length}`, last, first, membership: makeMembership(rng) })
  }
  for (const pair of rng.shuffle(TRICKY).slice(0, Math.ceil(count / 5))) pair.forEach((p) => add(p))
  // A shared surname so first names break the tie.
  const shared = rng.pick(LAST_NAMES)
  add(shared)
  add(shared)
  while (out.length < count) add(rng.chance(0.3) ? rng.pick(HARD_LAST_NAMES) : rng.pick(LAST_NAMES))
  return rng.shuffle(out.slice(0, count))
}

export default function FilingTrainer() {
  const [count, setCount] = useState(12)
  const [byNumber, setByNumber] = useState(false)
  const [seed, setSeed] = useState(randomSeed())
  const [order, setOrder] = useState<MemberFile[]>(() => makeFiles(seed, count))
  const [grabbed, setGrabbed] = useState<string | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [checked, setChecked] = useState<null | {
    correctIds: Set<string>
    explanations: string[]
    ms: number
  }>(null)
  const start = useRef(Date.now())
  const [say, setSay] = useState('')
  const refs = useRef(new Map<string, HTMLLIElement>())
  const addHistory = useHistory((s) => s.add)
  const markActive = useProgress((s) => s.markActive)
  const cmp = byNumber ? compareMembership : compareFiles

  const reset = (c = count, num = byNumber) => {
    const sd = randomSeed()
    setSeed(sd)
    setCount(c)
    setByNumber(num)
    setOrder(makeFiles(sd, c))
    setChecked(null)
    setGrabbed(null)
    start.current = Date.now()
  }

  const move = (id: string, to: number) => {
    setOrder((o) => {
      const from = o.findIndex((x) => x.id === id)
      const t = Math.max(0, Math.min(o.length - 1, to))
      if (from === t) return o
      const n = [...o]
      const [it] = n.splice(from, 1)
      n.splice(t, 0, it)
      setSay(`${label(it)} moved to position ${t + 1} of ${o.length}`)
      return n
    })
    setChecked(null)
    requestAnimationFrame(() => refs.current.get(id)?.focus())
  }

  const label = (f: MemberFile) =>
    byNumber ? `${f.membership}, ${f.last}` : `${f.last}, ${f.first}`

  const check = () => {
    const sorted = [...order].sort(cmp)
    const correctIds = new Set(order.filter((f, i) => cmp(f, sorted[i]) === 0).map((f) => f.id))
    const explanations: string[] = []
    for (let k = 0; k < order.length - 1; k++) {
      if (cmp(order[k], order[k + 1]) > 0)
        explanations.push(explainOrder(order[k + 1], order[k], byNumber))
    }
    const ms = Date.now() - start.current
    setChecked({ correctIds, explanations, ms })
    addHistory({
      mode: 'filing',
      label: `${order.length} files by ${byNumber ? 'membership number' : 'surname'}`,
      durationMs: ms,
      accuracy: Math.round((correctIds.size / order.length) * 1000) / 10,
    })
    markActive()
  }

  const onKey = (e: React.KeyboardEvent, f: MemberFile, idx: number) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      setGrabbed((g) => (g === f.id ? null : f.id))
      setSay(
        grabbed === f.id
          ? `Dropped ${label(f)} at position ${idx + 1}`
          : `Picked up ${label(f)}. Use arrow keys to move, Space to drop.`,
      )
    } else if (e.key === 'Escape') {
      setGrabbed(null)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      const d = e.key === 'ArrowUp' ? -1 : 1
      if (grabbed === f.id || e.altKey) move(f.id, idx + d)
      else refs.current.get(order[Math.max(0, Math.min(order.length - 1, idx + d))].id)?.focus()
    } else if (e.key === 'Home' && grabbed === f.id) {
      e.preventDefault()
      move(f.id, 0)
    } else if (e.key === 'End' && grabbed === f.id) {
      e.preventDefault()
      move(f.id, order.length - 1)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <TrainerHeader
        title="Alphabetical Filing"
        blurb="Put the member files in filing order. Drag them, or use the keyboard: Space picks up a file, arrows move it, Space drops it."
      />
      <div className="flex flex-wrap items-end gap-4">
        <div className="w-56">
          <SelectField<string>
            label="Sort by"
            value={byNumber ? 'number' : 'name'}
            onChange={(v) => reset(count, v === 'number')}
            options={[
              { value: 'name', label: 'Surname, then first name' },
              { value: 'number', label: 'Membership number' },
            ]}
          />
        </div>
        <div className="w-40">
          <SelectField<number>
            label="Files"
            value={count}
            onChange={(v) => reset(v)}
            options={[10, 12, 15, 20].map((n) => ({ value: n, label: `${n} files` }))}
          />
        </div>
        <button type="button" className="btn-secondary" onClick={() => reset()}>
          New set
        </button>
        <button type="button" className="btn-primary" onClick={check}>
          Check order
        </button>
      </div>
      {!byNumber && (
        <div className="card p-4 text-sm">
          <strong>Rules:</strong> file letter by letter as written. Ignore spaces, hyphens,
          apostrophes and periods (O'Brien files as OBRIEN, Van der Berg as VANDERBERG). Mc and Mac
          are filed exactly as spelled. When surnames match, the first name decides.
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
        <ol className="space-y-1.5" aria-label="Files in your order">
          {order.map((f, idx) => {
            const ok = checked?.correctIds.has(f.id)
            return (
              <li
                key={f.id}
                ref={(el) => {
                  if (el) refs.current.set(f.id, el)
                  else refs.current.delete(f.id)
                }}
                tabIndex={0}
                draggable
                aria-roledescription="sortable file"
                aria-grabbed={grabbed === f.id}
                aria-label={`${idx + 1}. ${label(f)}${grabbed === f.id ? ', picked up' : ''}`}
                onKeyDown={(e) => onKey(e, f, idx)}
                onDragStart={(e) => {
                  setDragId(f.id)
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', f.id)
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragId && dragId !== f.id) move(dragId, idx)
                }}
                onDragEnd={() => setDragId(null)}
                className={`flex cursor-grab items-center gap-3 rounded-lg border-2 bg-white px-3 py-2 shadow-sm dark:bg-slate-900 ${
                  grabbed === f.id
                    ? 'border-accent-600 ring-2 ring-accent-600/30'
                    : checked
                      ? ok
                        ? 'border-emerald-500'
                        : 'border-red-500'
                      : 'border-slate-200 dark:border-slate-700'
                } ${dragId === f.id ? 'opacity-50' : ''}`}
              >
                <span className="w-6 text-right text-xs tabular-nums text-slate-400">
                  {idx + 1}
                </span>
                <span className="flex-1">
                  {byNumber ? (
                    <>
                      <span className="font-mono">{f.membership}</span>{' '}
                      <span className="text-sm text-slate-500">{`${f.last}, ${f.first}`}</span>
                    </>
                  ) : (
                    <>
                      <span className="font-semibold">{f.last}</span>, {f.first}
                    </>
                  )}
                </span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    tabIndex={-1}
                    className="btn-ghost px-1.5 py-0.5"
                    onClick={() => move(f.id, idx - 1)}
                    aria-label={`Move ${label(f)} up`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="btn-ghost px-1.5 py-0.5"
                    onClick={() => move(f.id, idx + 1)}
                    aria-label={`Move ${label(f)} down`}
                  >
                    ↓
                  </button>
                </span>
              </li>
            )
          })}
        </ol>
        <div className="space-y-3" aria-live="polite">
          {checked ? (
            <div className="card p-5">
              <h2 className="text-lg font-semibold">
                {checked.correctIds.size} of {order.length} in the right place ·{' '}
                {formatClock(checked.ms)}
              </h2>
              {checked.explanations.length ? (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm">
                  {checked.explanations.map((x, k) => (
                    <li key={k}>{x}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm">Perfect filing order.</p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Check your order to see which files are out of place and why.
            </p>
          )}
          <p className="sr-only">{say}</p>
        </div>
      </div>
      <FictionalNote />
    </div>
  )
}
