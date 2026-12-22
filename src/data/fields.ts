export const FIELD_KEYS = [
  'firstName',
  'lastName',
  'preferredName',
  'gender',
  'membership',
  'dob',
  'phone1',
  'phone2',
  'email',
  'street',
  'city',
  'province',
  'postal',
  'howHeard',
  'contactName',
  'contactRelation',
  'contactPhone',
  'physician',
  'physicianCity',
  'physicianPhone',
  'occupation',
  'reason',
  'hearingAids',
  'hearingAidsEar',
  'tinnitus',
  'tinnitusEar',
  'apptTime',
] as const

export type FieldKey = (typeof FIELD_KEYS)[number]

export type FieldKind =
  | 'name'
  | 'membership'
  | 'date'
  | 'phone'
  | 'email'
  | 'text'
  | 'postal'
  | 'province'
  | 'yn'
  | 'ear'
  | 'freetext'
  | 'gender'

export interface FieldDef {
  key: FieldKey
  header: string
  kind: FieldKind
  width: number
  /** Context hint shown in Practice Mode. */
  hint: string
}

export const FIELDS: Record<FieldKey, FieldDef> = {
  firstName: {
    key: 'firstName',
    header: 'First name',
    kind: 'name',
    width: 120,
    hint: 'Compare with the email address, which often repeats the name. Common names help too: "Srnith" is almost always Smith.',
  },
  lastName: {
    key: 'lastName',
    header: 'Last name',
    kind: 'name',
    width: 130,
    hint: "Type hyphens and apostrophes exactly as written (Smith-Nakamura, O'Brien). Check the email for the spelling.",
  },
  preferredName: {
    key: 'preferredName',
    header: 'Preferred name',
    kind: 'name',
    width: 110,
    hint: 'Usually blank. When filled it is a short form of the first name (Bob for Robert). Leave the cell blank for N/A.',
  },
  gender: {
    key: 'gender',
    header: 'Gender',
    kind: 'gender',
    width: 65,
    hint: 'Type the letter that is circled or written: M, F or X.',
  },
  membership: {
    key: 'membership',
    header: 'Membership #',
    kind: 'membership',
    width: 140,
    hint: 'Membership numbers are 12 digits and start with 1, 3 or 8. A letter shape here is always a digit (O is 0, S is 5, l is 1).',
  },
  dob: {
    key: 'dob',
    header: 'Date of birth',
    kind: 'date',
    width: 115,
    hint: 'Look for the printed format hint under the field. A day above 12 can only be a day. Type it as YYYY-MM-DD.',
  },
  phone1: {
    key: 'phone1',
    header: 'Primary phone',
    kind: 'phone',
    width: 125,
    hint: 'Local area codes are 250, 778, 236, 672 and 257. Every practice number is in the 555-0100 to 555-0199 range.',
  },
  phone2: {
    key: 'phone2',
    header: 'Secondary phone',
    kind: 'phone',
    width: 125,
    hint: 'Often blank. Local area codes are 250, 778, 236, 672 and 257, and numbers are 555-01XX.',
  },
  email: {
    key: 'email',
    header: 'Email',
    kind: 'email',
    width: 200,
    hint: 'The email usually repeats the name, so use the name to settle unclear letters. Domains here are example.com, example.ca or example.org.',
  },
  street: {
    key: 'street',
    header: 'Street address',
    kind: 'text',
    width: 190,
    hint: 'Include the unit number if there is one, as written (for example 4-1260 Summit Dr).',
  },
  city: {
    key: 'city',
    header: 'City',
    kind: 'text',
    width: 100,
    hint: 'Most members live in Kamloops. Others come from Merritt, Chase, Barriere, Logan Lake, Clearwater, Salmon Arm or Vernon.',
  },
  province: {
    key: 'province',
    header: 'Prov',
    kind: 'province',
    width: 55,
    hint: 'Use the two-letter code, almost always BC.',
  },
  postal: {
    key: 'postal',
    header: 'Postal code',
    kind: 'postal',
    width: 95,
    hint: 'Postal codes alternate letter, digit, letter, space, digit, letter, digit. They never use D, F, I, O, Q or U, so a round shape in a letter spot is not O.',
  },
  howHeard: {
    key: 'howHeard',
    header: 'How heard',
    kind: 'freetext',
    width: 140,
    hint: "Short free text in the member's own words, typed as written.",
  },
  contactName: {
    key: 'contactName',
    header: 'Secondary contact',
    kind: 'name',
    width: 150,
    hint: 'First and last name of the secondary contact. A spouse often shares the last name, which helps with unclear letters.',
  },
  contactRelation: {
    key: 'contactRelation',
    header: 'Relationship',
    kind: 'text',
    width: 100,
    hint: 'One word, such as Wife, Son or Friend. Blank when there is no secondary contact.',
  },
  contactPhone: {
    key: 'contactPhone',
    header: 'Contact phone',
    kind: 'phone',
    width: 125,
    hint: 'Same rules as the member phones: local area codes and 555-01XX numbers.',
  },
  physician: {
    key: 'physician',
    header: 'Physician',
    kind: 'text',
    width: 130,
    hint: 'Type it as written, usually Dr. and a last name. The period after Dr does not matter.',
  },
  physicianCity: {
    key: 'physicianCity',
    header: 'Physician city',
    kind: 'text',
    width: 105,
    hint: "Usually Kamloops or the member's own town.",
  },
  physicianPhone: {
    key: 'physicianPhone',
    header: 'Physician phone',
    kind: 'phone',
    width: 125,
    hint: 'Often left blank. Same phone rules as the other numbers.',
  },
  occupation: {
    key: 'occupation',
    header: 'Occupation',
    kind: 'freetext',
    width: 120,
    hint: 'Type the ticked box (Retired or Working) or the words written beside Other.',
  },
  reason: {
    key: 'reason',
    header: 'Reason for visit',
    kind: 'freetext',
    width: 230,
    hint: "Type the member's own words. Small punctuation differences are fine.",
  },
  hearingAids: {
    key: 'hearingAids',
    header: 'Hearing aids',
    kind: 'yn',
    width: 90,
    hint: 'Type Y or N from the ticked box.',
  },
  hearingAidsEar: {
    key: 'hearingAidsEar',
    header: 'HA ear',
    kind: 'ear',
    width: 65,
    hint: 'L, R or Both. Leave blank if the member does not wear hearing aids.',
  },
  tinnitus: {
    key: 'tinnitus',
    header: 'Tinnitus',
    kind: 'yn',
    width: 75,
    hint: 'Type Y or N from the ticked box.',
  },
  tinnitusEar: {
    key: 'tinnitusEar',
    header: 'Tinnitus ear',
    kind: 'ear',
    width: 85,
    hint: 'L, R or Both. Leave blank if there is no tinnitus.',
  },
  apptTime: {
    key: 'apptTime',
    header: 'Preferred time',
    kind: 'freetext',
    width: 130,
    hint: 'Short free text, typed as written.',
  },
}

