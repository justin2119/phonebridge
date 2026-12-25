import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { DEFAULT_CONTROL_PORT, TARGET_FPS, type SessionState } from '@phonebridge/protocol';
import { VideoPlayer, type ScaleMode } from './VideoPlayer';
import { C, MONO, SANS } from './theme';

const STATUS: Record<SessionState['status'], { label: string; color: string; text: string }> = {
  idle: { label: 'STANDBY', color: C.dim, text: 'No active session. Start a session to display the pairing code.' },
  waiting: { label: 'WAITING FOR HANDSHAKE', color: C.warn, text: 'Scan the code with PhoneBridge Mobile on the same network.' },
  connected: { label: 'HANDSHAKE OK', color: C.ok, text: 'Phone paired. Waiting for the stream to start.' },
  streaming: { label: 'STREAMING', color: C.ok, text: 'Live H.264 stream active.' },
  expired: { label: 'CODE EXPIRED', color: C.err, text: 'Pairing code expired. Start a new session.' },
  disconnected: { label: 'DISCONNECTED', color: C.err, text: 'Phone disconnected. Start a new session to reconnect.' },
};

const SCALE_OPTIONS: { value: ScaleMode; label: string }[] = [
  { value: '100', label: '100%' },
  { value: '75', label: '75%' },
  { value: '50', label: '50%' },
  { value: 'fit', label: 'FIT' },
  { value: 'fill', label: 'FILL' },
];

const STEPS = [
  'Connecter le téléphone au même réseau local ou au hotspot Windows.',
  'Ouvrir PhoneBridge Mobile et scanner le QR code.',
  "Valider l'autorisation MediaProjection pour lancer le flux H.264.",
];

const s = {
  root: { display: 'flex', flexDirection: 'column', height: '100vh', background: C.bg, color: C.text, fontFamily: SANS, WebkitFontSmoothing: 'antialiased' } as CSSProperties,
  header: { display: 'flex', flexDirection: 'column', borderBottom: `1px solid ${C.border}`, background: C.panel } as CSSProperties,
  headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '10px 16px' } as CSSProperties,
  toolRow: { display: 'flex', alignItems: 'center', gap: 8, padding: '6px 16px', borderTop: `1px solid ${C.border}` } as CSSProperties,
  brand: { fontFamily: MONO, fontSize: 13, fontWeight: 700, letterSpacing: 2 } as CSSProperties,
  tag: { fontFamily: MONO, fontSize: 10, letterSpacing: 1, color: C.dim } as CSSProperties,
  telemetry: { fontFamily: MONO, fontSize: 11, color: C.muted } as CSSProperties,
  main: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' } as CSSProperties,
  footer: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, padding: '6px 16px', borderTop: `1px solid ${C.border}`, background: C.panel, fontFamily: MONO, fontSize: 11, color: C.muted } as CSSProperties,
  frame: { position: 'relative', border: `1px solid ${C.border}`, background: 'rgba(24,24,27,0.6)', padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 } as CSSProperties,
  qrBox: { background: '#ffffff', padding: 12, border: `1px solid ${C.borderStrong}` } as CSSProperties,
  stepRow: { display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 0', borderBottom: `1px solid ${C.border}`, fontSize: 13, color: C.muted } as CSSProperties,
  stepBadge: { flexShrink: 0, fontFamily: MONO, fontSize: 11, color: C.text, border: `1px solid ${C.borderStrong}`, background: C.panelAlt, padding: '3px 6px' } as CSSProperties,
  button: { fontFamily: MONO, fontSize: 12, letterSpacing: 1, padding: '7px 14px', border: `1px solid ${C.borderStrong}`, background: C.panelAlt, color: C.text, cursor: 'pointer', borderRadius: 0 } as CSSProperties,
  buttonActive: { borderColor: C.text, color: C.text, background: C.border } as CSSProperties,
  buttonDisabled: { opacity: 0.4, cursor: 'not-allowed' } as CSSProperties,
};

function Button({ onClick, disabled, active, children }: { onClick: () => void; disabled?: boolean; active?: boolean; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{ ...s.button, ...(active ? s.buttonActive : {}), ...(disabled ? s.buttonDisabled : {}) }}
    >
      {children}
    </button>
  );
}

function Corners() {
  const base: CSSProperties = { position: 'absolute', width: 10, height: 10, borderColor: C.borderStrong, borderStyle: 'solid', borderWidth: 0 };
  return (
    <>
      <span style={{ ...base, top: -1, left: -1, borderTopWidth: 1, borderLeftWidth: 1 }} />
      <span style={{ ...base, top: -1, right: -1, borderTopWidth: 1, borderRightWidth: 1 }} />
      <span style={{ ...base, bottom: -1, left: -1, borderBottomWidth: 1, borderLeftWidth: 1 }} />
      <span style={{ ...base, bottom: -1, right: -1, borderBottomWidth: 1, borderRightWidth: 1 }} />
    </>
  );
}

