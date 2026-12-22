import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PAPER_STYLES, PRESETS, type Level, type PaperStyle } from '../../data/difficulty'
import { FIELDS, orderFields } from '../../data/fields'
import { randomSeed } from '../../data/rng'
import type { GridThemeName } from '../../grid/themes'
import { useExam } from '../../store/exam'
import { configFor, useSettings } from '../../store/settings'
import { FictionalNote } from '../../components/Disclaimer'
import { useCustomSetList } from '../custom/customSetStore'
import { makeTrickState, TRICK_LEVELS, type TrickLevel } from './tricks'

const LEVELS: { id: Level; title: string; blurb: string }[] = [
  { id: 'easy', title: 'Easy', blurb: 'Neat print, no blur.' },
  { id: 'normal', title: 'Normal', blurb: 'Cursive writing, some blur.' },
  {
    id: 'hard',
    title: 'Hard',
    blurb: 'Messy writing, stains, corrections, look-alike characters.',
  },
  { id: 'custom', title: 'Custom', blurb: 'Your own mix, set on the Settings page.' },
]

const TIME_LIMITS = [0, 5, 10, 15, 20, 30, 45, 60]

export default function ExamSetupPage() {
  const settings = useSettings()
  const navigate = useNavigate()
  const { session, start, end } = useExam()
  const customSets = useCustomSetList()
  const [level, setLevel] = useState<Level>(settings.defaultLevel)
  const [files, setFiles] = useState(12)
  const [limit, setLimit] = useState(0)
  const [seed, setSeed] = useState(randomSeed())
  const [theme, setTheme] = useState<GridThemeName>(settings.gridTheme)
  const [params] = useSearchParams()
  const [interruptions, setInterruptions] = useState(params.get('interruptions') === '1')
  const [autoAdvance, setAutoAdvance] = useState(settings.autoAdvance)
  const [source, setSource] = useState<string>('generated')
  const tp = params.get('tricks')
  const [trickLevel, setTrickLevel] = useState<TrickLevel | 'off'>(
    tp === 'lots' ? 'lots' : tp === 'some' || tp === '1' ? 'some' : 'off',
  )

  const cfg = configFor(level, settings)
  const fields = orderFields(cfg.fields)
  const customSet = customSets.find((c) => c.id === source)

  const begin = () => {
    const finalSeed = seed.trim() || randomSeed()
    const useTricks = trickLevel !== 'off' && !customSet
    start(
      {
        mode: 'exam',
        seed: finalSeed,
        config: { ...cfg, fileCount: customSet ? customSet.count : files, timeLimit: limit * 60 },
        fields: customSet ? customSet.fields : fields,
        customSetId: customSet?.id,
        interruptions,
        theme,
        autoAdvance,
        tricks: useTricks ? makeTrickState(finalSeed, files, trickLevel) : undefined,
      },
      (customSet ? customSet.count : files) + 3,
    )
    navigate('/exam/run')
  }

  return (
    <div className="mx-auto max-w-4xl p-6">
      <h1 className="text-2xl font-bold">Practice exam</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-300">
        Type each handwritten form into the sheet, one row per file. The timer starts on your first
        keystroke.
      </p>
      <FictionalNote className="mt-1" />

      {session?.mode === 'exam' && (
        <div className="card mt-6 flex flex-wrap items-center justify-between gap-3 border-accent-500 p-4">
          <div>
            <p className="font-semibold">You have an exam in progress.</p>
            <p className="text-sm text-slate-500">
              Seed {session.seed}, {session.config.fileCount} files.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={end}>
              Discard it
            </button>
            <Link to="/exam/run" className="btn-primary">
              Resume
            </Link>
          </div>
        </div>
      )}

      <form
        className="mt-6 space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          begin()
        }}
      >
        <fieldset>
          <legend className="mb-2 font-semibold">Difficulty</legend>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {LEVELS.map((l) => (
              <label
                key={l.id}
                className={`card cursor-pointer p-4 has-[:checked]:border-accent-600 has-[:checked]:ring-2 has-[:checked]:ring-accent-600/30 ${source !== 'generated' ? 'opacity-50' : ''}`}
              >
                <input
                  type="radio"
                  name="level"
                  value={l.id}
                  checked={level === l.id}
                  onChange={() => setLevel(l.id)}
                  className="sr-only"
                  disabled={source !== 'generated'}
                />
                <span className="font-semibold">{l.title}</span>
                <span className="mt-1 block text-sm text-slate-600 dark:text-slate-400">
                  {l.blurb}
                  {l.id !== 'custom' && ` ${configFor(l.id, settings).fields.length} columns.`}
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-slate-500">
            Columns: {fields.map((f) => FIELDS[f].header).join(', ')}
            {level === 'custom' && (
              <>
                {' '}
                <Link
                  className="text-accent-700 underline dark:text-accent-500"
                  to="/settings#custom"
                >
                  Edit custom settings
                </Link>
              </>
            )}
          </p>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label">Form style</span>
            <select
              className="input mt-1 w-full"
              value={settings.paper}
              onChange={(e) => settings.set({ paper: e.target.value as PaperStyle })}
              disabled={source !== 'generated'}
            >
              {PAPER_STYLES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-slate-500">
              {PAPER_STYLES.find((p) => p.id === settings.paper)?.blurb} The clinic styles follow
              the layout of real hearing centre intake forms, with made-up people.
            </span>
          </label>
          <label className="block">
            <span className="label">Forms</span>
            <select
              className="input mt-1 w-full"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="generated">Generated forms</option>
              {customSets.map((c) => (
                <option key={c.id} value={c.id}>
                  Custom set: {c.name} ({c.count} files)
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-slate-500">
              Add your own scanned forms on the{' '}
              <Link className="underline" to="/custom">
                custom sets
              </Link>{' '}
              page. Only use forms filled in with made-up information.
            </span>
          </label>
          <label className="block">
            <span className="label">Number of files: {files}</span>
            <input
              type="range"
              min={5}
              max={20}
              value={files}
              onChange={(e) => setFiles(Number(e.target.value))}
              className="mt-2 w-full accent-accent-700"
              disabled={source !== 'generated'}
            />
          </label>
          <label className="block">
            <span className="label">Time limit</span>
            <select
              className="input mt-1 w-full"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
            >
              {TIME_LIMITS.map((t) => (
                <option key={t} value={t}>
                  {t === 0 ? 'None (elapsed time shown)' : `${t} minutes`}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Seed</span>
            <div className="mt-1 flex gap-2">
              <input
                className="input flex-1"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                aria-describedby="seed-help"
              />
              <button type="button" className="btn-secondary" onClick={() => setSeed(randomSeed())}>
                Random
              </button>
            </div>
            <span id="seed-help" className="mt-1 block text-xs text-slate-500">
              The same seed always gives the same forms, so you can retry a test or share it.
            </span>
          </label>
          <label className="block">
            <span className="label">Spreadsheet look</span>
            <select
              className="input mt-1 w-full"
              value={theme}
              onChange={(e) => setTheme(e.target.value as GridThemeName)}
            >
              <option value="sheets">Google Sheets style</option>
              <option value="excel">Excel style</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Manager mind games</span>
            <select
              className="input mt-1 w-full"
              value={source === 'generated' ? trickLevel : 'off'}
              onChange={(e) => setTrickLevel(e.target.value as TrickLevel | 'off')}
              disabled={source !== 'generated'}
            >
              {TRICK_LEVELS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-slate-500">
              {TRICK_LEVELS.find((t) => t.id === trickLevel)?.blurb}{' '}
              {trickLevel !== 'off' &&
                'Nobody reminds you of anything. Rows are matched to files by name, so you can type them in any order. '}
              <Link className="underline" to="/learn/mindgames">
                Read about the mind games
              </Link>
            </span>
          </label>
          <div className="space-y-3">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-accent-700"
                checked={interruptions}
                onChange={(e) => setInterruptions(e.target.checked)}
              />
              <span>
                <span className="label">Multitasking interruptions</span>
                <span className="block text-xs text-slate-500">
                  Phone calls and counter questions every 1 to 3 minutes. The timer keeps running.
                </span>
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-4 accent-accent-700"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
              />
              <span>
                <span className="label">Auto-advance</span>
                <span className="block text-xs text-slate-500">
                  Show the next file when Enter moves you to the next row.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary px-6 py-3 text-base">
            Start exam
          </button>
          <span className="text-sm text-slate-500">
            {PRESETS.normal.fileCount} files is typical of the real test. Press{' '}
            <span className="kbd">Alt+/</span> for shortcuts.
          </span>
        </div>
      </form>
    </div>
  )
}
