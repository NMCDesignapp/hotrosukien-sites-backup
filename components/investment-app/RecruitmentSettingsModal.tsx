'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, MapPin, Save, Settings, Tag, Users, X } from 'lucide-react';

interface RecruitmentSettings {
  name: string;
  date: string;
  location: string;
  attendanceTitle: string;
}

const DEFAULT_SETTINGS: RecruitmentSettings = {
  name: 'SỰ KIỆN TUYỂN DỤNG',
  date: '',
  location: '',
  attendanceTitle: 'Tham dự BVLN tháng 8',
};

export function RecruitmentSettingsModal() {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<RecruitmentSettings>(DEFAULT_SETTINGS);
  const [message, setMessage] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try {
      const response = await fetch('/api/recruitment-settings', { cache: 'no-store' });
      const data = await response.json<any>();
      if (data.success && data.settings) setSettings(data.settings);
    } catch {
      setMessage('Không thể tải cài đặt tuyển dụng.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void loadSettings();
  }, [open, loadSettings]);

  const save = async () => {
    if (!settings.name.trim()) {
      setMessage('Vui lòng nhập tên sự kiện.');
      return;
    }
    if (!settings.attendanceTitle.trim()) {
      setMessage('Vui lòng nhập tiêu đề cột tham dự.');
      return;
    }

    setSaving(true);
    setMessage('');
    try {
      const response = await fetch('/api/recruitment-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      const data = await response.json<any>();
      if (!data.success) {
        setMessage(data.error || 'Không thể lưu cài đặt.');
        return;
      }
      setSettings(data.settings);
      window.dispatchEvent(new CustomEvent('recruitment-settings-updated', { detail: data.settings }));
      setMessage('Đã lưu cài đặt.');
      setTimeout(() => setOpen(false), 450);
    } catch {
      setMessage('Lỗi kết nối khi lưu cài đặt.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={() => setOpen(true)}
        className="flex items-center justify-center rounded-full transition-all"
        style={{
          width: '36px',
          height: '36px',
          border: '2px solid rgba(245,216,112,0.65)',
          background: 'rgba(7,20,48,0.88)',
          boxShadow: '0 0 10px rgba(212,168,67,0.18), inset 0 1px 0 rgba(255,255,255,0.08)',
        }}
        title="Cài đặt sự kiện tuyển dụng"
        aria-label="Cài đặt sự kiện tuyển dụng"
      >
        <Settings className="h-4 w-4" style={{ color: '#f5d870' }} />
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4"
            style={{ background: 'rgba(1,5,18,0.76)', backdropFilter: 'blur(10px)' }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-xl overflow-hidden rounded-2xl"
              style={{
                background: 'linear-gradient(155deg, rgba(8,25,58,0.99), rgba(3,13,34,0.99))',
                border: '1px solid rgba(218,170,70,0.68)',
                boxShadow: '0 30px 90px rgba(0,0,0,0.58), 0 0 36px rgba(212,168,67,0.12)',
              }}
            >
              <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid rgba(218,170,70,0.34)', background: 'linear-gradient(180deg, rgba(20,50,94,0.72), rgba(8,28,64,0.72))' }}>
                <div>
                  <h2 className="text-lg font-black uppercase tracking-wide" style={{ color: '#f5d870' }}>Cài đặt tuyển dụng</h2>
                  <p className="mt-0.5 text-xs" style={{ color: 'rgba(226,232,240,0.55)' }}>Thông tin sự kiện và tiêu đề bảng hiển thị</p>
                </div>
                <button onClick={() => setOpen(false)} className="rounded-full p-2" style={{ background: 'rgba(255,255,255,0.05)', color: '#f5d870' }}>
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-5 p-5">
                <section className="rounded-xl p-4" style={{ background: 'rgba(8,29,65,0.78)', border: '1px solid rgba(218,170,70,0.28)' }}>
                  <div className="mb-3 flex items-center gap-2">
                    <Users className="h-4 w-4" style={{ color: '#f5d870' }} />
                    <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: '#f5d870' }}>1. Thông tin sự kiện</h3>
                  </div>
                  <div className="space-y-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold" style={{ color: 'rgba(226,232,240,0.68)' }}>Tên sự kiện</span>
                      <div className="relative">
                        <Tag className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'rgba(245,216,112,0.55)' }} />
                        <input value={settings.name} onChange={(e) => setSettings(prev => ({ ...prev, name: e.target.value }))} className="w-full rounded-lg py-2.5 pl-10 pr-3 text-sm outline-none" style={{ background: '#071a3b', border: '1px solid rgba(218,170,70,0.3)', color: '#f8fafc' }} />
                      </div>
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold" style={{ color: 'rgba(226,232,240,0.68)' }}>Ngày</span>
                        <div className="relative">
                          <CalendarDays className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'rgba(245,216,112,0.55)' }} />
                          <input value={settings.date} onChange={(e) => setSettings(prev => ({ ...prev, date: e.target.value }))} placeholder="VD: 25/08/2026" className="w-full rounded-lg py-2.5 pl-10 pr-3 text-sm outline-none" style={{ background: '#071a3b', border: '1px solid rgba(218,170,70,0.3)', color: '#f8fafc' }} />
                        </div>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold" style={{ color: 'rgba(226,232,240,0.68)' }}>Địa điểm</span>
                        <div className="relative">
                          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{ color: 'rgba(245,216,112,0.55)' }} />
                          <input value={settings.location} onChange={(e) => setSettings(prev => ({ ...prev, location: e.target.value }))} placeholder="Địa điểm tổ chức" className="w-full rounded-lg py-2.5 pl-10 pr-3 text-sm outline-none" style={{ background: '#071a3b', border: '1px solid rgba(218,170,70,0.3)', color: '#f8fafc' }} />
                        </div>
                      </label>
                    </div>
                  </div>
                </section>

                <section className="rounded-xl p-4" style={{ background: 'rgba(8,29,65,0.78)', border: '1px solid rgba(218,170,70,0.28)' }}>
                  <div className="mb-3 flex items-center gap-2">
                    <Tag className="h-4 w-4" style={{ color: '#f5d870' }} />
                    <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: '#f5d870' }}>2. Tiêu đề cột tham dự</h3>
                  </div>
                  <input
                    value={settings.attendanceTitle}
                    onChange={(e) => setSettings(prev => ({ ...prev, attendanceTitle: e.target.value }))}
                    placeholder="VD: Tham dự BVLN tháng 8"
                    className="w-full rounded-lg px-3 py-2.5 text-sm outline-none"
                    style={{ background: '#071a3b', border: '1px solid rgba(218,170,70,0.3)', color: '#f8fafc' }}
                  />
                  <p className="mt-2 text-[11px]" style={{ color: 'rgba(226,232,240,0.46)' }}>Tiêu đề này sẽ dùng cho bảng màn hình chính và file Excel tuyển dụng.</p>
                </section>

                {message && <p className="text-center text-xs font-semibold" style={{ color: message.startsWith('Đã') ? '#4ade80' : '#fca5a5' }}>{message}</p>}

                <button
                  onClick={save}
                  disabled={saving || loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-black uppercase tracking-wide disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg, #f5d870, #d4a843 55%, #a87020)', color: '#07152f', boxShadow: '0 8px 22px rgba(212,168,67,0.2)' }}
                >
                  <Save className="h-4 w-4" /> {saving ? 'Đang lưu...' : loading ? 'Đang tải...' : 'Lưu cài đặt'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
