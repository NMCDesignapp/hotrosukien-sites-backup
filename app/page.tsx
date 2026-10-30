'use client';

import { GoldCustomerDisplay } from '@/components/investment-app/GoldCustomerDisplay';
import { isCustomerSortDirection } from '@/lib/customer-sort';
import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Check, Pencil, Settings, Plus,
  Users, DollarSign, Gift, ChevronDown, ChevronUp, Diamond, Sparkles, Dices,
  Pause, Play, Zap, FileDown, Image as ImageIcon, X
} from 'lucide-react';
import { useInvestmentStore } from '@/lib/investment-store';
import { CustomerFormModal } from '@/components/investment-app/CustomerFormModal';
import { SettingsModal } from '@/components/investment-app/SettingsModal';
import { RecruitmentSettingsModal } from '@/components/investment-app/RecruitmentSettingsModal';
import { DeleteConfirmModal } from '@/components/investment-app/DeleteConfirmModal';
import { downloadFullCustomerExport, readSavedWinners } from '@/lib/excel-customers';
import { downloadRecruitmentExport } from '@/lib/excel-recruitment';

type EventMode = 'CUSTOMER' | 'RECRUITMENT';

interface RecruitmentCandidate {
  id: string;
  name: string;
  advisor: string;
  status: string;
  note: string;
  attending: boolean;
}

function formatVND(value: number) {
  return new Intl.NumberFormat('vi-VN').format(value) + '₫';
}

function formatCompactVND(value: number) {
  if (value >= 1e9) {
    const b = value / 1e9;
    return (b % 1 === 0 ? b.toFixed(0) : b.toFixed(1).replace(/\.0$/, '')) + ' tỷ';
  }
  if (value >= 1e6) {
    return new Intl.NumberFormat('vi-VN').format(Math.round(value / 1e6)) + ' tr';
  }
  return new Intl.NumberFormat('vi-VN').format(value) + '₫';
}

