/**
 * useDeviceLive.ts
 *
 * React hook that opens a WebSocket connection to the backend's live feed
 * for a specific device and collects incoming data points.
 *
 * Usage:
 *   const { points, connected, error } = useDeviceLive('device-uuid-here');
 *
 */

import { useEffect, useRef, useState } from 'react';

// ── Constants ─────────────────────────────────────────────────────────────────

const HARD_MAX_POINTS = 200;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface LiveDataPoint {
  type: 'data_point';
  device_id: string;
  sensor_id: string;
  sensor_type: string;
  unit: string;
  value: number;
  timestamp: string;
}

interface SubscribedMessage {
  type: 'subscribed';
  device_id: string;
  connection_id: string;
}

type LiveMessage = LiveDataPoint | SubscribedMessage;

export interface UseDeviceLiveOptions {
  /** Called once when the server confirms the subscription. */
  onSubscribed?: (connection_id: string) => void;
  /** Called on every incoming data point before it is added to state.
   *  Return false to discard the point (e.g. filter by sensor_id). */
  onPoint?: (point: LiveDataPoint) => boolean | void;
}

export interface UseDeviceLiveResult {
  /** All received data points, newest last. Hard capped at 200. */
  points: LiveDataPoint[];
  /** True while the WebSocket is in OPEN state */
  connected: boolean;
  /** Last connection error, if any */
  error: string | null;
  /** Clears the in-memory points array */
  clearPoints: () => void;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useDeviceLive(
    device_id: string | null | undefined,
    options: UseDeviceLiveOptions = {}
): UseDeviceLiveResult {
  const { onSubscribed, onPoint } = options;

  const [points, setPoints] = useState<LiveDataPoint[]>([]);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Stable refs for callbacks — updating these never triggers a reconnect
  const onSubscribedRef = useRef(onSubscribed);
  const onPointRef = useRef(onPoint);
  useEffect(() => { onSubscribedRef.current = onSubscribed; }, [onSubscribed]);
  useEffect(() => { onPointRef.current = onPoint; }, [onPoint]);

  useEffect(() => {
    if (!device_id) return;

    const wsBase = process.env.NEXT_PUBLIC_WS_URL;
    if (!wsBase) {
      console.error('[useDeviceLive] NEXT_PUBLIC_WS_URL is not set in .env.local');
      setError('NEXT_PUBLIC_WS_URL is not configured');
      return;
    }

    const url = `${wsBase}/live/${device_id}`;
    console.log(`[useDeviceLive] connecting to ${url}`);

    let ws: WebSocket;
    let destroyed = false;

    function connect() {
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (destroyed) { ws.close(); return; }
        console.log('[useDeviceLive] connected');
        setConnected(true);
        setError(null);
      };

      ws.onmessage = (event) => {
        if (destroyed) return;
        try {
          const msg: LiveMessage = JSON.parse(event.data as string);
          console.log('[useDeviceLive] message received:', msg);

          if (msg.type === 'subscribed') {
            onSubscribedRef.current?.(msg.connection_id);
            return;
          }

          if (msg.type === 'data_point') {
            const keep = onPointRef.current?.(msg);
            if (keep === false) return;

            setPoints(prev => {
              const next = [...prev, msg];
              return next.length > HARD_MAX_POINTS
                  ? next.slice(next.length - HARD_MAX_POINTS)
                  : next;
            });
          }
        } catch (e) {
          console.warn('[useDeviceLive] failed to parse message:', event.data, e);
        }
      };

      ws.onerror = (e) => {
        if (destroyed) return;
        console.error('[useDeviceLive] WebSocket error:', e);
        setError('WebSocket connection error');
      };

      ws.onclose = (e) => {
        if (destroyed) return;
        console.log(`[useDeviceLive] disconnected (code ${e.code}), reconnecting in 3s…`);
        setConnected(false);
        setTimeout(connect, 3000);
      };
    }

    connect();

    return () => {
      destroyed = true;
      ws?.close();
      setConnected(false);
    };
  }, [device_id]);

  const clearPoints = () => setPoints([]);

  return { points, connected, error, clearPoints };
}