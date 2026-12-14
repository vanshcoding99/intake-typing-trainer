import { Link } from 'react-router-dom'
import { ACTIVITIES } from '../home/activities'

export default function TrainersPage() {
  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="text-2xl font-bold">Trainers</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-300">
        Short, focused drills for the skills the exam tests. Everything saves to your progress.
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {ACTIVITIES.filter((a) => a.group === 'trainer').map((a) => (
          <li key={a.title}>
            <Link to={a.to} className="card block h-full p-5 hover:border-accent-500">
              <span className="text-lg font-semibold">{a.title}</span>
              <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                {a.blurb}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
