export interface SupportedImageFile {
  buffer: Buffer;
  size: number;
  mimetype: string;
}

export const isSupportedPdf = (
  candidate: unknown,
): candidate is { buffer: Buffer; size: number; mimetype: string } => {
  if (typeof candidate !== 'object' || candidate === null) {
    return false;
  }

  const value = candidate as Record<string, unknown>;
  const buffer = value.buffer;
  const size = value.size;
  const mimetype = value.mimetype;

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return false;
  }

  if (
    typeof size !== 'number' ||
    !Number.isFinite(size) ||
    size !== buffer.length ||
    size > 10 * 1024 * 1024
  ) {
    return false;
  }

  if (
    typeof mimetype !== 'string' ||
    mimetype.toLowerCase() !== 'application/pdf'
  ) {
    return false;
  }

  const header = buffer.subarray(0, 8).toString('ascii');
  return /^%PDF-(?:1\.[0-7]|2\.0)$/.test(header);
};

export const isSupportedImage = (file: unknown): file is SupportedImageFile => {
  if (typeof file !== 'object' || file === null) {
    return false;
  }

  const candidate = file as Record<string, unknown>;
  const buffer = candidate.buffer;
  const size = candidate.size;
  const mimetype = candidate.mimetype;

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return false;
  }

  if (typeof size !== 'number' || size > 10 * 1024 * 1024) {
    return false;
  }

  if (typeof mimetype !== 'string') {
    return false;
  }

  const mimeType = mimetype.toLowerCase();

  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;

  const isJpeg =
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isGif =
    buffer.length >= 6 &&
    (buffer.toString('ascii', 0, 6) === 'GIF87a' ||
      buffer.toString('ascii', 0, 6) === 'GIF89a');

  const isWebp =
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';

  const isBmp = buffer.length >= 2 && buffer[0] === 0x42 && buffer[1] === 0x4d;

  const isTiff =
    buffer.length >= 4 &&
    ((buffer[0] === 0x49 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x2a &&
      buffer[3] === 0x00) ||
      (buffer[0] === 0x4d &&
        buffer[1] === 0x4d &&
        buffer[2] === 0x00 &&
        buffer[3] === 0x2a));

  if (mimeType === 'image/png') return isPng;
  if (mimeType === 'image/jpeg') return isJpeg;
  if (mimeType === 'image/gif') return isGif;
  if (mimeType === 'image/webp') return isWebp;
  if (mimeType === 'image/bmp') return isBmp;
  if (mimeType === 'image/tiff') return isTiff;

  return false;
};
