import { useEffect, useMemo, useRef, useState } from 'react'
import { Rng } from '../../data/rng'
import { digitsOnly } from '../../data/formats'
import { kph } from '../../scoring/results'
import { FictionalNote } from '../../components/Disclaimer'
import { SelectField, Toggle } from '../../components/Field'
import { formatClock, useNow } from '../../components/useNow'
import { Stat } from '../../components/Stat'
import { useHistory } from '../../store/history'
import { useProgress } from '../../store/progress'
import { makeTenKeyPrompt, makeTypingText, wpm } from './drills'
import { TrainerHeader } from './TrainerHeader'

export default function DrillsPage() {
  const [tab, setTab] = useState<'tenkey' | 'typing'>('tenkey')
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <TrainerHeader
        title="Speed Drills"
        blurb="Short timed runs to build raw speed: numbers on the numeric keypad, and full-keyboard typing."
      />
      <div
        role="tablist"
        aria-label="Drill"
        className="flex gap-1 border-b border-slate-200 dark:border-slate-700"
      >
        {(
          [
            ['tenkey', '10-key numbers'],
            ['typing', 'Typing warm-up'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === id ? 'border-accent-700 text-accent-800 dark:text-accent-100' : 'border-transparent text-slate-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'tenkey' ? <TenKey /> : <Typing />}
      <FictionalNote />
    </div>
  )
}

function TenKey() {
  const [kind, setKind] = useState<'membership' | 'phone' | 'mixed'>('mixed')
  const [duration, setDuration] = useState(60)
  const [allowTop, setAllowTop] = useState(false)
  const [run, setRun] = useState(0)
  const rng = useMemo(() => new Rng(`tenkey:${run}:${Date.now()}`), [run])
  const [prompt, setPrompt] = useState(() => makeTenKeyPrompt(rng, kind))
  const [value, setValue] = useState('')
  const [start, setStart] = useState<number | null>(null)
  const [stats, setStats] = useState({ items: 0, right: 0, digits: 0, keys: 0 })
  const [warn, setWarn] = useState('')
  const [done, setDone] = useState(false)
  const [last, setLast] = useState<null | boolean>(null)
  const now = useNow(250, !!start && !done)
  const input = useRef<HTMLInputElement>(null)
  const addHistory = useHistory((s) => s.add)
  const markActive = useProgress((s) => s.markActive)
  const elapsed = start ? Math.min(duration * 1000, now - start) : 0

  useEffect(() => {
    if (start && !done && elapsed >= duration * 1000) {
      setDone(true)
      addHistory({
        mode: 'drill-10key',
        label: `10-key, ${duration / 60} min, ${kind}`,
        durationMs: duration * 1000,
        netKph: kph(stats.digits, duration * 1000),
        accuracy: stats.items ? Math.round((stats.right / stats.items) * 1000) / 10 : 0,
      })
      markActive()
    }
  }, [elapsed, start, done, duration, kind, stats, addHistory, markActive])

  const restart = () => {
    setRun((r) => r + 1)
    setStart(null)
    setStats({ items: 0, right: 0, digits: 0, keys: 0 })
    setDone(false)
    setValue('')
    setLast(null)
    setPrompt(makeTenKeyPrompt(new Rng(`tk:${Date.now()}`), kind))
    setTimeout(() => input.current?.focus(), 0)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (done) return
    if (e.key === 'Enter') {
      e.preventDefault()
      const target = digitsOnly(prompt)
      const ok = value === target
      setStats((s) => ({
        ...s,
        items: s.items + 1,
        right: s.right + (ok ? 1 : 0),
        digits: s.digits + (ok ? target.length : 0),
      }))
      setLast(ok)
      setValue('')
      setPrompt(makeTenKeyPrompt(rng, kind))
      return
    }
    if (/^\d$/.test(e.key)) {
      if (!allowTop && !e.code.startsWith('Numpad')) {
        e.preventDefault()
        setWarn(
          'Use the numeric keypad (turn on "Allow top-row digits" if your keyboard has none).',
        )
        return
      }
      setWarn('')
      if (!start) setStart(Date.now())
      setStats((s) => ({ ...s, keys: s.keys + 1 }))
    }
  }

  return (
    <div className="space-y-5">
      <div className="card grid gap-4 p-5 sm:grid-cols-3">
        <SelectField
          label="Numbers"
          value={kind}
          onChange={(v) => {
            setKind(v)
            setPrompt(makeTenKeyPrompt(rng, v))
          }}
          options={[
            { value: 'mixed', label: 'Membership and phone' },
            { value: 'membership', label: 'Membership numbers' },
            { value: 'phone', label: 'Phone numbers' },
          ]}
        />
        <SelectField<number>
          label="Length"
          value={duration}
          onChange={setDuration}
          options={[30, 60, 120].map((s) => ({
            value: s,
            label: s < 60 ? `${s} seconds` : `${s / 60} minute${s > 60 ? 's' : ''}`,
          }))}
        />
        <Toggle
          label="Allow top-row digits"
          checked={allowTop}
          onChange={setAllowTop}
          help="For laptops without a numeric keypad."
        />
      </div>
      {done ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              label="Net KPH"
              value={kph(stats.digits, duration * 1000).toLocaleString()}
              sub="correct digits per hour"
            />
            <Stat label="Gross KPH" value={kph(stats.keys, duration * 1000).toLocaleString()} />
            <Stat
              label="Accuracy"
              value={`${stats.items ? Math.round((stats.right / stats.items) * 100) : 0}%`}
              sub={`${stats.right} of ${stats.items} numbers`}
            />
            <Stat label="Numbers" value={stats.items} />
          </div>
          <button type="button" className="btn-primary" onClick={restart}>
            Go again
          </button>
        </div>
      ) : (
        <div className="card flex flex-col items-center gap-4 p-8">
          <div className="font-mono text-4xl tracking-wider tabular-nums" aria-live="polite">
            {prompt}
          </div>
          <label className="w-full max-w-xs">
            <span className="sr-only">Type the digits, then Enter</span>
            <input
              ref={input}
              inputMode="numeric"
              className="input w-full text-center font-mono text-2xl"
              value={value}
              onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))}
              onKeyDown={onKeyDown}
              autoComplete="off"
              autoFocus
              placeholder="Digits only, then Enter"
            />
          </label>
          <div className="flex items-center gap-4 text-sm">
            <span role="timer" className="font-mono">
              {start
                ? formatClock(duration * 1000 - elapsed)
                : `${formatClock(duration * 1000)} starts on your first digit`}
            </span>
            {last !== null && (
              <span
                className={
                  last ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'
                }
              >
                {last ? 'Correct' : 'Missed the last one'}
              </span>
            )}
          </div>
          {warn && (
            <p className="text-sm text-amber-700 dark:text-amber-400" role="alert">
              {warn}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Typing() {
  const [duration, setDuration] = useState(60)
  const [run, setRun] = useState(0)
  const text = useMemo(() => makeTypingText(new Rng(`typing:${run}:${Date.now()}`)), [run])
  const [typed, setTyped] = useState('')
  const [keys, setKeys] = useState({ total: 0, wrong: 0 })
  const [start, setStart] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const now = useNow(250, !!start && !done)
  const elapsed = start ? Math.min(duration * 1000, now - start) : 0
  const input = useRef<HTMLTextAreaElement>(null)
  const addHistory = useHistory((s) => s.add)
  const markActive = useProgress((s) => s.markActive)
  let correct = 0
  for (let i = 0; i < typed.length; i++) if (typed[i] === text[i]) correct++
  const accuracy = keys.total ? Math.round(((keys.total - keys.wrong) / keys.total) * 1000) / 10 : 0

  useEffect(() => {
    if (start && !done && elapsed >= duration * 1000) {
      setDone(true)
      addHistory({
        mode: 'drill-typing',
        label: `Typing warm-up, ${duration / 60} min`,
        durationMs: duration * 1000,
        wpm: wpm(correct, duration * 1000),
        netKph: kph(correct, duration * 1000),
        accuracy,
      })
      markActive()
    }
  }, [elapsed, start, done, duration, correct, accuracy, addHistory, markActive])

  const restart = () => {
    setRun((r) => r + 1)
    setTyped('')
    setKeys({ total: 0, wrong: 0 })
    setStart(null)
    setDone(false)
    setTimeout(() => input.current?.focus(), 0)
  }

  const onChange = (v: string) => {
    if (done) return
    if (!start) setStart(Date.now())
    if (v.length > typed.length) {
      const added = v.slice(typed.length)
      let wrong = 0
      for (let i = 0; i < added.length; i++) if (added[i] !== text[typed.length + i]) wrong++
      setKeys((k) => ({ total: k.total + added.length, wrong: k.wrong + wrong }))
    }
    setTyped(v.slice(0, text.length))
  }

  // Show a window of text around the caret.
  const from = Math.max(0, typed.lastIndexOf(' ', Math.max(0, typed.length - 60)) + 1)
  const view = text.slice(from, from + 260)

  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-end gap-4 p-5">
        <div className="w-48">
          <SelectField<number>
            label="Length"
            value={duration}
            onChange={(v) => {
              setDuration(v)
              restart()
            }}
            options={[
              { value: 60, label: '1 minute' },
              { value: 180, label: '3 minutes' },
            ]}
          />
        </div>
        <span role="timer" className="ml-auto font-mono text-lg">
          {formatClock(duration * 1000 - elapsed)}
        </span>
        <span className="text-sm">
          {wpm(correct, elapsed || 1)} WPM · {accuracy || 100}%
        </span>
      </div>
      {done ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Stat
              label="WPM"
              value={wpm(correct, duration * 1000)}
              sub="correct characters ÷ 5 per minute"
            />
            <Stat label="Accuracy" value={`${accuracy}%`} sub={`${keys.wrong} wrong keystrokes`} />
            <Stat label="Net KPH" value={kph(correct, duration * 1000).toLocaleString()} />
          </div>
          <button type="button" className="btn-primary" onClick={restart}>
            Go again
          </button>
        </div>
      ) : (
        <div className="card relative p-6" onClick={() => input.current?.focus()}>
          <p className="select-none font-mono text-lg leading-relaxed" aria-hidden="true">
            {[...view].map((ch, k) => {
              const i = from + k
              const t = typed[i]
              const cls =
                i === typed.length
                  ? 'border-b-2 border-accent-600 bg-accent-50 dark:bg-accent-800/40'
                  : t === undefined
                    ? 'text-slate-400'
                    : t === ch
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'bg-red-200 text-red-900'
              return (
                <span key={i} className={cls}>
                  {ch}
                </span>
              )
            })}
          </p>
          <label className="mt-4 block">
            <span className="label">Type the text above. The clock starts on your first key.</span>
            <textarea
              ref={input}
              className="input mt-1 w-full font-mono"
              rows={2}
              value={typed.slice(from)}
              onChange={(e) => onChange(typed.slice(0, from) + e.target.value)}
              onPaste={(e) => e.preventDefault()}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              autoFocus
              aria-describedby="typing-target"
            />
          </label>
          <p id="typing-target" className="sr-only">
            Next words: {text.slice(typed.length, typed.length + 80)}
          </p>
        </div>
      )}
    </div>
  )
}
