'use client';

/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { EyeOff } from 'lucide-react';
import Scene from '../_components/Scene';
import ScenePicker from '../_components/ScenePicker';
import { useScenePrefs, usePureWake } from '@/lib/scene';
import { LOGIN, line } from '@/lib/lines';
import { speak } from '@/lib/voice';

function LoginForm() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [prefs, setPrefs] = useScenePrefs();
  const [pure, setPure] = useState(false);
  const [pickerSignal, setPickerSignal] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const [welcome, setWelcome] = useState(LOGIN[0]);

  // a different welcome each visit (chosen after mount so server and browser agree)
  useEffect(() => setWelcome(line(LOGIN)), []);
  // with her voice on, she says it on your first click or key press
  const spoke = useRef(false);
  useEffect(() => {
    if (!prefs.voice || spoke.current) return;
    spoke.current = true;
    speak(welcome);
  }, [prefs.voice, welcome]);

  const hide = useCallback(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    setPure(true);
  }, []);
  const wake = useCallback(() => {
    setPure(false);
    setTimeout(() => codeRef.current?.focus(), 50);
  }, []);
  usePureWake(pure, wake);

  // H hides the card (when not typing the code), Esc or H brings it back, B opens the scene picker
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (pure) {
        if (key === 'h' || key === 'escape') { e.preventDefault(); wake(); }
        return;
      }
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (key === 'h') hide();
      if (key === 'b') setPickerSignal((n) => n + 1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pure, hide, wake]);
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get('from') ?? '/';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    setLoading(false);
    if (res?.ok) {
      router.replace(from);
      router.refresh();
    } else {
      setError(res ? 'That’s not the code.' : 'Couldn’t reach the server.');
    }
  }

  return (
    <div className={pure ? 'app-pure' : undefined}>
      <Scene prefs={prefs} />
      {pure && (
        <div className="pure-hint">
          Move the mouse or press <kbd>H</kbd> to bring the sign-in back
        </div>
      )}
      <main className="login" aria-hidden={pure || undefined}>
        <form onSubmit={submit} className="glass login-card">
          <img className="login-avatar" src="/evelyn.jpg" alt="Evelyn" />
          <h1 className="login-title">Evelyn</h1>
          <p className="login-line">{welcome}</p>
          <label htmlFor="code" className="sr-only">Access code</label>
          <input
            id="code"
            ref={codeRef}
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            placeholder="Access code"
            style={{ textAlign: 'center', letterSpacing: 2, height: 46 }}
          />
          {error && <div role="alert" style={{ color: 'var(--late)', fontSize: 13 }}>{error}</div>}
          <button type="submit" className="btn btn-moon" disabled={loading || !password} style={{ width: '100%', height: 46 }}>
            {loading ? 'Checking…' : 'Come in'}
          </button>
        </form>
      </main>
      <div className="login-bar" aria-hidden={pure || undefined}>
        <ScenePicker prefs={prefs} onPrefs={setPrefs} onPure={hide} openSignal={pickerSignal} pureLabel="Just the scene" align="center" />
        <span className="dock-sep" aria-hidden="true" />
        <button type="button" className="dock-btn" onClick={hide} title="Hide the sign-in (H)">
          <EyeOff size={16} aria-hidden="true" />
          Just the scene
        </button>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
