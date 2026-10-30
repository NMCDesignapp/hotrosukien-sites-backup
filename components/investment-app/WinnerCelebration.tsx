'use client';

import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Trophy } from 'lucide-react';
import { isExcelParticipant } from '@/lib/lucky-draw-source';

type Winner = { id?: string; customerName: string; advisor: string; prizeName: string; gift: string };

function WinnerName({ name }: { name: string }) {
  const container = useRef<HTMLHeadingElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const heading = container.current;
    const label = text.current;
    if (!heading || !label) return;
    let disposed = false;
    let lastWidth = -1;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const fit = () => {
      if (disposed) return;
      const width = heading.clientWidth;
      // Font changes alter heading height. Observe width only, so fitting the
      // text cannot trigger another fit/resize cycle on its own heading.
      if (width <= 0 || width === lastWidth || !context) return;
      lastWidth = width;
      const preferred = Math.min(42, Math.max(22, width * 0.07));
      const style = getComputedStyle(label);
      context.font = `${style.fontWeight} ${preferred}px ${style.fontFamily}`;
      const naturalWidth = context.measureText(name.toLocaleUpperCase('vi')).width;
      const fitted = Math.min(preferred, preferred * (width - 2) / Math.max(1, naturalWidth));
      // Measure offscreen and write only the final size; never flash at the
      // preferred size before shrinking a long name back down.
      label.style.fontSize = `${Math.max(1, fitted)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(heading);
    void document.fonts.ready.then(() => { lastWidth = -1; fit(); });
    return () => { disposed = true; observer.disconnect(); };
  }, [name]);
  return (
    <h2 ref={container} data-winner-name style={{ width: '100%', minWidth: 0, margin: '10px 0 0', lineHeight: 1.3, fontWeight: 900, color: '#fff1ad', textShadow: '0 2px 12px rgba(255,224,138,.22)' }}>
      <span ref={text} style={{ display: 'inline-block', whiteSpace: 'nowrap', fontSize: 22, textTransform: 'uppercase' }}>{name}</span>
    </h2>
  );
}

export const WinnerCelebration = memo(function WinnerCelebration({ winner, drawMode, visible }: {
  winner: Winner | null;
  drawMode: 'customer' | 'advisor';
  visible: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  const reducedMotion = useReducedMotion();
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {visible && winner && (
        <motion.div
          key="winner-celebration"
          data-winner-overlay
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.25 }}
          style={{ position: 'fixed', inset: 0, zIndex: 110, display: 'grid', placeItems: 'center', padding: 16, overflow: 'hidden', background: 'rgba(3,9,20,.84)', pointerEvents: 'none' }}
        >
          {/* A steady glow avoids repeating flashes and full-screen blur repaints. */}
          <div aria-hidden="true" data-winner-effects style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'radial-gradient(ellipse at center, rgba(255,207,92,.16), rgba(56,189,248,.06) 40%, transparent 70%)' }} />
          <div aria-hidden="true" data-winner-rays style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', overflow: 'hidden', pointerEvents: 'none' }}>
            <motion.div
              initial={{ rotate: -12 }} animate={{ rotate: reducedMotion ? -12 : 24 }}
              transition={{ duration: 12, ease: 'linear' }}
              style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: '-70vmax', marginTop: '-70vmax', width: '140vmax', height: '140vmax', opacity: 0.48,
                background: 'repeating-conic-gradient(from 0deg, transparent 0deg 13deg, rgba(255,211,98,.04) 15deg, rgba(255,220,128,.38) 18deg, rgba(255,211,98,.04) 21deg, transparent 23deg 30deg)',
                maskImage: 'radial-gradient(circle, transparent 0%, #000 12%, #000 33%, transparent 66%)',
                WebkitMaskImage: 'radial-gradient(circle, transparent 0%, #000 12%, #000 33%, transparent 66%)' }}
            />
          </div>
          <section
            data-winner-card role="status" aria-live="polite" aria-atomic="true"
            style={{ position: 'relative', zIndex: 1, boxSizing: 'border-box', width: 'min(720px, 100%)', minWidth: 0, maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto', padding: 'clamp(16px, 3vw, 30px)', borderRadius: 22, textAlign: 'center', background: 'linear-gradient(145deg, #0b1d37, #183b65 52%, #0b1d37)', border: '1px solid rgba(255,224,138,.7)', boxShadow: '0 20px 65px rgba(0,0,0,.55), 0 0 32px rgba(255,224,138,.12)' }}
          >
            <p style={{ margin: 0, fontSize: 10, fontWeight: 700, letterSpacing: '.18em', color: '#e8d99f' }}>✦ KHOẢNH KHẮC VINH DANH ✦</p>
            <div style={{ margin: '12px auto', width: 56, height: 56, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'rgba(255,224,138,.1)', border: '1px solid rgba(255,224,138,.3)' }}>
              <Trophy size={32} color="#fff1ad" />
            </div>
            <p style={{ margin: 0, color: '#6ee7b7', fontWeight: 800, fontSize: 'clamp(14px, 2vw, 18px)', letterSpacing: '.16em' }}>CHÚC MỪNG</p>
            <WinnerName name={winner.customerName} />
            {drawMode === 'customer' && winner.advisor && <p style={{ margin: '8px 0 0', fontSize: 'clamp(12px, 1.7vw, 17px)', color: '#cbd5e1', overflowWrap: 'anywhere' }}>{isExcelParticipant(winner.id || '') ? '' : 'TVV: '}<strong style={{ color: '#f5d870' }}>{winner.advisor}</strong></p>}
            <div style={{ marginTop: 18, padding: '12px 16px', borderRadius: 14, background: 'rgba(6,95,70,.55)', border: '1px solid rgba(52,211,153,.4)', overflowWrap: 'anywhere' }}>
              <p style={{ margin: 0, fontSize: 10, letterSpacing: '.2em', color: '#a7d8c5' }}>GIẢI THƯỞNG</p>
              <p style={{ margin: '4px 0 0', fontWeight: 800, fontSize: 'clamp(20px, 2.5vw, 28px)', lineHeight: 1.25, color: '#d1fae5' }}>{winner.prizeName}</p>
              {winner.gift && <p style={{ margin: '6px 0 0', fontSize: 'clamp(14px, 1.8vw, 18px)', color: '#fff1ad' }}>🎁 {winner.gift}</p>}
            </div>
          </section>
        </motion.div>
      )}
    </AnimatePresence>, document.body,
  );
});


