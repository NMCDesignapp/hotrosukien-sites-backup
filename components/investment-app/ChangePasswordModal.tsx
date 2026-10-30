'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Eye, EyeOff, X, CheckCircle2, AlertCircle, Loader2, ShieldCheck } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ isOpen, onClose }: Props) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const reset = () => {
    setCurrent(''); setNext(''); setConfirm('');
    setError(''); setSuccess(false);
  };

  const handleClose = () => { reset(); onClose(); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (next.length < 8) { setError('Mật khẩu mới phải có ít nhất 8 ký tự'); return; }
    if (next !== confirm) { setError('Mật khẩu xác nhận không khớp'); return; }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      const data = await res.json<any>();
      if (data.success) {
        setSuccess(true);
        setTimeout(handleClose, 1800);
      } else {
        setError(data.error || 'Lỗi đổi mật khẩu');
      }
    } catch {
      setError('Lỗi kết nối, vui lòng thử lại');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle = (hasErr?: boolean) => ({
    background: 'rgba(10,22,45,0.8)',
    border: `1px solid ${hasErr ? 'rgba(239,68,68,0.5)' : 'rgba(255,224,138,0.3)'}`,
    color: '#ffe08a',
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] flex items-center justify-center p-4"
          style={{ background: 'rgba(5,12,24,0.85)', backdropFilter: 'blur(4px)' }}
          onClick={handleClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', duration: 0.35, bounce: 0.2 }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl overflow-hidden shadow-2xl"
            style={{
              background: 'linear-gradient(160deg, #142a52 0%, #1c3a6e 50%, #142a52 100%)',
              border: '2px solid rgba(255,224,138,0.5)',
            }}
          >
            <div className="px-6 py-4 flex items-center justify-between"
              style={{ borderBottom: '1px solid rgba(255,224,138,0.15)' }}>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5" style={{ color: '#ffe08a' }} />
                <h2 className="font-black text-base" style={{ color: '#ffe08a' }}>Đổi mật khẩu</h2>
              </div>
              <button onClick={handleClose} className="p-1.5 rounded-lg" style={{ color: 'rgba(255,224,138,0.5)' }}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-5">
              {success ? (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center gap-3 py-6">
                  <CheckCircle2 className="w-12 h-12" style={{ color: '#34d399' }} />
                  <p className="font-bold text-base" style={{ color: '#34d399' }}>Đổi mật khẩu thành công!</p>
                </motion.div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {[
                    { label: 'Mật khẩu hiện tại', val: current, set: setCurrent, show: showCurrent, toggle: () => setShowCurrent(v => !v), hasErr: false },
                    { label: 'Mật khẩu mới', val: next, set: setNext, show: showNext, toggle: () => setShowNext(v => !v), hasErr: error.includes('mới') },
                    { label: 'Xác nhận mật khẩu mới', val: confirm, set: setConfirm, show: showConfirm, toggle: () => setShowConfirm(v => !v), hasErr: error.includes('xác nhận') },
                  ].map(({ label, val, set, show, toggle, hasErr }) => (
                    <div key={label} className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'rgba(255,224,138,0.6)' }}>{label}</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'rgba(255,224,138,0.35)' }} />
                        <input type={show ? 'text' : 'password'} value={val}
                          onChange={e => { set(e.target.value); setError(''); }}
                          required
                          className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm outline-none"
                          style={inputStyle(hasErr)} />
                        <button type="button" tabIndex={-1} onClick={toggle}
                          className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'rgba(255,224,138,0.35)' }}>
                          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  ))}

                  <AnimatePresence>
                    {error && (
                      <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
                        style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.3)', color: '#f87171' }}>
                        <AlertCircle className="w-4 h-4 flex-shrink-0" />{error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="flex gap-2 pt-1">
                    <button type="button" onClick={handleClose}
                      className="flex-1 py-2.5 rounded-xl font-bold text-sm"
                      style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.4)' }}>
                      Hủy
                    </button>
                    <motion.button type="submit" whileTap={{ scale: 0.97 }} disabled={isSubmitting}
                      className="flex-[2] py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                      style={{
                        background: 'linear-gradient(135deg, rgba(255,224,138,0.2), rgba(232,184,74,0.3))',
                        border: '2px solid rgba(255,224,138,0.55)',
                        color: isSubmitting ? 'rgba(255,224,138,0.4)' : '#ffe08a',
                      }}>
                      {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Đang lưu...</> : 'Xác nhận'}
                    </motion.button>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
