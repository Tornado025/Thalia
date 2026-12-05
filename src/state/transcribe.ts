import { engineKind, getEngine } from '../asr'
import { getRecording, updateRecording } from '../db/recordings'
import { modelById } from '../models/manifest'
import { isInstalled, modelFile } from '../models/store'
import { buildPrompt, findTerms, lexicon, normalizeWords } from '../nlp'
import { useSettings } from './useSettings'

const titleFor = (terms: { term: string; category: string }[]) => {
  const t = terms.find((x) => x.category === 'part') ?? terms[0]
  return t ? t.term.charAt(0).toUpperCase() + t.term.slice(1) : null
}

/**
 * Transcribe a loose clip (e.g. voice search in History) with the active model and return the
 * normalized text. Nothing is saved to History.
 */
export async function transcribeClip(wavPath: string, onProgress?: (pct: number) => void): Promise<string> {
  const { activeModelId, boostWorkshopWords } = useSettings.getState()
  const model = modelById(activeModelId)
  if (!model) throw new Error('No model selected — pick one on the Models tab')
  if (engineKind === 'whisper' && !isInstalled(model)) {
    throw new Error(`${model.name} is not on this phone yet — download it on the Models tab`)
  }
  const engine = getEngine()
  await engine.load(engineKind === 'whisper' ? modelFile(model).uri : model.id)
  const result = await engine.transcribe(wavPath, {
    language: 'kn',
    prompt: boostWorkshopWords ? buildPrompt(lexicon) : undefined,
    onProgress,
  })
  return normalizeWords(result.words.length ? result.words : [{ text: result.text }], lexicon).text
}

/**
 * Transcribe a stored recording with the active model (or modelId), normalize with the lexicon
 * and save the text plus inference stats (model, load and transcribe time) on the row.
 */
export async function transcribeRecording(id: string, onProgress?: (pct: number) => void, modelId?: string): Promise<void> {
  const rec = await getRecording(id)
  if (!rec) throw new Error('Recording not found')
  const { activeModelId, boostWorkshopWords } = useSettings.getState()

  const model = modelById(modelId ?? activeModelId)
  if (!model) throw new Error('No model selected — pick one on the Models tab')
  if (engineKind === 'whisper' && !isInstalled(model)) {
    throw new Error(`${model.name} is not on this phone yet — download it on the Models tab`)
  }

  const engine = getEngine()
  // Loads lazily and keeps it loaded; switching models releases the old one first.
  const t0 = Date.now()
  await engine.load(engineKind === 'whisper' ? modelFile(model).uri : model.id)
  const loadMs = Date.now() - t0
  const result = await engine.transcribe(rec.wavPath, {
    language: 'kn',
    prompt: boostWorkshopWords ? buildPrompt(lexicon) : undefined,
    onProgress,
  })

  const norm = normalizeWords(result.words.length ? result.words : [{ text: result.text }], lexicon)
  const terms = findTerms(norm.words, lexicon)
  await updateRecording(id, {
    modelId: engineKind === 'mock' ? `mock:${model.id}` : model.id,
    rawText: result.text,
    text: norm.text,
    words: norm.words,
    terms,
    title: rec.title ?? titleFor(terms),
    transcribeMs: result.elapsedMs,
    loadMs,
    // The text is raw model output again, so it must not go to the training export as a correction.
    userCorrected: false,
  })
}
