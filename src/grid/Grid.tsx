import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cellName, colLetter, key, shiftFormula } from './address'
import { computeDisplay } from './formula'
import { THEMES, type GridThemeName } from './themes'

export interface GridColumn {
  header: string
  width: number
}

export interface GridHandle {
  focus(): void
  select(r: number, c: number): void
  getData(): string[][]
  getFlags(): Set<string>
  setData(data: string[][]): void
}

export interface GridProps {
  columns: GridColumn[]
  initialData: string[][]
  initialFlags?: Set<string>
  theme?: GridThemeName
  /** Data row to tint, for the file being typed. */
  highlightRow?: number | null
  readOnly?: boolean
  /** Extra class for a cell, for results colouring. */
  cellClass?: (r: number, c: number) => string | undefined
  cellTitle?: (r: number, c: number) => string | undefined
  onChange?: (data: string[][], flags: Set<string>) => void
  /** Called for every key that changes cell content. */
  onKeystroke?: (count: number) => void
  onActiveChange?: (r: number, c: number) => void
  /** Called with the cell the selection just left. */
  onLeaveCell?: (r: number, c: number) => void
  /** Enter was pressed and moved the selection to the next row. */
  onEnterNextRow?: (fromRow: number, toRow: number) => void
  onCellClick?: (r: number, c: number) => void
  /** An edit was committed (by Enter, Tab, arrows or clicking away). */
  onCommit?: (r: number, c: number, value: string) => void
  /** Allow formulas to be shown as values. */
  formulas?: boolean
  className?: string
  ariaLabel?: string
  toolbarExtra?: ReactNode
}

interface Pos {
  r: number
  c: number
}

interface Editing {
  r: number
  c: number
  value: string
  original: string
  /** replace: started by typing, arrows commit. edit: started with F2, arrows move the caret. */
  mode: 'replace' | 'edit'
}

interface Snapshot {
  data: string[][]
  flags: Set<string>
}

const clone = (d: string[][]) => d.map((r) => [...r])

