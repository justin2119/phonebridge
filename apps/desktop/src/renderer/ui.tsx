import type { CSSProperties, ReactNode } from 'react';
import { C, SANS } from './theme';

export const cardStyle: CSSProperties = {
  background: C.card,
  borderRadius: 16,
  boxShadow: '0 10px 30px rgba(15,31,77,0.08)',
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  gap: 18,
  textAlign: 'left',
  boxSizing: 'border-box',
  width: '100%',
};

export const pageTitle: CSSProperties = { fontFamily: SANS, fontSize: 30, fontWeight: 700, margin: '14px 0 8px', color: C.text };

export const pageLead: CSSProperties = { fontFamily: SANS, fontSize: 14, color: C.muted, margin: '0 0 8px', maxWidth: 620, lineHeight: 1.6 };

const iconBox: CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 10,
  background: '#e8f0fe',
  color: C.blue,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

export function Card({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {icon && <span style={iconBox}>{icon}</span>}
        <div>
          <div style={{ fontSize: 16, fontWeight: 700, color: C.text }}>{title}</div>
          {subtitle && <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>{subtitle}</div>}
        </div>
      </div>
      {children}
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{label}</div>
        {hint && <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{hint}</div>}
      </div>
      {children}
    </div>
  );
}

const segBase: CSSProperties = {
  padding: '7px 13px',
  borderRadius: 10,
  border: `1px solid ${C.line}`,
  background: C.card,
  color: C.text,
  fontSize: 13,
  fontWeight: 600,
  cursor: 'pointer',
  fontFamily: SANS,
};

export function ghostButton(active: boolean): CSSProperties {
  return active ? { ...segBase, background: C.blue, borderColor: C.blue, color: '#fff' } : segBase;
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button key={String(o.value)} type="button" aria-pressed={active} onClick={() => onChange(o.value)} style={ghostButton(active)}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{label}</div>
        {hint && <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        style={{
          position: 'relative',
          width: 44,
          height: 24,
          borderRadius: 999,
          border: 'none',
          background: checked ? C.blue : '#cbd5e1',
          cursor: 'pointer',
          flexShrink: 0,
          padding: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 3,
            left: checked ? 23 : 3,
            width: 18,
            height: 18,
            borderRadius: '50%',
            background: '#fff',
            transition: 'left 0.15s',
          }}
        />
      </button>
    </div>
  );
}
