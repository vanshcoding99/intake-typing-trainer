import { useEffect, useRef, useState } from 'react'
import { Rng } from '../../data/rng'
import { Modal } from '../../components/Modal'
import type { InterruptionResult } from '../../store/history'
import { useSettings } from '../../store/settings'
import { speak, speechAvailable, stopSpeaking } from './speech'
import {
  DAYS,
  HOURS,
  VISIT_TYPES,
  checkBooking,
  checkSlip,
  hourLabel,
  makeCall,
  makeCounter,
  slotKey,
  type BookingCall,
  type Call,
  type CounterQuestion,
  type VisitType,
} from './scenarios'

export type Interruption = { kind: 'call'; call: Call } | { kind: 'counter'; q: CounterQuestion }

export function makeInterruption(rng: Rng, kind?: 'call' | 'counter'): Interruption {
  const k = kind ?? (rng.chance(0.6) ? 'call' : 'counter')
  return k === 'call'
    ? { kind: 'call', call: makeCall(rng) }
    : { kind: 'counter', q: makeCounter(rng) }
}

/** A short two-tone ring made with Web Audio. Silent when sound is off. */
function ring(): () => void {
  if (!useSettings.getState().sound || typeof AudioContext === 'undefined') return () => {}
  const ctx = new AudioContext()
  const gain = ctx.createGain()
  gain.gain.value = 0
  gain.connect(ctx.destination)
  for (const f of [440, 480]) {
    const o = ctx.createOscillator()
    o.frequency.value = f
    o.connect(gain)
    o.start()
  }
  const t = ctx.currentTime
  for (let i = 0; i < 4; i++) {
    gain.gain.setValueAtTime(0.06, t + i * 3)
    gain.gain.setValueAtTime(0, t + i * 3 + 1.6)
  }
  return () => void ctx.close()
}

interface ModalProps {
  item: Interruption | null
  onDone(r: Omit<InterruptionResult, 'resumeMs'>): void
  onClose(): void
}

