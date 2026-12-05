import { downloadFraction } from '../src/models/progress'

describe('downloadFraction', () => {
  it('handles BigInt progress from iOS without throwing', () => {
    const p = downloadFraction(BigInt(132232312), BigInt(264464624), 264464624)
    expect(typeof p).toBe('number')
    expect(p).toBeCloseTo(0.5)
    expect(Math.round(p * 100)).toBe(50) // what the Models screen renders
  })

  it('handles plain numbers (Android)', () => {
    expect(downloadFraction(25, 100, 100)).toBe(0.25)
  })

  it('falls back to the manifest size when the server sends no Content-Length', () => {
    expect(downloadFraction(BigInt(50), BigInt(-1), 200)).toBe(0.25)
    expect(downloadFraction(50, 0, 200)).toBe(0.25)
  })

  it('stays within 0..1', () => {
    expect(downloadFraction(300, 200, 200)).toBe(1)
    expect(downloadFraction(-5, 200, 200)).toBe(0)
    expect(downloadFraction(10, -1, 0)).toBe(0)
  })
})
