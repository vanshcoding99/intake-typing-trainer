export interface Activity {
  to: string
  title: string
  blurb: string
  group: 'test' | 'trainer' | 'learn'
}

export const ACTIVITIES: Activity[] = [
  {
    to: '/exam',
    title: 'Exam Mode',
    blurb: 'The full test: 12 handwritten forms, a sheet, a clock and a detailed score.',
    group: 'test',
  },
  {
    to: '/practice',
    title: 'Practice Mode',
    blurb: 'One form at a time, no clock, instant feedback and hints.',
    group: 'test',
  },
  {
    to: '/multitask',
    title: 'Multitasking',
    blurb: 'Phone calls, message slips, appointment booking and counter questions while you type.',
    group: 'test',
  },
  {
    to: '/exam?tricks=lots',
    title: 'Mind Games Exam',
    blurb:
      'The manager borrows files, adds a late one, leaves message slips and gives instructions once.',
    group: 'test',
  },
  {
    to: '/trainers/characters',
    title: 'Character Trainer',
    blurb: 'Learn to tell 1 from 7, 5 from S and rn from m. Adapts to your weak spots.',
    group: 'trainer',
  },
  {
    to: '/trainers/spot',
    title: 'Spot the Difference',
    blurb: 'Find typos between a record and its entry. Errors hide in the last digits.',
    group: 'trainer',
  },
  {
    to: '/trainers/filing',
    title: 'Alphabetical Filing',
    blurb: 'Sort member files by surname or membership number, by keyboard or drag.',
    group: 'trainer',
  },
  {
    to: '/trainers/drills',
    title: 'Speed Drills',
    blurb: '10-key number entry and 1 or 3 minute typing warm-ups.',
    group: 'trainer',
  },
  {
    to: '/sheet-skills',
    title: 'Sheet Skills',
    blurb: 'Guided spreadsheet tasks: navigation, fill down, cleanup formulas.',
    group: 'trainer',
  },
  {
    to: '/learn',
    title: 'Learn',
    blurb:
      'Reading handwriting, Canadian formats, hearing centre basics, test-day tips and test room mind games, with quizzes.',
    group: 'learn',
  },
]
