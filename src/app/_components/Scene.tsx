'use client';

import { useEffect, useMemo } from 'react';
import Ambience from './Ambience';
import { BACKGROUNDS, usePrefersReducedMotion, type Background, type ScenePrefs } from '@/lib/scene';
import { soundEngine } from '@/lib/sound';
import { configureVoice } from '@/lib/voice';

/** Fixed star positions, so the server and browser render the same sky. */
function makeStars(count: number) {
  let s = 11;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  return Array.from({ length: count }, () => ({
    left: `${(rnd() * 100).toFixed(2)}%`,
    top: `${(rnd() * 46).toFixed(2)}%`,
    size: `${(1 + rnd() * 1.8).toFixed(1)}px`,
    duration: `${(2 + rnd() * 4).toFixed(1)}s`,
    delay: `${(-rnd() * 6).toFixed(1)}s`,
  }));
}

/**
 * Evelyn's world behind the HUD. Every background keeps her portrait;
 * a background only changes its grade and the light or glass laid over it.
 */
export default function Scene({ prefs }: { prefs: ScenePrefs }) {
  const { ambience, intensity, background, station, weatherSound, volume, voice, voiceName } = prefs;
  const reduced = usePrefersReducedMotion();

  // the soundscape follows the scene (music and weather sounds are off until chosen)
  useEffect(() => {
    soundEngine().set({ station, weatherSound, ambience, background, intensity, volume });
  }, [station, weatherSound, ambience, background, intensity, volume]);

  useEffect(() => {
    configureVoice({ enabled: voice, voiceName });
  }, [voice, voiceName]);

  const stars = useMemo(() => makeStars(70), []);
  const filter = (BACKGROUNDS.find((b) => b.key === background) ?? BACKGROUNDS[0]).filter;
  const on = (key: Background) => (background === key ? ' on' : '');

  return (
    <div className="scene" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="scene-img" src="/evelyn.jpg" alt="" style={{ filter }} />

      <div className={`scene-layer scene-lamplight${on('lamplight')}`}>
        <div className="scene-flame" />
      </div>
      <div className={`scene-layer scene-midnight${on('midnight')}`} />
      <div className={`scene-layer scene-starlit${on('starlit')}`}>
        <div className="scene-aurora" />
        {stars.map((s, i) => (
          <span
            key={i}
            className="scene-star"
            style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDuration: s.duration, animationDelay: s.delay }}
          />
        ))}
      </div>
      <div className={`scene-layer scene-window${on('window')}`} />

      <div className="scene-beam" />
      <div className="scene-lamp" />
      <div className="scene-fog" />
      <div className="scene-vignette" />
      <Ambience kind={ambience} intensity={intensity} paused={reduced} glass={background === 'window'} />
    </div>
  );
}
