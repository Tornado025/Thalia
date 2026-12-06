import { SAMPLE_RATE } from './wav'

/**
 * Longest piece the decoder sees, in seconds. whisper.cpp decodes at most 220 text tokens per
 * window (n_text_ctx/2 - 4, fixed in the prebuilt library), and Kannada references run up to
 * ~28 tokens/s (99th percentile on the test set), so a 12 s piece can be cut off mid-sentence.
 * 7 s × ~30 tokens/s stays under the cap. (The research decoder allowed 444 tokens and used 12 s.)
 */
export const MAX_PIECE_S = 7

/**
 * Split audio into [start, end) sample ranges of at most `maxSamples`, each cut at the quietest
 * 200 ms in the middle 40% of the span, recursively. Port of run_whisper.py `split_audio`.
 */
export function splitRanges(
  samples: Int16Array,
  maxSamples = MAX_PIECE_S * SAMPLE_RATE,
  start = 0,
  end = samples.length,
): [number, number][] {
  const len = end - start
  if (maxSamples <= 0 || len <= maxSamples) return [[start, end]]
  const hop = Math.round(0.02 * SAMPLE_RATE)
  const win = Math.round(0.2 * SAMPLE_RATE)
  const lo = start + Math.floor(0.3 * len)
  const hi = start + Math.floor(0.7 * len) - win
  let best = lo
  let bestEnergy = Infinity
  for (let s = lo; s < hi; s += hop) {
    let e = 0
    for (let i = s; i < s + win; i++) e += samples[i] * samples[i]
    if (e < bestEnergy) {
      bestEnergy = e
      best = s
    }
  }
  const cut = best + Math.floor(win / 2)
  return [...splitRanges(samples, maxSamples, start, cut), ...splitRanges(samples, maxSamples, cut, end)]
}
