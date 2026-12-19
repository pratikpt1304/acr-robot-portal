import { create } from 'zustand';
import type {
  ActiveTask,
  BatteryHistoryPoint,
  DetectionsPayload,
  EventRecord,
  RobotStatus,
  SimFaultsState,
  TelemetrySnapshot,
} from './types';

const TOKEN_KEY = 'robot_portal_jwt';
const USER_KEY = 'robot_portal_user';

interface RobotStore {
  token: string | null;
  username: string | null;
  previewMode: boolean;
  wsConnected: boolean;
  pingMs: number | null;
  robotStatus: RobotStatus | null;
  telemetry: TelemetrySnapshot | null;
  detections: DetectionsPayload | null;
  batteryHistory: BatteryHistoryPoint[];
  events: EventRecord[];
  simFaults: SimFaultsState | null;
  lastSafetyAlert: string | null;
  simDrawerOpen: boolean;
  assistantState: 'idle' | 'thinking' | 'listening' | 'speaking';
  activeTask: ActiveTask | null;

  setAuth: (token: string, username: string) => void;
  enterPreviewMode: () => void;
  clearAuth: () => void;
  setWsConnected: (connected: boolean) => void;
  setPingMs: (ms: number) => void;
  setRobotStatus: (status: RobotStatus) => void;
  setTelemetry: (snapshot: TelemetrySnapshot) => void;
  setDetections: (det: DetectionsPayload) => void;
  setBatteryHistory: (history: BatteryHistoryPoint[]) => void;
  setEvents: (events: EventRecord[]) => void;
  setSimFaults: (faults: SimFaultsState) => void;
  setLastSafetyAlert: (msg: string | null) => void;
  setSimDrawerOpen: (open: boolean) => void;
  setAssistantState: (state: 'idle' | 'thinking' | 'listening' | 'speaking') => void;
  setActiveTask: (task: ActiveTask | null) => void;
}

export const useRobotStore = create<RobotStore>((set) => ({
  token: sessionStorage.getItem(TOKEN_KEY),
  username: sessionStorage.getItem(USER_KEY),
  previewMode: false,
  wsConnected: false,
  pingMs: null,
  robotStatus: null,
  telemetry: null,
  detections: null,
  batteryHistory: [],
  events: [],
  simFaults: null,
  lastSafetyAlert: null,
  simDrawerOpen: false,
  assistantState: 'idle',
  activeTask: null,

  setAuth: (token, username) => {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, username);
    set({ token, username, previewMode: false });
  },
  enterPreviewMode: () => {
    set({
      token: 'preview-no-backend',
      username: 'preview',
      previewMode: true,
      wsConnected: false,
    });
  },
  clearAuth: () => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    set({ token: null, username: null, previewMode: false, wsConnected: false });
  },
  setWsConnected: (wsConnected) => set({ wsConnected }),
  setPingMs: (pingMs) => set({ pingMs }),
  setRobotStatus: (robotStatus) => set({ robotStatus }),
  setTelemetry: (telemetry) =>
    set((state) => {
      const point: BatteryHistoryPoint = {
        timestamp: telemetry.timestamp,
        voltage_v: telemetry.battery.voltage_v.value,
        current_a: telemetry.battery.current_a.value,
        estimated_soc_pct: telemetry.battery.estimated_soc_pct.value,
      };
      const last = state.batteryHistory[state.batteryHistory.length - 1];
      const shouldAppend = !last || telemetry.timestamp - last.timestamp >= 2.0;
      const nextHistory = shouldAppend
        ? [...state.batteryHistory, point].slice(-300)
        : state.batteryHistory;
      return { telemetry, batteryHistory: nextHistory };
    }),
  setDetections: (detections) => set({ detections }),
  setBatteryHistory: (batteryHistory) => set({ batteryHistory }),
  setEvents: (events) => set({ events }),
  setSimFaults: (simFaults) => set({ simFaults }),
  setLastSafetyAlert: (lastSafetyAlert) => set({ lastSafetyAlert }),
  setSimDrawerOpen: (simDrawerOpen) => set({ simDrawerOpen }),
  setAssistantState: (assistantState) => set({ assistantState }),
  setActiveTask: (activeTask) => set({ activeTask }),
}));
