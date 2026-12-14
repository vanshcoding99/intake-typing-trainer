export type GridThemeName = 'sheets' | 'excel'

export interface GridTheme {
  font: string
  fontSize: number
  rowHeight: number
  headerHeight: number
  rowHeaderWidth: number
  grid: string
  header: string
  headerBorder: string
  headerSel: string
  headerSelText: string
  accent: string
  rangeFill: string
  frozen: string
  toolbar: string
  highlightRow: string
  highlightHeader: string
}

/** Look-alike themes for the two common spreadsheet apps, using generic system fonts. */
export const THEMES: Record<GridThemeName, GridTheme> = {
  sheets: {
    font: 'Arial, Helvetica, sans-serif',
    fontSize: 13,
    rowHeight: 24,
    headerHeight: 22,
    rowHeaderWidth: 46,
    grid: '#e2e3e3',
    header: '#f8f9fa',
    headerBorder: '#c4c7c5',
    headerSel: '#d3e3fd',
    headerSelText: '#0b57d0',
    accent: '#1a73e8',
    rangeFill: 'rgba(14,101,235,0.1)',
    frozen: '#c4c7c5',
    toolbar: '#ffffff',
    highlightRow: '#f1f8ff',
    highlightHeader: '#e8f0fe',
  },
  excel: {
    font: 'Aptos, Calibri, "Segoe UI", Arial, sans-serif',
    fontSize: 14,
    rowHeight: 22,
    headerHeight: 22,
    rowHeaderWidth: 44,
    grid: '#d4d4d4',
    header: '#f5f5f5',
    headerBorder: '#c8c8c8',
    headerSel: '#d3f0e0',
    headerSelText: '#0f6a3a',
    accent: '#107c41',
    rangeFill: 'rgba(16,124,65,0.12)',
    frozen: '#9a9a9a',
    toolbar: '#ffffff',
    highlightRow: '#f0f8f3',
    highlightHeader: '#e4f2ea',
  },
}
