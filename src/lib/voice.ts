'use client';

/**
 * Evelyn's spoken voice, using the voices built into the browser and operating system
 * (no recordings, no paid service). She only speaks while the window has focus, and
 * the music dips under her while she talks.
 */

import { useEffect, useState } from 'react';
import { NAME } from './lines';
import { soundEngine } from './sound';

let enabled = false;
let preferred = '';
let pending: string | null = null;
let listening = false;

/** Female English voices, best first. Natural/neural voices (Edge, Windows 11) sound the most human. */
const RANKED = [
  /(Aria|Jenny|Sonia|Libby|Emma|Ava|Michelle|Natasha|Clara).*(Natural|Online)/i,
  /Google UK English Female/i,
  /Google US English/i,
  /(Samantha|Serena|Kate|Moira|Tessa|Karen)/i,
  /(Zira|Hazel|Susan|Catherine|Heera)/i,
  /female/i,
];

function englishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
}

export function bestVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  for (const rx of RANKED) {
    const v = voices.find((x) => rx.test(x.name));
    if (v) return v;
  }
  return voices[0];
}

/** The English voices this browser offers, updated as they load. */
export function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!window.speechSynthesis) return;
    const load = () => setVoices(englishVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  return voices;
}

export function voiceSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function configureVoice(opts: { enabled: boolean; voiceName: string }) {
  enabled = opts.enabled;
  preferred = opts.voiceName;
  if (!enabled) { pending = null; window.speechSynthesis?.cancel(); }
  listen();
}

function focused() {
  return document.visibilityState === 'visible' && document.hasFocus();
}

/** Stop talking the moment the window loses focus; speak a waiting line on the first click or key. */
function listen() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  const hush = () => { if (!focused()) { window.speechSynthesis?.cancel(); soundEngine().duck(false); } };
  window.addEventListener('blur', hush);
  document.addEventListener('visibilitychange', hush);
  const flush = () => {
    if (!pending) return;
    const text = pending;
    pending = null;
    setTimeout(() => say(text), 150);
  };
  window.addEventListener('pointerdown', flush);
  window.addEventListener('keydown', flush);
}

/** For speech: her name for you is a word, not letters, and quotes and dashes become pauses. */
function forSpeech(text: string) {
  return text
    .replace(new RegExp(`\\b${NAME}\\b`, 'g'), NAME.charAt(0) + NAME.slice(1).toLowerCase())
    .replace(/[“”"]/g, '')
    .replace(/\s—\s/g, ', ');
}

function say(text: string) {
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(forSpeech(text));
  const voices = englishVoices();
  const v = voices.find((x) => x.name === preferred) ?? bestVoice(voices);
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = 0.95;
  u.pitch = 0.9; // a touch lower: steady, not chirpy
  u.onstart = () => soundEngine().duck(true);
  u.onend = u.onerror = () => soundEngine().duck(false);
  synth.cancel();
  synth.speak(u);
}

/**
 * Have Evelyn say a line, if her voice is on and you're here to hear it.
 * Browsers only allow speech after you've clicked or pressed a key on the page;
 * before that, the latest line waits and is spoken on your first click.
 */
export function speak(text: string, opts: { force?: boolean } = {}) {
  if (!voiceSupported() || (!enabled && !opts.force)) return;
  listen();
  if (!focused()) return;
  const activated = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive ?? true;
  if (!activated) { pending = text; return; }
  say(text);
}

/** Preview a specific voice from the picker (always allowed: it comes from a click). */
export function preview(text: string, voiceName: string) {
  const keep = preferred;
  preferred = voiceName;
  speak(text, { force: true });
  preferred = keep;
}
