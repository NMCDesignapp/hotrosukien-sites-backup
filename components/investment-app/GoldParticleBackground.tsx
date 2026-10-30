'use client';

import { memo, useEffect, useRef } from 'react';

/** Original, resolution-aware artwork. No stock footage or raster upscaling. */
export const GoldParticleBackground = memo(function GoldParticleBackground({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;
    const base = document.createElement('canvas');
    const baseContext = base.getContext('2d');
    if (!baseContext) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0, height = 0, frame = 0, previous = 0, elapsed = 0;
    let seed = 24317;
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const particles = Array.from({ length: 900 }, () => ({ x: random(), rise: random(), speed: 0.014 + random() * 0.023, size: 0.35 + random() * 1.1, alpha: 0.35 + random() * 0.65, phase: random() * Math.PI * 2 }));
    const bokeh = Array.from({ length: 24 }, () => ({ x: random(), y: random(), radius: 10 + random() * 24, speed: 0.004 + random() * 0.01, phase: random() * Math.PI * 2 }));
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 96;
    const sc = sprite.getContext('2d');
    if (sc) {
      const glow = sc.createRadialGradient(48, 48, 0, 48, 48, 48);
      glow.addColorStop(0, 'rgba(255,255,237,.75)'); glow.addColorStop(.65, 'rgba(255,251,217,.4)'); glow.addColorStop(1, 'rgba(255,250,215,0)');
      sc.fillStyle = glow; sc.fillRect(0, 0, 96, 96);
    }
    const draw = () => {
      if (!width || !height) return;
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      for (const orb of bokeh) {
        const x = (orb.x + Math.sin(elapsed * 0.08 + orb.phase) * 0.018) * width;
        const y = ((orb.y - elapsed * orb.speed) % 1 + 1) % 1 * height;
        const r = orb.radius * Math.max(.7, Math.min(width / 1600, 1.4));
        ctx.globalAlpha = .65; ctx.drawImage(sprite, x - r, y - r, r * 2, r * 2);
      }
      const count = width < 768 ? 260 : 900;
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        const rise = (p.rise + elapsed * p.speed) % 1;
        const x = (p.x + Math.sin(elapsed * .18 + p.phase) * .009) * width;
        const y = height * (1 - Math.pow(rise, 1.7));
        const fade = Math.min(1, rise * 18, (1 - rise) * 5);
        ctx.globalAlpha = p.alpha * fade * (.8 + .2 * Math.sin(elapsed * .6 + p.phase));
        ctx.fillStyle = i % 4 === 0 ? '#ba8a29' : '#fffef1';
        // Sharp points keep fine detail; soft focus is reserved for distant bokeh.
        ctx.fillRect(x, y, p.size, p.size);
        if (i % 41 === 0) {
          ctx.globalAlpha *= .5;
          ctx.fillRect(x - 2, y, p.size + 4, .55);
          ctx.fillRect(x, y - 2, .55, p.size + 4);
        }
      }
      ctx.globalAlpha = 1;
    };
    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      width = bounds.width; height = bounds.height;
      if (!width || !height) return;
      const density = Math.min(window.devicePixelRatio || 1, 2, 4096 / width, 4096 / height, Math.sqrt(8294400 / (width * height)));
      canvas.width = base.width = Math.max(1, Math.round(width * density));
      canvas.height = base.height = Math.max(1, Math.round(height * density));
      baseContext.setTransform(base.width / width, 0, 0, base.height / height, 0, 0);
      const gradient = baseContext.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, '#fff6df'); gradient.addColorStop(.48, '#f4dfa8'); gradient.addColorStop(1, '#e5bc61');
      baseContext.fillStyle = gradient; baseContext.fillRect(0, 0, width, height);
      const light = baseContext.createRadialGradient(width * .46, height * .02, 0, width * .46, height * .02, width * .65);
      light.addColorStop(0, 'rgba(255,255,250,.9)'); light.addColorStop(1, 'rgba(255,255,250,0)');
      baseContext.fillStyle = light; baseContext.fillRect(0, 0, width, height);
      // Fine static glitter is cached; only the drifting layer is repainted per frame.
      let floorSeed = 77003;
      const floorRandom = () => { floorSeed = (floorSeed * 16807) % 2147483647; return (floorSeed - 1) / 2147483646; };
      for (let i = 0; i < (width < 768 ? 700 : 3000); i++) {
        const x = floorRandom() * width;
        const depth = floorRandom();
        const y = height * (.72 + .28 * Math.pow(depth, .42));
        baseContext.globalAlpha = .25 + depth * .5;
        baseContext.fillStyle = i % 5 ? '#fffdf0' : '#b78325';
        baseContext.fillRect(x, y, .55 + (i % 4) * .22, .55 + (i % 4) * .22);
      }
      baseContext.globalAlpha = 1;
      draw();
    };
    const tick = (time: number) => {
      if (document.hidden || reduced.matches) { frame = 0; previous = 0; return; }
      if (!previous || time - previous >= 1000 / 24) {
        if (previous) elapsed += Math.min((time - previous) / 1000, .1);
        previous = time; draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      cancelAnimationFrame(frame); frame = 0; previous = 0;
      draw();
      if (!document.hidden && !reduced.matches) frame = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas); resize(); update();
    document.addEventListener('visibilitychange', update); reduced.addEventListener('change', update);
    window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); document.removeEventListener('visibilitychange', update); reduced.removeEventListener('change', update); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas ref={ref} className={className} aria-hidden="true" data-gold-background />;
});
