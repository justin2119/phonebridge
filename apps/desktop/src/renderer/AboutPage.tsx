import type { CSSProperties, ReactNode } from 'react';
import { Card, pageLead, pageTitle } from './ui';
import { C, MONO, SANS } from './theme';
import { IconCheck, IconPhone, IconShield, IconWifi, IconBolt } from './icons';

const APP_VERSION = 'v1.0.0';
const BUILD = 'Build 2026.12';

const AUTHOR = {
  name: 'Justin BINA',
  alias: 'BINA TOYI / Justin.dev',
  roles: ['Solutions Architect & Lead Developer', 'Founder & CEO, ErreurZéro / B-SOLUTIONS'],
  github: 'https://github.com/justin2119',
  email: 'justin2119@gmail.com',
};

const REPO_URL = 'https://github.com/justin2119/phonebridge';

const STACK: { platform: string; items: string[] }[] = [
  {
    platform: 'Desktop',
    items: ['Electron 33', 'React 19', 'TypeScript', 'Vite 6', 'WebCodecs VideoDecoder API', 'HTML5 Canvas'],
  },
  {
    platform: 'Mobile',
    items: ['Flutter 3.24', 'Android MediaProjection', 'MediaCodec H.264 Baseline'],
  },
];

const PROTOCOL_FIELDS: { name: string; size: string }[] = [
  { name: 'Length', size: '4 octets' },
  { name: 'Flags', size: '1 octet' },
  { name: 'Timestamp', size: '8 octets' },
];

const FEATURES: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <IconBolt size={20} />, title: 'Miroir basse latence', text: 'Jusqu\u2019à 60 FPS' },
  { icon: <IconWifi size={20} />, title: 'Wi-Fi ou point d\u2019accès', text: 'Connexion directe locale' },
  { icon: <IconShield size={20} />, title: 'Hors ligne', text: 'Aucune Internet requis, 100 % privé' },
  { icon: <IconCheck size={20} />, title: '100 % gratuit', text: 'Open source, licence MIT' },
];

const badge: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  padding: '4px 10px',
  borderRadius: 999,
  background: '#e8f0fe',
  color: C.blue,
  fontSize: 12,
  fontWeight: 600,
  fontFamily: SANS,
};

const chip: CSSProperties = {
  display: 'inline-flex',
  padding: '5px 11px',
  borderRadius: 8,
  background: '#f1f5f9',
  color: C.text,
  fontSize: 12,
  fontWeight: 600,
  fontFamily: MONO,
};

const label: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: 1, color: C.muted, textTransform: 'uppercase', marginBottom: 8 };

const linkStyle: CSSProperties = { color: C.blue, fontWeight: 600, textDecoration: 'none', fontSize: 14 };

export function AboutPage() {
  return (
    <>
      <h1 style={pageTitle}>À propos</h1>
      <p style={pageLead}>Affichez l'écran de votre téléphone Android sur votre ordinateur, sans câble et sans Internet.</p>

      <section
        style={{
          marginTop: 20,
          borderRadius: 16,
          padding: 28,
          background: `linear-gradient(135deg, ${C.navy} 0%, ${C.navyDeep} 100%)`,
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          boxShadow: '0 10px 30px rgba(15,31,77,0.18)',
        }}
      >
        <span
          style={{
            width: 64,
            height: 64,
            borderRadius: 16,
            background: 'rgba(255,255,255,0.15)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <IconPhone size={32} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 24, fontWeight: 700 }}>PhoneBridge Desktop</div>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>
            Connecter • Partager • Profiter
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
          <span style={{ ...badge, background: 'rgba(255,255,255,0.18)', color: '#fff' }}>{APP_VERSION}</span>
          <span style={{ ...badge, background: 'rgba(255,255,255,0.12)', color: '#fff', fontFamily: MONO }}>{BUILD}</span>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 20, marginTop: 20 }}>
        <Card title="Auteur" subtitle="Créateur de PhoneBridge">
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, color: C.text }}>{AUTHOR.name}</div>
            <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{AUTHOR.alias}</div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {AUTHOR.roles.map((r) => (
              <span key={r} style={badge}>
                {r}
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
            <a href={AUTHOR.github} target="_blank" rel="noreferrer" style={linkStyle}>
              GitHub : justin2119
            </a>
            <a href={`mailto:${AUTHOR.email}`} style={linkStyle}>
              {AUTHOR.email}
            </a>
          </div>
        </Card>

        <Card title="Projet" subtitle="Licence et dépôt">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <span style={badge}>Licence MIT</span>
            <span style={badge}>100 % gratuit</span>
            <span style={badge}>Open source</span>
          </div>
          <a href={REPO_URL} target="_blank" rel="noreferrer" style={linkStyle}>
            {REPO_URL}
          </a>
          <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.6 }}>
            Conçu et développé au Togo (Lomé) par Justin BINA.
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 20 }}>
        <Card title="Architecture & stack" subtitle="Technologies utilisées">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 20 }}>
            {STACK.map((g) => (
              <div key={g.platform}>
                <div style={label}>{g.platform}</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {g.items.map((i) => (
                    <span key={i} style={chip}>
                      {i}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div>
            <div style={label}>Protocole</div>
            <div style={{ fontSize: 14, color: C.text, marginBottom: 10 }}>
              Protocole binaire personnalisé sur TCP, port 47800, avec unités NAL au format Annex B.
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {PROTOCOL_FIELDS.map((f, i) => (
                <span key={f.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ ...chip, background: '#e8f0fe', color: C.blue }}>
                    {f.name} · {f.size}
                  </span>
                  {i < PROTOCOL_FIELDS.length - 1 && <span style={{ color: C.muted }}>|</span>}
                </span>
              ))}
              <span style={{ ...chip, background: '#dcfce7', color: C.green }}>+ NAL Annex B</span>
            </div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>En-tête de 13 octets : Length | Flags | Timestamp.</div>
          </div>
        </Card>
      </div>

      <div style={{ marginTop: 20 }}>
        <Card title="Fonctionnalités" subtitle="Ce que fait PhoneBridge">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
            {FEATURES.map((f) => (
              <div
                key={f.title}
                style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 14, borderRadius: 12, background: '#f8fbff', border: `1px solid ${C.line}` }}
              >
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    background: '#e8f0fe',
                    color: C.blue,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {f.icon}
                </span>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>{f.title}</div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{f.text}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ fontSize: 12, color: C.muted, textAlign: 'center', marginTop: 24, fontFamily: MONO }}>
        © 2026 Justin BINA · PhoneBridge {APP_VERSION} · MIT
      </div>
    </>
  );
}
