import { Link } from 'react-router-dom'

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl p-6">
      <h1 className="text-3xl font-bold">Intake Typing Trainer</h1>
      <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-300">
        Practice typing handwritten hearing centre intake forms into a spreadsheet.
      </p>
      <Link to="/preview" className="btn-primary mt-6">
        Preview sample forms
      </Link>
    </div>
  )
}
