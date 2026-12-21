/**
 * Determines whether a media asset should use `object-contain` with a blurred
 * same-media backdrop on a vertical 9:16 TikTok-style viewport instead of `object-cover`.
 *
 * - True vertical formats (9:16, 9:19.5, 9:20, 2:3, 3:4 → ratio 0.40..0.77): `cover`
 * - Horizontal (16:9, 4:3, 21:9), square (1:1), 4:5, or ultra-tall formats: `contain` + blur fill
 */
export function shouldUseContainFit(width?: number, height?: number): boolean {
  if (!width || !height || width <= 0 || height <= 0) return false;
  const ratio = width / height;
  return ratio >= 0.72 || ratio < 0.4;
}

export function getMediaFitMode(width?: number, height?: number): 'cover' | 'contain' {
  return shouldUseContainFit(width, height) ? 'contain' : 'cover';
}
