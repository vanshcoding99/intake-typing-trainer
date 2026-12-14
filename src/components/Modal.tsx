import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
  /** Prevent closing with Escape or the backdrop, for things that need an answer. */
  locked?: boolean
}

/** Accessible dialog built on the native dialog element, which traps focus. */
export function Modal({ open, onClose, title, children, wide, locked }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`m-auto rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 ${
        wide ? 'w-[min(960px,94vw)]' : 'w-[min(520px,94vw)]'
      }`}
      onCancel={(e) => {
        e.preventDefault()
        if (!locked) onClose()
      }}
      onClick={(e) => {
        if (!locked && e.target === ref.current) onClose()
      }}
    >
      {open && (
        <div className="max-h-[85vh] overflow-y-auto p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 className="text-lg font-bold">{title}</h2>
            {!locked && (
              <button
                type="button"
                className="btn-ghost -mr-2 -mt-1 px-2"
                onClick={onClose}
                aria-label="Close"
              >
                ✕
              </button>
            )}
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
