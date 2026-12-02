// Rod Space's site and bundled Mac app use one public game server. The local
// V2 development server stays self-contained on port 3000.
export const BACKEND_ORIGIN = 'https://rod-space-cape-fighter.rodspace.workers.dev';

export function apiUrl(path, pageHref = globalThis.location?.href ?? 'http://localhost:3000/') {
  const page = new URL(pageHref);
  const isLocalDev = ['localhost', '127.0.0.1'].includes(page.hostname) && page.port === '3000';
  const origin = isLocalDev ? page.origin : BACKEND_ORIGIN;
  return new URL(path.replace(/^\//, ''), `${origin}/`).href;
}
