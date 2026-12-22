# Intake Typing Trainer

A free, fully static practice site for the data entry test that hearing centre clerk and assistant candidates are often given: a stack of about 11 or 12 handwritten intake forms, typed into a spreadsheet against the clock.

All people and data on this site are fictional. Every name, phone number, address, email and membership number is generated at random. No real people or customer data are used.

Independent practice tool. Not affiliated with or endorsed by Costco Wholesale.

## Screenshots

<!-- Add screenshots to docs/ and swap these placeholders for images, for example ![Exam Mode](docs/exam.png) -->

- _Screenshot placeholder: Exam Mode, form beside the sheet_
- _Screenshot placeholder: Results with the per-cell diff and confusion report_
- _Screenshot placeholder: Character Trainer_

## Features

**Tests**

- **Exam Mode.** Up to 20 handwritten forms (12 by default) beside a Sheets-like grid. Zoom, pan, rotate and fit the form; the timer starts on your first keystroke. Submitting gives net KPH, gross KPH, WPM, field accuracy, a per-cell diff, a confusion report (which characters you mixed up) and tips. Same seed means same forms.
- **Form styles.** Choose the paper the forms are printed on: the current clinic intake form (two columns, grey section bars, privacy notice, physician and office use sections), the older typed intake form (serif page with underlined fields), a mix of both like a real stack, or the simple boxed practice form. The clinic styles add preferred name, gender, how they heard about the centre, secondary contact, relationship, contact phone and physician details.
- **Manager mind games.** An exam option (Some or Lots) that copies what happens in the test room. The manager borrows a file and does not bring it back unless you ask (and stalls if you ask too soon), slips a late file onto the bottom of your pile, hands you a message slip that changes a phone number or address, asks you to read a detail from a file while a member waits, gives a sorting instruction once near the start, and makes comments meant to rush you. A Manager button, message slips and a notepad sit in the toolbar. At the end you hand the pile back in the order you were asked. Results list each trick with what you did and what to do next time, and a Learn lesson with a quiz covers the tricks.
- **Practice Mode.** One form at a time, no clock. Each cell is checked when you leave it, and a hint button zooms to the field and explains the rule.
- **Multitasking.** Optional interruptions every 1 to 3 minutes during an exam. Phone calls are spoken with the browser's speech synthesis (with replay and a transcript), and you take a message or book the caller into an open slot in a weekly appointment book. Members at the counter ask quick questions. Results show how many you handled correctly, your response time and the time it took to get back to typing.

**Trainers**

- **Character Trainer.** Handwritten characters, digit pairs, postal codes and surnames flash up. Focus sets cover 1/7/l/I, 4/9, 5/S, 0/O/o, 2/Z, 6/G/b, 9/g/q, u/v, rn/m, cl/d and vv/w. Missed characters come up more often. Confusion matrix and streak counter.
- **Spot the Difference.** Compare a handwritten or typed record with what was entered and select every field that differs. Rounds of 10 with explanations, and a reminder that most slips are in the last digits.
- **Alphabetical Filing.** Sort 10 to 20 member files by surname then first name, or by membership number. Drag and drop or full keyboard (Space to pick up, arrows to move). Every mistake is explained with the filing rule behind it.
- **Speed Drills.** A numeric keypad drill with membership and phone numbers (KPH and accuracy) and 1 or 3 minute typing warm-ups with hearing centre vocabulary (WPM and accuracy).
- **Sheet Skills.** Guided, auto-checked tasks in the grid: Tab and Enter, arrows, F2, Ctrl+Enter, Ctrl+D, Ctrl+R, =PROPER(), =TRIM() and =REGEXREPLACE(). Reading cards on Google Sheets data validation and Excel Flash Fill. There is also a free practice sheet.

**Learn**

Lesson cards with a quiz for each section: reading messy handwriting, Canadian formats, hearing aid centre basics and test-day tips. Quiz scores are saved. Products and procedures vary by location, so confirm details in store.

**Progress, settings and your own forms**

- Progress dashboard: KPH and accuracy over time, per-field accuracy, a character confusion heatmap, streaks, activity history, and an "exam ready" badge.
- Settings: difficulty presets and a custom mix, forgiving or strict scoring, date and phone formats, Sheets or Excel grid look, light, dark or system theme, speech voice and rate, and targets. Export, import or reset your progress as JSON from the Progress page.
- Custom file sets: photograph or scan forms you filled in yourself, type the answer key, and use the set in Exam or Practice Mode. **Only use forms filled in with made-up information.**

