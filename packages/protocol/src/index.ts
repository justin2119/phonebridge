export const PROTOCOL_VERSION = 1;
export const DEFAULT_CONTROL_PORT = 47800;
export const PAIRING_TOKEN_TTL_MS = 120_000;

export interface PairingPayload {
  v: number;
  host: string;
  port: number;
  token: string;
  expiresAt: number;
}

export type ControlMessage =
  | { type: 'hello'; protocolVersion: number; deviceName: string; platform: 'android' }
  | { type: 'pair'; token: string }
  | { type: 'pair_ok'; sessionId: string }
  | { type: 'pair_rejected'; reason: 'bad_token' | 'expired' | 'busy' | 'version_mismatch' }
  | { type: 'stream_start'; codec: 'h264'; width: number; height: number; fps: number }
  | { type: 'stream_stop' }
  | { type: 'ping'; t: number }
  | { type: 'pong'; t: number };

export function isPairingExpired(payload: PairingPayload, now: number = Date.now()): boolean {
  return now >= payload.expiresAt;
}
