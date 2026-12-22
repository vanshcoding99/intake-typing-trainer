import { useEffect, useRef, useState } from 'react'
import type { FieldKey } from '../../data/fields'
import { Rng } from '../../data/rng'
import type { RenderedForm } from '../../forms/renderer'
import { Modal } from '../../components/Modal'
import { speak } from '../multitask/speech'
import {
  acknowledge,
  answerQuestion,
  askBack,
  autoReturns,
  dueTrick,
  fireTrick,
  giveFile,
  type TrickState,
} from './tricks'

type Answers = Record<FieldKey, string>[]

/** Fires tricks on schedule and brings back files the manager returns on their own. */
export function useTrickEngine(opts: {
  state: TrickState | undefined
  startedAt: number | null
  typed: string[][]
  answers: Answers
  fields: FieldKey[]
  currentFile: number
  canBluffTime: boolean
  ready: boolean
  seed: string
  onChange(next: TrickState): void
}) {
  const latest = useRef(opts)
  latest.current = opts
  const rng = useRef(new Rng(`tricks-run:${opts.seed}:${Date.now()}`))
  useEffect(() => {
    const id = window.setInterval(() => {
      const o = latest.current
      const st = o.state
      if (!st || !o.startedAt || !o.ready) return
      const now = Date.now()
      let next = autoReturns(st, now, (f) => o.answers[f]?.lastName ?? 'that')
      if (next !== st) {
        speak(next.toast?.text ?? '')
        o.onChange(next)
        return
      }
      // Wait while another dialog (a phone call, the submit box) is open.
      if (document.querySelector('dialog[open]')) return
      const rows = o.typed.filter((r) => r.some((v) => v.trim())).length
      const ev = dueTrick(st, rows, o.startedAt, now)
      if (!ev) return
      next = fireTrick(st, ev, {
        answers: o.answers,
        fields: o.fields,
        position: Math.max(0, st.hand.indexOf(o.currentFile)),
        now,
        rng: rng.current,
        canBluffTime: o.canBluffTime,
      })
      const said = next.request?.text ?? (next.toast?.at === now ? next.toast.text : '')
      if (said) speak(said)
      o.onChange(next)
    }, 1000)
    return () => window.clearInterval(id)
  }, [])
  return rng
}

function Bubble({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <section
      className="fixed bottom-10 left-4 z-40 w-[min(400px,92vw)] rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-slate-900 shadow-2xl dark:bg-amber-100"
      role="dialog"
      data-manager-request
      aria-live="assertive"
      aria-label={label}
    >
      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-800">Manager</p>
      {children}
    </section>
  )
}

/** The manager's current request: hand over a file, answer a question, or take an instruction. */
export function ManagerRequestCard({
  state,
  fileLabel,
  currentFile,
  onChange,
  onGive,
  rng,
}: {
  state: TrickState
  fileLabel: string
  currentFile: number
  onChange(next: TrickState): void
  onGive(file: number): void
  rng: Rng
}) {
  const req = state.request
  const [answer, setAnswer] = useState('')
  useEffect(() => setAnswer(''), [req?.eventId])
  if (!req) return null
  const text = <p className="text-base font-medium">&ldquo;{req.text}&rdquo;</p>
  if (req.kind === 'borrow') {
    return (
      <Bubble label="The manager wants a file">
        {text}
        <p className="mt-2 text-xs text-slate-600">
          Find the right file in your pile and open it, then hand it over.
        </p>
        <button
          type="button"
          className="btn-primary mt-3 w-full"
          onClick={() => {
            onChange(giveFile(state, currentFile, Date.now(), rng))
            onGive(currentFile)
          }}
        >
          Hand over the file on screen ({fileLabel})
        </button>
      </Bubble>
    )
  }
  if (req.kind === 'question') {
    return (
      <Bubble label="The manager has a question">
        {text}
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            onChange(answerQuestion(state, answer.trim(), Date.now()))
          }}
        >
          <label className="sr-only" htmlFor="mgr-answer">
            Your answer
          </label>
          <input
            id="mgr-answer"
            className="input flex-1 bg-white text-slate-900"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            autoComplete="off"
            placeholder="Read it from the file"
          />
          <button type="submit" className="btn-primary">
            Tell them
          </button>
        </form>
      </Bubble>
    )
  }
  return (
    <Bubble label={req.kind === 'update' ? 'A message slip' : 'An instruction from the manager'}>
      {req.kind === 'update' && (
        <p className="mb-1 text-xs text-slate-600">Hands you a message slip:</p>
      )}
      {text}
      <button
        type="button"
        className="btn-primary mt-3 w-full"
        onClick={() => onChange(acknowledge(state, Date.now()))}
      >
        {req.kind === 'update' ? 'Put the slip on my desk' : 'OK'}
      </button>
    </Bubble>
  )
}

/** Something the manager says in passing. Disappears after a few seconds. */
export function ManagerToast({ state, now }: { state: TrickState; now: number }) {
  const t = state.toast
  if (!t || now - t.at > 9000) return null
  return (
    <div
      className="pointer-events-none fixed right-4 top-32 z-40 w-[min(460px,92vw)] rounded-lg border border-amber-500 bg-amber-50 px-4 py-2 text-sm text-slate-900 shadow-lg"
      role="status"
    >
      <span className="font-bold text-amber-800">Manager: </span>
      {t.text}
    </div>
  )
}

