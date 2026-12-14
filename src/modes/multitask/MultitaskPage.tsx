import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Rng } from '../../data/rng'
import { FictionalNote } from '../../components/Disclaimer'
import { useHistory, type InterruptionResult } from '../../store/history'
import { useProgress } from '../../store/progress'
import { useSettings } from '../../store/settings'
import { speechAvailable } from './speech'
import { InterruptionModal, makeInterruption, type Interruption } from './Interruptions'

export default function MultitaskPage() {
  const [item, setItem] = useState<Interruption | null>(null)
  const [log, setLog] = useState<Omit<InterruptionResult, 'resumeMs'>[]>([])
  const rng = useRef(new Rng(`multitask:${Date.now()}`))
  const addHistory = useHistory((s) => s.add)
  const markActive = useProgress((s) => s.markActive)
  const sound = useSettings((s) => s.sound)
  const right = log.filter((x) => x.correct).length

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Multitasking</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          At the front desk the phone rings and members walk up while you are typing. In an exam
          with interruptions turned on, one of these comes up every 1 to 3 minutes and the clock
          keeps running. Practise them on their own here first.
        </p>
      </div>
      <div className="card space-y-3 p-5 text-sm">
        <p>
          <strong>Phone calls:</strong> the caller speaks their name, callback number and what they
          need. Take a message on the slip, or book them into an open slot in the appointment book.
          Use Replay if you missed something, or show the transcript.
        </p>
        <p>
          <strong>Counter questions:</strong> a member asks a quick question. Pick the best answer
          (keys 1 to 4).
        </p>
        {(!speechAvailable() || !sound) && (
          <p className="text-amber-700 dark:text-amber-400">
            {sound
              ? 'Your browser has no speech voices, so calls show a transcript.'
              : 'Sound is off in Settings, so calls show a transcript.'}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="btn-primary"
          onClick={() => setItem(makeInterruption(rng.current, 'call'))}
        >
          Practise a phone call
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => setItem(makeInterruption(rng.current, 'counter'))}
        >
          Practise a counter question
        </button>
        <Link to="/exam?interruptions=1" className="btn-ghost">
          Exam with interruptions
        </Link>
      </div>
      {log.length > 0 && (
        <section className="card p-5" aria-label="This session">
          <h2 className="font-semibold">
            This session: {right} of {log.length} handled well
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {log.map((x, i) => (
              <li key={i}>
                <span
                  className={
                    x.correct
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }
                >
                  {x.correct ? '✓' : '✗'}
                </span>{' '}
                {x.kind === 'call' ? 'Phone call' : 'Counter'}: {x.detail} ·{' '}
                {(x.responseMs / 1000).toFixed(1)} s
              </li>
            ))}
          </ul>
        </section>
      )}
      <InterruptionModal
        item={item}
        onDone={(r) => {
          setLog((l) => [...l, r])
          addHistory({
            mode: 'multitask',
            label: r.kind === 'call' ? 'Phone call' : 'Counter question',
            durationMs: r.responseMs,
            accuracy: r.correct ? 100 : 0,
          })
          markActive()
        }}
        onClose={() => setItem(null)}
      />
      <FictionalNote />
    </div>
  )
}
