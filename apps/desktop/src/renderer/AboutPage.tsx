import type { CSSProperties, ReactNode } from 'react';
import { pageTitle } from './ui';
import { C, SANS } from './theme';
import { IconBolt, IconPhone, IconShield } from './icons';

const AUTHOR = {
  name: 'Justin BINA',
  roles: ['Ingénieur Logiciel & Architecte Solutions', 'Fondateur de ErreurZéro & B-SOLUTIONS'],
  location: 'Basé à Lomé, Togo',
  github: 'https://github.com/justin2119',
  githubLabel: 'github.com/justin2119',
  email: 'justin2119@gmail.com',
};

const HIGHLIGHTS: { icon: ReactNode; title: string; text: string }[] = [
  {
    icon: <IconBolt size={22} />,
    title: 'Ultra-rapide & fluide',
    text: 'Diffusion en temps réel jusqu\u2019à 60 images par seconde.',
  },
  {
    icon: <IconShield size={22} />,
    title: '100 % privé & sécurisé',
    text: 'Vos données restent strictement sur votre réseau local.',
  },
  {
    icon: <IconPhone size={22} />,
    title: 'Sans fil & gratuit',
    text: 'Aucun câble requis, aucune inscription, 100 % gratuit et open source.',
  },
];

const page: CSSProperties = {
  fontFamily: SANS,
  display: 'flex',
  flexDirection: 'column',
  gap: 24,
  maxWidth: 760,
};

const card: CSSProperties = {
  background: C.card,
  borderRadius: 18,
  boxShadow: '0 10px 30px rgba(15,31,77,0.07)',
  padding: 28,
  boxSizing: 'border-box',
};

export function AboutPage() {
  return (
    <div style={page}>
      <div>
        <h1 style={pageTitle}>À propos</h1>
      </div>

      <section
        style={{
          ...card,
          background: `linear-gradient(135deg, ${C.navy} 0%, ${C.navyDeep} 100%)`,
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          gap: 20,
        }}
      >
        <span
          style={{
            width: 60,
            height: 60,
            borderRadius: 16,
            background: 'rgba(255,255,255,0.15)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <IconPhone size={30} />
        </span>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700 }}>PhoneBridge</div>
          <div style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 6, lineHeight: 1.6, maxWidth: 520 }}>
            PhoneBridge est une solution moderne de partage d'écran qui connecte instantanément votre smartphone à votre ordinateur, en toute simplicité et sans passer par Internet.
          </div>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
        {HIGHLIGHTS.map((h) => (
          <div key={h.title} style={{ ...card, padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: '#e8f0fe',
                color: C.blue,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {h.icon}
            </span>
            <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{h.title}</div>
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.6 }}>{h.text}</div>
          </div>
        ))}
      </div>

      <section style={card}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, color: C.muted, textTransform: 'uppercase', marginBottom: 14 }}>
          Créateur
        </div>
        <div style={{ fontSize: 20, fontWeight: 700, color: C.text }}>{AUTHOR.name}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 8, fontSize: 14, color: C.text }}>
          {AUTHOR.roles.map((r) => (
            <div key={r}>{r}</div>
          ))}
          <div style={{ color: C.muted }}>{AUTHOR.location}</div>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, marginTop: 18, fontSize: 13 }}>
          <a href={AUTHOR.github} target="_blank" rel="noreferrer" style={{ color: C.blue, textDecoration: 'none', fontWeight: 600 }}>
            GitHub · {AUTHOR.githubLabel}
          </a>
          <a href={`mailto:${AUTHOR.email}`} style={{ color: C.blue, textDecoration: 'none', fontWeight: 600 }}>
            Contact · {AUTHOR.email}
          </a>
        </div>
      </section>

      <footer style={{ textAlign: 'center', fontSize: 12, color: C.muted, lineHeight: 1.8, paddingBottom: 8 }}>
        <div>Version 1.0.0</div>
        <div>Conçu avec passion à Lomé par Justin BINA</div>
        <div>Licence MIT</div>
      </footer>
    </div>
  );
}
