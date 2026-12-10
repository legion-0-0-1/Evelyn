'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CalendarData, Stats, TaskRow } from '@/lib/types';
import { groupToday, evelynSays } from '@/lib/evelyn';
import { useScenePrefs, usePureWake } from '@/lib/scene';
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
  }, [openId, day, pure]);

  // in pure scene, a real mouse move or a click brings the HUD back
  const wake = useCallback(() => setPure(false), []);
  usePureWake(pure, wake);

  const groups = useMemo(() => (tasks ? groupToday(tasks, now) : null), [tasks, now]);
  const note = useMemo(() => (groups ? evelynSays(groups, now) : null), [groups, now]);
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
    if (!t.recurrence) local(t.id, { status: 'done', completed_at: new Date().toISOString() });
    try {
      const r = await json(`/api/tasks/${t.id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'complete' }) });
      if (r.recurring) toast({ text: `Done for now — “${t.title}” comes back ${r.task?.deadline_display || 'next time'}.` });
      else toast({ text: `Done: ${t.title}`, undo: () => reopen(t, t.status === 'done' ? 'todo' : t.status) });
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
      toast({ text: `Added: ${r.task.title}` });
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
        {view === 'today' ? (
          <div className="hud-today">
            <div className="hud-col-left">
              <Clock />
              <EvelynNote text={note} />
              <FocusTimer candidates={focusCandidates} />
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

      <Dock view={view} onView={setView} prefs={prefs} onPrefs={setPrefs} onPure={() => setPure(true)} openSignal={sceneSignal} />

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
