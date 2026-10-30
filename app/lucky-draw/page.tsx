'use client';

import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Settings, X, Trophy, Users, Gift, Crown, Star, Dices, Diamond,
  Pause, Play, Plus, Trash2
} from 'lucide-react';
import { DRAW_SOURCE_STORAGE_KEY, isExcelParticipant, parseDrawExcel, type DrawParticipant, type DrawSource } from '@/lib/lucky-draw-source';
import { StageAmbient } from '@/components/investment-app/StageAmbient';
import { WinnerCelebration } from '@/components/investment-app/WinnerCelebration';
import { useInvestmentStore } from '@/lib/investment-store';
import { LUCKY_DRAW_WINNERS_STORAGE_KEY, readSavedWinners } from '@/lib/excel-customers';

// Types
interface Prize {
  id: string;
  name: string;
  quantity: number;
  remaining: number;
  gift: string;
}

interface Winner {
  id: string;
  customerName: string;
  advisor: string;
  prizeName: string;
  gift: string;
  drawMode?: 'customer' | 'advisor';
}

// Confetti particle system
class ConfettiSystem {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Array<{
    x: number; y: number; vx: number; vy: number;
    color: string; size: number; rotation: number;
    rotationSpeed: number; opacity: number; shape: 'rect' | 'circle' | 'star';
  }> = [];
  private animFrame: number = 0;
  private running = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  start() {
    this.stop(); // One celebration owns exactly one animation loop.
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.running = true;
    const colors = [
      '#d4a843', '#f5d870', '#ffe066', '#ff6b6b', '#4ecdc4',
      '#45b7d1', '#f9ca24', '#f0932b', '#eb4d4b', '#0d5a3f',
      '#e74c3c', '#9b59b6', '#3498db', '#1abc9c', '#e67e22',
      '#fd79a8', '#a29bfe', '#10b981', '#fdcb6e', '#6c5ce7',
    ];
    const shapes: Array<'rect' | 'circle' | 'star'> = ['rect', 'circle', 'star'];
    const count = window.innerWidth < 768 ? 90 : 180;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: -Math.random() * this.canvas.height * 0.5,
        vx: (Math.random() - 0.5) * 12,
        vy: Math.random() * 6 + 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 12 + 4,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10,
        opacity: 1,
        shape: shapes[Math.floor(Math.random() * shapes.length)],
      });
    }
    this.animate();
  }

  stop() {
    this.running = false;
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    this.particles = [];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private drawStar(cx: number, cy: number, spikes: number, outerRadius: number, innerRadius: number) {
    let rot = Math.PI / 2 * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;
    this.ctx.beginPath();
    this.ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      this.ctx.lineTo(x, y);
      rot += step;
      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      this.ctx.lineTo(x, y);
      rot += step;
    }
    this.ctx.lineTo(cx, cy - outerRadius);
    this.ctx.closePath();
    this.ctx.fill();
  }

  private animate = () => {
    if (!this.running) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    let alive = false;
    for (const p of this.particles) {
      p.x += p.vx;
      p.vy += 0.1;
      p.y += p.vy;
      p.rotation += p.rotationSpeed;
      if (p.y > this.canvas.height) {
        p.opacity -= 0.02;
      }
      if (p.opacity <= 0) continue;
      alive = true;
      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate((p.rotation * Math.PI) / 180);
      this.ctx.globalAlpha = p.opacity;
      this.ctx.fillStyle = p.color;
      if (p.shape === 'rect') {
        this.ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      } else if (p.shape === 'circle') {
        this.ctx.beginPath();
        this.ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        this.ctx.fill();
      } else {
        this.drawStar(0, 0, 5, p.size / 2, p.size / 4);
      }
      this.ctx.restore();
    }
    if (alive) {
      this.animFrame = requestAnimationFrame(this.animate);
    } else {
      this.stop();
    }
  };
}

const PRIZE_ICONS = [Crown, Star, Trophy, Gift, Dices];

type DrawMode = 'customer' | 'advisor';

