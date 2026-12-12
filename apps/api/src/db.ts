import { neon } from '@neondatabase/serverless';
import type { SqlTag } from './sql';

export function sql(connectionString: string): SqlTag {
  return neon(connectionString) as SqlTag;
}