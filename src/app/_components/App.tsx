'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CalendarData, Stats, TaskRow } from '@/lib/types';
import { groupToday, evelynSays } from '@/lib/evelyn';
import { useScenePrefs, usePureWake } from '@/lib/scene';
import { ADDED, COMPLETE, FOCUS_DONE, FOCUS_START, RECURRING, line, remaining } from '@/lib/lines';
import { speak } from '@/lib/voice';
import Scene from './Scene';
import Clock from './Clock';
import EvelynNote from './EvelynNote';
import FocusTimer from './FocusTimer';
import TodayPanel from './TodayPanel';
import WeekPanel from './WeekPanel';
import Dock, { VIEWS, type View } from './Dock';
import BoardView from './BoardView';
import CalendarView from './CalendarView';
import InsightsView from './InsightsView';
import TaskDrawer from './TaskDrawer';
import DayDrawer from './DayDrawer';

type Toast = { id: number; text: string; undo?: () => void; error?: boolean };

const json = (url: string, init?: RequestInit) =>
  fetch(url, init).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

export default function App() {
  const [view, setView] = useState<View>('today');
  const [tasks, setTasks] = useState<TaskRow[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [trend, setTrend] = useState<CalendarData['trend'] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [day, setDay] = useState<{ date: string; done: CalendarData['days'][string]['tasks']; due: TaskRow[] } | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [prefs, setPrefs] = useScenePrefs();
  const minimal = prefs.layout === 'minimal';
  const layoutRef = useRef(prefs.layout);
  layoutRef.current = prefs.layout;
  const [now, setNow] = useState(() => new Date());
  const [pure, setPure] = useState(false);
  const [sceneSignal, setSceneSignal] = useState(0);
  const quickRef = useRef<HTMLInputElement>(null);

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = Date.now() + Math.random();
    setToasts((cur) => [...cur.slice(-2), { ...t, id }]);
    setTimeout(() => setToasts((cur) => cur.filter((x) => x.id !== id)), t.undo ? 6000 : 3500);
  }, []);

  const loadTasks = useCallback(async () => {
    try {
      const d = await json('/api/tasks?status=all');
      setTasks(d.tasks);
    } catch {
      toast({ text: 'Couldn’t reach your task sheet. Retrying soon.', error: true });
    }
  }, [toast]);

  const loadSide = useCallback(async () => {
    json('/api/stats').then(setStats).catch(() => {});
    json('/api/calendar').then((d) => setTrend(d.trend ?? [])).catch(() => {});
  }, []);

  const refresh = useCallback(() => { loadTasks(); loadSide(); }, [loadTasks, loadSide]);

  useEffect(() => {
    refresh();
    const poll = setInterval(refresh, 5 * 60 * 1000); // picks up tasks added from Telegram
    const minute = setInterval(() => setNow(new Date()), 60 * 1000);
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(poll); clearInterval(minute); window.removeEventListener('focus', onFocus); };
  }, [refresh]);

  // keyboard: 1–4 switch views, N adds a task
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || el.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (openId || day) return;
      const key = e.key.toLowerCase();
      if (key === 'h') { setPure((p) => !p); return; }
      if (pure) { if (key === 'escape') setPure(false); return; }
      if (key === 'b') { setSceneSignal((n) => n + 1); return; }
      if (key === 'm') { setPrefs({ layout: layoutRef.current === 'minimal' ? 'full' : 'minimal' }); return; }
      const n = Number(e.key);
      if (n >= 1 && n <= VIEWS.length) { setView(VIEWS[n - 1].key); return; }
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setView('today');
        setTimeout(() => quickRef.current?.focus(), 30);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openId, day, pure, setPrefs]);

  // in pure scene, a real mouse move or a click brings the HUD back
  const wake = useCallback(() => setPure(false), []);
  usePureWake(pure, wake);

  const groups = useMemo(() => (tasks ? groupToday(tasks, now) : null), [tasks, now]);
  const note = useMemo(() => (groups ? evelynSays(groups, now) : null), [groups, now]);

  // with her voice on, Evelyn reads the briefing when you arrive (at most once every 30 minutes per tab)
  const hasNote = note !== null;
  const noteRef = useRef(note);
  noteRef.current = note;
  useEffect(() => {
    if (!hasNote || !prefs.voice) return;
    const last = Number(sessionStorage.getItem('evelyn.briefedAt') || 0);
    if (Date.now() - last < 30 * 60 * 1000) return;
    sessionStorage.setItem('evelyn.briefedAt', String(Date.now()));
    speak(noteRef.current!);
  }, [hasNote, prefs.voice]);

  const onFocusEvent = useCallback((kind: 'start' | 'done', title: string) => {
    speak(kind === 'start' ? line(FOCUS_START, { title }) : line(FOCUS_DONE, { title }));
  }, []);
  const focusCandidates = useMemo(
    () => (groups ? [...groups.overdue, ...groups.today, ...groups.upcoming.slice(0, 3), ...groups.undated.slice(0, 3)] : []),
    [groups]
  );

  function local(id: string, patch: Partial<TaskRow>) {
    setTasks((cur) => cur?.map((t) => (t.id === id ? { ...t, ...patch } : t)) ?? cur);
  }

  async function reopen(t: TaskRow, status: TaskRow['status'] = 'todo') {
    local(t.id, { status, completed_at: '' });
    try {
      await json(`/api/tasks/${t.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, completed_at: '' }) });
    } catch {
      toast({ text: 'Couldn’t reopen that task.', error: true });
    }
    refresh();
  }

  async function complete(t: TaskRow) {
    // how many of today's fights are left once this one falls
    const left = groups ? [...groups.overdue, ...groups.today].filter((x) => x.id !== t.id).length : 0;
    if (!t.recurrence) local(t.id, { status: 'done', completed_at: new Date().toISOString() });
    try {
      const r = await json(`/api/tasks/${t.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) });
      if (r.recurring) {
        const said = line(RECURRING, { when: r.task?.deadline_display || 'soon' });
        toast({ text: `${t.title} — ${said}` });
        speak(said);
      } else {
        const said = line(COMPLETE);
        toast({ text: `${said} ${t.title}`, undo: () => reopen(t, t.status === 'done' ? 'todo' : t.status) });
        speak(`${said} ${remaining(left)}`);
      }
    } catch {
      toast({ text: 'That didn’t save. Try again in a moment.', error: true });
    }
    refresh();
  }

  function toggle(t: TaskRow) {
    if (t.status === 'done') reopen(t);
    else complete(t);
  }

  async function move(t: TaskRow, status: TaskRow['status']) {
    if (status === 'done') return complete(t);
    if (t.status === 'done') return reopen(t, status);
    local(t.id, { status });
    try {
      await json(`/api/tasks/${t.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    } catch {
      toast({ text: 'Couldn’t move that card.', error: true });
      refresh();
    }
  }

  async function add(text: string): Promise<boolean> {
    try {
      const r = await json('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      setTasks((cur) => (cur ? [...cur, r.task] : cur));
      const said = line(ADDED);
      toast({ text: `${r.task.title} — ${said}` });
      speak(said);
      loadSide();
      return true;
    } catch {
      toast({ text: 'Couldn’t add that. Your text is still in the box.', error: true });
      return false;
    }
  }

  return (
    <div className={pure ? 'app-pure' : undefined}>
      <Scene prefs={prefs} />
      {pure && (
        <div className="pure-hint">
          Move the mouse or press <kbd>H</kbd> to bring everything back
        </div>
      )}

      <main className="hud" aria-hidden={pure || undefined}>
        {view === 'today' && minimal ? (
          <div className="min-today">
            <div className="min-left">
              <Clock />
              {note && <p className="min-line" aria-live="polite">{note}</p>}
              <FocusTimer compact candidates={focusCandidates} onEvent={onFocusEvent} />
            </div>
            <div className="min-right">
              <TodayPanel ref={quickRef} minimal groups={groups} onToggle={toggle} onOpen={setOpenId} onAdd={add} />
            </div>
          </div>
        ) : view === 'today' ? (
          <div className="hud-today">
            <div className="hud-col-left">
              <Clock />
              <EvelynNote text={note} />
              <FocusTimer candidates={focusCandidates} onEvent={onFocusEvent} />
            </div>
            <div className="hud-col-right">
              <TodayPanel ref={quickRef} groups={groups} onToggle={toggle} onOpen={setOpenId} onAdd={add} />
              <WeekPanel trend={trend} stats={stats} />
            </div>
          </div>
        ) : (
          <div className="view" style={{ gap: 24 }}>
            <div className="view-top">
              <Clock compact />
              <span className="view-spacer" />
              <h1 className="view-title">{VIEWS.find((v) => v.key === view)?.label}</h1>
            </div>
            {view === 'board' && <BoardView tasks={tasks} onMove={move} onOpen={setOpenId} onAdd={add} />}
            {view === 'calendar' && <CalendarView tasks={tasks} onDay={(date, items) => setDay({ date, ...items })} />}
            {view === 'insights' && <InsightsView stats={stats} trend={trend} tasks={tasks} />}
          </div>
        )}
      </main>

      <Dock view={view} onView={setView} prefs={prefs} onPrefs={setPrefs} onPure={() => setPure(true)} openSignal={sceneSignal} compact={minimal} />

      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`glass toast ${t.error ? 'error' : ''}`}>
            <span>{t.text}</span>
            {t.undo ? (
              <button className="btn btn-sm" onClick={() => { t.undo!(); setToasts((c) => c.filter((x) => x.id !== t.id)); }}>Undo</button>
            ) : <span style={{ width: 4 }} />}
          </div>
        ))}
      </div>

      {day && (
        <DayDrawer
          date={day.date}
          done={day.done}
          due={day.due}
          onClose={() => setDay(null)}
          onOpen={(id) => { setDay(null); setOpenId(id); }}
        />
      )}
      {openId && <TaskDrawer taskId={openId} onClose={() => setOpenId(null)} onChanged={refresh} />}
    </div>
  );
}
