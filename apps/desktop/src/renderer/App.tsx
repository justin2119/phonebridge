import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { SessionState } from '@phonebridge/protocol';
import { VideoPlayer } from './VideoPlayer';

const STATUS_TEXT: Record<SessionState['status'], string> = {
  idle: 'No active session',
  waiting: 'Waiting for connection. Scan the QR code with the PhoneBridge Android app.',
  connected: 'Phone connected. Waiting for the stream to start.',
  streaming: 'Streaming active',
  expired: 'Pairing code expired. Start a new session.',
  disconnected: 'Phone disconnected. Start a new session to reconnect.',
};

export function App() {
  const [session, setSession] = useState<SessionState>({ status: 'idle' });
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void window.phonebridge.getState().then(setSession);
    return window.phonebridge.onState(setSession);
  }, []);

  // QR encodes the PairingPayload JSON defined in packages/protocol.
  useEffect(() => {
    if (!session.payload) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(JSON.stringify(session.payload), { width: 260, margin: 1, errorCorrectionLevel: 'M' })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [session.payload]);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      setSession(await window.phonebridge.startSession());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      setSession(await window.phonebridge.stopSession());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const canStart = !busy && ['idle', 'expired', 'disconnected'].includes(session.status);
  const canStop = !busy && ['waiting', 'connected', 'streaming'].includes(session.status);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: 24, maxWidth: 1000 }}>
      <h1>PhoneBridge</h1>
      <p>
        <strong>Status:</strong> {STATUS_TEXT[session.status]}
      </p>
      {session.deviceName && <p>Device: {session.deviceName}</p>}
      {session.payload && (
        <p>
          Address: {session.payload.host}:{session.payload.port}
        </p>
      )}
      {error && <p role="alert" style={{ color: '#b00020' }}>{error}</p>}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        {canStart && <button onClick={start}>Start session</button>}
        {canStop && <button onClick={stop}>Stop session</button>}
      </div>
      {session.status === 'waiting' && qrUrl && (
        <img src={qrUrl} alt="Pairing QR code" width={260} height={260} style={{ marginBottom: 16 }} />
      )}
      <VideoPlayer stream={session.status === 'streaming' ? session.streamInfo ?? null : null} />
    </main>
  );
}
