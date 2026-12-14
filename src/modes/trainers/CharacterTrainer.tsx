import { useEffect, useMemo, useRef, useState } from 'react'
import { FOCUS_SETS } from '../../data/confusables'
import { Rng } from '../../data/rng'
import { HandwrittenText } from '../../components/HandwrittenText'
import { FictionalNote } from '../../components/Disclaimer'
import { SelectField } from '../../components/Field'
import { useProgress } from '../../store/progress'
import { useHistory } from '../../store/history'
import { align } from '../../scoring/diff'
import { ConfusionHeatmap } from '../progress/ConfusionHeatmap'
import { checkAnswer, makeItem, type ItemKind } from './characters'
import { TrainerHeader } from './TrainerHeader'

const ROUND = 20

export default function CharacterTrainer() {
  const progress = useProgress()
  const addHistory = useHistory((s) => s.add)
  const [sets, setSets] = useState<string[]>([])
  const [kind, setKind] = useState<ItemKind>('chars')
  const [flash, setFlash] = useState(1500)
  const [hard, setHard] = useState(true)
  const [n, setN] = useState(0)
  const [answer, setAnswer] = useState('')
  const [visible, setVisible] = useState(true)
  const [result, setResult] = useState<null | { ok: boolean; target: string; typed: string }>(null)
  const [streak, setStreak] = useState(0)
  const [best, setBest] = useState(0)
  const [round, setRound] = useState({ done: 0, right: 0, start: Date.now() })
  const [finished, setFinished] = useState(false)
  const rngRef = useRef(new Rng(`chars:${Date.now()}`))
  const inputRef = useRef<HTMLInputElement>(null)

  // Stats are read when the item is made, not on every change.
  // n forces a fresh prompt.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const item = useMemo(
    () => makeItem(kind, sets, useProgress.getState().charStats, rngRef.current),
    [kind, sets, n],
  )

  useEffect(() => {
    setVisible(true)
    setAnswer('')
    inputRef.current?.focus()
    if (!flash) return
    const id = window.setTimeout(() => setVisible(false), flash)
    return () => window.clearTimeout(id)
  }, [n, flash, item])

  const submit = () => {
    if (result) {
      next()
      return
    }
    const ok = checkAnswer(item.kind, item.text, answer)
    setResult({ ok, target: item.text, typed: answer.trim() })
    setVisible(true)
    setStreak((s) => {
      const v = ok ? s + 1 : 0
      setBest((b) => Math.max(b, v))
      return v
    })
    // Record each character, aligned with what was typed.
    const target = item.kind === 'postal' ? item.text.replace(/\s/g, '') : item.text
    const typed =
      item.kind === 'postal' ? answer.trim().replace(/\s/g, '').toUpperCase() : answer.trim()
    if (item.kind === 'surnames') {
      for (const p of align(target.toLowerCase(), typed.toLowerCase()))
        if (p.e) progress.recordChar(p.e, p.e === p.t, p.t ?? '')
    } else {
      for (const p of align(target, typed))
        if (p.e) progress.recordChar(p.e, p.e === p.t, p.t ?? '')
    }
    const r = { ...round, done: round.done + 1, right: round.right + (ok ? 1 : 0) }
    setRound(r)
    if (r.done >= ROUND) {
      addHistory({
        mode: 'characters',
        label: `${ROUND} prompts, ${kind === 'chars' ? 'characters' : kind}`,
        durationMs: Date.now() - r.start,
        accuracy: Math.round((r.right / r.done) * 1000) / 10,
      })
    }
  }

  const next = () => {
    if (round.done >= ROUND) {
      setFinished(true)
      return
    }
    setResult(null)
    setN((x) => x + 1)
  }

  const restart = () => {
    setRound({ done: 0, right: 0, start: Date.now() })
    setFinished(false)
    setResult(null)
    setStreak(0)
    setN((x) => x + 1)
  }

  const weak = Object.entries(progress.charStats)
    .filter(([, s]) => s.seen >= 2 && s.wrong > 0)
    .map(([c, s]) => ({ c, rate: s.wrong / s.seen, s }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 8)

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <TrainerHeader
        title="Character Trainer"
        blurb="A handwritten prompt flashes up. Type what you see and press Enter. Characters you miss come up more often."
      />
      <div className="card grid gap-4 p-5 sm:grid-cols-4">
        <SelectField<ItemKind>
          label="Prompts"
          value={kind}
          onChange={(v) => {
            setKind(v)
            restart()
          }}
          options={[
            { value: 'chars', label: 'Single characters' },
            { value: 'pairs', label: 'Digit pairs' },
            { value: 'postal', label: 'Postal codes' },
            { value: 'surnames', label: 'Surnames' },
            { value: 'mixed', label: 'Mixed' },
          ]}
        />
        <SelectField<number>
          label="Show for"
          value={flash}
          onChange={setFlash}
          options={[
            { value: 700, label: '0.7 seconds' },
            { value: 1500, label: '1.5 seconds' },
            { value: 3000, label: '3 seconds' },
            { value: 0, label: 'Until I answer' },
          ]}
        />
        <SelectField<string>
          label="Writing"
          value={hard ? 'messy' : 'neat'}
          onChange={(v) => setHard(v === 'messy')}
          options={[
            { value: 'neat', label: 'Neat to cursive' },
            { value: 'messy', label: 'Messy' },
          ]}
        />
        <div className="text-sm">
          <div className="label">Streak</div>
          <div className="text-2xl font-bold tabular-nums">
            {streak} <span className="text-sm font-normal text-slate-500">best {best}</span>
          </div>
        </div>
        <fieldset className="sm:col-span-4">
          <legend className="label mb-2">Focus sets (none selected means all)</legend>
          <div className="flex flex-wrap gap-2">
            {FOCUS_SETS.map((s) => {
              const on = sets.includes(s.id)
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={on}
                  className={`rounded-full border px-3 py-1 font-mono text-sm ${on ? 'border-accent-700 bg-accent-700 text-white' : 'border-slate-300 dark:border-slate-600'}`}
                  onClick={() => {
                    setSets((x) => (on ? x.filter((i) => i !== s.id) : [...x, s.id]))
                    restart()
                  }}
                >
                  {s.label}
                </button>
              )
            })}
          </div>
        </fieldset>
      </div>

      {finished ? (
        <div className="card p-8 text-center">
          <h2 className="text-xl font-bold">Round complete</h2>
          <p className="mt-2 text-lg">
            {round.right} of {round.done} correct ({Math.round((round.right / round.done) * 100)}%).
            Best streak {best}.
          </p>
          <button type="button" className="btn-primary mt-4" onClick={restart}>
            Another round
          </button>
        </div>
      ) : (
        <form
          className="card flex flex-col items-center gap-5 p-8"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <p className="text-sm text-slate-500">
            Prompt {Math.min(round.done + 1, ROUND)} of {ROUND} · {round.right} correct
          </p>
          <div className="grid h-36 place-items-center">
            {visible ? (
              <HandwrittenText
                key={n}
                text={item.text}
                seed={`${n}-${item.text}`}
                label="Handwritten prompt"
                fontPool={hard ? 'messy' : 'cursive'}
                size={item.kind === 'chars' || item.kind === 'pairs' ? 90 : 60}
                jitter={hard ? 0.8 : 0.4}
                messiness={hard ? 0.6 : 0.2}
                blur={hard ? 0.7 : 0.2}
                className="rounded-lg shadow"
              />
            ) : (
              <span className="text-sm text-slate-400">Hidden. What did you see?</span>
            )}
          </div>
          <label className="w-full max-w-sm">
            <span className="sr-only">Your answer</span>
            <input
              ref={inputRef}
              className="input w-full text-center font-mono text-2xl"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              readOnly={!!result}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder="Type it here"
            />
          </label>
          <div aria-live="polite" className="min-h-14 text-center">
            {result && (
              <>
                <p
                  className={`text-lg font-semibold ${result.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}
                >
                  {result.ok ? 'Correct' : 'Not quite'}
                </p>
                {!result.ok && (
                  <p className="text-sm">
                    It was <code className="kbd text-base">{result.target}</code>, you typed{' '}
                    <code className="kbd text-base">{result.typed || '(nothing)'}</code>
                  </p>
                )}
              </>
            )}
          </div>
          <button type="submit" className="btn-primary">
            {result ? 'Next (Enter)' : 'Check (Enter)'}
          </button>
        </form>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5" aria-label="Weakest characters">
          <h2 className="mb-3 font-semibold">Weakest characters</h2>
          {weak.length ? (
            <ul className="space-y-1.5 text-sm">
              {weak.map((w) => (
                <li key={w.c} className="flex items-center gap-3">
                  <span className="kbd w-8 text-center text-base">{w.c}</span>
                  <span className="tabular-nums">{Math.round(w.rate * 100)}% missed</span>
                  <span className="text-slate-500">
                    ({w.s.wrong} of {w.s.seen})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              Answer a few prompts to see which characters trip you up.
            </p>
          )}
        </section>
        <section className="card p-5" aria-label="Confusion matrix">
          <h2 className="mb-3 font-semibold">Confusion matrix</h2>
          <ConfusionHeatmap confusion={progress.confusion} />
        </section>
      </div>
      <FictionalNote />
    </div>
  )
}