export function App() {
  const [session, setSession] = useState<SessionState>({ status: 'idle' });
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scale, setScale] = useState<ScaleMode>('fit');
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    void window.phonebridge.getState().then(setSession);
    return window.phonebridge.onState(setSession);
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  // QR encodes the PairingPayload JSON defined in packages/protocol.
  useEffect(() => {
    if (!session.payload) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(JSON.stringify(session.payload), { width: 240, margin: 1, errorCorrectionLevel: 'M' })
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

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const canStart = !busy && ['idle', 'expired', 'disconnected'].includes(session.status);
  const canStop = !busy && ['waiting', 'connected', 'streaming'].includes(session.status);
  const st = STATUS[session.status];
  const stream = session.status === 'streaming' ? session.streamInfo ?? null : null;
  const orientation = stream ? (stream.height >= stream.width ? 'PORTRAIT' : 'LANDSCAPE') : 'AUTO';
  const address = session.payload ? `${session.payload.host}:${session.payload.port}` : `:${DEFAULT_CONTROL_PORT}`;

  return (
    <div style={s.root}>
      <header style={s.header}>
        <div style={s.headerRow}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={s.brand}>PHONEBRIDGE</span>
            <span style={s.tag}>DESKTOP WORKSTATION v0.1.0</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: MONO, fontSize: 11, border: `1px solid ${C.borderStrong}`, padding: '4px 8px', color: C.text }}>
              <span style={{ width: 7, height: 7, background: st.color }} />
              {st.label}
            </span>
            <span style={s.telemetry}>TCP {address}</span>
            <span style={s.telemetry}>TARGET {stream?.fps ?? TARGET_FPS} FPS</span>
          </div>
        </div>
        {session.status === 'streaming' && (
          <div style={s.toolRow}>
            <span style={{ ...s.tag, marginRight: 8 }}>SCALE</span>
            {SCALE_OPTIONS.map((opt) => (
              <Button key={opt.value} active={scale === opt.value} onClick={() => setScale(opt.value)}>
                {opt.label}
              </Button>
            ))}
            <span style={{ ...s.tag, margin: '0 8px 0 16px' }}>ORIENTATION {orientation}</span>
            <span style={{ flex: 1 }} />
            <Button onClick={toggleFullscreen} active={fullscreen}>
              {fullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}
            </Button>
          </div>
        )}
      </header>

      <main style={s.main}>
        {stream ? (
          <VideoPlayer stream={stream} mode={scale} />
        ) : (
          <div style={{ padding: 24, display: 'grid', gridTemplateColumns: 'minmax(260px, 320px) 1fr', gap: 24, alignItems: 'start' }}>
            <section style={s.frame}>
              <Corners />
              <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 2, color: C.muted }}>APPAIRAGE DU PÉRIPHÉRIQUE</div>
              {session.status === 'waiting' && qrUrl ? (
                <div style={s.qrBox}>
                  <img src={qrUrl} alt="Pairing QR code" width={240} height={240} style={{ display: 'block' }} />
                </div>
              ) : (
                <div style={{ width: 264, height: 264, border: `1px dashed ${C.borderStrong}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 11, color: C.dim }}>
                  NO PAIRING CODE
                </div>
              )}
              <div style={{ fontFamily: MONO, fontSize: 12, color: C.text }}>{address}</div>
            </section>

            <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div>
                <div style={{ fontFamily: MONO, fontSize: 11, letterSpacing: 2, color: C.dim, marginBottom: 6 }}>STATUS</div>
                <div style={{ fontSize: 14, color: C.text }}>{st.text}</div>
                {session.deviceName && (
                  <div style={{ fontFamily: MONO, fontSize: 11, color: C.muted, marginTop: 6 }}>DEVICE {session.deviceName}</div>
                )}
              </div>

              <div>
                {STEPS.map((step, i) => (
                  <div key={step} style={{ ...s.stepRow, ...(i === 0 ? { borderTop: `1px solid ${C.border}` } : {}) }}>
                    <span style={s.stepBadge}>[0{i + 1}]</span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>

              {error && (
                <div role="alert" style={{ fontFamily: MONO, fontSize: 12, color: C.err, border: `1px solid ${C.err}`, padding: '8px 10px' }}>
                  {error}
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                {canStart && <Button onClick={start}>START SESSION</Button>}
                {canStop && <Button onClick={stop}>STOP SESSION</Button>}
              </div>
            </section>
          </div>
        )}
      </main>

      <footer style={s.footer}>
        <span>ENCODER: H.264 BASELINE (ANNEX B) | DECODER: WEBCODECS API</span>
        <span>PORT: {DEFAULT_CONTROL_PORT}</span>
        <span>
          {stream ? `STREAM: ${stream.width}x${stream.height} @ ${stream.fps} FPS` : 'STANDBY: 0 FPS | 0 KB/S'}
        </span>
      </footer>
    </div>
  );
}
