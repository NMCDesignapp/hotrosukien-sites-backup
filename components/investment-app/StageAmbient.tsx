'use client';

import { memo, useEffect, useRef } from 'react';

const ROWS = 32;
const COLUMNS = 40;
const DEPTH_STEP = 44;
const NEAR = 80;
const DEPTH_SPAN = ROWS * DEPTH_STEP;
const dust = Array.from({ length: 28 }, (_, index) => ({
  angle: index * 2.399963,
  offset: ((index * 37) % 101) / 101,
  speed: 0.10 + (index % 4) * 0.018,
}));

/** Original blue LED tunnel; bounded canvas, cached glow sprites, at most 30 fps. */
export const StageAmbient = memo(function StageAmbient({ paused = false, subdued = false }: { paused?: boolean; subdued?: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  const elapsedRef = useRef(0);
  const subduedRef = useRef(subdued);
  subduedRef.current = subdued;
  const controlRef = useRef<(() => void) | null>(null);
  pausedRef.current = paused;

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!host || !canvas || !ctx) return;
    const coarse = window.matchMedia('(pointer: coarse)');
    let width = 0, height = 0, visible = false;
    let contextLost = false;
    let frame = 0, previous = 0, lastDraw = 0;
    let interval = 1000 / 30;
    let background: CanvasGradient | null = null;

    const sprite = (color: string) => {
      const image = document.createElement('canvas');
      image.width = image.height = 24;
      const context = image.getContext('2d');
      if (context) {
        const glow = context.createRadialGradient(12, 12, 0, 12, 12, 12);
        glow.addColorStop(0, '#e0f7ff');
        glow.addColorStop(0.50, color);
        glow.addColorStop(0.74, color + 'aa');
        glow.addColorStop(1, color + '00');
        context.fillStyle = glow;
        context.fillRect(0, 0, 24, 24);
      }
      return image;
    };
    const blue = sprite('#168aff');
    const cyan = sprite('#38d6ff');
    const rainbow = ['#ff859a', '#ffb775', '#ffe68b', '#8fe6b0', '#81d9ff', '#a6a0ff', '#df9dff'].map(sprite);

    // Preblend depth/color variants once; each LED still costs only one draw.
    const tinted = Array.from({ length: 9 }, (_, level) => Array.from({ length: 56 }, (_, hue) => {
      const image = document.createElement('canvas');
      image.width = image.height = 24;
      const context = image.getContext('2d')!;
      const mix = level / 8 * 0.72;
      const phase = hue / 8;
      const fraction = (1 - Math.cos((phase % 1) * Math.PI)) / 2;
      context.globalAlpha = 1 - mix;
      context.drawImage(blue, 0, 0);
      context.globalAlpha = mix * (1 - fraction);
      context.drawImage(rainbow[Math.floor(phase)], 0, 0);
      context.globalAlpha = mix * fraction;
      context.drawImage(rainbow[(Math.floor(phase) + 1) % 7], 0, 0);
      return image;
    }));

    const draw = (milliseconds: number) => {
      if (!visible || !background) return;
      const seconds = milliseconds / 1000;
      const centerX = width / 2, centerY = height * 0.47;
      const focal = Math.max(width * 0.85, height * 0.80);
      ctx.globalAlpha = 1;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
      for (let row = 0; row < ROWS; row++) {
        const depth = NEAR + ((row * DEPTH_STEP - seconds * 96) % DEPTH_SPAN + DEPTH_SPAN) % DEPTH_SPAN;
        const scale = focal / depth;
        const fade = Math.min(1, (NEAR + DEPTH_SPAN - depth) / 220);
        // Projected distance makes the growth visible even on tall phone viewports.
        const proximity = Math.min(1, 140 * scale / Math.max(centerY, height - centerY));
        const blend = Math.max(0, Math.min(1, (proximity - 0.25) / 0.75));
        const rainbowMix = blend * blend * (3 - 2 * blend) * 0.72;
        const size = 0.75 + Math.pow(proximity, 1.8) * 5.5;
        const colorPhase = seconds / 3.5 + row * 0.16;
        const tint = tinted[Math.round(rainbowMix / 0.72 * 8)][Math.floor(colorPhase * 8) % 56];
        ctx.globalAlpha = (0.52 + 0.40 * Math.min(1, scale / 3)) * fade;
        for (const side of [-1, 1]) {
          const y = centerY + side * 140 * scale;
          if (y < -8 || y > height + 8) continue;
          for (let column = 0; column < COLUMNS; column++) {
            const x = centerX + (column - (COLUMNS - 1) / 2) * 28 * scale;
            if (x < -8 || x > width + 8) continue;
            ctx.drawImage(rainbowMix > 0.04 ? tint : (column + row) % 5 === 0 ? cyan : blue, x - size, y - size, size * 2, size * 2);
          }
        }
      }
      for (const particle of dust) {
        const phase = (seconds * particle.speed + particle.offset) % 1;
        const travel = phase * phase;
        const x = centerX + Math.cos(particle.angle) * width * 0.75 * travel;
        const y = centerY + Math.sin(particle.angle) * height * 0.75 * travel;
        const size = 0.65 + phase * 1.65;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.58;
        ctx.drawImage(cyan, x - size, y - size, size * 2, size * 2);
      }
      ctx.globalAlpha = 1;
    };

    const canRun = () => visible && !contextLost && !pausedRef.current && document.visibilityState !== 'hidden';
    const tick = (now: number) => {
      frame = 0;
      if (!canRun()) return;
      if (previous) elapsedRef.current += Math.min(80, now - previous);
      previous = now;
      const frameInterval = subduedRef.current ? Math.max(interval, 1000 / 12) : interval;
      if (now - lastDraw >= frameInterval) {
        draw(elapsedRef.current);
        lastDraw = now - ((now - lastDraw) % frameInterval);
      }
      frame = requestAnimationFrame(tick);
    };
    const control = () => {
      if (!canRun()) {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
        canvas.dataset.motion = 'paused';
      } else if (!frame) {
        previous = 0;
        lastDraw = 0;
        canvas.dataset.motion = 'running';
        frame = requestAnimationFrame(tick);
      }
    };
    const measure = () => {
      const rect = host.getBoundingClientRect();
      visible = rect.width > 0 && rect.height > 0;
      interval = 1000 / (coarse.matches || rect.width < 768 ? 24 : 30);
      if (visible) {
        // Resolution is bounded independently from a phone's desktop-mode viewport.
        const ratio = Math.min(1, 960 / rect.width, 960 / rect.height, Math.sqrt(420000 / (rect.width * rect.height)));
        const nextWidth = Math.max(1, Math.round(rect.width * ratio));
        const nextHeight = Math.max(1, Math.round(rect.height * ratio));
        if (nextWidth !== width || nextHeight !== height) {
          width = canvas.width = nextWidth;
          height = canvas.height = nextHeight;
          background = ctx.createRadialGradient(width / 2, height * 0.47, 0, width / 2, height * 0.47, Math.max(width, height) * 0.75);
          background.addColorStop(0, '#0a2d63');
          background.addColorStop(0.48, '#071c43');
          background.addColorStop(1, '#030d25');
          draw(elapsedRef.current);
        }
      }
      control();
    };
    // Some mobile browsers discard a pending animation callback or the canvas
    // backing store when returning from another app. Always start a fresh loop.
    const restart = () => {
      cancelAnimationFrame(frame);
      frame = 0; previous = 0;
      measure();
    };
    const lost = (event: Event) => {
      event.preventDefault(); contextLost = true; control();
    };
    const restored = () => {
      contextLost = false; width = 0; height = 0; background = null; restart();
    };
    controlRef.current = control;
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    document.addEventListener('visibilitychange', restart);
    window.addEventListener('pageshow', restart);
    window.addEventListener('focus', restart);
    canvas.addEventListener('contextlost', lost);
    canvas.addEventListener('contextrestored', restored);
    measure();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', restart);
      window.removeEventListener('pageshow', restart);
      window.removeEventListener('focus', restart);
      canvas.removeEventListener('contextlost', lost);
      canvas.removeEventListener('contextrestored', restored);
      controlRef.current = null;
    };
  }, []);

  useEffect(() => { controlRef.current?.(); }, [paused]);

  return (
    <div ref={hostRef} className="ld-stage-ambient" data-stage-ambient
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0, background: '#071a38' }}>
      <canvas ref={canvasRef} aria-hidden="true" data-stage-tunnel style={{ display: 'block', width: '100%', height: '100%', opacity: subdued ? 0.56 : 0.82 }} />

    </div>
  );
});

