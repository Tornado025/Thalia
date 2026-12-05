import { benchmarksCsv, realTimeFactor, type BenchmarkRow } from '../src/bench/csv'
import { charErrorRate, termRecall, wordDiff } from '../src/bench/diff'

// Pilot sentence (ARCHITECTURE §6): corrected text vs raw model output.
const REF = 'ಇಲ್ಲಿ drain bolt ತೆಗೆದು ಬರಲಿಲ್ಲ coolant. ಇದು coolant ಎಳ್ಕೊಳೋಕೆ air out ಆಗ್ಬೇಕು.'
const RAW = 'ಇಲ್ಲಿ dry bolt ತೆಗೆದು ಬರಲಿಲ್ಲ coolant. ಇದು coolant ಎಳ್ಕೊಳೋಕೆ layer out ಆಗ್ಬೇಕು.'

describe('wordDiff', () => {
  it('marks only the misheard words', () => {
    const d = wordDiff(REF, RAW)
    expect(d.tokens.filter((t) => !t.ok).map((t) => t.text)).toEqual(['dry', 'layer'])
    expect(d.errors).toBe(2)
    expect(d.refWords).toBe(12)
    expect(d.wer).toBeCloseTo(2 / 12)
  })

  it('ignores punctuation and Latin case', () => {
    const d = wordDiff('Drain bolt, coolant.', 'drain bolt coolant')
    expect(d.errors).toBe(0)
    expect(d.tokens.every((t) => t.ok)).toBe(true)
  })

  it('counts insertions and deletions', () => {
    expect(wordDiff('a b c', 'a x b c').errors).toBe(1)
    expect(wordDiff('a x b c', 'a b c').errors).toBe(1)
    expect(wordDiff('a x b c', 'a b c').tokens.every((t) => t.ok)).toBe(true)
  })

  it('treats a script change as an error (mixed-script convention)', () => {
    expect(wordDiff('bikeಗೆ', 'ಬೈಕ್ಗೆ').errors).toBe(1)
  })

  it('handles empty input', () => {
    expect(wordDiff('', '')).toEqual({ tokens: [], errors: 0, refWords: 0, wer: 0 })
    expect(wordDiff('', 'hello').wer).toBe(1)
    expect(wordDiff('a b', '').wer).toBe(1)
  })
})

describe('benchmarks CSV', () => {
  const row: BenchmarkRow = {
    id: '1', createdAt: Date.UTC(2026, 11, 4, 10), device: 'Xiaomi 23122PCD1I', modelId: 'small', clip: 'mx90',
    audioMs: 20000, loadMs: 812, transcribeMs: 30000, rtf: 1.5, text: 'coolant, "drain bolt"\nತೆಗೆದು',
  }

  it('computes RTF', () => {
    expect(realTimeFactor(30000, 20000)).toBe(1.5)
    expect(realTimeFactor(100, 0)).toBe(0)
  })

  it('writes a header and quotes fields that need it', () => {
    const csv = benchmarksCsv([row])
    expect(csv.startsWith('﻿created_at,device,model_id,clip,audio_ms,load_ms,transcribe_ms,rtf,text\r\n')).toBe(true)
    expect(csv).toContain('2026-12-04T10:00:00.000Z,Xiaomi 23122PCD1I,small,mx90,20000,812,30000,1.500,"coolant, ""drain bolt""\nತೆಗೆದು"\r\n')
  })

  it('writes just the header when empty', () => {
    expect(benchmarksCsv([]).split('\r\n')).toHaveLength(2)
  })
})

describe('charErrorRate', () => {
  it('is 0 for identical text, ignoring punctuation and case', () => {
    expect(charErrorRate('Drain bolt, coolant.', 'drain bolt coolant')).toBe(0)
  })
  it('counts code-point edits over the reference length', () => {
    expect(charErrorRate('abcd', 'abxd')).toBe(0.25)
    expect(charErrorRate('ಕನ್ನಡ', 'ಕನಡ')).toBeCloseTo(2 / 5)
    expect(charErrorRate('', '')).toBe(0)
    expect(charErrorRate('', 'x')).toBe(1)
  })
})

describe('termRecall', () => {
  it('counts repeats and never over-credits', () => {
    expect(termRecall(['coolant', 'coolant', 'drain bolt'], ['coolant', 'drain bolt', 'drain bolt'])).toEqual({ found: 2, total: 3 })
    expect(termRecall([], ['coolant'])).toEqual({ found: 0, total: 0 })
  })
})
