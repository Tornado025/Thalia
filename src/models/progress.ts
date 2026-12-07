/**
 * Download progress as a plain number in 0..1.
 *
 * On iOS, expo-file-system passes 64-bit values (bytesWritten, totalBytes, file sizes) to JS as
 * BigInt. Mixing BigInt with numbers throws a TypeError ("Cannot convert 100 to BigInt"), which
 * crashed the Models screen as soon as a download started. totalBytes is -1 when the server sends
 * no Content-Length, so fall back to the size in the manifest.
 */
export function downloadFraction(written: number | bigint, total: number | bigint, expected: number): number {
  const t = Number(total) > 0 ? Number(total) : expected
  return t > 0 ? Math.min(1, Math.max(0, Number(written) / t)) : 0
}
