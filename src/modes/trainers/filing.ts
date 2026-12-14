import { stripAccents } from '../../data/formats'

/**
 * Filing key, letter by letter as written. Spaces, hyphens, apostrophes and
 * periods are ignored. Mc and Mac are filed exactly as spelled.
 */
export function filingKey(name: string): string {
  return stripAccents(name)
    .toLowerCase()
    .replace(/[\s\-'’.]/g, '')
}

export interface MemberFile {
  id: string
  last: string
  first: string
  membership: string
}

export function compareFiles(a: MemberFile, b: MemberFile): number {
  const la = filingKey(a.last)
  const lb = filingKey(b.last)
  if (la !== lb) return la < lb ? -1 : 1
  const fa = filingKey(a.first)
  const fb = filingKey(b.first)
  if (fa !== fb) return fa < fb ? -1 : 1
  return 0
}

export function compareMembership(a: MemberFile, b: MemberFile): number {
  return a.membership === b.membership ? 0 : a.membership < b.membership ? -1 : 1
}

/** Plain-language reason why `a` files before `b`. */
export function explainOrder(a: MemberFile, b: MemberFile, byNumber: boolean): string {
  if (byNumber) {
    let i = 0
    while (i < a.membership.length && a.membership[i] === b.membership[i]) i++
    return `${a.membership} comes before ${b.membership}: they match for ${i} digit${i === 1 ? '' : 's'}, then ${a.membership[i]} is lower than ${b.membership[i]}.`
  }
  const la = filingKey(a.last)
  const lb = filingKey(b.last)
  const rules: string[] = []
  const special = /[\s\-'’.]/
  if (special.test(a.last) || special.test(b.last))
    rules.push('spaces, hyphens and apostrophes are ignored')
  if (/^ma?c/i.test(a.last) && /^ma?c/i.test(b.last))
    rules.push('Mc and Mac are filed exactly as spelled, letter by letter')
  if (la === lb) {
    return `${a.last}, ${a.first} comes before ${b.last}, ${b.first}: the surnames file the same, so the first name decides (${filingKey(a.first)} before ${filingKey(b.first)}).`
  }
  let i = 0
  while (i < la.length && la[i] === lb[i]) i++
  const why =
    i >= la.length
      ? `${a.last} is shorter and matches the start of ${b.last}, and nothing comes before something`
      : `letter ${i + 1} is "${la[i]}" against "${lb[i]}"`
  return `${a.last} files as "${la}" and ${b.last} as "${lb}": ${why}.${rules.length ? ` Remember: ${rules.join('; ')}.` : ''}`
}
