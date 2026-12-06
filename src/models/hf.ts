/** Read-only token for the private Hugging Face repo that holds the models and demo clips
 * (EXPO_PUBLIC_HF_TOKEN in .env.local). It ships inside the app, so it must be a fine-grained
 * token with read access to that one repo only. */
const HF_TOKEN = process.env.EXPO_PUBLIC_HF_TOKEN

/** Headers for a download: the token, only for huggingface.co URLs. */
export const authHeaders = (url: string): Record<string, string> =>
  HF_TOKEN && url.startsWith('https://huggingface.co/') ? { Authorization: `Bearer ${HF_TOKEN}` } : {}
