import { File, Paths } from 'expo-file-system'
import * as Print from 'expo-print'
import * as Sharing from 'expo-sharing'

import type { JobCard } from '../nlp'
import { jobCardHtml } from './jobcardHtml'

const A4 = { width: 595, height: 842 }

/** Render the job card to a PDF and open the share sheet (WhatsApp etc.). */
export async function shareJobCardPdf(c: JobCard, createdAt: Date, name: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html: jobCardHtml(c, createdAt), ...A4 })
  // Give the file a readable name so WhatsApp shows "Job card – …" instead of a random id.
  const safe = name.replace(/[^\p{L}\p{M}\p{N} _-]+/gu, '').trim().slice(0, 40) || 'job'
  const named = new File(Paths.cache, `Job card - ${safe}.pdf`)
  if (named.exists) named.delete()
  await new File(uri).move(named)
  await Sharing.shareAsync(named.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share job card' })
}
