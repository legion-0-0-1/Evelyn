'use client';

import { useEffect, useState } from 'react';
import { TZ, istHour, session } from '@/lib/time';

/** Live IST clock. Renders nothing until mounted so server and browser never disagree. */
export default function Clock({ compact = false }: { compact?: boolean }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return <div className={compact ? 'clock-compact' : ''} style={{ minHeight: compact ? 60 : 152 }} />;

  const [digits, ampm] = now
    .toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true })
    .split(' ');
  const date = now.toLocaleDateString('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className={compact ? 'clock-compact' : ''}>
      <div className="clock-time">
        <time className="clock-digits" dateTime={now.toISOString()}>{digits}</time>
        <span className="clock-ampm">{ampm}</span>
      </div>
      <div className="clock-date">
        {date} · <em>{session(istHour(now))}</em>
      </div>
    </div>
  );
}
