/**
 * Utility functions for video normalization.
 * Handles Apple QuickTime (.mov / video/quicktime) to MP4 normalization,
 * rewriting ISOBMFF ftyp container brands to mp42 so Chromium, Chrome,
 * Safari, Firefox, iOS, and Android decode seamlessly.
 */

export function normalizeVideoBuffer(
  buffer: Buffer,
  originalMime: string
): { buffer: Buffer; mimeType: string } {
  let finalBuffer = buffer;
  let finalMime = originalMime || 'video/mp4';

  if (
    finalMime.includes('quicktime') ||
    finalMime.includes('mov') ||
    (finalBuffer.length >= 20 && finalBuffer.subarray(4, 8).toString('ascii') === 'ftyp')
  ) {
    if (finalBuffer.subarray(8, 12).toString('ascii') === 'qt  ') {
      const patched = Buffer.from(finalBuffer);
      patched.write('mp42', 8, 4, 'ascii');
      if (patched.subarray(16, 20).toString('ascii') === 'qt  ') {
        patched.write('mp42', 16, 4, 'ascii');
      }
      finalBuffer = patched;
    }
    finalMime = 'video/mp4';
  }

  return { buffer: finalBuffer, mimeType: finalMime };
}

export function normalizeVideoUrl(url: string | undefined): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:')) return undefined;

  // Cloudinary: Ensure video is delivered as universal web-compatible MP4 with clean single transformation segment
  // Prevents double-stacking conflicting transformations and ensures .mov/.webm files resolve as .mp4 across iOS & Android
  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/video/upload/')) {
    let clean = trimmed.replace(/\.(mov|qt|webm|m4v|3gp|mkv)(\?.*)?$/i, '.mp4$2');

    // Already has explicit format/codec normalization -> return clean .mp4 URL as-is
    if (/\/video\/upload\/[^/]*(f_mp4|vc_)/.test(clean)) {
      return clean;
    }

    // If URL already starts with a transformation segment like so_0,eo_10/..., merge f_mp4,vc_auto,q_auto into that SAME segment
    const existingTxMatch = clean.match(/\/video\/upload\/([^/]+)\/(v\d+\/.+)$/);
    if (existingTxMatch && !existingTxMatch[1].startsWith('v')) {
      const existingTx = existingTxMatch[1];
      const rest = existingTxMatch[2];
      return clean.replace(`/video/upload/${existingTx}/${rest}`, `/video/upload/${existingTx},f_mp4,vc_auto,q_auto:good/${rest}`);
    }

    return clean.replace('/video/upload/', '/video/upload/f_mp4,vc_auto,q_auto:good/');
  }

  return trimmed;
}
