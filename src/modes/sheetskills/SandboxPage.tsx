import { useState } from 'react'
import { Grid } from '../../grid/Grid'
import type { GridThemeName } from '../../grid/themes'

const COLS = ['First name', 'Last name', 'Phone', 'Postal code', 'Notes'].map((h) => ({
  header: h,
  width: 130,
}))

export default function SandboxPage() {
  const [theme, setTheme] = useState<GridThemeName>('sheets')
  const [keys, setKeys] = useState(0)
  return (
    <div className="mx-auto flex h-[calc(100vh-56px)] max-w-6xl flex-col gap-3 p-4">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-bold">Practice sheet</h1>
        <label className="label flex items-center gap-2">
          Theme
          <select
            className="input"
            value={theme}
            onChange={(e) => setTheme(e.target.value as GridThemeName)}
          >
            <option value="sheets">Sheets</option>
            <option value="excel">Excel</option>
          </select>
        </label>
        <span className="text-sm text-slate-500">Keystrokes: {keys}</span>
      </div>
      <div className="card flex min-h-0 flex-1 overflow-hidden">
        <Grid
          key={theme}
          className="flex-1"
          theme={theme}
          columns={COLS}
          initialData={Array.from({ length: 30 }, () => COLS.map(() => ''))}
          highlightRow={2}
          onKeystroke={(n) => setKeys((k) => k + n)}
        />
      </div>
    </div>
  )
}
