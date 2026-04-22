import { useState, useRef, useCallback } from 'react';

const DEFAULT_TELEMETRY = {
  speedPct: 0,
  uptime: 0,
  cmd: 'STOP',
};

export function useWebSocket() {
  const [status, setStatus] = useState('disconnected'); // 'disconnected' | 'connecting' | 'connected' | 'error'
  const [telemetry, setTelemetry] = useState(DEFAULT_TELEMETRY);
  const wsRef = useRef(null);
  const retriesRef = useRef(0);
  const maxRetries = 3;

  const disconnect = useCallback(() => {
    retriesRef.current = maxRetries; // prevent auto-reconnect
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setStatus('disconnected');
    setTelemetry(DEFAULT_TELEMETRY);
  }, []);

  const connect = useCallback((ip, port) => {
    if (wsRef.current) {
      wsRef.current.close();
    }
    retriesRef.current = 0;

    const tryConnect = () => {
      const url = `ws://${ip}:${port}/ws`;
      setStatus('connecting');

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        retriesRef.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setTelemetry(prev => ({ ...prev, ...data }));
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        setStatus('error');
      };

      ws.onclose = () => {
        if (retriesRef.current < maxRetries) {
          retriesRef.current++;
          const delay = Math.pow(2, retriesRef.current) * 500;
          setStatus('connecting');
          setTimeout(tryConnect, delay);
        } else {
          setStatus('disconnected');
          wsRef.current = null;
        }
      };
    };

    tryConnect();
  }, []);

  const send = useCallback((cmd, speed) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ cmd, speed }));
    }
  }, []);

  const sendServo = useCallback((pan) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ cmd: 'SERVO', pan }));
    }
  }, []);

  const sendBucket = useCallback((angle) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ cmd: 'BUCKET', angle }));
    }
  }, []);

  return { status, telemetry, connect, disconnect, send, sendServo, sendBucket };
}
