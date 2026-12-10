'use client';

import { Sun, Columns3, CalendarDays, BarChart3, LogOut } from 'lucide-react';
import type { ScenePrefs } from '@/lib/scene';
import ScenePicker from './ScenePicker';

export type View = 'today' | 'board' | 'calendar' | 'insights';

export const VIEWS: { key: View; label: string; Icon: typeof Sun }[] = [
  { key: 'today', label: 'Today', Icon: Sun },
  { key: 'board', label: 'Board', Icon: Columns3 },
  { key: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { key: 'insights', label: 'Insights', Icon: BarChart3 },
];

type Props = {
  view: View;
  onView: (v: View) => void;
  prefs: ScenePrefs;
  onPrefs: (p: Partial<ScenePrefs>) => void;
  onPure: () => void;
  /** Bumped by the B key to open the scene picker. */
  openSignal?: number;
  /** Icons only (minimal layout). */
  compact?: boolean;
};

export default function Dock({ view, onView, prefs, onPrefs, onPure, openSignal = 0, compact = false }: Props) {
  async function signOut() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <nav className={compact ? 'dock dock-compact' : 'dock'} aria-label="Main">
      {VIEWS.map(({ key, label, Icon }, i) => (
        <button
          key={key}
          className="dock-btn"
          aria-current={view === key ? 'page' : undefined}
          onClick={() => onView(key)}
          title={`${label} (${i + 1})`}
          aria-label={compact ? label : undefined}
        >
          <Icon size={16} aria-hidden="true" />
          {!compact && label}
        </button>
      ))}
      <span className="dock-sep" aria-hidden="true" />
      <ScenePicker prefs={prefs} onPrefs={onPrefs} onPure={onPure} openSignal={openSignal} compact={compact} showLayout />
      <button className="icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
        <LogOut size={16} />
      </button>
    </nav>
  );
}
