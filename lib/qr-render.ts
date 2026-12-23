import QRCode from 'qrcode';
import sharp from 'sharp';

import type { QrStyle } from './qr-style-shared';

function isFinder(row: number, col: number, size: number): boolean {
  return (
    (row < 7 && col < 7) ||
    (row < 7 && col >= size - 7) ||
    (row >= size - 7 && col < 7)
  );
}

function drawCittoLogo(x: number, y: number, box: number): string {
  return [
    `<rect x="${x}" y="${y}" width="${box}" height="${box}" rx="${box * 0.22}" fill="#800507"/>`,
    `<g transform="translate(${x} ${y}) scale(${box / 100}) translate(2 2) scale(4)" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">`,
    '<path d="M7.6 6.2v7a2.9 2.9 0 0 0 2.9 2.9h5.9"/>',
    '<path d="m13.9 13.5 2.6 2.6-2.6 2.6"/>',
    '</g>',
  ].join('');
}

function buildSvg(target: string, style: QrStyle, size: number, embedRaster: boolean): string {
  // Higher error correction keeps the code scannable when a logo covers the center.
  const qr = QRCode.create(target, { errorCorrectionLevel: style.logo ? 'H' : 'M' });
  const count = qr.modules.size;
  const data = qr.modules.data;
  const margin = style.margin;
  const total = count + margin * 2;
  const { dark, light, shape } = style;
  const parts: string[] = [`<rect width="${total}" height="${total}" fill="${light}"/>`];

  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!data[row * count + col] || isFinder(row, col, count)) continue;
      const x = col + margin;
      const y = row + margin;
      if (shape === 'dots') {
        parts.push(`<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.44" fill="${dark}"/>`);
      } else if (shape === 'rounded') {
        parts.push(
          `<rect x="${x + 0.06}" y="${y + 0.06}" width="0.88" height="0.88" rx="0.24" fill="${dark}"/>`,
        );
      } else {
        parts.push(`<rect x="${x}" y="${y}" width="1" height="1" fill="${dark}"/>`);
      }
    }
  }

  const drawEye = (row: number, col: number) => {
    const x = col + margin;
    const y = row + margin;
    const outerRadius = shape === 'dots' ? 2.2 : shape === 'rounded' ? 1.3 : 0;
    const innerRadius = shape === 'dots' ? 1.3 : shape === 'rounded' ? 0.65 : 0;
    parts.push(
      `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="${outerRadius}" fill="none" stroke="${dark}" stroke-width="1"/>`,
    );
    parts.push(
      `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="${innerRadius}" fill="${dark}"/>`,
    );
  };

  drawEye(0, 0);
  drawEye(0, count - 7);
  drawEye(count - 7, 0);

  if (style.logo) {
    const box = total * 0.2;
    const x = (total - box) / 2;
    const y = (total - box) / 2;
    const plate = box * 1.16;
    const plateX = x - (plate - box) / 2;
    const plateY = y - (plate - box) / 2;

    parts.push(
      `<rect x="${plateX}" y="${plateY}" width="${plate}" height="${plate}" rx="${plate * 0.2}" fill="${light}"/>`,
    );

    if (style.logo === 'citto') {
      parts.push(drawCittoLogo(x, y, box));
    } else if (embedRaster) {
      parts.push(
        `<image href="${style.logo}" x="${x}" y="${y}" width="${box}" height="${box}" preserveAspectRatio="xMidYMid meet"/>`,
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}">${parts.join('')}</svg>`;
}

export function renderQrSvg(target: string, style: QrStyle, size: number): string {
  return buildSvg(target, style, size, true);
}

export async function renderQrPng(
  target: string,
  style: QrStyle,
  size: number,
): Promise<Buffer> {
  const uploadedLogo =
    style.logo && style.logo.startsWith('data:image/') ? style.logo : null;
  const svg = buildSvg(target, style, size, !uploadedLogo);
  const base = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();

  if (uploadedLogo) {
    try {
      const logoPx = Math.max(1, Math.round(size * 0.2));
      const bytes = Buffer.from(uploadedLogo.split(',')[1] ?? '', 'base64');
      const logo = await sharp(bytes)
        .resize(logoPx, logoPx, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .png()
        .toBuffer();
      const offset = Math.round((size - logoPx) / 2);
      return await sharp(base)
        .composite([{ input: logo, left: offset, top: offset }])
        .png()
        .toBuffer();
    } catch {
      // A bad logo must never stop the QR code itself from rendering.
      return base;
    }
  }

  return base;
}
