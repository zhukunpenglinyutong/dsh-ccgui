/**
 * The model menu's search: rows whose name contains the typed characters in order,
 * best match first. DSH 0.3.0 removed the UI kit's `rankByName`, so the ranking the
 * menu has always shown lives here and no longer depends on the host's version.
 * @module dsh-ccgui/client/search
 */

/** One candidate kept with its position, so equal scores stay in menu order. */
interface Candidate<T> {
  readonly item: T
  readonly index: number
  readonly score: number
}

/** Characters that start a word; a match there is worth more. */
const WORD_BREAK = /[\s/\-_.]/

/**
 * Score one name against a lowercased query.
 * @param name - the row's display name.
 * @param needle - non-empty, lowercased query.
 * @returns a score, or `undefined` when the characters do not appear in order.
 */
function scoreOf(name: string, needle: string): number | undefined {
  const haystack = name.toLowerCase()
  let cursor = 0
  let score = 0
  let streak = 0
  for (const character of needle) {
    const found = haystack.indexOf(character, cursor)
    if (found === -1) return undefined
    // Adjacent characters mean a better match than scattered ones, and an early match
    // beats a late one; a match at a word start (the beginning, a separator) beats both.
    streak = found === cursor ? streak + 1 : 0
    score += 10 - Math.min(found, 9) + streak * 5
    if (found === 0 || WORD_BREAK.test(haystack[found - 1] ?? '')) score += 8
    cursor = found + 1
  }
  return score
}

/**
 * Keep the rows a query matches, best first.
 * @param items - the rows, in their menu order.
 * @param query - what the user typed; blank keeps every row in order.
 * @returns the matching rows, ranked.
 */
export function rankByName<T extends { readonly name: string }>(items: readonly T[], query: string): readonly T[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return items
  const candidates: Candidate<T>[] = []
  items.forEach((item, index) => {
    const score = scoreOf(item.name, needle)
    if (score !== undefined) candidates.push({ item, index, score })
  })
  return candidates
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map((candidate) => candidate.item)
}
