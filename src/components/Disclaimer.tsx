export const FICTIONAL = 'All people and data on this site are fictional.'
export const NOT_AFFILIATED =
  'Independent practice tool. Not affiliated with or endorsed by Costco Wholesale.'

export function FictionalNote({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-slate-500 dark:text-slate-400 ${className}`} role="note">
      {FICTIONAL}
    </p>
  )
}
