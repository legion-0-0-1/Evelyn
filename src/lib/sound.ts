'use client';

/**
 * Evelyn's soundscape. Everything here is synthesised live with the Web Audio API:
 * no recordings, no samples, so there is nothing anyone else owns.
 * Music stations are generative (a little different every time) and the weather
 * sounds follow the scene: rain, wind for snow, crickets for fireflies, a hearth for Lamplight.
 */

import type { Ambience, Background } from './scene';

export type Station = 'off' | 'nocturne' | 'lofi' | 'drift';

export const STATIONS: { key: Station; label: string; blurb: string }[] = [
  { key: 'off', label: 'Off', blurb: '' },
  { key: 'nocturne', label: 'Nocturne', blurb: 'Slow piano over soft strings' },
  { key: 'lofi', label: 'Lo-fi', blurb: 'Warm keys, brushed beat, vinyl' },
  { key: 'drift', label: 'Drift', blurb: 'Long pads and far-off bells' },
];

export type SoundConfig = {
  station: Station;
  weatherSound: boolean;
  ambience: Ambience;
  background: Background;
  intensity: number;
  volume: number;
};

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Bed = { stop: (t: number) => void };

class Engine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private tone!: BiquadFilterNode;
  private wet!: GainNode;
  private weather!: GainNode;
  private noise!: AudioBuffer;
  private vinyl!: AudioBuffer;

  private cfg: SoundConfig | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private station: Station = 'off';
  private nextBar = 0;
  private bar = 0;
  private melodyAt = 4;
  private nextCricket = 0;
  private nextCrackle = 0;
  /** Each station plays through its own bus, so switching can fade the old one out cleanly. */
  private bus: { dry: GainNode; send: GainNode } | null = null;
  private beds: Bed[] = [];
  private bedKey = '';
  private waitingForGesture = false;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  /** Sound only plays while this tab is visible and the window has focus. */
  private focused = true;
  private blurTimer: ReturnType<typeof setTimeout> | null = null;
  /** Music dips while Evelyn speaks. */
  private ducked = false;

  /** Apply settings. Safe to call often; only real changes do anything. */
  set(cfg: SoundConfig) {
    this.cfg = cfg;
    const wants = cfg.station !== 'off' || cfg.weatherSound;
    if (!wants) {
      if (this.ctx) this.fadeOut();
      return;
    }
    if (!this.ensure()) return;
    const ctx = this.ctx!;
    if (this.suspendTimer) { clearTimeout(this.suspendTimer); this.suspendTimer = null; }

    if (cfg.station !== this.station) {
      this.station = cfg.station;
      this.bar = 0;
      this.melodyAt = 4;
      this.nextBar = ctx.currentTime + 0.3;
      this.swapBus();
      this.tone.frequency.setTargetAtTime(cfg.station === 'lofi' ? 3200 : 9000, ctx.currentTime, 0.4);
    }
    this.music.gain.setTargetAtTime(cfg.station === 'off' ? 0 : 1, ctx.currentTime, 0.5);
    this.updateBeds();
    if (!this.timer) this.timer = setInterval(() => this.tick(), 200);
    if (this.focused) this.wake(0.6);
  }

  /** Resume and fade in (after a settings change, or when the window gets focus back). */
  private wake(fade: number) {
    const ctx = this.ctx!;
    if (this.blurTimer) { clearTimeout(this.blurTimer); this.blurTimer = null; }
    if (ctx.state !== 'running') {
      ctx.resume().catch(() => {});
      this.waitForGesture(); // browsers only allow sound after a click or key press
    }
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(this.level(), ctx.currentTime, fade);
  }

  private level() {
    return this.cfg!.volume * 0.9 * (this.ducked ? 0.3 : 1);
  }

  /** Lower the music under Evelyn's voice, and bring it back after. */
  duck(on: boolean) {
    if (this.ducked === on) return;
    this.ducked = on;
    const ctx = this.ctx;
    const cfg = this.cfg;
    if (!ctx || !cfg || !this.focused || ctx.state !== 'running') return;
    if (cfg.station === 'off' && !cfg.weatherSound) return;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(this.level(), ctx.currentTime, on ? 0.15 : 0.6);
  }

  /** The window lost focus or the tab was hidden: fade out fast, then pause the audio clock. */
  private sleep() {
    const ctx = this.ctx!;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    if (this.blurTimer) clearTimeout(this.blurTimer);
    this.blurTimer = setTimeout(() => { this.blurTimer = null; ctx.suspend().catch(() => {}); }, 300);
  }

  private onFocusChange = () => {
    const focused = document.visibilityState === 'visible' && document.hasFocus();
    if (focused === this.focused) return;
    this.focused = focused;
    const cfg = this.cfg;
    if (!this.ctx || !cfg) return;
    if (!focused) this.sleep();
    else if (cfg.station !== 'off' || cfg.weatherSound) this.wake(0.4);
  };

  private swapBus() {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const old = this.bus;
    if (old) {
      [old.dry, old.send].forEach((g) => { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + 1.8); });
      setTimeout(() => { old.dry.disconnect(); old.send.disconnect(); }, 2200);
    }
    const dry = ctx.createGain();
    const send = ctx.createGain();
    dry.connect(this.music);
    send.connect(this.wet);
    this.bus = { dry, send };
  }

  private ensure() {
    if (this.ctx) return true;
    if (typeof window === 'undefined') return false;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    this.ctx = ctx;
    this.focused = document.visibilityState === 'visible' && document.hasFocus();
    window.addEventListener('focus', this.onFocusChange);
    window.addEventListener('blur', this.onFocusChange);
    document.addEventListener('visibilitychange', this.onFocusChange);

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 9000;
    this.music.connect(this.tone).connect(this.master);

    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(3.8, 2.6);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.55;
    this.wet.connect(reverb).connect(this.music);

    this.weather = ctx.createGain();
    this.weather.gain.value = 1;
    this.weather.connect(this.master);

    this.noise = this.pinkNoise(6);
    this.vinyl = this.vinylNoise(5);
    return true;
  }

  private waitForGesture() {
    if (this.waitingForGesture) return;
    this.waitingForGesture = true;
    const go = () => {
      const cfg = this.cfg;
      if (this.focused && cfg && (cfg.station !== 'off' || cfg.weatherSound)) this.ctx?.resume().catch(() => {});
      this.waitingForGesture = false;
      window.removeEventListener('pointerdown', go);
      window.removeEventListener('keydown', go);
    };
    window.addEventListener('pointerdown', go);
    window.addEventListener('keydown', go);
  }

  private fadeOut() {
    const ctx = this.ctx!;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
    this.station = 'off';
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.suspendTimer = setTimeout(() => {
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      this.beds.forEach((b) => b.stop(ctx.currentTime));
      this.beds = [];
      this.bedKey = '';
      ctx.suspend().catch(() => {});
    }, 2500);
  }

  // ───────── scheduling ─────────

  private tick() {
    const ctx = this.ctx;
    const cfg = this.cfg;
    if (!ctx || !cfg || ctx.state !== 'running') return;
    const ahead = ctx.currentTime + 2.5; // generous, so a throttled background tab keeps playing
    if (this.station !== 'off') {
      if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.1;
      while (this.nextBar < ahead) {
        const len = this.playBar(this.station, this.nextBar, this.bar);
        this.nextBar += len;
        this.bar++;
      }
    }
    if (cfg.weatherSound && cfg.ambience === 'fireflies') {
      if (this.nextCricket < ctx.currentTime) this.nextCricket = ctx.currentTime + 0.1;
      while (this.nextCricket < ahead) { this.cricket(this.nextCricket); this.nextCricket += rand(0.6, 1.6); }
    }
    if (cfg.weatherSound && cfg.background === 'lamplight') {
      if (this.nextCrackle < ctx.currentTime) this.nextCrackle = ctx.currentTime + 0.1;
      while (this.nextCrackle < ahead) { this.crackle(this.nextCrackle); this.nextCrackle += rand(0.08, 0.5); }
    }
  }

  private playBar(station: Station, t: number, n: number): number {
    if (station === 'nocturne') return this.nocturne(t, n);
    if (station === 'lofi') return this.lofi(t, n);
    return this.drift(t, n);
  }

  /** Nocturne: D minor, slow piano melody wandering over string pads. */
  private nocturne(t: number, n: number) {
    const beat = 1.25;
    const bar = beat * 4;
    const chords = [
      { root: 38, notes: [50, 57, 60, 64, 65] },
      { root: 34, notes: [46, 53, 57, 62] },
      { root: 41, notes: [53, 57, 60, 64] },
      { root: 36, notes: [52, 55, 60, 62] },
    ];
    const c = chords[n % chords.length];
    c.notes.forEach((m) => this.pad(m, t, bar + 1.2, 0.022));
    this.piano(c.root + 12, t, 0.09);
    // a broken chord on the upbeat, then a wandering melody
    this.piano(c.notes[1] + 12, t + beat * 1.5, 0.045);
    const scale = [62, 65, 67, 69, 72, 74, 77, 79, 81];
    const busy = n % 8 < 6 ? 0.36 : 0.16;
    for (let i = 0; i < 8; i++) {
      if (Math.random() > (i === 0 ? busy + 0.25 : busy)) continue;
      this.melodyAt = Math.max(0, Math.min(scale.length - 1, this.melodyAt + Math.round(rand(-2.4, 2.4))));
      this.piano(scale[this.melodyAt], t + i * (beat / 2) + rand(0, 0.03), rand(0.06, 0.11));
    }
    return bar;
  }

  /** Lo-fi: ii–V–I–vi in F, Rhodes chords, brushed drums with swing, vinyl crackle. */
  private lofi(t: number, n: number) {
    const beat = 60 / 72;
    const bar = beat * 4;
    const chords = [
      { root: 43, notes: [58, 62, 65, 69] },
      { root: 48, notes: [58, 62, 64, 67] },
      { root: 41, notes: [57, 60, 64, 67] },
      { root: 50, notes: [53, 57, 60, 64] },
    ];
    const c = chords[n % chords.length];
    c.notes.forEach((m, i) => this.keys(m, t + i * 0.018, beat * 1.6, 0.05));
    c.notes.slice(1).forEach((m, i) => this.keys(m, t + beat * 2.5 + i * 0.015, beat * 1.2, 0.03));
    this.bass(c.root, t, beat * 1.6);
    this.bass(c.root, t + beat * 2, beat * 1.2);
    const swing = (i: number) => (i % 2 ? beat * 0.1 : 0);
    for (let i = 0; i < 8; i++) {
      const at = t + i * (beat / 2) + swing(i);
      if (i === 0 || i === 4 || (i === 5 && Math.random() < 0.35)) this.kick(at);
      if (i === 2 || i === 6) this.snare(at);
      this.hat(at, i % 2 ? 0.03 : 0.018);
    }
    if (n % 2 === 1 && Math.random() < 0.7) {
      const scale = [72, 74, 77, 79, 81, 84];
      const steps = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < steps; i++) this.keys(pick(scale), t + beat * (1 + i * 0.75) + swing(i), beat, 0.035);
    }
    this.vinylBar(t, bar);
    return bar;
  }

  /** Drift: long, slow pads with the occasional distant bell. */
  private drift(t: number, n: number) {
    const bar = 9;
    const chords = [
      [45, 57, 60, 64, 71],
      [41, 53, 57, 64, 67],
      [48, 55, 62, 64, 69],
      [43, 55, 59, 62, 66],
    ];
    const c = chords[n % chords.length];
    c.forEach((m, i) => this.pad(m, t, bar + 3, i === 0 ? 0.03 : 0.024, 3));
    const bells = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < bells; i++) this.bell(pick([76, 79, 81, 84, 86, 88]), t + rand(0.5, bar - 1));
    return bar;
  }

  // ───────── instruments ─────────

  private out(node: AudioNode, wet: number) {
    const bus = this.bus!;
    node.connect(bus.dry);
    if (wet > 0) {
      const g = this.ctx!.createGain();
      g.gain.value = wet;
      node.connect(g).connect(bus.send);
    }
  }

  private piano(m: number, t: number, vel: number) {
    const ctx = this.ctx!;
    const f = mtof(m);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.006);
    env.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.min(7000, f * 7);
    env.connect(lp);
    this.out(lp, 0.75);
    [[1, 1], [2, 0.32], [3, 0.11], [4, 0.05]].forEach(([h, a]) => {
      const o = ctx.createOscillator();
      o.frequency.value = f * h;
      o.detune.value = rand(-3, 3);
      const g = ctx.createGain();
      g.gain.value = a;
      o.connect(g).connect(env);
      o.start(t);
      o.stop(t + 3.5);
    });
  }

  private pad(m: number, t: number, dur: number, vel: number, attack = 1.6) {
    const ctx = this.ctx!;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vel, t + attack);
    env.gain.setValueAtTime(vel, t + dur - 2);
    env.gain.linearRampToValueAtTime(0, t + dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    lp.Q.value = 0.4;
    env.connect(lp);
    this.out(lp, 0.9);
    [-7, 7].forEach((cents) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = mtof(m);
      o.detune.value = cents;
      o.connect(env);
      o.start(t);
      o.stop(t + dur + 0.1);
    });
  }

  private keys(m: number, t: number, dur: number, vel: number) {
    const ctx = this.ctx!;
    const f = mtof(m);
    const car = ctx.createOscillator();
    car.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f;
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(f * 1.1, t);
    depth.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.6);
    mod.connect(depth).connect(car.frequency);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vel, t + 0.01);
    env.gain.exponentialRampToValueAtTime(vel * 0.4, t + 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.8);
    car.connect(env);
    this.out(env, 0.35);
    car.start(t); mod.start(t);
    car.stop(t + dur + 0.9); mod.stop(t + dur + 0.9);
  }

  private bass(m: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = mtof(m);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.11, t + 0.02);
    env.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(env);
    this.out(env, 0);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.32, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(env);
    this.out(env, 0);
    o.start(t);
    o.stop(t + 0.45);
  }

  private noiseHit(t: number, type: BiquadFilterType, freq: number, vel: number, decay: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const env = ctx.createGain();
    env.gain.setValueAtTime(vel, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    src.connect(f).connect(env);
    return { src, env };
  }

  private snare(t: number) {
    const { src, env } = this.noiseHit(t, 'bandpass', 1700, 0.16, 0.2);
    this.out(env, 0.25);
    src.start(t, rand(0, 4));
    src.stop(t + 0.25);
  }

  private hat(t: number, vel: number) {
    const { src, env } = this.noiseHit(t, 'highpass', 7000, vel * 2.2, 0.05);
    this.out(env, 0);
    src.start(t, rand(0, 4));
    src.stop(t + 0.07);
  }

  private bell(m: number, t: number) {
    const ctx = this.ctx!;
    const f = mtof(m);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.035, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 6);
    this.out(env, 1.4);
    [[1, 1], [2.76, 0.3], [5.4, 0.08]].forEach(([h, a]) => {
      const o = ctx.createOscillator();
      o.frequency.value = f * h;
      const g = ctx.createGain();
      g.gain.value = a;
      o.connect(g).connect(env);
      o.start(t);
      o.stop(t + 6.1);
    });
  }

  private vinylBar(t: number, dur: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.vinyl;
    const g = ctx.createGain();
    g.gain.value = 0.5;
    src.connect(g).connect(this.bus!.dry);
    src.start(t, rand(0, 2), dur + 0.05);
  }

  // ───────── weather ─────────

  private updateBeds() {
    const cfg = this.cfg!;
    const ctx = this.ctx!;
    const key = cfg.weatherSound ? `${cfg.ambience}|${cfg.background}|${cfg.intensity.toFixed(2)}` : '';
    if (key === this.bedKey) return;
    this.bedKey = key;
    const now = ctx.currentTime;
    this.beds.forEach((b) => b.stop(now));
    this.beds = [];
    if (!cfg.weatherSound) return;
    const k = 0.35 + cfg.intensity * 0.9;
    if (cfg.ambience === 'rain' || cfg.background === 'window') {
      this.beds.push(this.noiseBed('bandpass', 900, 0.5, 0.2 * k));
      this.beds.push(this.noiseBed('highpass', 4500, 0.7, 0.045 * k));
    }
    if (cfg.ambience === 'snow') this.beds.push(this.windBed(0.16 * k));
    if (cfg.ambience === 'fireflies') this.beds.push(this.windBed(0.05));
    if (cfg.background === 'lamplight') this.beds.push(this.noiseBed('lowpass', 180, 0.7, 0.12));
  }

  private noiseBed(type: BiquadFilterType, freq: number, q: number, vel: number): Bed {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(vel, ctx.currentTime + 2);
    src.connect(f).connect(g).connect(this.weather);
    src.start(ctx.currentTime, rand(0, 5));
    return {
      stop: (t) => {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + 1.5);
        src.stop(t + 1.6);
      },
    };
  }

  private windBed(vel: number): Bed {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 480;
    f.Q.value = 0.9;
    const sweep = ctx.createOscillator();
    sweep.frequency.value = 0.05;
    const sweepDepth = ctx.createGain();
    sweepDepth.gain.value = 260;
    sweep.connect(sweepDepth).connect(f.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(vel, ctx.currentTime + 3);
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.08;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = vel * 0.6;
    gust.connect(gustDepth).connect(g.gain);
    src.connect(f).connect(g).connect(this.weather);
    const t0 = ctx.currentTime;
    src.start(t0, rand(0, 5)); sweep.start(t0); gust.start(t0);
    return {
      stop: (t) => {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + 1.5);
        [src, sweep, gust].forEach((n) => n.stop(t + 1.6));
      },
    };
  }

  private cricket(t: number) {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.pan.value = rand(-0.8, 0.8);
    pan.connect(this.weather);
    const f = rand(4200, 4700);
    const pulses = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < pulses; i++) {
      const at = t + i * 0.055;
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.012, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.035);
      o.connect(g).connect(pan);
      o.start(at);
      o.stop(at + 0.04);
    }
  }

  private crackle(t: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = rand(1500, 5000);
    f.Q.value = 1.2;
    const g = ctx.createGain();
    const v = Math.random() < 0.15 ? rand(0.15, 0.3) : rand(0.03, 0.1);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + rand(0.01, 0.04));
    src.connect(f).connect(g).connect(this.weather);
    src.start(t, rand(0, 5));
    src.stop(t + 0.06);
  }

  // ───────── buffers ─────────

  private pinkNoise(seconds: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    return buf;
  }

  private vinylNoise(seconds: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp = lp * 0.97 + (Math.random() * 2 - 1) * 0.03;
      d[i] = lp * 0.08 + (Math.random() < 0.0004 ? (Math.random() * 2 - 1) * 0.5 : 0);
    }
    return buf;
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
}

let engine: Engine | null = null;

/** One engine per tab, so music keeps playing from the login page into the app. */
export function soundEngine() {
  if (!engine) engine = new Engine();
  return engine;
}
