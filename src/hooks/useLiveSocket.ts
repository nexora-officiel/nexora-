import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveChatMessage, LiveRoomSummary } from '../types/nexora';
import { getAuthToken } from '../utils/apiClient';

type SignalHandler = (msg: {
  type: 'rtc:offer' | 'rtc:answer' | 'rtc:ice' | 'live:viewer-joined' | 'live:viewer-left' | 'live:state' | 'live:ended' | 'live:frame';
  roomId: string;
  fromId?: string;
  targetId?: string;
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  viewerCount?: number;
  chatHistory?: LiveChatMessage[];
  previewFrame?: string;
  frameDataUrl?: string;
  hostName?: string;
  hostHandle?: string;
  title?: string;
}) => void;

export function useLiveSocket(enabled = true) {
  const wsRef = useRef<WebSocket | null>(null);
  const signalHandlersRef = useRef<Set<SignalHandler>>(new Set());
  const [rooms, setRooms] = useState<LiveRoomSummary[]>([]);
  const [connected, setConnected] = useState(false);
  const [clientId, setClientId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<LiveChatMessage[]>([]);
  const [activeViewerCount, setActiveViewerCount] = useState<number>(0);

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }, []);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let closedByUnmount = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closedByUnmount) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        const token = getAuthToken();
        if (token) {
          ws.send(JSON.stringify({ type: 'auth', token }));
        }
        ws.send(JSON.stringify({ type: 'live:list' }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(String(event.data));
          if (data.type === 'ws:welcome' && typeof data.clientId === 'string') {
            setClientId(data.clientId);
            if (Array.isArray(data.rooms)) setRooms(data.rooms);
          } else if (data.type === 'live:rooms' && Array.isArray(data.rooms)) {
            setRooms(data.rooms);
          } else if (data.type === 'live:state') {
            if (typeof data.viewerCount === 'number') {
              setActiveViewerCount(data.viewerCount);
            }
            if (Array.isArray(data.chatHistory)) {
              setChatMessages(data.chatHistory);
            }
            signalHandlersRef.current.forEach((fn) => fn(data));
          } else if (data.type === 'live:viewer-count') {
            if (typeof data.viewerCount === 'number') {
              setActiveViewerCount(data.viewerCount);
            }
            setRooms((prev) =>
              prev.map((r) =>
                r.roomId === data.roomId
                  ? { ...r, viewerCount: data.viewerCount }
                  : r
              )
            );
          } else if (data.type === 'live:chat' && data.message) {
            setChatMessages((prev) => [...prev.slice(-49), data.message]);
          } else if (
            data.type === 'rtc:offer' ||
            data.type === 'rtc:answer' ||
            data.type === 'rtc:ice' ||
            data.type === 'live:viewer-joined' ||
            data.type === 'live:viewer-left' ||
            data.type === 'live:ended' ||
            data.type === 'live:frame'
          ) {
            signalHandlersRef.current.forEach((fn) => fn(data));
          }
        } catch {
          // Ignore malformed WS message
        }
      };

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 2200);
        }
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [enabled]);

  const subscribeSignal = useCallback((handler: SignalHandler) => {
    signalHandlersRef.current.add(handler);
    return () => {
      signalHandlersRef.current.delete(handler);
    };
  }, []);

  const syncAuth = useCallback(
    (token: string | null) => {
      if (token) {
        sendRaw({ type: 'auth', token });
      }
    },
    [sendRaw]
  );

  const resetChat = useCallback(() => {
    setChatMessages([]);
    setActiveViewerCount(0);
  }, []);

  return {
    connected,
    clientId,
    rooms,
    chatMessages,
    activeViewerCount,
    sendRaw,
    subscribeSignal,
    syncAuth,
    resetChat,
  };
}
