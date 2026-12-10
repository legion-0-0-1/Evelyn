'use client';

import { useEffect, useRef, useState } from 'react';
import { Sparkles, EyeOff, Music2, Volume2 } from 'lucide-react';
import { AMBIENCES, BACKGROUNDS, type ScenePrefs } from '@/lib/scene';
import { STATIONS } from '@/lib/sound';
import { bestVoice, preview, useVoices, voiceSupported } from '@/lib/voice';
import { VOICE_SAMPLE, line } from '@/lib/lines';

type Props = {
  prefs: ScenePrefs;
  onPrefs: (p: Partial<ScenePrefs>) => void;
  onPure: () => void;
  /** Bumped by the B key to toggle the picker. */
  openSignal?: number;
  pureLabel?: string;
  /** Where the picker opens relative to its button. */
  align?: 'right' | 'center';
  /** Icon-only button (minimal layout). */
  compact?: boolean;
  /** Show the Full / Minimal layout switch (the dashboard only). */
  showLayout?: boolean;
};

/** The scene button and its picker: background, weather, layout, music, Evelyn's voice and Pure scene. */
export default function ScenePicker({
  prefs, onPrefs, onPure, openSignal = 0, pureLabel = 'Pure scene', align = 'right', compact = false, showLayout = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const voices = useVoices();
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => setCanSpeak(voiceSupported()), []);
  useEffect(() => { if (openSignal) setOpen((o) => !o); }, [openSignal]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const bg = BACKGROUNDS.find((b) => b.key === prefs.background) ?? BACKGROUNDS[0];
  const amb = AMBIENCES.find((a) => a.key === prefs.ambience);
  const station = STATIONS.find((s) => s.key === prefs.station) ?? STATIONS[0];
  const playing = prefs.station !== 'off' || prefs.weatherSound;
  const auto = bestVoice(voices);
  const voiceName = voices.some((v) => v.name === prefs.voiceName) ? prefs.voiceName : '';

  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      <button
        type="button"
        className="dock-btn"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={compact ? `Scene: ${bg.label}, ${amb?.label}` : undefined}
        onClick={() => setOpen((o) => !o)}
        title="Scene (B)"
      >
        <Sparkles size={16} aria-hidden="true" />
        {!compact && <>{bg.label} · {amb?.label}</>}
        {prefs.station !== 'off' && (
          <span className="dock-music" title={`Playing ${station.label}`}>
            <Music2 size={13} aria-hidden="true" />
            <span className="eq" aria-hidden="true"><i /><i /><i /></span>
          </span>
        )}
      </button>
      {open && (
        <div className={`glass popover scene-pop${align === 'center' ? ' pop-center' : ''}`} role="dialog" aria-label="Scene">
          <div className="pop-col">
            <span className="pop-label">Background</span>
            <div className="bg-grid">
              {BACKGROUNDS.map((b) => (
                <button type="button" key={b.key} className="bg-tile" aria-pressed={prefs.background === b.key} onClick={() => onPrefs({ background: b.key })}>
                  <span className="bg-thumb">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/evelyn.jpg" alt="" style={{ filter: b.filter }} />
                    <span style={{ background: b.tint }} />
                  </span>
                  {b.label}
                </button>
              ))}
            </div>

            <span className="pop-label">Weather</span>
            <div className="seg">
              {AMBIENCES.map((a) => (
                <button type="button" key={a.key} aria-pressed={prefs.ambience === a.key} onClick={() => onPrefs({ ambience: a.key })}>
                  {a.label}
                </button>
              ))}
            </div>
            <label className="pop-field">
              Intensity
              <input
                className="range" type="range" min={0} max={1} step={0.05}
                value={prefs.intensity}
                disabled={prefs.ambience === 'calm'}
                onChange={(e) => onPrefs({ intensity: Number(e.target.value) })}
              />
            </label>

            {showLayout && (
              <>
                <span className="pop-label">Layout <span className="dock-key">M</span></span>
                <div className="seg">
                  <button type="button" aria-pressed={prefs.layout === 'full'} onClick={() => onPrefs({ layout: 'full' })}>Full</button>
                  <button type="button" aria-pressed={prefs.layout === 'minimal'} onClick={() => onPrefs({ layout: 'minimal' })}>Minimal</button>
                </div>
              </>
            )}
          </div>

          <div className="pop-col">
            <span className="pop-label">Music</span>
            <div className="seg">
              {STATIONS.map((m) => (
                <button type="button" key={m.key} aria-pressed={prefs.station === m.key} onClick={() => onPrefs({ station: m.key })}>
                  {m.label}
                </button>
              ))}
            </div>
            <span className="pop-note">{station.blurb ? `${station.blurb} · ` : ''}made live in your browser, royalty-free</span>
            <label className="pop-switch">
              <input type="checkbox" role="switch" checked={prefs.weatherSound} onChange={(e) => onPrefs({ weatherSound: e.target.checked })} />
              <span className="switch" aria-hidden="true" />
              Weather sounds
            </label>
            <label className="pop-field">
              Volume
              <input
                className="range" type="range" min={0} max={1} step={0.05}
                value={prefs.volume}
                disabled={!playing}
                onChange={(e) => onPrefs({ volume: Number(e.target.value) })}
              />
            </label>

            <span className="pop-label">Evelyn</span>
            {canSpeak ? (
              <>
                <label className="pop-switch">
                  <input type="checkbox" role="switch" checked={prefs.voice} onChange={(e) => onPrefs({ voice: e.target.checked })} />
                  <span className="switch" aria-hidden="true" />
                  Speaks her lines
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <label className="sr-only" htmlFor="evelyn-voice">Evelyn’s voice</label>
                  <select
                    id="evelyn-voice"
                    className="input pop-select"
                    value={voiceName}
                    onChange={(e) => onPrefs({ voiceName: e.target.value })}
                  >
                    <option value="">Best available{auto ? ` (${shortName(auto.name)})` : ''}</option>
                    {voices.map((v) => <option key={v.name} value={v.name}>{shortName(v.name)}</option>)}
                  </select>
                  <button type="button" className="btn btn-sm" onClick={() => preview(line(VOICE_SAMPLE), voiceName)} title="Hear her">
                    <Volume2 size={14} aria-hidden="true" />
                    Hear her
                  </button>
                </div>
              </>
            ) : (
              <span className="pop-note">This browser can’t speak aloud.</span>
            )}

            <button type="button" className="btn" onClick={() => { setOpen(false); onPure(); }} style={{ justifyContent: 'center', marginTop: 'auto' }}>
              <EyeOff size={15} aria-hidden="true" />
              {pureLabel} <span className="dock-key">H</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** "Microsoft Aria Online (Natural) - English (United States)" → "Aria (Natural) · US" */
function shortName(name: string) {
  const region = /\(([^)]*)\)\s*$/.exec(name)?.[1] ?? '';
  const tag = /United States/.test(region) ? 'US' : /United Kingdom/.test(region) ? 'UK' : /India/.test(region) ? 'IN' : /Australia/.test(region) ? 'AU' : '';
  const base = name
    .replace(/\s*-\s*English.*$/i, '')
    .replace(/^(Microsoft|Google)\s+/i, '')
    .replace(/\s*Online\s*/i, ' ')
    .trim();
  return tag ? `${base} · ${tag}` : base;
}
