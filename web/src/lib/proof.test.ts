import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectImageType, isProofId, readProof, saveProof } from './proof';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const WEBP = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const HTML = new TextEncoder().encode('<html><script>alert(1)</script></html>');

describe('detectImageType', () => {
  test('recognises PNG, JPEG and WebP by their first bytes', () => {
    expect(detectImageType(PNG)).toBe('png');
    expect(detectImageType(JPEG)).toBe('jpg');
    expect(detectImageType(WEBP)).toBe('webp');
  });

  test('rejects anything else, whatever its file name says', () => {
    expect(detectImageType(HTML)).toBeNull();
    expect(detectImageType(new Uint8Array(0))).toBeNull();
  });
});

describe('isProofId', () => {
  test('accepts only ids that saveProof creates', () => {
    expect(isProofId('0f8fad5b-d9cb-469f-a165-70867728950e.jpg')).toBe(true);
    expect(isProofId('../../etc/passwd')).toBe(false);
    expect(isProofId('0f8fad5b-d9cb-469f-a165-70867728950e.svg')).toBe(false);
  });
});

describe('saveProof / readProof', () => {
  let dir: string;
  beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-proof-')); });
  afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });

  test('stores a valid image and reads it back with its type', () => {
    const saved = saveProof(JPEG, dir);
    expect('id' in saved && isProofId(saved.id)).toBe(true);
    const back = readProof((saved as { id: string }).id, dir);
    expect(back?.contentType).toBe('image/jpeg');
    expect(back && Buffer.from(back.bytes).equals(Buffer.from(JPEG))).toBe(true);
  });

  test('refuses non-images and oversized files', () => {
    expect(saveProof(HTML, dir)).toEqual({ error: expect.stringContaining('PNG, JPEG or WebP') });
    const big = new Uint8Array(4 * 1024 * 1024);
    big.set(PNG);
    expect(saveProof(big, dir)).toEqual({ error: expect.stringContaining('too large') });
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  test('readProof returns null for unknown or unsafe ids', () => {
    expect(readProof('../secret.jpg', dir)).toBeNull();
    expect(readProof('0f8fad5b-d9cb-469f-a165-70867728950e.jpg', dir)).toBeNull();
  });
});
