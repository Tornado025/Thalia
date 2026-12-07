import { MAX_PIECE_S, splitRanges } from '../src/audio/chunk'
import { SAMPLE_RATE } from '../src/audio/wav'

/** Loud noise with silent gaps at the given seconds. */
function clip(seconds: number, gaps: number[] = []) {
  const s = new Int16Array(seconds * SAMPLE_RATE)
  for (let i = 0; i < s.length; i++) s[i] = ((i * 7919) % 2000) - 1000
  for (const g of gaps) s.fill(0, Math.round((g - 0.15) * SAMPLE_RATE), Math.round((g + 0.15) * SAMPLE_RATE))
  return s
}

describe('splitRanges', () => {
  it('keeps short clips whole', () => {
    expect(splitRanges(clip(12))).toEqual([[0, 12 * SAMPLE_RATE]])
  })

  it('cuts in the silent gap and covers every sample once', () => {
    const s = clip(20, [9.5])
    const r = splitRanges(s)
    expect(r).toHaveLength(2)
    expect(Math.abs(r[0][1] / SAMPLE_RATE - 9.5)).toBeLessThan(0.15)
    expect(r[0][0]).toBe(0)
    expect(r[1][0]).toBe(r[0][1])
    expect(r[1][1]).toBe(s.length)
  })

  it('splits long audio until every piece fits', () => {
    const r = splitRanges(clip(60))
    for (const [a, b] of r) expect(b - a).toBeLessThanOrEqual(MAX_PIECE_S * SAMPLE_RATE)
    expect(r[0][0]).toBe(0)
    expect(r[r.length - 1][1]).toBe(60 * SAMPLE_RATE)
    for (let i = 1; i < r.length; i++) expect(r[i][0]).toBe(r[i - 1][1])
  })
})
