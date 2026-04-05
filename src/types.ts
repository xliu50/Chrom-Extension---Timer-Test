export type TimerStatus = 'idle' | 'running' | 'paused' | 'stopped';

export interface PauseEvent {
  pausedAt: number;
  resumedAt: number | null;
}

export interface TimerSession {
  id: string;
  tabId?: number;
  url: string;
  title: string;
  status: TimerStatus;
  startTime: number;
  endTime: number | null;
  elapsedMs: number;
  pauseEvents: PauseEvent[];
  widgetPosition: { x: number; y: number };
  widgetSize: { width: number; height: number };
  isMinimized: boolean;
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  startTime: number;
  endTime: number;
  totalElapsedMs: number;
  pauseCount: number;
  pauseEvents: PauseEvent[];
}

export interface ExtensionState {
  currentSession: TimerSession | null;
  history: HistoryItem[];
}
