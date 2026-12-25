import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { DEFAULT_CONTROL_PORT, TARGET_FPS, type SessionState } from '@phonebridge/protocol';
import { VideoPlayer, type ScaleMode } from './VideoPlayer';
import { C, MONO, SANS } from './theme';

const SCALE_OPTIONS: { value: ScaleMode; label: string }[] = [
  { value: '100', label: '100%' },
  { value: '75', label: '75%' },
  { value: '50', label: '50%' },
  { value: 'fit', label: 'Ajuster' },
];

const FEATURES = [
  { icon: '\u{1F4F6}', title: "Point d'accès", text: 'Activé automatiquement' },
  { icon: '\u{1F512}', title: 'Connexion sécurisée', text: 'Aucune donnée en ligne' },
  { icon: '\u26A1', title: 'Rapide & Simple', text: 'En 3 étapes seulement' },
];

const NAV = [
  { key: 'home', label: 'Accueil', icon: '\u2302' },
  { key: 'settings', label: 'Paramètres', icon: '\u2699' },
  { key: 'about', label: 'À propos', icon: '\u24D8' },
];

const s: Record<string, CSSProperties> = {
  root: { display: 'flex', height: '100vh', background: C.bg, color: C.text, fontFamily: SANS, WebkitFontSmoothing: 'antialiased' },
  sidebar: { width: 220, flexShrink: 0, background: `linear-gradient(180deg, ${C.navy} 0%, ${C.navyDeep} 100%)`, color: '#fff', display: 'flex', flexDirection: 'column', padding: '24px 16px', boxSizing: 'border-box' },
  brand: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 700, marginBottom: 32 },
  navItem: { display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 10, fontSize: 14, color: 'rgba(255,255,255,0.82)', cursor: 'pointer', border: 'none', background: 'transparent', width: '100%', textAlign: 'left', fontFamily: SANS, marginBottom: 4 },
  navActive: { background: C.blue, color: '#fff', boxShadow: '0 4px 14px rgba(42,125,250,0.35)' },
  sideFoot: { marginTop: 'auto', fontSize: 11, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 },
  main: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'auto', padding: '28px 36px', boxSizing: 'border-box' },
  pill: { display: 'inline-flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start', padding: '6px 12px', borderRadius: 999, background: C.greenBg, color: C.green, fontSize: 12, fontWeight: 600 },
  h1: { fontSize: 30, fontWeight: 700, margin: '14px 0 8px', color: C.text },
  lead: { fontSize: 14, color: C.muted, margin: 0, maxWidth: 620, lineHeight: 1.6 },
  card: { background: C.card, borderRadius: 16, boxShadow: '0 10px 30px rgba(15,31,77,0.08)', padding: 32, marginTop: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center' },
  btnPrimary: { display: 'inline-flex', alignItems: 'center', gap: 10, padding: '13px 26px', borderRadius: 12, border: 'none', background: C.blue, color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: SANS, boxShadow: '0 6px 18px rgba(42,125,250,0.35)' },
  btnDanger: { display: 'inline-flex', alignItems: 'center', gap: 10, padding: '13px 26px', borderRadius: 12, border: 'none', background: C.red, color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: SANS },
  btnGhost: { padding: '8px 14px', borderRadius: 10, border: `1px solid ${C.line}`, background: C.card, color: C.text, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: SANS },
  btnGhostActive: { background: C.blue, borderColor: C.blue, color: '#fff' },
  disabled: { opacity: 0.45, cursor: 'not-allowed' },
  qrWrap: { padding: 14, background: '#fff', borderRadius: 14, border: `1px solid ${C.line}` },
  features: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 'auto', paddingTop: 24 },
  feature: { background: C.card, borderRadius: 14, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 4px 14px rgba(15,31,77,0.05)' },
  featIcon: { width: 42, height: 42, borderRadius: 12, background: '#e8f0fe', color: C.blue, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 },
  footer: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: C.muted, fontFamily: MONO, marginTop: 16 },
};

function Btn({ children, onClick, disabled, active, style }: { children: ReactNode; onClick: () => void; disabled?: boolean; active?: boolean; style?: CSSProperties }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{ ...s.btnGhost, ...(active ? s.btnGhostActive : {}), ...(disabled ? s.disabled : {}), ...style }}
    >
      {children}
    </button>
  );
}

