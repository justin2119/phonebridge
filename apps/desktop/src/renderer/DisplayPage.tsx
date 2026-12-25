import { Card, Field, Segmented, Toggle, pageLead, pageTitle } from './ui';
import { SCALE_OPTIONS, type Orientation, type Resolution, type Settings, type Smoothing, type TargetFps } from './settings';
import { IconDisplay, IconPhone, IconBolt } from './icons';

interface Props {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

const RESOLUTION_OPTIONS: { value: Resolution; label: string }[] = [
  { value: 1080, label: '1080p' },
  { value: 720, label: '720p' },
  { value: 540, label: '540p' },
];

const ORIENTATION_OPTIONS: { value: Orientation; label: string }[] = [
  { value: 'auto', label: 'Automatique' },
  { value: 'portrait', label: 'Forcer portrait' },
  { value: 'landscape', label: 'Forcer paysage' },
];

const FPS_OPTIONS: { value: TargetFps; label: string }[] = [
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
];

const SMOOTHING_OPTIONS: { value: Smoothing; label: string }[] = [
  { value: 'low', label: 'Faible' },
  { value: 'medium', label: 'Moyen' },
  { value: 'high', label: 'Élevé' },
];

export function DisplayPage({ settings, update }: Props) {
  return (
    <>
      <h1 style={pageTitle}>Affichage</h1>
      <p style={pageLead}>Réglez la taille, l'orientation et la qualité de l'image reçue du téléphone.</p>

      <Card title="Résolution & échelle" subtitle="Taille de la zone vidéo" icon={<IconDisplay />}>
        <Field label="Résolution maximale" hint="Hauteur maximale de la zone vidéo à l'écran">
          <Segmented options={RESOLUTION_OPTIONS} value={settings.resolution} onChange={(v) => update({ resolution: v })} />
        </Field>
        <Field
          label="Échelle et ratio"
          hint="100 %, 75 % et 50 % suivent la taille native du flux. Adapter conserve les proportions, Remplir recadre l'image."
        >
          <Segmented options={SCALE_OPTIONS} value={settings.scale} onChange={(v) => update({ scale: v })} />
        </Field>
      </Card>

      <Card title="Orientation" subtitle="Cadre d'affichage selon l'orientation" icon={<IconPhone />}>
        <Field label="Orientation" hint="Forcer une orientation change le cadre d'affichage. L'image n'est pas pivotée.">
          <Segmented options={ORIENTATION_OPTIONS} value={settings.orientation} onChange={(v) => update({ orientation: v })} />
        </Field>
        <Toggle
          checked={settings.autoFullscreenLandscape}
          onChange={(v) => update({ autoFullscreenLandscape: v })}
          label="Plein écran automatique en paysage"
          hint="Passe en plein écran quand le flux est en paysage, et en sort quand il revient en portrait."
        />
      </Card>

      <Card title="Rendu & qualité" subtitle="Fluidité et netteté" icon={<IconBolt />}>
        <Field label="FPS cible" hint="Préférence enregistrée. Elle n'est pas encore envoyée au téléphone.">
          <Segmented options={FPS_OPTIONS} value={settings.targetFps} onChange={(v) => update({ targetFps: v })} />
        </Field>
        <Field label="Lissage du canvas" hint="Qualité du rééchantillonnage de l'image">
          <Segmented options={SMOOTHING_OPTIONS} value={settings.smoothing} onChange={(v) => update({ smoothing: v })} />
        </Field>
        <Toggle
          checked={settings.pixelated}
          onChange={(v) => update({ pixelated: v })}
          label="Pixels nets (image-rendering: pixelated)"
          hint="Garde des bords durs à l'agrandissement. Désactivé : lissage bilinéaire."
        />
      </Card>
    </>
  );
}
