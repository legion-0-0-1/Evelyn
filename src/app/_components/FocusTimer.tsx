'use client';

import { useEffect, useRef, useState } from 'react';
import type { TaskRow } from '@/lib/types';

const LENGTH = 25 * 60;
const KEY = 'evelyn.focus';
const C = 2 * Math.PI * 48;

type Saved = { taskId: string; endAt: number | null; left: number };

type Props = {
  candidates: TaskRow[];
  /** A one-line pill instead of the full card (minimal layout). */
  compact?: boolean;
  onEvent?: (kind: 'start' | 'done', title: string) => void;
};

/** A 25-minute focus session on one task. Survives reloads. */
export default function FocusTimer({ candidates, compact = false, onEvent }: Props) {
  const [saved, setSaved] = useState<Saved>({ taskId: '', endAt: null, left: LENGTH });
  const [, tick] = useState(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSaved(JSON.parse(raw));
    } catch {}
  }, []);

  useEffect(() => {
    if (!saved.endAt) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [saved.endAt]);

  function save(s: Saved) {
    setSaved(s);
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  }

  const running = saved.endAt !== null;
  const left = running ? Math.max(0, Math.round((saved.endAt! - Date.now()) / 1000)) : saved.left;
  const finished = running && left === 0;

  const task = candidates.find((t) => t.id === saved.taskId) ?? candidates[0];
  const label = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;

  const start = () => {
    save({ taskId: task?.id ?? '', endAt: Date.now() + left * 1000, left });
    if (left === LENGTH) onEvent?.('start', task?.title ?? 'this');
  };

  // announce the end of a round once, and only if it ended just now (not on a reload hours later)
  const announced = useRef<number | null>(null);
  useEffect(() => {
    if (!finished || !saved.endAt || announced.current === saved.endAt) return;
    announced.current = saved.endAt;
    if (Date.now() - saved.endAt < 5000) onEvent?.('done', task?.title ?? '');
  }, [finished, saved.endAt, task, onEvent]);
  const pause = () => save({ ...saved, endAt: null, left });
  const reset = () => save({ ...saved, endAt: null, left: LENGTH });

  const state = finished ? 'Session complete' : running ? 'Focusing on' : left < LENGTH ? 'Paused' : 'Next focus';

  if (compact) {
    const act = finished ? reset : running ? pause : start;
    const verb = finished ? 'Start another round' : running ? 'Pause focus' : left < LENGTH ? 'Resume focus' : 'Start focus';
    return (
      <div className="focus-pill">
        <button type="button" className={`focus-pill-btn${running && !finished ? ' on' : ''}`} onClick={act} aria-label={verb} title={verb}>
          <span className="focus-dot" aria-hidden="true" />
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>{label}</span>
        </button>
        <span className="focus-pill-task">{finished ? 'Round complete' : task?.title ?? 'Focus'}</span>
      </div>
    );
  }

  return (
    <section className="glass focus" aria-label="Focus timer">
      <svg className="focus-ring" width="110" height="110" viewBox="0 0 110 110" role="img" aria-label={`${label} left`}>
        <circle cx="55" cy="55" r="48" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <circle
          cx="55" cy="55" r="48" fill="none" stroke="var(--lamp)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={`${(C * left) / LENGTH} ${C}`} transform="rotate(-90 55 55)"
        />
        <text x="55" y="61" textAnchor="middle" fill="var(--text)" fontSize="22" fontWeight="300" style={{ fontVariantNumeric: 'tabular-nums' }}>{label}</text>
      </svg>
      <div className="focus-body">
        <span className="focus-label">{state}</span>
        {candidates.length > 1 && !running ? (
          <>
            <label htmlFor="focus-task" className="sr-only">Task to focus on</label>
            <select
              id="focus-task"
              className="focus-select"
              value={task?.id ?? ''}
              onChange={(e) => save({ ...saved, taskId: e.target.value })}
            >
              {candidates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </>
        ) : (
          <span className="focus-task">{task?.title ?? 'Anything you like'}</span>
        )}
        <div className="focus-actions">
          {finished ? (
            <button className="btn btn-lamp btn-sm" onClick={reset}>Another round</button>
          ) : running ? (
            <button className="btn btn-lamp btn-sm" onClick={pause}>Pause</button>
          ) : (
            <button className="btn btn-lamp btn-sm" onClick={start}>{left < LENGTH ? 'Resume' : 'Start focus'}</button>
          )}
          {(running || left < LENGTH) && !finished && (
            <button className="btn btn-sm" onClick={reset}>Restart</button>
          )}
        </div>
      </div>
    </section>
  );
}
