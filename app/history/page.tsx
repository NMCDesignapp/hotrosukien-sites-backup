'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, History, Users, DollarSign, Gift, Clock, Loader2,
  Trash2, Pencil, AlertCircle, CheckCircle2, X, ChevronRight,
} from 'lucide-react';

interface Snapshot {
  id: string;
  name: string;
  date: string;
  location: string;
  savedAt: string;
  totalCustomers: number;
  totalFee: number;
  totalGiftValue: number;
}

function formatVND(v: number) {
  if (v >= 1e9) return (v / 1e9).toFixed(1).replace(/\.0$/, '') + ' tỷ';
  if (v >= 1e6) return new Intl.NumberFormat('vi-VN').format(Math.round(v / 1e6)) + ' tr';
  return new Intl.NumberFormat('vi-VN').format(v) + '₫';
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

export default function HistoryPage() {
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  // Rename modal
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameName, setRenameName] = useState('');
  const [isSavingRename, setIsSavingRename] = useState(false);

  // Delete confirm
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const notify = (type: 'success' | 'error', text: string) => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 3000);
  };

  const load = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetch('/api/snapshots');
      const data = await res.json<any>();
      if (data.success) setSnapshots(data.snapshots);
      else setError(data.error || 'Lỗi tải danh sách');
    } catch { setError('Lỗi kết nối'); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleRename = async () => {
    if (!renameId || !renameName.trim()) return;
    setIsSavingRename(true);
    try {
      const res = await fetch(`/api/snapshots/${renameId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: renameName.trim() }),
      });
      const data = await res.json<any>();
      if (data.success) {
        setSnapshots(prev => prev.map(s => s.id === renameId ? { ...s, name: renameName.trim() } : s));
        setRenameId(null);
        notify('success', 'Đổi tên thành công');
      } else { notify('error', data.error || 'Lỗi đổi tên'); }
    } catch { notify('error', 'Lỗi kết nối'); }
    finally { setIsSavingRename(false); }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/snapshots/${deleteId}`, { method: 'DELETE' });
      const data = await res.json<any>();
      if (data.success) {
        setSnapshots(prev => prev.filter(s => s.id !== deleteId));
        setDeleteId(null);
        notify('success', 'Đã xóa sự kiện');
      } else { notify('error', data.error || 'Lỗi xóa'); }
    } catch { notify('error', 'Lỗi kết nối'); }
    finally { setIsDeleting(false); }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'radial-gradient(ellipse at 30% 10%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}>
      {/* Toast */}
      <AnimatePresence>
        {notification && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg text-sm font-semibold"
            style={{ background: notification.type === 'success' ? 'rgba(16,185,129,0.9)' : 'rgba(239,68,68,0.9)', color: '#fff' }}>
            {notification.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {notification.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <div className="flex-shrink-0 px-4 py-3 flex items-center gap-3"
        style={{ background: 'linear-gradient(135deg, #142a52, #1c3a6e)', borderBottom: '2px solid rgba(255,224,138,0.4)' }}>
        <a href="/">
          <motion.button whileTap={{ scale: 0.9 }} className="p-2 rounded-lg touch-manipulation"
            style={{ background: 'rgba(255,224,138,0.1)' }}>
            <ArrowLeft className="w-5 h-5" style={{ color: '#ffe08a' }} />
          </motion.button>
        </a>
        <div className="flex items-center gap-2">
          <History className="w-5 h-5" style={{ color: '#ffe08a' }} />
          <div>
            <h1 className="text-base font-black uppercase tracking-wider" style={{ color: '#ffe08a' }}>Lịch sử Sự kiện</h1>
            <p className="text-[10px]" style={{ color: 'rgba(255,224,138,0.4)' }}>{snapshots.length} bản lưu</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'rgba(255,224,138,0.5)' }} />
            <p className="text-sm" style={{ color: 'rgba(255,224,138,0.5)' }}>Đang tải...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <AlertCircle className="w-8 h-8" style={{ color: '#ef4444' }} />
            <p className="text-sm" style={{ color: '#ef4444' }}>{error}</p>
            <button onClick={load} className="px-4 py-2 rounded-lg text-sm font-semibold"
              style={{ background: 'rgba(255,224,138,0.1)', border: '1px solid rgba(255,224,138,0.3)', color: '#ffe08a' }}>
              Thử lại
            </button>
          </div>
        ) : snapshots.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <History className="w-12 h-12" style={{ color: 'rgba(255,224,138,0.2)' }} />
            <p className="text-base font-bold" style={{ color: 'rgba(255,224,138,0.4)' }}>Chưa có bản lưu nào</p>
            <p className="text-sm" style={{ color: 'rgba(255,224,138,0.25)' }}>Bấm &ldquo;Lưu sự kiện&rdquo; trên trang chính để tạo bản lưu</p>
          </div>
        ) : (
          <div className="space-y-3 max-w-2xl mx-auto">
            {snapshots.map((snap, i) => (
              <motion.div
                key={snap.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="rounded-xl overflow-hidden"
                style={{ background: 'rgba(20,42,82,0.7)', border: '1px solid rgba(255,224,138,0.25)' }}
              >
                {/* Card header */}
                <a href={`/history/${snap.id}`}>
                  <div className="px-4 py-3.5 flex items-center gap-3 cursor-pointer hover:bg-white/5 transition-colors">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-base truncate" style={{ color: '#ffe08a' }}>{snap.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3 h-3 flex-shrink-0" style={{ color: 'rgba(255,224,138,0.35)' }} />
                        <span className="text-xs" style={{ color: 'rgba(255,224,138,0.35)' }}>{formatDate(snap.savedAt)}</span>
                        {snap.date && <><span style={{ color: 'rgba(255,224,138,0.2)' }}>·</span><span className="text-xs" style={{ color: 'rgba(255,224,138,0.35)' }}>{snap.date}</span></>}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: 'rgba(255,224,138,0.3)' }} />
                  </div>
                </a>

                {/* Stats row */}
                <div className="px-4 pb-3 flex items-center gap-4"
                  style={{ borderTop: '1px solid rgba(255,224,138,0.1)' }}>
                  <div className="flex items-center gap-1.5 pt-2">
                    <Users className="w-3.5 h-3.5" style={{ color: '#ffe08a' }} />
                    <span className="text-xs font-bold" style={{ color: '#ffe08a' }}>{snap.totalCustomers} KH</span>
                  </div>
                  <div className="flex items-center gap-1.5 pt-2">
                    <DollarSign className="w-3.5 h-3.5" style={{ color: '#34d399' }} />
                    <span className="text-xs font-bold" style={{ color: '#34d399' }}>{snap.totalFee}tr</span>
                  </div>
                  <div className="flex items-center gap-1.5 pt-2">
                    <Gift className="w-3.5 h-3.5" style={{ color: '#ffe08a' }} />
                    <span className="text-xs font-bold" style={{ color: '#ffe08a' }}>{formatVND(snap.totalGiftValue)}</span>
                  </div>
                  <div className="flex-1" />
                  {/* Actions */}
                  <div className="flex gap-1.5 pt-2">
                    <button onClick={() => { setRenameId(snap.id); setRenameName(snap.name); }}
                      className="p-1.5 rounded-lg touch-manipulation"
                      style={{ background: 'rgba(255,224,138,0.08)', color: 'rgba(255,224,138,0.5)' }}
                      title="Đổi tên">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setDeleteId(snap.id)}
                      className="p-1.5 rounded-lg touch-manipulation"
                      style={{ background: 'rgba(239,68,68,0.08)', color: 'rgba(239,68,68,0.5)' }}
                      title="Xóa">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      {/* Rename modal */}
      <AnimatePresence>
        {renameId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ background: 'rgba(5,12,24,0.8)', backdropFilter: 'blur(4px)' }}
            onClick={() => setRenameId(null)}>
            <motion.div initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl p-5 space-y-4"
              style={{ background: 'linear-gradient(160deg, #142a52, #1c3a6e)', border: '2px solid rgba(255,224,138,0.45)' }}>
              <div className="flex items-center justify-between">
                <h3 className="font-bold" style={{ color: '#ffe08a' }}>Đổi tên sự kiện</h3>
                <button onClick={() => setRenameId(null)} style={{ color: 'rgba(255,224,138,0.4)' }}><X className="w-4 h-4" /></button>
              </div>
              <input type="text" value={renameName} onChange={e => setRenameName(e.target.value)} maxLength={80} autoFocus
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ background: 'rgba(10,22,45,0.8)', border: '1px solid rgba(255,224,138,0.3)', color: '#ffe08a' }} />
              <div className="flex gap-2">
                <button onClick={() => setRenameId(null)} className="flex-1 py-2.5 rounded-xl font-bold text-sm"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.4)' }}>Hủy</button>
                <motion.button whileTap={{ scale: 0.97 }} onClick={handleRename} disabled={isSavingRename}
                  className="flex-[2] py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  style={{ background: 'rgba(255,224,138,0.15)', border: '2px solid rgba(255,224,138,0.5)', color: '#ffe08a' }}>
                  {isSavingRename ? <><Loader2 className="w-4 h-4 animate-spin" />Đang lưu...</> : 'Lưu'}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete confirm modal */}
      <AnimatePresence>
        {deleteId && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ background: 'rgba(5,12,24,0.8)', backdropFilter: 'blur(4px)' }}
            onClick={() => setDeleteId(null)}>
            <motion.div initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl p-5 space-y-4"
              style={{ background: 'linear-gradient(160deg, #142a52, #1c3a6e)', border: '2px solid rgba(239,68,68,0.4)' }}>
              <div className="flex flex-col items-center gap-3 text-center py-2">
                <Trash2 className="w-10 h-10" style={{ color: '#ef4444' }} />
                <h3 className="font-bold text-base" style={{ color: '#ffe08a' }}>Xóa sự kiện?</h3>
                <p className="text-sm" style={{ color: 'rgba(255,224,138,0.55)' }}>
                  Hành động này không thể hoàn tác. Toàn bộ dữ liệu khách hàng trong bản lưu này sẽ bị xóa vĩnh viễn.
                </p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 rounded-xl font-bold text-sm"
                  style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.4)' }}>Hủy</button>
                <motion.button whileTap={{ scale: 0.97 }} onClick={handleDelete} disabled={isDeleting}
                  className="flex-[2] py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                  style={{ background: 'rgba(239,68,68,0.2)', border: '2px solid rgba(239,68,68,0.5)', color: '#f87171' }}>
                  {isDeleting ? <><Loader2 className="w-4 h-4 animate-spin" />Đang xóa...</> : <><Trash2 className="w-4 h-4" />Xóa vĩnh viễn</>}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
