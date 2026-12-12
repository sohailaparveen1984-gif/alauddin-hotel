import { useEffect, useRef, useState } from 'react';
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

    const connect = () => {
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
          if (!msg || typeof msg.type !== 'string') return;
          const cb = callbacksRef.current;
          switch (msg.type) {
            case 'slot:availability':
              cb.onAvailability?.(msg.availability);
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
      reconnectTimer = setTimeout(connect, delay);
    };

    // Micro-defer avoids StrictMode synchronous mount->unmount closing a CONNECTING socket
    initialTimer = setTimeout(connect, 0);

    return () => {
      closedByEffect = true;
      setConnected(false);
      if (initialTimer) clearTimeout(initialTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (heartbeatTimer) clearInterval(heartbeatTimer);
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
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && date) {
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
