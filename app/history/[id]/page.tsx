'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Users, DollarSign, Gift, Clock, Search, FileDown,
  RotateCcw, Loader2, AlertCircle, CheckCircle2, X, Trash2,
  Check, History, Trophy,
} from 'lucide-react';
import { buildFullCustomerExportWorkbook } from '@/lib/excel-customers';
import * as XLSX from 'xlsx';

interface SnapCustomer {
  id: string; name: string; advisor: string;
  investmentFee: number; gift: string; gift2?: string; giftValue: number;
  status: string; note: string; createdAt: string;
}

interface SnapWinner {
  id: string; customerName: string; advisor: string;
  prizeName: string; gift: string; drawMode?: string; createdAt?: string;
}

interface Snapshot {
  id: string; name: string; date: string; location: string;
  savedAt: string; totalCustomers: number; totalFee: number; totalGiftValue: number;
  customers: SnapCustomer[];
  winners?: SnapWinner[];
}

function formatVND(v: number) {
  return new Intl.NumberFormat('vi-VN').format(v) + '₫';
}
function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}
function titleCase(s: string) {
  return s.split(/\s+/).map(w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w).join(' ');
}

const STATUS_COLOR: Record<string, string> = {
  'Đã nhận quà': '#34d399',
  'Chưa nhận quà': '#ffe08a',
  'Không nhận quà': '#ef4444',
};

