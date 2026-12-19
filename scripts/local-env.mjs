// Reads the local Supabase stack's secret key at runtime, so no key is stored in
// the repository. Order: SUPABASE_SERVICE_KEY env var, then `supabase status`.
// Used only by local dev tooling (seed script and tests), never by the app.
import { execSync } from 'node:child_process';

export function localSecretKey() {
  if (process.env.SUPABASE_SERVICE_KEY) return process.env.SUPABASE_SERVICE_KEY;
  let out = '';
  try {
    out = execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { /* handled below */ }
  const match = out.match(/^SECRET_KEY="?([^"\n]+)"?$/m);
  if (!match) {
    throw new Error('Local Supabase is not running. Start it with `npm run db:start`, or set SUPABASE_SERVICE_KEY.');
  }
  process.env.SUPABASE_SERVICE_KEY = match[1]; // cache for this process
  return match[1];
}
