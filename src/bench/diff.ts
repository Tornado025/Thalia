/**
 * Word-level alignment of a model output against a reference transcript (the user's
 * corrected text). Comparison ignores punctuation and Latin case; script is compared as-is
 * (mixed-script convention: a Kannada spelling of an English term counts as different).
 */

export type DiffToken = { text: string; ok: boolean }
export type WordDiff = { tokens: DiffToken[]; errors: number; refWords: number; wer: number }

const key = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '')
const split = (s: string) => s.split(/\s+/).filter((w) => key(w))

/**
 * Levenshtein alignment over words. Each hypothesis word is marked ok (matches the aligned
 * reference word) or not (substitution / insertion); deletions only count as errors.
 */
export function wordDiff(reference: string, hypothesis: string): WordDiff {
  const ref = split(reference)
  const hyp = split(hypothesis)
  const R = ref.map(key)
  const H = hyp.map(key)
  const n = R.length
  const m = H.length
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (R[i - 1] === H[j - 1] ? 0 : 1))
    }
  }

  const ok = new Array<boolean>(m).fill(false)
  let i = n
  let j = m
  while (i > 0 && j > 0) {
    if (d[i][j] === d[i - 1][j - 1] + (R[i - 1] === H[j - 1] ? 0 : 1)) {
      ok[j - 1] = R[i - 1] === H[j - 1]
      i--
      j--
    } else if (d[i][j] === d[i][j - 1] + 1) {
      j--
    } else {
      i--
    }
  }

  const errors = d[n][m]
  return { tokens: hyp.map((text, k) => ({ text, ok: ok[k] })), errors, refWords: n, wer: n ? errors / n : m ? 1 : 0 }
}

/**
 * Character error rate: edit distance over Unicode code points, after the same normalization as
 * wordDiff (punctuation dropped, Latin lowercased, words joined by single spaces).
 */
export function charErrorRate(reference: string, hypothesis: string): number {
  const norm = (s: string) => Array.from(split(s).map(key).join(' '))
  const R = norm(reference)
  const H = norm(hypothesis)
  if (!R.length) return H.length ? 1 : 0
  let prev = Array.from({ length: H.length + 1 }, (_, j) => j)
  for (let i = 1; i <= R.length; i++) {
    const cur = [i]
    for (let j = 1; j <= H.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (R[i - 1] === H[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[H.length] / R.length
}

/**
 * Term recall: of the lexicon terms in the reference (counted with repeats), how many the
 * hypothesis also has. A bag-of-terms approximation of the research JTA, using the app lexicon.
 */
export function termRecall(refTerms: string[], hypTerms: string[]): { found: number; total: number } {
  const left = new Map<string, number>()
  for (const t of hypTerms) left.set(t, (left.get(t) ?? 0) + 1)
  let found = 0
  for (const t of refTerms) {
    const n = left.get(t) ?? 0
    if (n > 0) {
      found++
      left.set(t, n - 1)
    }
  }
  return { found, total: refTerms.length }
}