function titleCase(str: string) {
  if (!str) return '';
  return str.split(/\s+/).map(word => {
    if (!word) return word;
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(' ');
}

// Pick an unbiased winner at the exact moment STOP is requested.
// Rejection sampling avoids the small modulo bias that a direct Uint32 % length would introduce.
function secureRandomIndex(length: number) {
  if (length <= 0) return -1;
  if (typeof window === 'undefined' || !window.crypto?.getRandomValues) {
    return Math.floor(Math.random() * length);
  }

  const range = 0x100000000;
  const limit = range - (range % length);
  const values = new Uint32Array(1);
  let value = 0;
  do {
    window.crypto.getRandomValues(values);
    value = values[0];
  } while (value >= limit);
  return value % length;
}


// Slot item height - bigger for desktop projection
const SLOT_ITEM_HEIGHT_MOBILE = 56;
const SLOT_ITEM_HEIGHT_DESKTOP = 100;

// LED strip component - runs around in circles
function CircularLEDStrip() {
  return (
    <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden" style={{ borderRadius: '0' }}>
      {/* Top LED row - chase left to right */}
      <div className="absolute top-0 left-0 right-0 h-2.5 flex overflow-hidden">
        {Array.from({ length: 30 }).map((_, i) => (
          <div
            key={`top-${i}`}
            className="flex-1 led-dot"
            style={{ animationDelay: `${i * 0.12}s` }}
          />
        ))}
      </div>
      {/* Bottom LED row - chase right to left */}
      <div className="absolute bottom-0 left-0 right-0 h-2.5 flex overflow-hidden">
        {Array.from({ length: 30 }).map((_, i) => (
          <div
            key={`bot-${i}`}
            className="flex-1 led-dot"
            style={{ animationDelay: `${(30 - i) * 0.12}s` }}
          />
        ))}
      </div>
      {/* Left LED column - chase top to bottom */}
      <div className="absolute top-2.5 left-0 bottom-2.5 w-2.5 flex flex-col overflow-hidden">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={`left-${i}`}
            className="flex-1 led-dot-v"
            style={{ animationDelay: `${(30 + i) * 0.12}s` }}
          />
        ))}
      </div>
      {/* Right LED column - chase bottom to top */}
      <div className="absolute top-2.5 right-0 bottom-2.5 w-2.5 flex flex-col overflow-hidden">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={`right-${i}`}
            className="flex-1 led-dot-v"
            style={{ animationDelay: `${(54 - i) * 0.12}s` }}
          />
        ))}
      </div>
      {/* Corner glow dots */}
      {[
        { top: 0, left: 0 },
        { top: 0, right: 0 },
        { bottom: 0, left: 0 },
        { bottom: 0, right: 0 },
      ].map((pos, i) => (
        <div
          key={`corner-${i}`}
          className="absolute w-3 h-3 led-corner"
          style={{ ...pos, animationDelay: `${i * 0.8}s` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

export default function LuckyDrawPage() {
  const store = useInvestmentStore();
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const desktopTrackRef = useRef<HTMLDivElement>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);
  const confettiRef = useRef<ConfettiSystem | null>(null);
  const customerTableRef = useRef<HTMLDivElement>(null);
  const customerTableDesktopRef = useRef<HTMLDivElement>(null);
  const winnerTableRef = useRef<HTMLDivElement>(null);
  const customerListMobileRef = useRef<HTMLDivElement>(null);
  const customerListDesktopRef = useRef<HTMLDivElement>(null);
  const customerScrollPositionRef = useRef({ mobile: 0, desktop: 0 });
  const [mobileListNeedsLoop, setMobileListNeedsLoop] = useState(false);
  const [desktopListNeedsLoop, setDesktopListNeedsLoop] = useState(false);

  // State
  const [currentPrizeIndex, setCurrentPrizeIndex] = useState(0);
  const [drawMode] = useState<DrawMode>('customer'); // event-polish-v2-lucky: cố định DS khách hàng tham dự theo yêu cầu giao diện
  const [winners, setWinners] = useState<Winner[]>([]);
  const winnerDisplayList = useMemo(() => [...winners].reverse(), [winners]);
  const [wonCustomerIds, setWonCustomerIds] = useState<Set<string>>(new Set());
  const [isSpinning, setIsSpinning] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [currentWinner, setCurrentWinner] = useState<Winner | null>(null);
  const [showResult, setShowResult] = useState(false);

  // Settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'prizes' | 'customers'>('general');
  const [editPrizes, setEditPrizes] = useState<Prize[]>([]);
  const [newPrizeName, setNewPrizeName] = useState('');
  const [newPrizeQty, setNewPrizeQty] = useState('1');
  const [newPrizeGift, setNewPrizeGift] = useState('');

  // Auto scroll - customer list always on, winner list manual scroll
  const [autoScroll] = useState(true);

  // Track whether prizes have been initialized from store
  const [localPrizeOverrides, setLocalPrizeOverrides] = useState<Prize[] | null>(null);

  const [customerSource, setCustomerSource] = useState<DrawSource>('customers');
  const [excelCustomers, setExcelCustomers] = useState<DrawParticipant[]>([]);
  const [excelFilename, setExcelFilename] = useState('');
  const [sourceReady, setSourceReady] = useState(false);
  const [sourceError, setSourceError] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAW_SOURCE_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (!Array.isArray(saved.rows) || !saved.rows.every((row: DrawParticipant) =>
          row && typeof row.id === 'string' && isExcelParticipant(row.id) &&
          typeof row.name === 'string' && typeof row.advisor === 'string')) {
          throw new Error('Danh sách Excel đã lưu không hợp lệ. Vui lòng tải lại file.');
        }
        setExcelCustomers(saved.rows);
        setExcelFilename(typeof saved.filename === 'string' ? saved.filename : '');
        setCustomerSource(saved.source === 'excel' ? 'excel' : 'customers');
      }
    } catch {
      setCustomerSource('excel');
      setSourceError('Không khôi phục được nguồn đã lưu. Vui lòng chọn nguồn và tải lại file Excel nếu cần.');
    }
    setSourceReady(true);
  }, []);

  useEffect(() => {
    if (!sourceReady) return;
    try {
      localStorage.setItem(DRAW_SOURCE_STORAGE_KEY, JSON.stringify({
        source: customerSource, rows: excelCustomers, filename: excelFilename,
      }));
    } catch {
      setSourceError('Trình duyệt không lưu được danh sách. Cần tải lại file sau khi đóng trang.');
    }
  }, [sourceReady, customerSource, excelCustomers, excelFilename]);

  const handleExcelUpload = async (file: File) => {
    if (spinPhaseRef.current !== 'idle' || isImporting) return;
    setIsImporting(true);
    setSourceError('');
    try {
      const rows = await parseDrawExcel(file);
      setExcelCustomers(rows);
      setExcelFilename(file.name);
      setCustomerSource('excel');
      setCurrentWinner(null);
      setShowResult(false);
    } catch (error) {
      setSourceError(error instanceof Error ? error.message : 'Không đọc được file Excel.');
    } finally {
      setIsImporting(false);
    }
  };

  const winnersRef = useRef(winners);
  winnersRef.current = winners;
  const drawGenerationRef = useRef<string | null>(null);
  const syncWinnersRef = useRef<() => Promise<void>>(async () => {});
  const clearDrawRef = useRef<() => void>(() => {});
  const [winnerSyncError, setWinnerSyncError] = useState('');

  // The database owns winner history. Browser storage is only an export cache;
  // after an archive/reset it must never restore results from the old event.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let inFlight: Promise<void> | null = null;
    let migrated = false;
    const sync = (): Promise<void> => {
      if (inFlight) return inFlight;
      inFlight = (async () => {
        try {
          const response = await fetch('/api/lucky-draw-winners', { cache: 'no-store' });
          const data = await response.json<any>();
          if (!response.ok || !data.success) throw new Error('Không tải được kết quả quay số.');
          if (cancelled) return;
          if (!migrated && data.generation === 'legacy') {
            migrated = true;
            // One-time adoption of results created before server persistence.
            for (const [index, winner] of (readSavedWinners() as Array<Winner & { id: string }>).entries()) {
              const saved = await fetch('/api/lucky-draw-winners', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...winner, id: winner.id || `legacy-${index}-${winner.customerName}`, generation: data.generation }),
              });
              if (!saved.ok) throw new Error('Không đồng bộ được kết quả cũ. Vui lòng tải lại trang.');
            }
            // Fetch again only if there was browser history to adopt.
            if (readSavedWinners().length) {
              const refreshed = await fetch('/api/lucky-draw-winners', { cache: 'no-store' });
              const latest = await refreshed.json<any>();
              if (!refreshed.ok || !latest.success) throw new Error('Không tải được kết quả quay số.');
              Object.assign(data, latest);
            }
          }
          if (cancelled) return;
          if (drawGenerationRef.current !== data.generation) clearDrawRef.current();
          drawGenerationRef.current = data.generation;
          if (spinPhaseRef.current === 'idle' && JSON.stringify(winnersRef.current) !== JSON.stringify(data.winners)) {
            setLocalPrizeOverrides(null);
            setWinners(data.winners);
          }
          try { localStorage.setItem(LUCKY_DRAW_WINNERS_STORAGE_KEY, JSON.stringify(data.winners)); } catch {}
          setWinnerSyncError('');
        } catch (error) {
          if (!cancelled) setWinnerSyncError(error instanceof Error ? error.message : 'Không đồng bộ được kết quả quay số.');
        }
      })().finally(() => { inFlight = null; });
      return inFlight;
    };
    syncWinnersRef.current = sync;
    const poll = async () => { await sync(); if (!cancelled) timer = setTimeout(poll, 1500); };
    void poll();
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  // BUG 3 FIX: Ref for currentPrizeIndex to avoid stale closure
  const currentPrizeIndexRef = useRef(0);
  useEffect(() => { currentPrizeIndexRef.current = currentPrizeIndex; }, [currentPrizeIndex]);

  // JS-based slot animation refs (for smooth deceleration)
  const animFrameRef = useRef<number>(0);
  const spinSpeedRef = useRef(0);
  const spinPosRef = useRef(0);
  const isDecelRef = useRef(false);
  const pendingWinnerRef = useRef<Winner | null>(null);
  const onStoppedRef = useRef<(() => void) | null>(null);
  // Synchronous phase guard prevents duplicate START/STOP commands from remote
  // polling or rapid taps before React state has finished re-rendering.
  const spinPhaseRef = useRef<'idle' | 'spinning' | 'stopping'>('idle');

  // Tick sound effect refs (spin "tạch tạch" click)
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastTickPosRef = useRef(0);
  const lastTickTimeRef = useRef(0);
  const getAudioCtx = useCallback(() => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      audioCtxRef.current = new Ctx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);
  // A short filtered-noise burst reads much closer to a real wheel's peg/ratchet
  // clicker than a pure tone — this is a tiny "click" (noise through a bandpass
  // filter with a very fast decay), plus a soft low thump for body.
  const playTick = useCallback(() => {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Noise burst = the mechanical "click" of a peg flicking past a stopper.
    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      // Decaying white noise gives a sharp, dry click rather than a musical tone.
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(2800, now);
    bandpass.Q.value = 1.2;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.15, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);

    noise.connect(bandpass);
    bandpass.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.03);

    // Soft low-end thump for a bit of body under the click.
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(180, now);
    thump.frequency.exponentialRampToValueAtTime(90, now + 0.03);
    thumpGain.gain.setValueAtTime(0.105, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.035);
  }, [getAudioCtx]);

  // Winner celebration sound — a grand, layered fanfare played the moment
  // the congratulations popup appears: a deep impact "boom", a doubled
  // ascending brass-like arpeggio, a held triumphant landing chord, and a
  // shimmering cymbal-style riser underneath it all for extra epic weight.
  const playWinnerSound = useCallback(() => {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep impact "boom" right as the popup appears — gives the sting weight.
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(150, now);
    boom.frequency.exponentialRampToValueAtTime(45, now + 0.4);
    boomGain.gain.setValueAtTime(0.0001, now);
    boomGain.gain.exponentialRampToValueAtTime(0.75, now + 0.03);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    boom.connect(boomGain);
    boomGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.55);

    // Bright ascending fanfare arpeggio, each note doubled with a slightly
    // detuned, delayed "brass" voice underneath for extra body/grandeur.
    const notes: Array<{ freq: number; start: number; dur: number; gain: number; type: OscillatorType }> = [
      { freq: 392.0, start: 0, dur: 0.18, gain: 0.16, type: 'triangle' }, // G4
      { freq: 523.25, start: 0.08, dur: 0.2, gain: 0.18, type: 'triangle' }, // C5
      { freq: 659.25, start: 0.16, dur: 0.22, gain: 0.2, type: 'triangle' }, // E5
      { freq: 783.99, start: 0.24, dur: 0.26, gain: 0.22, type: 'triangle' }, // G5
      { freq: 1046.5, start: 0.34, dur: 0.55, gain: 0.26, type: 'sine' }, // C6 sparkle
      { freq: 1318.51, start: 0.4, dur: 0.6, gain: 0.18, type: 'sine' }, // E6 shimmer
    ];
    notes.forEach(({ freq, start, dur, gain, type }) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      gainNode.gain.setValueAtTime(0.0001, now + start);
      gainNode.gain.exponentialRampToValueAtTime(gain * 1.5, now + start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq * 1.003, now + start + 0.015);
      gain2.gain.setValueAtTime(0.0001, now + start + 0.015);
      gain2.gain.exponentialRampToValueAtTime(gain * 0.525, now + start + 0.04);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + start + dur * 0.8);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + start + 0.015);
      osc2.stop(now + start + dur + 0.1);
    });

    // Held triumphant landing chord — gives the sting an epic finish.
    const chordFreqs = [523.25, 659.25, 783.99, 1046.5];
    chordFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.5);
      gainNode.gain.setValueAtTime(0.0001, now + 0.5);
      gainNode.gain.exponentialRampToValueAtTime((0.14 - i * 0.015) * 1.5, now + 0.53);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + 0.5);
      osc.stop(now + 1.65);
    });

    // Sparkling noise riser — a shimmer swept through a rising bandpass
    // filter, like cymbal shimmer under a big celebratory sting.
    const shimmerBufferSize = Math.floor(ctx.sampleRate * 1.2);
    const shimmerBuffer = ctx.createBuffer(1, shimmerBufferSize, ctx.sampleRate);
    const shimmerData = shimmerBuffer.getChannelData(0);
    for (let i = 0; i < shimmerBufferSize; i++) {
      shimmerData[i] = (Math.random() * 2 - 1) * (1 - i / shimmerBufferSize) * 0.6;
    }
    const shimmerNoise = ctx.createBufferSource();
    shimmerNoise.buffer = shimmerBuffer;
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = 'bandpass';
    shimmerFilter.Q.value = 0.8;
    shimmerFilter.frequency.setValueAtTime(2000, now + 0.3);
    shimmerFilter.frequency.exponentialRampToValueAtTime(9000, now + 1.3);
    const shimmerGain = ctx.createGain();
    shimmerGain.gain.setValueAtTime(0.0001, now + 0.3);
    shimmerGain.gain.exponentialRampToValueAtTime(0.18, now + 0.4);
    shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    shimmerNoise.connect(shimmerFilter);
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(ctx.destination);
    shimmerNoise.start(now + 0.3);
    shimmerNoise.stop(now + 1.5);
  }, [getAudioCtx]);

  // Lucky draw event info (separate from registration page)
  const [luckyDrawEventForm, setLuckyDrawEventForm] = useState({
    name: '',
    date: '',
    location: '',
  });

  // Derive prizes from store drawPrizes
  const prizes: Prize[] = useMemo(
    () => localPrizeOverrides ?? (Array.isArray(store.drawPrizes) ? store.drawPrizes.map((dp) => ({
      id: dp.id,
      name: dp.name,
      quantity: dp.quantity,
      remaining: dp.quantity,
      gift: dp.gift || '',
    })) : []),
    [localPrizeOverrides, store.drawPrizes],
  );

  // If the draw page reloads mid-event, winner history is restored from local/DB.
  // Rebuild prize remaining counts from that history so a refresh cannot silently
  // make already-awarded prize slots available again.
  useEffect(() => {
    if (localPrizeOverrides !== null || winners.length === 0 || !Array.isArray(store.drawPrizes) || store.drawPrizes.length === 0) return;

    const normalizePrize = (value: string) => value.trim().toLocaleLowerCase('vi').replace(/\s+/g, ' ');
    const uses = new Map<string, number>();
    winners.forEach((winner) => {
      if (isExcelParticipant(winner.id) !== (customerSource === 'excel')) return;
      const key = normalizePrize(winner.prizeName);
      uses.set(key, (uses.get(key) || 0) + 1);
    });

    const restored = store.drawPrizes.map((dp) => {
      const key = normalizePrize(dp.name);
      const usedForName = uses.get(key) || 0;
      const usedHere = Math.min(Math.max(dp.quantity, 0), usedForName);
      if (usedHere > 0) uses.set(key, usedForName - usedHere);
      return {
        id: dp.id,
        name: dp.name,
        quantity: dp.quantity,
        remaining: Math.max(0, dp.quantity - usedHere),
        gift: dp.gift || '',
      };
    });
    setLocalPrizeOverrides(restored);
  }, [localPrizeOverrides, winners, store.drawPrizes]);

  // AppShell already preloads the data. Keep a silent fallback refresh without
  // remounting or flashing the lucky-draw interface.
  useEffect(() => {
    const interval = setInterval(() => {
      void useInvestmentStore.getState().loadAll({ silent: true });
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  // Remote command polling — uses refs to avoid circular dependency
  const startSpinRef = useRef<() => void>(() => {});
  const stopSpinRef = useRef<() => void>(() => {});
  const resetWinnersRef = useRef<() => void>(() => {});

  // Broadcast commands (e.g. REFRESH_DATA) are never deleted from the shared
  // queue, since the main display page also needs to see them, so they stay
  // visible for up to BROADCAST_TTL_MS and would otherwise be re-processed
  // on every 700ms poll tick until they expire (~20x), retriggering
  // store.loadAll() repeatedly. Track already-handled broadcast IDs so each
  // one only triggers a reload once on this page.
  const processedBroadcastIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch('/api/commands');
        const data = await res.json<any>();
        if (data.success && data.commands && data.commands.length > 0) {
          // Only delete commands this page actually recognizes/handles — the
          // main display page polls the same queue and needs its own
          // commands (SET_SEARCH, MARK_ALL_*, etc.) to still be there.
          const handledCommands = new Set(['START_SPIN', 'STOP_SPIN', 'RESET_WINNERS', 'REFRESH_DATA', 'REFRESH_WINNERS']);
          // REFRESH_DATA is a broadcast meant for both this page and the
          // main display page — never delete it here, it self-expires
          // (see BROADCAST_TTL_MS in the commands API) so the other page
          // still gets to see and process it.
          const broadcastCommands = new Set(['REFRESH_DATA', 'REFRESH_WINNERS']);
          const ids: string[] = [];
          for (const cmd of data.commands) {
            if (!handledCommands.has(cmd.command)) continue;
            if (broadcastCommands.has(cmd.command)) {
              // Already handled this exact broadcast command locally — skip
              // re-processing it on subsequent polls while it's still alive.
              if (processedBroadcastIds.current.has(cmd.id)) continue;
              processedBroadcastIds.current.add(cmd.id);
              if (processedBroadcastIds.current.size > 200) {
                const oldestId = processedBroadcastIds.current.values().next().value;
                if (oldestId) processedBroadcastIds.current.delete(oldestId);
              }
            } else {
              ids.push(cmd.id);
            }
            let payload: Record<string, unknown> = {};
            try { payload = JSON.parse(cmd.payload); } catch {}
            switch (cmd.command) {
              case 'START_SPIN':
                startSpinRef.current();
                break;
              case 'STOP_SPIN':
                stopSpinRef.current();
                break;
              case 'RESET_WINNERS':
                resetWinnersRef.current();
                break;
              case 'REFRESH_WINNERS':
                await syncWinnersRef.current();
                break;
              case 'REFRESH_DATA':
                if (payload.scope === 'customers') {
                  void useInvestmentStore.getState().refreshCustomers();
                } else {
                  void useInvestmentStore.getState().loadAll({ silent: true });
                }
                break;
            }
          }
          if (ids.length > 0) {
            await fetch(`/api/commands?ids=${ids.join(',')}`, { method: 'DELETE' });
          }
        }
      } catch {}
    };
    poll();
    const interval = setInterval(poll, 700);
    return () => clearInterval(interval);
  }, []);

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      spinPhaseRef.current = 'idle';
    };
  }, []);

  // Auto-advance to next available prize when current prize is exhausted
  useEffect(() => {
    if (isSpinning) return; // Don't change prize while spinning
    const currentPrize = prizes[currentPrizeIndex];
    if (currentPrize && currentPrize.remaining <= 0) {
      // Find next prize with remaining > 0
      const nextIdx = prizes.findIndex(p => p.remaining > 0);
      if (nextIdx !== -1 && nextIdx !== currentPrizeIndex) {
        setCurrentPrizeIndex(nextIdx);
      }
    }
  }, [prizes, currentPrizeIndex, isSpinning]);

  // Confetti canvas setup
  useEffect(() => {
    if (confettiCanvasRef.current) {
      confettiRef.current = new ConfettiSystem(confettiCanvasRef.current);
    }
    return () => {
      confettiRef.current?.stop();
    };
  }, []);

  // Own celebration timers by the displayed winner. Starting another round or
  // unmounting cancels the previous timeout instead of hiding a later winner.
  useEffect(() => {
    if (!showResult || !currentWinner) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion) confettiRef.current?.start();
    const dismissTimer = setTimeout(() => setShowResult(false), 6000);
    return () => {
      clearTimeout(dismissTimer);
      confettiRef.current?.stop();
    };
  }, [showResult, currentWinner]);

  // Live refreshes must not rebuild an independently uploaded Excel roster.
  const participantSource = customerSource === 'excel' ? excelCustomers : store.customers;
  const allCustomers = useMemo(() => {
    const source: DrawParticipant[] = Array.isArray(participantSource) ? participantSource : [];
    const seen = new Set<string>();
    return source.filter(c => {
      if (seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, [participantSource]);

  // Rebuild the exclusion set from restored winner history. Without this,
  // reloading mid-event keeps the visible winner list but makes past winners
  // eligible to be drawn again.
  useEffect(() => {
    const normalize = (value: string) => value.trim().toLocaleLowerCase('vi').replace(/\s+/g, ' ');
    const restoredIds = new Set<string>();

    winners.forEach((winner) => {
      const winnerName = normalize(winner.customerName);
      const winnerAdvisor = normalize(winner.advisor);
      const winnerId = normalize(winner.id);
      const isAdvisorWinner = winner.drawMode === 'advisor' ||
        (!winner.drawMode && Boolean(winnerAdvisor) && winnerId === winnerAdvisor && winnerName === winnerAdvisor);

      if (isAdvisorWinner) {
        const advisorKey = winnerAdvisor || winnerName;
        allCustomers.forEach((customer) => {
          if (normalize(customer.advisor) === advisorKey) restoredIds.add(customer.id);
        });
        return;
      }

      const exact = allCustomers.find((customer) => customer.id === winner.id);
      if (exact) {
        restoredIds.add(exact.id);
        return;
      }

      if (customerSource === 'excel') return;
      // Legacy local records did not always persist the customer id.
      const legacy = allCustomers.find((customer) =>
        normalize(customer.name) === winnerName &&
        (!winnerAdvisor || normalize(customer.advisor) === winnerAdvisor)
      );
      if (legacy) restoredIds.add(legacy.id);
    });

    setWonCustomerIds(restoredIds);
  }, [winners, allCustomers, customerSource]);

  // Available customers (not won yet)
  const availableCustomers = allCustomers.filter(c => !wonCustomerIds.has(c.id));
  const availableAdvisors = [...new Set(availableCustomers.map(c => c.advisor).filter(Boolean))];
  const drawItems = drawMode === 'customer'
    ? availableCustomers.map(c => ({ id: c.id, name: c.name, advisor: c.advisor }))
    : availableAdvisors.map(a => ({ id: a, name: a, advisor: a }));
  const currentPrize = prizes[currentPrizeIndex] || null;
  const canSpin = sourceReady && !isImporting && !isSpinning && drawItems.length > 0 && currentPrize && currentPrize.remaining > 0;
  const canStart = sourceReady && !isImporting && !isSpinning && currentPrizeIndex >= 0 && drawItems.length > 0 && currentPrize && currentPrize.remaining > 0;

  // Helper: get the correct track ref based on viewport
  const getTrackRef = useCallback(() => {
    if (typeof window === 'undefined') return null;
    return window.innerWidth >= 768 ? desktopTrackRef.current : mobileTrackRef.current;
  }, []);

  // Measure whether each participant list needs a duplicated copy for a seamless loop.
  // ResizeObserver also reacts to browser zoom and live rows arriving from the remote.
  useEffect(() => {
    const cleanups: Array<() => void> = [];

    const watchList = (
      container: HTMLDivElement | null,
      list: HTMLDivElement | null,
      setNeedsLoop: React.Dispatch<React.SetStateAction<boolean>>,
    ) => {
      if (!container || !list) return;

      const measure = () => {
        const viewportHeight = container.getBoundingClientRect().height;
        const next = viewportHeight > 0 && list.scrollHeight > viewportHeight + 4;
        setNeedsLoop(previous => previous === next ? previous : next);
      };

      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(container);
      observer.observe(list);
      cleanups.push(() => observer.disconnect());
    };

    watchList(customerTableRef.current, customerListMobileRef.current, setMobileListNeedsLoop);
    watchList(customerTableDesktopRef.current, customerListDesktopRef.current, setDesktopListNeedsLoop);

    return () => cleanups.forEach(cleanup => cleanup());
  }, [allCustomers.length]);

  // One continuous, time-based animation per visible list. The current offset lives
  // in a ref, so adding customers or changing their status never jumps back to row 1.
  useEffect(() => {
    if (!autoScroll || showResult) return;

    const cleanups: Array<() => void> = [];
    const startAutoScroll = (
      key: 'mobile' | 'desktop',
      container: HTMLDivElement | null,
      needsLoop: boolean,
    ) => {
      if (!container) return;
      const inner = container.querySelector('.scroll-inner') as HTMLDivElement | null;
      if (!inner) return;

      let frameId = 0;
      let lastFrameTime = performance.now();
      let singleListHeight = 0;
      let viewportHeight = 0;

      const measure = () => {
        viewportHeight = container.getBoundingClientRect().height;
        singleListHeight = needsLoop ? inner.scrollHeight / 2 : inner.scrollHeight;
        if (singleListHeight > 0) {
          customerScrollPositionRef.current[key] %= singleListHeight;
        }
      };

      const animate = (now: number) => {
        const deltaSeconds = Math.min(Math.max(now - lastFrameTime, 0), 50) / 1000;
        lastFrameTime = now;

        if (needsLoop && singleListHeight > viewportHeight + 4) {
          customerScrollPositionRef.current[key] += 54 * deltaSeconds;
          if (customerScrollPositionRef.current[key] >= singleListHeight) {
            customerScrollPositionRef.current[key] %= singleListHeight;
          }
        } else {
          customerScrollPositionRef.current[key] = 0;
        }

        inner.style.transform = `translate3d(0, -${customerScrollPositionRef.current[key].toFixed(3)}px, 0)`;
        frameId = requestAnimationFrame(animate);
      };

      inner.style.willChange = 'transform';
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(container);
      observer.observe(inner);
      frameId = requestAnimationFrame(animate);

      cleanups.push(() => {
        cancelAnimationFrame(frameId);
        observer.disconnect();
        inner.style.willChange = '';
      });
    };

    startAutoScroll('mobile', customerTableRef.current, mobileListNeedsLoop);
    startAutoScroll('desktop', customerTableDesktopRef.current, desktopListNeedsLoop);

    return () => cleanups.forEach(cleanup => cleanup());
  }, [autoScroll, showResult, mobileListNeedsLoop, desktopListNeedsLoop]);

  // Winner table: manual scroll only (no auto-scroll)

  // Build track for slot machine
  const buildTrack = useCallback(() => {
    const items = drawItems.map(item => titleCase(item.name));
    if (items.length === 0) return [];
    // Repeat one bounded cycle so crossing the wrap never changes the visible names.
    // The actual winner is still chosen independently with crypto at STOP time.
    const shuffled = [...items];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = secureRandomIndex(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const cycle = Array.from({ length: 210 }, (_, index) => shuffled[index % shuffled.length]);
    const track = [...cycle, ...cycle];
    return track;
  }, [drawItems]);

  // Start spin with JS animation for smooth speed control
  const startSpin = useCallback(() => {
    if (!drawGenerationRef.current) return;
    const prizeIdx = currentPrizeIndexRef.current;
    const prize = prizes[prizeIdx];
    if (!sourceReady || isImporting || spinPhaseRef.current !== 'idle' || isSpinning || drawItems.length === 0 || !prize || prize.remaining <= 0) return;

    const trackEl = getTrackRef();
    if (!trackEl) return;

    const track = buildTrack();
    if (track.length === 0) return;

    isDecelRef.current = false;
    pendingWinnerRef.current = null;
    onStoppedRef.current = null;
    spinPhaseRef.current = 'spinning';
    setIsSpinning(true);
    setIsStopping(false);
    setShowResult(false);
    setCurrentWinner(null);

    const isDesktop = window.innerWidth >= 768;
    const presetItemH = isDesktop ? SLOT_ITEM_HEIGHT_DESKTOP : SLOT_ITEM_HEIGHT_MOBILE;
    const fallbackViewportH = presetItemH * 5;

    // Populate DOM
    requestAnimationFrame(() => {
      if (!trackEl || spinPhaseRef.current === 'idle') return;

      // Always derive five equal rows from the viewport's real rendered height.
      // This keeps the selected row exactly on the 50% guide at 90%, 100%, or
      // any display scale instead of mixing a responsive frame with 100px rows.
      const viewportEl = trackEl.parentElement;
      const actualViewportH = viewportEl?.getBoundingClientRect().height || fallbackViewportH;
      let itemH = actualViewportH / 5;

      trackEl.innerHTML = '';
      // Use DocumentFragment for faster DOM insertion
      const fragment = document.createDocumentFragment();
      for (const name of track) {
        const div = document.createElement('div');
        div.className = 'slot-item';
        div.textContent = name;
        div.style.cssText = `
          height: ${itemH}px; display: flex; align-items: center; justify-content: center;
          font-size: ${isDesktop ? `min(48px, ${itemH * 0.48}px)` : `min(24px, ${itemH * 0.43}px)`}; font-weight: 800; color: ${isDesktop ? '#ffe08a' : '#d4a843'}; white-space: nowrap;
          padding: 0 ${isDesktop ? '50px' : '20px'}; text-align: center; letter-spacing: 0.05em;
          text-shadow: 0 0 10px ${isDesktop ? 'rgba(255,224,138,0.3)' : 'rgba(212,168,67,0.3)'};
          transform: scale(0.64); transform-origin: center; opacity: 0.14;
          overflow: hidden;
        `;
        fragment.appendChild(div);
      }
      trackEl.appendChild(fragment);

      // Browsers quantize CSS heights to layout units. Use the measured pitch,
      // otherwise a tiny per-row error grows into a wrong center on long tracks.
      const slotItems = Array.from(trackEl.querySelectorAll('.slot-item')) as HTMLElement[];
      const firstRect = slotItems[0].getBoundingClientRect();
      const secondRect = slotItems[1].getBoundingClientRect();
      itemH = secondRect.top - firstRect.top;
      const firstCenter = itemH / 2;

      // Reset animation state
      // Direction: top to bottom, so start from bottom (negative offset)
      spinPosRef.current = -(track.length * itemH - actualViewportH); // start at bottom
      // px/ms keeps the same perceived speed on 60 Hz and 120 Hz displays.
      const MAX_SPIN_SPEED = itemH * 0.024;
      spinSpeedRef.current = 0;
      const spinStartTime = performance.now();
      const RAMP_UP_MS = 900;
      trackEl.style.transition = 'none';
      trackEl.style.willChange = 'transform';
      trackEl.style.transform = `translateY(${spinPosRef.current}px)`;
      lastTickPosRef.current = spinPosRef.current;
      lastTickTimeRef.current = performance.now();
      getAudioCtx(); // warm up / unlock audio on this user gesture

      const cycleHeight = (track.length / 2) * itemH;
      // Return the exact translateY that centers a row inside the selection band.
      // Keep the fractional item height: rounding even a fraction of a pixel per row
      // accumulates into a visible half-row error after a long spin.
      const targetPositionForIndex = (index: number) =>
        actualViewportH / 2 - firstCenter - index * itemH;
      let previouslyStyled = new Set<number>();

      const applySlotDepth = (position: number) => {
        const centerFloat = (-position + actualViewportH / 2 - itemH / 2) / itemH;
        const nextStyled = new Set<number>();
        const firstVisible = Math.max(0, Math.floor(centerFloat) - 3);
        const lastVisible = Math.min(slotItems.length - 1, Math.ceil(centerFloat) + 3);

        for (let index = firstVisible; index <= lastVisible; index++) {
          const element = slotItems[index];
          const distance = Math.abs(index - centerFloat);
          const scale = distance <= 1
            ? 1.18 - distance * 0.28
            : Math.max(0.64, 0.9 - (distance - 1) * 0.22);
          const opacity = distance <= 1
            ? 1 - distance * 0.28
            : Math.max(0.12, 0.72 - (distance - 1) * 0.42);
          const glow = Math.max(0, 1 - distance);

          element.style.transform = `scale(${scale.toFixed(3)})`;
          element.style.opacity = opacity.toFixed(3);
          element.style.zIndex = String(Math.max(1, 10 - Math.round(distance * 3)));
          element.style.color = glow > 0.45
            ? '#fff4c7'
            : isDesktop ? '#ffe08a' : '#d4a843';
          element.style.textShadow = glow > 0.45
            ? '0 0 14px rgba(255,224,138,0.75), 0 2px 8px rgba(0,0,0,0.65)'
            : '0 0 8px rgba(255,224,138,0.22)';
          element.style.filter = distance > 1.6 ? 'blur(0.35px)' : 'none';
          nextStyled.add(index);
        }

        previouslyStyled.forEach(index => {
          if (nextStyled.has(index)) return;
          const element = slotItems[index];
          if (!element) return;
          element.style.transform = 'scale(0.64)';
          element.style.opacity = '0.12';
          element.style.zIndex = '1';
          element.style.filter = 'none';
        });
        previouslyStyled = nextStyled;
      };
      applySlotDepth(spinPosRef.current);

      // Deceleration uses a fixed-duration time-based tween (ease-out) once a winner
      // target is locked in. This guarantees a smooth, predictable landing time
      // regardless of track distance, instead of the old physics-based approach
      // (constant multiplicative decay) which could take 6-10+ seconds or stall
      // depending on how far the nearest winner occurrence happened to be.
      const DECEL_TWEEN_MS = 5200;
      let landingDuration = DECEL_TWEEN_MS;
      const LANDING_LEAD_ITEMS = 42;
      let tweenActive = false;
      let tweenStartTime = 0;
      let tweenStartPos = 0;
      let tweenTargetPos = 0;
      let tweenStartSlope = 0;
      let landingTargetItem: HTMLElement | null = null;

      // Cubic Hermite progress: preserves the reel's real velocity at lock-in
      // and reaches exactly zero velocity at the winner, with no snap or reversal.
      const landingProgress = (t: number, startSlope: number) => {
        const t2 = t * t;
        const t3 = t2 * t;
        return (-2 * t3 + 3 * t2) + startSlope * (t3 - 2 * t2 + t);
      };

      let previousFrameTime = performance.now();
      const animate = (frameTime: number) => {
        if (spinPhaseRef.current === 'idle' || !trackEl.isConnected) return;
        const deltaMs = Math.min(34, Math.max(0, frameTime - previousFrameTime));
        previousFrameTime = frameTime;
        // Deceleration phase
        if (isDecelRef.current) {
          if (tweenActive) {
            const now = performance.now();
            const elapsed = now - tweenStartTime;
            const t = Math.min(1, elapsed / landingDuration);
            const eased = landingProgress(t, tweenStartSlope);
            spinPosRef.current = tweenStartPos + (tweenTargetPos - tweenStartPos) * eased;
            trackEl!.style.transform = `translate3d(0, ${spinPosRef.current}px, 0)`;
            applySlotDepth(spinPosRef.current);
            if (Math.abs(spinPosRef.current - lastTickPosRef.current) >= itemH) {
              lastTickPosRef.current = spinPosRef.current;
              playTick();
            }

            if (t >= 1) {
              spinPosRef.current = tweenTargetPos;
              trackEl!.style.transform = `translate3d(0, ${spinPosRef.current}px, 0)`;
              applySlotDepth(spinPosRef.current);

              // Final render-space correction: center the actual winner row on the
              // visible selection guide. This uses getBoundingClientRect(), so it is
              // independent of browser zoom, fractional CSS pixels, font metrics, or
              // responsive sizing. The logical winner and the row at the guide are
              // therefore guaranteed to be the same customer at 100% zoom.
              if (viewportEl && landingTargetItem) {
                const viewportRect = viewportEl.getBoundingClientRect();
                const itemRect = landingTargetItem.getBoundingClientRect();
                const viewportCenter = viewportRect.top + viewportRect.height / 2;
                const itemCenter = itemRect.top + itemRect.height / 2;
                const correction = viewportCenter - itemCenter;

                if (Number.isFinite(correction) && Math.abs(correction) > 0.01) {
                  spinPosRef.current += correction;
                  trackEl!.style.transform = `translate3d(0, ${spinPosRef.current}px, 0)`;
                  applySlotDepth(spinPosRef.current);
                }
              }

              // Release the large reel's compositor layer before the popup appears.
              trackEl.style.willChange = 'auto';
              trackEl.style.transform = `translateY(${spinPosRef.current}px)`;
              if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
              if (onStoppedRef.current) onStoppedRef.current();
              return; // Done!
            }

            animFrameRef.current = requestAnimationFrame(animate);
            return;
          }

          // The random winner was chosen only when STOP was requested. Place that
          // winner into a fixed future landing row so every list size gets the same
          // one-direction, five-second deceleration instead of searching/reversing.
          if (pendingWinnerRef.current) {
            const items = trackEl!.querySelectorAll('.slot-item');
            const currentPos = spinPosRef.current;
            const centerFloat = (-currentPos + actualViewportH / 2 - itemH / 2) / itemH;
            const targetIndex = Math.floor(centerFloat) - LANDING_LEAD_ITEMS;

            // If the reel is too close to its seamless wrap point, keep its current
            // speed briefly. The normal wrap below gives us a full runway next frame.
            if (targetIndex >= 0 && targetIndex < items.length) {
              const targetItem = items[targetIndex] as HTMLElement;
              targetItem.textContent = titleCase(pendingWinnerRef.current.customerName);
              landingTargetItem = targetItem;

              const targetY = targetPositionForIndex(targetIndex);
              const distance = targetY - currentPos;
              if (distance > 0) {
                // Match entry velocity without clamping it: v*T/d = 3 gives
                // a monotonic cubic ease-out with continuous speed at STOP.
                landingDuration = spinSpeedRef.current > 0
                  ? Math.min(DECEL_TWEEN_MS, 3 * distance / spinSpeedRef.current)
                  : DECEL_TWEEN_MS;
                tweenStartSlope = spinSpeedRef.current * landingDuration / distance;
                tweenActive = true;
                tweenStartTime = performance.now();
                tweenStartPos = currentPos;
                tweenTargetPos = targetY;
                animFrameRef.current = requestAnimationFrame(animate);
                return;
              }
            }
          }

        }

        // Smoothly ramp speed up from 0 to MAX_SPIN_SPEED over RAMP_UP_MS instead of
        // snapping straight to top speed — the instant jump was the main source of the
        // "giật đột ngột" (sudden jerk) feeling right when a round starts.
        if (!isDecelRef.current) {
          const rampT = Math.min(1, (frameTime - spinStartTime) / RAMP_UP_MS);
          const smoothRamp = rampT * rampT * (3 - 2 * rampT);
          spinSpeedRef.current = MAX_SPIN_SPEED * smoothRamp;
        }

        // Direction: top to bottom - increase position (less negative = upward in DOM = names scroll down visually)
        spinPosRef.current += spinSpeedRef.current * deltaMs;

        // Wrap seamlessly whenever we reach the end of the track - this must apply
        // during the decel "still searching for a lock" phase too (not just normal
        // spin), otherwise the position can drift permanently positive/out-of-range
        // while hunting for a winner occurrence, which made the search go stale and
        // could leave isSpinning stuck true forever (blocking any further rounds).
        if (spinPosRef.current > -5 * itemH) {
          spinPosRef.current -= cycleHeight;
        }

        trackEl!.style.transform = `translate3d(0, ${spinPosRef.current}px, 0)`;
        applySlotDepth(spinPosRef.current);

        // During fast free-spin (before "DỪNG!" locks in a target), ticks are decoupled
        // from actual item speed and play on a slow, even fixed interval - real item
        // speed here is too fast for a 1:1 tick to sound anything but a blur/jitter.
        // Once decelerating toward the winner, ticks track real distance moved so the
        // sound naturally slows down and lands in sync with the visual stop.
        const NORMAL_TICK_INTERVAL_MS = 130;
        const nowTs = performance.now();
        if (nowTs - lastTickTimeRef.current >= NORMAL_TICK_INTERVAL_MS) {
          lastTickTimeRef.current = nowTs;
          lastTickPosRef.current = spinPosRef.current;
          playTick();
        }
        animFrameRef.current = requestAnimationFrame(animate);
      };

      animFrameRef.current = requestAnimationFrame(animate);
    });
  }, [isSpinning, drawItems, prizes, buildTrack, getTrackRef, getAudioCtx, playTick, sourceReady, isImporting]);

  // Stop spin - gradual deceleration, then land on winner
  const stopSpin = useCallback(() => {
    if (spinPhaseRef.current !== 'spinning') return;
    // Guard: if participants changed to empty mid-spin (e.g. a remote refresh
    // right before stopping), there's nothing to pick a winner from — bail out
    // cleanly instead of throwing and leaving isSpinning/isStopping stuck.
    if (drawItems.length === 0) {
      // Full teardown, not just state flags: the animation loop (animate())
      // self-schedules its own requestAnimationFrame calls and does not check
      // isSpinning before doing so, so leaving it running here would let it
      // keep spinning in the background and collide with the next round's
      // fresh loop, producing stuck/inconsistent behavior.
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      isDecelRef.current = false;
      pendingWinnerRef.current = null;
      onStoppedRef.current = null;
      spinPhaseRef.current = 'idle';
      setIsSpinning(false);
      setIsStopping(false);
      return;
    }
    spinPhaseRef.current = 'stopping';
    setIsStopping(true);

    const prizeIdx = currentPrizeIndexRef.current;
    const prize = prizes[prizeIdx];

    // Pick the winner now, at STOP time, using an unbiased cryptographic random index.
    const winnerItem = drawItems[secureRandomIndex(drawItems.length)];
    const customer = allCustomers.find(c =>
      drawMode === 'customer' ? c.id === winnerItem.id : c.advisor === winnerItem.id
    );

    const winner: Winner = {
      id: winnerItem.id,
      customerName: drawMode === 'customer' ? winnerItem.name : winnerItem.name,
      advisor: customer?.advisor ?? '',
      prizeName: prize?.name || 'Giải thưởng',
      gift: prize?.gift || '',
      drawMode,
    };

    const generation = drawGenerationRef.current;
    const savedWinner = fetch('/api/lucky-draw-winners', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...winner, generation }),
    }).then(async response => {
      const data = await response.json<any>();
      if (!response.ok || !data.success) throw new Error(data.error || 'Không lưu được kết quả quay số. Kiểm tra kết nối rồi thử lại.');
      return data.winner as Winner;
    });
    // Attach rejection handling immediately while the slot decelerates.
    const outcome = savedWinner.then(value => ({ value, error: '' }), error => ({ value: null, error: String(error.message || error) }));

    // Set up deceleration - the animation loop will handle the gradual slowdown
    pendingWinnerRef.current = winner;
    isDecelRef.current = true;

    // Set up callback for when animation fully stops
    onStoppedRef.current = async () => {
      const saved = await outcome;
      if (generation !== drawGenerationRef.current) return;
      // These two MUST always run, even if something below throws (e.g. audio
      // playback failing on a particular browser/device) — otherwise the slot
      // machine can get stuck thinking it's still spinning/stopping and the
      // "continue spinning" tap silently does nothing afterwards.
      spinPhaseRef.current = 'idle';
      setIsSpinning(false);
      setIsStopping(false);

      if (!saved.value) { setWinnerSyncError(saved.error); return; }
      setWinnerSyncError('');
      try {
        setCurrentWinner(winner);
        setShowResult(true);
        setWinners(prev => prev.some(item => item.id === winner.id) ? prev : [...prev, saved.value!]);

        // Play the winner celebration sound right as the popup appears.
        playWinnerSound();

        if (drawMode === 'customer') {
          setWonCustomerIds(prev => new Set([...prev, winner.id]));
        } else {
          const advisorCustomerIds = allCustomers
            .filter(c => c.advisor === winner.id)
            .map(c => c.id);
          setWonCustomerIds(prev => new Set([...prev, ...advisorCustomerIds]));
        }

        setLocalPrizeOverrides(prev => {
          const base = prev ?? (Array.isArray(store.drawPrizes) ? store.drawPrizes.map((dp) => ({
            id: dp.id,
            name: dp.name,
            quantity: dp.quantity,
            remaining: dp.quantity,
            gift: dp.gift || '',
          })) : []);
          const updated = base.map((p, i) =>
            i === prizeIdx ? { ...p, remaining: p.remaining - 1 } : p
          );

          // Advance to the next available prize RIGHT HERE, synchronously with
          // the remaining-count update, instead of waiting for a separate
          // effect to notice on the next render. The old deferred-effect
          // approach left a window where `canStart`/`startSpin` still pointed
          // at the just-exhausted prize, making "spin again" silently do
          // nothing until the effect caught up (or never, if it raced with a
          // remote REFRESH_DATA re-render).
          const stillCurrentValid = updated[prizeIdx] && updated[prizeIdx].remaining > 0;
          if (!stillCurrentValid) {
            const nextIdx = updated.findIndex(p => p.remaining > 0);
            if (nextIdx !== -1) {
              setCurrentPrizeIndex(nextIdx);
              currentPrizeIndexRef.current = nextIdx;
            }
          }

          return updated;
        });

      } catch (err) {
        console.error('Error finishing spin round:', err);
      }
    };
  }, [isSpinning, isStopping, drawItems, allCustomers, drawMode, prizes, store.drawPrizes, playWinnerSound]);

  // Handle stop button click
  const handleStopClick = useCallback(() => {
    try {
      if (isSpinning && !isStopping) {
        stopSpin();
      }
    } catch (err) {
      console.error('Stop error:', err);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      spinPhaseRef.current = 'idle';
      setIsSpinning(false);
      setIsStopping(false);
    }
  }, [isSpinning, isStopping, stopSpin]);

  // Spacebar key to start/stop spinning
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (isSpinning && !isStopping) {
          stopSpin();
        } else if (canStart && !isSpinning) {
          startSpin();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSpinning, isStopping, canStart, startSpin, stopSpin]);

  // BUG 1 FIX: handleSelectPrize - only selects, does NOT start spin
  const handleSelectPrize = useCallback((prizeIndex: number) => {
    if (isSpinning) return;
    const prize = prizes[prizeIndex];
    if (!prize || prize.remaining <= 0) return;
    setCurrentPrizeIndex(prizeIndex);
  }, [isSpinning, prizes]);

  // Settings handlers
  const handleAddPrize = () => {
    if (!newPrizeName.trim()) return;
    const newPrize: Prize = {
      id: `prize-${Date.now()}`,
      name: newPrizeName.trim(),
      quantity: parseInt(newPrizeQty) || 1,
      remaining: parseInt(newPrizeQty) || 1,
      gift: newPrizeGift.trim(),
    };
    setEditPrizes(prev => [...prev, newPrize]);
    setNewPrizeName('');
    setNewPrizeQty('1');
    setNewPrizeGift('');
  };

  const handleRemovePrize = (id: string) => {
    setEditPrizes(prev => prev.filter(p => p.id !== id));
  };

  const handleSaveSettings = () => {
    store.saveDrawPrizes(editPrizes.map(p => ({ name: p.name, quantity: p.quantity, gift: p.gift })));
    setLocalPrizeOverrides(editPrizes.map(p => ({ ...p })));
    // Save lucky draw event info
    store.saveLuckyDrawEvent(luckyDrawEventForm);
    setSettingsOpen(false);
    setEditPrizes([...prizes]);
    
  };

  const handleUpdatePrizeQty = (id: string, qty: number) => {
    setEditPrizes(prev => prev.map(p =>
      p.id === id ? { ...p, quantity: qty, remaining: qty } : p
    ));
  };

  const clearDraw = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    onStoppedRef.current = null;
    pendingWinnerRef.current = null;
    spinPhaseRef.current = 'idle';
    isDecelRef.current = false;
    setIsSpinning(false); setIsStopping(false);
    setCurrentWinner(null); setShowResult(false);
    setCurrentPrizeIndex(0); currentPrizeIndexRef.current = 0;
    setWonCustomerIds(new Set());
    setWinners([]);
    try {
      window.localStorage.removeItem(LUCKY_DRAW_WINNERS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setLocalPrizeOverrides(null);
  };

  clearDrawRef.current = clearDraw;
  const handleResetWinners = async () => {
    try {
      const response = await fetch('/api/lucky-draw-winners', { method: 'DELETE' });
      const data = await response.json<any>();
      if (!response.ok || !data.success) throw new Error(data.error || 'Không đặt lại được kết quả quay số.');
      await syncWinnersRef.current();
    } catch (error) { setWinnerSyncError(error instanceof Error ? error.message : 'Không đặt lại được kết quả quay số.'); }
  };

  // Assign refs for remote command polling
  startSpinRef.current = startSpin;
  stopSpinRef.current = stopSpin;
  resetWinnersRef.current = handleResetWinners;

  return (
    <div data-winner-visible={showResult ? "true" : undefined} className="ld-calm-display h-screen flex flex-col overflow-hidden" style={{ background: 'radial-gradient(ellipse at 50% -10%, #244b82 0%, #10294d 34%, #071426 74%, #040b16 100%)' }}>
      {winnerSyncError && <div role="alert" className="fixed top-2 left-1/2 -translate-x-1/2 z-[120] max-w-[90vw] rounded-lg bg-red-950 px-4 py-2 text-sm text-white">{winnerSyncError}</div>}
      <WinnerCelebration winner={currentWinner} drawMode={drawMode} visible={showResult} />
      {/* Ambient keyframe animations */}
      <style>{`
        /* Keep stage lighting steady: no alternating bulbs, pulsing opacity or
           bright shimmer sweeping across the selected name. */
        .ld-calm-display .led-bulb-a,
        .ld-calm-display .led-bulb-b {
          animation: none !important;
          background: #d4a843;
          box-shadow: 0 0 4px rgba(212,168,67,.35);
        }
        .ld-calm-display .animate-pulse,
        .ld-calm-display .animate-pulse-shadow { animation: none !important; }
        .ld-calm-display .ld-slot-frame::after { display: none; }
        .ld-calm-display .blur-3xl,
        .ld-calm-display .ld-ambient * { filter: none !important; }
        .ld-calm-display[data-winner-visible="true"] .ld-ambient { visibility: hidden; }
        .ld-calm-display[data-winner-visible="true"] *,
        .ld-calm-display[data-winner-visible="true"] *::before,
        .ld-calm-display[data-winner-visible="true"] *::after {
          animation-play-state: paused !important;
        }

        @keyframes ld-orb1 { 0%,100%{transform:translate(0,0) scale(1);opacity:.18} 50%{transform:translate(40px,-50px) scale(1.12);opacity:.28} }
        @keyframes ld-orb2 { 0%,100%{transform:translate(0,0) scale(1);opacity:.12} 50%{transform:translate(-30px,40px) scale(.9);opacity:.22} }
        @keyframes ld-orb3 { 0%,100%{transform:translate(0,0) scale(1);opacity:.1}  50%{transform:translate(20px,30px) scale(1.15);opacity:.2} }
        @keyframes ld-orb4 { 0%,100%{transform:translate(0,0) scale(1);opacity:.08} 50%{transform:translate(-25px,-35px) scale(.95);opacity:.16} }
        @keyframes ld-aurora { 0%,100%{transform:translate3d(-4%,-2%,0) rotate(-7deg) scale(1.04);opacity:.32} 50%{transform:translate3d(5%,3%,0) rotate(5deg) scale(1.12);opacity:.5} }
        @keyframes ld-grid-drift { from{background-position:0 0,0 0} to{background-position:0 48px,48px 0} }
        @keyframes ld-stars-drift { from{transform:translate3d(0,0,0)} to{transform:translate3d(-80px,44px,0)} }
        @keyframes ld-stage-shimmer { 0%,100%{transform:translateX(-45%) rotate(18deg);opacity:0} 45%{opacity:.12} 60%{transform:translateX(145%) rotate(18deg);opacity:0} }
        .ld-stage-grid {
          background-image:
            linear-gradient(rgba(255,224,138,.045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(96,165,250,.04) 1px, transparent 1px);
          background-size:48px 48px;
          mask-image:linear-gradient(to bottom, transparent 0%, black 24%, black 82%, transparent 100%);
          animation:ld-grid-drift 18s linear infinite;
          transform:perspective(700px) rotateX(62deg) scale(1.45);
          transform-origin:center bottom;
        }
        .ld-stage-stars {
          width:calc(100% + 100px); height:calc(100% + 60px);
          background-image:
            radial-gradient(circle, rgba(255,244,199,.6) 0 1px, transparent 1.6px),
            radial-gradient(circle, rgba(96,165,250,.35) 0 1px, transparent 1.5px);
          background-position:0 0, 37px 29px;
          background-size:83px 83px, 121px 121px;
          opacity:.3;
          animation:ld-stars-drift 30s linear infinite;
        }
        .ld-slot-frame::after {
          content:'';
          position:absolute; inset:-35% auto -35% -20%; width:22%;
          background:linear-gradient(90deg, transparent, rgba(255,244,199,.7), transparent);
          transform:translateX(-45%) rotate(18deg);
          filter:blur(5px);
          pointer-events:none; z-index:18;
          animation:ld-stage-shimmer 6.5s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .ld-stage-grid,.ld-stage-stars,.ld-slot-frame::after { animation:none !important; }
        }
      `}</style>
      <div className="ld-ambient fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
        <div className="ld-stage-stars absolute -inset-8" />
        <div className="absolute inset-[-15%] blur-3xl" style={{ background: 'conic-gradient(from 210deg at 50% 45%, transparent 0deg, rgba(35,105,190,.16) 55deg, transparent 115deg, rgba(212,168,67,.13) 210deg, transparent 285deg)', animation: 'ld-aurora 14s ease-in-out infinite' }} />
        <div className="ld-stage-grid absolute left-[-18%] right-[-18%] bottom-[-34%] h-[80%]" />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, transparent 35%, rgba(2,8,18,.72) 100%)' }} />
      </div>
      {/* Ambient background orbs */}
      <div className="ld-ambient fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 0 }}>
        <div style={{ position:'absolute', top:'12%', left:'8%', width:380, height:380, borderRadius:'50%', background:'radial-gradient(circle, rgba(212,168,67,0.22) 0%, transparent 70%)', filter:'blur(90px)', animation:'ld-orb1 10s ease-in-out infinite' }} />
        <div style={{ position:'absolute', top:'50%', right:'4%', width:300, height:300, borderRadius:'50%', background:'radial-gradient(circle, rgba(52,211,153,0.18) 0%, transparent 70%)', filter:'blur(80px)', animation:'ld-orb2 13s ease-in-out infinite' }} />
        <div style={{ position:'absolute', bottom:'18%', left:'22%', width:240, height:240, borderRadius:'50%', background:'radial-gradient(circle, rgba(96,165,250,0.14) 0%, transparent 70%)', filter:'blur(70px)', animation:'ld-orb3 11s ease-in-out infinite' }} />
        <div style={{ position:'absolute', top:'30%', right:'30%', width:200, height:200, borderRadius:'50%', background:'radial-gradient(circle, rgba(200,100,255,0.1) 0%, transparent 70%)', filter:'blur(60px)', animation:'ld-orb4 9s ease-in-out infinite' }} />
      </div>
      {/* Confetti stays above the winner overlay (z-110), clear of its backdrop blur. */}
      <canvas
        ref={confettiCanvasRef}
        className="fixed inset-0 pointer-events-none z-[120]"
        style={{ width: '100vw', height: '100vh' }}
      />

      {/* === MOBILE LAYOUT - Compact controller view === */}
      <div className="flex-1 min-h-0 flex flex-col md:hidden">
        {/* Header for mobile */}
        <div className="flex-shrink-0 relative" style={{ background: 'linear-gradient(135deg, #0f2042, #162d50, #0f2042)', borderBottom: '2px solid rgba(212,168,67,0.4)' }}>
          <div className="relative px-3 py-2 flex items-center">
            <a href="/" title="Quay lại">
              <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                className="p-1.5 hover:bg-white/5 rounded-lg transition-all z-10">
                <ArrowLeft className="w-4 h-4" style={{ color: '#d4a843' }} />
              </motion.button>
            </a>
            {/* Title absolutely centered */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="flex max-w-[72vw] flex-col items-center gap-0.5">
                <div className="flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-[0.24em]" style={{ color: 'rgba(245,216,112,0.68)' }}>
                  <Star className="h-2.5 w-2.5" fill="currentColor" />
                  <span className="max-w-[52vw] truncate">{store.eventInfo.name || 'SỰ KIỆN ĐẦU TƯ'}</span>
                  <Star className="h-2.5 w-2.5" fill="currentColor" />
                </div>
                <div className="flex items-center gap-2">
                  <motion.div animate={{ rotate: [0, 12, -8, 0], scale: [1, 1.12, 1] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
                    <Diamond className="h-4 w-4" style={{ color: '#f5d870', filter: 'drop-shadow(0 0 6px rgba(245,216,112,0.55))' }} />
                  </motion.div>
                  <h1
                    className="max-w-[56vw] text-center font-black uppercase leading-tight"
                    style={{ color: '#fff1ad', fontSize: 'clamp(0.72rem, 3.2vw, 0.92rem)', letterSpacing: '0.09em', textShadow: '0 0 16px rgba(245,216,112,0.42)' }}
                  >
                    {store.luckyDrawEvent?.name || 'QUAY SỐ MAY MẮN'}
                  </h1>
                  <motion.div animate={{ rotate: [0, -12, 8, 0], scale: [1, 1.12, 1] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}>
                    <Diamond className="h-4 w-4" style={{ color: '#f5d870', filter: 'drop-shadow(0 0 6px rgba(245,216,112,0.55))' }} />
                  </motion.div>
                </div>
                <div className="relative mt-0.5 h-[2px] w-28 overflow-hidden rounded-full" style={{ background: 'linear-gradient(90deg, transparent, rgba(245,216,112,0.35), #f5d870, rgba(52,211,153,0.5), transparent)', boxShadow: '0 0 8px rgba(245,216,112,0.45)' }}>
                  <motion.div className="absolute inset-y-0 w-8" animate={{ x: [-32, 112] }} transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }} style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.9), transparent)' }} />
                </div>
              </div>
            </div>
            <div className="flex-1" />
            <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
              onClick={() => {
                setSettingsOpen(true);
                setEditPrizes([...prizes]);
                setLuckyDrawEventForm({
                  name: store.luckyDrawEvent?.name || '',
                  date: store.luckyDrawEvent?.date || '',
                  location: store.luckyDrawEvent?.location || '',
                });
              }}
              className="p-2 hover:bg-white/5 rounded-lg transition-all z-10" title="Cài đặt">
              <Settings className="w-5 h-5" style={{ color: '#d4a843' }} />
            </motion.button>
          </div>
        </div>

        {/* Slot machine area - compact for phone control */}
        <div className="flex-shrink-0 flex flex-col items-center px-3 pt-2 pb-1">
          {currentPrize && (
            <div className="w-full max-w-md flex items-center justify-center gap-1 mb-1">
              <Crown className="w-3.5 h-3.5" style={{ color: '#f5d870' }} />
              <span style={{ color: '#f5d870' }} className="font-bold text-sm">{currentPrize.name}</span>
              {currentPrize.gift && <span style={{ color: '#10b981' }} className="text-xs">- {currentPrize.gift}</span>}
              <span style={{ color: 'rgba(212,168,67,0.5)' }} className="text-xs">(còn {currentPrize.remaining})</span>
            </div>
          )}

          {/* Slot Machine - tap anywhere on it to start the spin, tap again to stop (replaces separate QUAY/DỪNG buttons) */}
          <div className={`ld-slot-frame relative w-full max-w-md overflow-hidden ${canSpin || canStart ? 'animate-pulse-shadow' : ''}`}
            onClick={() => {
              if (canStart) { startSpin(); return; }
              if (isSpinning && !isStopping) { handleStopClick(); }
            }}
            style={{
              background: 'linear-gradient(180deg, rgba(8,22,43,0.98) 0%, rgba(23,55,98,0.98) 50%, rgba(8,22,43,0.98) 100%)',
              boxShadow: isSpinning ? '0 0 40px rgba(212,168,67,0.5), inset 0 0 30px rgba(212,168,67,0.1), 0 8px 0 rgba(212,168,67,0.3), 0 14px 28px rgba(0,0,0,0.5)' : canSpin || canStart ? '0 0 25px rgba(212,168,67,0.3), inset 0 0 20px rgba(212,168,67,0.05), 0 6px 0 rgba(212,168,67,0.2), 0 10px 20px rgba(0,0,0,0.4)' : '0 0 10px rgba(212,168,67,0.1), inset 0 0 10px rgba(212,168,67,0.02), 0 4px 0 rgba(212,168,67,0.15), 0 6px 12px rgba(0,0,0,0.3)',
              border: '2px solid rgba(255,224,138,0.3)',
              borderRadius: '18px',
              cursor: canStart || (isSpinning && !isStopping) ? 'pointer' : 'default',
            }}>
            {/* LED strip border running around outside */}
            <CircularLEDStrip />
            {/* Square LED bulbs arranged along the inside perimeter - alternating blink */}
            <div className="absolute pointer-events-none z-20" style={{ inset: '14px' }}>
              {/* Top row */}
              {Array.from({ length: 15 }).map((_, i) => (
                <div
                  key={`sq-top-${i}`}
                  className={`absolute w-1.5 h-1.5 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                  style={{
                    top: 0,
                    left: `${(i / 15) * 100}%`,
                  }}
                />
              ))}
              {/* Bottom row */}
              {Array.from({ length: 15 }).map((_, i) => (
                <div
                  key={`sq-bot-${i}`}
                  className={`absolute w-1.5 h-1.5 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                  style={{
                    bottom: 0,
                    left: `${(i / 15) * 100}%`,
                  }}
                />
              ))}
              {/* Left column */}
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={`sq-left-${i}`}
                  className={`absolute w-1.5 h-1.5 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                  style={{
                    left: 0,
                    top: `${(i / 8) * 100}%`,
                  }}
                />
              ))}
              {/* Right column */}
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={`sq-right-${i}`}
                  className={`absolute w-1.5 h-1.5 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                  style={{
                    right: 0,
                    top: `${(i / 8) * 100}%`,
                  }}
                />
              ))}
              {/* 4 corner bulbs - slightly bigger */}
              {[
                { top: '-2px', left: '-2px' },
                { top: '-2px', right: '-2px' },
                { bottom: '-2px', left: '-2px' },
                { bottom: '-2px', right: '-2px' },
              ].map((pos, i) => (
                <div
                  key={`sq-corner-${i}`}
                  className={`absolute w-2.5 h-2.5 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                  style={{ ...pos } as React.CSSProperties}
                />
              ))}
            </div>
            <div className="relative overflow-hidden" style={{ height: `${SLOT_ITEM_HEIGHT_MOBILE * 5}px` }}>
              <StageAmbient subdued={showResult} />
              <div className="absolute inset-0 pointer-events-none z-10">
                <div className="absolute top-0 left-0 right-0" style={{ height: '38%', background: 'linear-gradient(to bottom, rgba(6,18,36,.55) 0%, rgba(9,27,52,.35) 48%, transparent 100%)' }} />
                <div className="absolute bottom-0 left-0 right-0" style={{ height: '38%', background: 'linear-gradient(to top, rgba(6,18,36,.55) 0%, rgba(9,27,52,.35) 48%, transparent 100%)' }} />
                <div className="absolute left-0 right-0" style={{ top: '40%', height: '20%', borderTop: '2px solid rgba(255,224,138,0.7)', borderBottom: '2px solid rgba(255,224,138,0.7)', background: 'linear-gradient(90deg, transparent, rgba(255,224,138,.14), transparent)', boxShadow: 'inset 0 0 18px rgba(255,224,138,.08)' }} />
                <div className="absolute left-1.5 top-1/2 -translate-y-1/2"><div className="w-0 h-0" style={{ borderTop: '6px solid transparent', borderBottom: '6px solid transparent', borderLeft: '8px solid #d4a843' }} /></div>
                <div className="absolute right-1.5 top-1/2 -translate-y-1/2"><div className="w-0 h-0" style={{ borderTop: '6px solid transparent', borderBottom: '6px solid transparent', borderRight: '8px solid #d4a843' }} /></div>
              </div>
              {!isSpinning && !showResult && !currentWinner && (
                <div className="absolute inset-0 flex items-center justify-center z-[5]">
                  <p style={{ color: 'rgba(212,168,67,0.4)' }} className="text-sm font-medium text-center px-4">
                    {prizes.length === 0 ? 'Thêm giải thưởng trong Cài đặt' : drawItems.length === 0 ? 'Không có người tham gia' : canStart ? 'Chọn giải → Bấm vào ô quay' : 'Chọn giải để bắt đầu'}
                  </p>
                </div>
              )}
              <div ref={mobileTrackRef} className="absolute left-0 right-0 top-0 bottom-0" />
            </div>
          </div>

          {/* Tap-to-stop hint (mobile) - replaces separate DỪNG button; tapping the slot machine itself stops the spin */}
          <AnimatePresence>
            {isSpinning && (
              <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                className="relative z-[60] flex items-center justify-center mt-2 mb-1">
                <span className="font-black uppercase tracking-wider text-sm px-4 py-1.5 rounded-full" style={{
                  color: isStopping ? '#9ca3af' : '#fca5a5',
                  background: 'rgba(0,0,0,0.35)',
                  border: `1px solid ${isStopping ? 'rgba(156,163,175,0.4)' : 'rgba(239,68,68,0.4)'}`,
                }}>
                  {isStopping ? 'Đang dừng...' : 'Bấm vào ô quay để dừng'}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>



        {/* BOTTOM: Combined Prizes + Customers on mobile */}
        <div className="flex-1 min-h-0 flex flex-col" style={{ borderTop: '2px solid rgba(212,168,67,0.3)' }}>
          {/* Prize select buttons - BUG 1 FIX: now only selects */}
          <div className="flex-shrink-0" style={{ background: 'rgba(15,32,66,0.9)', borderBottom: '1px solid rgba(212,168,67,0.2)' }}>
            <div className="flex items-center gap-1.5 px-2 py-1.5">
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: '#d4a843' }}>Giải:</span>
              {prizes.length === 0 ? (
                <span style={{ color: 'rgba(212,168,67,0.4)' }} className="text-xs">Chưa có giải</span>
              ) : (
                <div className="flex gap-1 overflow-x-auto flex-1" style={{ scrollbarWidth: 'none' }}>
                  {prizes.map((prize, idx) => {
                    const IconComp = PRIZE_ICONS[idx % PRIZE_ICONS.length];
                    const isAvailable = prize.remaining > 0 && !isSpinning;
                    const isSelected = idx === currentPrizeIndex;
                    return (
                      <motion.button key={prize.id} whileTap={isAvailable ? { scale: 0.92 } : {}}
                        onClick={() => handleSelectPrize(idx)} disabled={!isAvailable}
                        className={`flex-shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all border ${isSelected ? 'animate-pulse' : ''}`}
                        style={{
                          background: isSelected ? 'linear-gradient(135deg, #0d5a3f, #0a7a4a)' : prize.remaining <= 0 ? 'rgba(15,32,66,0.5)' : 'rgba(22,45,80,0.8)',
                          borderColor: isSelected ? '#10b981' : prize.remaining <= 0 ? 'rgba(212,168,67,0.1)' : 'rgba(212,168,67,0.4)',
                          color: prize.remaining <= 0 ? 'rgba(212,168,67,0.25)' : '#f5d870',
                          cursor: !isAvailable ? 'not-allowed' : 'pointer',
                        }}>
                        <IconComp className="w-3 h-3" />
                        <span>{prize.name}</span>
                        <span className="text-[9px] px-1 py-0.5 rounded-full" style={{ background: prize.remaining <= 0 ? 'rgba(212,168,67,0.1)' : 'rgba(13,90,63,0.4)', color: prize.remaining <= 0 ? 'rgba(212,168,67,0.3)' : '#10b981' }}>{prize.remaining}</span>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Customer list */}
          <div className="flex-1 min-h-0 flex flex-col" style={{ background: 'linear-gradient(155deg, rgba(5,18,42,0.98), rgba(11,32,64,0.98) 55%, rgba(24,20,66,0.96))' }}>
            <div className="flex-shrink-0 flex items-center px-3 py-1.5" style={{ background: 'linear-gradient(135deg, rgba(10,31,67,0.98), rgba(24,28,78,0.94))', borderBottom: '1px solid rgba(245,216,112,0.42)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>
              <div className="flex-1 flex items-center gap-1.5">
                <Users className="w-4 h-4" style={{ color: '#f5d870' }} />
                <span style={{ color: '#f5d870' }} className="font-extrabold text-base uppercase">DS Tham Dự</span>
                <span style={{ color: 'rgba(212,168,67,0.6)' }} className="text-xs">({allCustomers.length})</span>
              </div>
              <span className="rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-wider" style={{ background: 'rgba(7,19,38,0.72)', border: '1px solid rgba(245,216,112,0.28)', color: '#f5d870' }}>DS tham dự quay số</span>
            </div>
            <div ref={customerTableRef} className="flex-1 min-h-0 overflow-hidden">
              <div className="scroll-inner">
              {(mobileListNeedsLoop ? [0, 1] : [0]).map(dup => (
                <div key={dup} ref={dup === 0 ? customerListMobileRef : undefined}>
                  {allCustomers.map((c, idx) => {
                    const isWon = wonCustomerIds.has(c.id);
                    return (
                      <div key={`${c.id}-${dup}`} className="flex items-center px-3 py-2 transition-colors"
                        style={{ borderBottom: '1px solid rgba(212,168,67,0.08)', background: isWon ? 'rgba(13,90,63,0.1)' : 'transparent', opacity: isWon ? 0.4 : 1 }}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs w-6 flex-shrink-0" style={{ color: 'rgba(212,168,67,0.3)' }}>{c.serial ?? idx + 1}</span>
                            <span className={`text-base font-bold truncate ${isWon ? 'line-through' : ''}`} style={{ color: isWon ? 'rgba(212,168,67,0.3)' : '#f5d870' }}>{titleCase(c.name)}</span>
                          </div>
                          {c.advisor && <div className="pl-[28px]"><span className="text-xs italic" style={{ color: isWon ? 'rgba(212,168,67,0.15)' : 'rgba(212,168,67,0.5)' }}>{customerSource === 'excel' ? '' : 'TVV: '}{customerSource === 'excel' ? c.advisor : titleCase(c.advisor)}</span></div>}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                          {(c.investmentFee ?? 0) > 0 && <span className="text-xs font-semibold" style={{ color: isWon ? 'rgba(212,168,67,0.15)' : '#10b981' }}>{c.investmentFee}tr</span>}
                          <span className={`text-sm font-bold max-w-[140px] truncate ${isWon ? 'line-through' : ''}`} style={{ color: isWon ? 'rgba(212,168,67,0.2)' : '#d4a843' }}>{c.gift || '-'}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* === DESKTOP LAYOUT - REDESIGNED === */}
      {/* Left: continuous sidebar (Customer 2/3 + Prize 1/3, no title cutting) */}
      {/* Right: Title + Slot Machine + Winner List + Bubble BG */}
      {/* ================================================================ */}
      <div className="flex-1 min-h-0 hidden md:flex md:flex-row">

        {/* === LEFT SIDEBAR: Continuous from top to bottom === */}
        {/* Customer 2/3, Prize+Gift 1/3 — no title/header cutting across */}
        <motion.div
          initial={false}
          className="flex flex-shrink-0 flex-col overflow-hidden"
          style={{
            width: 'clamp(280px, 22vw, 380px)',
            opacity: 1,
            transform: 'translateX(0)',
            background: 'linear-gradient(160deg, rgba(5,18,42,0.995) 0%, rgba(10,34,68,0.99) 48%, rgba(27,22,74,0.98) 100%)',
            borderRight: '2px solid rgba(245,216,112,0.42)',
            boxShadow: 'inset -14px 0 34px rgba(59,130,246,0.06), 12px 0 34px rgba(0,0,0,0.34), 0 0 28px rgba(139,92,246,0.08)',
            pointerEvents: 'auto',
          }}
        >

          {/* CUSTOMERS section — 2/3 height */}
          <div className="flex-[2] min-h-0 flex flex-col">
            <div className="flex-shrink-0 flex items-center px-3 py-2" style={{ background: 'linear-gradient(135deg, rgba(10,31,67,0.99), rgba(27,25,80,0.96))', borderBottom: '1px solid rgba(245,216,112,0.46)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.07)' }}>
              <Users className="w-5 h-5" style={{ color: '#f5d870' }} />
              <span style={{ color: '#f8fafc' }} className="font-extrabold text-xl uppercase ml-1.5">Khách Hàng</span>
              <span style={{ color: 'rgba(245,216,112,0.66)' }} className="text-sm ml-1">({allCustomers.length})</span>
              <span className="ml-auto rounded-lg px-2.5 py-1 text-[10px] font-black uppercase tracking-wider" style={{ background: 'rgba(5,18,42,0.72)', border: '1px solid rgba(245,216,112,0.28)', color: '#f5d870' }}>DS tham dự quay số</span>
            </div>
            <div ref={customerTableDesktopRef} className="flex-1 min-h-0 overflow-hidden" style={{ scrollbarWidth: 'thin', scrollbarColor: '#e8b84a transparent', fontFamily: 'var(--font-roboto-condensed), "Roboto Condensed", sans-serif' }}>
              <div className="scroll-inner">
              {(desktopListNeedsLoop ? [0, 1] : [0]).map(dup => (
                <div key={dup} ref={dup === 0 ? customerListDesktopRef : undefined}>
                  {allCustomers.map((c, idx) => {
                    const isWon = wonCustomerIds.has(c.id);
                    return (
                      <div key={`${c.id}-${dup}`} className="flex items-center px-3 py-2 transition-colors"
                        style={{ borderBottom: '1px solid rgba(232,184,74,0.08)', background: isWon ? 'rgba(52,211,153,0.06)' : 'transparent', opacity: isWon ? 0.4 : 1 }}>
                        <span className="font-mono text-sm w-8 flex-shrink-0" style={{ color: 'rgba(255,224,138,0.48)' }}>{c.serial ?? idx + 1}</span>
                        <div className="flex-1 min-w-0">
                          <span className={`text-lg font-bold truncate block ${isWon ? 'line-through' : ''}`} style={{ color: isWon ? 'rgba(255,224,138,0.34)' : '#fff1ad', textShadow: isWon ? 'none' : '0 0 10px rgba(255,224,138,0.12)' }}>{titleCase(c.name)}</span>
                          {c.advisor && <span className="text-sm italic block" style={{ color: isWon ? 'rgba(255,224,138,0.2)' : 'rgba(255,224,138,0.72)' }}>{customerSource === 'excel' ? '' : 'TVV: '}{customerSource === 'excel' ? c.advisor : titleCase(c.advisor)}</span>}
                        </div>
                        {isWon && <span className="text-xs px-1.5 py-0.5 rounded font-bold" style={{ background: 'rgba(52,211,153,0.2)', color: '#34d399' }}>Trúng</span>}
                      </div>
                    );
                  })}
                </div>
              ))}
              </div>
            </div>
          </div>

          {/* PRIZE + GIFT section — 1/3 height — only "Giải X - Tên quà" format */}
          <div className="flex-[1] min-h-0 flex flex-col" style={{ borderTop: '2px solid rgba(245,216,112,0.32)', background: 'rgba(8,22,51,0.44)' }}>
            <div className="flex-shrink-0 flex items-center px-3 py-2" style={{ background: 'linear-gradient(135deg, rgba(13,35,73,0.98), rgba(36,24,86,0.94))', borderBottom: '1px solid rgba(245,216,112,0.38)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.07)' }}>
              <Gift className="w-5 h-5" style={{ color: '#f5d870' }} />
              <span style={{ color: '#f8fafc' }} className="font-extrabold text-xl uppercase ml-1.5">Giải & Quà</span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-1" style={{ fontFamily: 'var(--font-roboto-condensed), "Roboto Condensed", sans-serif' }}>
              {prizes.length > 0 && prizes.map((prize, idx) => {
                const IconComp = PRIZE_ICONS[idx % PRIZE_ICONS.length];
                const isAvailable = prize.remaining > 0 && !isSpinning;
                const isSelected = idx === currentPrizeIndex;
                return (
                  <motion.button
                    key={prize.id}
                    whileTap={isAvailable ? { scale: 0.95 } : {}}
                    whileHover={isAvailable ? { scale: 1.02 } : {}}
                    onClick={() => handleSelectPrize(idx)}
                    disabled={!isAvailable}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-lg font-bold transition-all"
                    style={{
                      background: isSelected
                        ? 'linear-gradient(135deg, #0d5a3f, #0a7a4a)'
                        : prize.remaining <= 0
                          ? 'rgba(20,42,82,0.5)'
                          : 'rgba(28,58,110,0.6)',
                      border: isSelected
                        ? '1px solid #34d399'
                        : prize.remaining <= 0
                          ? '1px solid rgba(232,184,74,0.12)'
                          : '1px solid rgba(232,184,74,0.35)',
                      color: prize.remaining <= 0 ? 'rgba(232,184,74,0.25)' : '#ffe08a',
                      cursor: !isAvailable ? 'not-allowed' : 'pointer',
                      boxShadow: isSelected ? '0 0 15px rgba(52,211,153,0.3)' : 'none',
                    }}
                  >
                    <IconComp className="w-5 h-5 flex-shrink-0" />
                    <span className="flex-1 text-left">
                      {prize.name}
                      {prize.gift && <span className="text-sm ml-1" style={{ color: '#34d399' }}>- {prize.gift}</span>}
                    </span>
                    <span className="text-sm px-2 py-0.5 rounded-full"
                      style={{
                        background: prize.remaining <= 0 ? 'rgba(232,184,74,0.08)' : 'rgba(52,211,153,0.2)',
                        color: prize.remaining <= 0 ? 'rgba(232,184,74,0.2)' : '#34d399',
                      }}>
                      {prize.remaining}
                    </span>
                  </motion.button>
                );
              })}
              {prizes.length === 0 && (
                <p className="text-sm text-center py-4 italic" style={{ color: 'rgba(232,184,74,0.3)' }}>Chưa có giải. Thêm trong Cài đặt</p>
              )}
            </div>
          </div>
        </motion.div>

        {/* === RIGHT: Title + Slot Machine + Winner List + Bubble BG === */}
        <div className="flex-1 min-h-0 flex flex-col relative overflow-hidden" style={{ background: 'linear-gradient(145deg, rgba(7,19,38,.94), rgba(12,35,68,.92) 48%, rgba(25,22,71,.9))', backdropFilter: 'none' }}>

          {/* Layered aurora/grid treatment keeps the stage visually separate from the sidebar. */}
          <div
            className="absolute inset-0 pointer-events-none z-0 opacity-40"
            style={{
              backgroundImage: 'linear-gradient(rgba(125,211,252,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(125,211,252,0.045) 1px, transparent 1px)',
              backgroundSize: '44px 44px',
              maskImage: 'radial-gradient(ellipse at center, black 18%, transparent 78%)',
            }}
          />
          <motion.div
            className="ld-ambient absolute -left-[12%] top-[8%] h-[54%] w-[48%] rounded-full blur-3xl pointer-events-none z-0"
            animate={{ x: [0, 90, 24, 0], y: [0, 36, -18, 0], scale: [1, 1.14, 0.96, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
            style={{ background: 'radial-gradient(ellipse, rgba(34,211,238,0.17), rgba(59,130,246,0.07) 42%, transparent 72%)' }}
          />
          <motion.div
            className="ld-ambient absolute -right-[10%] bottom-[-8%] h-[58%] w-[52%] rounded-full blur-3xl pointer-events-none z-0"
            animate={{ x: [0, -70, -18, 0], y: [0, -30, 18, 0], scale: [1, 0.94, 1.16, 1] }}
            transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
            style={{ background: 'radial-gradient(ellipse, rgba(168,85,247,0.17), rgba(236,72,153,0.06) 44%, transparent 72%)' }}
          />

          <StageAmbient subdued={showResult} />

          {/* Background glow orbs - animated depth effect */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[90%] rounded-full blur-3xl pointer-events-none z-0 animate-pulse"
            style={{ background: 'radial-gradient(ellipse, rgba(255,224,138,0.12) 0%, rgba(20,42,82,0.05) 40%, transparent 70%)' }} />
          <div className="absolute bottom-0 left-1/4 w-[50%] h-[40%] rounded-full blur-3xl pointer-events-none z-0 animate-pulse"
            style={{ background: 'radial-gradient(ellipse, rgba(52,211,153,0.08) 0%, transparent 60%)', animationDelay: '1s' }} />
          <div className="absolute top-0 right-1/4 w-[40%] h-[35%] rounded-full blur-3xl pointer-events-none z-0 animate-pulse"
            style={{ background: 'radial-gradient(ellipse, rgba(212,168,67,0.08) 0%, transparent 60%)', animationDelay: '2s' }} />

          {/* Title bar — absolute centered title with overlay buttons */}
          <div className="flex-shrink-0 relative z-10 pt-3 pb-2 flex items-center justify-center">
            {/* Absolutely centered title */}
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              className="relative flex min-w-[42vw] max-w-[68vw] items-center justify-center gap-5 overflow-hidden rounded-2xl px-10 py-2"
              style={{
                background: 'linear-gradient(135deg, rgba(10,22,40,0.68), rgba(28,58,110,0.48), rgba(10,22,40,0.68))',
                border: '1px solid rgba(245,216,112,0.24)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06), 0 10px 35px rgba(0,0,0,0.18), 0 0 28px rgba(245,216,112,0.08)',
                backdropFilter: 'none',
              }}
            >
              <div className="absolute inset-x-12 top-0 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(255,241,173,0.75), transparent)' }} />
              <motion.div animate={{ rotate: [0, 10, -7, 0], scale: [1, 1.13, 1] }} transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}>
                <Diamond className="h-7 w-7" style={{ color: '#f5d870', filter: 'drop-shadow(0 0 10px rgba(245,216,112,0.6))' }} />
              </motion.div>

              <div className="min-w-0 flex-1 text-center">
                <div className="mb-0.5 flex items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-[0.34em]" style={{ color: 'rgba(245,216,112,0.68)' }}>
                  <Star className="h-3 w-3" fill="currentColor" />
                  <span className="max-w-[48vw] truncate">{store.eventInfo.name || 'SỰ KIỆN ĐẦU TƯ'}</span>
                  <Star className="h-3 w-3" fill="currentColor" />
                </div>
                <h1
                  className="animate-neon-pulse whitespace-nowrap font-black uppercase leading-none"
                  style={{
                    color: '#fff1ad',
                    fontSize: 'clamp(1.55rem, 2.5vw, 2.4rem)',
                    letterSpacing: '0.09em',
                    textShadow: '0 0 24px rgba(255,224,138,0.42), 0 2px 2px rgba(0,0,0,0.32)',
                  }}
                >
                  {store.luckyDrawEvent?.name || 'QUAY SỐ MAY MẮN'}
                </h1>
                {(store.luckyDrawEvent?.date || store.luckyDrawEvent?.location) && (
                  <p className="mt-1 whitespace-nowrap text-[11px] font-semibold tracking-[0.16em]" style={{ color: 'rgba(226,232,240,0.72)' }}>
                    {[store.luckyDrawEvent?.date, store.luckyDrawEvent?.location].filter(Boolean).join(' • ')}
                  </p>
                )}
                <div className="relative mx-auto mt-1.5 h-[3px] w-52 overflow-hidden rounded-full" style={{ background: 'linear-gradient(90deg, transparent, rgba(245,216,112,0.4), #ffe08a, rgba(52,211,153,0.65), transparent)', boxShadow: '0 0 11px rgba(255,224,138,0.5)' }}>
                  <motion.div className="absolute inset-y-0 w-14" animate={{ x: [-56, 220] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }} style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.95), transparent)' }} />
                </div>
              </div>

              <motion.div animate={{ rotate: [0, -10, 7, 0], scale: [1, 1.13, 1] }} transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}>
                <Diamond className="h-7 w-7" style={{ color: '#f5d870', filter: 'drop-shadow(0 0 10px rgba(245,216,112,0.6))' }} />
              </motion.div>
            </motion.div>
            {/* Left: back button - overlay */}
            <div className="absolute left-4 top-1/2 -translate-y-1/2">
              <a href="/" title="Quay lại">
                <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                  className="p-1.5 hover:bg-white/5 rounded-lg transition-all">
                  <ArrowLeft className="w-5 h-5" style={{ color: '#e8b84a' }} />
                </motion.button>
              </a>
            </div>
            {/* Right: settings button - overlay */}
            <div className="absolute right-4 top-1/2 -translate-y-1/2">
              <motion.button whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setSettingsOpen(true);
                  setEditPrizes([...prizes]);
                  setLuckyDrawEventForm({
                    name: store.luckyDrawEvent?.name || '',
                    date: store.luckyDrawEvent?.date || '',
                    location: store.luckyDrawEvent?.location || '',
                  });
                }}
                className="p-1.5 hover:bg-white/5 rounded-lg transition-all" title="Cài đặt">
                <Settings className="w-5 h-5" style={{ color: '#e8b84a' }} />
              </motion.button>
            </div>
          </div>

          {/* Slot Machine — takes majority of the right side, moved down slightly */}
          <div className="flex-[7] min-h-0 relative z-10 px-8 pt-3 pb-2 flex flex-col justify-center">
            {/* Prize indicator */}
            {currentPrize && (
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mb-2">
                <Crown className="w-7 h-7" style={{ color: '#ffe08a' }} />
                <span className="font-bold text-xl" style={{ color: '#ffe08a' }}>{currentPrize.name}</span>
                {currentPrize.gift && (
                  <span
                    className="font-black leading-none"
                    style={{
                      color: '#34d399',
                      fontSize: 'clamp(1.8rem, 2.35vw, 2.75rem)',
                      textShadow: '0 0 18px rgba(52,211,153,0.28), 0 2px 8px rgba(0,0,0,0.34)',
                    }}
                  >
                    🎁 {currentPrize.gift}
                  </span>
                )}
                <span className="text-base font-semibold" style={{ color: 'rgba(232,184,74,0.5)' }}>(còn {currentPrize.remaining})</span>
              </div>
            )}

            <div className={`ld-slot-frame relative mx-auto overflow-hidden transition-shadow duration-1000 ${canSpin || canStart ? 'animate-pulse-shadow' : ''}`}
              onClick={() => {
                if (canStart) { startSpin(); return; }
                if (isSpinning && !isStopping) { handleStopClick(); }
              }}
              style={{
                width: 'min(96%, 1040px, calc(52vh * 14 / 9))',
                aspectRatio: '14 / 9',
                background: 'linear-gradient(180deg, rgba(7,20,40,.98) 0%, rgba(25,61,108,.98) 48%, rgba(7,20,40,.98) 100%)',
                boxShadow: isSpinning ? '0 0 100px rgba(255,224,138,0.6), inset 0 0 60px rgba(255,224,138,0.1), 0 16px 0 rgba(212,168,67,0.5), 0 28px 56px rgba(0,0,0,0.7)' : canSpin || canStart ? '0 0 80px rgba(255,224,138,0.45), inset 0 0 60px rgba(255,224,138,0.08), 0 14px 0 rgba(212,168,67,0.4), 0 22px 44px rgba(0,0,0,0.6)' : '0 0 40px rgba(255,224,138,0.2), inset 0 0 30px rgba(255,224,138,0.04), 0 8px 0 rgba(212,168,67,0.25), 0 14px 28px rgba(0,0,0,0.5)',
                border: '2px solid rgba(255,224,138,0.3)',
                borderRadius: '24px',
                cursor: canStart || (isSpinning && !isStopping) ? 'pointer' : 'default',
              }}>
              {/* LED strip border running around outside */}
              <CircularLEDStrip />
              {/* Square LED bulbs arranged along the inside perimeter - alternating blink */}
              <div className="absolute pointer-events-none z-20" style={{ inset: '16px' }}>
                {/* Top row */}
                {Array.from({ length: 25 }).map((_, i) => (
                  <div
                    key={`sq-top-${i}`}
                    className={`absolute w-2 h-2 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                    style={{
                      top: 0,
                      left: `${(i / 25) * 100}%`,
                    }}
                  />
                ))}
                {/* Bottom row */}
                {Array.from({ length: 25 }).map((_, i) => (
                  <div
                    key={`sq-bot-${i}`}
                    className={`absolute w-2 h-2 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                    style={{
                      bottom: 0,
                      left: `${(i / 25) * 100}%`,
                    }}
                  />
                ))}
                {/* Left column */}
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={`sq-left-${i}`}
                    className={`absolute w-2 h-2 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                    style={{
                      left: 0,
                      top: `${(i / 10) * 100}%`,
                    }}
                  />
                ))}
                {/* Right column */}
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={`sq-right-${i}`}
                    className={`absolute w-2 h-2 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                    style={{
                      right: 0,
                      top: `${(i / 10) * 100}%`,
                    }}
                  />
                ))}
                {/* 4 corner bulbs - slightly bigger */}
                {[
                  { top: '-3px', left: '-3px' },
                  { top: '-3px', right: '-3px' },
                  { bottom: '-3px', left: '-3px' },
                  { bottom: '-3px', right: '-3px' },
                ].map((pos, i) => (
                  <div
                    key={`sq-corner-${i}`}
                    className={`absolute w-3 h-3 ${i % 2 === 0 ? 'led-bulb-a' : 'led-bulb-b'}`}
                    style={{ ...pos } as React.CSSProperties}
                  />
                ))}
              </div>

              {/* Slot viewport - 5 items visible */}
              <div className="relative h-full overflow-hidden">
                <div className="absolute inset-0 pointer-events-none z-10">
                  <div className="absolute top-0 left-0 right-0" style={{ height: '38%', background: 'linear-gradient(to bottom, rgba(5,15,31,.98) 0%, rgba(8,25,49,.78) 48%, transparent 100%)' }} />
                  <div className="absolute bottom-0 left-0 right-0" style={{ height: '38%', background: 'linear-gradient(to top, rgba(5,15,31,.98) 0%, rgba(8,25,49,.78) 48%, transparent 100%)' }} />
                  <div className="absolute left-0 right-0" style={{ top: '40%', height: '20%', borderTop: '3px solid rgba(255,224,138,0.82)', borderBottom: '3px solid rgba(255,224,138,0.82)', background: 'linear-gradient(90deg, transparent, rgba(255,224,138,.16), transparent)', boxShadow: 'inset 0 0 28px rgba(255,224,138,.12), 0 0 16px rgba(255,224,138,.12)' }} />
                  <div className="absolute left-3 top-1/2 -translate-y-1/2"><div className="w-0 h-0" style={{ borderTop: '20px solid transparent', borderBottom: '20px solid transparent', borderLeft: '28px solid #ffe08a' }} /></div>
                  <div className="absolute right-3 top-1/2 -translate-y-1/2"><div className="w-0 h-0" style={{ borderTop: '20px solid transparent', borderBottom: '20px solid transparent', borderRight: '28px solid #ffe08a' }} /></div>
                </div>
                {!isSpinning && !showResult && (
                  <div className="absolute inset-0 flex items-center justify-center z-[5]">
                    <p className="text-3xl font-medium" style={{ color: 'rgba(255,224,138,0.4)' }}>
                      {prizes.length === 0 ? 'Thêm giải thưởng trong Cài đặt' : drawItems.length === 0 ? 'Không có người tham gia' : canStart ? 'Chọn giải bên trái → Bấm vào ô quay' : 'Chọn giải bên trái để bắt đầu'}
                    </p>
                  </div>
                )}
                <div ref={desktopTrackRef} className="absolute left-0 right-0 top-0 bottom-0" />
              </div>
            </div>

            {/* Tap-to-stop hint - desktop (spin is started/stopped by clicking the slot machine itself) */}
            <div className="flex items-center justify-center gap-4 mt-4">
              <AnimatePresence>
                {isSpinning && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    className="font-black uppercase tracking-[0.1em] text-lg px-6 py-2 rounded-full"
                    style={{
                      color: isStopping ? '#9ca3af' : '#fca5a5',
                      background: 'rgba(0,0,0,0.35)',
                      border: `1px solid ${isStopping ? 'rgba(156,163,175,0.4)' : 'rgba(239,68,68,0.4)'}`,
                    }}
                  >
                    {isStopping ? 'Đang dừng...' : 'Bấm vào ô quay để dừng'}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Winner list below slot machine — compact, dark transparent bg */}
          <div className="flex-[2.5] min-h-0 flex flex-col relative z-10 px-8 pb-4">
            {/* Centered title with divider - no auto-scroll toggle */}
            <div className="flex-shrink-0 flex items-center justify-center py-2">
              <div className="flex-1 h-px" style={{ background: 'rgba(255,224,138,0.2)' }} />
              <span style={{ color: '#ffe08a', textDecoration: 'underline', textDecorationColor: 'rgba(255,224,138,0.4)' }} className="font-bold text-2xl uppercase mx-3">DS Khách Hàng Trúng Giải</span>
              <span style={{ color: 'rgba(232,184,74,0.5)' }} className="text-2xl">({winners.length})</span>
              <div className="flex-1 h-px" style={{ background: 'rgba(255,224,138,0.2)' }} />
            </div>

            <div
              ref={winnerTableRef}
              className="relative h-[clamp(132px,16.5vh,174px)] flex-none overflow-hidden rounded-xl"
              style={{
                background: 'linear-gradient(180deg, rgba(4,14,31,0.68), rgba(10,28,55,0.78))',
                border: '1px solid rgba(255,224,138,0.14)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03), inset 0 0 24px rgba(0,0,0,0.28)',
                fontFamily: 'var(--font-roboto-condensed), "Roboto Condensed", sans-serif',
              }}
            >
              {winnerDisplayList.length === 0 ? (
                <div className="flex h-full items-center justify-center">
                  <p className="text-2xl italic" style={{ color: 'rgba(255,224,138,0.25)' }}>Chưa có người trúng giải</p>
                </div>
              ) : (
                <>
                  <motion.div
                    key={winnerDisplayList.map(winner => winner.id).join('-')}
                    animate={winnerDisplayList.length > 3 ? { y: ['0%', '-50%'] } : { y: 0 }}
                    transition={winnerDisplayList.length > 3
                      ? { duration: Math.max(9, winnerDisplayList.length * 2.6), repeat: Infinity, ease: 'linear', delay: 1.2 }
                      : { duration: 0 }}
                    style={{ willChange: winnerDisplayList.length > 3 ? 'transform' : 'auto' }}
                  >
                    {(winnerDisplayList.length > 3 ? [0, 1] : [0]).map(duplicate => (
                      <div key={duplicate}>
                        {winnerDisplayList.map((winner, idx) => {
                          const isLatest = idx === 0 && showResult;
                          return (
                            <div
                              key={`${winner.id}-${duplicate}`}
                              className="flex h-[clamp(44px,5.5vh,58px)] items-center px-4 transition-colors"
                              style={{
                                background: isLatest ? 'linear-gradient(90deg, rgba(255,224,138,0.13), rgba(52,211,153,0.05), transparent)' : 'transparent',
                                borderBottom: '1px solid rgba(255,224,138,0.07)',
                              }}
                            >
                              <span className="w-10 flex-shrink-0 font-mono text-xl font-bold" style={{ color: isLatest ? '#ffe08a' : 'rgba(255,224,138,0.34)' }}>{winners.length - idx}</span>
                              <span className="min-w-0 flex-1 truncate text-xl font-bold" style={{ color: isLatest ? '#fff1ad' : 'rgba(255,241,173,0.76)' }}>{titleCase(winner.customerName)}</span>
                              <Diamond className="mx-3 h-4 w-4 flex-shrink-0" style={{ color: 'rgba(255,224,138,0.32)' }} />
                              <span className="max-w-[28%] truncate text-lg font-semibold" style={{ color: isLatest ? '#d1fae5' : '#34d399' }}>{winner.prizeName}</span>
                              {winner.gift && <span className="ml-3 max-w-[24%] truncate text-base" style={{ color: 'rgba(255,224,138,0.68)' }}>🎁 {winner.gift}</span>}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </motion.div>
                  {winnerDisplayList.length > 3 && (
                    <>
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-5" style={{ background: 'linear-gradient(180deg, rgba(4,14,31,0.88), transparent)' }} />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5" style={{ background: 'linear-gradient(0deg, rgba(4,14,31,0.88), transparent)' }} />
                    </>
                  )}
                </>
              )}
            </div>
          </div>


        </div>
      </div>

      {/* === SETTINGS MODAL === */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
            onClick={() => { setSettingsOpen(false); setEditPrizes([...prizes]); }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="w-full max-w-lg max-h-[85vh] overflow-auto rounded-2xl shadow-2xl"
              style={{ background: '#0f2042', border: '2px solid rgba(212,168,67,0.3)' }}
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="relative overflow-hidden p-4 flex justify-between items-center"
                style={{ background: 'linear-gradient(135deg, #0a1628, #162d50)', borderBottom: '1px solid rgba(212,168,67,0.3)' }}>
                <h2 className="text-xl font-bold" style={{ color: '#f5d870' }}>Cài đặt Quay Số</h2>
                <button onClick={() => { setSettingsOpen(false); setEditPrizes([...prizes]); }} className="p-1 hover:bg-white/5 rounded-lg transition-colors">
                  <X className="w-6 h-6" style={{ color: '#d4a843' }} />
                </button>
              </div>

              {(

                <div className="p-5 space-y-4">
                  {/* Tabs */}
                  <div className="flex gap-1 p-1 rounded-lg" style={{ background: 'rgba(10,22,40,0.6)' }}>
                    {(['general', 'prizes', 'customers'] as const).map(tab => (
                      <button key={tab} onClick={() => setSettingsTab(tab)}
                        className="flex-1 px-3 py-1.5 rounded-md text-xs font-bold uppercase transition-all"
                        style={{ background: settingsTab === tab ? 'linear-gradient(135deg, #0f2042, #162d50)' : 'transparent', color: settingsTab === tab ? '#f5d870' : 'rgba(212,168,67,0.4)', boxShadow: settingsTab === tab ? '0 0 10px rgba(212,168,67,0.15)' : 'none' }}>
                        {tab === 'general' ? 'Chung' : tab === 'prizes' ? 'Giải thưởng' : 'Khách hàng'}
                      </button>
                    ))}
                  </div>

                  {/* General tab - BUG 7 FIX: Uses luckyDrawEventForm (separate from registration) */}
                  {settingsTab === 'general' && (
                    <div className="space-y-4">
                      <div className="p-3 rounded-xl space-y-2.5" style={{ background: 'rgba(10,22,40,0.6)', border: '1px solid rgba(212,168,67,0.15)' }}>
                        <h4 className="text-sm font-semibold mb-1" style={{ color: '#d4a843' }}>Thông tin chương trình quay số</h4>
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: 'rgba(212,168,67,0.7)' }}>Tiêu đề chương trình</label>
                          <input value={luckyDrawEventForm.name} onChange={(e) => setLuckyDrawEventForm({ ...luckyDrawEventForm, name: e.target.value })} placeholder="Nhập tiêu đề chương trình"
                            className="w-full p-2.5 rounded-lg focus:ring-2 outline-none transition-all text-sm"
                            style={{ border: '2px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                        </div>
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: 'rgba(212,168,67,0.7)' }}>Ngày tháng</label>
                          <input value={luckyDrawEventForm.date} onChange={(e) => setLuckyDrawEventForm({ ...luckyDrawEventForm, date: e.target.value })} placeholder="VD: 20/03/2025"
                            className="w-full p-2.5 rounded-lg focus:ring-2 outline-none transition-all text-sm"
                            style={{ border: '2px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                        </div>
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: 'rgba(212,168,67,0.7)' }}>Địa điểm</label>
                          <input value={luckyDrawEventForm.location} onChange={(e) => setLuckyDrawEventForm({ ...luckyDrawEventForm, location: e.target.value })} placeholder="VD: TP. Hồ Chí Minh"
                            className="w-full p-2.5 rounded-lg focus:ring-2 outline-none transition-all text-sm"
                            style={{ border: '2px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                        </div>
                      </div>
                      <div className="p-3 rounded-xl" style={{ background: 'rgba(10,22,40,0.6)', border: '1px solid rgba(212,168,67,0.15)' }}>
                        <h4 className="text-sm font-semibold mb-2" style={{ color: '#d4a843' }}>Thống kê</h4>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex justify-between"><span style={{ color: 'rgba(212,168,67,0.5)' }}>Tổng khách hàng:</span><span style={{ color: '#f5d870' }} className="font-bold">{allCustomers.length}</span></div>
                          <div className="flex justify-between"><span style={{ color: 'rgba(212,168,67,0.5)' }}>{customerSource === 'excel' ? 'Thông tin bổ sung khác nhau:' : 'Tổng TVV:'}</span><span style={{ color: '#f5d870' }} className="font-bold">{[...new Set(allCustomers.map(c => c.advisor).filter(Boolean))].length}</span></div>
                          <div className="flex justify-between"><span style={{ color: 'rgba(212,168,67,0.5)' }}>Số giải đã trao:</span><span style={{ color: '#f5d870' }} className="font-bold">{winners.length}</span></div>
                          <div className="flex justify-between"><span style={{ color: 'rgba(212,168,67,0.5)' }}>Còn lại:</span><span style={{ color: '#10b981' }} className="font-bold">{drawItems.length}</span></div>
                        </div>
                      </div>
                      <button onClick={handleResetWinners} className="w-full px-4 py-2.5 rounded-lg font-bold text-sm transition-all hover:opacity-90"
                        style={{ background: 'rgba(239,68,68,0.1)', border: '2px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>Đặt lại toàn bộ kết quả</button>
                    </div>
                  )}

                  {/* Prizes tab - BUG 6 FIX: includes gift field */}
                  {settingsTab === 'prizes' && (
                    <div className="space-y-3">
                      {editPrizes.map((prize, idx) => {
                        const IconComp = PRIZE_ICONS[idx % PRIZE_ICONS.length];
                        return (
                          <div key={prize.id} className="p-3 rounded-xl space-y-2"
                            style={{ background: 'rgba(10,22,40,0.6)', border: '1px solid rgba(212,168,67,0.15)' }}>
                            <div className="flex items-center gap-2">
                              <IconComp className="w-4 h-4 flex-shrink-0" style={{ color: '#d4a843' }} />
                              <input value={prize.name} onChange={e => { const updated = [...editPrizes]; updated[idx] = { ...updated[idx], name: e.target.value }; setEditPrizes(updated); }}
                                className="flex-1 p-1.5 rounded-md text-sm outline-none"
                                style={{ border: '1px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                              <input type="number" min={1} value={prize.quantity} onChange={e => handleUpdatePrizeQty(prize.id, parseInt(e.target.value) || 1)}
                                className="w-16 p-1.5 rounded-md text-sm text-center outline-none"
                                style={{ border: '1px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                              <button onClick={() => handleRemovePrize(prize.id)} className="p-1.5 rounded-md transition-colors" style={{ color: '#ef4444' }}>
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="flex items-center gap-2 pl-6">
                              <Gift className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#10b981' }} />
                              <input value={prize.gift} onChange={e => { const updated = [...editPrizes]; updated[idx] = { ...updated[idx], gift: e.target.value }; setEditPrizes(updated); }}
                                placeholder="Quà tặng (VD: Tivi, Vàng...)"
                                className="flex-1 p-1.5 rounded-md text-sm outline-none"
                                style={{ border: '1px solid rgba(52,211,153,0.2)', background: 'rgba(10,22,40,0.8)', color: '#34d399' }} />
                            </div>
                          </div>
                        );
                      })}
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input value={newPrizeName} onChange={e => setNewPrizeName(e.target.value)} placeholder="Tên giải"
                            className="flex-1 p-2 rounded-lg text-sm outline-none"
                            style={{ border: '2px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                          <input type="number" min={1} value={newPrizeQty} onChange={e => setNewPrizeQty(e.target.value)}
                            className="w-20 p-2 rounded-lg text-sm text-center outline-none"
                            style={{ border: '2px solid rgba(212,168,67,0.2)', background: 'rgba(10,22,40,0.8)', color: '#f5d870' }} />
                          <button onClick={handleAddPrize} className="px-3 py-2 rounded-lg font-bold text-sm transition-colors"
                            style={{ background: 'linear-gradient(135deg, #0d5a3f, #0a7a4a)', color: '#f5d870' }}>
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="flex gap-2 pl-1">
                          <Gift className="w-4 h-4 flex-shrink-0 mt-2" style={{ color: '#10b981' }} />
                          <input value={newPrizeGift} onChange={e => setNewPrizeGift(e.target.value)} placeholder="Quà tặng (VD: Tivi, Vàng...)"
                            className="flex-1 p-2 rounded-lg text-sm outline-none"
                            style={{ border: '2px solid rgba(52,211,153,0.2)', background: 'rgba(10,22,40,0.8)', color: '#34d399' }} />
                        </div>
                      </div>
                      <button onClick={handleSaveSettings} className="w-full px-4 py-2.5 rounded-lg font-bold text-sm transition-all shadow-md hover:shadow-lg"
                        style={{ background: 'linear-gradient(135deg, #0d5a3f, #0a7a4a)', color: '#f5d870' }}>Lưu giải thưởng</button>
                    </div>
                  )}

                  {/* Customers tab */}
                  {settingsTab === 'customers' && (
                    <div className="space-y-2">
                      <div className="p-3 rounded-xl space-y-2.5" style={{ background: 'rgba(10,22,40,0.6)', border: '1px solid rgba(212,168,67,0.15)' }}>
                        <h4 className="text-sm font-semibold mb-1" style={{ color: '#d4a843' }}>Nguồn danh sách khách hàng</h4>
                        <label className="block text-xs font-semibold" style={{ color: '#f5d870' }}>
                          Nguồn danh sách quay số
                          <select aria-label="Nguồn danh sách quay số" value={customerSource}
                            disabled={isSpinning || isImporting || !sourceReady}
                            onChange={e => { if (spinPhaseRef.current === 'idle') { setCustomerSource(e.target.value as DrawSource); setCurrentWinner(null); setShowResult(false); } }}
                            className="mt-2 w-full rounded-lg border p-2.5 disabled:opacity-50" style={{ background: '#0a1628', borderColor: '#d4a843', color: '#f5d870' }}>
                            <option value="customers">Danh sách khách hàng</option>
                            <option value="excel">File Excel tải lên</option>
                          </select>
                        </label>
                        {customerSource === 'excel' && <div className="space-y-2">
                          <p className="text-xs" style={{ color: '#e8d99f' }}>Chọn file .xlsx hoặc .xls, dùng sheet đầu tiên: cột 1 là STT, cột 2 là tên dùng để quay, cột 3 là thông tin hiển thị ở dòng dưới kết quả. Tên tiêu đề tùy ý; có thể không có tiêu đề.</p>
                          <input aria-label="Tải danh sách Excel quay số" type="file" accept=".xlsx,.xls"
                            disabled={isSpinning || isImporting}
                            onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void handleExcelUpload(file); }}
                            className="w-full text-xs disabled:opacity-50" style={{ color: '#f5d870' }} />
                          <p className="text-xs" style={{ color: '#6ee7b7' }}>{isImporting ? 'Đang đọc file…' : `${excelFilename || 'Chưa chọn file'} · ${excelCustomers.length} người`}</p>
                        </div>}
                        {sourceError && <p role="alert" className="text-xs" style={{ color: '#fca5a5' }}>{sourceError}</p>}
                        {isSpinning && <p className="text-xs" style={{ color: '#f5d870' }}>Chờ lượt quay kết thúc để đổi nguồn hoặc thay file.</p>}
                        <div className="rounded-lg border p-2.5" style={{ borderColor: 'rgba(52,211,153,0.34)', background: 'rgba(16,185,129,0.09)' }}>
                          <div className="text-xs font-bold" style={{ color: '#34d399' }}>{customerSource === 'excel' ? `Nguồn Excel: ${excelFilename || 'chưa tải file'}` : 'Danh sách khách hàng dùng chung'}</div>
                          <p className="mt-1 text-[10px]" style={{ color: 'rgba(212,225,233,0.62)' }}>
                            {customerSource === 'excel' ? 'Đọc theo vị trí 3 cột, ví dụ STT – Khách hàng – TVV hoặc STT – Họ tên – Nhóm. Cột 2 dùng quay, cột 3 hiển thị bên dưới kết quả. Chỉ dùng cho quay số.' : <>Quay số lấy trực tiếp cùng nguồn với <a href="/" style={{ color: '#6ee7b7' }} className="underline font-semibold">trang khách hàng</a> và Remote.</>}
                          </p>
                        </div>
                      </div>

                      <div className="max-h-60 overflow-y-auto space-y-1" style={{ scrollbarWidth: 'thin', scrollbarColor: '#d4a843 transparent' }}>
                        {allCustomers.length === 0 && (
                          <p className="text-xs text-center py-3" style={{ color: 'rgba(212,168,67,0.4)' }}>Chưa có khách hàng nào.</p>
                        )}
                        {allCustomers.map(c => (
                          <div key={c.id} className="flex items-center gap-2 px-2 py-1.5 rounded text-xs"
                            style={{ background: 'rgba(10,22,40,0.5)', border: '1px solid rgba(212,168,67,0.08)' }}>
                            <span className={`w-2 h-2 rounded-full flex-shrink-0`} style={{ background: wonCustomerIds.has(c.id) ? '#ef4444' : '#10b981' }} />
                            <span className="font-semibold truncate" style={{ color: '#f5d870' }}>{titleCase(c.name)}</span>
                            <span className="ml-auto text-[10px]" style={{ color: 'rgba(212,168,67,0.35)' }}>{titleCase(c.advisor)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button onClick={() => { setSettingsOpen(false); setEditPrizes([...prizes]); }}
                    className="w-full py-2.5 rounded-lg font-semibold transition-colors mt-2"
                    style={{ background: 'rgba(212,168,67,0.08)', color: 'rgba(212,168,67,0.5)' }}>Đóng</button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}




