import { useEffect, useRef, useState } from 'react';
import { ensureBackendMode, getBackendMode } from '../lib/backendMode';
import {
  LOCAL_REALTIME_EVENT,
  netlifyFallbackApi,
  REALTIME_CHANNEL_NAME,
} from '../lib/netlifyFallbackStore';
import type {
  DateSlotAvailability,
  PublicBookingStatus,
  RealtimeServerMessage,
  Reservation,
} from '../types/restaurant';

interface UseReservationRealtimeOptions {
  date?: string;
  watchBooking?: { code: string; watchToken: string } | null;
  adminToken?: string | null;
  onAvailability?: (availability: DateSlotAvailability) => void;
  onBookingStatus?: (booking: PublicBookingStatus) => void;
  onBookingDeleted?: (code: string) => void;
  onReservationCreated?: (reservation: Reservation) => void;
  onReservationUpdated?: (reservation: Reservation) => void;
  onReservationDeleted?: (payload: {
    id: string;
    confirmation_code: string;
    reservation_date: string;
  }) => void;
}

export function useReservationRealtime(options: UseReservationRealtimeOptions) {
  const { date, watchBooking, adminToken } = options;
  const shouldConnect = Boolean(date || watchBooking?.code || adminToken);
  const [connected, setConnected] = useState(false);

  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const wsRef = useRef<WebSocket | null>(null);
  const dateRef = useRef(date);
  const watchRef = useRef(watchBooking);
  const adminTokenRef = useRef(adminToken);

  dateRef.current = date;
  watchRef.current = watchBooking;
  adminTokenRef.current = adminToken;

  useEffect(() => {
    if (typeof window === 'undefined' || !shouldConnect) return;

    let closedByEffect = false;
    let reconnectAttempt = 0;
    let initialTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    let broadcastChannel: BroadcastChannel | null = null;
    let cleanupStaticListeners: (() => void) | null = null;

    const dispatchRealtimeMessage = (msg: RealtimeServerMessage) => {
      if (!msg || typeof msg.type !== 'string') return;
      const cb = callbacksRef.current;
      switch (msg.type) {
        case 'slot:availability':
          if (!dateRef.current || msg.availability.date === dateRef.current) {
            cb.onAvailability?.(msg.availability);
          }
          break;
        case 'booking:status':
          cb.onBookingStatus?.(msg.booking);
          break;
        case 'booking:deleted':
          cb.onBookingDeleted?.(msg.confirmation_code);
          break;
        case 'reservation:created':
          cb.onReservationCreated?.(msg.reservation);
          break;
        case 'reservation:updated':
          cb.onReservationUpdated?.(msg.reservation);
          break;
        case 'reservation:deleted':
          cb.onReservationDeleted?.({
            id: msg.id,
            confirmation_code: msg.confirmation_code,
            reservation_date: msg.reservation_date,
          });
          break;
        default:
          break;
      }
    };

    const setupStaticRealtime = () => {
      if (closedByEffect) return;
      setConnected(true);

      if (dateRef.current) {
        try {
          const avail = netlifyFallbackApi.getReservationAvailability(dateRef.current);
          callbacksRef.current.onAvailability?.(avail);
        } catch {
          // ignore invalid date
        }
      }

      const onLocalEvent = (event: Event) => {
        const custom = event as CustomEvent<RealtimeServerMessage>;
        if (custom?.detail) {
          dispatchRealtimeMessage(custom.detail);
        }
      };

      const onStorage = (event: StorageEvent) => {
        if (event.key !== 'alauddin_netlify_store_v1') return;
        if (dateRef.current) {
          try {
            const avail = netlifyFallbackApi.getReservationAvailability(dateRef.current);
            callbacksRef.current.onAvailability?.(avail);
          } catch {
            // ignore
          }
        }
      };

      window.addEventListener(LOCAL_REALTIME_EVENT, onLocalEvent);
      window.addEventListener('storage', onStorage);

      if (typeof BroadcastChannel !== 'undefined') {
        try {
          broadcastChannel = new BroadcastChannel(REALTIME_CHANNEL_NAME);
          broadcastChannel.onmessage = (event: MessageEvent<RealtimeServerMessage>) => {
            if (event?.data) {
              dispatchRealtimeMessage(event.data);
            }
          };
        } catch {
          broadcastChannel = null;
        }
      }

      cleanupStaticListeners = () => {
        window.removeEventListener(LOCAL_REALTIME_EVENT, onLocalEvent);
        window.removeEventListener('storage', onStorage);
        if (broadcastChannel) {
          try {
            broadcastChannel.close();
          } catch {
            // ignore
          }
          broadcastChannel = null;
        }
      };
    };

    const sendSubscriptions = (ws: WebSocket) => {
      if (ws.readyState !== WebSocket.OPEN) return;
      if (adminTokenRef.current) {
        ws.send(JSON.stringify({ type: 'auth:admin', token: adminTokenRef.current }));
      }
      if (dateRef.current) {
        ws.send(JSON.stringify({ type: 'subscribe:date', date: dateRef.current }));
      }
      if (watchRef.current?.code && watchRef.current?.watchToken) {
        ws.send(
          JSON.stringify({
            type: 'subscribe:booking',
            code: watchRef.current.code,
            watchToken: watchRef.current.watchToken,
          })
        );
      }
    };

    const connectWebSocket = () => {
      if (closedByEffect) return;
      const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${wsProtocol}//${window.location.host}/ws/reservations`;

      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (closedByEffect) {
          ws.close(1000, 'Component unmounted');
          return;
        }
        reconnectAttempt = 0;
        setConnected(true);
        sendSubscriptions(ws);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 22_000);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as RealtimeServerMessage;
          dispatchRealtimeMessage(msg);
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (!closedByEffect) {
          scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect cleanly
      };
    };

    const scheduleReconnect = () => {
      if (closedByEffect) return;
      const delay = Math.min(10_000, 500 * Math.pow(2, reconnectAttempt));
      reconnectAttempt += 1;
      reconnectTimer = setTimeout(connectWebSocket, delay);
    };

    // Detect whether a real Node/Express server or static Netlify CDN is serving the app
    initialTimer = setTimeout(() => {
      void ensureBackendMode().then((mode) => {
        if (closedByEffect) return;
        if (mode === 'static') {
          setupStaticRealtime();
        } else {
          connectWebSocket();
        }
      });
    }, 0);

    return () => {
      closedByEffect = true;
      setConnected(false);
      if (initialTimer) clearTimeout(initialTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (cleanupStaticListeners) cleanupStaticListeners();
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.close(1000, 'Component unmounted');
        } catch {
          // ignore
        }
      }
    };
  }, [shouldConnect]);

  // Re-subscribe dynamically when selected date changes
  useEffect(() => {
    if (!date) return;
    if (getBackendMode() === 'static') {
      try {
        callbacksRef.current.onAvailability?.(
          netlifyFallbackApi.getReservationAvailability(date)
        );
      } catch {
        // ignore invalid date
      }
      return;
    }
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'subscribe:date', date }));
    }
  }, [date]);

  // Re-subscribe dynamically when active booking changes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && watchBooking?.code && watchBooking?.watchToken) {
      ws.send(
        JSON.stringify({
          type: 'subscribe:booking',
          code: watchBooking.code,
          watchToken: watchBooking.watchToken,
        })
      );
    }
  }, [watchBooking]);

  // Re-authenticate dynamically if admin session token refreshes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && adminToken) {
      ws.send(JSON.stringify({ type: 'auth:admin', token: adminToken }));
    }
  }, [adminToken]);

  return { connected };
}
