'use client';

import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bookmark, X, Users, DollarSign, Gift, Loader2, CheckCircle2, AlertCircle, History } from 'lucide-react';
import { useInvestmentStore } from '@/lib/investment-store';
import { LUCKY_DRAW_WINNERS_STORAGE_KEY, readSavedWinners } from '@/lib/excel-customers';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

function formatVND(v: number) {
  return new Intl.NumberFormat('vi-VN').format(v) + '₫';
}

export function SaveEventModal({ isOpen, onClose }: Props) {
  const store = useInvestmentStore();
  const stats = store.getStats();

  const savingRef = useRef(false);
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const effectiveName = name.trim() || store.eventInfo.name;

  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setError('');
    setIsSaving(true);
    try {
      const res = await fetch('/api/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: effectiveName, legacyWinners: readSavedWinners() }),
      });
      const data = await res.json<any>();
      if (res.ok && data.success) {
        try { localStorage.removeItem(LUCKY_DRAW_WINNERS_STORAGE_KEY); } catch {}
        void store.refreshCustomers();
        setSavedId(data.snapshot.id);
      } else {
        setError(data.error || 'Lỗi lưu sự kiện');
      }
    } catch {
      setError('Lỗi kết nối, vui lòng thử lại');
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleClose = () => {
    if (savingRef.current) return;
    setName('');
    setSavedId(null);
    setError('');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{ background: 'rgba(5,12,24,0.85)', backdropFilter: 'blur(4px)' }}
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0.2 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
            style={{
              background: 'linear-gradient(160deg, #142a52 0%, #1c3a6e 50%, #142a52 100%)',
              border: '2px solid rgba(255,224,138,0.5)',
              boxShadow: '0 0 60px rgba(0,0,0,0.5)',
            }}
          >
            {/* Header */}
            <div className="px-6 py-4 flex items-center justify-between"
              style={{ borderBottom: '1px solid rgba(255,224,138,0.15)' }}>
              <div className="flex items-center gap-2">
                <Bookmark className="w-5 h-5" style={{ color: '#ffe08a' }} />
                <h2 className="font-black text-base uppercase tracking-wide" style={{ color: '#ffe08a' }}>
                  {savedId ? 'Đã lưu sự kiện' : 'Lưu / Kết thúc sự kiện'}
                </h2>
              </div>
              <button onClick={handleClose} className="p-1.5 rounded-lg transition-colors"
                style={{ color: 'rgba(255,224,138,0.5)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4">
              {savedId ? (
                /* Success state */
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                  <div className="flex flex-col items-center gap-3 py-4">
                    <motion.div
                      initial={{ scale: 0 }} animate={{ scale: 1 }}
                      transition={{ type: 'spring', bounce: 0.5, delay: 0.1 }}
                    >
                      <CheckCircle2 className="w-12 h-12" style={{ color: '#34d399' }} />
                    </motion.div>
                    <div className="text-center">
                      <p className="font-bold text-base" style={{ color: '#34d399' }}>Lưu thành công!</p>
                      <p className="text-sm mt-1" style={{ color: 'rgba(255,224,138,0.6)' }}>
                        Sự kiện <span style={{ color: '#ffe08a' }}>&ldquo;{effectiveName}&rdquo;</span> đã được lưu vào lịch sử.
                        Danh sách khách hàng và kết quả quay số đã được lưu cùng sự kiện. Danh sách hiện tại và kết quả quay số đã được đặt lại để chuẩn bị sự kiện mới.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleClose}
                      className="flex-1 py-2.5 rounded-xl font-bold text-sm transition-all"
                      style={{ background: 'rgba(255,224,138,0.1)', border: '1px solid rgba(255,224,138,0.25)', color: 'rgba(255,224,138,0.7)' }}>
                      Đóng
                    </button>
                    <a href="/history" className="flex-1" onClick={handleClose}>
                      <button className="w-full py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-1.5"
                        style={{ background: 'rgba(52,211,153,0.2)', border: '1px solid rgba(52,211,153,0.4)', color: '#34d399' }}>
                        <History className="w-4 h-4" /> Xem lịch sử
                      </button>
                    </a>
                  </div>
                </motion.div>
              ) : (
                /* Confirm state */
                <>
                  {/* Summary stats */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { icon: Users, label: 'Khách hàng', value: `${stats.totalCustomers} KH`, color: '#ffe08a' },
                      { icon: DollarSign, label: 'Tổng phí', value: `${stats.totalFee}tr`, color: '#34d399' },
                      { icon: Gift, label: 'Tổng quà', value: formatVND(stats.totalGiftValue), color: '#ffe08a' },
                    ].map(({ icon: Icon, label, value, color }) => (
                      <div key={label} className="flex flex-col items-center gap-1 p-2.5 rounded-xl"
                        style={{ background: 'rgba(10,22,45,0.6)', border: '1px solid rgba(255,224,138,0.2)' }}>
                        <Icon className="w-4 h-4" style={{ color }} />
                        <span className="text-xs font-bold" style={{ color }}>{value}</span>
                        <span className="text-[10px]" style={{ color: 'rgba(255,224,138,0.4)' }}>{label}</span>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'rgba(255,224,138,0.7)' }}>
                    Lưu cả danh sách khách hàng và kết quả quay số vào lịch sử, sau đó làm trống danh sách và đặt lại kết quả quay cho sự kiện mới.
                  </p>
                  {/* Custom name */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'rgba(255,224,138,0.6)' }}>
                      Tên bản lưu
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={e => { setName(e.target.value); setError(''); }}
                      placeholder={store.eventInfo.name}
                      maxLength={80}
                      className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                      style={{
                        background: 'rgba(10,22,45,0.8)',
                        border: '1px solid rgba(255,224,138,0.3)',
                        color: '#ffe08a',
                      }}
                    />
                    <p className="text-xs" style={{ color: 'rgba(255,224,138,0.35)' }}>
                      Để trống sẽ dùng tên sự kiện hiện tại
                    </p>
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
                      style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />{error}
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button onClick={handleClose}
                      className="flex-1 py-2.5 rounded-xl font-bold text-sm transition-all"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.4)' }}>
                      Hủy
                    </button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleSave}
                      disabled={isSaving}
                      className="flex-[2] py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                      style={{
                        background: isSaving ? 'rgba(255,224,138,0.1)' : 'linear-gradient(135deg, rgba(255,224,138,0.2), rgba(232,184,74,0.3))',
                        border: '2px solid rgba(255,224,138,0.55)',
                        color: isSaving ? 'rgba(255,224,138,0.4)' : '#ffe08a',
                      }}>
                      {isSaving
                        ? <><Loader2 className="w-4 h-4 animate-spin" /> Đang lưu...</>
                        : <><Bookmark className="w-4 h-4" /> Lưu sự kiện</>}
                    </motion.button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