/** Toolbar buttons: talk to the manager, read message slips, and a notepad. */
export function DeskTools({
  state,
  answers,
  onChange,
}: {
  state: TrickState
  answers: Answers
  onChange(next: TrickState): void
}) {
  const [open, setOpen] = useState<null | 'manager' | 'slips' | 'notes'>(null)
  const name = (f: number) => answers[f]?.lastName ?? 'that'
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])
  const toggle = (k: typeof open) => setOpen((o) => (o === k ? null : k))
  return (
    <div className="relative flex items-center gap-1" ref={ref}>
      <button
        type="button"
        className="btn-secondary px-2.5 py-1 text-sm"
        aria-expanded={open === 'manager'}
        onClick={() => toggle('manager')}
      >
        Manager
      </button>
      <button
        type="button"
        className="btn-secondary px-2.5 py-1 text-sm"
        aria-expanded={open === 'slips'}
        onClick={() => toggle('slips')}
      >
        Slips{state.slips.length ? ` (${state.slips.length})` : ''}
      </button>
      <button
        type="button"
        className="btn-secondary px-2.5 py-1 text-sm"
        aria-expanded={open === 'notes'}
        onClick={() => toggle('notes')}
      >
        Notepad
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-80 rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 shadow-xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
          {open === 'manager' && (
            <>
              <p className="font-semibold">Talk to the manager</p>
              {state.desk.length ? (
                <ul className="mt-2 space-y-2">
                  {state.desk.map((d) => (
                    <li key={d.file} className="flex items-center justify-between gap-2">
                      <span>You gave them the {name(d.file)} file.</span>
                      <button
                        type="button"
                        className="btn-primary px-2 py-1 text-xs"
                        onClick={() => {
                          const r = askBack(state, d.file, Date.now(), name(d.file))
                          speak(r.state.toast?.text ?? '')
                          onChange(r.state)
                        }}
                      >
                        Ask for it back
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-500">The manager has none of your files.</p>
              )}
            </>
          )}
          {open === 'slips' && (
            <>
              <p className="font-semibold">Message slips on your desk</p>
              {state.slips.length ? (
                <ul className="mt-2 space-y-2">
                  {state.slips.map((s) => (
                    <li
                      key={s.eventId}
                      className="rounded border border-amber-300 bg-amber-50 p-2 text-slate-900"
                    >
                      {s.text}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1 text-slate-500">No slips yet.</p>
              )}
            </>
          )}
          {open === 'notes' && (
            <label className="block">
              <span className="font-semibold">Notepad</span>
              <span className="block text-xs text-slate-500">
                Write instructions down the moment you hear them.
              </span>
              <textarea
                className="input mt-2 h-32 w-full"
                value={state.notes}
                onChange={(e) => onChange({ ...state, notes: e.target.value })}
                autoFocus
              />
            </label>
          )}
        </div>
      )}
    </div>
  )
}

/** The top part of a form, with the name, membership number and date of birth. */
function NameStrip({ form, label }: { form: RenderedForm | null; label: string }) {
  return (
    <div
      className="relative h-[170px] w-[min(480px,60vw)] shrink-0 overflow-hidden rounded border border-slate-300 bg-slate-200"
      aria-label={label}
      role="img"
    >
      {form && (
        <img
          src={form.url}
          alt=""
          draggable={false}
          className="absolute left-0 w-full"
          // Show the band from about 8% of the page down, where the name rows are.
          style={{ top: 'calc(min(480px, 60vw) * -0.1035)' }}
        />
      )}
    </div>
  )
}

/** At the end of the test, put the files in order and hand them to the manager. */
export function HandInModal({
  open,
  state,
  forms,
  onCancel,
  onHandIn,
}: {
  open: boolean
  state: TrickState
  forms: (RenderedForm | null)[]
  onCancel(): void
  onHandIn(order: number[]): void
}) {
  const [order, setOrder] = useState<number[]>(state.hand)
  const [drag, setDrag] = useState<number | null>(null)
  useEffect(() => {
    if (open) setOrder(state.hand)
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return
    const next = [...order]
    const [x] = next.splice(from, 1)
    next.splice(to, 0, x)
    setOrder(next)
  }
  return (
    <Modal open={open} onClose={onCancel} title="Hand the files to the manager" wide>
      <p className="text-sm">
        You are holding <strong>{order.length} files</strong>. Arrange them the way you want to hand
        them in. The top of the list is the top of the pile. Drag a file, or use the arrow buttons.
      </p>
      <ol className="mt-4 space-y-2">
        {order.map((f, i) => (
          <li
            key={f}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (drag !== null) move(drag, i)
              setDrag(null)
            }}
            className={`flex items-center gap-3 rounded-lg border p-2 ${drag === i ? 'border-accent-600 bg-accent-50 dark:bg-slate-800' : 'border-slate-200 dark:border-slate-700'}`}
          >
            <span className="w-6 text-right font-mono text-sm tabular-nums">{i + 1}</span>
            <NameStrip form={forms[f]} label={`File in position ${i + 1}`} />
            <span className="ml-auto flex flex-col gap-1">
              <button
                type="button"
                className="btn-secondary px-2 py-0.5 text-xs"
                onClick={() => move(i, i - 1)}
                disabled={i === 0}
                aria-label={`Move file ${i + 1} up`}
              >
                ▲
              </button>
              <button
                type="button"
                className="btn-secondary px-2 py-0.5 text-xs"
                onClick={() => move(i, i + 1)}
                disabled={i === order.length - 1}
                aria-label={`Move file ${i + 1} down`}
              >
                ▼
              </button>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Back to my desk
        </button>
        <button type="button" className="btn-primary" onClick={() => onHandIn(order)}>
          Hand in and finish
        </button>
      </div>
    </Modal>
  )
}