export function App() {
  const [session, setSession] = useState<SessionState>({ status: 'idle' });
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scale, setScale] = useState<ScaleMode>('fit');
  const [fullscreen, setFullscreen] = useState(false);
  const [stats, setStats] = useState({ fps: 0, kbps: 0 });
  const [page, setPage] = useState<'home' | 'settings' | 'about'>('home');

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
    QRCode.toDataURL(JSON.stringify(session.payload), { width: 220, margin: 1, errorCorrectionLevel: 'M' })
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

  const stream = session.status === 'streaming' ? session.streamInfo ?? null : null;
  const connected = session.status === 'connected' || session.status === 'streaming';
  const canStart = !busy && ['idle', 'expired', 'disconnected'].includes(session.status);
  const canStop = !busy && ['waiting', 'connected', 'streaming'].includes(session.status);

  const renderHome = () => {
    if (connected) {
      return (
        <>
          <div style={s.pill}>● Connecté</div>
          <h1 style={s.h1}>État de la connexion</h1>
          <p style={s.lead}>Votre écran est maintenant partagé sur cet ordinateur.</p>
          <section style={s.card}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: C.greenBg, color: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 700 }}>✓</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>Téléphone connecté !</div>
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
              {stream ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {SCALE_OPTIONS.map((o) => (
                        <Btn key={o.value} active={scale === o.value} onClick={() => setScale(o.value)}>{o.label}</Btn>
                      ))}
                      <Btn onClick={toggleFullscreen} active={fullscreen}>{fullscreen ? 'Quitter le plein écran' : 'Plein écran'}</Btn>
                    </div>
                    <div style={{ fontFamily: MONO, fontSize: 12, color: C.muted }}>
                      FPS {stats.fps} / {stream.fps} · {stats.kbps} kbps · {stream.width}×{stream.height}
                    </div>
                  </div>
                  <div style={{ height: 360, display: 'flex' }}>
                    <VideoPlayer stream={stream} mode={scale} onStats={setStats} />
                  </div>
                </>
              ) : (
                <div style={{ height: 200, borderRadius: 12, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.muted, fontSize: 14 }}>
                  En attente du flux vidéo…
                </div>
              )}
            </div>
            {canStop && (
              <button onClick={stop} disabled={busy} style={{ ...s.btnDanger, ...(busy ? s.disabled : {}) }}>
                Arrêter le partage
              </button>
            )}
          </section>
        </>
      );
    }

    const waiting = session.status === 'waiting' && qrUrl;
    return (
      <>
        <div style={s.pill}>● {waiting ? 'En attente du téléphone' : 'Prêt à connecter'}</div>
        <h1 style={s.h1}>Connectez votre téléphone</h1>
        <p style={s.lead}>
          Cliquez sur le bouton ci-dessous pour générer un QR Code et établir une connexion en toute simplicité.
        </p>
        <section style={s.card}>
          {waiting ? (
            <>
              <div style={s.qrWrap}>
                <img src={qrUrl} alt="QR code de connexion" width={220} height={220} style={{ display: 'block' }} />
              </div>
              <div style={{ fontFamily: MONO, fontSize: 13, color: C.muted }}>
                {session.payload?.host}:{session.payload?.port}
              </div>
              <div style={{ fontSize: 14, color: C.muted, maxWidth: 420 }}>
                Scannez ce code avec PhoneBridge Mobile sur le même réseau.
              </div>
            </>
          ) : (
            <div style={{ width: 220, height: 220, borderRadius: 16, background: 'linear-gradient(135deg,#e8f0fe,#f8fbff)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 64 }}>
              💻📱
            </div>
          )}
          {canStart && (
            <button onClick={start} disabled={busy} style={{ ...s.btnPrimary, ...(busy ? s.disabled : {}) }}>
              Connecter mon téléphone
            </button>
          )}
          {canStop && !connected && (
            <button onClick={stop} disabled={busy} style={{ ...s.btnGhost, ...(busy ? s.disabled : {}) }}>
              Annuler
            </button>
          )}
          {error && <div role="alert" style={{ color: C.red, fontSize: 13 }}>{error}</div>}
          {session.status === 'expired' && <div style={{ color: C.amber, fontSize: 13 }}>Le code a expiré. Relancez la connexion.</div>}
        </section>
        <div style={s.features}>
          {FEATURES.map((f) => (
            <div key={f.title} style={s.feature}>
              <div style={s.featIcon}>{f.icon}</div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{f.title}</div>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{f.text}</div>
              </div>
            </div>
          ))}
        </div>
      </>
    );
  };

  const renderSettings = () => (
    <>
      <h1 style={s.h1}>Paramètres</h1>
      <section style={s.card}>
        <div style={{ fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
          Port de contrôle : {DEFAULT_CONTROL_PORT}<br />
          FPS cible : {TARGET_FPS}<br />
          Codec : H.264 Baseline (Annex B), décodage WebCodecs
        </div>
      </section>
    </>
  );

  const renderAbout = () => (
    <>
      <h1 style={s.h1}>À propos</h1>
      <section style={s.card}>
        <div style={{ fontSize: 14, color: C.muted, lineHeight: 1.6 }}>
          PhoneBridge Desktop v0.1.0<br />
          Affichez l'écran de votre téléphone Android sur votre ordinateur, sans câble et sans Internet.
        </div>
      </section>
    </>
  );

  return (
    <div style={s.root}>
      <aside style={s.sidebar}>
        <div style={s.brand}>
          <span style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(255,255,255,0.15)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>📱</span>
          PhoneBridge
        </div>
        {NAV.map((n) => (
          <button key={n.key} onClick={() => setPage(n.key as typeof page)} style={{ ...s.navItem, ...(page === n.key ? s.navActive : {}) }}>
            <span style={{ width: 18, textAlign: 'center' }}>{n.icon}</span>
            {n.label}
          </button>
        ))}
        <div style={s.sideFoot}>
          <div>PhoneBridge v0.1.0</div>
          <div style={{ color: '#86efac', marginTop: 4 }}>✓ 100 % Gratuit</div>
        </div>
      </aside>
      <main style={s.main}>
        {page === 'home' && renderHome()}
        {page === 'settings' && renderSettings()}
        {page === 'about' && renderAbout()}
        <div style={s.footer}>
          <span>PORT {DEFAULT_CONTROL_PORT}</span>
          <span>H.264 BASELINE · ANNEX B · WEBCODECS</span>
        </div>
      </main>
    </div>
  );
}
