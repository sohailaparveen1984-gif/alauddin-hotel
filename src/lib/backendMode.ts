export type BackendMode = 'unknown' | 'server' | 'static';

let currentMode: BackendMode = 'unknown';
let inFlightProbe: Promise<Exclude<BackendMode, 'unknown'>> | null = null;

export function getBackendMode(): BackendMode {
  return currentMode;
}

export function setBackendMode(mode: BackendMode): void {
  currentMode = mode;
  if (mode !== 'unknown') {
    inFlightProbe = null;
  }
}

export function markStaticMode(): void {
  currentMode = 'static';
  inFlightProbe = null;
}

export function isJsonContentType(res: Response): boolean {
  const ct = res.headers.get('content-type') || '';
  return ct.toLowerCase().includes('application/json');
}

/**
 * Probes `/api/health` once (coalesced across concurrent callers).
 * - Express server: responds 200 application/json `{ ok: true }` -> `'server'`
 * - Netlify / static CDN: responds 404 or 200 text/html (SPA fallback) or network failure -> `'static'`
 */
export async function ensureBackendMode(
  fetchImpl: typeof fetch = globalThis.fetch
): Promise<Exclude<BackendMode, 'unknown'>> {
  if (currentMode !== 'unknown') {
    return currentMode;
  }
  if (inFlightProbe) {
    return inFlightProbe;
  }
  if (typeof fetchImpl !== 'function') {
    currentMode = 'static';
    return 'static';
  }

  inFlightProbe = (async () => {
    try {
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller
        ? setTimeout(() => controller.abort(), 3500)
        : null;

      const res = await fetchImpl('/api/health', {
        cache: 'no-store',
        ...(controller ? { signal: controller.signal } : {}),
      });

      if (timer) clearTimeout(timer);

      if (!res.ok || !isJsonContentType(res)) {
        currentMode = 'static';
        return 'static';
      }

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        staticMode?: boolean;
      } | null;

      if (data?.ok === true && !data?.staticMode) {
        currentMode = 'server';
        return 'server';
      }

      currentMode = 'static';
      return 'static';
    } catch {
      currentMode = 'static';
      return 'static';
    } finally {
      inFlightProbe = null;
    }
  })();

  return inFlightProbe;
}
