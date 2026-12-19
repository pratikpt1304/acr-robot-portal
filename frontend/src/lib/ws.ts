import { useRobotStore } from './store';
import type { ActiveTask, DetectionsPayload, RobotStatus, TelemetrySnapshot } from './types';

let socket: WebSocket | null = null;
let pingTimer: number | null = null;
let reconnectTimer: number | null = null;
let manualClose = false;

export function connectWebSocket(): void {
  const { token, previewMode } = useRobotStore.getState();
  if (!token || previewMode) return;
  manualClose = false;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws?token=${encodeURIComponent(token)}`;
  socket = new WebSocket(wsUrl);

  socket.onopen = () => {
    useRobotStore.getState().setWsConnected(true);
    pingTimer = window.setInterval(() => {
      if (socket && socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'ping', ts: performance.now() }));
      }
    }, 2000);
  };

  socket.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data as string) as { type: string; data?: unknown; ts?: number };
      const store = useRobotStore.getState();
      if (msg.type === 'pong' && typeof msg.ts === 'number') {
        store.setPingMs(Math.round(performance.now() - msg.ts));
      } else if (msg.type === 'robot_state') {
        store.setRobotStatus(msg.data as RobotStatus);
      } else if (msg.type === 'telemetry') {
        store.setTelemetry(msg.data as TelemetrySnapshot);
      } else if (msg.type === 'detections') {
        store.setDetections(msg.data as DetectionsPayload);
      } else if (msg.type === 'safety_event') {
        const payload = msg.data as { message?: string };
        if (payload?.message) store.setLastSafetyAlert(payload.message);
      } else if (msg.type === 'estop') {
        const payload = msg.data as { latched?: boolean; reason?: string };
        if (payload.latched) {
          store.setLastSafetyAlert(`E-STOP LATCHED: ${payload.reason || 'software_estop'}`);
        } else {
          store.setLastSafetyAlert(null);
        }
      } else if (msg.type === 'assistant_state') {
        const payload = msg.data as { state?: 'idle' | 'thinking' | 'listening' | 'speaking' };
        if (payload?.state) store.setAssistantState(payload.state);
      } else if (msg.type === 'task_progress') {
        store.setActiveTask(msg.data as ActiveTask);
      }
    } catch {
      // Ignore malformed frames
    }
  };

  socket.onclose = () => {
    useRobotStore.getState().setWsConnected(false);
    if (pingTimer !== null) {
      window.clearInterval(pingTimer);
      pingTimer = null;
    }
    if (!manualClose && useRobotStore.getState().token) {
      reconnectTimer = window.setTimeout(connectWebSocket, 1500);
    }
  };
}

export function sendDriveHeartbeat(): void {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'heartbeat' }));
  }
}

export function disconnectWebSocket(): void {
  manualClose = true;
  if (reconnectTimer !== null) {
    window.clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (pingTimer !== null) {
    window.clearInterval(pingTimer);
    pingTimer = null;
  }
  if (socket) {
    socket.close();
    socket = null;
  }
  useRobotStore.getState().setWsConnected(false);
}
