'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Plus, Trash2, Diamond, Gift, Pencil, Users, Image as ImageIcon, Upload, Bookmark, History, ShieldCheck, LogOut, Loader2 } from 'lucide-react';
import { useInvestmentStore, GiftTier } from '@/lib/investment-store';
import { SaveEventModal } from './SaveEventModal';
import { ChangePasswordModal } from './ChangePasswordModal';

// Resize + re-encode the uploaded image client-side before it's stored as a
// base64 string in the database — keeps the payload reasonable regardless of
// how large the original photo is.
function compressImage(file: File, maxDimension = 1920, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được ảnh'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const scale = maxDimension / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Không thể xử lý ảnh')); return; }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

interface TierFormData {
  minFee: string;
  maxFee: string;
  giftName: string;
  giftName2: string;
  giftValue: string;
}

interface DrawPrizeFormData {
  id?: string;
  name: string;
  quantity: string;
  gift: string;
}

export function SettingsModal({ remote = false, onSaved }: { remote?: boolean; onSaved?: () => void } = {}) {
  const router = useRouter();
  const store = useInvestmentStore();
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [loading, setLoading] = useState(false);
  const [recruitmentForm, setRecruitmentForm] = useState({ name: '', date: '', location: '', attendanceTitle: '' });
  const [luckyForm, setLuckyForm] = useState({ name: '', date: '', location: '' });
  useEffect(() => setMounted(true), []);
  const [showSaveEvent, setShowSaveEvent] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [eventForm, setEventForm] = useState<{
    name: string;
    date: string;
    location: string;
    bannerImage: string | null;
    bannerImage2: string | null;
  }>({
    name: '',
    date: '',
    location: '',
    bannerImage: null,
    bannerImage2: null,
  });
  const [uploadingBannerSlot, setUploadingBannerSlot] = useState<1 | 2 | null>(null);
  const [bannerError, setBannerError] = useState('');
  const bannerInputRef1 = useRef<HTMLInputElement>(null);
  const bannerInputRef2 = useRef<HTMLInputElement>(null);
  const [tiers, setTiers] = useState<TierFormData[]>([]);
  const [drawPrizes, setDrawPrizes] = useState<DrawPrizeFormData[]>([]);
  const [editCustomerId, setEditCustomerId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', advisor: '', investmentFee: '', note: '' });
  const settingsSnapshotRef = useRef('');

  useEffect(() => {
    if (!isOpen) return;

    const nextEventForm = {
      name: store.eventInfo.name,
      date: store.eventInfo.date,
      location: store.eventInfo.location,
      bannerImage: store.eventInfo.bannerImage ?? null,
      bannerImage2: store.eventInfo.bannerImage2 ?? null,
    };
    const nextTiers = store.giftTiers.map(t => ({
      minFee: String(t.minFee),
      maxFee: String(t.maxFee),
      giftName: t.giftName,
      giftName2: t.giftName2 || '',
      giftValue: String(t.giftValue),
    }));
    const nextDrawPrizes = store.drawPrizes.map(p => ({
      id: p.id,
      name: p.name,
      quantity: String(p.quantity),
      gift: p.gift || '',
    }));

    setLuckyForm({ name: store.luckyDrawEvent.name, date: store.luckyDrawEvent.date, location: store.luckyDrawEvent.location });
    setSaveError('');
    setEventForm(nextEventForm);
    setTiers(nextTiers);
    setDrawPrizes(nextDrawPrizes);
    settingsSnapshotRef.current = JSON.stringify({
      recruitmentForm,
      luckyForm: { name: store.luckyDrawEvent.name, date: store.luckyDrawEvent.date, location: store.luckyDrawEvent.location },
      eventForm: nextEventForm,
      tiers: nextTiers,
      drawPrizes: nextDrawPrizes,
    });
  // Snapshot only when opened; background refresh must not replace the draft.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const currentSettingsSnapshot = JSON.stringify({ recruitmentForm, luckyForm, eventForm, tiers, drawPrizes });
  const hasUnsavedChanges = isOpen && settingsSnapshotRef.current !== currentSettingsSnapshot;

  const addTier = () => {
    setTiers([...tiers, { minFee: '0', maxFee: '10', giftName: 'Quà mới', giftName2: '', giftValue: '500000' }]);
  };

  const addDrawPrize = () => {
    setDrawPrizes([...drawPrizes, { name: 'Giải mới', quantity: '1', gift: '' }]);
  };

  const removeDrawPrize = (idx: number) => {
    setDrawPrizes(drawPrizes.filter((_, i) => i !== idx));
  };

  const updateDrawPrize = (idx: number, field: keyof DrawPrizeFormData, value: string) => {
    const updated = [...drawPrizes];
    updated[idx] = { ...updated[idx], [field]: value };
    setDrawPrizes(updated);
  };

  const removeTier = (idx: number) => {
    setTiers(tiers.filter((_, i) => i !== idx));
  };

  const updateTier = (idx: number, field: keyof TierFormData, value: string) => {
    const updated = [...tiers];
    updated[idx] = { ...updated[idx], [field]: value };
    setTiers(updated);
  };

  const persistSettings = async () => {
    if (isSaving) return false;
    setIsSaving(true);
    setSaveError('');
    const original = JSON.parse(settingsSnapshotRef.current);
    try {
      const save = async (url: string, payload: unknown) => {
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
        const data = await response.json<any>();
        if (!response.ok || !data.success) throw new Error('Không lưu được cài đặt. Vui lòng thử lại.');
      };
      if (JSON.stringify(original.eventForm) !== JSON.stringify(eventForm)) {
        await save('/api/event-info', eventForm);
        original.eventForm = eventForm;
      }
      if (JSON.stringify(original.recruitmentForm) !== JSON.stringify(recruitmentForm)) {
        await save('/api/recruitment-settings', recruitmentForm);
        original.recruitmentForm = recruitmentForm;
      }
      if (JSON.stringify(original.luckyForm) !== JSON.stringify(luckyForm)) {
        await save('/api/lucky-draw-event', luckyForm);
        original.luckyForm = luckyForm;
      }
      if (JSON.stringify(original.tiers) !== JSON.stringify(tiers)) {
        const values = tiers.map(t => ({ minFee: Number(t.minFee), maxFee: Number(t.maxFee), giftName: t.giftName.trim(), giftName2: (t.giftName2 || '').trim(), giftValue: Number(t.giftValue) }));
        if (values.some(t => !t.giftName || !Number.isFinite(t.minFee) || !Number.isFinite(t.maxFee) || !Number.isFinite(t.giftValue) || t.minFee < 0 || t.maxFee < t.minFee || t.giftValue < 0)) throw new Error('Kiểm tra tên quà, khoảng phí và giá trị quà.');
        await save('/api/gift-tiers', { tiers: values });
        original.tiers = tiers;
      }
      if (JSON.stringify(original.drawPrizes) !== JSON.stringify(drawPrizes)) {
        const values = drawPrizes.map(p => ({ id: p.id, name: p.name.trim(), quantity: Number(p.quantity), gift: p.gift }));
        if (values.some(p => !p.name || !Number.isInteger(p.quantity) || p.quantity < 1)) throw new Error('Tên giải và số lượng nguyên dương là bắt buộc.');
        await save('/api/draw-prizes', { prizes: values });
        original.drawPrizes = drawPrizes;
      }
      await fetch('/api/commands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: 'REFRESH_DATA', payload: { scope: 'all' } }) });
      await store.loadAll({ silent: true });
      onSaved?.();
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Không lưu được cài đặt.');
      return false;
    } finally { settingsSnapshotRef.current = JSON.stringify(original); setIsSaving(false); }
  };

  const handleClose = async () => {
    if (isSaving || uploadingBannerSlot !== null) return;
    if (hasUnsavedChanges && !(await persistSettings())) return;
    setEditCustomerId(null);
    setIsOpen(false);
  };
  const openSaveEvent = async () => {
    if (isSaving || (hasUnsavedChanges && !(await persistSettings()))) return;
    setIsOpen(false);
    setShowSaveEvent(true);
  };
  const openHistory = async () => {
    if (isSaving || (hasUnsavedChanges && !(await persistSettings()))) return;
    setIsOpen(false);
    router.push('/history');
  };
  const openSettings = async () => {
    if (loading) return;
    setLoading(true); setSaveError('');
    try {
      const results = await Promise.all(['/api/event-info', '/api/gift-tiers', '/api/draw-prizes', '/api/lucky-draw-event', '/api/customers', '/api/recruitment-settings'].map(async url => {
        const response = await fetch(url, { cache: 'no-store' });
        const data = await response.json<any>();
        if (!response.ok || !data.success) throw new Error('Không tải được cài đặt. Kiểm tra kết nối rồi thử lại.');
        return data;
      }));
      useInvestmentStore.setState({ eventInfo: results[0].eventInfo, giftTiers: results[1].tiers, drawPrizes: results[2].prizes, luckyDrawEvent: results[3].eventInfo, customers: results[4].customers });
      setRecruitmentForm(results[5].settings);
      setIsOpen(true);
    } catch (error) { setSaveError(error instanceof Error ? error.message : 'Không tải được cài đặt.'); }
    finally { setLoading(false); }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch('/api/auth/logout', {method:'POST'});
    } finally {
      window.location.assign('/login');
    }
  };

  const startEditCustomer = (customerId: string) => {
    const c = store.customers.find(cu => cu.id === customerId);
    if (!c) return;
    setEditCustomerId(customerId);
    setEditForm({
      name: c.name,
      advisor: c.advisor,
      investmentFee: String(c.investmentFee),
      note: c.note,
    });
  };

  const saveEditCustomer = async () => {
    if (!editCustomerId) return;
    const c = store.customers.find(cu => cu.id === editCustomerId);
    if (!c) return;
    await store.saveCustomer({
      ...c,
      name: editForm.name.trim() || c.name,
      advisor: editForm.advisor.trim(),
      investmentFee: parseFloat(editForm.investmentFee) || c.investmentFee,
      note: editForm.note,
    });
    setEditCustomerId(null);
  };

  const handleDeleteCustomer = async (id: string) => {
    await store.deleteCustomer(id);
    if (editCustomerId === id) setEditCustomerId(null);
  };

  const inputStyle = {
    border: '1px solid rgba(212,168,67,0.25)',
    background: 'rgba(10,22,40,0.8)',
    color: '#f5d870',
  };

  const content = (
    <>
      <motion.button
        whileHover={{ scale: remote ? 1 : 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={openSettings}
        disabled={loading}
        className={remote ? "w-full flex items-center justify-center gap-2 rounded-xl py-3 font-bold" : "flex items-center justify-center rounded-full transition-all"}
        title="Cài đặt"
        style={{
          width: remote ? '100%' : '36px', minHeight: remote ? '48px' : '36px',
          border: '2px solid rgba(255,224,138,0.6)',
          background: 'rgba(20,42,82,0.8)',
          boxShadow: '0 0 8px rgba(255,224,138,0.15)',
        }}
      >
        <Settings className="w-4 h-4" style={{ color: '#ffe08a' }} />{remote && <span style={{ color: '#ffe08a' }}>{loading ? 'Đang tải...' : 'Tất cả cài đặt · Ảnh · Quà · Giải'}</span>}
      </motion.button>

      {saveError && !isOpen && <p role="alert" className="p-2 text-sm text-red-300">{saveError}</p>}
      {mounted && createPortal(<>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="event-settings-overlay fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-2 sm:p-4"
            onClick={handleClose}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: 'spring', duration: 0.4 }}
              className="event-settings-dialog min-w-0 rounded-2xl w-full max-w-lg max-h-[92dvh] overflow-auto shadow-2xl"
              style={{ background: '#0f2042', border: '2px solid rgba(212,168,67,0.4)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="relative overflow-hidden p-4" style={{ background: 'linear-gradient(135deg, #0a1628, #162d50)', borderBottom: '1px solid rgba(212,168,67,0.3)' }}>
                <div className="relative flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Diamond className="w-5 h-5" style={{ color: '#f5d870' }} />
                    <h2 className="text-xl font-bold" style={{ color: '#f5d870' }}>Cài đặt</h2>
                  </div>
                  <button
                    onClick={handleClose}
                    className="p-1 hover:bg-white/5 rounded-lg transition-colors"
                  >
                    <X className="w-6 h-6" style={{ color: '#d4a843' }} />
                  </button>
                </div>
              </div>

              <div className="p-3 sm:p-5 space-y-6">
                {saveError && <p role="alert" className="p-3 rounded-lg text-sm text-red-200 bg-red-950">{saveError}</p>}
                <section className="space-y-2">
                  <h3 className="font-bold text-amber-200">Sự kiện tuyển dụng</h3>
                  {(['name', 'date', 'location', 'attendanceTitle'] as const).map((key, index) => <label key={key} className="block text-sm text-amber-100">{['Tên sự kiện tuyển dụng', 'Ngày tổ chức', 'Địa điểm', 'Tiêu đề tham dự'][index]}<input className="block w-full min-w-0 rounded-lg p-2 mt-1" style={inputStyle} value={recruitmentForm[key]} onChange={e => setRecruitmentForm({ ...recruitmentForm, [key]: e.target.value })} /></label>)}
                </section>
                <section className="space-y-2">
                  <h3 className="font-bold text-amber-200">Thông tin màn hình quay số</h3>
                  {(['name', 'date', 'location'] as const).map((key, index) => <label key={key} className="block text-sm text-amber-100">{['Tên sự kiện quay số', 'Ngày tổ chức', 'Địa điểm'][index]}<input className="block w-full min-w-0 rounded-lg p-2 mt-1" style={inputStyle} value={luckyForm[key]} onChange={e => setLuckyForm({ ...luckyForm, [key]: e.target.value })} /></label>)}
                </section>
                {/* Event Info */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#d4a843' }} />
                    Thông tin sự kiện
                  </h3>
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-xs font-semibold mb-1 block" style={{ color: 'rgba(212,168,67,0.6)' }}>Tiêu đề chương trình</label>
                      <input
                        value={eventForm.name}
                        onChange={(e) => setEventForm({ ...eventForm, name: e.target.value })}
                        placeholder="Tiêu đề chương trình"
                        className="w-full p-2.5 rounded-lg outline-none transition-all"
                        style={inputStyle}
                      />
                    </div>
                    <input
                      value={eventForm.date}
                      onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                      placeholder="Ngày"
                      className="w-full p-2.5 rounded-lg outline-none transition-all"
                      style={inputStyle}
                    />
                    <input
                      value={eventForm.location}
                      onChange={(e) => setEventForm({ ...eventForm, location: e.target.value })}
                      placeholder="Địa điểm"
                      className="w-full p-2.5 rounded-lg outline-none transition-all"
                      style={inputStyle}
                    />
                  </div>
                </div>

                {/* Two full-screen popup images — controlled from the main screen or Remote header */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#60a5fa' }} />
                    Ảnh popup toàn màn hình
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {([1, 2] as const).map((slot) => {
                      const field = slot === 1 ? 'bannerImage' : 'bannerImage2';
                      const image = eventForm[field];
                      const inputRef = slot === 1 ? bannerInputRef1 : bannerInputRef2;
                      const isUploading = uploadingBannerSlot === slot;
                      return (
                        <div key={slot} className="p-3 rounded-xl space-y-2.5" style={{ background: 'rgba(10,22,40,0.5)', border: '1px solid rgba(96,165,250,0.24)' }}>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black uppercase tracking-wider" style={{ color: '#93c5fd' }}>Ảnh {slot}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: image ? 'rgba(16,185,129,0.14)' : 'rgba(148,163,184,0.1)', color: image ? '#34d399' : 'rgba(203,213,225,0.5)' }}>
                              {image ? 'Đã cài' : 'Chưa có'}
                            </span>
                          </div>
                          {image ? (
                            <div className="relative rounded-lg overflow-hidden" style={{ border: '1px solid rgba(96,165,250,0.35)' }}>
                              <img src={image} alt={`Xem trước ảnh popup ${slot}`} className="w-full h-36 object-contain" style={{ background: 'rgba(0,0,0,0.45)' }} />
                              <button
                                onClick={() => setEventForm((prev) => ({ ...prev, [field]: null }))}
                                className="absolute top-1.5 right-1.5 p-1.5 rounded-lg"
                                style={{ background: 'rgba(239,68,68,0.88)', color: '#fff' }}
                                title={`Xóa ảnh ${slot}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex h-36 flex-col items-center justify-center rounded-lg" style={{ background: 'rgba(96,165,250,0.06)', border: '1px dashed rgba(96,165,250,0.32)' }}>
                              <ImageIcon className="w-8 h-8 mb-1.5" style={{ color: 'rgba(96,165,250,0.52)' }} />
                              <p className="text-xs" style={{ color: 'rgba(147,197,253,0.68)' }}>Chưa tải ảnh {slot}</p>
                            </div>
                          )}
                          <input
                            ref={inputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const selectedFile = e.target.files?.[0];
                              e.target.value = '';
                              if (!selectedFile) return;
                              setBannerError('');
                              setUploadingBannerSlot(slot);
                              try {
                                const dataUrl = await compressImage(selectedFile);
                                setEventForm((prev) => ({ ...prev, [field]: dataUrl }));
                              } catch (err) {
                                setBannerError(err instanceof Error ? err.message : `Tải ảnh ${slot} thất bại`);
                              } finally {
                                setUploadingBannerSlot(null);
                              }
                            }}
                          />
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={uploadingBannerSlot !== null}
                            onClick={() => inputRef.current?.click()}
                            className="w-full py-2.5 rounded-lg font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5 disabled:opacity-60"
                            style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', color: '#eff6ff' }}
                          >
                            <Upload className="w-4 h-4" />
                            {isUploading ? 'Đang xử lý...' : image ? `Đổi ảnh ${slot}` : `Tải ảnh ${slot}`}
                          </motion.button>
                        </div>
                      );
                    })}
                  </div>
                  {bannerError && <p className="text-xs text-center mt-2" style={{ color: '#ef4444' }}>{bannerError}</p>}
                  <p className="text-[11px] text-center mt-2" style={{ color: 'rgba(212,168,67,0.42)' }}>
                    Hai ảnh sẽ hiển thị toàn màn hình và được bật/tắt riêng bằng các nút Ảnh 1, Ảnh 2 trên Remote.
                  </p>
                </div>

                {/* Gift Tiers */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#d4a843' }} />
                    Mức quà tặng (theo triệu)
                  </h3>
                  <div className="space-y-3">
                    {tiers.length === 0 && (
                      <p className="text-center py-4 rounded-lg" style={{ color: 'rgba(212,168,67,0.4)', background: 'rgba(10,22,40,0.5)' }}>
                        Chưa có cấu hình quà
                      </p>
                    )}
                    {tiers.map((tier, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="p-3 rounded-xl space-y-2"
                        style={{ background: 'rgba(10,22,40,0.5)', border: '1px solid rgba(212,168,67,0.15)' }}
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <input
                            type="number"
                            aria-label="Từ (triệu)"
                            placeholder="Từ (triệu)"
                            value={tier.minFee}
                            onChange={(e) => updateTier(idx, 'minFee', e.target.value)}
                            className="w-full min-w-0 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                          <input
                            type="number"
                            placeholder="Đến (triệu)"
                            value={tier.maxFee}
                            onChange={(e) => updateTier(idx, 'maxFee', e.target.value)}
                            className="w-full min-w-0 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                          <input
                            aria-label="Quà 1"
                            placeholder="Quà 1"
                            value={tier.giftName}
                            onChange={(e) => updateTier(idx, 'giftName', e.target.value)}
                            className="flex-1 min-w-0 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            aria-label="Quà 2"
                            placeholder="Quà 2 (không bắt buộc)"
                            value={tier.giftName2}
                            onChange={(e) => updateTier(idx, 'giftName2', e.target.value)}
                            className="flex-1 min-w-0 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                          <input
                            type="number"
                            placeholder="Giá trị VND"
                            value={tier.giftValue}
                            onChange={(e) => updateTier(idx, 'giftValue', e.target.value)}
                            className="flex-1 min-w-0 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => removeTier(idx)}
                            className="px-3 py-2 rounded-lg font-bold transition-colors shadow-sm"
                            style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={addTier}
                    className="w-full mt-3 py-2.5 rounded-lg font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5"
                    style={{ background: 'linear-gradient(135deg, #0d5a3f, #0a7a4a)', color: '#f5d870' }}
                  >
                    <Plus className="w-4 h-4" /> Thêm mức
                  </motion.button>
                </div>

                {/* Draw Prizes */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#10b981' }} />
                    Quà quay số (trang Quay Số)
                  </h3>
                  <p className="text-xs mb-2" style={{ color: 'rgba(212,168,67,0.35)' }}>Cài đặt riêng cho trang quay số, không liên quan quà tặng bên trang chính</p>
                  <div className="space-y-3">
                    {drawPrizes.length === 0 && (
                      <p className="text-center py-4 rounded-lg" style={{ color: 'rgba(13,90,63,0.6)', background: 'rgba(10,22,40,0.5)' }}>
                        Chưa có giải quay số
                      </p>
                    )}
                    {drawPrizes.map((prize, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="p-3 rounded-xl space-y-2"
                        style={{ background: 'rgba(10,22,40,0.5)', border: '1px solid rgba(13,90,63,0.2)' }}
                      >
                        <div className="flex gap-2">
                          <input
                            placeholder="Tên giải (VD: Giải nhất)"
                            value={prize.name}
                            onChange={(e) => updateDrawPrize(idx, 'name', e.target.value)}
                            className="flex-1 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                          <input
                            type="number"
                            placeholder="Số lượng"
                            value={prize.quantity}
                            onChange={(e) => updateDrawPrize(idx, 'quantity', e.target.value)}
                            className="w-20 p-2 rounded-lg outline-none transition-all text-sm"
                            style={inputStyle}
                          />
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => removeDrawPrize(idx)}
                            className="px-2 py-2 rounded-lg font-bold transition-colors shadow-sm"
                            style={{ background: 'rgba(239,68,68,0.2)', color: '#ef4444' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </motion.button>
                        </div>
                        <div className="flex items-center gap-2">
                          <Gift className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#10b981' }} />
                          <input
                            placeholder="Quà tặng (VD: Tivi, Vàng...)"
                            value={prize.gift}
                            onChange={(e) => updateDrawPrize(idx, 'gift', e.target.value)}
                            className="flex-1 p-2 rounded-lg outline-none transition-all text-sm"
                            style={{ border: '1px solid rgba(52,211,153,0.25)', background: 'rgba(10,22,40,0.8)', color: '#34d399' }}
                          />
                        </div>
                      </motion.div>
                    ))}
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={addDrawPrize}
                    className="w-full mt-3 py-2.5 rounded-lg font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-1.5"
                    style={{ background: 'linear-gradient(135deg, #0d5a3f, #0a7a4a)', color: '#f5d870' }}
                  >
                    <Plus className="w-4 h-4" /> Thêm giải
                  </motion.button>
                </div>

                {/* Customer List */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#f59e0b' }} />
                    Danh sách khách hàng ({store.customers.length})
                  </h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {store.customers.length === 0 && (
                      <p className="text-center py-4 rounded-lg" style={{ color: 'rgba(212,168,67,0.4)', background: 'rgba(10,22,40,0.5)' }}>
                        Chưa có khách hàng
                      </p>
                    )}
                    {store.customers.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl"
                        style={{ background: editCustomerId === c.id ? 'rgba(212,168,67,0.08)' : 'rgba(10,22,40,0.5)', border: editCustomerId === c.id ? '1px solid rgba(212,168,67,0.4)' : '1px solid rgba(212,168,67,0.1)' }}
                      >
                        {editCustomerId === c.id ? (
                          <div className="space-y-2">
                            <input
                              value={editForm.name}
                              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                              placeholder="Họ tên"
                              className="w-full p-2 rounded-lg outline-none text-sm"
                              style={inputStyle}
                            />
                            <div className="flex gap-2">
                              <input
                                value={editForm.advisor}
                                onChange={(e) => setEditForm({ ...editForm, advisor: e.target.value })}
                                placeholder="TVV"
                                className="flex-1 p-2 rounded-lg outline-none text-sm"
                                style={inputStyle}
                              />
                              <input
                                type="number"
                                value={editForm.investmentFee}
                                onChange={(e) => setEditForm({ ...editForm, investmentFee: e.target.value })}
                                placeholder="Phí (tr)"
                                className="w-24 p-2 rounded-lg outline-none text-sm"
                                style={inputStyle}
                              />
                            </div>
                            <input
                              value={editForm.note}
                              onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                              placeholder="Ghi chú"
                              className="w-full p-2 rounded-lg outline-none text-sm"
                              style={inputStyle}
                            />
                            <div className="flex gap-2 pt-1">
                              <button
                                onClick={() => setEditCustomerId(null)}
                                className="flex-1 py-1.5 rounded-lg text-sm font-semibold"
                                style={{ background: 'rgba(212,168,67,0.08)', color: 'rgba(212,168,67,0.5)' }}
                              >
                                Hủy
                              </button>
                              <button
                                onClick={saveEditCustomer}
                                className="flex-1 py-1.5 rounded-lg text-sm font-bold"
                                style={{ background: 'linear-gradient(135deg, #0d5a3f, #0a7a4a)', color: '#f5d870' }}
                              >
                                Lưu
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="font-bold text-sm truncate" style={{ color: '#f5d870' }}>{c.name}</div>
                              <div className="text-xs truncate" style={{ color: 'rgba(212,168,67,0.5)' }}>
                                {c.advisor && `${c.advisor} • `}{c.investmentFee}tr • {c.gift || '—'}
                              </div>
                            </div>
                            <div className="flex gap-1 flex-shrink-0">
                              <button
                                onClick={() => startEditCustomer(c.id)}
                                className="p-1.5 rounded-lg transition-colors"
                                style={{ background: 'rgba(212,168,67,0.1)', color: '#d4a843' }}
                                title="Sửa"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteCustomer(c.id)}
                                className="p-1.5 rounded-lg transition-colors"
                                style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Event archive */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#34d399' }} />
                    Lưu trữ sự kiện
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={openSaveEvent}
                      className="py-2.5 px-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2"
                      style={{ background: 'rgba(52,211,153,0.14)', border: '1px solid rgba(52,211,153,0.35)', color: '#34d399' }}
                    >
                      <Bookmark className="w-4 h-4" /> Lưu sự kiện hiện tại
                    </button>
                    <button
                      onClick={openHistory}
                      className="py-2.5 px-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2"
                      style={{ background: 'rgba(96,165,250,0.14)', border: '1px solid rgba(96,165,250,0.35)', color: '#93c5fd' }}
                    >
                      <History className="w-4 h-4" /> Xem lịch sử sự kiện
                    </button>
                  </div>
                  <p className="text-[11px] mt-2 leading-relaxed" style={{ color: 'rgba(212,168,67,0.4)' }}>
                    Mỗi bản lưu giữ danh sách khách hàng và kết quả quay số để xem lại hoặc tải Excel. Lưu xong sẽ đặt lại dữ liệu hiện tại cho sự kiện mới.
                  </p>
                </div>

                {/* Security */}
                <div>
                  <h3 className="font-bold mb-3 flex items-center gap-2" style={{ color: '#d4a843' }}>
                    <span className="w-1.5 h-5 rounded-full" style={{ background: '#a78bfa' }} />
                    Bảo mật
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      onClick={async () => { if (isSaving || (hasUnsavedChanges && !(await persistSettings()))) return; setIsOpen(false); setShowChangePassword(true); }}
                      className="py-2.5 px-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2"
                      style={{ background: 'rgba(167,139,250,0.14)', border: '1px solid rgba(167,139,250,0.35)', color: '#c4b5fd' }}
                    >
                      <ShieldCheck className="w-4 h-4" /> Đổi mật khẩu
                    </button>
                    <button
                      onClick={handleLogout}
                      disabled={isLoggingOut}
                      className="py-2.5 px-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                      style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}
                    >
                      {isLoggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                      {isLoggingOut ? 'Đang đăng xuất...' : 'Đăng xuất'}
                    </button>
                  </div>
                </div>

                <button
                  onClick={handleClose}
                  disabled={isSaving || uploadingBannerSlot !== null}
                  className="w-full py-3 rounded-lg font-black transition-all mt-2 disabled:cursor-not-allowed"
                  style={hasUnsavedChanges ? {
                    background: 'linear-gradient(135deg, #f5d870 0%, #d4a843 58%, #b7791f 100%)',
                    color: '#091a33',
                    border: '1px solid rgba(255,224,138,0.92)',
                    boxShadow: '0 8px 22px rgba(212,168,67,0.22), inset 0 1px 0 rgba(255,255,255,0.34)',
                  } : {
                    background: 'rgba(212,168,67,0.10)',
                    color: 'rgba(245,216,112,0.78)',
                    border: '1px solid rgba(212,168,67,0.28)',
                    boxShadow: 'none',
                  }}
                >
                  {isSaving
                    ? 'Đang lưu...'
                    : hasUnsavedChanges
                      ? 'Lưu thay đổi & Đóng'
                      : 'Đóng'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <SaveEventModal isOpen={showSaveEvent} onClose={() => setShowSaveEvent(false)} />
      <ChangePasswordModal isOpen={showChangePassword} onClose={() => setShowChangePassword(false)} />
      </>, document.body)}
      <style>{`
        .event-settings-overlay { position: fixed !important; inset: 0 !important; z-index: 100 !important; }
        .event-settings-dialog, .event-settings-dialog * { box-sizing: border-box; min-width: 0; }
        .event-settings-dialog input, .event-settings-dialog select, .event-settings-dialog textarea { max-width: 100%; }
        .event-settings-dialog { overflow-wrap: anywhere; }
        @media (max-width: 420px) { .event-settings-dialog .grid-cols-4 { grid-template-columns: repeat(2,minmax(0,1fr)); } }
      `}</style>
    </>
  );
  return content;
}


