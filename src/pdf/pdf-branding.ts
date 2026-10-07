import { BadRequestException } from '@nestjs/common';
import type { PdfBrandingDto } from './export-estimate-pdf.dto';

export type PdfBranding = {
  companyName?: string;
  logo?: Buffer;
};

const MAX_LOGO_BYTES = 256 * 1024;
const MAX_LOGO_DIMENSION = 2_048;
const MAX_LOGO_PIXELS = 4_000_000;

export function parsePdfBranding(input?: PdfBrandingDto): PdfBranding {
  const companyName = input?.companyName?.normalize('NFC').replace(/\s+/g, ' ').trim();
  const logo = input?.logoDataUrl ? decodeLogo(input.logoDataUrl) : undefined;
  return {
    ...(companyName ? { companyName } : {}),
    ...(logo ? { logo } : {}),
  };
}

function decodeLogo(dataUrl: string): Buffer {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw invalidLogo();

  const mime = match[1];
  const encoded = match[2];
  const logo = Buffer.from(encoded, 'base64');
  if (
    logo.length === 0
    || logo.length > MAX_LOGO_BYTES
    || logo.toString('base64').replace(/=+$/, '') !== encoded.replace(/=+$/, '')
  ) throw invalidLogo();

  const dimensions = mime === 'png' ? readPngDimensions(logo) : readJpegDimensions(logo);
  if (
    !dimensions
    || dimensions.width < 1
    || dimensions.height < 1
    || dimensions.width > MAX_LOGO_DIMENSION
    || dimensions.height > MAX_LOGO_DIMENSION
    || dimensions.width * dimensions.height > MAX_LOGO_PIXELS
  ) throw invalidLogo();

  return logo;
}

function readPngDimensions(value: Buffer): { width: number; height: number } | null {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (value.length < 24 || !value.subarray(0, 8).equals(signature) || value.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: value.readUInt32BE(16), height: value.readUInt32BE(20) };
}

function readJpegDimensions(value: Buffer): { width: number; height: number } | null {
  if (value.length < 4 || value[0] !== 0xff || value[1] !== 0xd8) return null;
  const startOfFrame = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 4 <= value.length) {
    if (value[offset] !== 0xff) { offset += 1; continue; }
    while (offset < value.length && value[offset] === 0xff) offset += 1;
    const marker = value[offset];
    offset += 1;
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd9)) continue;
    if (offset + 2 > value.length) return null;
    const length = value.readUInt16BE(offset);
    if (length < 2 || offset + length > value.length) return null;
    if (startOfFrame.has(marker) && length >= 7) {
      return { height: value.readUInt16BE(offset + 3), width: value.readUInt16BE(offset + 5) };
    }
    offset += length;
  }
  return null;
}

function invalidLogo(): BadRequestException {
  return new BadRequestException('Logo must be a valid PNG or JPEG up to 256 KB and 2048 x 2048 px');
}
