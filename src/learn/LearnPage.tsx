import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useHistory } from '../store/history'
import { useProgress } from '../store/progress'
import { LOCATION_NOTE, SECTIONS, type LearnSection } from './content'

export default function LearnPage() {
  const { id } = useParams()
  const section = SECTIONS.find((s) => s.id === id)
  const scores = useProgress((s) => s.quizScores)
  if (section) return <SectionView key={section.id} section={section} />
  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Learn</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-300">
        Short lesson cards, each with a quiz. Your best quiz scores are saved.
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {SECTIONS.map((s) => {
          const q = scores[s.id]
          return (
            <li key={s.id}>
              <Link to={`/learn/${s.id}`} className="card block h-full p-5 hover:border-accent-500">
                <span className="text-lg font-semibold">{s.title}</span>
                <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                  {s.summary}
                </span>
                <span className="mt-3 block text-xs text-slate-500">
                  {s.cards.length} cards · {s.quiz.length} quiz questions
                  {q ? ` · last quiz ${q.score} of ${q.total}` : ''}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="mt-6 text-sm text-slate-500">{LOCATION_NOTE}</p>
    </div>
  )
}

function SectionView({ section }: { section: LearnSection }) {
  const [tab, setTab] = useState<'cards' | 'quiz'>('cards')
  return (
    <div className="mx-auto max-w-3xl space-y-5 p-6">
      <div>
        <Link to="/learn" className="text-sm text-accent-700 underline dark:text-accent-500">
          All lessons
        </Link>
        <h1 className="mt-1 text-2xl font-bold">{section.title}</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">{section.summary}</p>
      </div>
      <div
        role="tablist"
        aria-label="Lesson"
        className="flex gap-1 border-b border-slate-200 dark:border-slate-700"
      >
        {(['cards', 'quiz'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${tab === t ? 'border-accent-700 text-accent-800 dark:text-accent-100' : 'border-transparent text-slate-500'}`}
          >
            {t === 'cards' ? 'Lesson' : 'Quiz'}
          </button>
        ))}
      </div>
      {tab === 'cards' ? (
        <div className="space-y-4">
          {section.cards.map((c) => (
            <section key={c.title} className="card p-5">
              <h2 className="font-semibold">{c.title}</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
                {c.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </section>
          ))}
          {section.id === 'hearing' && <p className="text-sm text-slate-500">{LOCATION_NOTE}</p>}
          <button type="button" className="btn-primary" onClick={() => setTab('quiz')}>
            Take the quiz
          </button>
        </div>
      ) : (
        <Quiz section={section} />
      )}
    </div>
  )
}

function Quiz({ section }: { section: LearnSection }) {
  const [answers, setAnswers] = useState<(number | null)[]>(() => section.quiz.map(() => null))
  const [submitted, setSubmitted] = useState(false)
  const recordQuiz = useProgress((s) => s.recordQuiz)
  const markActive = useProgress((s) => s.markActive)
  const addHistory = useHistory((s) => s.add)
  const [start] = useState(() => Date.now())
  const score = section.quiz.filter((q, i) => answers[i] === q.answer).length

  const submit = () => {
    setSubmitted(true)
    recordQuiz(section.id, score, section.quiz.length)
    markActive()
    addHistory({
      mode: 'quiz',
      label: section.title,
      durationMs: Date.now() - start,
      accuracy: Math.round((score / section.quiz.length) * 1000) / 10,
    })
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      {section.quiz.map((q, i) => (
        <fieldset key={q.q} className="card p-5">
          <legend className="sr-only">Question {i + 1}</legend>
          <p className="font-medium">
            {i + 1}. {q.q}
          </p>
          <div className="mt-3 space-y-1.5">
            {q.options.map((o, k) => {
              const chosen = answers[i] === k
              const tone = !submitted
                ? ''
                : k === q.answer
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950'
                  : chosen
                    ? 'border-red-500 bg-red-50 dark:bg-red-950'
                    : ''
              return (
                <label
                  key={o}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${tone || 'border-slate-200 dark:border-slate-700'}`}
                >
                  <input
                    type="radio"
                    name={`q${i}`}
                    checked={chosen}
                    disabled={submitted}
                    onChange={() => setAnswers((a) => a.map((x, j) => (j === i ? k : x)))}
                  />
                  {o}
                </label>
              )
            })}
          </div>
          {submitted && (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{q.explain}</p>
          )}
        </fieldset>
      ))}
      <div aria-live="polite">
        {submitted ? (
          <div className="flex items-center gap-4">
            <p className="text-lg font-semibold">
              {score} of {section.quiz.length} correct
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setAnswers(section.quiz.map(() => null))
                setSubmitted(false)
              }}
            >
              Try again
            </button>
          </div>
        ) : (
          <button type="submit" className="btn-primary" disabled={answers.some((a) => a === null)}>
            Check answers
          </button>
        )}
      </div>
    </form>
  )
}
