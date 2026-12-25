import net from 'node:net';
import os from 'node:os';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import {
  DEFAULT_CONTROL_PORT,
  FRAME_FLAG_KEYFRAME,
  FRAME_HEADER_BYTES,
  MAX_FRAME_BYTES,
  PAIRING_TOKEN_TTL_MS,
  PROTOCOL_VERSION,
  type ControlMessage,
  type PairingPayload,
  type SessionState,
  type SessionStatus,
  type StreamInfo,
} from '@phonebridge/protocol';
import type { FramePacket } from '../shared/bridge';

type RejectReason = Extract<ControlMessage, { type: 'pair_rejected' }>['reason'];

const HANDSHAKE_TIMEOUT_MS = 10_000;
const KEEPALIVE_DELAY_MS = 5_000;
const LIVE_STATUSES: SessionStatus[] = ['waiting', 'connected', 'streaming'];

/**
 * Local TCP server that accepts one paired phone.
 * Control messages are newline-delimited JSON until stream_start; afterwards the
 * phone sends length-prefixed binary H.264 frames (see FRAME_HEADER_BYTES in protocol).
 * Events: 'state' (SessionState), 'frame' (FramePacket).
 */
export class StreamServer extends EventEmitter {
  private server: net.Server | null = null;
  private sockets = new Set<net.Socket>();
  private payload: PairingPayload | null = null;
  private token = '';
  private paired: net.Socket | null = null;
  private deviceName: string | undefined;
  private streamInfo: StreamInfo | undefined;
  private expiryTimer: NodeJS.Timeout | null = null;
  private state: SessionState = { status: 'idle' };

  getState(): SessionState {
    return this.state;
  }

  async start(): Promise<SessionState> {
    await this.stop();
    const host = pickLanAddress();
    if (!host) {
      throw new Error('No LAN IPv4 address found. Connect to Wi-Fi or turn on the Windows Wi-Fi Hotspot first.');
    }
    this.token = crypto.randomBytes(16).toString('hex');
    const expiresAt = Date.now() + PAIRING_TOKEN_TTL_MS;
    this.payload = { v: PROTOCOL_VERSION, host, port: DEFAULT_CONTROL_PORT, token: this.token, expiresAt };

    const server = net.createServer((socket) => this.onConnection(socket, expiresAt));
    await new Promise<void>((resolve, reject) => {
      const onError = (err: Error) => reject(err);
      server.once('error', onError);
      server.listen(DEFAULT_CONTROL_PORT, '0.0.0.0', () => {
        server.off('error', onError);
        resolve();
      });
    });
    this.server = server;
    this.expiryTimer = setTimeout(() => this.onPairingExpired(), PAIRING_TOKEN_TTL_MS);
    this.publish('waiting');
    return this.state;
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (this.expiryTimer) {
      clearTimeout(this.expiryTimer);
      this.expiryTimer = null;
    }
    const paired = this.paired;
    this.paired = null;
    for (const socket of this.sockets) {
      if (socket === paired) {
        socket.end(JSON.stringify({ type: 'stream_stop' }) + '\n');
      } else {
        socket.destroy();
      }
    }
    this.sockets.clear();
    this.payload = null;
    this.token = '';
    this.deviceName = undefined;
    this.streamInfo = undefined;
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
    if (this.state.status !== 'idle') this.publish('idle');
  }

  private publish(status: SessionStatus): void {
    this.state = {
      status,
      payload: LIVE_STATUSES.includes(status) && this.payload ? this.payload : undefined,
      deviceName: this.deviceName,
      streamInfo: this.streamInfo,
    };
    this.emit('state', this.state);
  }

  private onPairingExpired(): void {
    this.expiryTimer = null;
    if (this.paired) return;
    void this.stop().then(() => this.publish('expired'));
  }

