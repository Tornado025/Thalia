import { execFileSync } from 'child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

import type { Recording } from '../src/db/recordings'
import { manifestLines, toJsonl } from '../src/export/trainingManifest'
import { crc32, zip } from '../src/export/zip'

const enc = new TextEncoder()

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(enc.encode('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
  })

  it('writes an archive that unzip accepts, with UTF-8 names', () => {
    const wav = new Uint8Array(5000).map((_, i) => i % 251)
    const files = [
      { name: 'manifest.jsonl', data: enc.encode('{"text":"bikeಗೆ engine oil"}\n') },
      { name: 'wavs/ಕ-clip.wav', data: wav },
    ]
    const dir = mkdtempSync(join(tmpdir(), 'thalia-zip-'))
    const path = join(dir, 'out.zip')
    writeFileSync(path, zip(files))
    execFileSync('unzip', ['-tq', path]) // throws if any CRC/header is wrong
    // macOS's bundled unzip mangles UTF-8 names on extract; Python's zipfile honours the UTF-8 flag.
    execFileSync('python3', ['-I', '-c', 'import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', path, join(dir, 'x')])
    expect(readFileSync(join(dir, 'x', 'manifest.jsonl'), 'utf8')).toBe('{"text":"bikeಗೆ engine oil"}\n')
    expect(new Uint8Array(readFileSync(join(dir, 'x', 'wavs', 'ಕ-clip.wav')))).toEqual(wav)
  })

  it('writes a valid empty archive', () => {
    expect(zip([]).length).toBe(22)
  })
})

const rec = (over: Partial<Recording>): Recording => ({
  id: 'a1', createdAt: 0, title: null, wavPath: 'file:///x/a1.wav',
  durationMs: 4321, noiseLevel: 'moderate', waveform: [], modelId: 'small', rawText: null,
  text: 'ಇವಾಗ drain bolt ತೆಗೆದು', words: [], terms: [], status: 'draft', transcribeMs: null, loadMs: null,
  userCorrected: true, reference: null, demoId: null, ...over,
})

describe('training manifest', () => {
  it('maps corrected clips to the research schema', () => {
    expect(manifestLines([rec({})])).toEqual([
      { clip_id: 'a1', path: 'wavs/a1.wav', duration: 4.321, channel: 'thalia-app', noise_level: 'moderate', text: 'ಇವಾಗ drain bolt ತೆಗೆದು' },
    ])
  })

  it('skips uncorrected clips and clips without text', () => {
    expect(manifestLines([rec({ userCorrected: false }), rec({ id: 'b', text: '  ' }), rec({ id: 'c', text: null })])).toEqual([])
  })

  it('writes one JSON object per line, Kannada kept as-is', () => {
    const out = toJsonl(manifestLines([rec({}), rec({ id: 'b2' })]))
    const lines = out.trimEnd().split('\n')
    expect(lines).toHaveLength(2)
    expect(JSON.parse(lines[1]).clip_id).toBe('b2')
    expect(out).toContain('ತೆಗೆದು')
    expect(toJsonl([])).toBe('')
  })
})
