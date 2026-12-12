import type http from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import {
  getAdminProfile,
  getPublicBookingStatusByCode,
  getSlotAvailabilityForDate,
} from './db.ts';
import {
  getSessionSecret,
  verifyBookingWatchToken,
  verifySessionToken,
} from './security.ts';
import type {
  RealtimeServerMessage,
  Reservation,
} from '../types/restaurant.ts';
import { isValidReservationDateString } from '../utils/reservationAvailability.ts';

interface ClientMeta {
  ws: WebSocket;
  ip: string;
  isAlive: boolean;
  isAdmin: boolean;
  subscribedDate: string | null;
  watchedBookingCode: string | null;
}

const MAX_TOTAL_WS_CLIENTS = 1500;
const MAX_WS_CLIENTS_PER_IP = 40;
const HEARTBEAT_INTERVAL_MS = 25_000;

function extractClientIp(req: http.IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function isAllowedUpgradeOrigin(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (process.env.NODE_ENV !== 'production') return true;

  const allowed = new Set<string>();
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && appUrl !== 'MY_APP_URL') {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  const host = req.headers.host;
  if (host) {
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }
  try {
    const parsedOrigin = new URL(origin).origin;
    return allowed.has(parsedOrigin);
  } catch {
    return false;
  }
}

export class ReservationRealtimeHub {
  private readonly clients = new Set<ClientMeta>();
  private readonly ipCounts = new Map<string, number>();
  private wss: WebSocketServer | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;

  get clientCount(): number {
    return this.clients.size;
  }

  attach(httpServer: http.Server): void {
    if (this.wss) return;

    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: 8 * 1024, // 8 KB max WS message size
    });

    httpServer.on('upgrade', (req, socket, head) => {
      const urlPath = (req.url || '').split('?')[0];
      if (urlPath !== '/ws/reservations') {
        socket.destroy();
        return;
      }

      if (!isAllowedUpgradeOrigin(req)) {
        this.rejectUpgrade(socket, 403, 'Forbidden Origin');
        return;
      }

      const ip = extractClientIp(req);
      const currentIpCount = this.ipCounts.get(ip) ?? 0;
      if (this.clients.size >= MAX_TOTAL_WS_CLIENTS || currentIpCount >= MAX_WS_CLIENTS_PER_IP) {
        this.rejectUpgrade(socket, 503, 'Server Busy');
        return;
      }

      this.wss!.handleUpgrade(req, socket, head, (ws) => {
        this.handleConnection(ws, ip);
      });
    });

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
        }
      }
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref();
  }

  close(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const client of this.clients) {
      try {
        client.ws.close(1001, 'Server shutting down');
      } catch {
        // ignore close error
      }
    }
    this.clients.clear();
    this.ipCounts.clear();
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }

  private rejectUpgrade(socket: Duplex, status: number, reason: string): void {
    try {
      socket.write(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\n\r\n`);
    } catch {
      // ignore socket write errors
    }
    socket.destroy();
  }

  private send(ws: WebSocket, msg: RealtimeServerMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // ignore closed socket send errors
    }
  }

  private handleConnection(ws: WebSocket, ip: string): void {
    const meta: ClientMeta = {
      ws,
      ip,
      isAlive: true,
      isAdmin: false,
      subscribedDate: null,
      watchedBookingCode: null,
    };

    this.clients.add(meta);
    this.ipCounts.set(ip, (this.ipCounts.get(ip) ?? 0) + 1);

    this.send(ws, { type: 'connected', serverTime: new Date().toISOString() });

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (raw) => {
      meta.isAlive = true;
      let parsed: Record<string, unknown>;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 4096) return;
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        return;
      }

      if (!parsed || typeof parsed.type !== 'string') return;

      switch (parsed.type) {
        case 'ping': {
          this.send(ws, { type: 'connected', serverTime: new Date().toISOString() });
          break;
        }
        case 'subscribe:date': {
          const date = typeof parsed.date === 'string' ? parsed.date.trim() : '';
          if (!isValidReservationDateString(date)) return;
          meta.subscribedDate = date;
          const availability = getSlotAvailabilityForDate(date);
          this.send(ws, { type: 'slot:availability', availability });
          break;
        }
        case 'subscribe:booking': {
          const code = typeof parsed.code === 'string' ? parsed.code.trim().toUpperCase() : '';
          const watchToken =
            typeof parsed.watchToken === 'string' ? parsed.watchToken.trim() : '';
          if (!code || !verifyBookingWatchToken(code, watchToken)) {
            return;
          }
          meta.watchedBookingCode = code;
          const booking = getPublicBookingStatusByCode(code);
          if (booking) {
            this.send(ws, { type: 'booking:status', booking });
          } else {
            this.send(ws, { type: 'booking:deleted', confirmation_code: code });
          }
          break;
        }
        case 'auth:admin': {
          const token = typeof parsed.token === 'string' ? parsed.token.trim() : '';
          const payload = verifySessionToken(token, getSessionSecret());
          const profile = payload ? getAdminProfile() : undefined;
          if (!payload || payload.role !== 'admin' || !profile || profile.id !== payload.sub) {
            meta.isAdmin = false;
            this.send(ws, { type: 'auth:error', error: 'Invalid or expired admin session.' });
            ws.close(4001, 'Unauthorized');
            return;
          }
          meta.isAdmin = true;
          this.send(ws, { type: 'auth:ok' });
          break;
        }
        default:
          break;
      }
    });

    const cleanup = () => {
      if (!this.clients.has(meta)) return;
      this.clients.delete(meta);
      const count = (this.ipCounts.get(ip) ?? 1) - 1;
      if (count <= 0) {
        this.ipCounts.delete(ip);
      } else {
        this.ipCounts.set(ip, count);
      }
    };

    ws.on('close', cleanup);
    ws.on('error', cleanup);
  }

  broadcastReservationCreated(reservation: Reservation): void {
    const availability = getSlotAvailabilityForDate(reservation.reservation_date);

    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (client.subscribedDate === reservation.reservation_date) {
        this.send(client.ws, { type: 'slot:availability', availability });
      }
      if (client.isAdmin) {
        this.send(client.ws, { type: 'reservation:created', reservation });
      }
    }
  }

  broadcastReservationUpdated(
    reservation: Reservation,
    previousDate?: string | null
  ): void {
    const affectedDates = new Set<string>([reservation.reservation_date]);
    if (previousDate && previousDate !== reservation.reservation_date) {
      affectedDates.add(previousDate);
    }

    const availabilityByDate = new Map<string, ReturnType<typeof getSlotAvailabilityForDate>>();
    for (const d of affectedDates) {
      availabilityByDate.set(d, getSlotAvailabilityForDate(d));
    }

    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (client.subscribedDate && availabilityByDate.has(client.subscribedDate)) {
        this.send(client.ws, {
          type: 'slot:availability',
          availability: availabilityByDate.get(client.subscribedDate)!,
        });
      }

      if (client.watchedBookingCode === reservation.confirmation_code) {
        this.send(client.ws, {
          type: 'booking:status',
          booking: {
            confirmation_code: reservation.confirmation_code,
            status: reservation.status,
            reservation_date: reservation.reservation_date,
            reservation_time: reservation.reservation_time,
            guest_count: reservation.guest_count,
          },
        });
      }

      if (client.isAdmin) {
        this.send(client.ws, { type: 'reservation:updated', reservation });
      }
    }
  }

  broadcastReservationDeleted(deleted: {
    id: string;
    confirmation_code: string;
    reservation_date: string;
  }): void {
    const availability = getSlotAvailabilityForDate(deleted.reservation_date);

    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (client.subscribedDate === deleted.reservation_date) {
        this.send(client.ws, { type: 'slot:availability', availability });
      }

      if (client.watchedBookingCode === deleted.confirmation_code) {
        this.send(client.ws, {
          type: 'booking:deleted',
          confirmation_code: deleted.confirmation_code,
        });
      }

      if (client.isAdmin) {
        this.send(client.ws, {
          type: 'reservation:deleted',
          id: deleted.id,
          confirmation_code: deleted.confirmation_code,
          reservation_date: deleted.reservation_date,
        });
      }
    }
  }
}

export const realtimeHub = new ReservationRealtimeHub();
