export interface Shortcut {
  keys: string
  action: string
}

export interface ShortcutGroup {
  title: string
  items: Shortcut[]
}

/** On a Mac, Cmd works anywhere Ctrl is listed. Option is Alt. */
export const SHORTCUTS: ShortcutGroup[] = [
  {
    title: 'Spreadsheet',
    items: [
      { keys: 'Type', action: 'Replace the selected cell' },
      { keys: 'F2 or double-click', action: 'Edit the cell in place' },
      { keys: 'Escape', action: 'Cancel the edit' },
      { keys: 'Tab / Shift+Tab', action: 'Commit and move right / left' },
      { keys: 'Enter', action: 'Commit and move down (back to the first column you tabbed from)' },
      { keys: 'Shift+Enter', action: 'Commit and move up' },
      { keys: 'Ctrl+Enter', action: 'Commit and stay' },
      { keys: 'Arrow keys', action: 'Move (when not editing)' },
      { keys: 'Shift+Arrow or Shift+click', action: 'Extend the selection' },
      { keys: 'Delete / Backspace', action: 'Clear the selected cells' },
      { keys: 'Ctrl+Z / Ctrl+Y', action: 'Undo / redo' },
      { keys: 'Ctrl+C / Ctrl+V', action: 'Copy / paste (tab-separated text pastes across cells)' },
      { keys: 'Ctrl+D / Ctrl+R', action: 'Fill down / fill right' },
      { keys: 'Alt+U or right-click', action: 'Flag the cell as unclear' },
    ],
  },
  {
    title: 'Form image',
    items: [
      { keys: 'Alt+= / Alt+-', action: 'Zoom in / out' },
      { keys: 'Ctrl+scroll or pinch', action: 'Zoom at the pointer' },
      { keys: 'Drag or scroll', action: 'Pan' },
      { keys: 'Alt+W', action: 'Fit to width' },
      { keys: 'Alt+R', action: 'Rotate 90 degrees' },
      { keys: 'Alt+0', action: 'Reset the view' },
      { keys: '+ / - / arrows / R', action: 'Zoom, pan and rotate when the image has focus' },
    ],
  },
  {
    title: 'Exam',
    items: [
      { keys: 'Alt+] / Alt+[', action: 'Next file / previous file' },
      { keys: 'Alt+G', action: 'Go to the current file row in the sheet' },
      { keys: 'Alt+/', action: 'Show this list' },
    ],
  },
]
