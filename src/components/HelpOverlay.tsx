import { useEffect, useState } from 'react'
import { SHORTCUTS } from '../lib/shortcuts'
import { Modal } from './Modal'

export function useHelpOverlay() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'Slash') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return { open, setOpen }
}

export function HelpOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" wide>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
        On a Mac, use Cmd wherever Ctrl is listed, and Option for Alt.
      </p>
      <div className="grid gap-6 md:grid-cols-3">
        {SHORTCUTS.map((g) => (
          <section key={g.title}>
            <h3 className="mb-2 font-semibold">{g.title}</h3>
            <dl className="space-y-1.5 text-sm">
              {g.items.map((s) => (
                <div key={s.keys} className="flex flex-col">
                  <dt>
                    <span className="kbd">{s.keys}</span>
                  </dt>
                  <dd className="text-slate-600 dark:text-slate-400">{s.action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  )
}
