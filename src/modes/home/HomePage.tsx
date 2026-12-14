import { Link } from 'react-router-dom'
import { useHistory } from '../../store/history'
import { currentStreak, useProgress } from '../../store/progress'
import { useSettings } from '../../store/settings'
import { examReady } from '../../store/examReady'
import { ACTIVITIES } from './activities'

export default function HomePage() {
  const entries = useHistory((s) => s.entries)
  const days = useProgress((s) => s.activeDays)
  const settings = useSettings()
  const lastExam = entries.find((e) => e.mode === 'exam')
  const ready = examReady(entries, settings.targetAccuracy, settings.targetKph)
  const streak = currentStreak([...days, ...entries.map((e) => e.date.slice(0, 10))])
  return (
    <div className="mx-auto max-w-6xl space-y-10 p-6">
      <section className="grid items-center gap-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
            Practise the handwritten intake form typing test
          </h1>
          <p className="mt-4 max-w-2xl text-slate-600 dark:text-slate-300">
            Hearing centre clerk and assistant candidates are often given a stack of about 11 or 12
            paper intake forms, each filled in by hand by a different person, some blurry or hard to
            read. The job is to type every person's details into a spreadsheet as fast and
            accurately as you can. This site recreates that test with realistic messy forms and a
            sheet that behaves like Google Sheets, then shows exactly where you lost time and
            accuracy.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/exam" className="btn-primary px-6 py-3 text-base">
              Start practice exam
            </Link>
            <Link to="/learn" className="btn-secondary px-6 py-3 text-base">
              Read the tips first
            </Link>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            All people and data on this site are fictional. Nothing leaves your browser.
          </p>
        </div>
        <div className="card p-5">
          <h2 className="font-semibold">Your latest</h2>
          {lastExam ? (
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-slate-500">Last exam</dt>
                <dd className="font-semibold">
                  <Link className="underline" to={`/results/${lastExam.id}`}>
                    {lastExam.label}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Net KPH</dt>
                <dd className="text-xl font-bold tabular-nums">
                  {lastExam.netKph?.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Accuracy</dt>
                <dd className="text-xl font-bold tabular-nums">{lastExam.accuracy}%</dd>
              </div>
              <div>
                <dt className="text-slate-500">Streak</dt>
                <dd className="text-xl font-bold tabular-nums">
                  {streak} day{streak === 1 ? '' : 's'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-500">Exam ready</dt>
                <dd
                  className={
                    ready.ready ? 'font-semibold text-emerald-700 dark:text-emerald-400' : ''
                  }
                >
                  {ready.ready
                    ? 'Yes, your last 3 exams met the target'
                    : `${ready.met} of the last 3 Normal or Hard exams met the target`}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              No exams yet. A good start: one Easy exam to learn the sheet, then Practice Mode on
              Normal, then the Character Trainer for anything you misread.
            </p>
          )}
        </div>
      </section>

      {(['test', 'trainer', 'learn'] as const).map((g) => (
        <section key={g} aria-labelledby={`g-${g}`}>
          <h2 id={`g-${g}`} className="mb-3 text-lg font-semibold">
            {g === 'test' ? 'Tests' : g === 'trainer' ? 'Trainers' : 'Learn'}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ACTIVITIES.filter((a) => a.group === g).map((a) => (
              <li key={a.title}>
                <Link
                  to={a.to}
                  className="card block h-full p-4 transition-colors hover:border-accent-500"
                >
                  <span className="font-semibold">{a.title}</span>
                  <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                    {a.blurb}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
