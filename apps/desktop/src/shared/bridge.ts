import type { SessionState } from '@phonebridge/protocol';

export interface FramePacket {
  keyframe: boolean;
  timestamp: number;
  data: Uint8Array;
}

export interface PhoneBridgeApi {
  platform: string;
  startSession(): Promise<SessionState>;
  stopSession(): Promise<SessionState>;
  getState(): Promise<SessionState>;
  onState(cb: (state: SessionState) => void): () => void;
  onFrame(cb: (frame: FramePacket) => void): () => void;
}

declare global {
  interface Window {
    phonebridge: PhoneBridgeApi;
  }
}

export {};
