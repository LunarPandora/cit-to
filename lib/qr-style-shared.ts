export type QrShape = 'square' | 'rounded' | 'dots';

export type QrStyle = {
  dark: string;
  light: string;
  shape: QrShape;
  margin: number;
  /** null = no logo, 'citto' = built-in mark, or a data:image/... URL. */
  logo: string | null;
};

export const DEFAULT_QR_STYLE: QrStyle = {
  dark: '#800507',
  light: '#ffffff',
  shape: 'square',
  margin: 1,
  logo: null,
};

export const QR_SHAPES: { value: QrShape; label: string }[] = [
  { value: 'square', label: 'Square' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'dots', label: 'Dots' },
];

export const QR_LOGO_MAX_CHARS = 420_000;

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const LOGO_DATA_URL = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i;

function hex(value: unknown, fallback: string): string {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return HEX_COLOR.test(text) ? text : fallback;
}

function logo(value: unknown): string | null {
  if (value === 'citto') return 'citto';
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > QR_LOGO_MAX_CHARS) return null;
  return LOGO_DATA_URL.test(text) ? text : null;
}

export function sanitizeQrStyle(input: unknown): QrStyle {
  const source =
    input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const shape =
    source.shape === 'rounded' || source.shape === 'dots' || source.shape === 'square'
      ? source.shape
      : DEFAULT_QR_STYLE.shape;
  const rawMargin = Number(source.margin);
  const margin = Number.isFinite(rawMargin)
    ? Math.min(4, Math.max(0, Math.round(rawMargin)))
    : DEFAULT_QR_STYLE.margin;

  return {
    dark: hex(source.dark, DEFAULT_QR_STYLE.dark),
    light: hex(source.light, DEFAULT_QR_STYLE.light),
    shape,
    margin,
    logo: logo(source.logo),
  };
}
