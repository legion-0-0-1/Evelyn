'use client';

import { useEffect, useState } from 'react';
import { STATIONS, type Station } from './sound';

export type Ambience = 'rain' | 'snow' | 'fireflies' | 'calm';
export type Background = 'moonlit' | 'lamplight' | 'midnight' | 'starlit' | 'window';

export const AMBIENCES: { key: Ambience; label: string }[] = [
  { key: 'rain', label: 'Rain' },
  { key: 'snow', label: 'Snow' },
  { key: 'fireflies', label: 'Fireflies' },
  { key: 'calm', label: 'Calm' },
];

/** Every background keeps Evelyn; only the grade, light and glass change. */
export const BACKGROUNDS: { key: Background; label: string; filter: string; tint: string }[] = [
  { key: 'moonlit', label: 'Moonlit', filter: 'brightness(0.5) saturate(0.95)', tint: 'transparent' },
  { key: 'lamplight', label: 'Lamplight', filter: 'brightness(0.55) sepia(0.5) saturate(1.3) hue-rotate(-12deg)', tint: 'radial-gradient(ellipse 80% 60% at 20% 100%, rgba(255,170,90,0.4), transparent 70%)' },
  { key: 'midnight', label: 'Midnight', filter: 'brightness(0.42) grayscale(0.85) contrast(1.15)', tint: 'linear-gradient(180deg, rgba(20,32,70,0.38), rgba(4,6,12,0.45))' },
  { key: 'starlit', label: 'Starlit', filter: 'brightness(0.46) saturate(1.05)', tint: 'radial-gradient(1px 1px at 20% 14%, #fff, transparent), radial-gradient(1px 1px at 62% 8%, #fff, transparent), radial-gradient(1px 1px at 80% 22%, #fff, transparent), linear-gradient(180deg, rgba(90,230,190,0.28), transparent 45%)' },
  { key: 'window', label: 'Rainy window', filter: 'brightness(0.52) blur(6px) saturate(0.9)', tint: 'linear-gradient(180deg, rgba(150,175,200,0.2), rgba(150,175,200,0.08))' },
];

export type ScenePrefs = {
  ambience: Ambience;
  intensity: number;
  background: Background;
  station: Station;
  weatherSound: boolean;
  volume: number;
  /** Full HUD, or a minimal one that leaves more of Evelyn showing. */
  layout: 'full' | 'minimal';
  /** Evelyn speaks her lines aloud. */
  voice: boolean;
  /** A browser voice name; empty picks the best one automatically. */
  voiceName: string;
};

const KEY = 'evelyn.scene';
const DEFAULTS: ScenePrefs = { ambience: 'rain', intensity: 0.6, background: 'moonlit', station: 'off', weatherSound: false, volume: 0.6, layout: 'full', voice: false, voiceName: '' };

/** Scene settings, remembered on this computer. */
export function useScenePrefs(): [ScenePrefs, (p: Partial<ScenePrefs>) => void] {
  const [prefs, setPrefs] = useState<ScenePrefs>(DEFAULTS);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const saved = { ...DEFAULTS, ...JSON.parse(raw) } as ScenePrefs;
      if (!BACKGROUNDS.some((b) => b.key === saved.background)) saved.background = DEFAULTS.background;
      if (!AMBIENCES.some((a) => a.key === saved.ambience)) saved.ambience = DEFAULTS.ambience;
      if (!STATIONS.some((m) => m.key === saved.station)) saved.station = DEFAULTS.station;
      setPrefs(saved);
    } catch {}
  }, []);

  function update(p: Partial<ScenePrefs>) {
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }

  return [prefs, update];
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/**
 * Pure scene: while on, a real mouse move or a click calls wake().
 * The first moment after entering and small twitches are ignored, so it doesn't pop straight back.
 */
export function usePureWake(pure: boolean, wake: () => void) {
  useEffect(() => {
    if (!pure) return;
    let travelled = 0;
    let last: { x: number; y: number } | null = null;
    const since = Date.now();
    function onMove(e: MouseEvent) {
      if (Date.now() - since < 800) return;
      if (last) travelled += Math.hypot(e.clientX - last.x, e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      if (travelled > 60) wake();
    }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', wake);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mousedown', wake); };
  }, [pure, wake]);
}
