'use client';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
export function InstallWebApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState('');
  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)');
    const update = () => setInstalled(standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    const ready = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const complete = () => { setInstalled(true); setPrompt(null); setHelp(''); };
    update();
    window.addEventListener('beforeinstallprompt', ready);
    window.addEventListener('appinstalled', complete);
    standalone.addEventListener('change', update);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => { window.removeEventListener('beforeinstallprompt', ready); window.removeEventListener('appinstalled', complete); standalone.removeEventListener('change', update); };
  }, []);
  if (installed) return null;
  return <div className="mb-4">
    <button type="button" className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold" style={{ color: '#ffe08a', border: '1px solid rgba(255,224,138,0.35)' }} onClick={async () => {
      setHelp('');
      if (prompt) {
        try { await prompt.prompt(); await prompt.userChoice; }
        catch { setHelp('Mở menu trình duyệt và chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.'); }
        finally { setPrompt(null); }
      } else {
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        setHelp(ios ? 'Trong Safari, bấm Chia sẻ → Thêm vào Màn hình chính → Thêm.' : 'Mở menu trình duyệt → Cài đặt ứng dụng hoặc Thêm vào màn hình chính.');
      }
    }}><Download className="h-4 w-4" />Cài đặt ứng dụng web</button>
    {help && <p role="status" className="mt-3 text-xs leading-relaxed" style={{ color: 'rgba(255,224,138,0.7)' }}>{help}</p>}
  </div>;
}
