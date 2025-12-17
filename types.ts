export interface AudioConfig {
  sampleRate: number;
}

export interface LiveSessionState {
  isConnected: boolean;
  isStreaming: boolean;
  error: string | null;
  volume: number; // 0 to 1 for visualizer
}

export enum SessionStatus {
  IDLE = 'idle',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  ERROR = 'error',
}

export interface ChatTurn {
  role: 'user' | 'ai';
  text: string;
  timestamp: number;
}