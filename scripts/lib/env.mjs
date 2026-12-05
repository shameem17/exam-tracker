import { existsSync, readFileSync } from 'node:fs';

/** Minimal KEY=value reader for .env.local (comments and surrounding quotes allowed). */
export function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match) out[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return out;
}

export function loadEnvFile(path = '.env.local') {
  if (!existsSync(path)) throw new Error(`${path} not found. Copy .env.example to ${path} first.`);
  return parseEnv(readFileSync(path, 'utf8'));
}
