import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number
) => Promise<Buffer>;

const FALLBACK_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

export function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : FALLBACK_EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export async function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = await scryptAsync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface SessionTokenPayload {
  sub: string;
  email: string;
  role: 'admin';
  iat: number;
  exp: number;
  jti: string;
}

const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_REVOKED_JTIS = 5_000;
const revokedSessionJtis = new Map<string, number>();
let minValidIssuedAtMs = 0;

export function revokeSessionToken(payload: Pick<SessionTokenPayload, 'jti' | 'exp'>, nowMs = Date.now()): void {
  for (const [jti, exp] of revokedSessionJtis.entries()) {
    if (exp <= nowMs) {
      revokedSessionJtis.delete(jti);
    }
  }
  while (revokedSessionJtis.size >= MAX_REVOKED_JTIS) {
    const oldestKey = revokedSessionJtis.keys().next().value;
    if (!oldestKey) break;
    revokedSessionJtis.delete(oldestKey);
  }
  revokedSessionJtis.set(payload.jti, payload.exp);
}

export function invalidateAllPriorSessions(nowMs = Date.now()): void {
  minValidIssuedAtMs = Math.max(minValidIssuedAtMs, nowMs);
}

export function signSessionToken(
  user: { id: string; email: string; role: 'admin' },
  secret = getSessionSecret(),
  nowMs = Date.now()
): { token: string; expiresAt: number } {
  const expiresAt = nowMs + SESSION_TTL_MS;
  const payload: SessionTokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    iat: nowMs,
    exp: expiresAt,
    jti: crypto.randomUUID(),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt,
  };
}

export function verifySessionToken(
  token: string,
  secret = getSessionSecret(),
  nowMs = Date.now()
): SessionTokenPayload | null {
  if (!token || typeof token !== 'string' || token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  if (!timingSafeStringMatch(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.sub !== 'string' ||
      typeof parsed.email !== 'string' ||
      parsed.role !== 'admin' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.jti !== 'string'
    ) {
      return null;
    }
    if (parsed.exp <= nowMs) {
      return null;
    }
    if (parsed.iat < minValidIssuedAtMs) {
      return null;
    }
    if (revokedSessionJtis.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signBookingWatchToken(
  confirmationCode: string,
  secret = getSessionSecret()
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`booking-watch:${confirmationCode}`)
    .digest('base64url');
}

export function verifyBookingWatchToken(
  confirmationCode: string,
  token: string,
  secret = getSessionSecret()
): boolean {
  if (!confirmationCode || !token || token.length > 128) return false;
  const expected = signBookingWatchToken(confirmationCode, secret);
  return timingSafeStringMatch(token, expected);
}

export function detectImageMagicMime(
  buffer: Buffer
): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/**
 * Memory-bounded sliding window rate limiter.
 * Prunes expired timestamps and bounds distinct keys to prevent memory exhaustion
 * under high-concurrency traffic or distributed floods.
 */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private opCount = 0;

  constructor(
    private readonly maxRequests: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000
  ) {}

  get size(): number {
    return this.hits.size;
  }

  private prune(nowMs: number): void {
    const cutoff = nowMs - this.windowMs;
    for (const [k, timestamps] of this.hits.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        this.hits.delete(k);
      } else if (fresh.length !== timestamps.length) {
        this.hits.set(k, fresh);
      }
    }
    while (this.hits.size >= this.maxKeys) {
      const oldestKey = this.hits.keys().next().value;
      if (!oldestKey) break;
      this.hits.delete(oldestKey);
    }
  }

  consume(key: string, nowMs = Date.now()): { allowed: boolean; retryAfterSec: number } {
    this.opCount += 1;
    if (this.opCount % 512 === 0 || (!this.hits.has(key) && this.hits.size >= this.maxKeys)) {
      this.prune(nowMs);
    }

    const cutoff = nowMs - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, retryAfterSec };
    }
    recent.push(nowMs);
    // Refresh insertion order for LRU-like eviction when needed
    this.hits.delete(key);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  }
}

/**
 * Bounded async concurrency gate so heavy operations (like scrypt verification)
 * remain non-blocking and never exhaust Node.js threadpool or RAM under 1,000+ concurrent logins.
 */
export class AsyncConcurrencyGate {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxQueued: number
  ) {}

  async run<T>(task: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; busy: true }> {
    if (this.active >= this.maxConcurrent) {
      if (this.queue.length >= this.maxQueued) {
        return { ok: false, busy: true };
      }
      await new Promise<void>((resolve) => {
        this.queue.push(resolve);
      });
    }

    this.active += 1;
    try {
      const value = await task();
      return { ok: true, value };
    } finally {
      this.active -= 1;
      const next = this.queue.shift();
      if (next) next();
    }
  }
}

export function hasPrototypePollutionKeys(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (hasPrototypePollutionKeys(item, depth + 1)) return true;
    }
    return false;
  }
  const obj = value as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      return true;
    }
    if (hasPrototypePollutionKeys(obj[key], depth + 1)) {
      return true;
    }
  }
  return false;
}
