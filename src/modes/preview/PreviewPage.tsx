import { useMemo, useRef, useState } from 'react'
import {
  PAPER_STYLES,
  PRESETS,
  genOptionsFor,
  paperFields,
  type Level,
  type PaperStyle,
} from '../../data/difficulty'
import { generateRecords } from '../../data/generator'
import { FormViewer, type FormViewerHandle } from '../../forms/FormViewer'
import { styleFrom, useRenderedForms } from '../../forms/useRenderedForms'
import { FictionalNote } from '../../components/Disclaimer'

/** Browse sample forms at each difficulty, without a test. */
export default function PreviewPage() {
  const [level, setLevel] = useState<Exclude<Level, 'custom'>>('hard')
  const [seed, setSeed] = useState('preview-1')
  const [i, setI] = useState(0)
  const [paper, setPaper] = useState<PaperStyle>('clinic')
  const cfg = useMemo(
    () => ({ ...PRESETS[level], paper, fields: paperFields(level, paper, []) }),
    [level, paper],
  )
  const records = useMemo(
    () => generateRecords(genOptionsFor({ ...cfg, fileCount: 6 }, seed)),
    [cfg, seed],
  )
  const forms = useRenderedForms(records, cfg.fields, styleFrom(cfg), seed)
  const viewer = useRef<FormViewerHandle>(null)
  const f = forms[i]
  return (
    <div className="mx-auto flex h-[calc(100vh-56px)] max-w-6xl flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">Sample forms</h1>
        <label className="label flex items-center gap-2">
          Level
          <select
            className="input"
            value={level}
            onChange={(e) => setLevel(e.target.value as Exclude<Level, 'custom'>)}
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="label flex items-center gap-2">
          Style
          <select
            className="input"
            value={paper}
            onChange={(e) => setPaper(e.target.value as PaperStyle)}
          >
            {PAPER_STYLES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <label className="label flex items-center gap-2">
          Seed
          <input className="input w-36" value={seed} onChange={(e) => setSeed(e.target.value)} />
        </label>
        <div className="flex gap-1">
          {records.map((_, k) => (
            <button
              key={k}
              type="button"
              className={k === i ? 'btn-primary px-3' : 'btn-secondary px-3'}
              onClick={() => setI(k)}
            >
              {k + 1}
            </button>
          ))}
        </div>
        <FictionalNote />
      </div>
      <div className="card flex min-h-0 flex-1 overflow-hidden">
        <FormViewer
          ref={viewer}
          src={f?.url ?? null}
          width={f?.width ?? 1200}
          height={f?.height ?? 1553}
          label={`Sample form ${i + 1}`}
          className="flex-1"
        />
      </div>
    </div>
  )
}
