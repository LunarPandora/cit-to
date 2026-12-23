import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { isDemoSource } from './env';
import { DEFAULT_QR_STYLE, sanitizeQrStyle, type QrStyle } from './qr-style-shared';

type QrStyleStore = Record<string, QrStyle>;

const globalState = globalThis as unknown as {
  __citQrStyles?: QrStyleStore;
  __citQrStyleChain?: Promise<void>;
};

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function dataFile(): string {
  const dir = (process.env.CIT_DATA_DIR || '').trim() || path.join(process.cwd(), '.data');
  return path.join(dir, 'qr-styles.json');
}

async function persist(store: QrStyleStore): Promise<void> {
  if (isDemoSource) return;
  const file = dataFile();
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(store, null, 2), 'utf8');
  await rename(temp, file);
}

async function load(): Promise<QrStyleStore> {
  if (globalState.__citQrStyles) return globalState.__citQrStyles;

  if (!isDemoSource) {
    try {
      const raw = await readFile(dataFile(), 'utf8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const store: QrStyleStore = {};
      for (const [email, value] of Object.entries(parsed ?? {})) {
        store[normalizeEmail(email)] = sanitizeQrStyle(value);
      }
      globalState.__citQrStyles = store;
      return store;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('[cit.to] could not read QR style store', error);
      }
    }
  }

  const empty: QrStyleStore = {};
  globalState.__citQrStyles = empty;
  return empty;
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const previous = globalState.__citQrStyleChain ?? Promise.resolve();
  const run = previous.then(task, task);
  globalState.__citQrStyleChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function getQrStyle(email: string): Promise<QrStyle> {
  const store = await load();
  const saved = store[normalizeEmail(email)];
  return saved ? { ...saved } : { ...DEFAULT_QR_STYLE };
}

export async function saveQrStyle(email: string, input: unknown): Promise<QrStyle> {
  const style = sanitizeQrStyle(input);
  const key = normalizeEmail(email);

  await enqueue(async () => {
    const store = await load();
    store[key] = style;
    await persist(store);
  });

  return { ...style };
}
