import { chmodSync, copyFileSync, mkdirSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_BYTES = 1048576;
const MAX_DIM = 1024;

function readImageDimensions(buf: Buffer): { width: number; height: number } | null {
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf.subarray(12, 16).toString('ascii') === 'IHDR'
  ) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let offset = 2;
    while (offset + 9 <= buf.length && buf[offset] === 0xff) {
      const marker = buf[offset + 1]!;
      if (marker === 0xff) { offset += 1; continue; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) { offset += 2; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: buf.readUInt16BE(offset + 7), height: buf.readUInt16BE(offset + 5) };
      }
      if (marker === 0xd9 || marker === 0xda) return null;
      offset += 2 + buf.readUInt16BE(offset + 2);
    }
  }
  return null;
}

function main(): void {
  const rootDir = fileURLToPath(new URL('.', import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const srcImage = join(rootDir, 'entry.png');
  const dstImage = join(outDir, 'entry.png');

  mkdirSync(outDir, { recursive: true });
  copyFileSync(srcImage, dstImage);
  try { chmodSync(dstImage, 0o644); } catch {}

  const sizeBytes = statSync(srcImage).size;
  const dims = readImageDimensions(readFileSync(srcImage));
  if (!dims) {
    console.error('entry.png is not a recognized PNG or JPEG image');
    process.exitCode = 1;
    return;
  }
  if (sizeBytes > MAX_BYTES || dims.width > MAX_DIM || dims.height > MAX_DIM) {
    console.error(`entry.png exceeds limits: ${sizeBytes} bytes, ${dims.width}x${dims.height}`);
    process.exitCode = 1;
  }
}

main();
