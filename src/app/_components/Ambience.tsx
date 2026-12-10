'use client';

import { useEffect, useRef } from 'react';
import type { Ambience as Kind } from '@/lib/scene';

type Streak = { x: number; y: number; len: number; speed: number; alpha: number };
type Drop = { x: number; y: number; r: number; wait: number; vy: number };
type Flake = { x: number; y: number; r: number; vy: number; phase: number; sway: number; alpha: number };
type Fly = { x: number; y: number; vx: number; vy: number; r: number; t: number; rate: number };

const TILT = 0.21; // rain slant: horizontal drift per unit of fall

/**
 * Weather drawn on one canvas: rain (with drops running down the glass), snow, or fireflies.
 * One canvas instead of hundreds of DOM nodes keeps it light, and lets a frame be saved as an image later.
 */
export default function Ambience({ kind, intensity, paused, glass = false }: { kind: Kind; intensity: number; paused: boolean; glass?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || (kind === 'calm' && !glass)) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas!.clientWidth;
      h = canvas!.clientHeight;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    const k = 0.25 + intensity * 1.1;
    const area = (window.innerWidth * window.innerHeight) / (1440 * 900);

    const streaks: Streak[] = Array.from({ length: Math.round(140 * k * area) }, () => ({
      x: rnd(0, w * 1.25), y: rnd(-h, h), len: rnd(14, 34), speed: rnd(14, 22), alpha: rnd(0.12, 0.38),
    }));
    const drops: Drop[] = Array.from({ length: Math.round((glass ? 46 : 26) * (glass ? Math.max(k, 0.8) : k) * area) }, () => ({
      x: rnd(0, w), y: rnd(0, h * 0.8), r: rnd(1.8, 4.2), wait: rnd(0, 600), vy: 0,
    }));
    const flakes: Flake[] = Array.from({ length: Math.round(120 * k * area) }, () => ({
      x: rnd(0, w), y: rnd(-h, h), r: rnd(0.8, 3), vy: rnd(0.4, 1.3), phase: rnd(0, Math.PI * 2), sway: rnd(0.2, 0.7), alpha: rnd(0.35, 0.9),
    }));
    const flies: Fly[] = Array.from({ length: Math.round(34 * k * area) }, () => ({
      x: rnd(0, w), y: rnd(h * 0.35, h), vx: rnd(-0.25, 0.25), vy: rnd(-0.45, -0.1), r: rnd(1.2, 2.6), t: rnd(0, 10), rate: rnd(0.015, 0.04),
    }));

    let raf = 0;
    let last = performance.now();

    function frame(now: number) {
      const dt = Math.min(3, (now - last) / 16.67); // in 60fps frames; clamp after tab switches
      last = now;
      ctx!.clearRect(0, 0, w, h);

      if (kind === 'rain') {
        ctx!.lineWidth = 1;
        ctx!.lineCap = 'round';
        for (const s of streaks) {
          s.y += s.speed * dt;
          s.x -= s.speed * TILT * dt;
          if (s.y > h + 40) { s.y = rnd(-120, -20); s.x = rnd(0, w * 1.25); }
          ctx!.strokeStyle = `rgba(200,226,240,${s.alpha})`;
          ctx!.beginPath();
          ctx!.moveTo(s.x, s.y);
          ctx!.lineTo(s.x + s.len * TILT, s.y - s.len);
          ctx!.stroke();
        }
      } else if (kind === 'snow') {
        for (const f of flakes) {
          f.phase += 0.012 * dt;
          f.y += f.vy * dt;
          f.x += Math.sin(f.phase) * f.sway * dt;
          if (f.y > h + 6) { f.y = rnd(-40, -6); f.x = rnd(0, w); }
          ctx!.fillStyle = `rgba(244,248,252,${f.alpha})`;
          ctx!.beginPath();
          ctx!.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx!.fill();
        }
      } else if (kind === 'fireflies') {
        for (const f of flies) {
          f.t += f.rate * dt;
          f.vx += rnd(-0.02, 0.02) * dt;
          f.vx = Math.max(-0.4, Math.min(0.4, f.vx));
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          if (f.y < -20 || f.x < -20 || f.x > w + 20) { f.y = h + 10; f.x = rnd(0, w); }
          const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(f.t * 3));
          const g = ctx!.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 6);
          g.addColorStop(0, `rgba(255,220,160,${a})`);
          g.addColorStop(0.25, `rgba(255,190,110,${a * 0.5})`);
          g.addColorStop(1, 'rgba(255,190,110,0)');
          ctx!.fillStyle = g;
          ctx!.beginPath();
          ctx!.arc(f.x, f.y, f.r * 6, 0, Math.PI * 2);
          ctx!.fill();
        }
      }
      if (kind === 'rain' || glass) {
          for (const d of drops) {
            if (d.wait > 0) d.wait -= dt;
            else { d.vy = Math.min(d.vy + 0.05 * dt, 3.2); d.y += d.vy * dt; }
            if (d.y > h + 10) { d.x = rnd(0, w); d.y = rnd(0, h * 0.6); d.wait = rnd(120, 700); d.vy = 0; }
            const g = ctx!.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.4, 0, d.x, d.y, d.r * 1.3);
            g.addColorStop(0, 'rgba(255,255,255,0.55)');
            g.addColorStop(0.6, 'rgba(190,220,240,0.14)');
            g.addColorStop(1, 'rgba(190,220,240,0)');
            ctx!.fillStyle = g;
            ctx!.beginPath();
            ctx!.ellipse(d.x, d.y, d.r, d.r * 1.25, 0, 0, Math.PI * 2);
            ctx!.fill();
            if (d.vy > 0.6) {
              ctx!.strokeStyle = 'rgba(190,220,240,0.10)';
              ctx!.lineWidth = d.r * 0.8;
              ctx!.beginPath();
              ctx!.moveTo(d.x, d.y - d.r);
              ctx!.lineTo(d.x, d.y - d.r - d.vy * 14);
              ctx!.stroke();
            }
          }
      }
      if (!paused) raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [kind, intensity, paused, glass]);

  return <canvas ref={ref} className="scene-canvas" aria-hidden="true" />;
}
