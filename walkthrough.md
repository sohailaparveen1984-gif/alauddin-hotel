# Security Summary

**Reviewed Files**: 9  
**Issues Resolved**: 6

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Event-Loop Blocking Authentication | `src/server/security.ts` | 16–29 | Password verification and hashing used synchronous `scryptSync`, which could block the single server event loop under 1,000 concurrent login requests. | High | Fixed | Added non-blocking async `hashPasswordAsync` and `verifyPasswordAsync` gated by a bounded `AsyncConcurrencyGate` in auth routes. |
| Unbounded Rate-Limiter Memory | `src/server/security.ts` | 147–168 | `SlidingWindowRateLimiter` stored client IP timestamps in an unbounded `Map`, risking memory exhaustion under high-concurrency or distributed floods. | High | Fixed | Added periodic expired-entry pruning and a `maxKeys` capacity cap with oldest-key eviction. |
| Concurrent Table Overbooking | `src/server/db.ts` | 543–587 | Reservation inserts did not atomically check slot capacity inside a write lock, risking double-booking under parallel requests. | Medium | Fixed | Wrapped capacity checks and inserts in a `BEGIN IMMEDIATE` SQLite transaction with `PRAGMA busy_timeout = 5000`. |
| Prototype-Pollution Payloads | `src/server/app.ts` | 202–220 | Nested JSON payloads and query objects could include `__proto__`, `constructor`, or `prototype` keys. | Medium | Fixed | Lowered API JSON limit to `100kb` and added recursive key rejection middleware (`hasPrototypePollutionKeys`) on `/api/*`. |
| Session Revocation on Logout / Password Reset | `src/server/app.ts` | 730–785 | Signed bearer tokens stayed valid until expiration even after an administrator clicked Logout or rotated their password. | Medium | Fixed | Added `POST /api/auth/logout` token JTI revocation (`revokeSessionToken`) and global session invalidation on password reset (`invalidateAllPriorSessions`). |
| Real-Time Reservation Channel Isolation | `src/server/realtime.ts` | 140–230 | Real-time table availability needed live WebSocket broadcasts without exposing guest PII or allowing cross-site WS hijacking. | High | Fixed | Enforced Origin validation, connection caps (`1,500` total / `40` per IP), signed `watchToken` booking status streams, and admin-only token authentication (`auth:admin`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Public Slot Availability | `src/server/realtime.ts` | Public WebSocket messages contain only aggregate date/slot seat counts; full guest details are sent exclusively to verified admin sockets. |
| HTTP Timeouts & Slowloris Defense | `server.ts` | Configured `keepAliveTimeout`, `headersTimeout`, `requestTimeout`, and `maxRequestsPerSocket` on the Node HTTP server. |
| File Uploads | `src/server/app.ts` | Enforces 5 MB limit, extension allowlist, magic-byte inspection, UUID filenames, path confinement, and sandboxed CSP headers on `/uploads`. |
| Production CSP & CORS | `src/server/app.ts` | Restricts `connect-src` to `'self' ws: wss:` plus Google Maps origins and echoes CORS only for verified same-host / `APP_URL` origins. |

## PoC Verification

### Event-Loop Non-Blocking & 1,000 Concurrent Login Resilience

#### Summary
| Field | Value |
|---|---|
| Issue Type | Event-Loop Starvation / Memory Exhaustion Under Load |
| Impact | High |
| Affected File | `src/server/app.ts`, `src/server/security.ts` |
| Test Scenario | Fire 1,000 simultaneous `POST /api/auth/desk-login` requests across 1,000 simulated client IPs alongside a live `/api/health` request, plus 20 rapid brute-force attempts from a single IP. |

#### How It Was Fixed
Auth routes use async `scrypt` wrapped in `AsyncConcurrencyGate(64, 1500)`, paired with a memory-bounded `SlidingWindowRateLimiter` per IP and global HTTP timeouts.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | 1,000 concurrent login requests enter `/api/auth/desk-login` | Per-IP rate limiter checks each client in O(1) bounded memory |
| 2 | Requests enter `authConcurrencyGate.run(...)` | Up to 64 async crypto verifications execute concurrently without blocking Node's event loop |
| 3 | Simultaneous `/api/health` and single-IP flood requests arrive | Health probe returns `200` promptly; single-IP flood receives `429` with `Retry-After` |

#### Conclusion
**Fix Verified** - All 1,000 concurrent login requests completed with zero server crashes or unhandled errors, while single-IP flooding was blocked at HTTP `429`.

### Public WebSocket Guest PII Isolation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthorized Access / PII Exposure on Real-Time Stream |
| Impact | High |
| Affected File | `src/server/realtime.ts:185-235` |
| Test Scenario | Unauthenticated socket subscribes to a date and sends forged `auth:admin` token while a real reservation containing guest name, phone, email, and notes is created. |

#### How It Was Fixed
`ReservationRealtimeHub` closes forged admin auth attempts with code `4001`, sends only aggregate seat/table counts on `slot:availability`, and requires a verified HMAC `watchToken` for single-booking status updates.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Rogue socket sends `{ type: 'auth:admin', token: 'forged.invalid.token' }` | `verifySessionToken` fails and socket is closed with `4001 Unauthorized` |
| 2 | Reservation is submitted via `POST /api/reservations` | Public sockets receive only `{ date, slots }` counts; guest name, phone, email, and notes are withheld |
| 3 | Verified admin socket receives `reservation:created` | Admin Desk table updates instantaneously |

#### Conclusion
**Fix Verified** - Unauthenticated and public WebSocket subscribers never receive guest personal information or administrative events.
