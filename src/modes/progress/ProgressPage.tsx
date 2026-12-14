import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { FIELDS, type FieldKey } from '../../data/fields'
import { MODE_LABELS, useHistory, type HistoryEntry } from '../../store/history'
import { currentStreak, useProgress } from '../../store/progress'
import { useSettings } from '../../store/settings'
import { examReady } from '../../store/examReady'
import { formatClock } from '../../components/useNow'
import { Stat } from '../../components/Stat'
import { Modal } from '../../components/Modal'
import { ConfusionHeatmap } from './ConfusionHeatmap'

const HUE = '#0d9488'
const AXIS = { fontSize: 11, fill: '#64748b' }

function ChartCard({
  title,
  children,
  empty,
}: {
  title: string
  children: React.ReactNode
  empty?: boolean
}) {
  return (
    <section className="card p-5" aria-label={title}>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {empty ? (
        <p className="py-10 text-center text-sm text-slate-500">
          Finish an exam to see this chart.
        </p>
      ) : (
        <div className="h-56">{children}</div>
      )}
    </section>
  )
}

export default function ProgressPage() {
  const entries = useHistory((s) => s.entries)
  const progress = useProgress()
  const settings = useSettings()
  const [confirmReset, setConfirmReset] = useState(false)
  const [importMsg, setImportMsg] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const exams = useMemo(
    () =>
      entries
        .filter((e) => e.mode === 'exam')
        .slice()
        .reverse(),
    [entries],
  )
  const series = exams.map((e, i) => ({
    n: i + 1,
    date: new Date(e.date).toLocaleDateString(),
    netKph: e.netKph ?? 0,
    accuracy: e.accuracy,
    label: e.label,
  }))
  const ready = examReady(entries, settings.targetAccuracy, settings.targetKph)
  const streak = currentStreak([...progress.activeDays, ...entries.map((e) => e.date.slice(0, 10))])

  const weakFields = useMemo(() => {
    const agg: Partial<Record<FieldKey, { c: number; t: number }>> = {}
    for (const e of entries)
      for (const [k, v] of Object.entries(e.perField ?? {}) as [
        FieldKey,
        { correct: number; total: number },
      ][]) {
        const a = (agg[k] ??= { c: 0, t: 0 })
        a.c += v.correct
        a.t += v.total
      }
    return (Object.entries(agg) as [FieldKey, { c: number; t: number }][])
      .filter(([, v]) => v.t > 0)
      .map(([k, v]) => ({ field: FIELDS[k].header, accuracy: Math.round((v.c / v.t) * 1000) / 10 }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 8)
  }, [entries])

  const best = (mode: HistoryEntry['mode'], pick: (e: HistoryEntry) => number | undefined) => {
    const xs = entries
      .filter((e) => e.mode === mode)
      .map(pick)
      .filter((x): x is number => typeof x === 'number')
    return xs.length ? Math.max(...xs) : null
  }

  const exportData = () => {
    const { set: _s, reset: _r, ...settingsData } = useSettings.getState()
    const p = useProgress.getState()
    const blob = new Blob(
      [
        JSON.stringify(
          {
            app: 'intake-typing-trainer',
            version: 1,
            exportedAt: new Date().toISOString(),
            settings: settingsData,
            history: entries,
            progress: {
              charStats: p.charStats,
              confusion: p.confusion,
              quizScores: p.quizScores,
              sheetSkills: p.sheetSkills,
              activeDays: p.activeDays,
            },
          },
          null,
          1,
        ),
      ],
      { type: 'application/json' },
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `intake-trainer-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const importData = async (file: File) => {
    try {
      const data = JSON.parse(await file.text()) as {
        app?: string
        history?: HistoryEntry[]
        progress?: object
        settings?: object
      }
      if (data.app !== 'intake-typing-trainer' || !Array.isArray(data.history))
        throw new Error('not ours')
      useHistory.getState().replaceAll(data.history)
      if (data.progress) useProgress.getState().replaceAll(data.progress)
      if (data.settings) useSettings.getState().set(data.settings)
      setImportMsg(`Imported ${data.history.length} history entries.`)
    } catch {
      setImportMsg('That file is not a progress export from this site.')
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Progress</h1>
          <p className="text-sm text-slate-500">Everything here is stored only in this browser.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={exportData}>
            Export JSON
          </button>
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void importData(f)
              e.target.value = ''
            }}
          />
          <button
            type="button"
            className="btn-secondary text-red-700 dark:text-red-400"
            onClick={() => setConfirmReset(true)}
          >
            Reset progress
          </button>
        </div>
      </div>
      {importMsg && (
        <p className="text-sm" role="status">
          {importMsg}
        </p>
      )}

      <div
        className={`card flex flex-wrap items-center gap-4 p-5 ${ready.ready ? 'border-emerald-500 ring-2 ring-emerald-500/30' : ''}`}
      >
        <div
          className={`grid size-14 place-items-center rounded-full text-2xl ${ready.ready ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-500 dark:bg-slate-800'}`}
          aria-hidden="true"
        >
          {ready.ready ? '✓' : '○'}
        </div>
        <div className="flex-1">
          <h2 className="font-semibold">{ready.ready ? 'Exam ready' : 'Not exam ready yet'}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {ready.met} of your last {ready.considered || 3} Normal or Hard exams met the target of{' '}
            {settings.targetAccuracy}% accuracy and {settings.targetKph.toLocaleString()} net KPH.
            You need 3 of 3.{' '}
            <Link to="/settings" className="underline">
              Change target
            </Link>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Daily streak" value={`${streak} day${streak === 1 ? '' : 's'}`} />
        <Stat label="Sessions" value={entries.length} />
        <Stat
          label="Best exam net KPH"
          value={best('exam', (e) => e.netKph)?.toLocaleString() ?? 'n/a'}
        />
        <Stat
          label="Best exam accuracy"
          value={
            best('exam', (e) => e.accuracy) !== null ? `${best('exam', (e) => e.accuracy)}%` : 'n/a'
          }
        />
        <Stat
          label="Best 10-key KPH"
          value={best('drill-10key', (e) => e.netKph)?.toLocaleString() ?? 'n/a'}
        />
        <Stat label="Best typing WPM" value={best('drill-typing', (e) => e.wpm) ?? 'n/a'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Net KPH by exam" empty={!series.length}>
          <ResponsiveContainer>
            <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
              <XAxis dataKey="n" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} width={48} />
              <Tooltip
                formatter={(v) => [Number(v).toLocaleString(), 'Net KPH']}
                labelFormatter={(n, p) => `${p?.[0]?.payload?.date ?? ''} exam ${n}`}
              />
              <Line
                type="monotone"
                dataKey="netKph"
                stroke={HUE}
                strokeWidth={2}
                dot={{ r: 4, fill: HUE, strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Accuracy by exam (%)" empty={!series.length}>
          <ResponsiveContainer>
            <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#94a3b8" strokeOpacity={0.2} vertical={false} />
              <XAxis dataKey="n" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                width={36}
                domain={[(min: number) => Math.max(0, Math.floor(min - 5)), 100]}
              />
              <Tooltip
                formatter={(v) => [`${v}%`, 'Accuracy']}
                labelFormatter={(n, p) => `${p?.[0]?.payload?.date ?? ''} exam ${n}`}
              />
              <Line
                type="monotone"
                dataKey="accuracy"
                stroke={HUE}
                strokeWidth={2}
                dot={{ r: 4, fill: HUE, strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Weakest fields (accuracy %)" empty={!weakFields.length}>
          <ResponsiveContainer>
            <BarChart
              data={weakFields}
              layout="vertical"
              margin={{ top: 0, right: 24, bottom: 0, left: 8 }}
              barCategoryGap={4}
            >
              <XAxis
                type="number"
                domain={[0, 100]}
                tick={AXIS}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                type="category"
                dataKey="field"
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                width={110}
              />
              <Tooltip
                formatter={(v) => [`${v}%`, 'Accuracy']}
                cursor={{ fill: '#94a3b8', fillOpacity: 0.12 }}
              />
              <Bar
                dataKey="accuracy"
                fill={HUE}
                radius={[0, 4, 4, 0]}
                maxBarSize={18}
                label={{
                  position: 'right',
                  fontSize: 11,
                  fill: '#64748b',
                  formatter: (v: unknown) => `${v}%`,
                }}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <section className="card p-5" aria-label="Character confusion heatmap">
          <h2 className="mb-3 font-semibold">Character confusions</h2>
          <ConfusionHeatmap confusion={progress.confusion} />
        </section>
      </div>

      <section className="card overflow-hidden" aria-labelledby="hist-h">
        <h2 id="hist-h" className="p-5 pb-3 font-semibold">
          History
        </h2>
        {entries.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
                <tr>
                  <th className="px-5 py-2">Date</th>
                  <th className="px-3 py-2">Activity</th>
                  <th className="px-3 py-2">Details</th>
                  <th className="px-3 py-2 text-right">Time</th>
                  <th className="px-3 py-2 text-right">Net KPH</th>
                  <th className="px-5 py-2 text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody>
                {entries.slice(0, 200).map((e) => (
                  <tr key={e.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="whitespace-nowrap px-5 py-2">
                      {new Date(e.date).toLocaleString([], {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="px-3 py-2">{MODE_LABELS[e.mode]}</td>
                    <td className="px-3 py-2">
                      {e.exam ? (
                        <Link
                          className="text-accent-700 underline dark:text-accent-500"
                          to={`/results/${e.id}`}
                        >
                          {e.label}
                        </Link>
                      ) : (
                        e.label
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {e.durationMs ? formatClock(e.durationMs) : 'n/a'}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {e.netKph?.toLocaleString() ?? (e.wpm ? `${e.wpm} WPM` : 'n/a')}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums">{e.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-5 pb-5 text-sm text-slate-500">
            Nothing yet. Start with a practice exam.
          </p>
        )}
      </section>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all progress?">
        <p className="text-sm">
          This deletes your history, quiz scores, character stats and streak from this browser. It
          cannot be undone. Export first if you want a copy.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setConfirmReset(false)}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn bg-red-700 text-white hover:bg-red-800"
            onClick={() => {
              useHistory.getState().clear()
              useProgress.getState().reset()
              setConfirmReset(false)
            }}
          >
            Delete everything
          </button>
        </div>
      </Modal>
    </div>
  )
}
