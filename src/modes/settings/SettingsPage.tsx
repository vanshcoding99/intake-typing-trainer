import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PRESETS, type DifficultyConfig, type Level } from '../../data/difficulty'
import { FIELD_KEYS, FIELDS, orderFields } from '../../data/fields'
import { PHONE_FORMATS, type DateFormat, type PhoneFormat } from '../../data/formats'
import { generateRecords } from '../../data/generator'
import { genOptionsFor } from '../../data/difficulty'
import { FormViewer } from '../../forms/FormViewer'
import { styleFrom, useRenderedForms } from '../../forms/useRenderedForms'
import { useSettings } from '../../store/settings'
import { SelectField, Slider, Toggle } from '../../components/Field'
import { speak, useVoices } from '../multitask/speech'

const pct = (v: number) => `${Math.round(v * 100)}%`

export default function SettingsPage() {
  const s = useSettings()
  const voices = useVoices()
  const c = s.custom
  const setC = (patch: Partial<DifficultyConfig>) =>
    s.set({ custom: { ...c, ...patch, level: 'custom' } })

  useEffect(() => {
    if (location.hash.endsWith('#custom')) document.getElementById('custom')?.scrollIntoView()
  }, [])

  return (
    <div className="mx-auto max-w-4xl space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-slate-500">Saved in this browser only.</p>
      </div>

      <section className="card space-y-5 p-5" aria-labelledby="s-test">
        <h2 id="s-test" className="text-lg font-semibold">
          Tests and scoring
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField<Level>
            label="Default difficulty"
            value={s.defaultLevel}
            onChange={(v) => s.set({ defaultLevel: v })}
            options={[
              { value: 'easy', label: 'Easy' },
              { value: 'normal', label: 'Normal' },
              { value: 'hard', label: 'Hard' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          <SelectField<string>
            label="Formatting"
            value={s.strict ? 'strict' : 'forgiving'}
            onChange={(v) => s.set({ strict: v === 'strict' })}
            options={[
              { value: 'forgiving', label: 'Forgiving (any format with the right value)' },
              { value: 'strict', label: 'Strict (exact format and case)' },
            ]}
            help="Forgiving accepts (250) 555-0143 for 250-555-0143 and March 12 1948 for 1948-03-12."
          />
          <SelectField<DateFormat>
            label="Answer date format"
            value={s.dateFormat}
            onChange={(v) => s.set({ dateFormat: v })}
            options={[
              { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD (recommended)' },
              { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
              { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
            ]}
          />
          <SelectField<PhoneFormat>
            label="Answer phone format"
            value={s.phoneFormat}
            onChange={(v) => s.set({ phoneFormat: v })}
            options={(Object.keys(PHONE_FORMATS) as PhoneFormat[]).map((k) => ({
              value: k,
              label: PHONE_FORMATS[k],
            }))}
          />
          <SelectField<number>
            label="A flagged wrong cell counts as"
            value={s.flaggedPenalty}
            onChange={(v) => s.set({ flaggedPenalty: v })}
            options={[0, 0.25, 0.5, 0.75, 1].map((v) => ({
              value: v,
              label: v === 1 ? 'A full mistake' : v === 0 ? 'No mistake' : `${v} of a mistake`,
            }))}
          />
          <div className="space-y-3">
            <Toggle
              label="Auto-advance to the next file"
              checked={s.autoAdvance}
              onChange={(v) => s.set({ autoAdvance: v })}
              help="When Enter moves you to the next row."
            />
            <Toggle
              label="Accented names"
              checked={s.accents}
              onChange={(v) => s.set({ accents: v })}
              help="Adds names like Hélène and Côté. Off by default."
            />
          </div>
        </div>
      </section>

      <section className="card space-y-5 p-5" aria-labelledby="s-goal">
        <h2 id="s-goal" className="text-lg font-semibold">
          Exam-ready target
        </h2>
        <p className="text-sm text-slate-500">
          You earn the badge when your last 3 Normal or Hard exams all meet this. The default is
          lower than typed-source benchmarks because reading handwriting takes time.
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <Slider
            label="Accuracy"
            value={s.targetAccuracy}
            min={80}
            max={100}
            step={1}
            onChange={(v) => s.set({ targetAccuracy: v })}
            format={(v) => `${v}%`}
          />
          <Slider
            label="Net KPH"
            value={s.targetKph}
            min={2000}
            max={14000}
            step={500}
            onChange={(v) => s.set({ targetKph: v })}
            format={(v) => v.toLocaleString()}
          />
        </div>
      </section>

      <section className="card space-y-5 p-5" aria-labelledby="s-look">
        <h2 id="s-look" className="text-lg font-semibold">
          Look and sound
        </h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField<'light' | 'dark' | 'system'>
            label="Theme"
            value={s.theme}
            onChange={(v) => s.set({ theme: v })}
            options={[
              { value: 'system', label: 'Match my device' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
          <SelectField<'sheets' | 'excel'>
            label="Spreadsheet look"
            value={s.gridTheme}
            onChange={(v) => s.set({ gridTheme: v })}
            options={[
              { value: 'sheets', label: 'Google Sheets style' },
              { value: 'excel', label: 'Excel style' },
            ]}
          />
          <Toggle
            label="Sound"
            checked={s.sound}
            onChange={(v) => s.set({ sound: v })}
            help="Ringing for phone calls and spoken callers."
          />
          <div className="space-y-3">
            <SelectField<string>
              label="Speech voice"
              value={s.voiceURI}
              onChange={(v) => s.set({ voiceURI: v })}
              options={[
                { value: '', label: 'Default voice' },
                ...voices.map((v) => ({ value: v.voiceURI, label: `${v.name} (${v.lang})` })),
              ]}
              help={
                voices.length
                  ? undefined
                  : 'Your browser has no speech voices. Calls will show a transcript instead.'
              }
            />
            <Slider
              label="Speech rate"
              value={s.speechRate}
              min={0.6}
              max={1.4}
              step={0.1}
              onChange={(v) => s.set({ speechRate: v })}
              format={(v) => `${v.toFixed(1)}x`}
            />
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                speak('Hi, this is a test of the caller voice. My callback number is 250 555 0143.')
              }
            >
              Test voice
            </button>
          </div>
        </div>
      </section>

      <section id="custom" className="card space-y-5 p-5" aria-labelledby="s-custom">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="s-custom" className="text-lg font-semibold">
            Custom difficulty
          </h2>
          <div className="flex gap-2">
            {(['easy', 'normal', 'hard'] as const).map((l) => (
              <button
                key={l}
                type="button"
                className="btn-secondary py-1"
                onClick={() => s.set({ custom: { ...PRESETS[l], level: 'custom' } })}
              >
                Start from {l}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="grid gap-5 sm:grid-cols-2">
            <Slider
              label="Number of files"
              value={c.fileCount}
              min={5}
              max={20}
              step={1}
              onChange={(v) => setC({ fileCount: v })}
            />
            <SelectField<number>
              label="Time limit"
              value={c.timeLimit}
              onChange={(v) => setC({ timeLimit: v })}
              options={[0, 5, 10, 15, 20, 30, 45, 60].map((m) => ({
                value: m * 60,
                label: m ? `${m} minutes` : 'None',
              }))}
            />
            <SelectField<DifficultyConfig['fontPool']>
              label="Handwriting"
              value={c.fontPool}
              onChange={(v) => setC({ fontPool: v })}
              options={[
                { value: 'neat', label: 'Neat print' },
                { value: 'cursive', label: 'Cursive' },
                { value: 'messy', label: 'Messy' },
                { value: 'all', label: 'Any' },
              ]}
            />
            <Slider
              label="Blur"
              value={c.blur}
              min={0}
              max={3}
              step={0.1}
              onChange={(v) => setC({ blur: v })}
              format={(v) => `${v.toFixed(1)} px`}
            />
            <Slider
              label="Messiness (drift, crowding)"
              value={c.messiness}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => setC({ messiness: v })}
              format={pct}
            />
            <Slider
              label="Letter wobble"
              value={c.jitter}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => setC({ jitter: v })}
              format={pct}
            />
            <Slider
              label="Slant"
              value={c.slant}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => setC({ slant: v })}
              format={pct}
            />
            <Slider
              label="Page effects (stains, folds, noise)"
              value={c.pageEffects}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => setC({ pageEffects: v })}
              format={pct}
            />
            <Slider
              label="Crossed-out corrections per form"
              value={c.correctionRate}
              min={0}
              max={2}
              step={0.1}
              onChange={(v) => setC({ correctionRate: v })}
              format={(v) => v.toFixed(1)}
            />
            <Slider
              label="Look-alike characters"
              value={c.ambiguity}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => setC({ ambiguity: v })}
              format={pct}
            />
            <Toggle
              label="Hard names"
              checked={c.hardNames}
              onChange={(v) => setC({ hardNames: v })}
              help="Hyphens, apostrophes, Mc and Mac, look-alike spellings."
            />
            <Toggle
              label="Accented names"
              checked={c.accents}
              onChange={(v) => setC({ accents: v })}
            />
            <Toggle
              label="Mixed date styles"
              checked={c.mixedDates}
              onChange={(v) => setC({ mixedDates: v })}
            />
            <Toggle
              label="Strict formatting"
              checked={c.strict}
              onChange={(v) => setC({ strict: v })}
            />
          </div>
          <CustomPreview cfg={c} />
        </div>
        <fieldset>
          <legend className="label mb-2">Columns</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {FIELD_KEYS.map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-accent-700"
                  checked={c.fields.includes(k)}
                  onChange={(e) => {
                    const next = e.target.checked
                      ? [...c.fields, k]
                      : c.fields.filter((f) => f !== k)
                    if (next.length) setC({ fields: orderFields(next) })
                  }}
                />
                {FIELDS[k].header}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Export, import or reset your progress on the{' '}
          <Link className="underline" to="/progress">
            Progress page
          </Link>
          .
        </p>
        <button type="button" className="btn-secondary" onClick={() => s.reset()}>
          Restore default settings
        </button>
      </section>
    </div>
  )
}

function CustomPreview({ cfg }: { cfg: DifficultyConfig }) {
  const [n, setN] = useState(0)
  const key = JSON.stringify(cfg)
  const records = useMemo(
    () => generateRecords(genOptionsFor({ ...cfg, fileCount: 1 }, `preview-${n}`)),
    // cfg is compared by value through key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, n],
  )
  const forms = useRenderedForms(records, cfg.fields, styleFrom(cfg), `preview-${n}`)
  const f = forms[0]
  return (
    <div className="flex flex-col gap-2">
      <div className="h-[360px] overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
        <FormViewer
          src={f?.url ?? null}
          width={f?.width ?? 1200}
          height={f?.height ?? 1553}
          label="Preview of a custom form"
          className="h-full"
        />
      </div>
      <button type="button" className="btn-secondary py-1" onClick={() => setN((x) => x + 1)}>
        Show another
      </button>
    </div>
  )
}