Press **Alt+/** anywhere to see every keyboard shortcut.

## Run it

You need Node 20 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).

## Test, lint and build

```bash
npm test
```

```bash
npm run lint
```

```bash
npm run build
```

The build goes to `dist/`. Preview it with `npm run preview`. Because the site uses hash routing and relative paths, `dist/` works from any folder or subpath.

## Deploy to GitHub Pages

1. Push the repository to GitHub with `main` as the default branch.
2. In the repository settings, open **Pages** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow in `.github/workflows/deploy.yml` lints, tests, builds and publishes `dist/`.

## Privacy

- Fully static. No backend, no accounts, no analytics, no cookies and no calls to outside services. Fonts are bundled with the site.
- Settings, history and progress are saved in your browser's localStorage. Custom form images and answer keys are saved in IndexedDB. Nothing leaves your device.
- Uploaded images are re-encoded as JPEG, which also strips photo metadata such as location.
- Reset progress from the Progress page, delete custom sets on the Custom sets page, or clear this site's data in your browser to remove everything.

## Project layout

```
src/
  data/         seeded RNG, fake record generator, formats, difficulty presets
  forms/        canvas form renderer, fonts, image viewer
  grid/         spreadsheet grid, formula engine, themes
  scoring/      field comparison, diffs, confusion detection, results
  modes/        exam, practice, results, trainers, multitask, sheetskills, progress, settings, custom
  learn/        lesson content and quizzes
  store/        Zustand stores (settings, history, progress, exam session)
  components/   layout, modal, shared UI
```

## Decisions

These are choices made where the brief left room.

- **Data generation.** A seeded mulberry32 RNG drives everything, so a seed always gives the same forms. Phone numbers use the 555-0100 to 555-0199 range set aside for fiction, with BC area codes (250, 778, 236, 672, 257). Membership numbers are 12 digits starting with 1, 3 or 8. Emails use example.com, example.ca and example.org.
- **Places.** Most records are in Kamloops and nearby towns, with a few in Alberta so the province field is not always BC. The Kamloops prefix V2D is left out, because D never appears in Canadian postal codes. Postal codes never use D, F, I, O, Q or U, and never start with W or Z.
- **Dates.** Ages run from 45 to 92 around a reference year of 2026. Hard mode mixes date styles; each form prints a format hint when a date could be read two ways. Answers may be typed in YYYY-MM-DD or the chosen display format.
- **Look-alike characters** are only used where the field's rules make them solvable: digits drawn like letters in phone and membership numbers, letter or digit slots in postal codes, and name shapes such as rn for m only when the email spells the name out.
- **Clinic form styles** copy the layout and field order of real hearing centre intake forms, but carry no store name, logo, colours, address or phone number, and all printed wording is written for this site. The original photos are not included. Gender is read from the first name, preferred names are real short forms (Bob for Robert), and a spouse usually shares the member's last name.
- **Mind games scoring.** With mind games on, typed rows are matched to files by content (names and numbers), since files leave and come back out of order. A file you never got back, or never entered, scores as blank cells. Message slips change the answer key for that cell. Tricks fire after a number of rows are typed, at least 40 seconds apart, or after two and a half minutes without one, so slow and fast typists both see them. Mind games are only available with generated forms.
- **Forms are drawn on a canvas** and shown as an image, so the answers are not in the page text.
- **Grid keys.** Enter after Tab returns to the column where tabbing started, as in Google Sheets, and Enter also moves when you are not editing (in both the Sheets and Excel looks), so tab-tab-Enter always lands at the start of the next record. Fill down and right adjust relative references like a real spreadsheet. App shortcuts use Alt (Alt+] and Alt+[ for files, Alt+= and Alt+- for zoom, Alt+U to flag) so they never clash with spreadsheet keys.
- **Scoring.** Forgiving mode ignores case, extra spaces, accents and punctuation in phone numbers; strict mode compares exactly. A blank form field is correct only when the cell is empty or N/A. A flagged cell that turns out wrong costs half a point by default (adjustable), to reward flagging over confident guessing. Net KPH counts keystrokes of correct cells per hour; WPM is net KPH divided by 5 and by 60.
- **Confusion reports** only blame characters when the typed value is at least half similar to the answer, so a completely wrong entry is not reported as a string of mix-ups.
- **Exam ready** means the last three Normal or Hard exams each met your accuracy and KPH targets (95% and 6,000 KPH by default).
- **Multitasking** uses the browser's own speech voices. When speech is off or unavailable, calls show a transcript instead. The ring tone is generated with Web Audio.
- **Phones.** Trainers and Learn work on phones. Exam and Practice show a note that they work best on a computer with a keyboard.
- **Extra pages.** `#/preview` shows sample forms at each difficulty and `#/sandbox` is a free practice sheet. Neither is in the main menu.
