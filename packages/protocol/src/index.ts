export const PROTOCOL_VERSION = 1;
export const DEFAULT_CONTROL_PORT = 47800;
export const PAIRING_TOKEN_TTL_MS = 120_000;

// Binary frame wire format (after the pair_ok and stream_start JSON lines):
// [4 bytes uint32 BE payload length][1 byte flags][8 bytes uint64 BE timestamp in microseconds][payload]
// payload is one Annex B H.264 access unit (start-code delimited NAL units).
export const FRAME_HEADER_BYTES = 13;
export const FRAME_FLAG_KEYFRAME = 0x01;
export const MAX_FRAME_BYTES = 8 * 1024 * 1024;
// Level 3.2 (avc1.42E020) allows 60 FPS at up to 1280x720 macroblock throughput. Level 3.1 only allows 30 FPS.
export const VIDEO_CODEC = 'avc1.42E020';
export const TARGET_FPS = 60;

export interface PairingPayload {
  v: number;
  host: string;
  port: number;
  token: string;
  expiresAt: number;
}

export interface StreamInfo {
  codec: 'h264';
  width: number;
  height: number;
  fps: number;
}

export type ControlMessage =
  | { type: 'hello'; protocolVersion: number; deviceName: string; platform: 'android' }
  | { type: 'pair'; token: string }
  | { type: 'pair_ok'; sessionId: string }
  | { type: 'pair_rejected'; reason: 'bad_token' | 'expired' | 'busy' | 'version_mismatch' }
  | ({ type: 'stream_start' } & StreamInfo)
  | { type: 'stream_stop' }
  | { type: 'ping'; t: number }
  | { type: 'pong'; t: number };

export type SessionStatus = 'idle' | 'waiting' | 'connected' | 'streaming' | 'expired' | 'disconnected';

export interface SessionState {
  status: SessionStatus;
  payload?: PairingPayload;
  deviceName?: string;
  streamInfo?: StreamInfo;
}

export function isPairingExpired(payload: PairingPayload, now: number = Date.now()): boolean {
  return now >= payload.expiresAt;
}
