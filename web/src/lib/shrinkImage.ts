'use client';

/**
 * Re-draws a screenshot at most `max` px on its long side as JPEG. Keeps uploads small and drops
 * hidden photo metadata (location, device). Falls back to the original file if the browser
 * can't decode it (the server still checks the type).
 */
export async function shrinkImage(file: File, max = 1600, quality = 0.85): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    return blob ? new File([blob], 'proof.jpg', { type: 'image/jpeg' }) : file;
  } catch {
    return file;
  }
}
