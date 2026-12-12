#!/usr/bin/env node
/**
 * Aplica SQL en db/migrations contra DATABASE_URL (desde .env o entorno).
 */
import { loadEnv } from './load-env.mjs';
import { readFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const migrationsDir = join(root, 'db', 'migrations');

loadEnv();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL no definida. Configurá .env (ver .env.example).');
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();

await client.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    filename text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`);

const applied = await client.query('SELECT filename FROM schema_migrations');
const done = new Set(applied.rows.map((r) => r.filename));

const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();

for (const file of files) {
  if (done.has(file)) {
    console.log('skip', file);
    continue;
  }
  const sql = await readFile(join(migrationsDir, file), 'utf8');
  console.log('apply', file);
  await client.query('BEGIN');
  try {
    await client.query(sql);
    await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [file]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}

await client.end();
console.log('Migraciones al día.');