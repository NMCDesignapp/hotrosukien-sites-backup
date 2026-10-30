'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Diamond, CheckCircle2, XCircle, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import { useInvestmentStore } from '@/lib/investment-store';

interface Props {
  onComplete: () => void;
}

type StepStatus = 'pending' | 'loading' | 'success' | 'error';

interface Step {
  id: string;
  label: string;
  status: StepStatus;
}

async function loadJson(url: string) {
  const response = await fetch(url, { cache: 'no-store' });
  const data = await response.json<any>().catch(() => null);
  if (!response.ok || !data?.success) {
    throw new Error(data?.error || `Không thể tải dữ liệu từ ${url}`);
  }
  return data;
}

const STEP_DEFS = [
  { id: 'eventInfo',      label: 'Thông tin sự kiện' },
  { id: 'customers',      label: 'Danh sách khách hàng' },
  { id: 'giftTiers',      label: 'Bảng quà tặng' },
  { id: 'drawPrizes',     label: 'Giải thưởng quay số' },
  { id: 'luckyDraw',      label: 'Thông tin quay số' },
];

export function AppLoadingScreen({ onComplete }: Props) {
  const [steps, setSteps] = useState<Step[]>(
    STEP_DEFS.map(s => ({ ...s, status: 'pending' }))
  );
  const [hasError, setHasError] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const setStep = (id: string, status: StepStatus) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, status } : s));
  };

  const runLoad = useCallback(async () => {
    setHasError(false);
    setIsDone(false);
    setSteps(STEP_DEFS.map(s => ({ ...s, status: 'loading' })));

    const results = await Promise.allSettled([
      // Event info
      loadJson('/api/event-info').then(d => {
        useInvestmentStore.setState({ eventInfo: d.eventInfo });
        setStep('eventInfo', 'success');
      }),
      // Customers
      loadJson('/api/customers').then(d => {
        useInvestmentStore.setState({ customers: d.customers || [] });
        setStep('customers', 'success');
      }),
      // Gift tiers
      loadJson('/api/gift-tiers').then(d => {
        useInvestmentStore.setState({ giftTiers: d.tiers || [] });
        setStep('giftTiers', 'success');
      }),
      // Draw prizes
      loadJson('/api/draw-prizes').then(d => {
        useInvestmentStore.setState({ drawPrizes: d.prizes || [] });
        setStep('drawPrizes', 'success');
      }),
      // Lucky draw event
      loadJson('/api/lucky-draw-event').then(d => {
        useInvestmentStore.setState({ luckyDrawEvent: d.eventInfo });
        setStep('luckyDraw', 'success');
      }),
    ]);

    const failed = results.filter(r => r.status === 'rejected').length;

    if (failed > 0) {
      // Mark failed ones
      results.forEach((r, i) => {
        if (r.status === 'rejected') setStep(STEP_DEFS[i].id, 'error');
      });
      setHasError(true);
    } else {
      useInvestmentStore.setState({ isLoading: false });
      setIsDone(true);
      // Short pause to show completion, then hand off
      setTimeout(onComplete, 600);
    }
  }, [onComplete]);

  useEffect(() => { runLoad(); }, [runLoad]);

  const successCount = steps.filter(s => s.status === 'success').length;
  const progress = (successCount / steps.length) * 100;

  return (
    <AnimatePresence>
      {!isDone && (
        <motion.div
          key="loading"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.4 }}
          className="fixed inset-0 z-[200] flex flex-col items-center justify-center p-6"
          style={{ background: 'radial-gradient(ellipse at 30% 10%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}
        >
          {/* Background glows */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl"
              style={{ background: 'radial-gradient(ellipse, rgba(232,184,74,0.1) 0%, transparent 70%)' }} />
            <div className="absolute bottom-0 -left-20 w-80 h-80 rounded-full blur-3xl"
              style={{ background: 'radial-gradient(ellipse, rgba(52,211,153,0.07) 0%, transparent 70%)' }} />
          </div>

          <div className="relative w-full max-w-sm flex flex-col items-center gap-8">
            {/* Diamond animation */}
            <div className="flex flex-col items-center gap-3">
              <div className="relative">
                <motion.div
                  animate={hasError
                    ? { rotate: [0, -5, 5, 0], scale: [1, 1.05, 1] }
                    : { rotate: [0, 12, -12, 0] }
                  }
                  transition={{ duration: hasError ? 0.5 : 4, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Diamond
                    className="w-14 h-14"
                    style={{
                      color: hasError ? '#ef4444' : '#ffe08a',
                      filter: `drop-shadow(0 0 16px ${hasError ? 'rgba(239,68,68,0.5)' : 'rgba(255,224,138,0.5)'})`,
                    }}
                  />
                </motion.div>
                {!hasError && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    animate={{ scale: [1, 1.6, 1], opacity: [0.3, 0, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeOut' }}
                    style={{ background: 'radial-gradient(ellipse, rgba(255,224,138,0.15), transparent)' }}
                  />
                )}
              </div>
              <div className="text-center">
                <h2 className="text-lg font-black uppercase tracking-wider" style={{ color: '#ffe08a' }}>
                  HỖ TRỢ SỰ KIỆN
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'rgba(255,224,138,0.5)' }}>
                  {hasError ? 'Gặp lỗi khi tải dữ liệu' : 'Đang tải dữ liệu...'}
                </p>
              </div>
            </div>

            {/* Steps */}
            <div className="w-full rounded-2xl p-5 space-y-3"
              style={{ background: 'rgba(20,42,82,0.6)', border: '1px solid rgba(255,224,138,0.2)', backdropFilter: 'blur(8px)' }}>
              {steps.map((step, i) => (
                <motion.div
                  key={step.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.06, duration: 0.3 }}
                  className="flex items-center gap-3"
                >
                  <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
                    {step.status === 'loading' && (
                      <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'rgba(255,224,138,0.6)' }} />
                    )}
                    {step.status === 'success' && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: 0.5 }}>
                        <CheckCircle2 className="w-4 h-4" style={{ color: '#34d399' }} />
                      </motion.div>
                    )}
                    {step.status === 'error' && (
                      <XCircle className="w-4 h-4" style={{ color: '#ef4444' }} />
                    )}
                    {step.status === 'pending' && (
                      <div className="w-4 h-4 rounded-full border-2" style={{ borderColor: 'rgba(255,224,138,0.2)' }} />
                    )}
                  </div>
                  <span className="text-sm font-medium" style={{
                    color: step.status === 'success' ? '#34d399'
                      : step.status === 'error' ? '#f87171'
                      : step.status === 'loading' ? '#ffe08a'
                      : 'rgba(255,224,138,0.35)',
                  }}>
                    {step.label}
                  </span>
                  {step.status === 'success' && (
                    <span className="ml-auto text-xs" style={{ color: 'rgba(52,211,153,0.5)' }}>✓</span>
                  )}
                </motion.div>
              ))}
            </div>

            {/* Progress bar */}
            {!hasError && (
              <div className="w-full">
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,224,138,0.1)' }}>
                  <motion.div
                    className="h-full rounded-full"
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    style={{ background: 'linear-gradient(90deg, #d4a843, #ffe08a)', boxShadow: '0 0 8px rgba(255,224,138,0.4)' }}
                  />
                </div>
                <p className="text-xs text-center mt-1.5" style={{ color: 'rgba(255,224,138,0.4)' }}>
                  {successCount}/{steps.length}
                </p>
              </div>
            )}

            {/* Error state */}
            {hasError && (
              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                className="w-full space-y-3"
              >
                <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg text-xs"
                  style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' }}>
                  <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  <span>Không thể tải một số dữ liệu. Vui lòng kiểm tra kết nối và thử lại.</span>
                </div>
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={runLoad}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all"
                  style={{
                    background: 'rgba(255,224,138,0.15)',
                    border: '2px solid rgba(255,224,138,0.5)',
                    color: '#ffe08a',
                  }}
                >
                  <RefreshCw className="w-4 h-4" />
                  Thử lại
                </motion.button>
              </motion.div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
