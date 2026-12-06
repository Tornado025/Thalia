// The package's exports map has no root entry, so import its index explicitly.
import { initWhisper, type WhisperContext } from 'whisper.rn/index'

import { File, Paths } from 'expo-file-system'

import { splitRanges } from '../audio/chunk'
import { encodeWav, HEADER_BYTES, parseWavHeader, pcm16FromBytes, SAMPLE_RATE } from '../audio/wav'
import { segmentsToWords } from './segments'
import type { ASREngine, ASRResult, TranscribeOptions, Word } from './types'

const MAX_THREADS = 4
/** Every score in models.json is the beam-5 run (thalia-*-beam5 in results/summary_test.md). */
const BEAM_SIZE = 5

const round = (x: number) => Math.round(x * 100) / 100

/** whisper.rn expects plain filesystem paths. */
const toPath = (uri: string) => decodeURI(uri.replace(/^file:\/\//, ''))

/**
 * whisper.cpp via whisper.rn. Keeps one context; loading a different model
 * releases the current one first (only one model in memory at a time).
 */
export function createWhisperEngine(): ASREngine {
  let ctx: WhisperContext | null = null
  let loadedPath: string | null = null

  return {
    async load(modelPath: string) {
      if (ctx && loadedPath === modelPath) return
      if (ctx) {
        await ctx.release()
        ctx = null
        loadedPath = null
      }
      ctx = await initWhisper({ filePath: toPath(modelPath) })
      loadedPath = modelPath
    },
    async transcribe(wavPath: string, opts: TranscribeOptions): Promise<ASRResult> {
      if (!ctx) throw new Error('No model loaded')
      const t0 = Date.now()
      const bytes = await new File(wavPath).bytes()
      const info = parseWavHeader(bytes)
      if (info.sampleRate !== SAMPLE_RATE || info.channels !== 1 || info.bitsPerSample !== 16) {
        throw new Error('Audio must be 16 kHz mono 16-bit WAV')
      }
      const samples = pcm16FromBytes(bytes.subarray(HEADER_BYTES))
      const ranges = splitRanges(samples)

      const texts: string[] = []
      const words: Word[] = []
      for (const [i, [a, b]] of ranges.entries()) {
        // A single piece is the file itself; longer audio is cut into short temp WAVs.
        const piece = ranges.length === 1 ? null : new File(Paths.cache, `piece-${Date.now()}-${i}.wav`)
        if (piece) {
          piece.create({ overwrite: true })
          await piece.write(encodeWav(samples.subarray(a, b)))
        }
        try {
          const options = {
            language: opts.language,
            prompt: opts.prompt,
            maxThreads: MAX_THREADS,
            // The report's decoding (run_whisper.py --decoding beam5 --chunk 12): beam 5, no
            // temperature fallback, no timestamp tokens, up to 444 new tokens per piece. noTimestamps
            // and the 444 cap come from patches/whisper.rn+0.7.4.patch (iOS builds whisper.cpp from
            // source for it: plugins/withWhisperFromSource.js).
            beamSize: BEAM_SIZE,
            temperature: 0,
            temperatureInc: 0,
            noTimestamps: true,
            onProgress: opts.onProgress
              ? (p: number) => opts.onProgress!(Math.round(((a + ((b - a) * p) / 100) / samples.length) * 100))
              : undefined,
          }
          const { promise } = ctx.transcribe(toPath(piece ? piece.uri : wavPath), options)
          const r = await promise
          const text = r.result.trim()
          if (text) texts.push(text)
          const offset = a / SAMPLE_RATE
          for (const w of segmentsToWords(r.segments)) {
            words.push({ ...w, start: round((w.start ?? 0) + offset), end: round(Math.min((w.end ?? 0) + offset, b / SAMPLE_RATE)) })
          }
        } finally {
          if (piece?.exists) piece.delete()
        }
      }
      return { text: texts.join(' '), words, elapsedMs: Date.now() - t0 }
    },
    async release() {
      await ctx?.release()
      ctx = null
      loadedPath = null
    },
    isLoaded: () => ctx !== null,
  }
}
