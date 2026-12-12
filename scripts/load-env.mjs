import { config } from 'dotenv';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(rootDir, '.env');

let loaded = false;

export function loadEnv() {
  if (loaded) return { envPath, rootDir, ok: existsSync(envPath) };
  if (existsSync(envPath)) {
    config({ path: envPath, quiet: true });
    loaded = true;
  }
  return { envPath, rootDir, ok: existsSync(envPath) };
}

export function getRootDir() {
  return rootDir;
}