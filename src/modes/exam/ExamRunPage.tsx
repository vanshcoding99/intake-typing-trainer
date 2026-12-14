import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FIELDS } from '../../data/fields'
import { FormViewer, type FormViewerHandle } from '../../forms/FormViewer'
import { Grid, type GridHandle } from '../../grid/Grid'
import { useExam } from '../../store/exam'
import { SplitPane } from '../../components/SplitPane'
import { Modal } from '../../components/Modal'
import { FICTIONAL } from '../../components/Disclaimer'
import { formatClock, useNow } from '../../components/useNow'
import { useExamSource } from './useExamSource'
import { submitExam } from './submitExam'
import { Interruptions } from '../multitask/Interruptions'
import { useIsSmallScreen } from '../../components/useIsSmallScreen'
import { useCustomSetList } from '../custom/customSetStore'

export default function ExamRunPage() {
  const session = useExam((s) => s.session)
  const update = useExam((s) => s.update)
  const end = useExam((s) => s.end)
  const navigate = useNavigate()
  const source = useExamSource(session)
  const viewer = useRef<FormViewerHandle>(null)
  const grid = useRef<GridHandle>(null)
  const [confirm, setConfirm] = useState(false)
  const [lastClosed, setLastClosed] = useState<number | null>(null)
  const submitted = useRef(false)
  const small = useIsSmallScreen()
  const customSets = useCustomSetList()

  const count = source.answers.length
  const file = session ? Math.min(session.currentFile, Math.max(0, count - 1)) : 0
  const columns = useMemo(
    () => source.fields.map((f) => ({ header: FIELDS[f].header, width: FIELDS[f].width })),
    [source.fields],
  )
  const now = useNow(500, !!session?.startedAt)
  const elapsed = session?.startedAt ? now - session.startedAt : 0
  const limitMs = (session?.config.timeLimit ?? 0) * 1000
  const remaining = limitMs ? limitMs - elapsed : 0

  const goFile = useCallback(
    (i: number, moveGrid = true) => {
      if (!session || count === 0) return
      const n = Math.max(0, Math.min(count - 1, i))
      update({ currentFile: n })
      if (moveGrid) grid.current?.select(n, 0)
    },
    [session, count, update],
  )

  const doSubmit = useCallback(() => {
    const s = useExam.getState().session
    if (!s || submitted.current) return
    submitted.current = true
    const id = submitExam(
      s,
      source.fields,
      source.answers,
      customSets.find((c) => c.id === s.customSetId)?.name,
    )
    end()
    navigate(`/results/${id}`, { replace: true })
  }, [source.fields, source.answers, end, navigate, customSets])

  useEffect(() => {
    if (limitMs && session?.startedAt && remaining <= 0) doSubmit()
  }, [limitMs, remaining, session?.startedAt, doSubmit])

  // Page shortcuts use Alt so they never clash with the sheet or the browser.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      const v = viewer.current
      const map: Record<string, () => void> = {
        BracketRight: () => goFile(file + 1),
        BracketLeft: () => goFile(file - 1),
        Equal: () => v?.zoomIn(),
        NumpadAdd: () => v?.zoomIn(),
        Minus: () => v?.zoomOut(),
        NumpadSubtract: () => v?.zoomOut(),
        Digit0: () => v?.reset(),
        KeyW: () => v?.fitWidth(),
        KeyR: () => v?.rotate(),
        KeyG: () => goFile(file),
      }
      const fn = map[e.code]
      if (fn) {
        e.preventDefault()
        fn()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [file, goFile])

  useEffect(() => {
    grid.current?.focus()
  }, [source.ready])

  if (!session) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="text-lg">There is no exam in progress.</p>
        <Link to="/exam" className="btn-primary mt-4">
          Set up an exam
        </Link>
      </div>
    )
  }

  if (source.error) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="text-lg">{source.error}</p>
        <button
          type="button"
          className="btn-primary mt-4"
          onClick={() => {
            end()
            navigate('/exam')
          }}
        >
          Back to setup
        </button>
      </div>
    )
  }

  const emptyCells = session.typed
    .slice(0, count)
    .flat()
    .filter((v) => !v.trim()).length
  const form = source.forms[file]

  return (
    <div className="flex h-[calc(100dvh-49px)] flex-col">
      {small && (
        <p className="bg-amber-100 px-4 py-2 text-sm text-amber-900" role="note">
          Exam Mode works best on a computer with a keyboard. The trainers and Learn section work
          well on phones.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-secondary px-2.5 py-1"
            onClick={() => goFile(file - 1)}
            disabled={file === 0}
            title="Previous file (Alt+[)"
          >
            ‹ Prev
          </button>
          <span
            className="min-w-24 text-center text-sm font-semibold tabular-nums"
            aria-live="polite"
          >
            File {file + 1} of {count}
          </span>
          <button
            type="button"
            className="btn-secondary px-2.5 py-1"
            onClick={() => goFile(file + 1)}
            disabled={file >= count - 1}
            title="Next file (Alt+])"
          >
            Next ›
          </button>
        </div>
        <div
          className="flex max-w-[40vw] gap-1 overflow-x-auto py-0.5"
          role="list"
          aria-label="Files"
        >
          {source.forms.map((f, i) => (
            <button
              key={i}
              type="button"
              role="listitem"
              onClick={() => goFile(i)}
              className={`relative h-10 w-8 shrink-0 overflow-hidden rounded border-2 bg-slate-200 ${i === file ? 'border-accent-600' : 'border-transparent hover:border-slate-400'}`}
              aria-label={`File ${i + 1}`}
              aria-current={i === file}
            >
              {f && (
                <img
                  src={f.url}
                  alt=""
                  className="h-full w-full object-cover object-top"
                  draggable={false}
                />
              )}
              <span className="absolute bottom-0 right-0 rounded-tl bg-white/90 px-0.5 text-[9px] font-bold text-slate-800">
                {i + 1}
              </span>
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-xs text-slate-500 lg:inline">{FICTIONAL}</span>
          <span
            className={`rounded-md px-2 py-1 font-mono text-sm tabular-nums ${limitMs && remaining < 60_000 ? 'bg-red-100 text-red-800' : 'bg-slate-100 dark:bg-slate-800'}`}
            role="timer"
            aria-label={limitMs ? 'Time remaining' : 'Time elapsed'}
          >
            {session.startedAt
              ? formatClock(limitMs ? remaining : elapsed)
              : limitMs
                ? formatClock(limitMs)
                : 'Starts when you type'}
          </span>
          <button type="button" className="btn-primary py-1.5" onClick={() => setConfirm(true)}>
            Submit
          </button>
        </div>
      </div>
      <SplitPane
        storageKey="itt-split"
        left={
          <FormViewer
            ref={viewer}
            src={form?.url ?? null}
            width={form?.width ?? 1200}
            height={form?.height ?? 1553}
            label={`Scanned intake form, file ${file + 1} of ${count}`}
            className="flex-1"
          />
        }
        right={
          count > 0 ? (
            <Grid
              ref={grid}
              className="flex-1"
              theme={session.theme}
              columns={columns}
              initialData={session.typed}
              initialFlags={new Set(session.flags)}
              highlightRow={file}
              ariaLabel="Answer sheet"
              onChange={(data, flags) => update({ typed: data, flags: [...flags] })}
              onKeystroke={(n) => {
                const s = useExam.getState().session
                if (!s) return
                if (lastClosed) {
                  const log = [...s.interruptionLog]
                  const last = log[log.length - 1]
                  if (last && last.resumeMs === null)
                    log[log.length - 1] = { ...last, resumeMs: Date.now() - lastClosed }
                  update({ interruptionLog: log })
                  setLastClosed(null)
                }
                update({ keystrokes: s.keystrokes + n, startedAt: s.startedAt ?? Date.now() })
              }}
              onEnterNextRow={(_from, to) => {
                if (session.autoAdvance && to < count) goFile(to, false)
              }}
            />
          ) : (
            <div className="grid flex-1 place-items-center text-sm text-slate-500">Preparing…</div>
          )
        }
      />
      <footer className="border-t border-slate-200 px-3 py-1 text-center text-[11px] text-slate-500 dark:border-slate-800">
        {FICTIONAL} Independent practice tool. Not affiliated with or endorsed by Costco Wholesale.
      </footer>
      <Interruptions
        enabled={session.interruptions}
        running={!!session.startedAt}
        onResult={(r) => {
          const s = useExam.getState().session
          if (s) update({ interruptionLog: [...s.interruptionLog, r] })
        }}
        onClosed={(at) => {
          setLastClosed(at)
          setTimeout(() => grid.current?.focus(), 0)
        }}
      />
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Submit your test?">
        {emptyCells > 0 ? (
          <p className="text-sm">
            <strong>{emptyCells} cells are empty.</strong> Some fields are blank on the forms, but
            check you have not skipped any by accident.
          </p>
        ) : (
          <p className="text-sm">Every cell has something in it.</p>
        )}
        <p className="mt-2 text-sm text-slate-500">
          You cannot change your answers after submitting.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setConfirm(false)}
            autoFocus
          >
            Keep typing
          </button>
          <button type="button" className="btn-primary" onClick={doSubmit}>
            Submit and see results
          </button>
        </div>
      </Modal>
    </div>
  )
}
