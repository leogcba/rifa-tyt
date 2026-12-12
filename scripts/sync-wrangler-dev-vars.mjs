#!/usr/bin/env node
/**
 * Lee .env en la raíz y genera apps/api/.dev.vars para wrangler dev.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnv, getRootDir } from './load-env.mjs';

const API_KEYS = ['DATABASE_URL', 'SUPER_ADMIN_EMAIL', 'SESSION_SECRET'];
const OPTIONAL_API_KEYS = [
  'OAUTH_REDIRECT_BASE_URL',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'MICROSOFT_CLIENT_ID',
  'MICROSOFT_CLIENT_SECRET',
  'MICROSOFT_TENANT_ID',
  'APPLE_CLIENT_ID',
  'APPLE_CLIENT_SECRET',
  'APPLE_TEAM_ID',
  'APPLE_KEY_ID',
  'APPLE_PRIVATE_KEY',
];

const { envPath, ok } = loadEnv();

if (!ok) {
  console.error(`No se encontró ${envPath}`);
  console.error('Copiá .env.example a .env y completá los valores.');
  process.exit(1);
}

const lines = [];
const missing = [];

for (const key of API_KEYS) {
  const value = process.env[key];
  if (!value || !String(value).trim()) {
    missing.push(key);
    continue;
  }
  const escaped = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  lines.push(`${key}="${escaped}"`);
}

if (missing.length) {
  console.error(`Faltan variables en .env: ${missing.join(', ')}`);
  process.exit(1);
}

for (const key of OPTIONAL_API_KEYS) {
  const value = process.env[key];
  if (value && String(value).trim()) {
    const escaped = String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    lines.push(`${key}="${escaped}"`);
  }
}

lines.push('MOCK_AUTH="true"');
lines.push('PUBLIC_WEB_URL="http://127.0.0.1:5173"');
if (!process.env.OAUTH_REDIRECT_BASE_URL?.trim()) {
  lines.push('OAUTH_REDIRECT_BASE_URL="http://127.0.0.1:8787"');
}

const outPath = resolve(getRootDir(), 'apps/api/.dev.vars');
writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`Generado ${outPath} desde .env`);