// Fixed: Use split-by-space instead of \b\w which breaks Vietnamese diacritics
function titleCase(str: string) {
  if (!str) return '';
  return str.split(/\s+/).map(word => {
    if (!word) return word;
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(' ');
}

function fitCellFontSize(value: string) {
  const length = Array.from(value.trim()).length;
  if (length > 34) return 'clamp(0.62rem, 0.78vw, 0.82rem)';
  if (length > 28) return 'clamp(0.68rem, 0.88vw, 0.92rem)';
  if (length > 22) return 'clamp(0.74rem, 1vw, 1.05rem)';
  return 'clamp(0.82rem, 1.28vw, 1.25rem)';
}

type McHighlight = '' | 'green' | 'pink' | 'yellow';

function customerHighlight(value: unknown): McHighlight {
  return value === 'green' || value === 'pink' || value === 'yellow' ? value : '';
}

function highlightTint(color: McHighlight) {
  if (color === 'green') return 'rgba(74,222,128,0.15)';
  if (color === 'pink') return 'rgba(251,113,133,0.14)';
  if (color === 'yellow') return 'rgba(250,204,21,0.15)';
  return '';
}

const MAIN_COMMANDS = new Set([
  'TOGGLE_AUTO_SCROLL', 'REFRESH_DATA', 'SET_SEARCH',
  'SET_STATUS_FILTER', 'SET_GIFT_FILTER', 'MARK_ALL_RECEIVED', 'MARK_ALL_NOT_RECEIVED',
  'TOGGLE_IMAGE_POPUP', 'TOGGLE_IMAGE_1', 'TOGGLE_IMAGE_2', 'SET_EVENT_MODE', 'REFRESH_RECRUITMENT_SETTINGS',
]);

function StatusBadge({ status, mobile = false }: { status: string; mobile?: boolean }) {
  const config: Record<string, { bg: string; text: string; icon: string }> = {
    'Đã nhận quà': { bg: 'rgba(16,185,129,0.15)', text: '#00e676', icon: '✓' },
    'Chưa nhận quà': { bg: 'rgba(245,216,112,0.12)', text: '#ffe08a', icon: '⏳' },
    'Không nhận quà': { bg: 'rgba(239,68,68,0.15)', text: '#ef4444', icon: '✗' },
  };
  const c = config[status] || config['Chưa nhận quà'];
  return (
    <span
      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap"
      style={{ background: mobile ? mobileStatusColors(status).badge : c.bg, color: mobile ? '#ffffff' : c.text }}
    >
      <span>{c.icon}</span>{mobile ? status.replace(' quà', '') : status.replace(' nhận quà', '')}
    </span>
  );
}

function mobileStatusColors(status: string) {
  if (status === 'Đã nhận quà') return { background: '#123c30', border: '#34d399', badge: '#086448' };
  if (status === 'Không nhận quà') return { background: '#44242d', border: '#fb7185', badge: '#a51d3d' };
  return { background: '#44331b', border: '#fbbf24', badge: '#854d0e' };
}

export default function InvestmentApp() {
  const store = useInvestmentStore();
  const [expandedMobile, setExpandedMobile] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(false);
  const [activeBannerPopup, setActiveBannerPopup] = useState<1 | 2 | null>(null);
  const tableBodyRef = useRef<HTMLDivElement>(null);
  // event-mode-recruitment-v1
  const [eventMode, setEventMode] = useState<EventMode>('CUSTOMER');
  const [recruitmentCandidates, setRecruitmentCandidates] = useState<RecruitmentCandidate[]>([]);
  const [recruitmentLoading, setRecruitmentLoading] = useState(false);
  // event-polish-v2-main
  const [recruitmentSettings, setRecruitmentSettings] = useState({
    name: 'SỰ KIỆN TUYỂN DỤNG',
    date: '',
    location: '',
    attendanceTitle: 'Tham dự BVLN tháng 8',
  });

  const loadRecruitmentSettings = async () => {
    try {
      const response = await fetch('/api/recruitment-settings', { cache: 'no-store' });
      const data = await response.json<any>();
      if (data.success && data.settings) setRecruitmentSettings(data.settings);
    } catch (error) {
      console.error('Recruitment settings sync failed:', error);
    }
  };

  const loadRecruitmentCandidates = async () => {
    setRecruitmentLoading(true);
    try {
      const response = await fetch('/api/recruitment-candidates', { cache: 'no-store' });
      const data = await response.json<any>();
      if (data.success) setRecruitmentCandidates(data.candidates || []);
    } catch (error) {
      console.error('Recruitment sync failed:', error);
    } finally {
      setRecruitmentLoading(false);
    }
  };

  const loadEventMode = async () => {
    try {
      const response = await fetch('/api/event-mode', { cache: 'no-store' });
      const data = await response.json<any>();
      const mode: EventMode = data.success && data.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';
      setEventMode(mode);
      if (mode === 'RECRUITMENT') await loadRecruitmentCandidates();
    } catch (error) {
      console.error('Event mode sync failed:', error);
    }
  };

  useEffect(() => {
    void loadEventMode();
    void loadRecruitmentSettings();

    const handleSettingsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<typeof recruitmentSettings>).detail;
      if (detail) setRecruitmentSettings(detail);
    };
    window.addEventListener('recruitment-settings-updated', handleSettingsUpdated);
    return () => window.removeEventListener('recruitment-settings-updated', handleSettingsUpdated);
  }, []);

  // Highlight customers that just got added (e.g. entered remotely from the
  // /remote page) for a few seconds so they stand out on this display list
  // before settling back into the normal row style.
  const [newlyAddedIds, setNewlyAddedIds] = useState<Set<string>>(new Set());
  const knownIdsRef = useRef<Set<string> | null>(null);
  const highlightTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  useEffect(() => {
    const currentIds = new Set(store.customers.map((c) => c.id));
    if (knownIdsRef.current === null) {
      // First load — just remember the baseline, nothing to highlight yet.
      knownIdsRef.current = currentIds;
      return;
    }
    const added = store.customers
      .map((c) => c.id)
      .filter((id) => !knownIdsRef.current!.has(id));
    knownIdsRef.current = currentIds;
    if (added.length === 0) return;

    setNewlyAddedIds((prev) => {
      const next = new Set(prev);
      added.forEach((id) => next.add(id));
      return next;
    });
    added.forEach((id) => {
      const existingTimer = highlightTimersRef.current.get(id);
      if (existingTimer) clearTimeout(existingTimer);
      const timer = setTimeout(() => {
        setNewlyAddedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        highlightTimersRef.current.delete(id);
      }, 3200);
      highlightTimersRef.current.set(id, timer);
    });
  }, [store.customers]);

  useEffect(() => () => {
    highlightTimersRef.current.forEach(timer => clearTimeout(timer));
    highlightTimersRef.current.clear();
  }, []);

  // Remote commands are polled sequentially so a slow request never overlaps
  // the next one. Customer-only refreshes stay silent and leave the LED table
  // mounted, which preserves the current auto-scroll position.
  const processedBroadcastIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;

    const poll = async () => {
      try {
        controller = new AbortController();
        const res = await fetch('/api/commands', {
          cache: 'no-store',
          signal: controller.signal,
        });
        const data = await res.json<any>();
        if (data.success && isCustomerSortDirection(data.sortDirection)) {
          useInvestmentStore.getState().setSortDirection(data.sortDirection);
        }
        if (data.success && data.commands && data.commands.length > 0) {
          const ids: string[] = [];
          for (const cmd of data.commands) {
            if (!MAIN_COMMANDS.has(cmd.command)) continue;
            if (cmd.command === 'REFRESH_DATA') {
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
              case 'TOGGLE_AUTO_SCROLL':
                setAutoScroll(prev => !prev);
                break;
              case 'TOGGLE_IMAGE_POPUP':
              case 'TOGGLE_IMAGE_1':
                setActiveBannerPopup(current => current === 1 ? null : 1);
                break;
              case 'TOGGLE_IMAGE_2':
                setActiveBannerPopup(current => current === 2 ? null : 2);
                break;
              case 'REFRESH_DATA':
                if (payload.scope === 'recruitment') {
                  await loadRecruitmentCandidates();
                } else if (payload.scope === 'customers') {
                  await useInvestmentStore.getState().refreshCustomers();
                } else {
                  await useInvestmentStore.getState().loadAll({ silent: true });
                }
                break;
              case 'REFRESH_RECRUITMENT_SETTINGS':
                if (payload && Object.keys(payload).length > 0) {
                  setRecruitmentSettings(prev => ({ ...prev, ...payload }));
                } else {
                  await loadRecruitmentSettings();
                }
                break;
              case 'SET_EVENT_MODE': {
                const nextMode: EventMode = payload.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';
                setEventMode(nextMode);
                // remote-recruitment-audit-v1: đổi loại sự kiện phải xóa toàn bộ bộ lọc cũ, kể cả ô tìm kiếm.
                useInvestmentStore.getState().setSearchKeyword('');
                useInvestmentStore.getState().setStatusFilter('');
                useInvestmentStore.getState().setGiftTierFilter('');
                if (nextMode === 'RECRUITMENT') {
                  await loadRecruitmentCandidates();
                } else {
                  await useInvestmentStore.getState().refreshCustomers();
                }
                break;
              }
              case 'SET_SEARCH':
                useInvestmentStore.getState().setSearchKeyword(String(payload.keyword || ''));
                break;
              case 'SET_STATUS_FILTER':
                useInvestmentStore.getState().setStatusFilter(String(payload.status || ''));
                break;
              case 'SET_GIFT_FILTER':
                useInvestmentStore.getState().setGiftTierFilter(String(payload.giftName || ''));
                break;
              case 'MARK_ALL_RECEIVED':
                await fetch('/api/customers', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ status: 'Đã nhận quà' }),
                });
                await useInvestmentStore.getState().refreshCustomers();
                break;
              case 'MARK_ALL_NOT_RECEIVED':
                await fetch('/api/customers', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ status: 'Chưa nhận quà' }),
                });
                await useInvestmentStore.getState().refreshCustomers();
                break;
            }
          }
          // Delete only the commands this page actually consumed
          if (ids.length > 0) {
            await fetch(`/api/commands?ids=${ids.join(',')}`, { method: 'DELETE' });
          }
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          console.error('Remote sync failed:', error);
        }
      } finally {
        if (!stopped) timer = setTimeout(poll, 650);
      }
    };
    void poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
    };
  }, []);

  // Safety-net reconciliation: commands normally refresh customers in under a
  // second, but a temporary network drop must not leave deleted rows on the
  // display until a later manual action. This is silent and keeps auto-scroll mounted.
  useEffect(() => {
    let stopped = false;
    let running = false;

    const reconcile = async () => {
      if (stopped || running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        await useInvestmentStore.getState().refreshCustomers();
      } finally {
        running = false;
      }
    };

    const interval = setInterval(() => { void reconcile(); }, 2500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reconcile();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  const filtered = store.getFilteredCustomers();
  const stats = store.getStats();
  const isEmpty = filtered.length === 0;
  const recruitmentFiltered = recruitmentCandidates.filter((candidate) => {
    const keyword = store.searchKeyword.trim().toLowerCase();
    const matchesSearch = !keyword || candidate.name.toLowerCase().includes(keyword) || candidate.advisor.toLowerCase().includes(keyword);
    const matchesStatus = !store.statusFilter || candidate.status === store.statusFilter;
    return matchesSearch && matchesStatus;
  });
  const recruitmentAttending = recruitmentCandidates.filter(candidate => candidate.attending).length;
  const recruitmentNotAttending = recruitmentCandidates.length - recruitmentAttending;
  const dashboardStats = eventMode === 'RECRUITMENT'
    ? [
        { label: 'Ứng viên', value: recruitmentCandidates.length, icon: Users, accentColor: '#ffe08a', unit: 'UV' },
        { label: 'Tham dự', value: recruitmentAttending, icon: Check, accentColor: '#00e676', unit: 'UV' },
        { label: 'Không tham dự', value: recruitmentNotAttending, icon: X, accentColor: '#f87171', unit: 'UV' },
      ]
    : [
        { label: 'Tổng KH', value: stats.totalCustomers, icon: Users, accentColor: '#ffe08a', unit: 'KH' },
        { label: 'Tổng Phí', value: stats.totalFee * 1e6, icon: DollarSign, accentColor: '#00e676', unit: undefined },
        { label: 'Tổng Quà', value: stats.totalGiftValue, icon: Gift, accentColor: '#ffe08a', unit: undefined },
      ];
  const activeBannerImage = activeBannerPopup === 2
    ? store.eventInfo.bannerImage2
    : store.eventInfo.bannerImage;

  const handleExportExcel = () => {
    if (eventMode === 'RECRUITMENT') {
      downloadRecruitmentExport(
        recruitmentCandidates.map(candidate => ({
          name: titleCase(candidate.name),
          manager: titleCase(candidate.advisor),
          attending: candidate.attending,
          note: candidate.note,
        })),
        {
          name: recruitmentSettings.name,
          date: recruitmentSettings.date,
          location: recruitmentSettings.location,
          attendanceTitle: recruitmentSettings.attendanceTitle,
        },
      );
      return;
    }

    const customerRows = store.customers.map((c) => {
      const gift = store.getGiftByFee(c.investmentFee);
      return {
        name: titleCase(c.name),
        advisor: titleCase(c.advisor),
        investmentFee: c.investmentFee,
        giftName: gift.name,
        giftValue: gift.value,
        status: c.status,
        note: c.note,
      };
    });
    const winnerRows = readSavedWinners().map((w) => ({
      customerName: titleCase(w.customerName),
      advisor: titleCase(w.advisor),
      prizeName: w.prizeName,
      gift: w.gift,
    }));
    downloadFullCustomerExport(customerRows, winnerRows, store.eventInfo);
  };

  // Auto-scroll for desktop table (bottom to top, loop)
  // ResizeObserver updates the loop height without restarting the animation,
  // so a customer arriving from Remote does not snap the table back to row 1.
  const scrollAnimRef = useRef<number>(0);
  const scrollWrapperRef = useRef<HTMLTableSectionElement>(null);
  const scrollPositionRef = useRef(0);
  const singleContentHeightRef = useRef(0);
  const viewportHeightRef = useRef(0);
  // main-scroll-continuity-v1: giữ nguyên thứ tự đang chạy khi dữ liệu Remote thay đổi.
  const scrollOrderRef = useRef<string[]>([]);
  const scrollOrderActiveRef = useRef(false);
  const scrollSortDirectionRef = useRef(store.sortDirection);

  useEffect(() => {
    if (!autoScroll) {
      if (scrollAnimRef.current) {
        cancelAnimationFrame(scrollAnimRef.current);
        scrollAnimRef.current = 0;
      }
      scrollPositionRef.current = 0;
      if (scrollWrapperRef.current) {
        scrollWrapperRef.current.style.transform = 'translate3d(0, 0, 0)';
      }
      return;
    }

    const wrapper = scrollWrapperRef.current;
    const container = tableBodyRef.current;
    if (!wrapper || !container) return;

    const measure = () => {
      const headerHeight = container.querySelector('thead')?.getBoundingClientRect().height || 0;
      singleContentHeightRef.current = wrapper.scrollHeight / 2;
      viewportHeightRef.current = Math.max(0, container.clientHeight - headerHeight);

      const singleHeight = singleContentHeightRef.current;
      if (singleHeight <= viewportHeightRef.current + 4) {
        scrollPositionRef.current = 0;
        wrapper.style.transform = 'translate3d(0, 0, 0)';
      } else if (scrollPositionRef.current >= singleHeight) {
        scrollPositionRef.current %= singleHeight;
      }
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(wrapper);
    resizeObserver.observe(container);
    const initRaf = requestAnimationFrame(measure);

    const pixelsPerSecond = 54;
    let lastTime = 0;
    const scroll = (now: number) => {
      const singleHeight = singleContentHeightRef.current;
      const canScroll = singleHeight > viewportHeightRef.current + 4;
      if (canScroll && lastTime) {
        const delta = Math.min((now - lastTime) / 1000, 0.05);
        scrollPositionRef.current = (scrollPositionRef.current + pixelsPerSecond * delta) % singleHeight;
        wrapper.style.transform = `translate3d(0, -${scrollPositionRef.current.toFixed(2)}px, 0)`;
      }
      lastTime = now;
      scrollAnimRef.current = requestAnimationFrame(scroll);
    };
    scrollAnimRef.current = requestAnimationFrame(scroll);

    return () => {
      cancelAnimationFrame(initRaf);
      resizeObserver.disconnect();
      if (scrollAnimRef.current) {
        cancelAnimationFrame(scrollAnimRef.current);
        scrollAnimRef.current = 0;
      }
    };
  }, [autoScroll, eventMode, filtered.length > 0, recruitmentFiltered.length > 0]);

  // Trong lúc HNKH đang cuộn, không áp lại thứ tự sort từ server khi có khách mới.
  // Các dòng đang chạy giữ nguyên vị trí; khách mới được nối vào cuối vòng hiện tại.
  // Khi tắt cuộn, danh sách trở lại đúng thứ tự dữ liệu bình thường.
  let desktopCustomers = filtered;
  if (autoScroll && eventMode === 'CUSTOMER') {
    const currentById = new Map(filtered.map((customer) => [customer.id, customer]));

    if (!scrollOrderActiveRef.current || scrollSortDirectionRef.current !== store.sortDirection) {
      scrollSortDirectionRef.current = store.sortDirection;
      scrollOrderRef.current = filtered.map((customer) => customer.id);
      scrollOrderActiveRef.current = true;
    } else {
      const availableIds = new Set(currentById.keys());
      const stableOrder = scrollOrderRef.current.filter((id) => availableIds.has(id));
      const stableIds = new Set(stableOrder);

      for (const customer of filtered) {
        if (!stableIds.has(customer.id)) {
          stableOrder.push(customer.id);
          stableIds.add(customer.id);
        }
      }
      scrollOrderRef.current = stableOrder;
    }

    desktopCustomers = scrollOrderRef.current.flatMap((id) => {
      const customer = currentById.get(id);
      return customer ? [customer] : [];
    });
  } else {
    scrollOrderActiveRef.current = false;
    scrollOrderRef.current = [];
  }



  if (['CUSTOMER'].includes(eventMode)) return <GoldCustomerDisplay customers={desktopCustomers} newlyAdded={newlyAddedIds} autoScroll={autoScroll} setAutoScroll={setAutoScroll} containerRef={tableBodyRef} rowsRef={scrollWrapperRef} imageSlot={activeBannerPopup} setImageSlot={setActiveBannerPopup} exportExcel={handleExportExcel} />;

  return (
    <div className="h-[100dvh] md:h-screen flex flex-col overflow-hidden" style={{ background: 'radial-gradient(ellipse at 25% 0%, #1a3a6e 0%, #0f2240 45%, #091a33 100%)' }}>
      {/* Background glow effects + embossed depth texture */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(ellipse, rgba(232,184,74,0.1) 0%, transparent 70%)' }} />
        <div className="absolute top-1/3 -left-20 w-72 h-72 rounded-full blur-3xl"
          style={{ background: 'radial-gradient(ellipse, rgba(52,211,153,0.08) 0%, transparent 70%)' }} />
        {/* Subtle raised-panel vignette so cards/table read as embossed blocks sitting above the backdrop */}
        <div className="absolute inset-0" style={{ boxShadow: 'inset 0 0 180px rgba(0,0,0,0.55)' }} />
      </div>

      {/* === FIXED HEADER === */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative flex-shrink-0 overflow-hidden rounded-b-2xl shadow-lg"
        style={{ background: 'linear-gradient(135deg, #142a52, #1c3a6e, #142a52)', borderBottom: '3px solid rgba(255,224,138,0.72)', boxShadow: '0 8px 24px rgba(3,15,36,0.38), inset 0 -1px 0 rgba(255,240,180,0.16)' }}
      >
        <div className="relative px-2 py-2.5 md:px-7 md:py-3.5 flex items-center justify-center md:justify-between">
          {/* Left: Logo + Center title */}
          <div className="hidden md:flex flex-1 items-center gap-2">
            <img src="/logo.png" alt="Logo" className="h-[58px] w-auto object-contain" />
          </div>
          <div className="hidden md:flex min-w-0 flex-[1.45] flex-col items-center px-2">
            <h1
              className="max-w-[56vw] font-black uppercase text-center whitespace-nowrap"
              style={{
                color: '#ffe08a',
                fontSize: 'clamp(1.08rem, 2.05vw, 1.9rem)',
                lineHeight: 1.08,
                letterSpacing: 'clamp(0.035em, 0.12vw, 0.09em)',
                textShadow: '0 0 14px rgba(255,224,138,0.28)',
              }}
            >
              {eventMode === 'RECRUITMENT' ? recruitmentSettings.name : store.eventInfo.name}
            </h1>
            <p
              style={{ color: '#ffe08a', fontStyle: 'italic' }}
              className="font-semibold text-xs md:text-base mt-1 whitespace-nowrap"
            >
              {eventMode === 'RECRUITMENT' ? recruitmentSettings.date : store.eventInfo.date} &bull; {eventMode === 'RECRUITMENT' ? recruitmentSettings.location : store.eventInfo.location}
            </p>
          </div>
          {/* Right: icon buttons - horizontal layout */}
          <div className="flex w-full flex-row items-center justify-center gap-2 md:w-auto md:flex-1 md:justify-end">
            <a href="/lucky-draw" title="Quay số may mắn">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className="flex items-center justify-center rounded-full transition-all"
                style={{
                  width: '36px', height: '36px',
                  border: '2px solid rgba(255,224,138,0.6)',
                  background: 'rgba(20,42,82,0.8)',
                  boxShadow: '0 0 8px rgba(255,224,138,0.15)',
                }}
              >
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                >
                  <Dices className="w-4 h-4" style={{ color: '#ffe08a' }} />
                </motion.div>
              </motion.button>
            </a>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setActiveBannerPopup(current => current === 1 ? null : 1)}
              title="Bật/Tắt ảnh 1"
              className="flex items-center justify-center rounded-full transition-all"
              style={{
                width: '36px', height: '36px',
                border: '2px solid rgba(96,165,250,0.6)',
                background: 'rgba(20,42,82,0.8)',
                boxShadow: '0 0 8px rgba(96,165,250,0.2)',
              }}
            >
              <ImageIcon className="w-4 h-4" style={{ color: '#60a5fa' }} />
            </motion.button>
            <a href="/remote" title="Điều khiển từ xa">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                className="flex items-center justify-center rounded-full transition-all"
                style={{
                  width: '36px', height: '36px',
                  border: '2px solid rgba(52,211,153,0.5)',
                  background: 'rgba(20,42,82,0.8)',
                  boxShadow: '0 0 8px rgba(52,211,153,0.15)',
                }}
              >
                <Zap className="w-4 h-4" style={{ color: '#34d399' }} />
              </motion.button>
            </a>
            {eventMode === 'CUSTOMER' ? <SettingsModal /> : <RecruitmentSettingsModal />}
            {eventMode === 'CUSTOMER' && <CustomerFormModal />}
          </div>
        </div>
      </motion.div>

      {/* === FULL-SCREEN IMAGE POPUP — separate channels for image 1 and image 2 === */}
      <AnimatePresence>
        {activeBannerPopup !== null && (
          <motion.div
            key={activeBannerPopup}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[70] h-[100dvh] w-screen overflow-hidden"
            style={{ background: '#020711' }}
            onClick={() => setActiveBannerPopup(null)}
          >
            <button
              onClick={(event) => {
                event.stopPropagation();
                setActiveBannerPopup(null);
              }}
              className="absolute right-3 top-3 z-20 flex h-11 w-11 items-center justify-center rounded-full transition-colors"
              style={{ background: 'rgba(2,7,17,0.72)', color: '#ffe08a', border: '1px solid rgba(255,224,138,0.38)', backdropFilter: 'blur(10px)' }}
              title="Đóng"
            >
              <X className="h-6 w-6" />
            </button>
            <div className="absolute left-3 top-3 z-20 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider" style={{ background: 'rgba(2,7,17,0.68)', color: '#93c5fd', border: '1px solid rgba(96,165,250,0.32)', backdropFilter: 'blur(10px)' }}>
              Ảnh {activeBannerPopup}
            </div>
            {activeBannerImage ? (
              <motion.img
                initial={{ opacity: 0, scale: 1.015 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.32, ease: 'easeOut' }}
                src={activeBannerImage}
                alt={`Ảnh popup ${activeBannerPopup}`}
                className="h-full w-full object-contain"
                style={{ background: '#020711' }}
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
                <ImageIcon className="mb-4 h-16 w-16" style={{ color: 'rgba(96,165,250,0.42)' }} />
                <p className="text-xl font-bold" style={{ color: 'rgba(255,224,138,0.72)' }}>Chưa cài Ảnh {activeBannerPopup}</p>
                <p className="mt-2 text-sm" style={{ color: 'rgba(203,213,225,0.48)' }}>Tải ảnh lên trong mục Cài đặt của trang Danh sách.</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* === STATS - 3 cards with bold numbers and icon === */}
      <div className={`relative z-30 flex-shrink-0 grid-cols-3 gap-2 md:gap-4 px-2 md:px-5 pt-2 md:pt-3 ${eventMode === 'RECRUITMENT' ? 'hidden' : 'grid'}`}>
        {dashboardStats.map((stat, idx) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 * idx }}
            className="metallic-grain rounded-md px-2.5 py-1 md:px-4 md:py-1.5 overflow-hidden relative max-w-full"
            style={{
              background: 'linear-gradient(160deg, #1a3d75 0%, #1e4a8a 40%, #163665 100%)',
              border: '2px solid rgba(255,224,138,0.6)',
              boxShadow: '0 6px 0 rgba(9,20,40,0.65), 0 10px 24px rgba(0,0,0,0.5), 0 0 25px rgba(255,224,138,0.15), inset 0 1px 0 rgba(255,255,255,0.15), inset 0 -3px 4px rgba(0,0,0,0.35)',
            }}
          >
            {/* Shine overlay */}
            <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, transparent 50%)' }} />
            <div className="relative flex items-center gap-2 md:gap-2.5 min-w-0">
              <div className="p-1.5 md:p-2 rounded-lg flex-shrink-0" style={{ background: 'rgba(255,224,138,0.18)', boxShadow: '0 0 10px rgba(255,224,138,0.15)' }}>
                <stat.icon className="w-4 h-4 md:w-5 md:h-5" style={{ color: '#ffe08a', filter: 'drop-shadow(0 0 4px rgba(255,224,138,0.4))' }} />
              </div>
              <div className="min-w-0 flex-1 flex items-center gap-1.5 md:gap-2 flex-wrap">
                <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider whitespace-nowrap" style={{ color: '#ffe08a', textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}>{stat.label}</span>
                <span className="text-sm md:text-xl font-black leading-none whitespace-nowrap" style={{ color: stat.accentColor, textShadow: '0 2px 8px rgba(0,0,0,0.5), 0 0 20px rgba(255,224,138,0.25)' }}>
                  {stat.unit ? (
                    <>{stat.value} <span className="text-xs md:text-base font-bold">{stat.unit}</span></>
                  ) : (
                    <>
                      <span className="md:hidden">{typeof stat.value === 'number' ? formatCompactVND(stat.value) : stat.value}</span>
                      <span className="hidden md:inline">{typeof stat.value === 'number' ? formatVND(stat.value) : stat.value}</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* === SCROLLABLE TABLE AREA (desktop) === */}
      <div className={`flex-1 min-h-0 hidden md:flex md:flex-col ${eventMode === 'RECRUITMENT' ? 'p-[clamp(30px,3vw,48px)]' : 'px-3 md:px-5 pt-2.5 pb-1'}`} data-recruitment-table-layout="recruitment-table-layout-v1">
        {eventMode === 'RECRUITMENT' ? (
          recruitmentLoading ? (
            <div className="flex flex-col items-center justify-center h-full">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }} className="w-10 h-10 rounded-full" style={{ border: '4px solid rgba(255,224,138,0.25)', borderTopColor: '#ffe08a' }} />
              <p className="mt-3 font-medium text-sm" style={{ color: '#ffe08a' }}>Đang tải ứng viên...</p>
            </div>
          ) : recruitmentFiltered.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full">
              <Users className="w-12 h-12 mb-2" style={{ color: 'rgba(255,224,138,0.25)' }} />
              <p className="text-lg font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>Chưa có ứng viên</p>
              <p style={{ color: '#ffe08a' }} className="text-sm">Nhập ứng viên từ trang Remote</p>
            </div>
          ) : (
            <div
              ref={tableBodyRef}
              className="h-full rounded-xl shadow-lg overflow-hidden"
              style={{ background: 'linear-gradient(155deg, rgba(21,52,98,0.97), rgba(9,30,66,0.98))', border: '2px solid rgba(245,216,112,0.72)', boxShadow: '0 8px 0 rgba(9,20,40,0.6), 0 18px 38px rgba(0,0,0,0.42), 0 0 30px rgba(212,168,67,0.14)', overflowX: 'hidden', overflowY: autoScroll ? 'hidden' : 'auto', fontFamily: 'var(--font-roboto-condensed), "Roboto Condensed", sans-serif', contain: 'layout paint' }}
            >
              <table className="w-full border-separate" style={{ tableLayout: 'fixed', borderSpacing: 0 }}>
                <colgroup>
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '29%' }} />
                  <col style={{ width: '24%' }} />
                  <col style={{ width: '22%' }} />
                  <col style={{ width: '18%' }} />
                </colgroup>
                <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                  <tr style={{ background: 'linear-gradient(180deg, #234b86, #142f5b)', boxShadow: '0 4px 12px rgba(3,17,38,0.4)' }}>
                    {['STT', 'Ứng viên', 'CQL', recruitmentSettings.attendanceTitle, 'Ghi chú'].map((header, index) => (
                      <th key={header} className="py-[18px] px-3 font-black uppercase tracking-wide text-center" style={{ color: '#ffe08a', borderRight: index < 4 ? '2px solid rgba(245,216,112,0.58)' : undefined, borderBottom: '3px solid rgba(245,216,112,0.82)', textShadow: '0 1px 3px rgba(0,0,0,0.72)', fontSize: 'clamp(1.06rem, 1.45vw, 1.55rem)' }}>{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody ref={scrollWrapperRef} style={{ willChange: autoScroll ? 'transform' : 'auto', overflowAnchor: 'none' }}>
                  {(autoScroll ? [recruitmentFiltered, recruitmentFiltered] : [recruitmentFiltered]).flat().map((candidate, idx) => {
                    const realIdx = idx % recruitmentFiltered.length;
                    const realCandidate = recruitmentFiltered[realIdx];
                    return (
                      <tr key={realCandidate.id + '-' + idx} style={{ background: realIdx % 2 === 0 ? 'rgba(24,55,104,0.72)' : 'rgba(10,35,78,0.62)' }}>
                        <td className="py-3.5 px-2 text-center font-bold" style={{ color: '#f5d870', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(1.02rem, 1.36vw, 1.46rem)' }}>{realIdx + 1}</td>
                        <td className="py-3.5 px-4 text-left font-bold" style={{ color: '#f8fafc', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(1.06rem, 1.4vw, 1.5rem)' }}>{titleCase(realCandidate.name)}</td>
                        <td className="py-3.5 px-4 text-left" style={{ color: '#dbeafe', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(1.02rem, 1.34vw, 1.44rem)' }}>{titleCase(realCandidate.advisor) || '—'}</td>
                        <td className="py-3.5 px-2 text-center" style={{ borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)' }}>
                          {realCandidate.attending ? <Check className="mx-auto h-8 w-8" strokeWidth={3.4} style={{ color: '#22c55e', filter: 'drop-shadow(0 0 8px rgba(34,197,94,0.4))' }} /> : null}
                        </td>
                        <td className="py-3.5 px-4 text-left" style={{ color: '#f8fafc', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(0.98rem, 1.26vw, 1.34rem)' }}>{realCandidate.note || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : store.isLoading ? (
          <div className="flex flex-col items-center justify-center h-full">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
              className="w-10 h-10 rounded-full"
              style={{ border: '4px solid rgba(255,224,138,0.25)', borderTopColor: '#ffe08a' }} />
            <p className="mt-3 font-medium text-sm" style={{ color: '#ffe08a' }}>Đang tải...</p>
          </div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Users className="w-12 h-12 mb-2" style={{ color: 'rgba(255,224,138,0.25)' }} />
            <p className="text-lg font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>Chưa có khách hàng</p>
            <p style={{ color: '#ffe08a' }} className="text-sm">Nhấn &quot;+&quot; để thêm</p>
          </div>
        ) : (
          <div
            ref={tableBodyRef}
            className="h-full rounded-md shadow-lg overflow-hidden"
            style={{ background: 'linear-gradient(155deg, rgba(82,132,194,0.96), rgba(35,78,137,0.97))', border: '2px solid rgba(186,230,253,0.72)', boxShadow: '0 8px 0 rgba(9,30,58,0.55), 0 18px 38px rgba(0,0,0,0.4), 0 0 38px rgba(56,189,248,0.18), inset 0 1px 0 rgba(255,255,255,0.18)', overflowX: 'hidden', overflowY: autoScroll ? 'hidden' : 'auto', fontFamily: 'var(--font-roboto-condensed), "Roboto Condensed", sans-serif', contain: 'layout paint' }}
          >
            {/* Fixed LED-board layout: always fits the desktop frame, never scrolls horizontally. */}
            <table className="w-full border-separate" style={{ tableLayout: 'fixed', borderSpacing: 0 }}>
              <colgroup>
                <col style={{ width: '4%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '18%' }} />
                <col style={{ width: '14%' }} />
                <col style={{ width: '28%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '6%' }} />
              </colgroup>
              <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                <tr style={{ background: 'linear-gradient(180deg, #3679bd, #21568f)', boxShadow: '0 4px 12px rgba(3,17,38,0.36), inset 0 1px 0 rgba(255,255,255,0.2)' }}>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center whitespace-nowrap" style={{ color: '#ffe08a', borderRight: '1px solid rgba(255,224,138,0.2)', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.68rem, 1.08vw, 1.125rem)' }}>STT</th>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center whitespace-nowrap" style={{ color: '#ffe08a', borderRight: '1px solid rgba(255,224,138,0.2)', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.68rem, 1.08vw, 1.125rem)' }}>Khách Hàng</th>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center whitespace-nowrap" style={{ color: '#ffe08a', borderRight: '1px solid rgba(255,224,138,0.2)', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.68rem, 1.08vw, 1.125rem)' }}>TVV</th>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center whitespace-nowrap" style={{ color: '#ffe08a', borderRight: '1px solid rgba(255,224,138,0.2)', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.68rem, 1.08vw, 1.125rem)' }}>Phí Đầu Tư</th>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center" style={{ color: '#ffe08a', borderRight: '1px solid rgba(255,224,138,0.2)', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.68rem, 1.08vw, 1.125rem)' }}>Quà Tặng</th>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center whitespace-nowrap" style={{ color: '#ffe08a', borderRight: '1px solid rgba(255,224,138,0.2)', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.68rem, 1.08vw, 1.125rem)' }}>Giá Trị</th>
                  <th className="py-3.5 font-bold uppercase tracking-wide text-center" style={{ color: '#ffe08a', borderBottom: '2px solid rgba(255,224,138,0.55)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.6rem, 0.9vw, 1rem)' }}>Ghi Chú</th>
                </tr>
              </thead>
              <tbody ref={scrollWrapperRef} style={{ willChange: autoScroll ? 'transform' : 'auto' }}>
                  {(autoScroll ? [desktopCustomers, desktopCustomers] : [desktopCustomers]).flat().map((c, idx) => {
                    const realIdx = idx % desktopCustomers.length;
                    const realC = desktopCustomers[realIdx];
                    const copyIndex = autoScroll && idx >= desktopCustomers.length ? 1 : 0;
                    const isNew = copyIndex === 0 && newlyAddedIds.has(realC.id);
                    const mcHighlight = customerHighlight(realC.mcHighlight);
                    const tint = highlightTint(mcHighlight);
                    const baseRowBackground = realIdx % 2 === 0 ? 'rgba(224,242,254,0.14)' : 'rgba(15,55,105,0.08)';
                    const rowBackground = mcHighlight
                      ? `linear-gradient(${tint}, ${tint}), ${baseRowBackground}`
                      : baseRowBackground;
                    return (
                      <motion.tr
                        key={`${realC.id}-${copyIndex}`}
                        className="transition-colors duration-100"
                        data-mc-highlight={mcHighlight || undefined}
                        initial={isNew ? { background: 'rgba(255,224,138,0.5)', opacity: 0.72 } : false}
                        animate={isNew ? {
                          background: rowBackground,
                          opacity: 1,
                        } : {
                          background: rowBackground,
                        }}
                        transition={isNew ? {
                          opacity: { duration: 0.22, ease: 'easeOut' },
                          background: { duration: 1.8, ease: 'easeOut' },
                        } : { duration: 0.4 }}
                        style={{
                          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)',
                        }}
                        onMouseEnter={e => { if (!isNew && !mcHighlight) e.currentTarget.style.background = 'rgba(240,249,255,0.2)'; }}
                        onMouseLeave={e => { if (!isNew) e.currentTarget.style.background = rowBackground; }}
                      >
                        <td className="py-3 px-1 text-center font-bold whitespace-nowrap" style={{ color: '#bae6fd', borderRight: '1px solid rgba(219,234,254,0.28)', borderBottom: '1px solid rgba(219,234,254,0.24)', textShadow: '0 1px 4px rgba(0,0,0,0.45)', fontSize: 'clamp(0.8rem, 1.2vw, 1.2rem)' }}>{realIdx + 1}</td>
                        <td className="py-3 px-[clamp(0.25rem,0.8vw,0.75rem)] text-left font-bold whitespace-nowrap" style={{ color: '#f8fafc', borderRight: '1px solid rgba(219,234,254,0.28)', borderBottom: '1px solid rgba(219,234,254,0.24)', fontSize: fitCellFontSize(titleCase(realC.name)), textShadow: '0 1px 4px rgba(0,0,0,0.45)', verticalAlign: 'middle' }}>
                          {titleCase(realC.name)}
                        </td>
                        <td className="py-3 px-[clamp(0.25rem,0.8vw,0.75rem)] text-left whitespace-nowrap" style={{ color: '#dbeafe', borderRight: '1px solid rgba(219,234,254,0.28)', borderBottom: '1px solid rgba(219,234,254,0.24)', fontSize: fitCellFontSize(titleCase(realC.advisor)), textShadow: '0 1px 4px rgba(0,0,0,0.45)', verticalAlign: 'middle' }}>{titleCase(realC.advisor) || '—'}</td>
                        <td className="py-3 px-[clamp(0.2rem,0.65vw,0.7rem)] text-center font-bold whitespace-nowrap" style={{ color: '#34ff8a', borderRight: '1px solid rgba(255,224,138,0.25)', borderBottom: '1px solid rgba(255,224,138,0.22)', fontSize: 'clamp(0.76rem, 1.22vw, 1.2rem)', textShadow: '0 0 10px rgba(52,255,138,0.5), 0 1px 4px rgba(0,0,0,0.6)', verticalAlign: 'middle' }}>
                          {formatVND(realC.investmentFee * 1e6)}
                        </td>
                        <td className="py-3 px-[clamp(0.25rem,0.7vw,0.75rem)] text-left font-semibold" style={{ color: '#34ff8a', borderRight: '1px solid rgba(255,224,138,0.25)', borderBottom: '1px solid rgba(255,224,138,0.22)', fontSize: 'clamp(0.78rem, 1.18vw, 1.18rem)', textShadow: '0 0 10px rgba(52,255,138,0.5), 0 1px 4px rgba(0,0,0,0.6)', verticalAlign: 'middle', wordBreak: 'break-word' }}>
                          <span className="inline-flex items-start gap-[clamp(0.25rem,0.6vw,0.5rem)]">
                            <Gift className="w-4 h-4 lg:w-5 lg:h-5 flex-shrink-0 mt-0.5" style={{ color: '#ff4d7a', filter: 'drop-shadow(0 0 4px rgba(255,77,122,0.6))' }} />
                            <span style={{ lineHeight: '1.3' }}>{store.getGiftByFee(realC.investmentFee).name || '—'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-[clamp(0.2rem,0.55vw,0.65rem)] text-center font-bold whitespace-nowrap" style={{ color: '#34ff8a', borderRight: '1px solid rgba(255,224,138,0.25)', borderBottom: '1px solid rgba(255,224,138,0.22)', fontSize: 'clamp(0.74rem, 1.16vw, 1.18rem)', textShadow: '0 0 10px rgba(52,255,138,0.5), 0 1px 4px rgba(0,0,0,0.6)', verticalAlign: 'middle' }}>
                          {formatVND(store.getGiftByFee(realC.investmentFee).value)}
                        </td>
                        <td className="py-1 px-2" style={{ borderBottom: '1px solid rgba(255,224,138,0.22)' }}>
                          <div className="flex flex-col items-center gap-0.5">
                            <StatusBadge status={realC.status} />
                            <button
                              onClick={() => store.toggleReceivedStatus(realC.id)}
                              className="p-0.5 rounded transition-colors"
                              style={{
                                background: realC.status === 'Đã nhận quà' ? 'rgba(16,185,129,0.2)' : 'rgba(255,224,138,0.1)',
                                color: realC.status === 'Đã nhận quà' ? '#00e676' : 'rgba(255,224,138,0.4)',
                              }}
                              title={realC.status === 'Đã nhận quà' ? 'Chưa nhận quà' : 'Đã nhận quà'}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
            </table>
          </div>
        )}
      </div>

      {/* === MOBILE CARDS (scrollable) === */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-2 pb-1 md:hidden">
        {eventMode === 'RECRUITMENT' ? (
          recruitmentLoading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }} className="w-10 h-10 rounded-full" style={{ border: '4px solid rgba(255,224,138,0.25)', borderTopColor: '#ffe08a' }} />
              <p className="mt-3 font-medium text-sm" style={{ color: '#ffe08a' }}>Đang tải ứng viên...</p>
            </div>
          ) : recruitmentFiltered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Users className="w-12 h-12 mb-2" style={{ color: 'rgba(255,224,138,0.25)' }} />
              <p className="text-lg font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>Chưa có ứng viên</p>
            </div>
          ) : (
            <div className="space-y-2">
              {recruitmentFiltered.map((candidate, idx) => (
                <div key={candidate.id} className="rounded-lg p-3 shadow-md" style={{ background: 'linear-gradient(145deg, rgba(31,67,124,0.96), rgba(17,46,92,0.96))', border: '1px solid rgba(245,216,112,0.48)' }}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(245,216,112,0.12)', color: '#ffe08a' }}>#{idx + 1}</span>
                        <h3 className="font-bold text-base" style={{ color: '#ffe08a' }}>{titleCase(candidate.name)}</h3>
                      </div>
                      <p className="mt-1 text-xs" style={{ color: 'rgba(219,234,254,0.78)' }}>CQL: {titleCase(candidate.advisor) || '—'}</p>
                    </div>
                    <div className="flex min-w-[54px] flex-col items-center gap-1 rounded-lg px-2 py-1.5" style={{ background: 'rgba(2,20,43,0.48)', border: '1px solid rgba(245,216,112,0.24)' }}>
                      {candidate.attending ? <Check className="h-6 w-6" strokeWidth={3.4} style={{ color: '#22c55e' }} /> : <span className="h-6" />}
                      <span className="max-w-[92px] text-[9px] font-bold text-center leading-tight" style={{ color: 'rgba(245,216,112,0.68)' }}>{recruitmentSettings.attendanceTitle}</span>
                    </div>
                  </div>
                  {candidate.note && <div className="mt-2 border-t pt-2 text-xs" style={{ borderColor: 'rgba(245,216,112,0.2)', color: 'rgba(248,250,252,0.78)' }}>{candidate.note}</div>}
                </div>
              ))}
            </div>
          )
        ) : store.isLoading ? (
          <div className="flex flex-col items-center justify-center py-16">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
              className="w-10 h-10 rounded-full"
              style={{ border: '4px solid rgba(255,224,138,0.25)', borderTopColor: '#ffe08a' }} />
            <p className="mt-3 font-medium text-sm" style={{ color: '#ffe08a' }}>Đang tải...</p>
          </div>
        ) : isEmpty ? (
          <div className="flex flex-col items-center justify-center py-16">
            <Users className="w-12 h-12 mb-2" style={{ color: 'rgba(255,224,138,0.25)' }} />
            <p className="text-lg font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>Chưa có khách hàng</p>
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((c, idx) => {
              const isNew = newlyAddedIds.has(c.id);
              const mcHighlight = customerHighlight(c.mcHighlight);
              const statusColors = mobileStatusColors(c.status);
              const mobileBackground = statusColors.background;
              return (
              <motion.div
                key={c.id}
                initial={isNew ? { opacity: 0, y: -16, scale: 0.96, background: 'rgba(255,224,138,0.5)', boxShadow: '0 0 14px rgba(255,224,138,0.4)' } : { opacity: 0, y: 10 }}
                animate={isNew ? {
                  opacity: 1, y: 0, scale: 1,
                  background: mobileBackground,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                } : { opacity: 1, y: 0 }}
                transition={isNew ? {
                  opacity: { duration: 0.4, ease: 'easeOut' },
                  y: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
                  scale: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
                  background: { duration: 2, ease: 'easeOut' },
                  boxShadow: { duration: 2, ease: 'easeOut' },
                } : { duration: 0.25, delay: idx * 0.03 }}
                className="mobile-customer-card rounded-lg shadow-md overflow-hidden"
                data-customer-status={c.status}
                style={{
                  background: isNew ? undefined : mobileBackground,
                  border: `1px solid ${statusColors.border}`,
                  borderLeft: `5px solid ${statusColors.border}`,
                  boxShadow: '0 8px 24px rgba(2,12,27,0.22), inset 0 1px 0 rgba(255,255,255,0.08)',
                }}
              >
                <div className="p-3 cursor-pointer" onClick={() => setExpandedMobile(expandedMobile === c.id ? null : c.id)}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <StatusBadge status={c.status} mobile />
                    {mcHighlight && <span aria-label="Màu đánh dấu MC" className="h-3 w-3 rounded-full ring-1 ring-white/60" style={{ background: mcHighlight === 'green' ? '#4ade80' : mcHighlight === 'pink' ? '#fb7185' : '#facc15' }} />}
                  </div>
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(255,224,138,0.12)', color: '#ffe08a' }}>#{idx + 1}</span>
                      <h3 className="font-bold text-base" style={{ color: '#ffe08a' }}>
                        {titleCase(c.name)}
                      </h3>
                    </div>
                    {expandedMobile === c.id ? <ChevronUp className="w-4 h-4" style={{ color: '#ffe08a' }} /> : <ChevronDown className="w-4 h-4" style={{ color: '#ffe08a' }} />}
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-xs" style={{ color: 'rgba(255,224,138,0.6)' }}>{titleCase(c.advisor) || '—'}</span>
                    <span className="text-xs font-mono font-bold" style={{ color: '#00e676' }}>{formatVND(c.investmentFee * 1e6)}</span>
                  </div>
                </div>
                <AnimatePresence>
                  {expandedMobile === c.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-3 pb-3 space-y-1.5 pt-2 text-xs" style={{ borderTop: '1px solid rgba(255,224,138,0.15)' }}>
                        <div className="flex justify-between">
                          <span style={{ color: 'rgba(255,224,138,0.6)' }}>Quà</span>
                          <span className="font-semibold" style={{ color: '#e8b84a' }}>{store.getGiftByFee(c.investmentFee).name || '—'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span style={{ color: 'rgba(255,224,138,0.6)' }}>Giá trị</span>
                          <span className="font-mono font-bold" style={{ color: '#e8b84a' }}>{formatVND(store.getGiftByFee(c.investmentFee).value)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span style={{ color: 'rgba(255,224,138,0.6)' }}>Ghi chú</span>
                          <span style={{ color: 'rgba(255,224,138,0.7)' }}>{c.note || '—'}</span>
                        </div>
                        <div className="flex justify-between items-center pt-1">
                          <StatusBadge status={c.status} />
                          <div className="flex gap-1.5">
                            <motion.button whileTap={{ scale: 0.9 }} onClick={() => store.toggleReceivedStatus(c.id)}
                              className="p-1.5 rounded" style={{ background: 'rgba(16,185,129,0.2)', color: '#00e676' }}>
                              <Check className="w-3.5 h-3.5" />
                            </motion.button>
                            <motion.button whileTap={{ scale: 0.9 }} onClick={() => { const event = new CustomEvent('editCustomer', { detail: c }); window.dispatchEvent(event); }}
                              className="p-1.5 rounded" style={{ background: 'rgba(255,224,138,0.1)', color: '#ffe08a' }}>
                              <Pencil className="w-3.5 h-3.5" />
                            </motion.button>
                            <DeleteConfirmModal customerId={c.id} customerName={c.name} />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* === FIXED BOTTOM: SEARCH, FILTER & SCROLL TOGGLE - Full Width === */}
      <div className="flex-shrink-0 px-2 md:px-5 py-2" style={{ background: 'rgba(15,34,64,0.96)', borderTop: '1px solid rgba(255,224,138,0.3)' }}>
        <div className="w-full flex flex-col md:flex-row gap-2 md:items-center">
          <div className="relative w-full md:flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: '#ffe08a' }} />
            <input
              type="text"
              placeholder={eventMode === 'RECRUITMENT' ? 'Tìm ứng viên, CQL...' : 'Tìm tên, TVV...'}
              value={store.searchKeyword}
              onChange={(e) => store.setSearchKeyword(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-lg text-sm outline-none transition-all"
              style={{
                border: '1px solid rgba(255,224,138,0.3)',
                background: 'rgba(20,42,82,0.9)',
                color: '#ffe08a',
              }}
            />
          </div>
          <div className="grid grid-cols-4 gap-2 md:flex md:items-center">
            <select
              value={store.statusFilter}
              onChange={(e) => store.setStatusFilter(e.target.value)}
              className="w-full px-1.5 md:px-3 py-2 rounded-lg text-xs md:text-sm outline-none transition-all cursor-pointer"
              style={{
                border: '1px solid rgba(255,224,138,0.3)',
                background: 'rgba(20,42,82,0.9)',
                color: '#ffe08a',
              }}
            >
              <option value="">Tất cả</option>
              {eventMode === 'RECRUITMENT' ? (
                <>
                  <option value="Chưa nhận quà">Tham dự BVLN T8</option>
                  <option value="Không nhận quà">Không tham dự</option>
                </>
              ) : (
                <>
                  <option value="Đã nhận quà">Đã nhận</option>
                  <option value="Chưa nhận quà">Chưa nhận</option>
                  <option value="Không nhận quà">Không nhận</option>
                </>
              )}
            </select>
            <select
              disabled={eventMode === 'RECRUITMENT'}
              value={store.giftTierFilter}
              onChange={(e) => store.setGiftTierFilter(e.target.value)}
              className="w-full px-1.5 md:px-3 py-2 rounded-lg text-xs md:text-sm outline-none transition-all cursor-pointer"
              style={{
                border: '1px solid rgba(255,224,138,0.3)',
                background: 'rgba(20,42,82,0.9)',
                color: '#ffe08a',
              }}
            >
              <option value="">{eventMode === 'RECRUITMENT' ? 'Quà: không áp dụng' : 'Tất cả quà'}</option>
              {store.giftTiers
                .slice()
                .sort((a, b) => a.order - b.order)
                .map(tier => (
                  <option key={tier.id} value={tier.giftName}>{tier.giftName}</option>
                ))}
            </select>
            {/* Auto-scroll toggle */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setAutoScroll(!autoScroll)}
              className="w-full flex items-center justify-center gap-1.5 px-1.5 md:px-3 py-2 rounded-lg border text-sm font-semibold transition-all whitespace-nowrap"
              style={{
                background: autoScroll ? 'rgba(16,185,129,0.2)' : 'rgba(20,42,82,0.9)',
                borderColor: autoScroll ? 'rgba(52,211,153,0.4)' : 'rgba(255,224,138,0.3)',
                color: autoScroll ? '#00e676' : 'rgba(255,224,138,0.5)',
              }}
              title={autoScroll ? 'Tắt cuộn tự động' : 'Bật cuộn tự động'}
            >
              {autoScroll ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span className="text-xs hidden md:inline">{autoScroll ? 'Dừng cuộn' : 'Cuộn tự động'}</span>
            </motion.button>
            {/* Download Excel export */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleExportExcel}
              className="w-full flex items-center justify-center gap-1.5 px-1.5 md:px-3 py-2 rounded-lg border text-sm font-semibold transition-all whitespace-nowrap"
              style={{
                background: 'rgba(20,42,82,0.9)',
                borderColor: 'rgba(255,224,138,0.3)',
                color: '#ffe08a',
              }}
              title={eventMode === 'RECRUITMENT' ? 'Tải Excel danh sách ứng viên' : 'Tải file Excel (khách hàng + trúng giải)'}
            >
              <FileDown className="w-4 h-4" />
              <span className="text-xs hidden md:inline">Tải Excel</span>
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
}

