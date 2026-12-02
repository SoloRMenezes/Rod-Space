const FIXED_ORIGINS = new Set([
  'https://solormenezes.github.io',
  'http://127.0.0.1:47322',
  'http://localhost:47322',
  'http://127.0.0.1:47321',
  'http://localhost:47321',
  'http://127.0.0.1:3000',
  'http://localhost:3000',
]);

export function originAllowed(origin, env = process.env) {
  if (!origin) return true; // Render health checks and command-line clients.
  const allowed = new Set(FIXED_ORIGINS);
  for (const value of [env.RENDER_EXTERNAL_URL, ...(env.CAPE_ALLOWED_ORIGINS || '').split(',')]) {
    if (!value) continue;
    try { allowed.add(new URL(value.trim()).origin); } catch {}
  }
  try { return allowed.has(new URL(origin).origin) && origin === new URL(origin).origin; }
  catch { return false; }
}