export default function SnapshotDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Restore modal
  const [showRestore, setShowRestore] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState('');

  const [notification, setNotification] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const notify = (type: 'success' | 'error', text: string) => {
    setNotification({ type, text });
    setTimeout(() => setNotification(null), 3000);
  };

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const res = await fetch(`/api/snapshots/${id}`);
        const data = await res.json<any>();
        if (data.success) setSnapshot(data.snapshot);
        else setError(data.error || 'Không tìm thấy sự kiện');
      } catch { setError('Lỗi kết nối'); }
      finally { setIsLoading(false); }
    })();
  }, [id]);

  const filtered = snapshot?.customers.filter(c => {
    if (!search) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.advisor.toLowerCase().includes(q);
  }) ?? [];

  const handleExport = () => {
    if (!snapshot) return;
    const rows = snapshot.customers.map(c => ({
      name: titleCase(c.name), advisor: titleCase(c.advisor),
      investmentFee: c.investmentFee, giftName: c.gift, giftName2: c.gift2 || '', giftValue: c.giftValue,
      status: c.status, note: c.note,
    }));
    const winnerRows = (snapshot.winners || []).map(w => ({
      customerName: titleCase(w.customerName),
      advisor: titleCase(w.advisor || ''),
      prizeName: w.prizeName,
      gift: w.gift,
    }));
    const wb = buildFullCustomerExportWorkbook(rows, winnerRows, {
      name: snapshot.name,
      date: snapshot.date,
      location: snapshot.location,
    });
    XLSX.writeFile(wb, `${snapshot.name.replace(/\s+/g, '-')}.xlsx`);
  };

  const handleRestore = async () => {
    setRestoreError('');
    setIsRestoring(true);
    try {
      const res = await fetch(`/api/snapshots/${id}/restore`, { method: 'POST' });
      const data = await res.json<any>();
      if (data.success) {
        setShowRestore(false);
        notify('success', `Đã khôi phục ${data.restored} khách hàng vào danh sách hiện tại`);
      } else { setRestoreError(data.error || 'Lỗi khôi phục'); }
    } catch { setRestoreError('Lỗi kết nối'); }
    finally { setIsRestoring(false); }
  };

  if (isLoading) return (
    <div className="min-h-screen flex items-center justify-center"
      style={{ background: 'radial-gradient(ellipse at 30% 10%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}>
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: 'rgba(255,224,138,0.5)' }} />
        <p className="text-sm" style={{ color: 'rgba(255,224,138,0.5)' }}>Đang tải...</p>
      </div>
    </div>
  );

  if (error || !snapshot) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6"
      style={{ background: 'radial-gradient(ellipse at 30% 10%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}>
      <AlertCircle className="w-10 h-10" style={{ color: '#ef4444' }} />
      <p style={{ color: '#f87171' }}>{error || 'Không tìm thấy sự kiện'}</p>
      <a href="/history">
        <button className="px-4 py-2 rounded-lg text-sm font-semibold"
          style={{ background: 'rgba(255,224,138,0.1)', border: '1px solid rgba(255,224,138,0.3)', color: '#ffe08a' }}>
          Quay lại lịch sử
        </button>
      </a>
    </div>
  );

  const countByStatus = {
    received: snapshot.customers.filter(c => c.status === 'Đã nhận quà').length,
    pending: snapshot.customers.filter(c => c.status === 'Chưa nhận quà').length,
    declined: snapshot.customers.filter(c => c.status === 'Không nhận quà').length,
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
      <div className="flex-shrink-0 px-4 py-3"
        style={{ background: 'linear-gradient(135deg, #142a52, #1c3a6e)', borderBottom: '2px solid rgba(255,224,138,0.4)' }}>
        <div className="flex items-center gap-3 mb-1">
          <a href="/history">
            <motion.button whileTap={{ scale: 0.9 }} className="p-2 rounded-lg"
              style={{ background: 'rgba(255,224,138,0.1)' }}>
              <ArrowLeft className="w-5 h-5" style={{ color: '#ffe08a' }} />
            </motion.button>
          </a>
          <div className="flex-1 min-w-0">
            <h1 className="font-black text-base truncate" style={{ color: '#ffe08a' }}>{snapshot.name}</h1>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3 h-3" style={{ color: 'rgba(255,224,138,0.35)' }} />
              <span className="text-xs" style={{ color: 'rgba(255,224,138,0.35)' }}>{formatDate(snapshot.savedAt)}</span>
              {snapshot.location && <><span style={{ color: 'rgba(255,224,138,0.2)' }}>·</span><span className="text-xs truncate" style={{ color: 'rgba(255,224,138,0.35)' }}>{snapshot.location}</span></>}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-2 mt-2">
          <motion.button whileTap={{ scale: 0.95 }} onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold"
            style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.3)', color: '#34d399' }}>
            <FileDown className="w-3.5 h-3.5" /> Tải Excel
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => setShowRestore(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold"
            style={{ background: 'rgba(255,165,0,0.15)', border: '1px solid rgba(255,165,0,0.3)', color: '#fbbf24' }}>
            <RotateCcw className="w-3.5 h-3.5" /> Nạp lại danh sách
          </motion.button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex-shrink-0 grid grid-cols-3 gap-2 px-4 py-2"
        style={{ background: 'rgba(10,20,40,0.6)', borderBottom: '1px solid rgba(255,224,138,0.12)' }}>
        {[
          { icon: Users, label: 'Tổng KH', value: `${snapshot.totalCustomers}`, color: '#ffe08a' },
          { icon: DollarSign, label: 'Tổng phí', value: `${snapshot.totalFee}tr`, color: '#34d399' },
          { icon: Gift, label: 'Tổng quà', value: formatVND(snapshot.totalGiftValue), color: '#ffe08a' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
            style={{ background: 'rgba(20,42,82,0.6)', border: '1px solid rgba(255,224,138,0.15)' }}>
            <Icon className="w-3.5 h-3.5 flex-shrink-0" style={{ color }} />
            <div className="min-w-0">
              <p className="text-xs font-black truncate" style={{ color }}>{value}</p>
              <p className="text-[9px]" style={{ color: 'rgba(255,224,138,0.4)' }}>{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Status breakdown */}
      <div className="flex-shrink-0 grid grid-cols-3 gap-2 px-4 py-1.5"
        style={{ background: 'rgba(8,16,32,0.5)', borderBottom: '1px solid rgba(255,224,138,0.08)' }}>
        {[
          { label: 'Chưa nhận', count: countByStatus.pending, color: '#fcd34d', bg: 'rgba(180,83,9,0.1)' },
          { label: 'Đã nhận', count: countByStatus.received, color: '#34d399', bg: 'rgba(16,185,129,0.1)' },
          { label: 'Không nhận', count: countByStatus.declined, color: '#f87171', bg: 'rgba(239,68,68,0.1)' },
        ].map(({ label, count, color, bg }) => (
          <div key={label} className="flex items-center justify-center gap-1.5 px-2 py-1 rounded-lg" style={{ background: bg }}>
            <span className="text-[10px] font-semibold" style={{ color: `${color}99` }}>{label}</span>
            <span className="text-xs font-black" style={{ color }}>{count}</span>
          </div>
        ))}
      </div>

      {(snapshot.winners?.length || 0) > 0 && (
        <div className="flex-shrink-0 px-4 py-2" style={{ background: 'rgba(8,16,32,0.62)', borderBottom: '1px solid rgba(255,224,138,0.10)' }}>
          <div className="max-w-2xl mx-auto rounded-xl p-2.5" style={{ background: 'rgba(245,216,112,0.07)', border: '1px solid rgba(245,216,112,0.22)' }}>
            <div className="mb-2 flex items-center gap-2">
              <Trophy className="w-4 h-4" style={{ color: '#ffe08a' }} />
              <span className="text-xs font-black uppercase" style={{ color: '#ffe08a' }}>Khách hàng trúng giải ({snapshot.winners!.length})</span>
            </div>
            <div className="grid gap-1.5 md:grid-cols-2">
              {snapshot.winners!.map((winner, index) => (
                <div key={`${winner.id}-${index}`} className="rounded-lg px-2.5 py-2 text-xs" style={{ background: 'rgba(20,42,82,0.55)', border: '1px solid rgba(255,224,138,0.12)' }}>
                  <div className="flex items-center gap-2">
                    <span className="font-black" style={{ color: '#ffe08a' }}>#{index + 1}</span>
                    <span className="font-bold" style={{ color: '#f8fafc' }}>{titleCase(winner.customerName)}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5" style={{ color: 'rgba(255,224,138,0.55)' }}>
                    {winner.advisor && <span>TVV: {titleCase(winner.advisor)}</span>}
                    <span style={{ color: '#34d399' }}>{winner.prizeName}{winner.gift ? ` · ${winner.gift}` : ''}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="flex-shrink-0 px-4 py-2" style={{ background: 'rgba(10,20,40,0.5)', borderBottom: '1px solid rgba(255,224,138,0.1)' }}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'rgba(255,224,138,0.4)' }} />
          <input type="text" placeholder={`Tìm trong ${snapshot.totalCustomers} khách hàng...`}
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl text-sm outline-none"
            style={{ background: 'rgba(20,42,82,0.8)', border: '1px solid rgba(255,224,138,0.25)', color: '#ffe08a' }} />
        </div>
      </div>

      {/* Customer list */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-2">
            <Users className="w-8 h-8" style={{ color: 'rgba(255,224,138,0.2)' }} />
            <p className="text-sm" style={{ color: 'rgba(255,224,138,0.4)' }}>Không tìm thấy khách hàng</p>
          </div>
        ) : (
          <div className="space-y-2 max-w-2xl mx-auto">
            {/* Desktop table */}
            <div className="hidden md:block rounded-xl overflow-hidden"
              style={{ background: 'rgba(20,42,82,0.7)', border: '1px solid rgba(255,224,138,0.2)' }}>
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'rgba(20,42,82,0.9)', borderBottom: '1px solid rgba(255,224,138,0.2)' }}>
                    {['#', 'Tên', 'TVV', 'Phí', 'Quà', 'Trạng thái', 'Ghi chú'].map(h => (
                      <th key={h} className="py-2.5 px-3 text-left text-xs font-bold uppercase tracking-wide"
                        style={{ color: 'rgba(255,224,138,0.7)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((c, i) => (
                    <tr key={c.id} style={{ borderBottom: '1px solid rgba(255,224,138,0.08)', background: i % 2 === 0 ? 'rgba(10,25,50,0.2)' : 'transparent' }}>
                      <td className="py-2 px-3 text-xs font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>{i + 1}</td>
                      <td className="py-2 px-3 font-semibold" style={{ color: '#ffe08a' }}>{titleCase(c.name)}</td>
                      <td className="py-2 px-3 text-sm" style={{ color: 'rgba(255,224,138,0.7)' }}>{titleCase(c.advisor) || '—'}</td>
                      <td className="py-2 px-3 text-sm font-bold whitespace-nowrap" style={{ color: '#34d399' }}>{c.investmentFee}tr</td>
                      <td className="py-2 px-3 text-sm" style={{ color: '#34d399' }}>{c.gift || '—'}</td>
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-semibold"
                          style={{ background: `${STATUS_COLOR[c.status] || '#ffe08a'}18`, color: STATUS_COLOR[c.status] || '#ffe08a' }}>
                          {c.status === 'Đã nhận quà' && <Check className="w-3 h-3" />}
                          {c.status.replace(' nhận quà', '')}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-xs" style={{ color: 'rgba(255,224,138,0.45)' }}>{c.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden space-y-2">
              {filtered.map((c, i) => (
                <div key={c.id} className="rounded-xl p-3 space-y-2"
                  style={{ background: 'rgba(20,42,82,0.7)', border: '1px solid rgba(255,224,138,0.2)' }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs px-1.5 py-0.5 rounded-full font-bold"
                        style={{ background: 'rgba(255,224,138,0.1)', color: 'rgba(255,224,138,0.6)' }}>#{i + 1}</span>
                      <span className="font-bold text-sm" style={{ color: '#ffe08a' }}>{titleCase(c.name)}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-semibold"
                      style={{ background: `${STATUS_COLOR[c.status] || '#ffe08a'}18`, color: STATUS_COLOR[c.status] || '#ffe08a' }}>
                      {c.status.replace(' nhận quà', '')}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <div><span style={{ color: 'rgba(255,224,138,0.45)' }}>TVV: </span><span style={{ color: 'rgba(255,224,138,0.75)' }}>{titleCase(c.advisor) || '—'}</span></div>
                    <div><span style={{ color: 'rgba(255,224,138,0.45)' }}>Phí: </span><span className="font-bold" style={{ color: '#34d399' }}>{c.investmentFee}tr</span></div>
                    <div className="col-span-2"><span style={{ color: 'rgba(255,224,138,0.45)' }}>Quà: </span><span style={{ color: '#34d399' }}>{c.gift || '—'}</span></div>
                    {c.note && <div className="col-span-2"><span style={{ color: 'rgba(255,224,138,0.45)' }}>GN: </span><span style={{ color: 'rgba(255,224,138,0.6)' }}>{c.note}</span></div>}
                  </div>
                </div>
              ))}
            </div>

            {search && filtered.length > 0 && (
              <p className="text-center text-xs py-2" style={{ color: 'rgba(255,224,138,0.3)' }}>
                Hiển thị {filtered.length}/{snapshot.totalCustomers} khách hàng
              </p>
            )}
          </div>
        )}
      </div>

      {/* Restore confirmation modal */}
      <AnimatePresence>
        {showRestore && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4"
            style={{ background: 'rgba(5,12,24,0.85)', backdropFilter: 'blur(4px)' }}
            onClick={() => { setShowRestore(false); setRestoreError(''); }}>
            <motion.div initial={{ scale: 0.94, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.94 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl overflow-hidden"
              style={{ background: 'linear-gradient(160deg, #142a52, #1c3a6e)', border: '2px solid rgba(255,165,0,0.4)' }}>
              <div className="px-6 py-4 flex items-center justify-between"
                style={{ borderBottom: '1px solid rgba(255,165,0,0.15)' }}>
                <div className="flex items-center gap-2">
                  <RotateCcw className="w-5 h-5" style={{ color: '#fbbf24' }} />
                  <h3 className="font-bold" style={{ color: '#ffe08a' }}>Nạp lại danh sách</h3>
                </div>
                <button onClick={() => { setShowRestore(false); setRestoreError(''); }} style={{ color: 'rgba(255,224,138,0.4)' }}>
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-6 py-5 space-y-4">
                <div className="px-3 py-3 rounded-xl text-sm space-y-1"
                  style={{ background: 'rgba(255,165,0,0.08)', border: '1px solid rgba(255,165,0,0.25)', color: '#fbbf24' }}>
                  <p className="font-bold">⚠️ Cảnh báo quan trọng</p>
                  <p className="text-xs leading-relaxed" style={{ color: 'rgba(255,165,0,0.75)' }}>
                    Hành động này sẽ <strong>xóa toàn bộ danh sách khách hàng đang có</strong> và thay thế bằng {snapshot.totalCustomers} khách hàng từ bản lưu <strong>&ldquo;{snapshot.name}&rdquo;</strong>. Dữ liệu hiện tại sẽ mất nếu chưa được lưu sự kiện.
                  </p>
                </div>
                {restoreError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
                    style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />{restoreError}
                  </div>
                )}
                <div className="flex gap-2">
                  <button onClick={() => { setShowRestore(false); setRestoreError(''); }}
                    className="flex-1 py-2.5 rounded-xl font-bold text-sm"
                    style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.4)' }}>
                    Hủy
                  </button>
                  <motion.button whileTap={{ scale: 0.97 }} onClick={handleRestore} disabled={isRestoring}
                    className="flex-[2] py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                    style={{ background: 'rgba(255,165,0,0.2)', border: '2px solid rgba(255,165,0,0.45)', color: '#fbbf24' }}>
                    {isRestoring
                      ? <><Loader2 className="w-4 h-4 animate-spin" />Đang nạp...</>
                      : <><RotateCcw className="w-4 h-4" />Xác nhận nạp lại</>}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
