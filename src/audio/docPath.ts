/**
 * Audio paths are stored relative to the app's documents directory. iOS moves the app's data
 * container (a new UUID in the absolute path) when the app is reinstalled or updated, so an
 * absolute file:// URI saved in SQLite stops pointing at the file.
 */

/** Stored form of a file URI: relative to `docUri` when inside it, otherwise unchanged. */
export function toStored(docUri: string, uri: string): string {
  return uri.startsWith(docUri) ? uri.slice(docUri.length) : uri
}

/**
 * Current URI for a stored path. Relative paths resolve against `docUri`. Absolute iOS URIs
 * saved by older builds are re-rooted at the current documents directory.
 */
export function resolveStored(docUri: string, stored: string): string {
  const base = docUri.endsWith('/') ? docUri : `${docUri}/`
  if (!/^(file:|\/|[a-z-]+:\/\/)/.test(stored)) return base + stored
  const legacy = stored.match(/^file:\/\/.*?\/Documents\/(.+)$/)
  return legacy && base.endsWith('/Documents/') ? base + legacy[1] : stored
}
