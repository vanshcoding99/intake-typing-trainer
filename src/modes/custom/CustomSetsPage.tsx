import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FIELD_KEYS, FIELDS, NORMAL_FIELDS, orderFields, type FieldKey } from '../../data/fields'
import { randomSeed } from '../../data/rng'
import { FormViewer } from '../../forms/FormViewer'
import { Grid } from '../../grid/Grid'
import { Modal } from '../../components/Modal'
import { useSettings } from '../../store/settings'
import { getImage, useCustomSets, type CustomForm, type CustomSet } from './customSetStore'

export const CUSTOM_REMINDER = 'Only use forms filled in with made-up information.'
const MAX_SIDE = 2400

interface DraftForm extends CustomForm {
  url: string
}

interface Draft {
  id: string
  name: string
  fields: FieldKey[]
  forms: DraftForm[]
  createdAt?: string
}

/** Re-encode an upload as a JPEG no larger than MAX_SIDE. This also drops photo metadata such as location. */
async function prepareImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
  const width = Math.round(bmp.width * scale)
  const height = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is not available.')
  ctx.drawImage(bmp, 0, 0, width, height)
  bmp.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.88))
  if (!blob) throw new Error('Could not read that image.')
  return { blob, width, height }
}

export default function CustomSetsPage() {
  const { sets, loaded, error, load, remove } = useCustomSets()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<CustomSet | null>(null)

  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])

  const edit = async (s: CustomSet) => {
    const forms = await Promise.all(
      s.forms.map(async (f) => {
        const b = await getImage(f.imageId)
        return { ...f, url: b ? URL.createObjectURL(b) : '' }
      }),
    )
    setDraft({ id: s.id, name: s.name, fields: s.fields, forms, createdAt: s.createdAt })
  }

  if (draft) return <Editor draft={draft} onDone={() => setDraft(null)} />

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">Custom file sets</h1>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          Fill in paper intake forms yourself, photograph or scan them, and type the answer key.
          Then use the set in Exam or Practice Mode like any generated set.
        </p>
      </div>
      <Reminder />
      <p className="text-sm text-slate-500">
        Images and answers are stored only in this browser (IndexedDB). They are never uploaded
        anywhere.
      </p>
      <button
        type="button"
        className="btn-primary"
        onClick={() =>
          setDraft({
            id: `set-${randomSeed()}`,
            name: '',
            fields: orderFields(NORMAL_FIELDS),
            forms: [],
          })
        }
      >
        New set
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
      {loaded && !sets.length && !error && (
        <p className="text-sm text-slate-500">No custom sets yet.</p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {sets.map((s) => (
          <li key={s.id} className="card p-5">
            <h2 className="font-semibold">{s.name}</h2>
            <p className="mt-1 text-sm text-slate-500">
              {s.count} form{s.count === 1 ? '' : 's'} · {s.fields.length} fields · updated{' '}
              {new Date(s.updatedAt).toLocaleDateString()}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={() => void edit(s)}>
                Edit
              </button>
              <Link className="btn-ghost" to="/exam">
                Use in Exam
              </Link>
              <Link className="btn-ghost" to="/practice">
                Use in Practice
              </Link>
              <button
                type="button"
                className="btn-ghost text-red-700 dark:text-red-400"
                onClick={() => setConfirmDelete(s)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      <Modal open={!!confirmDelete} onClose={() => setConfirmDelete(null)} title="Delete this set?">
        <p className="text-sm">
          &ldquo;{confirmDelete?.name}&rdquo; and its {confirmDelete?.count} images will be removed
          from this browser. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => setConfirmDelete(null)}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary bg-red-700 hover:bg-red-800"
            onClick={() => {
              if (confirmDelete) void remove(confirmDelete.id)
              setConfirmDelete(null)
            }}
          >
            Delete set
          </button>
        </div>
      </Modal>
    </div>
  )
}

function Reminder() {
  return (
    <p
      role="note"
      className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
    >
      {CUSTOM_REMINDER} Never photograph a real member&rsquo;s form.
    </p>
  )
}

function Editor({ draft, onDone }: { draft: Draft; onDone(): void }) {
  const save = useCustomSets((s) => s.save)
  const theme = useSettings((s) => s.gridTheme)
  const [name, setName] = useState(draft.name)
  const [fields, setFields] = useState<FieldKey[]>(draft.fields)
  const [forms, setForms] = useState<DraftForm[]>(draft.forms)
  const [selected, setSelected] = useState(0)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [gridKey, setGridKey] = useState(0)
  const newImages = useRef(new Map<string, Blob>())
  const fileInput = useRef<HTMLInputElement>(null)

  // Revoke preview URLs when leaving the editor.
  const formsRef = useRef(forms)
  formsRef.current = forms
  useEffect(() => () => formsRef.current.forEach((f) => f.url && URL.revokeObjectURL(f.url)), [])

  const gridData = useMemo(
    () => forms.map((f) => fields.map((k) => f.answers[k] ?? '')),
    // The grid owns its data after mount; rebuild only when rows or columns change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gridKey],
  )

  const addFiles = async (list: FileList | null) => {
    if (!list?.length) return
    setBusy(true)
    setMsg('')
    const added: DraftForm[] = []
    for (const file of Array.from(list)) {
      if (!file.type.startsWith('image/')) {
        setMsg(`${file.name} is not an image and was skipped.`)
        continue
      }
      try {
        const { blob, width, height } = await prepareImage(file)
        const imageId = `img-${randomSeed()}`
        newImages.current.set(imageId, blob)
        added.push({ imageId, width, height, answers: {}, url: URL.createObjectURL(blob) })
      } catch {
        setMsg(`Could not read ${file.name}.`)
      }
    }
    setForms((f) => [...f, ...added])
    setGridKey((k) => k + 1)
    setBusy(false)
  }

  const removeForm = (i: number) => {
    setForms((f) => {
      const n = [...f]
      const [gone] = n.splice(i, 1)
      if (gone?.url) URL.revokeObjectURL(gone.url)
      return n
    })
    setSelected((s) => Math.max(0, Math.min(s, forms.length - 2)))
    setGridKey((k) => k + 1)
  }

  const toggleField = (k: FieldKey) => {
    setFields((f) => (f.includes(k) ? f.filter((x) => x !== k) : orderFields([...f, k])))
    setGridKey((x) => x + 1)
  }

  const onSave = async () => {
    if (!name.trim()) return setMsg('Give the set a name.')
    if (!forms.length) return setMsg('Add at least one form image.')
    if (!fields.length) return setMsg('Choose at least one field.')
    setBusy(true)
    try {
      await save(
        {
          id: draft.id,
          name: name.trim(),
          fields,
          createdAt: draft.createdAt,
          forms: forms.map(({ imageId, width, height, answers }) => ({
            imageId,
            width,
            height,
            answers,
          })),
        },
        newImages.current,
      )
      onDone()
    } catch (e) {
      setMsg(`Could not save: ${(e as Error).message}`)
      setBusy(false)
    }
  }

  const current = forms[selected]
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <button
            type="button"
            className="text-sm text-accent-700 underline dark:text-accent-500"
            onClick={onDone}
          >
            Back to sets (discard changes)
          </button>
          <h1 className="mt-1 text-2xl font-bold">{draft.name ? 'Edit set' : 'New set'}</h1>
        </div>
        <label className="block w-72">
          <span className="label">Set name</span>
          <input
            className="input mt-1 w-full"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="My practice forms"
          />
        </label>
        <button
          type="button"
          className="btn-primary ml-auto"
          disabled={busy}
          onClick={() => void onSave()}
        >
          {busy ? 'Working…' : 'Save set'}
        </button>
      </div>
      <Reminder />
      {msg && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {msg}
        </p>
      )}

      <fieldset className="card p-4">
        <legend className="label px-1">Fields on your forms (columns in the sheet)</legend>
        <div className="flex flex-wrap gap-2">
          {FIELD_KEYS.map((k) => (
            <label
              key={k}
              className="flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1 text-sm dark:border-slate-600"
            >
              <input type="checkbox" checked={fields.includes(k)} onChange={() => toggleField(k)} />
              {FIELDS[k].header}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
          >
            Add form images
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => void addFiles(e.target.files)}
          />
          <span className="text-sm text-slate-500">
            Photos or scans, one page per form. Large images are resized and photo metadata is
            removed.
          </span>
        </div>
        {forms.length > 0 && (
          <ol className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Forms">
            {forms.map((f, i) => (
              <li key={f.imageId} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setSelected(i)}
                  aria-current={i === selected ? 'true' : undefined}
                  className={`block rounded border-2 ${i === selected ? 'border-accent-600' : 'border-transparent'}`}
                >
                  <img src={f.url} alt={`Form ${i + 1}`} className="h-24 w-auto rounded" />
                </button>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <span>Form {i + 1}</span>
                  <button
                    type="button"
                    className="text-red-700 underline dark:text-red-400"
                    onClick={() => removeForm(i)}
                    aria-label={`Remove form ${i + 1}`}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {forms.length > 0 && fields.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card flex h-[480px] overflow-hidden">
            {current && (
              <FormViewer
                src={current.url}
                width={current.width}
                height={current.height}
                label={`Form ${selected + 1}`}
                className="flex-1"
              />
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm">
              <strong>Answer key.</strong> One row per form, in order. Type exactly what you wrote.
              Leave a cell empty if the field is blank or N/A.
            </p>
            <div className="card flex h-[440px] overflow-hidden">
              <Grid
                key={gridKey}
                className="flex-1"
                theme={theme}
                columns={fields.map((k) => ({ header: FIELDS[k].header, width: FIELDS[k].width }))}
                initialData={gridData}
                highlightRow={selected}
                formulas={false}
                onActiveChange={(r) => r < forms.length && setSelected(r)}
                onChange={(data) =>
                  setForms((fs) =>
                    fs.map((f, i) => ({
                      ...f,
                      answers: Object.fromEntries(fields.map((k, c) => [k, data[i]?.[c] ?? ''])),
                    })),
                  )
                }
                ariaLabel="Answer key"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