/** One interruption, from ringing to feedback. */
export function InterruptionModal({ item, onDone, onClose }: ModalProps) {
  const [shownAt, setShownAt] = useState(0)
  const [answered, setAnswered] = useState(false)
  const [feedback, setFeedback] = useState<null | { correct: boolean; lines: string[] }>(null)
  const stopRing = useRef<() => void>(() => {})

  useEffect(() => {
    if (!item) return
    setShownAt(Date.now())
    setAnswered(item.kind === 'counter')
    setFeedback(null)
    if (item.kind === 'call') stopRing.current = ring()
    return () => {
      stopRing.current()
      stopSpeaking()
    }
  }, [item])

  const finish = (correct: boolean, lines: string[], detail: string) => {
    stopSpeaking()
    setFeedback({ correct, lines })
    onDone({ kind: item?.kind ?? 'call', correct, responseMs: Date.now() - shownAt, detail })
  }

  const title = !item
    ? ''
    : item.kind === 'counter'
      ? 'A member is at the counter'
      : answered
        ? 'Phone call'
        : 'Phone ringing'
  return (
    <Modal
      open={!!item}
      onClose={() => {}}
      title={title}
      wide={item?.kind === 'call' && answered}
      locked
    >
      <p className="-mt-2 mb-4 text-xs text-slate-500">
        The test clock keeps running. All people and data on this site are fictional.
      </p>
      {item && feedback ? (
        <div role="status">
          <p
            className={`text-lg font-semibold ${feedback.correct ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}
          >
            {feedback.correct ? 'Handled well' : 'Not quite'}
          </p>
          <ul className="mt-2 list-disc pl-5 text-sm">
            {feedback.lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <button type="button" className="btn-primary mt-5" autoFocus onClick={onClose}>
            Back to typing
          </button>
        </div>
      ) : item?.kind === 'call' && !answered ? (
        <div className="flex flex-col items-center gap-4 py-4">
          <div className="animate-pulse text-5xl" aria-hidden="true">
            ☎
          </div>
          <p>The front desk phone is ringing.</p>
          <button
            type="button"
            className="btn-primary"
            autoFocus
            onClick={() => {
              stopRing.current()
              setAnswered(true)
              setTimeout(() => speak(item.call.script), 300)
            }}
          >
            Answer
          </button>
        </div>
      ) : item?.kind === 'call' ? (
        <CallForm call={item.call} onSubmit={finish} />
      ) : item?.kind === 'counter' ? (
        <CounterForm q={item.q} onSubmit={finish} />
      ) : null}
    </Modal>
  )
}

function CallForm({
  call,
  onSubmit,
}: {
  call: Call
  onSubmit(correct: boolean, lines: string[], detail: string): void
}) {
  const canSpeak = speechAvailable() && useSettings.getState().sound
  const [showText, setShowText] = useState(!canSpeak)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')
  const [slot, setSlot] = useState<string | null>(null)
  const [type, setType] = useState<VisitType | ''>('')

  const submit = () => {
    if (call.kind === 'message') {
      const r = checkSlip(call, { name, phone, message })
      onSubmit(
        r.correct,
        r.correct ? ['Name, number and message all taken down.'] : r.problems,
        `message from ${call.first} ${call.last}`,
      )
    } else {
      const r = checkBooking(call, { slot, name, phone, type })
      onSubmit(
        r.correct,
        r.correct
          ? [`Booked ${call.visit.toLowerCase()} on ${call.day} ${call.period}.`]
          : r.problems,
        `booking for ${call.first} ${call.last}`,
      )
    }
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => speak(call.script)}
          disabled={!canSpeak}
        >
          Replay caller
        </button>
        <button
          type="button"
          className="btn-ghost"
          aria-expanded={showText}
          onClick={() => setShowText((x) => !x)}
        >
          {showText ? 'Hide transcript' : 'Show transcript'}
        </button>
        {!canSpeak && (
          <span className="text-xs text-slate-500">
            Speech is off or not available, so the transcript is shown.
          </span>
        )}
      </div>
      {showText && (
        <blockquote className="rounded-lg bg-slate-100 p-3 text-sm italic dark:bg-slate-800">
          {call.script}
        </blockquote>
      )}
      <p className="text-sm">
        {call.kind === 'message'
          ? 'Take a message on the phone slip.'
          : 'Book the caller into an open slot that matches what they asked for.'}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Caller name</span>
          <input
            className="input mt-1 w-full"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            autoComplete="off"
          />
        </label>
        <label className="block">
          <span className="label">Callback number</span>
          <input
            className="input mt-1 w-full"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            autoComplete="off"
          />
        </label>
      </div>
      {call.kind === 'message' ? (
        <label className="block">
          <span className="label">Message</span>
          <textarea
            className="input mt-1 w-full"
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
      ) : (
        <>
          <label className="block w-64">
            <span className="label">Visit type</span>
            <select
              className="input mt-1 w-full"
              value={type}
              onChange={(e) => setType(e.target.value as VisitType)}
            >
              <option value="">Choose…</option>
              {VISIT_TYPES.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <AppointmentBook call={call} slot={slot} onPick={setSlot} />
        </>
      )}
      <button type="submit" className="btn-primary">
        {call.kind === 'message' ? 'Save message' : 'Book it'}
      </button>
    </form>
  )
}

function AppointmentBook({
  call,
  slot,
  onPick,
}: {
  call: BookingCall
  slot: string | null
  onPick(s: string): void
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-xs">
        <caption className="label mb-1 text-left">
          Appointment book, this week (click an open slot)
        </caption>
        <thead>
          <tr>
            <th className="p-1" />
            {DAYS.map((d) => (
              <th key={d} scope="col" className="p-1 font-semibold">
                {d.slice(0, 3)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((h) => (
            <tr key={h}>
              <th
                scope="row"
                className="whitespace-nowrap p-1 text-right font-normal text-slate-500"
              >
                {hourLabel(h)}
              </th>
              {DAYS.map((d) => {
                const k = slotKey(d, h)
                const b = call.booked[k]
                const sel = slot === k
                return (
                  <td key={d} className="p-0.5">
                    {b ? (
                      <div
                        className="truncate rounded bg-slate-200 px-1.5 py-1 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                        title={`${b.name}, ${b.type}`}
                      >
                        {b.name}
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-pressed={sel}
                        aria-label={`${d} ${hourLabel(h)}, open`}
                        onClick={() => onPick(k)}
                        className={`w-full rounded border px-1.5 py-1 ${sel ? 'border-accent-700 bg-accent-700 text-white' : 'border-dashed border-slate-300 hover:border-accent-600 dark:border-slate-600'}`}
                      >
                        {sel ? 'Selected' : 'Open'}
                      </button>
                    )}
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

function CounterForm({
  q,
  onSubmit,
}: {
  q: CounterQuestion
  onSubmit(correct: boolean, lines: string[], detail: string): void
}) {
  const choose = (i: number) =>
    onSubmit(
      i === q.answer,
      [i === q.answer ? q.explain : `Best answer: ${q.options[q.answer]}. ${q.explain}`],
      q.q,
    )
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key)
      if (n >= 1 && n <= q.options.length && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        choose(n - 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  return (
    <div>
      <p className="text-sm text-slate-500">{q.who}:</p>
      <p className="mt-1 text-lg font-medium">&ldquo;{q.q}&rdquo;</p>
      <div className="mt-4 grid gap-2">
        {q.options.map((o, i) => (
          <button
            key={o}
            type="button"
            autoFocus={i === 0}
            className="btn-secondary justify-start text-left"
            onClick={() => choose(i)}
          >
            <span className="kbd mr-2">{i + 1}</span>
            {o}
          </button>
        ))}
      </div>
    </div>
  )
}

export interface InterruptionsProps {
  enabled: boolean
  /** Exam has started (first keystroke). */
  running: boolean
  onResult(r: InterruptionResult): void
  /** Called with the time an interruption closed, to measure time back to typing. */
  onClosed(at: number): void
}

/** Schedules interruptions every 1 to 3 minutes while the exam is running. */
export function Interruptions({ enabled, running, onResult, onClosed }: InterruptionsProps) {
  const [item, setItem] = useState<Interruption | null>(null)
  const rng = useRef(new Rng(`interrupt:${Date.now()}`))

  useEffect(() => {
    if (!enabled || !running || item) return
    const wait = rng.current.int(60, 180) * 1000
    let id = 0
    // Do not ring while another dialog or a manager request is on screen; try again shortly.
    const ring = () => {
      if (document.querySelector('dialog[open], [data-manager-request]'))
        id = window.setTimeout(ring, 15_000)
      else setItem(makeInterruption(rng.current))
    }
    id = window.setTimeout(ring, wait)
    return () => window.clearTimeout(id)
  }, [enabled, running, item])

  return (
    <InterruptionModal
      item={item}
      onDone={(r) => onResult({ ...r, resumeMs: null })}
      onClose={() => {
        setItem(null)
        onClosed(Date.now())
      }}
    />
  )
}
