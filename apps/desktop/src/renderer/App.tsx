import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { DEFAULT_CONTROL_PORT, type SessionState } from '@phonebridge/protocol';
import { VideoPlayer, type FrameSize } from './VideoPlayer';
import { DisplayPage } from './DisplayPage';
import { SettingsPage } from './SettingsPage';
import { AboutPage } from './AboutPage';
import { IconBolt, IconDisplay, IconHome, IconInfo, IconPhone, IconSettings, IconShield, IconWifi } from './icons';
import { C, MONO, SANS } from './theme';
import { SCALE_OPTIONS, codecFor, useSettings, type ScaleMode } from './settings';
import { Segmented, cardStyle, ghostButton, pageLead, pageTitle } from './ui';

type Page = 'home' | 'display' | 'settings' | 'about';

const NAV: { key: Page; label: string; icon: ReactNode }[] = [
  { key: 'home', label: 'Accueil', icon: <IconHome /> },
  { key: 'display', label: 'Affichage', icon: <IconDisplay /> },
  { key: 'settings', label: 'Paramètres', icon: <IconSettings /> },
  { key: 'about', label: 'À propos', icon: <IconInfo /> },
];

const FEATURES = [
  { icon: <IconWifi size={20} />, title: "Point d'accès", text: 'Activé automatiquement' },
  { icon: <IconShield size={20} />, title: 'Connexion sécurisée', text: 'Aucune donnée en ligne' },
  { icon: <IconBolt size={20} />, title: 'Rapide & Simple', text: 'En 3 étapes seulement' },
];

const HIDDEN: CSSProperties = { display: 'none' };

const s: Record<string, CSSProperties> = {
  root: { display: 'flex', height: '100vh', background: C.bg, color: C.text, fontFamily: SANS, WebkitFontSmoothing: 'antialiased' },
  sidebar: { width: 220, flexShrink: 0, background: `linear-gradient(180deg, ${C.navy} 0%, ${C.navyDeep} 100%)`, color: '#fff', display: 'flex', flexDirection: 'column', padding: '24px 16px', boxSizing: 'border-box' },
  brand: { display: 'flex', alignItems: 'center', gap: 10, fontSize: 18, fontWeight: 700, marginBottom: 32 },
  brandIcon: { width: 34, height: 34, borderRadius: 10, background: 'rgba(255,255,255,0.15)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' },
  navItem: { display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 10, fontSize: 14, color: 'rgba(255,255,255,0.82)', cursor: 'pointer', border: 'none', background: 'transparent', width: '100%', textAlign: 'left', fontFamily: SANS, marginBottom: 4 },
  navActive: { background: C.blue, color: '#fff', boxShadow: '0 4px 14px rgba(42,125,250,0.35)' },
  sideFoot: { marginTop: 'auto', fontSize: 11, color: 'rgba(255,255,255,0.6)', lineHeight: 1.6 },
  main: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'auto', padding: '28px 36px', boxSizing: 'border-box' },
  pill: { display: 'inline-flex', alignItems: 'center', gap: 8, alignSelf: 'flex-start', padding: '6px 12px', borderRadius: 999, background: C.greenBg, color: C.green, fontSize: 12, fontWeight: 600 },
  centerCard: { ...cardStyle, marginTop: 24, alignItems: 'center', textAlign: 'center', padding: 32, gap: 20, width: 'auto' },
  btnPrimary: { display: 'inline-flex', alignItems: 'center', gap: 10, padding: '13px 26px', borderRadius: 12, border: 'none', background: C.blue, color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: SANS, boxShadow: '0 6px 18px rgba(42,125,250,0.35)' },
  btnDanger: { display: 'inline-flex', alignItems: 'center', gap: 10, padding: '13px 26px', borderRadius: 12, border: 'none', background: C.red, color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: SANS },
  disabled: { opacity: 0.45, cursor: 'not-allowed' },
  qrWrap: { padding: 14, background: '#fff', borderRadius: 14, border: `1px solid ${C.line}` },
  features: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 'auto', paddingTop: 24 },
  feature: { background: C.card, borderRadius: 14, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 4px 14px rgba(15,31,77,0.05)' },
  featIcon: { width: 42, height: 42, borderRadius: 12, background: '#e8f0fe', color: C.blue, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  footer: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: C.muted, fontFamily: MONO, marginTop: 24 },
};

