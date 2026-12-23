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

export function renderQrSvg(target: string, style: QrStyle, size: number): string {
  const qr = QRCode.create(target, { errorCorrectionLevel: 'M' });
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

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}">${parts.join('')}</svg>`;
}

export async function renderQrPng(
  target: string,
  style: QrStyle,
  size: number,
): Promise<Buffer> {
  const svg = renderQrSvg(target, style, size);
  return sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
}