export const Grid = forwardRef<GridHandle, GridProps>(function Grid(props, ref) {
  const {
    columns,
    initialData,
    initialFlags,
    theme = 'sheets',
    highlightRow,
    readOnly,
    cellClass,
    cellTitle,
    onChange,
    onKeystroke,
    onActiveChange,
    onLeaveCell,
    onEnterNextRow,
    onCellClick,
    onCommit,
    formulas = true,
    className = '',
    ariaLabel = 'Spreadsheet',
    toolbarExtra,
  } = props
  const T = THEMES[theme]
  const nRows = initialData.length
  const nCols = columns.length

  const [data, setDataState] = useState<string[][]>(() => clone(initialData))
  const [flags, setFlags] = useState<Set<string>>(() => new Set(initialFlags))
  const [active, setActive] = useState<Pos>({ r: 0, c: 0 })
  const [rangeEnd, setRangeEnd] = useState<Pos>({ r: 0, c: 0 })
  const [editing, setEditing] = useState<Editing | null>(null)
  const [widths, setWidths] = useState<number[]>(() => columns.map((c) => c.width))
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [announce, setAnnounce] = useState('')

  const history = useRef<Snapshot[]>([{ data: clone(initialData), flags: new Set(initialFlags) }])
  const hIndex = useRef(0)
  const tabAnchor = useRef<number | null>(null)
  const keyCounted = useRef(false)
  const dragging = useRef(false)
  const input = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const clipboard = useRef<string>('')
  const state = useRef({ data, flags, active, rangeEnd, editing })
  state.current = { data, flags, active, rangeEnd, editing }

  useEffect(() => {
    setWidths(columns.map((c) => c.width))
  }, [columns])

  const header = useMemo(() => columns.map((c) => c.header), [columns])
  const display = useMemo(
    () => (formulas ? computeDisplay(header, data) : data),
    [formulas, header, data],
  )

  const range = useMemo(
    () => ({
      r0: Math.min(active.r, rangeEnd.r),
      r1: Math.max(active.r, rangeEnd.r),
      c0: Math.min(active.c, rangeEnd.c),
      c1: Math.max(active.c, rangeEnd.c),
    }),
    [active, rangeEnd],
  )

  const commitState = useCallback(
    (nextData: string[][], nextFlags: Set<string>) => {
      // Update the ref now so a second change in the same event sees this one.
      state.current = { ...state.current, data: nextData, flags: nextFlags }
      setDataState(nextData)
      setFlags(nextFlags)
      history.current = history.current.slice(0, hIndex.current + 1)
      history.current.push({ data: clone(nextData), flags: new Set(nextFlags) })
      if (history.current.length > 300) history.current.shift()
      hIndex.current = history.current.length - 1
      onChange?.(nextData, nextFlags)
    },
    [onChange],
  )

  const focusInput = useCallback(() => input.current?.focus({ preventScroll: true }), [])

  useImperativeHandle(
    ref,
    () => ({
      focus: focusInput,
      select: (r, c) => {
        setActive({ r, c })
        setRangeEnd({ r, c })
        focusInput()
      },
      getData: () => state.current.data,
      getFlags: () => state.current.flags,
      setData: (d) => commitState(clone(d), state.current.flags),
    }),
    [commitState, focusInput],
  )

  // Keep the active cell in view, below the sticky headers.
  const rowH = T.rowHeight
  const headH = T.headerHeight + rowH
  const rowHeadW = T.rowHeaderWidth
  const colLeft = useMemo(() => {
    const out = [0]
    for (const w of widths) out.push(out[out.length - 1] + w)
    return out
  }, [widths])

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const top = active.r * rowH
    const bottom = top + rowH
    const viewH = el.clientHeight - headH
    if (top < el.scrollTop) el.scrollTop = top
    else if (bottom > el.scrollTop + viewH) el.scrollTop = bottom - viewH
    const left = colLeft[active.c]
    const right = colLeft[active.c + 1]
    const viewW = el.clientWidth - rowHeadW
    if (left < el.scrollLeft) el.scrollLeft = left
    else if (right > el.scrollLeft + viewW) el.scrollLeft = right - viewW
  }, [active, rowH, headH, rowHeadW, colLeft])

  const prevActive = useRef<Pos>(active)
  useEffect(() => {
    const p = prevActive.current
    if (p.r !== active.r || p.c !== active.c) {
      onLeaveCell?.(p.r, p.c)
      prevActive.current = active
    }
    onActiveChange?.(active.r, active.c)
    const h = columns[active.c]?.header ?? ''
    setAnnounce(
      `${cellName(active.r, active.c)}, ${h}: ${display[active.r]?.[active.c] || 'empty'}${flags.has(key(active.r, active.c)) ? ', flagged unclear' : ''}`,
    )
    // display and flags only feed the announcement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const clampPos = (p: Pos): Pos => ({
    r: Math.max(0, Math.min(nRows - 1, p.r)),
    c: Math.max(0, Math.min(nCols - 1, p.c)),
  })

  const moveTo = (p: Pos, extend = false) => {
    const q = clampPos(p)
    if (extend) {
      setRangeEnd(q)
    } else {
      setActive(q)
      setRangeEnd(q)
    }
  }

  const writeCell = (r: number, c: number, value: string) => {
    const cur = state.current.data
    if (cur[r][c] === value) return
    const next = clone(cur)
    next[r][c] = value
    commitState(next, state.current.flags)
  }

  const commitEdit = () => {
    const e = state.current.editing
    if (!e) return
    state.current = { ...state.current, editing: null }
    setEditing(null)
    writeCell(e.r, e.c, e.value)
    onCommit?.(e.r, e.c, e.value)
  }

  const cancelEdit = () => setEditing(null)

  const startEdit = (mode: 'replace' | 'edit', value?: string) => {
    if (readOnly) return
    const { r, c } = state.current.active
    const original = state.current.data[r][c]
    setEditing({ r, c, value: value ?? original, original, mode })
    setRangeEnd({ r, c })
  }

  useEffect(() => {
    if (editing?.mode === 'edit' && input.current) {
      const len = input.current.value.length
      input.current.setSelectionRange(len, len)
    }
  }, [editing?.mode, editing?.r, editing?.c])

  const keystroke = (n = 1) => onKeystroke?.(n)

  const clearRange = () => {
    const { r0, r1, c0, c1 } = range
    const next = clone(state.current.data)
    let changed = false
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++)
        if (next[r][c] !== '') {
          next[r][c] = ''
          changed = true
        }
    if (changed) {
      commitState(next, state.current.flags)
      keystroke()
    }
  }

  const rangeTSV = () => {
    const { r0, r1, c0, c1 } = range
    const lines: string[] = []
    for (let r = r0; r <= r1; r++) lines.push(state.current.data[r].slice(c0, c1 + 1).join('\t'))
    return lines.join('\n')
  }

  const pasteText = (text: string) => {
    if (readOnly) return
    const rows = text
      .replace(/\r/g, '')
      .replace(/\n$/, '')
      .split('\n')
      .map((l) => l.split('\t'))
    const next = clone(state.current.data)
    const { r0, r1, c0, c1 } = range
    if (rows.length === 1 && rows[0].length === 1 && (r1 > r0 || c1 > c0)) {
      // One value into a selected range fills the range.
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) next[r][c] = rows[0][0]
    } else {
      rows.forEach((row, i) =>
        row.forEach((v, j) => {
          const r = r0 + i
          const c = c0 + j
          if (r < nRows && c < nCols) next[r][c] = v
        }),
      )
      setRangeEnd(
        clampPos({ r: r0 + rows.length - 1, c: c0 + Math.max(...rows.map((x) => x.length)) - 1 }),
      )
    }
    commitState(next, state.current.flags)
    keystroke()
  }

  const fill = (dir: 'down' | 'right') => {
    if (readOnly) return
    const { r0, r1, c0, c1 } = range
    const next = clone(state.current.data)
    if (dir === 'down') {
      const src = r0 === r1 ? r0 - 1 : r0
      if (src < 0) return
      for (let r = r0 === r1 ? r0 : r0 + 1; r <= r1; r++)
        for (let c = c0; c <= c1; c++) next[r][c] = shiftFormula(next[src][c], r - src, 0)
    } else {
      const src = c0 === c1 ? c0 - 1 : c0
      if (src < 0) return
      for (let r = r0; r <= r1; r++)
        for (let c = c0 === c1 ? c0 : c0 + 1; c <= c1; c++)
          next[r][c] = shiftFormula(next[r][src], 0, c - src)
    }
    commitState(next, state.current.flags)
    keystroke()
  }

  const toggleFlag = () => {
    if (readOnly) return
    const { r0, r1, c0, c1 } = range
    const next = new Set(state.current.flags)
    const k0 = key(active.r, active.c)
    const on = !next.has(k0)
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        if (on) next.add(key(r, c))
        else next.delete(key(r, c))
      }
    commitState(state.current.data, next)
    setAnnounce(on ? 'Flagged as unclear' : 'Flag removed')
  }

  const undo = () => {
    if (hIndex.current <= 0) return
    hIndex.current--
    const s = history.current[hIndex.current]
    setDataState(clone(s.data))
    setFlags(new Set(s.flags))
    onChange?.(clone(s.data), new Set(s.flags))
  }
  const redo = () => {
    if (hIndex.current >= history.current.length - 1) return
    hIndex.current++
    const s = history.current[hIndex.current]
    setDataState(clone(s.data))
    setFlags(new Set(s.flags))
    onChange?.(clone(s.data), new Set(s.flags))
  }

  /** Enter moves down, or back to the column where tabbing started. */
  const enterMove = (up: boolean) => {
    const a = state.current.active
    if (up) {
      tabAnchor.current = null
      moveTo({ r: a.r - 1, c: a.c })
      return
    }
    const col = tabAnchor.current ?? a.c
    tabAnchor.current = null
    const to = clampPos({ r: a.r + 1, c: col })
    moveTo(to)
    if (to.r !== a.r) onEnterNextRow?.(a.r, to.r)
  }

  const tabMove = (back: boolean) => {
    const a = state.current.active
    if (tabAnchor.current === null) tabAnchor.current = a.c
    moveTo({ r: a.r, c: a.c + (back ? -1 : 1) })
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const ctrl = e.ctrlKey || e.metaKey
    setMenu(null)
    if (e.altKey && e.code === 'KeyU') {
      e.preventDefault()
      if (editing) commitEdit()
      toggleFlag()
      return
    }
    if (e.altKey) return // Alt shortcuts belong to the page (zoom, files).
    const ed = state.current.editing
    if (
      !ctrl &&
      !readOnly &&
      (e.key.length === 1 || (ed && (e.key === 'Backspace' || e.key === 'Delete')))
    ) {
      keystroke()
      keyCounted.current = true
    }
    if (ed) {
      switch (e.key) {
        case 'Enter':
          e.preventDefault()
          commitEdit()
          if (!ctrl) enterMove(e.shiftKey)
          return
        case 'Tab':
          e.preventDefault()
          commitEdit()
          tabMove(e.shiftKey)
          return
        case 'Escape':
          e.preventDefault()
          cancelEdit()
          return
        case 'F2':
          e.preventDefault()
          setEditing({ ...ed, mode: ed.mode === 'edit' ? 'replace' : 'edit' })
          return
        case 'ArrowUp':
        case 'ArrowDown':
        case 'ArrowLeft':
        case 'ArrowRight':
          if (ed.mode === 'replace' && !e.shiftKey) {
            e.preventDefault()
            commitEdit()
            tabAnchor.current = null
            const d = {
              ArrowUp: [-1, 0],
              ArrowDown: [1, 0],
              ArrowLeft: [0, -1],
              ArrowRight: [0, 1],
            }[e.key]!
            moveTo({ r: ed.r + d[0], c: ed.c + d[1] })
          }
          return
        default:
          return
      }
    }

    const a = state.current.active
    if (ctrl) {
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if (k === 'y' || (k === 'z' && e.shiftKey)) {
        e.preventDefault()
        redo()
      } else if (k === 'd') {
        e.preventDefault()
        fill('down')
      } else if (k === 'r') {
        e.preventDefault()
        fill('right')
      } else if (k === 'a') {
        e.preventDefault()
        setActive({ r: 0, c: 0 })
        setRangeEnd({ r: nRows - 1, c: nCols - 1 })
      } else if (e.key === 'Enter') {
        e.preventDefault()
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const to = {
          ArrowUp: { r: 0, c: a.c },
          ArrowDown: { r: nRows - 1, c: a.c },
          ArrowLeft: { r: a.r, c: 0 },
          ArrowRight: { r: a.r, c: nCols - 1 },
        }[e.key]!
        moveTo(e.shiftKey ? { r: to.r, c: to.c } : to, e.shiftKey)
      } else if (e.key === 'Home') {
        e.preventDefault()
        moveTo({ r: 0, c: 0 })
      }
      // Ctrl+C, X and V fall through to the copy, cut and paste events.
      return
    }

    const end = state.current.rangeEnd
    switch (e.key) {
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight': {
        e.preventDefault()
        tabAnchor.current = null
        const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[
          e.key
        ]!
        if (e.shiftKey) moveTo({ r: end.r + d[0], c: end.c + d[1] }, true)
        else moveTo({ r: a.r + d[0], c: a.c + d[1] })
        return
      }
      case 'Tab':
        e.preventDefault()
        tabMove(e.shiftKey)
        return
      case 'Enter':
        e.preventDefault()
        enterMove(e.shiftKey)
        return
      case 'F2':
        e.preventDefault()
        startEdit('edit')
        return
      case 'Delete':
      case 'Backspace':
        e.preventDefault()
        if (!readOnly) clearRange()
        return
      case 'Escape':
        setRangeEnd(a)
        return
      case 'Home':
        e.preventDefault()
        moveTo({ r: a.r, c: 0 })
        return
      case 'End':
        e.preventDefault()
        moveTo({ r: a.r, c: nCols - 1 })
        return
      case 'PageDown':
        e.preventDefault()
        moveTo({ r: a.r + 10, c: a.c })
        return
      case 'PageUp':
        e.preventDefault()
        moveTo({ r: a.r - 10, c: a.c })
        return
      default:
        if (readOnly && e.key.length === 1) e.preventDefault()
    }
  }

  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value
    const ed = state.current.editing
    // Input that arrived without a key press (IME, dictation, on-screen keyboards) still counts once.
    if (!keyCounted.current) keystroke()
    keyCounted.current = false
    if (ed) setEditing({ ...ed, value: v })
    else if (!readOnly) startEdit('replace', v)
  }

  const onCopy = (e: React.ClipboardEvent) => {
    if (state.current.editing) return
    e.preventDefault()
    const tsv = rangeTSV()
    clipboard.current = tsv
    e.clipboardData.setData('text/plain', tsv)
  }
  const onCut = (e: React.ClipboardEvent) => {
    if (state.current.editing || readOnly) return
    onCopy(e)
    clearRange()
  }
  const onPaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text/plain') || clipboard.current
    if (state.current.editing && !/[\t\n]/.test(text)) return
    e.preventDefault()
    if (state.current.editing) commitEdit()
    pasteText(text)
  }

  // Mouse selection.
  const cellFromEvent = (e: React.MouseEvent): Pos | null => {
    const td = (e.target as HTMLElement).closest('[data-cell]') as HTMLElement | null
    if (!td) return null
    return { r: Number(td.dataset.r), c: Number(td.dataset.c) }
  }
  const onMouseDown = (e: React.MouseEvent) => {
    const p = cellFromEvent(e)
    if (!p) return
    e.preventDefault()
    setMenu(null)
    if (e.button === 2) {
      const inRange = p.r >= range.r0 && p.r <= range.r1 && p.c >= range.c0 && p.c <= range.c1
      if (!inRange) moveTo(p)
      focusInput()
      return
    }
    if (editing && (editing.r !== p.r || editing.c !== p.c)) commitEdit()
    tabAnchor.current = null
    if (e.shiftKey) moveTo(p, true)
    else {
      moveTo(p)
      dragging.current = true
    }
    focusInput()
    onCellClick?.(p.r, p.c)
  }
  const onMouseOver = (e: React.MouseEvent) => {
    if (!dragging.current) return
    const p = cellFromEvent(e)
    if (p) setRangeEnd(p)
  }
  useEffect(() => {
    const up = () => (dragging.current = false)
    window.addEventListener('mouseup', up)
    return () => window.removeEventListener('mouseup', up)
  }, [])
  const onDoubleClick = (e: React.MouseEvent) => {
    const p = cellFromEvent(e)
    if (!p || readOnly) return
    setActive(p)
    setRangeEnd(p)
    setEditing({
      r: p.r,
      c: p.c,
      value: state.current.data[p.r][p.c],
      original: state.current.data[p.r][p.c],
      mode: 'edit',
    })
    focusInput()
  }
  const onContextMenu = (e: React.MouseEvent) => {
    if (!cellFromEvent(e)) return
    e.preventDefault()
    const box = scroller.current?.getBoundingClientRect()
    if (box) setMenu({ x: e.clientX - box.left, y: e.clientY - box.top })
  }

  // Column resize.
  const startResize = (c: number, e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startW = widths[c]
    const move = (ev: PointerEvent) => {
      setWidths((w) => w.map((x, i) => (i === c ? Math.max(40, startW + ev.clientX - startX) : x)))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // Formula bar.
  const barValue = editing ? editing.value : (data[active.r]?.[active.c] ?? '')
  const onBarChange = (v: string) => {
    if (readOnly) return
    keystroke()
    if (editing) setEditing({ ...editing, value: v })
    else
      setEditing({
        r: active.r,
        c: active.c,
        value: v,
        original: data[active.r][active.c],
        mode: 'edit',
      })
  }
  const onBarKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      commitEdit()
      if (e.key === 'Enter') enterMove(e.shiftKey)
      else tabMove(e.shiftKey)
      focusInput()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      cancelEdit()
      focusInput()
    }
  }

  const nameBox =
    range.r0 === range.r1 && range.c0 === range.c1
      ? cellName(active.r, active.c)
      : `${cellName(range.r0, range.c0)}:${cellName(range.r1, range.c1)}`

  const totalW = rowHeadW + colLeft[nCols]
  const activeLeft = rowHeadW + colLeft[active.c]
  const activeTop = headH + active.r * rowH
  const rangeBox = {
    left: rowHeadW + colLeft[range.c0],
    top: headH + range.r0 * rowH,
    width: colLeft[range.c1 + 1] - colLeft[range.c0],
    height: (range.r1 - range.r0 + 1) * rowH,
  }
  const isMulti = range.r0 !== range.r1 || range.c0 !== range.c1
  const editWidth = editing
    ? Math.max(widths[active.c], Math.min(420, 12 + editing.value.length * 8))
    : widths[active.c]

  return (
    <div
      className={`flex min-h-0 flex-col ${className}`}
      style={{ fontFamily: T.font, fontSize: T.fontSize, color: '#202124' }}
    >
      <div
        className="flex items-stretch border-b"
        style={{ borderColor: T.grid, background: T.toolbar }}
      >
        <div
          className="flex w-24 shrink-0 items-center border-r px-2 text-[13px]"
          style={{ borderColor: T.grid }}
          aria-label="Name box"
          role="status"
        >
          {nameBox}
        </div>
        <div
          className="flex items-center px-2 text-[13px] italic text-slate-500 select-none"
          aria-hidden="true"
        >
          fx
        </div>
        <input
          className="min-w-0 flex-1 bg-transparent px-2 py-1 text-[13px] outline-none"
          aria-label="Formula bar"
          value={barValue}
          readOnly={readOnly}
          onChange={(e) => onBarChange(e.target.value)}
          onKeyDown={onBarKeyDown}
          spellCheck={false}
          autoComplete="off"
        />
        {toolbarExtra}
      </div>
      <div
        ref={scroller}
        className="relative min-h-0 flex-1 overflow-auto"
        style={{ background: '#fff' }}
        onMouseDown={onMouseDown}
        onMouseOver={onMouseOver}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
      >
        <div className="relative" style={{ width: totalW, height: headH + nRows * rowH }}>
          <table
            role="grid"
            aria-label={ariaLabel}
            aria-rowcount={nRows + 1}
            aria-colcount={nCols}
            className="border-separate select-none"
            style={{ borderSpacing: 0, tableLayout: 'fixed', width: totalW }}
          >
            <colgroup>
              <col style={{ width: rowHeadW }} />
              {widths.map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <thead>
              <tr style={{ height: T.headerHeight }}>
                <th
                  className="sticky left-0 top-0 z-30"
                  style={{
                    background: T.header,
                    borderRight: `1px solid ${T.headerBorder}`,
                    borderBottom: `1px solid ${T.headerBorder}`,
                  }}
                />
                {columns.map((col, c) => {
                  const sel = c >= range.c0 && c <= range.c1
                  return (
                    <th
                      key={c}
                      scope="col"
                      className="sticky top-0 z-20 p-0 text-center font-normal"
                      style={{
                        background: sel ? T.headerSel : T.header,
                        color: sel ? T.headerSelText : '#5f6368',
                        borderRight: `1px solid ${T.headerBorder}`,
                        borderBottom:
                          sel && theme === 'excel'
                            ? `2px solid ${T.accent}`
                            : `1px solid ${T.headerBorder}`,
                        fontSize: 11,
                      }}
                    >
                      <div className="relative">
                        {colLetter(c)}
                        <span className="sr-only">, {col.header}</span>
                        <span
                          className="absolute -right-1 top-0 z-10 h-full w-2 cursor-col-resize"
                          onPointerDown={(e) => startResize(c, e)}
                          onMouseDown={(e) => e.stopPropagation()}
                          aria-hidden="true"
                        />
                      </div>
                    </th>
                  )
                })}
              </tr>
              <tr style={{ height: rowH }}>
                <th
                  scope="row"
                  className="sticky left-0 z-30 p-0 text-center font-normal"
                  style={{
                    top: T.headerHeight,
                    background: T.header,
                    color: '#5f6368',
                    borderRight: `1px solid ${T.headerBorder}`,
                    borderBottom: `2px solid ${T.frozen}`,
                    fontSize: 11,
                  }}
                >
                  1
                </th>
                {columns.map((col, c) => (
                  <th
                    key={c}
                    scope="col"
                    className="sticky z-20 overflow-hidden whitespace-nowrap px-1 text-left font-bold"
                    style={{
                      top: T.headerHeight,
                      background: '#fff',
                      borderRight: `1px solid ${T.grid}`,
                      borderBottom: `2px solid ${T.frozen}`,
                    }}
                    title={col.header}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, r) => {
                const rowSel = r >= range.r0 && r <= range.r1
                const hl = highlightRow === r
                return (
                  <tr key={r} style={{ height: rowH }} aria-rowindex={r + 2}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 p-0 text-center font-normal"
                      style={{
                        background: rowSel ? T.headerSel : hl ? T.highlightHeader : T.header,
                        color: rowSel ? T.headerSelText : '#5f6368',
                        borderRight:
                          rowSel && theme === 'excel'
                            ? `2px solid ${T.accent}`
                            : `1px solid ${T.headerBorder}`,
                        borderBottom: `1px solid ${T.headerBorder}`,
                        fontSize: 11,
                      }}
                    >
                      {r + 2}
                    </th>
                    {row.map((_, c) => {
                      const k = key(r, c)
                      const flagged = flags.has(k)
                      const extra = cellClass?.(r, c)
                      const shown = display[r][c]
                      const isErr = shown.startsWith('#') && data[r][c].startsWith('=')
                      return (
                        <td
                          key={c}
                          data-cell=""
                          data-r={r}
                          data-c={c}
                          role="gridcell"
                          aria-selected={r === active.r && c === active.c}
                          title={cellTitle?.(r, c)}
                          className={`overflow-hidden whitespace-nowrap px-1 ${extra ?? ''}`}
                          style={{
                            borderRight: `1px solid ${T.grid}`,
                            borderBottom: `1px solid ${T.grid}`,
                            background: extra
                              ? undefined
                              : flagged
                                ? '#fff3b0'
                                : hl
                                  ? T.highlightRow
                                  : '#fff',
                            color: isErr ? '#c5221f' : undefined,
                            textAlign:
                              /^-?\d+(\.\d+)?$/.test(shown) && data[r][c].startsWith('=')
                                ? 'right'
                                : 'left',
                            maxWidth: widths[c],
                            lineHeight: `${rowH - 1}px`,
                          }}
                        >
                          {shown}
                          {flagged && extra && <span className="sr-only"> (flagged)</span>}
                        </td>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>

          {isMulti && (
            <div
              className="pointer-events-none absolute z-[5]"
              style={{ ...rangeBox, background: T.rangeFill, border: `1px solid ${T.accent}` }}
            />
          )}
          <div
            className="pointer-events-none absolute z-[6]"
            style={{
              left: activeLeft - 1,
              top: activeTop - 1,
              width: widths[active.c] + 1,
              height: rowH + 1,
              border: `2px solid ${T.accent}`,
            }}
          >
            <div
              className="absolute -bottom-[4px] -right-[4px] h-[6px] w-[6px]"
              style={{ background: T.accent, border: '1px solid #fff' }}
            />
          </div>
          <input
            ref={input}
            className="absolute z-[7] px-1 outline-none"
            style={{
              left: activeLeft + 1,
              top: activeTop + 1,
              width: editWidth - 3,
              height: rowH - 3,
              fontFamily: T.font,
              fontSize: T.fontSize,
              background: '#fff',
              opacity: editing ? 1 : 0,
              boxShadow: editing ? '0 2px 6px rgba(0,0,0,0.25)' : undefined,
              caretColor: editing ? undefined : 'transparent',
            }}
            value={editing ? editing.value : ''}
            onChange={onInput}
            onKeyDown={onKeyDown}
            onCopy={onCopy}
            onCut={onCut}
            onPaste={onPaste}
            onBlur={() => {
              /* Keep edits when focus moves to the form viewer. */
            }}
            aria-label={`Cell ${cellName(active.r, active.c)}, ${columns[active.c]?.header ?? ''}`}
            aria-describedby="grid-announce"
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            data-grid-input=""
          />
          {menu && (
            <div
              role="menu"
              className="absolute z-40 min-w-48 rounded-md border border-slate-200 bg-white py-1 text-[13px] shadow-lg"
              style={{
                left: menu.x + (scroller.current?.scrollLeft ?? 0),
                top: menu.y + (scroller.current?.scrollTop ?? 0),
              }}
              onMouseDown={(e) => e.stopPropagation()}
            >
              {!readOnly && (
                <MenuItem
                  onClick={() => {
                    toggleFlag()
                    setMenu(null)
                    focusInput()
                  }}
                  label={
                    flags.has(key(active.r, active.c)) ? 'Remove unclear flag' : 'Flag as unclear'
                  }
                  hint="Alt+U"
                />
              )}
              <MenuItem
                onClick={() => {
                  const t = rangeTSV()
                  clipboard.current = t
                  void navigator.clipboard?.writeText(t).catch(() => undefined)
                  setMenu(null)
                  focusInput()
                }}
                label="Copy"
                hint="Ctrl+C"
              />
              {!readOnly && (
                <MenuItem
                  onClick={() => {
                    clearRange()
                    setMenu(null)
                    focusInput()
                  }}
                  label="Clear contents"
                  hint="Delete"
                />
              )}
            </div>
          )}
        </div>
      </div>
      <div id="grid-announce" className="sr-only" aria-live="polite">
        {announce}
      </div>
    </div>
  )
})

function MenuItem({ label, hint, onClick }: { label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="flex w-full items-center justify-between gap-6 px-3 py-1.5 text-left hover:bg-slate-100"
      onClick={onClick}
    >
      <span>{label}</span>
      {hint && <span className="text-xs text-slate-400">{hint}</span>}
    </button>
  )
}