  private onConnection(socket: net.Socket, expiresAt: number): void {
    if (this.paired) {
      socket.end(JSON.stringify({ type: 'pair_rejected', reason: 'busy' }) + '\n');
      return;
    }
    this.sockets.add(socket);
    socket.setNoDelay(true);
    // Keep-alive probes detect a dead Wi-Fi or hotspot link instead of leaving a silent half-open socket.
    socket.setKeepAlive(true, KEEPALIVE_DELAY_MS);

    let phase: 'control' | 'frames' = 'control';
    let helloOk = false;
    let helloName = 'Android device';
    let buf: Buffer = Buffer.alloc(0);
    const handshakeTimer = setTimeout(() => socket.destroy(), HANDSHAKE_TIMEOUT_MS);

    const send = (msg: ControlMessage) => {
      socket.write(JSON.stringify(msg) + '\n');
    };
    const reject = (reason: RejectReason) => {
      send({ type: 'pair_rejected', reason });
      socket.destroy();
    };

    const handleControl = (line: string) => {
      let msg: ControlMessage;
      try {
        msg = JSON.parse(line) as ControlMessage;
      } catch {
        reject('bad_token');
        return;
      }
      switch (msg.type) {
        case 'hello':
          if (msg.protocolVersion !== PROTOCOL_VERSION) {
            reject('version_mismatch');
            return;
          }
          helloOk = true;
          helloName = msg.deviceName;
          return;
        case 'pair': {
          if (!helloOk) return reject('version_mismatch');
          if (!this.payload || Date.now() >= expiresAt) return reject('expired');
          if (this.paired) return reject('busy');
          if (!tokensMatch(msg.token, this.token)) return reject('bad_token');
          clearTimeout(handshakeTimer);
          this.paired = socket;
          this.deviceName = helloName;
          if (this.expiryTimer) {
            clearTimeout(this.expiryTimer);
            this.expiryTimer = null;
          }
          send({ type: 'pair_ok', sessionId: crypto.randomUUID() });
          this.publish('connected');
          return;
        }
        case 'stream_start':
          if (this.paired !== socket) return reject('bad_token');
          this.streamInfo = { codec: msg.codec, width: msg.width, height: msg.height, fps: msg.fps };
          phase = 'frames';
          this.publish('streaming');
          return;
        default:
          return;
      }
    };

    const drain = () => {
      if (phase === 'control') {
        let idx = buf.indexOf(0x0a);
        while (phase === 'control' && idx !== -1) {
          const line = buf.subarray(0, idx).toString('utf8');
          buf = buf.subarray(idx + 1);
          handleControl(line);
          if (socket.destroyed) return;
          idx = buf.indexOf(0x0a);
        }
      }
      if (phase === 'frames' && this.paired === socket) {
        while (buf.length >= FRAME_HEADER_BYTES) {
          const len = buf.readUInt32BE(0);
          if (len > MAX_FRAME_BYTES) {
            socket.destroy();
            return;
          }
          if (buf.length < FRAME_HEADER_BYTES + len) break;
          const keyframe = (buf[4] & FRAME_FLAG_KEYFRAME) !== 0;
          const timestamp = Number(buf.readBigUInt64BE(5));
          const data = new Uint8Array(buf.subarray(FRAME_HEADER_BYTES, FRAME_HEADER_BYTES + len));
          buf = buf.subarray(FRAME_HEADER_BYTES + len);
          const packet: FramePacket = { keyframe, timestamp, data };
          this.emit('frame', packet);
        }
      }
    };

    socket.on('data', (chunk: Buffer) => {
      buf = Buffer.concat([buf, chunk]);
      drain();
    });
    socket.on('error', () => socket.destroy());
    socket.on('close', () => {
      clearTimeout(handshakeTimer);
      this.sockets.delete(socket);
      if (this.paired === socket) {
        void this.stop().then(() => this.publish('disconnected'));
      }
    });
  }
}

function tokensMatch(received: string, expected: string): boolean {
  if (!expected) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Prefers the Windows Wi-Fi Hotspot subnet (192.168.137.x), then other private LAN ranges. */
function pickLanAddress(): string | null {
  const candidates: string[] = [];
  for (const infos of Object.values(os.networkInterfaces())) {
    for (const info of infos ?? []) {
      if (info.family === 'IPv4' && !info.internal) candidates.push(info.address);
    }
  }
  return (
    candidates.find((a) => a.startsWith('192.168.137.')) ??
    candidates.find((a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a)) ??
    candidates[0] ??
    null
  );
}
