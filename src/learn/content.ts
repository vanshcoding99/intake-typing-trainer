export interface LessonCard {
  title: string
  points: string[]
}

export interface QuizQuestion {
  q: string
  options: string[]
  answer: number
  explain: string
}

export interface LearnSection {
  id: string
  title: string
  summary: string
  cards: LessonCard[]
  quiz: QuizQuestion[]
}

export const LOCATION_NOTE =
  'Products, prices and procedures vary by location and change over time. Confirm the details in store before relying on them at work.'

export const SECTIONS: LearnSection[] = [
  {
    id: 'handwriting',
    title: 'Reading messy handwriting',
    summary: 'Look-alike characters, and how the rules of each field tell you which one it is.',
    cards: [
      {
        title: 'The usual suspects',
        points: [
          '1, 7, l and I: some people put a flag on the 1, so it looks like a 7. A 7 usually has a longer top stroke, and some writers cross it.',
          '4 and 9: a 4 with a closed top looks like a 9. Check whether the stem is straight (4) or curved into a loop (9).',
          '5 and S, 2 and Z, 0 and O, 6 and G or b, 9 and g or q: the same shape can be a digit or a letter. The field decides.',
          'u and v, rn and m, cl and d, vv and w: letters written fast run together. "Srnith" is almost always Smith.',
        ],
      },
      {
        title: 'Let the field decide',
        points: [
          'Phone and membership numbers only contain digits. A round shape is 0, a stick is 1, a curvy S is 5.',
          'Postal codes alternate letter, digit, letter, space, digit, letter, digit. The 2nd, 4th and 6th characters are always digits.',
          'Postal codes never use D, F, I, O, Q or U. So a round shape in a letter spot is not O, and a stick in a letter spot is not I.',
          'Local area codes are 250, 778, 236, 672 and 257. If the first digit is unclear, only one of these will fit.',
          'Membership numbers are 12 digits and start with 1, 3 or 8. Count them.',
        ],
      },
      {
        title: 'Use the rest of the form',
        points: [
          'The email address often repeats the name. If the surname is unclear, read the email.',
          'Common names help: Hammond is more likely than Harnmond, and Donald more likely than Clonald.',
          'A crossed-out value is a mistake. Type the value written beside or above it.',
          'If a field is blank or says N/A, leave the cell empty.',
        ],
      },
      {
        title: 'When you still cannot tell',
        points: [
          'Zoom in before you guess. Blur and slant often clear up at a higher zoom.',
          'Flag the cell (Alt+U here, or a fill colour or comment at work) rather than typing a confident guess.',
          'At the counter, confirm spellings by reading them back to the member, letter by letter.',
        ],
      },
    ],
    quiz: [
      {
        q: 'A postal code reads "V2C 1A?" and the last shape could be O or 0. What is it?',
        options: ['O', '0', 'Q', 'Cannot tell'],
        answer: 1,
        explain:
          'The last character of a postal code is always a digit, and O is never used in postal codes.',
      },
      {
        q: 'A surname looks like "Srnith" and the email is msmith@example.ca. What do you type?',
        options: ['Srnith', 'Smith', 'Smlth', 'Leave it blank'],
        answer: 1,
        explain: 'rn and m look alike, and the email spells the name out.',
      },
      {
        q: 'A phone number starts with something like "Z5O". What is the area code?',
        options: ['250', '256', '258', '750'],
        answer: 0,
        explain: 'Phone numbers only hold digits, so Z is 2 and O is 0. 250 is a local area code.',
      },
      {
        q: 'You cannot read one digit of a membership number even after zooming in. Best move?',
        options: [
          'Guess the most likely digit',
          'Skip the whole row',
          'Type your best reading and flag the cell',
          'Type an X in its place',
        ],
        answer: 2,
        explain:
          'A flagged cell tells the reviewer to check it, which beats a confident wrong guess.',
      },
      {
        q: 'Which letters never appear in Canadian postal codes?',
        options: ['A, E, I, O, U', 'D, F, I, O, Q, U', 'W and Z only', 'X, Y, Z'],
        answer: 1,
        explain: 'D, F, I, O, Q and U are never used. W and Z are never the first letter.',
      },
    ],
  },
  {
    id: 'formats',
    title: 'Canadian formats',
    summary: 'Postal codes, phone numbers, provinces and dates.',
    cards: [
      {
        title: 'Postal codes',
        points: [
          'Format A1A 1A1: letter, digit, letter, space, digit, letter, digit.',
          'The first letter is the region. BC codes start with V. Kamloops codes include V1S, V2B, V2C, V2E and V2H.',
          'W and Z are never the first letter. D, F, I, O, Q and U are never used at all.',
        ],
      },
      {
        title: 'Phone numbers',
        points: [
          'Always include the area code. BC uses 10-digit dialling, so a number without its area code is incomplete.',
          'Interior BC area codes include 250, 778, 236, 672 and 257.',
          'Pick one format and stick to it, for example 250-555-0143.',
          'Every number on this site is in the 555-0100 to 555-0199 range, which is reserved for fiction.',
        ],
      },
      {
        title: 'Province codes',
        points: [
          'Use the two-letter code with no periods: BC, AB, SK, MB, ON, QC, NB, NS, PE, NL, YT, NT, NU.',
        ],
      },
      {
        title: 'Dates',
        points: [
          '03/04/1950 could be 3 April or 4 March. Forms often print a format hint like DD/MM/YYYY under the field.',
          'A day above 12 settles it: 25/03/1950 can only be 25 March.',
          'YYYY-MM-DD (1950-03-25) is the international standard. It sorts correctly and nobody misreads it, so it is a safe choice for a spreadsheet.',
        ],
      },
    ],
    quiz: [
      {
        q: 'Which is a valid Kamloops style postal code?',
        options: ['V2C 1O4', 'V2C 1A4', 'W2C 1A4', 'V2D 1A4'],
        answer: 1,
        explain:
          'V2C 1A4 follows the pattern and uses no banned letters. O, W as a first letter, and D are not allowed.',
      },
      {
        q: 'A form says the date of birth is 07/11/1949 with the hint DD/MM/YYYY. In YYYY-MM-DD that is:',
        options: ['1949-07-11', '1949-11-07', '1949-11-7', '11-07-1949'],
        answer: 1,
        explain: 'Day 07, month 11, so 7 November 1949, written 1949-11-07.',
      },
      {
        q: 'Why is YYYY-MM-DD a good format for a spreadsheet?',
        options: [
          'It is shorter',
          'It cannot be confused and it sorts in date order',
          'It is required by law',
          'Spreadsheets reject other formats',
        ],
        answer: 1,
        explain: 'Year first is unambiguous and sorts correctly as text.',
      },
      {
        q: 'What is the two-letter code for British Columbia?',
        options: ['B.C.', 'BR', 'BC', 'BCO'],
        answer: 2,
        explain: 'BC, with no periods.',
      },
    ],
  },
  {
    id: 'hearing',
    title: 'Hearing aid centre basics',
    summary: 'Styles, batteries, visit types, common terms and front desk service.',
    cards: [
      {
        title: 'Hearing aid styles',
        points: [
          'BTE (behind the ear): the case sits behind the ear with a tube or earmold. Power BTEs suit greater loss.',
          'RIC or RITE (receiver in canal): a small case behind the ear and a speaker in the canal. The most popular style today.',
          'ITE (in the ear): a custom shell that fills the outer ear.',
          'ITC (in the canal), CIC (completely in canal) and IIC (invisible in canal): smaller custom shells, less visible.',
        ],
      },
      {
        title: 'Batteries',
        points: [
          'Size 10 has a yellow tab, 312 brown, 13 orange, and 675 blue. 675 is the largest and is used in power BTEs.',
          'Many newer aids are rechargeable, so batteries are mostly for older aids.',
        ],
      },
      {
        title: 'Visit types',
        points: [
          'Hearing test, hearing aid fitting, follow-up or adjustment, clean and check, repair, battery, dome or wax filter pickup, remote appointment, and return within the trial period.',
        ],
      },
      {
        title: 'Terms you will hear',
        points: [
          'Audiogram: the chart of hearing test results.',
          'Air conduction tests sound through headphones. Bone conduction tests sound through a band behind the ear.',
          'Speech testing: how well words are heard and understood.',
          'Ear impression: a mold of the ear for a custom shell or earmold.',
          'Tinnitus: ringing, buzzing or hissing in the ears.',
          'ENT: an ear, nose and throat doctor.',
          'Receiver: the speaker. Dome: the soft tip on a RIC receiver. Wax guard: the filter that keeps wax out of the receiver.',
        ],
      },
      {
        title: 'Visit flow and red flags',
        points: [
          'A hearing test takes about an hour in a sound booth. Members are asked to arrive about 15 minutes early with their intake form.',
          'These usually lead to a doctor referral: sudden hearing loss within the last 90 days, drainage from the ear, dizziness, or visible wax blockage.',
        ],
      },
      {
        title: 'Front desk service',
        points: [
          'Face the member and speak clearly. Many members lip-read.',
          'Read spellings and numbers back to confirm them.',
          'Protect privacy at the counter: do not read personal details out loud for others to hear.',
          'Stay patient. Repeat yourself calmly, and write things down if that helps.',
        ],
      },
    ],
    quiz: [
      {
        q: 'What colour tab is a size 312 battery?',
        options: ['Yellow', 'Brown', 'Orange', 'Blue'],
        answer: 1,
        explain: '10 yellow, 312 brown, 13 orange, 675 blue.',
      },
      {
        q: 'Which battery is the largest and used in power BTE aids?',
        options: ['10', '312', '13', '675'],
        answer: 3,
        explain: '675 (blue tab) is the largest common size.',
      },
      {
        q: 'Which style is the most popular today?',
        options: ['CIC', 'RIC / RITE', 'ITE', 'Body worn'],
        answer: 1,
        explain: 'Receiver in canal aids are the most common style.',
      },
      {
        q: 'A member says their hearing dropped suddenly last week in one ear. What usually happens?',
        options: [
          'Book a routine test next month',
          'Sell batteries',
          'Refer them to a doctor promptly',
          'Clean their aid',
        ],
        answer: 2,
        explain: 'Sudden hearing loss within 90 days is a red flag for a doctor referral.',
      },
      {
        q: 'How early should a member arrive for a hearing test?',
        options: ['Right on time', 'About 15 minutes early', 'An hour early', 'It does not matter'],
        answer: 1,
        explain: 'About 15 minutes early, with the intake form filled in.',
      },
      {
        q: 'What is an audiogram?',
        options: [
          'A type of hearing aid',
          'The chart of hearing test results',
          'A battery tester',
          'An ear impression',
        ],
        answer: 1,
        explain: 'The audiogram charts hearing test results.',
      },
    ],
  },
  {
    id: 'testday',
    title: 'Test-day tips',
    summary: 'How to spend your time on the real data entry test.',
    cards: [
      {
        title: 'Before you type',
        points: [
          'Look at the column order in the sheet and the layout of the form, so your eyes know where to go.',
          'Zoom in before guessing. A few seconds of zoom beats a wrong value.',
        ],
      },
      {
        title: 'While you type',
        points: [
          'Keep your eyes on the form and type by touch.',
          'Use Tab and Enter instead of the mouse. Tab moves right, Enter jumps to the start of the next row.',
          'Double-check the last few digits of long numbers. That is where most slips happen.',
          'Flag unclear cells instead of guessing.',
        ],
      },
      {
        title: 'At the end',
        points: [
          'Save a minute to scan for empty cells and obvious typos.',
          'Check that each row matches the right file. One skipped row shifts everything after it.',
        ],
      },
    ],
    quiz: [
      {
        q: 'Where do number typing mistakes most often hide?',
        options: ['The first digit', 'The last few digits', 'The middle', 'Nowhere in particular'],
        answer: 1,
        explain: 'Attention drops toward the end of long numbers, so re-read the last digits.',
      },
      {
        q: 'What is the fastest way to move to the next cell in a row?',
        options: ['Click it', 'Press Tab', 'Press the down arrow', 'Press Escape'],
        answer: 1,
        explain: 'Tab commits and moves right without leaving the keyboard.',
      },
      {
        q: 'You have one minute left. Best use of it?',
        options: [
          'Start a new file',
          'Scan for empty cells and typos',
          'Re-type the first row',
          'Change the fonts',
        ],
        answer: 1,
        explain: 'A final review usually catches more points than half a new form.',
      },
    ],
  },
  {
    id: 'mindgames',
    title: 'Mind games in the test room',
    summary:
      'Borrowed files, late files, message slips and instructions said once. What to expect and how to handle each one.',
    cards: [
      {
        title: 'Why they do it',
        points: [
          'Candidates describe more than typing: the person running the test may take a file, add one, change a detail or give an instruction once, then watch what you do.',
          'The job is looking after member records. They want to see that no file gets lost, nothing goes unentered and instructions are followed, even when you are busy.',
          'Nobody will remind you. A file you lend out is still your responsibility until it is entered and handed back.',
          'Every centre runs its test differently. Treat these as things to be ready for, not a script.',
        ],
      },
      {
        title: 'Someone borrows a file',
        points: [
          'Check the name on the file before it leaves your hands. Handing over the wrong file is a mistake even if you get it back.',
          'Say it out loud: "Sure, I will need it back to enter it." It shows you are tracking it.',
          'Write it down straight away: "Manager has Munro file". Cross it off when it comes back.',
          'Ask for it back yourself before you finish. If they say "give me a minute", ask again later.',
          'If the file had not been typed yet, it goes back into your pile to type. If it was typed, it still has to be handed in with the others.',
        ],
      },
      {
        title: 'Files that appear or change',
        points: [
          'Count your files at the start and write the number down. Count again whenever a file comes or goes.',
          'A late file is often slipped onto the bottom of the pile with one quick sentence. Look at the pile, not just the file in front of you.',
          'A message slip or phone message can change a record, such as a new phone number or address. Newer information wins over the form. Update the cell, and if you can, keep the slip with the file.',
          'If two forms are for the same person, do not enter them twice without saying anything. Mention it and ask what they want.',
        ],
      },
      {
        title: 'Instructions said only once',
        points: [
          'Things like "hand them back sorted by last name" may be said once, near the start, while you are busy typing.',
          'Write the instruction down word for word the moment you hear it. If you are unsure, ask them to repeat it. Asking is fine, guessing is not.',
          'Last name order is letter by letter: ignore spaces, hyphens and apostrophes, and file Mc and Mac exactly as spelled. Ties go by first name.',
          'Membership numbers sort lowest first. Date of birth oldest first means the earliest year goes on top.',
        ],
      },
      {
        title: 'Questions and pressure',
        points: [
          'If you are asked for a detail from a file, find the file and read it. Do not answer from memory, and read numbers in small groups.',
          'Comments like "most people are done by now" or "you have two minutes left" are there to rush you. Trust the clock you were given.',
          '"Accuracy does not matter, just speed" is a trap. Wrong data in a health record matters a lot. Keep checking.',
          'Stay polite and calm. How you handle interruptions is part of what they are watching.',
        ],
      },
      {
        title: 'A routine that beats the tricks',
        points: [
          'Before you start: count the files, write the count down, and ask what to do with finished files and what order they want them in.',
          'While you type: keep finished files in a separate pile, face down. Keep a small list of anything that left your desk and any slips you were given.',
          'When something changes: stop for two seconds, write it down, then carry on.',
          'Before you hand in: count again, check every file has a row, check your list of borrowed files and slips, then sort the pile the way you were asked.',
        ],
      },
    ],
    quiz: [
      {
        q: 'The manager asks for a file halfway through and walks away with it. What should you do?',
        options: [
          'Nothing. They will bring it back when they are done.',
          'Write it down and ask for it back before you finish, so you can enter it and hand it in.',
          'Skip that file. It is not your responsibility anymore.',
          'Type the details from memory.',
        ],
        answer: 1,
        explain:
          'The file is still yours to enter and return. Forgetting to ask for it back is exactly what the trick is testing.',
      },
      {
        q: 'The manager asks for "the Lee file". You are holding the Lee and the Leigh files. What matters most?',
        options: [
          'Hand over the one on top.',
          'Check the name on the file before handing it over.',
          'Ask them to find it themselves.',
          'Hand over both to be safe.',
        ],
        answer: 1,
        explain: 'Handing over the wrong file is a mistake even if you get it back later.',
      },
      {
        q: 'A message slip says a member’s phone number has changed. The form shows the old number. What do you type?',
        options: [
          'The old number from the form',
          'The new number from the slip',
          'Both numbers in the same cell',
          'Leave the cell blank',
        ],
        answer: 1,
        explain: 'Newer information wins. Update the record and keep the slip with the file.',
      },
      {
        q: 'Near the start you are told to hand the files back sorted by last name. What is the best move?',
        options: [
          'Try to remember it',
          'Write it down right away',
          'Sort them now before typing',
          'Ask again at the end',
        ],
        answer: 1,
        explain:
          'Instructions said once while you are busy are easy to lose. Writing them down takes two seconds.',
      },
      {
        q: 'Someone says "Don’t worry about accuracy, just go fast." What should you do?',
        options: [
          'Speed up and stop checking',
          'Keep your normal pace and keep checking your work',
          'Stop and argue about it',
          'Skip the hard fields',
        ],
        answer: 1,
        explain:
          'Accuracy in health records always matters. Comments like this test whether you cut corners.',
      },
      {
        q: 'You started with 10 files. Near the end you count 11 in your pile. What happened?',
        options: [
          'You miscounted at the start',
          'A late file was probably added. Check the bottom of the pile and enter it.',
          'Someone made a copy by mistake, so ignore it',
          'Hand it back without entering it',
        ],
        answer: 1,
        explain:
          'Late files are slipped in quietly. Counting at the start is what lets you notice.',
      },
    ],
  },
]
