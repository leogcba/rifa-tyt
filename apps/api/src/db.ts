import { neon } from '@neondatabase/serverless';

export function sql(connectionString: string) {
  return neon(connectionString);
}