export const EASY_FIELDS: FieldKey[] = ['firstName', 'lastName', 'phone1', 'reason']
export const NORMAL_FIELDS: FieldKey[] = [
  'firstName',
  'lastName',
  'membership',
  'dob',
  'phone1',
  'email',
  'postal',
  'reason',
]
/** Fields drawn on the boxed practice form. */
export const BOXED_FIELDS: FieldKey[] = [
  'firstName',
  'lastName',
  'membership',
  'dob',
  'phone1',
  'phone2',
  'email',
  'street',
  'city',
  'province',
  'postal',
  'occupation',
  'reason',
  'hearingAids',
  'hearingAidsEar',
  'tinnitus',
  'tinnitusEar',
  'apptTime',
]
export const HARD_FIELDS: FieldKey[] = BOXED_FIELDS

/** Fields drawn on the clinic paper styles, which follow a real intake form layout. */
export const CLINIC_FIELDS: FieldKey[] = [
  'firstName',
  'lastName',
  'preferredName',
  'gender',
  'membership',
  'dob',
  'phone1',
  'phone2',
  'street',
  'city',
  'province',
  'postal',
  'howHeard',
  'contactName',
  'contactRelation',
  'contactPhone',
  'physician',
  'physicianCity',
  'physicianPhone',
]
export const CLINIC_EASY: FieldKey[] = ['firstName', 'lastName', 'dob', 'phone1']
export const CLINIC_NORMAL: FieldKey[] = [
  'firstName',
  'lastName',
  'membership',
  'dob',
  'phone1',
  'phone2',
  'street',
  'city',
  'postal',
  'physician',
]

/** Keep a list of fields in the canonical column order. */
export function orderFields(keys: readonly FieldKey[]): FieldKey[] {
  const set = new Set(keys)
  return FIELD_KEYS.filter((k) => set.has(k))
}
