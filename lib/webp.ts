export interface WebpInfo {
  width: number;
  height: number;
  /** Names of metadata chunks that must be stripped before publishing. */
  metadata: string[];
}

/**
 * Read a WebP file's container without decoding it.
 * Throws an Error with a readable message when the file is not a well-formed WebP.
 */
export function readWebp(data: Buffer): WebpInfo {
  if (data.length < 20 || data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 12) !== 'WEBP') {
    throw new Error('not a WebP image; renaming a PNG or JPEG is not enough, it has to be converted');
  }
  if (data.readUInt32LE(4) + 8 !== data.length) {
    throw new Error('damaged WebP: the file is cut off or has extra data after the image');
  }

  let canvas: { width: number; height: number } | undefined;
  let frame: { width: number; height: number } | undefined;
  const metadata: string[] = [];

  for (let at = 12; at < data.length; ) {
    if (at + 8 > data.length) throw new Error('damaged WebP: incomplete chunk');
    const name = data.toString('latin1', at, at + 4);
    const size = data.readUInt32LE(at + 4);
    const body = data.subarray(at + 8, at + 8 + size);
    if (body.length !== size) throw new Error('damaged WebP: incomplete chunk');

    if (name === 'EXIF') metadata.push('EXIF');
    if (name === 'XMP ') metadata.push('XMP');
    if (name === 'VP8X' && size >= 10) {
      canvas = { width: body.readUIntLE(4, 3) + 1, height: body.readUIntLE(7, 3) + 1 };
    }
    if (name === 'VP8 ' && size >= 10) {
      frame = { width: body.readUInt16LE(6) & 0x3fff, height: body.readUInt16LE(8) & 0x3fff };
    }
    if (name === 'VP8L' && size >= 5) {
      const bits = body.readUInt32LE(1);
      frame = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    at += 8 + size + (size % 2);
  }

  if (!frame) throw new Error('damaged or animated WebP: no still image found');
  return { ...(canvas ?? frame), metadata };
}
