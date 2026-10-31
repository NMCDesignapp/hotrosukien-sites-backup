'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { InstallWebApp } from '@/components/investment-app/InstallWebApp';
import { Diamond, Eye, EyeOff, Lock, ShieldCheck, AlertCircle, Loader2 } from 'lucide-react';

type Mode = 'checking' | 'setup' | 'login';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedFrom = searchParams.get('from');
  const from = requestedFrom?.startsWith('/') && !requestedFrom.startsWith('//') && !requestedFrom.includes('\\') ? requestedFrom : '/';

  const [mode, setMode] = useState<Mode>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Check auth status on mount
  useEffect(() => {
    (async () => {
      try {
        // If already authenticated, go directly to destination
        const checkRes = await fetch('/api/customers', { method: 'HEAD' }).catch(() => null);
        if (checkRes?.ok) { window.location.replace(from); return; }

        const res = await fetch('/api/auth/status');
        const data = await res.json<{ hasPassword?: boolean; success?: boolean; error?: string }>();
        setMode(data.hasPassword ? 'login' : 'setup');
      } catch {
        setMode('login');
      }
    })();
  }, [from, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'setup') {
      if (password.length < 8) { setError('Mật khẩu phải có ít nhất 8 ký tự'); return; }
      if (password !== confirmPassword) { setError('Mật khẩu xác nhận không khớp'); return; }
    }

    setIsSubmitting(true);
    try {
      const endpoint = mode === 'setup' ? '/api/auth/setup' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json<{ hasPassword?: boolean; success?: boolean; error?: string }>();
      if (data.success) {
        router.replace(from);
      } else {
        setError(data.error || 'Đã xảy ra lỗi');
      }
    } catch {
      setError('Lỗi kết nối, vui lòng thử lại');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4"
      style={{ background: 'radial-gradient(ellipse at 30% 10%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}
    >
      {/* Background glows */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(ellipse, rgba(232,184,74,0.12) 0%, transparent 70%)' }} />
        <div className="absolute bottom-0 -left-20 w-80 h-80 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(ellipse, rgba(52,211,153,0.08) 0%, transparent 70%)' }} />
      </div>

      {/* Card */}
      <AnimatePresence mode="wait">
        {mode === 'checking' ? (
          <motion.div key="checking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex flex-col items-center gap-4">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
              <Diamond className="w-10 h-10" style={{ color: '#ffe08a' }} />
            </motion.div>
            <p className="text-sm font-medium" style={{ color: 'rgba(255,224,138,0.6)' }}>Đang kiểm tra...</p>
          </motion.div>
        ) : (
          <motion.div
            key={mode}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.97 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-md rounded-2xl overflow-hidden shadow-2xl"
            style={{
              background: 'linear-gradient(160deg, #142a52 0%, #1c3a6e 50%, #142a52 100%)',
              border: '2px solid rgba(255,224,138,0.5)',
              boxShadow: '0 0 60px rgba(0,0,0,0.5), 0 0 40px rgba(255,224,138,0.08)',
            }}
          >
            {/* Header */}
            <div className="px-8 pt-8 pb-6 flex flex-col items-center gap-3"
              style={{ borderBottom: '1px solid rgba(255,224,138,0.15)' }}>
              <div className="flex items-center gap-3">
                <motion.div
                  animate={{ rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  <Diamond className="w-8 h-8" style={{ color: '#ffe08a', filter: 'drop-shadow(0 0 8px rgba(255,224,138,0.5))' }} />
                </motion.div>
                <div>
                  <h1 className="text-xl font-black uppercase tracking-wider" style={{ color: '#ffe08a' }}>
                    HỖ TRỢ SỰ KIỆN
                  </h1>
                  <p className="text-xs font-medium" style={{ color: 'rgba(255,224,138,0.5)' }}>Quản lý sự kiện đầu tư</p>
                </div>
              </div>
              <div className="flex items-center gap-2 mt-1">
                {mode === 'setup'
                  ? <><ShieldCheck className="w-4 h-4" style={{ color: '#34d399' }} /><span className="text-sm font-semibold" style={{ color: '#34d399' }}>Tạo mật khẩu lần đầu</span></>
                  : <><Lock className="w-4 h-4" style={{ color: 'rgba(255,224,138,0.7)' }} /><span className="text-sm font-semibold" style={{ color: 'rgba(255,224,138,0.7)' }}>Đăng nhập</span></>
                }
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="px-8 py-6 space-y-4">
              {mode === 'setup' && (
                <p className="text-xs rounded-lg px-3 py-2.5 leading-relaxed" style={{ background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.25)', color: 'rgba(52,211,153,0.85)' }}>
                  Đây là lần đầu sử dụng. Hãy tạo mật khẩu để bảo vệ ứng dụng. Mật khẩu sẽ được lưu bảo mật, không ai có thể xem lại.
                </p>
              )}

              {/* Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'rgba(255,224,138,0.7)' }}>
                  {mode === 'setup' ? 'Mật khẩu mới' : 'Mật khẩu'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'rgba(255,224,138,0.4)' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(''); }}
                      placeholder={mode === 'setup' ? 'Tối thiểu 8 ký tự' : 'Nhập mật khẩu'}
                    autoFocus
                    required
                    className="w-full pl-9 pr-10 py-3 rounded-xl text-sm outline-none transition-all"
                    style={{
                      background: 'rgba(10,22,45,0.8)',
                      border: `1px solid ${error ? 'rgba(239,68,68,0.5)' : 'rgba(255,224,138,0.3)'}`,
                      color: '#ffe08a',
                    }}
                  />
                  <button type="button" tabIndex={-1} onClick={() => setShowPassword(v => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5"
                    style={{ color: 'rgba(255,224,138,0.4)' }}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm (setup only) */}
              {mode === 'setup' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wide" style={{ color: 'rgba(255,224,138,0.7)' }}>
                    Xác nhận mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" style={{ color: 'rgba(255,224,138,0.4)' }} />
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={e => { setConfirmPassword(e.target.value); setError(''); }}
                      placeholder="Nhập lại mật khẩu"
                      required
                      className="w-full pl-9 pr-10 py-3 rounded-xl text-sm outline-none transition-all"
                      style={{
                        background: 'rgba(10,22,45,0.8)',
                        border: `1px solid ${error && error.includes('xác nhận') ? 'rgba(239,68,68,0.5)' : 'rgba(255,224,138,0.3)'}`,
                        color: '#ffe08a',
                      }}
                    />
                    <button type="button" tabIndex={-1} onClick={() => setShowConfirm(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5"
                      style={{ color: 'rgba(255,224,138,0.4)' }}>
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                    className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm"
                    style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#f87171' }}
                  >
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit */}
              <motion.button
                type="submit"
                disabled={isSubmitting}
                whileTap={{ scale: 0.98 }}
                className="w-full py-3 rounded-xl font-bold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                style={{
                  background: isSubmitting
                    ? 'rgba(255,224,138,0.15)'
                    : 'linear-gradient(135deg, rgba(255,224,138,0.25), rgba(232,184,74,0.35))',
                  border: '2px solid rgba(255,224,138,0.6)',
                  color: isSubmitting ? 'rgba(255,224,138,0.4)' : '#ffe08a',
                  boxShadow: isSubmitting ? 'none' : '0 0 20px rgba(255,224,138,0.15)',
                }}
              >
                {isSubmitting
                  ? <><Loader2 className="w-4 h-4 animate-spin" /><span>Đang xử lý...</span></>
                  : <span>{mode === 'setup' ? 'Tạo mật khẩu & Vào ứng dụng' : 'Đăng nhập'}</span>
                }
              </motion.button>
            </form>

            {/* Footer hint */}
            <div className="px-8 pb-6 text-center">
              <InstallWebApp />
              <p className="text-xs" style={{ color: 'rgba(255,224,138,0.3)' }}>
                {mode === 'setup'
                  ? 'Mật khẩu lưu bảo mật trong cơ sở dữ liệu, không thể xem lại'
                  : 'Phiên đăng nhập có hiệu lực 24 giờ'}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function LoginFallback() {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-4 p-4"
      style={{ background: 'radial-gradient(ellipse at 30% 10%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}
    >
      <Loader2 className="w-10 h-10 animate-spin" style={{ color: '#ffe08a' }} />
      <p className="text-sm font-medium" style={{ color: 'rgba(255,224,138,0.6)' }}>Đang kiểm tra...</p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent />
    </Suspense>
  );
}
