import * as Device from 'expo-device'

import { engineKind, getEngine } from '../asr'
import type { ModelInfo } from '../models/manifest'
import { modelFile } from '../models/store'
import { findTerms, lexicon, normalizeWords, type NWord, type TermSpan } from '../nlp'

export type ModelRun = {
  modelId: string
  loadMs: number
  transcribeMs: number
  rawText: string
  text: string
  words: NWord[]
  terms: TermSpan[]
}

export const deviceName = () => [Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'unknown'

/**
 * Cold-run one model on one clip: release whatever is loaded, then time load and transcribe
 * separately. Only one whisper context is ever in memory (CLAUDE.md rule 3).
 */
export async function runModel(m: ModelInfo, wavPath: string, onProgress?: (pct: number) => void): Promise<ModelRun> {
  const engine = getEngine()
  await engine.release()

  const t0 = Date.now()
  await engine.load(engineKind === 'whisper' ? modelFile(m).uri : m.id)
  const loadMs = Date.now() - t0

  const t1 = Date.now()
  const r = await engine.transcribe(wavPath, {
    // No glossary prompt: the fine-tuned models were trained and scored without one, and a
    // prompted model tends to recite the prompt into the transcript.
    language: 'kn',
    onProgress,
  })
  const transcribeMs = Date.now() - t1

  const norm = normalizeWords(r.words.length ? r.words : [{ text: r.text }], lexicon)
  return {
    modelId: m.id, loadMs, transcribeMs, rawText: r.text, text: norm.text, words: norm.words,
    terms: findTerms(norm.words, lexicon),
  }
}
