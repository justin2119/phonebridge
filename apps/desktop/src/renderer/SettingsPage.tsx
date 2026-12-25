import { useEffect, useState } from 'react';
import { DEFAULT_CONTROL_PORT } from '@phonebridge/protocol';
import { Card, Field, Segmented, Toggle, pageLead, pageTitle, ghostButton } from './ui';
import { codecFor, type H264Profile, type NetworkMode, type Settings } from './settings';
import { C, MONO } from './theme';
import { IconWifi, IconShield, IconSettings } from './icons';

interface Props {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
  host: string | null;
}

const NETWORK_OPTIONS: { value: NetworkMode; label: string }[] = [
  { value: 'auto', label: 'Automatique' },
  { value: 'hotspot', label: 'Hotspot 192.168.137.1' },
  { value: 'wifi', label: 'Wi-Fi' },
];

const PROFILE_OPTIONS: { value: H264Profile; label: string }[] = [
  { value: 'baseline', label: 'Baseline' },
  { value: 'main', label: 'Main' },
  { value: 'high', label: 'High' },
];

function isValidPort(text: string): boolean {
  if (!/^\d+$/.test(text)) return false;
  const n = Number(text);
  return n >= 1024 && n <= 65535;
}

export function SettingsPage({ settings, update, reset, host }: Props) {
  const [portText, setPortText] = useState(String(settings.port));
  useEffect(() => {
    setPortText(String(settings.port));
  }, [settings.port]);

  const portValid = isValidPort(portText);
  const hotspotLikely = host !== null && host.startsWith('192.168.137.');

  return (
    <>
      <h1 style={pageTitle}>Paramètres</h1>
      <p style={pageLead}>Les réglages sont enregistrés automatiquement sur cet ordinateur.</p>

      <Card title="Réseau & serveur TCP" subtitle="Port d'écoute et interface de connexion" icon={<IconWifi />}>
        <Field label="Port d'écoute" hint={`Par défaut : ${DEFAULT_CONTROL_PORT}`}>
          <input
            value={portText}
            inputMode="numeric"
            onChange={(e) => {
              const v = e.target.value;
              setPortText(v);
              if (isValidPort(v)) update({ port: Number(v) });
            }}
            style={{
              width: 160,
              padding: '8px 12px',
              borderRadius: 10,
              border: `1px solid ${portValid ? C.line : C.red}`,
              fontFamily: MONO,
              fontSize: 14,
              color: C.text,
            }}
          />
          {!portValid && (
            <div style={{ fontSize: 12, color: C.red }}>Entrez un nombre entre 1024 et 65535.</div>
          )}
        </Field>
        <Field label="Interface réseau" hint="Adresse utilisée pour le QR code">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {NETWORK_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={settings.networkMode === o.value}
                onClick={() => update({ networkMode: o.value })}
                style={ghostButton(settings.networkMode === o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Adresse détectée" hint="Adresse de la session en cours">
          <span style={{ fontFamily: MONO, fontSize: 13, color: C.text }}>
            {host ?? 'Aucune session active'}
          </span>
        </Field>
      </Card>

      <Card title="Décodage & codec" subtitle="Configuration du décodeur WebCodecs" icon={<IconSettings />}>
        <Toggle
          checked={settings.hardwareAcceleration}
          onChange={(v) => update({ hardwareAcceleration: v })}
          label="Accélération matérielle"
          hint="Demande le décodeur matériel (prefer-hardware). Désactivé : décodage logiciel."
        />
        <Field
          label="Profil H.264"
          hint={`Le téléphone encode en Baseline. Ce réglage configure le décodeur. Codec : ${codecFor(settings.h264Profile)}`}
        >
          <Segmented options={PROFILE_OPTIONS} value={settings.h264Profile} onChange={(v) => update({ h264Profile: v })} />
        </Field>
      </Card>

      <Card title="Point d'accès Windows" subtitle="Hotspot pour la connexion sans routeur" icon={<IconShield />}>
        <div style={{ fontSize: 14, color: C.text }}>
          {hotspotLikely
            ? 'Probablement actif : une adresse 192.168.137.x est utilisée.'
            : 'Non détecté : aucune adresse 192.168.137.x n\'est utilisée.'}
        </div>
        <div style={{ fontSize: 12, color: C.muted }}>
          Le statut est déduit de l'adresse de la session. L'activation automatique du point d'accès n'est pas disponible dans cette version.
        </div>
      </Card>

      <Card title="Préférences" subtitle="Sauvegarde locale">
        <div style={{ fontSize: 13, color: C.muted }}>
          Les réglages sont conservés dans le stockage local de l'application et rechargés au démarrage.
        </div>
        <div>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Réinitialiser tous les paramètres par défaut ?')) reset();
            }}
            style={{ ...ghostButton(false), color: C.red, borderColor: '#fecaca' }}
          >
            Réinitialiser les paramètres par défaut
          </button>
        </div>
      </Card>
    </>
  );
}