function Stat({ children }: { children: ReactNode }) {
  return <div style={{ fontFamily: MONO, fontSize: 12, color: C.muted }}>{children}</div>;
}

export function App() {
  const [session, setSession] = useState<SessionState>({ status: 'idle' });
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [stats, setStats] = useState({ fps: 0, kbps: 0 });
  const [frameSize, setFrameSize] = useState<FrameSize | null>(null);
  const [page, setPage] = useState<Page>('home');
  const [settings, update, resetSettings] = useSettings();
  // True when the app itself entered fullscreen for a landscape stream, so it can leave again.
  const autoEntered = useRef(false);

  useEffect(() => {
    void window.phonebridge.getState().then(setSession);
    return window.phonebridge.onState(setSession);
  }, []);

  // Native window fullscreen state, driven by the Electron main process.
  useEffect(() => {
    void window.phonebridge.isFullscreen().then(setFullscreen);
    return window.phonebridge.onFullscreen((on) => {
      setFullscreen(on);
      // If the user leaves fullscreen themselves, do not re-enter or exit on their behalf later.
      if (!on) autoEntered.current = false;
    });
  }, []);

  // Escape leaves fullscreen.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void setWindowFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullscreen]);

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

  const stream = session.status === 'streaming' ? session.streamInfo ?? null : null;
  const streaming = stream !== null;
  const connected = session.status === 'connected' || session.status === 'streaming';
  const canStart = !busy && ['idle', 'expired', 'disconnected'].includes(session.status);
  const canStop = !busy && ['waiting', 'connected', 'streaming'].includes(session.status);
  const address = session.payload ? `${session.payload.host}:${session.payload.port}` : `:${DEFAULT_CONTROL_PORT}`;

  // Orientation comes from the decoded frames, so it follows the phone when it rotates.
  const frameOrientation: 'portrait' | 'landscape' | null = frameSize
    ? frameSize.width > frameSize.height
      ? 'landscape'
      : 'portrait'
    : null;

  useEffect(() => {
    if (!streaming) setFrameSize(null);
  }, [streaming]);

  // Auto fullscreen on landscape, leave it when the stream goes back to portrait or stops.
  useEffect(() => {
    const wantFullscreen = settings.autoFullscreenLandscape && streaming && frameOrientation === 'landscape';
    if (wantFullscreen) {
      if (!fullscreen && !autoEntered.current) {
        autoEntered.current = true;
        window.phonebridge
          .setFullscreen(true)
          .then(setFullscreen)
          .catch(() => {
            autoEntered.current = false;
          });
      }
    } else if (autoEntered.current) {
      autoEntered.current = false;
      if (fullscreen) {
        window.phonebridge.setFullscreen(false).then(setFullscreen).catch(() => undefined);
      }
    }
    // Only react to stream and orientation changes, not to the fullscreen flag itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streaming, frameOrientation, settings.autoFullscreenLandscape]);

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

  // Real window fullscreen through the main process. A manual change clears the auto-fullscreen state.
  async function setWindowFullscreen(on: boolean) {
    autoEntered.current = false;
    try {
      setFullscreen(await window.phonebridge.setFullscreen(on));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  const toggleFullscreen = () => void setWindowFullscreen(!fullscreen);

  // Forced orientation sets the frame shape; auto follows the decoded frames.
  const effectiveOrientation = settings.orientation === 'auto' ? frameOrientation : settings.orientation;
  const fill = settings.scale === 'fill';
  // Remplir: the box takes the full width and all the height left under the header, with no fixed cap.
  // Other modes keep the framed sizes so the picture keeps its shape.
  const normalVideoBox: CSSProperties = fill
    ? { width: '100%', height: 'calc(100vh - 230px)', minHeight: 360, maxHeight: 'none', alignSelf: 'stretch', borderRadius: 12, overflow: 'hidden' }
    : effectiveOrientation === 'portrait'
      ? { width: 'auto', aspectRatio: '9 / 16', height: 520, maxHeight: settings.resolution, alignSelf: 'center' }
      : {
          width: '100%',
          height: effectiveOrientation === 'landscape' ? 'calc(100vh - 250px)' : 520,
          minHeight: 300,
          maxHeight: settings.resolution,
        };
  // In fullscreen the video covers the whole screen, the frame is removed.
  const fullVideoBox: CSSProperties = {
    position: 'fixed',
    inset: 0,
    width: '100vw',
    height: '100vh',
    maxHeight: 'none',
    minHeight: 0,
    aspectRatio: 'auto',
    alignSelf: 'auto',
    borderRadius: 0,
    zIndex: 1000,
    background: '#000',
  };
  const videoBoxStyle = fullscreen ? fullVideoBox : normalVideoBox;
  // Fullscreen or landscape: the picture covers the whole box with no black bars.
  const fillViewport = fullscreen || effectiveOrientation === 'landscape';

  const renderStreaming = () => (
    <>
      <div style={fullscreen ? HIDDEN : s.pill}>● Connecté</div>
      <h1 style={fullscreen ? HIDDEN : pageTitle}>État de la connexion</h1>
      <p style={fullscreen ? HIDDEN : pageLead}>Votre écran est maintenant partagé sur cet ordinateur.</p>
      <section style={fullscreen ? { display: 'contents' } : s.centerCard}>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: C.greenBg, color: C.green, display: 'flex', alignItems: 'center', justifyContent: 'center', ...(fullscreen ? HIDDEN : {}) }}>
          <IconCheckLarge />
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, ...(fullscreen ? HIDDEN : {}) }}>Téléphone connecté !</div>
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {stream ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', ...(fullscreen ? HIDDEN : {}) }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <Segmented<ScaleMode> options={SCALE_OPTIONS} value={settings.scale} onChange={(v) => update({ scale: v })} />
                  <button type="button" onClick={toggleFullscreen} aria-pressed={fullscreen} style={ghostButton(fullscreen)}>
                    {fullscreen ? 'Quitter le plein écran' : 'Plein écran'}
                  </button>
                </div>
                <Stat>
                  FPS {stats.fps} / {stream.fps} · {stats.kbps} kbps · {frameSize?.width ?? stream.width}×{frameSize?.height ?? stream.height}
                </Stat>
              </div>
              <div style={videoBoxStyle} onDoubleClick={fullscreen ? () => void setWindowFullscreen(false) : undefined}>
                <VideoPlayer
                  stream={stream}
                  scale={settings.scale}
                  codec={codecFor(settings.h264Profile)}
                  hardwareAcceleration={settings.hardwareAcceleration}
                  smoothing={settings.smoothing}
                  pixelated={settings.pixelated}
                  fillViewport={fillViewport}
                  onStats={setStats}
                  onFrameSize={setFrameSize}
                />
                {fullscreen && (
                  <button
                    type="button"
                    onClick={() => void setWindowFullscreen(false)}
                    title="Quitter le plein écran (Échap)"
                    aria-label="Quitter le plein écran"
                    style={{
                      position: 'absolute',
                      top: 16,
                      right: 16,
                      zIndex: 1001,
                      padding: '8px 14px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.25)',
                      background: 'rgba(11,18,32,0.55)',
                      color: '#fff',
                      fontSize: 13,
                      fontWeight: 600,
                      fontFamily: SANS,
                      cursor: 'pointer',
                      opacity: 0.6,
                      backdropFilter: 'blur(6px)',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                    onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
                  >
                    Quitter (Échap)
                  </button>
                )}
              </div>
            </>
          ) : (
            <div style={{ height: 200, borderRadius: 12, background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.muted, fontSize: 14 }}>
              En attente du flux vidéo…
            </div>
          )}
        </div>
        {canStop && (
          <button onClick={stop} disabled={busy} style={{ ...s.btnDanger, ...(busy ? s.disabled : {}), ...(fullscreen ? HIDDEN : {}) }}>
            Arrêter le partage
          </button>
        )}
      </section>
    </>
  );

  const renderPairing = () => {
    const waiting = session.status === 'waiting' && qrUrl;
    return (
      <>
        <div style={s.pill}>● {waiting ? 'En attente du téléphone' : 'Prêt à connecter'}</div>
        <h1 style={pageTitle}>Connectez votre téléphone</h1>
        <p style={pageLead}>
          Cliquez sur le bouton ci-dessous pour générer un QR Code et établir une connexion en toute simplicité.
        </p>
        <section style={s.centerCard}>
          {waiting ? (
            <>
              <div style={s.qrWrap}>
                <img src={qrUrl} alt="QR code de connexion" width={220} height={220} style={{ display: 'block' }} />
              </div>
              <div style={{ fontFamily: MONO, fontSize: 13, color: C.muted }}>{address}</div>
              <div style={{ fontSize: 14, color: C.muted, maxWidth: 420 }}>
                Scannez ce code avec PhoneBridge Mobile sur le même réseau.
              </div>
            </>
          ) : (
            <div style={{ width: 220, height: 220, borderRadius: 16, background: 'linear-gradient(135deg,#e8f0fe,#f8fbff)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.blue }}>
              <IconPhone size={72} />
            </div>
          )}
          {canStart && (
            <button onClick={start} disabled={busy} style={{ ...s.btnPrimary, ...(busy ? s.disabled : {}) }}>
              Connecter mon téléphone
            </button>
          )}
          {canStop && !connected && (
            <button onClick={stop} disabled={busy} style={{ ...ghostButton(false), ...(busy ? s.disabled : {}) }}>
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

  return (
    <div style={s.root}>
      <aside style={fullscreen ? { ...s.sidebar, ...HIDDEN } : s.sidebar}>
        <div style={s.brand}>
          <span style={s.brandIcon}>
            <IconPhone size={18} />
          </span>
          PhoneBridge
        </div>
        {NAV.map((n) => (
          <button
            key={n.key}
            type="button"
            aria-current={page === n.key ? 'page' : undefined}
            onClick={() => setPage(n.key)}
            style={{ ...s.navItem, ...(page === n.key ? s.navActive : {}) }}
          >
            <span style={{ width: 18, display: 'inline-flex', justifyContent: 'center' }}>{n.icon}</span>
            {n.label}
          </button>
        ))}
        <div style={s.sideFoot}>
          <div>PhoneBridge v1.0.0</div>
          <div style={{ color: '#86efac', marginTop: 4 }}>✓ 100 % Gratuit</div>
        </div>
      </aside>
      <main style={fullscreen ? { ...s.main, padding: 0 } : s.main}>
        {page === 'home' && (connected ? renderStreaming() : renderPairing())}
        {page === 'display' && <DisplayPage settings={settings} update={update} />}
        {page === 'settings' && (
          <SettingsPage settings={settings} update={update} reset={resetSettings} host={session.payload?.host ?? null} />
        )}
        {page === 'about' && <AboutPage />}
        <div style={fullscreen ? HIDDEN : s.footer}>
          <span>PORT {DEFAULT_CONTROL_PORT}</span>
          <span>H.264 · ANNEX B · WEBCODECS</span>
        </div>
      </main>
    </div>
  );
}

function IconCheckLarge() {
  return (
    <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
