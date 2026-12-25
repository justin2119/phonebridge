import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_CONTROL_PORT } from '@phonebridge/protocol';

export type ScaleMode = 'fit' | 'fill' | '100' | '75' | '50';
export type Orientation = 'auto' | 'portrait' | 'landscape';
export type Resolution = 540 | 720 | 1080;
export type Smoothing = 'low' | 'medium' | 'high';
export type H264Profile = 'baseline' | 'main' | 'high';
export type NetworkMode = 'auto' | 'hotspot' | 'wifi';
export type TargetFps = 30 | 60;

export interface Settings {
  port: number;
  networkMode: NetworkMode;
  hardwareAcceleration: boolean;
  h264Profile: H264Profile;
  scale: ScaleMode;
  resolution: Resolution;
  orientation: Orientation;
  autoFullscreenLandscape: boolean;
  targetFps: TargetFps;
  smoothing: Smoothing;
  pixelated: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  port: DEFAULT_CONTROL_PORT,
  networkMode: 'auto',
  hardwareAcceleration: true,
  h264Profile: 'baseline',
  scale: 'fit',
  resolution: 1080,
  orientation: 'auto',
  // On by default: rotating the phone to landscape enters fullscreen on the PC.
  autoFullscreenLandscape: true,
  targetFps: 60,
  smoothing: 'high',
  pixelated: false,
};

export const SCALE_OPTIONS: { value: ScaleMode; label: string }[] = [
  { value: '100', label: '100%' },
  { value: '75', label: '75%' },
  { value: '50', label: '50%' },
  { value: 'fit', label: "Adapter à l'écran" },
  { value: 'fill', label: 'Remplir' },
];

// Level 4.2 (the 0x2A suffix) is needed for 1920-pixel-wide frames. The phone encodes Baseline; Main and High only configure the decoder, which accepts lower profiles.
const H264_CODECS: Record<H264Profile, string> = {
  baseline: 'avc1.42E02A',
  main: 'avc1.4D002A',
  high: 'avc1.64002A',
};

export function codecFor(profile: H264Profile): string {
  return H264_CODECS[profile];
}

const STORAGE_KEY = 'phonebridge.settings.v1';

function pick<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;
}

/** Returns a complete, valid Settings object from arbitrary stored data. */
export function sanitize(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const port =
    typeof r.port === 'number' && Number.isInteger(r.port) && r.port >= 1024 && r.port <= 65535
      ? r.port
      : DEFAULT_SETTINGS.port;
  return {
    port,
    networkMode: pick(r.networkMode, ['auto', 'hotspot', 'wifi'] as const, DEFAULT_SETTINGS.networkMode),
    hardwareAcceleration:
      typeof r.hardwareAcceleration === 'boolean' ? r.hardwareAcceleration : DEFAULT_SETTINGS.hardwareAcceleration,
    h264Profile: pick(r.h264Profile, ['baseline', 'main', 'high'] as const, DEFAULT_SETTINGS.h264Profile),
    scale: pick(r.scale, ['fit', 'fill', '100', '75', '50'] as const, DEFAULT_SETTINGS.scale),
    resolution: pick(r.resolution, [540, 720, 1080] as const, DEFAULT_SETTINGS.resolution),
    orientation: pick(r.orientation, ['auto', 'portrait', 'landscape'] as const, DEFAULT_SETTINGS.orientation),
    autoFullscreenLandscape:
      typeof r.autoFullscreenLandscape === 'boolean' ? r.autoFullscreenLandscape : DEFAULT_SETTINGS.autoFullscreenLandscape,
    targetFps: pick(r.targetFps, [30, 60] as const, DEFAULT_SETTINGS.targetFps),
    smoothing: pick(r.smoothing, ['low', 'medium', 'high'] as const, DEFAULT_SETTINGS.smoothing),
    pixelated: typeof r.pixelated === 'boolean' ? r.pixelated : DEFAULT_SETTINGS.pixelated,
  };
}

export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return sanitize(raw ? JSON.parse(raw) : {});
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable; settings still apply for this session.
  }
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void, () => void] {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => sanitize({ ...prev, ...patch }));
  }, []);
  const reset = useCallback(() => setSettings({ ...DEFAULT_SETTINGS }), []);
  return [settings, update, reset];
}
