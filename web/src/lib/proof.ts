// Screenshot proof for price reports. Files are checked by their bytes (not name or MIME type),
// stored under random ids, and only ever served back as the image type they really are.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ImageExt = 'png' | 'jpg' | 'webp';

export const MAX_PROOF_BYTES = 3 * 1024 * 1024;

const CONTENT_TYPE: Record<ImageExt, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export function defaultProofDir(): string {
  return process.env.PROOF_DIR || path.join(process.cwd(), 'data', 'proofs');
}

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);

export function detectImageType(b: Uint8Array): ImageExt | null {
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'jpg';
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return 'webp';
  return null;
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/;

export function isProofId(id: string): boolean {
  return ID.test(id);
}

export function saveProof(bytes: Uint8Array, dir = defaultProofDir()): { id: string } | { error: string } {
  if (bytes.byteLength > MAX_PROOF_BYTES) return { error: 'The screenshot is too large (max 3 MB).' };
  const ext = detectImageType(bytes);
  if (!ext) return { error: 'The screenshot must be a PNG, JPEG or WebP image.' };
  fs.mkdirSync(dir, { recursive: true });
  const id = `${randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(dir, id), bytes);
  return { id };
}

export function readProof(id: string, dir = defaultProofDir()): { bytes: Uint8Array; contentType: string } | null {
  if (!isProofId(id)) return null;
  try {
    const bytes = fs.readFileSync(path.join(dir, id));
    const ext = detectImageType(bytes);
    return ext ? { bytes, contentType: CONTENT_TYPE[ext] } : null;
  } catch {
    return null;
  }
}
