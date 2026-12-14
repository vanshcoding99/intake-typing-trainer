import { Link } from 'react-router-dom'

export function TrainerHeader({ title, blurb }: { title: string; blurb: string }) {
  return (
    <div>
      <Link to="/trainers" className="text-sm text-accent-700 underline dark:text-accent-500">
        All trainers
      </Link>
      <h1 className="mt-1 text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-300">{blurb}</p>
    </div>
  )
}
