import { useRobotStore } from './store';
import type {
  ActiveTask,
  AssistantMessage,
  BatteryHistoryPoint,
  BatteryTelemetry,
  DetectionsPayload,
  EventRecord,
  RobotMode,
  RobotStatus,
  SimFaultsState,
  ToolCallRecord,
} from './types';

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { token, previewMode } = useRobotStore.getState();
  if (previewMode && path !== '/auth/login') {
    throw new Error('UI Preview mode — no robot backend connected.');
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const resp = await fetch(`/api${path}`, { ...init, headers });
  if (resp.status === 401 && path !== '/auth/login') {
    useRobotStore.getState().clearAuth();
    throw new Error('Unauthorized');
  }
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ detail: resp.statusText }));
    throw new Error(err.detail || `Request failed (${resp.status})`);
  }
  return resp.json() as Promise<T>;
}

export const api = {
  login: (username: string, password: string) =>
    apiFetch<{ access_token: string; username: string; expires_in_seconds: number }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getStatus: () => apiFetch<RobotStatus>('/status'),
  drive: (linear: number, angular: number, duration_ms = 450) =>
    apiFetch<{ approved: boolean; reason?: string; state: RobotStatus }>('/drive', {
      method: 'POST',
      body: JSON.stringify({ linear, angular, duration_ms }),
    }),
  stop: (reason = 'user_stop') =>
    apiFetch<{ stopped: boolean; state: RobotStatus }>('/stop', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  estop: (reason = 'software_estop') =>
    apiFetch<{ estop_latched: boolean; state: RobotStatus }>('/estop', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  resetEstop: () =>
    apiFetch<{ estop_latched: boolean; state: RobotStatus }>('/estop/reset', {
      method: 'POST',
      body: JSON.stringify({ confirmed: true }),
    }),
  setMode: (mode: RobotMode) =>
    apiFetch<{ mode: RobotMode; state: RobotStatus }>('/mode', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),
  getBattery: () =>
    apiFetch<{ current: BatteryTelemetry; history: BatteryHistoryPoint[] }>('/telemetry/battery'),
  getDetections: () => apiFetch<DetectionsPayload>('/detections'),
  getEvents: (limit = 10) => apiFetch<EventRecord[]>(`/events?limit=${limit}`),
  getLogs: (level = 'all', limit = 100) =>
    apiFetch<EventRecord[]>(`/logs?level=${encodeURIComponent(level)}&limit=${limit}`),
  getSimFaults: () => apiFetch<SimFaultsState>('/sim/faults'),
  updateSimFaults: (patch: Partial<SimFaultsState>) =>
    apiFetch<SimFaultsState>('/sim/faults', {
      method: 'POST',
      body: JSON.stringify(patch),
    }),
  getAssistantHistory: () =>
    apiFetch<{ provider: string; messages: AssistantMessage[]; task: ActiveTask }>('/assistant/history'),
  sendAssistantMessage: (text: string) =>
    apiFetch<{
      reply: string;
      provider: string;
      needs_clarification: boolean;
      tool_calls: ToolCallRecord[];
      task: ActiveTask;
    }>('/assistant/message', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  cancelAssistantTask: () =>
    apiFetch<{ cancelled: boolean; task: ActiveTask }>('/assistant/cancel', {
      method: 'POST',
    }),
};
