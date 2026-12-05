'use client';

import { compareCustomerFees, isCustomerSortDirection } from '@/lib/customer-sort';
import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  ArrowLeft, ArrowDown, ArrowUp, Users, Gift, Crown, Settings, Trash2,
  Check, X, Send, Wifi, WifiOff,
  Play, Pause, RefreshCw, Edit3,
  Diamond, Image as ImageIcon, Search, SlidersHorizontal, MonitorCheck, RotateCcw, History, ArrowUpDown, MonitorUp
} from 'lucide-react';
import { SettingsModal } from '@/components/investment-app/SettingsModal';
import './remote-silver.css';
import './remote-touch.css';
import { subscribeCommands, subscribeCommandHealth, refreshCommands } from '@/lib/command-feed';

// Types
type McHighlight = '' | 'green' | 'pink' | 'yellow';

interface Customer {
  id: string;
  name: string;
  advisor: string;
  investmentFee: number;
  gift: string;
  giftValue: number;
  status: string;
  note: string;
  mcRead: boolean;
  mcHighlight?: McHighlight;
}

interface GiftTier {
  id: string;
  minFee: number;
  maxFee: number;
  giftName: string;
  giftValue: number;
  order: number;
}

interface DrawPrize {
  id: string;
  name: string;
  quantity: number;
  gift: string;
  order: number;
}

interface EventInfo {
  id: string;
  name: string;
  date: string;
  location: string;
  bannerImage?: string | null;
  bannerImage2?: string | null;
}

type EventMode = 'CUSTOMER' | 'RECRUITMENT';

function titleCase(str: string) {
  if (!str) return '';
  return str.split(/\s+/).map(word => {
    if (!word) return word;
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }).join(' ');
}

function upsertCustomer(list: Customer[], customer: Customer) {
  const exists = list.some(item => item.id === customer.id);
  const next = exists
    ? list.map(item => item.id === customer.id ? { ...item, ...customer } : item)
    : [...list, customer];
  return next.sort((a, b) => b.investmentFee - a.investmentFee);
}

export default function RemotePage() {
  // Data state
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [giftTiers, setGiftTiers] = useState<GiftTier[]>([]);
  const [drawPrizes, setDrawPrizes] = useState<DrawPrize[]>([]);
  const [eventInfo, setEventInfo] = useState<EventInfo>({ id: 'default', name: '', date: '', location: '' });
  const [isLoading, setIsLoading] = useState(true);
  // event-mode-recruitment-v1
  const [eventMode, setEventMode] = useState<EventMode>('CUSTOMER');
  // remote-recruitment-audit-v1
  const [recruitmentSettings, setRecruitmentSettings] = useState({
    name: 'SỰ KIỆN TUYỂN DỤNG',
    date: '',
    location: '',
    attendanceTitle: 'Tham dự BVLN tháng 8',
  });

  // Separate local customer tools from projector commands.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [displaySearch, setDisplaySearch] = useState('');
  const [displayStatus, setDisplayStatus] = useState('');
  const [displayGift, setDisplayGift] = useState('');
  const [displaySort, setDisplaySort] = useState<'asc' | 'desc'>('desc');
  const [checkResult, setCheckResult] = useState('');
  const [utilityBusy, setUtilityBusy] = useState(false);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const customerSaveRef = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [giftFilter, setGiftFilter] = useState('');
  const [sortDirection, setSortDirection] = useState<'desc' | 'asc'>('desc');
  const [sortSaving, setSortSaving] = useState(false);
  const sortWritePending = useRef(false);
  const sortWriteVersion = useRef(0);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formAdvisor, setFormAdvisor] = useState('');
  const [formFee, setFormFee] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formStatus, setFormStatus] = useState<'Chưa nhận quà' | 'Không nhận quà'>('Chưa nhận quà');

  // Connection status
  const [loadError, setLoadError] = useState('');
  const [feedOnline, setFeedOnline] = useState(false);
  const [displayOnline, setDisplayOnline] = useState(false);
  const [connectionError, setConnectionError] = useState('Đang kết nối…');
  const mutationVersion = useRef(0);
  const [formOpen, setFormOpen] = useState(false);
  const [pendingCustomers, setPendingCustomers] = useState<Set<string>>(new Set());
  const pendingCustomerIds = useRef(new Set<string>());
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const loadInFlightRef = useRef(false);

  useEffect(()=>{let lock:WakeLockSentinel|null=null;let stopped=false;const acquire=async()=>{if(stopped||document.hidden||!('wakeLock' in navigator))return;try{lock=await navigator.wakeLock.request('screen');if(stopped)await lock.release();}catch{}};void acquire();document.addEventListener('visibilitychange',acquire);return()=>{stopped=true;document.removeEventListener('visibilitychange',acquire);void lock?.release();};},[]);

  // Notification helper — shows a small bottom-right toast
  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 1800);
  }, []);

  // Load all data
  const loadAll = useCallback(async () => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    try {
      const version=mutationVersion.current;
      const response=await fetch('/api/remote-state',{cache:'no-store'});
      const data=await response.json<any>();
      if(!response.ok||!data.success)throw new Error('Chưa tải được dữ liệu Remote');
      if(version!==mutationVersion.current)return;
      setEventMode(data.mode);
      setRecruitmentSettings(data.recruitmentSettings);
      setCustomers(previous=>{
        const current=new Map(previous.map(c=>[c.id,c]));
        return data.customers.map((c:Customer)=>pendingCustomerIds.current.has(c.id)?current.get(c.id)||c:c);
      });
      setGiftTiers(data.tiers);setDrawPrizes(data.prizes);setEventInfo(data.eventInfo);
      setLastSync(new Date());
    } catch (error) {
      console.error('Failed to load data:', error);
      // remote-runtime-reliability-v1: lần đồng bộ mới nhất lỗi thì không giữ đèn kết nối xanh từ dữ liệu cũ.
      setLastSync(null);setLoadError('Chưa tải được danh sách. Kiểm tra kết nối rồi thử lại.');
    } finally {
      setIsLoading(false);
      loadInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // A fallback reconciliation protects against a missed/expired broadcast.
  // Normal changes arrive through REFRESH_DATA below, so this is only a safety net.
  useEffect(() => {
    const interval = setInterval(() => { if (!document.hidden && navigator.onLine) void loadAll(); }, 4000);
    return () => clearInterval(interval);
  }, [loadAll]);

  // Listen for broadcast refreshes too. Previously Remote only pushed commands
  // outward and waited up to 15 seconds to learn about edits made on Main.
  const processedRefreshIdsRef = useRef<Set<string>>(new Set());
  useEffect(()=>subscribeCommandHealth(health=>{setFeedOnline(health.connected);setConnectionError(health.error||'Đang kết nối…');}),[]);
  useEffect(()=>subscribeCommands(async data=>{
    setDisplayOnline(!!data.display?.online);
    if(isCustomerSortDirection(data.sortDirection)&&!sortWritePending.current)setDisplaySort(data.sortDirection);
    let reload=false;
    for(const cmd of data.commands){
      if(!['REFRESH_DATA','SET_EVENT_MODE','REFRESH_RECRUITMENT_SETTINGS'].includes(cmd.command)||processedRefreshIdsRef.current.has(cmd.id))continue;
      processedRefreshIdsRef.current.add(cmd.id);reload=true;
    }
    if(processedRefreshIdsRef.current.size>240)processedRefreshIdsRef.current=new Set([...processedRefreshIdsRef.current].slice(-120));
    if(reload)await loadAll();
  }),[loadAll]);
  useEffect(()=>{const resume=()=>{if(!document.hidden){void loadAll();refreshCommands();}};window.addEventListener('online',resume);document.addEventListener('visibilitychange',resume);return()=>{window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume);};},[loadAll]);

  const switchEventMode = useCallback(async (mode: EventMode) => {
    if (mode === eventMode) return;
    mutationVersion.current++;
    try {
      const response = await fetch('/api/event-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await response.json<any>();
      if (!data.success) {
        notify(data.error || 'Không thể đổi chế độ sự kiện', 'error');
        return;
      }

      setEventMode(mode);
      setSearchKeyword('');
      setStatusFilter('');
      setGiftFilter('');
      setFormName('');
      setFormAdvisor('');
      setFormFee('');
      setFormNote('');
      setFormStatus('Chưa nhận quà');
      setEditingCustomer(null);

      const listResponse = await fetch(mode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/customers', { cache: 'no-store' });
      const listData = await listResponse.json<any>();
      if (mode === 'RECRUITMENT') {
        if (listData.success) setCustomers(listData.candidates || []);
        const settingsResponse = await fetch('/api/recruitment-settings', { cache: 'no-store' });
        const settingsData = await settingsResponse.json<any>();
        if (settingsData.success && settingsData.settings) setRecruitmentSettings(settingsData.settings);
      } else if (listData.success) {
        setCustomers(listData.customers || []);
      }
      setLastSync(new Date());
      notify(mode === 'RECRUITMENT' ? 'Đã chuyển sang Sự kiện tuyển dụng' : 'Đã chuyển sang HNKH');
    } catch {
      notify('Lỗi chuyển chế độ sự kiện', 'error');
    }
  }, [eventMode, notify]);

  // Send command to main app
  const executeCommand = useCallback(async (
    command: string,
    payload: Record<string, unknown> = {},
    options: { quiet?: boolean } = {},
  ) => {
    if (eventMode === 'RECRUITMENT' && command === 'REFRESH_DATA') {
      payload = { ...payload, scope: 'recruitment' };
    }
    if (eventMode === 'RECRUITMENT' && (command === 'MARK_ALL_RECEIVED' || command === 'MARK_ALL_NOT_RECEIVED')) {
      try {
        const status = command === 'MARK_ALL_RECEIVED' ? 'Chưa nhận quà' : 'Không nhận quà';
        const response = await fetch('/api/recruitment-candidates', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        const data = await response.json<any>();
        if (data.success) {
          await loadAll();
          notify(command === 'MARK_ALL_RECEIVED' ? 'Đã đánh dấu tất cả tham dự' : 'Đã bỏ đánh dấu tham dự');
          return true;
        }
      } catch {
        notify('Lỗi cập nhật ứng viên', 'error');
      }
      return false;
    }
    try {
      const res = await fetch('/api/commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command, payload, requestId: crypto.randomUUID() }),
      });
      const data = await res.json<any>();
      if (data.success) {
        if (!options.quiet) notify(command==='START_SPIN'?'Đã gửi lệnh quay':command==='STOP_SPIN'?'Đã gửi lệnh dừng':'Đã gửi tới màn hình chiếu');
        return true;
      }
      if (!options.quiet) notify(data.error || 'Lệnh không được thiết bị nhận', 'error');
    } catch {
      notify('Lỗi gửi lệnh', 'error');
    }
    return false;
  }, [notify, eventMode, loadAll]);

  const commandInFlight = useRef(new Set<string>());
  const sendCommand = useCallback(async (command: string, payload: Record<string, unknown> = {}, options: { quiet?: boolean } = {}) => {
    if(!navigator.onLine||!feedOnline){notify('Chưa kết nối. Lệnh chưa được gửi, vui lòng thử lại.','error');return false;}
    if (commandInFlight.current.has(command)) return false;
    commandInFlight.current.add(command);
    try { return await executeCommand(command, payload, options); }
    finally { commandInFlight.current.delete(command); }
  }, [executeCommand, feedOnline, notify]);

  // Local customer filters never broadcast. Projector controls live in their own tab.
  const applyDisplayFilters = async (clear = false) => {
    const results = await Promise.all([
      sendCommand('SET_SEARCH', { keyword: clear ? '' : displaySearch }, { quiet: true }),
      sendCommand('SET_STATUS_FILTER', { status: clear ? '' : displayStatus }, { quiet: true }),
      sendCommand('SET_GIFT_FILTER', { giftName: clear ? '' : displayGift }, { quiet: true }),
    ]);
    if (results.every(Boolean)) {
      if (clear) { setDisplaySearch(''); setDisplayStatus(''); setDisplayGift(''); }
      notify(clear ? 'Đã xóa bộ lọc màn hình chiếu' : 'Đã áp dụng bộ lọc màn hình chiếu');
    } else notify('Chưa gửi đủ bộ lọc. Vui lòng thử lại.', 'error');
  };

  const updateDisplayFilter = async (kind: 'search' | 'status' | 'gift', value: string) => {
    if (kind === 'search') setDisplaySearch(value);
    if (kind === 'status') setDisplayStatus(value);
    if (kind === 'gift') setDisplayGift(value);
    const command = kind === 'search' ? 'SET_SEARCH' : kind === 'status' ? 'SET_STATUS_FILTER' : 'SET_GIFT_FILTER';
    const payload = kind === 'search' ? { keyword: value } : kind === 'status' ? { status: value } : { giftName: value };
    if (!await sendCommand(command, payload, { quiet: true })) notify('Chưa đồng bộ được bộ lọc lên màn hình.', 'error');
  };
  const checkConnection = async () => {
    if (utilityBusy) return;
    setUtilityBusy(true);
    try {
      const response = await fetch('/api/event-operations', { cache: 'no-store' });
      const data = await response.json<any>();
      if (!response.ok || !data.success) throw new Error('Chưa kết nối được máy chủ');
      setCheckResult(data.display?.online ? 'Máy chủ và màn hình trình chiếu đang kết nối.' : 'Máy chủ đã kết nối. Màn hình trình chiếu chưa online.');
    } catch { setCheckResult('Chưa kết nối được máy chủ. Kiểm tra Internet rồi thử lại.'); }
    finally { setUtilityBusy(false); }
  };
  const undoLastAction = async () => {
    if (utilityBusy) return;
    setUtilityBusy(true);
    try {
      const response = await fetch('/api/undo-actions', { cache: 'no-store' });
      const data = await response.json<any>();
      if (!response.ok || !data.success) throw new Error(data.error);
      if (!data.action) { notify('Không có thao tác để hoàn tác'); return; }
      if (!confirm(data.action.description + '?')) return;
      const result = await fetch('/api/undo-actions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: data.action.id }) });
      const saved = await result.json<any>();
      if (!result.ok || !saved.success) throw new Error(saved.error);
      await loadAll(); notify('Đã hoàn tác');
    } catch { notify('Không thể hoàn tác. Vui lòng thử lại.', 'error'); }
    finally { setUtilityBusy(false); }
  };

  // Save customer (add or edit)
  const saveCustomer = useCallback(async () => {
    if (!formName.trim()) {
      notify(eventMode === 'RECRUITMENT' ? 'Vui lòng nhập tên ứng viên' : 'Vui lòng nhập tên khách hàng', 'error');
      return;
    }
    if (customerSaveRef.current) return;
    mutationVersion.current++;
    customerSaveRef.current = true; setIsSavingCustomer(true);
    try {
      const body: Record<string, unknown> = {
        name: formName.trim(),
        advisor: formAdvisor.trim(),
        investmentFee: parseFloat(formFee) || 0,
        note: formNote.trim(),
        // For new customers use the selected status; for edits preserve Đã nhận if already received
        status: editingCustomer
          ? (editingCustomer.status === 'Đã nhận quà' ? 'Đã nhận quà' : formStatus)
          : formStatus,
      };
      if (editingCustomer) {
        body.id = editingCustomer.id;
      }
      const res = await fetch(eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json<any>();
      if (data.success) {
        notify(eventMode === 'RECRUITMENT'
          ? (editingCustomer ? 'Đã cập nhật ứng viên' : 'Đã thêm ứng viên')
          : (editingCustomer ? 'Đã cập nhật khách hàng' : 'Đã thêm khách hàng'));
        if (data.customer) {
          setCustomers(prev => upsertCustomer(prev, data.customer));
          setLastSync(new Date());
        }
        resetForm();
        setFormOpen(false);
        void sendCommand('REFRESH_DATA', { scope: eventMode === 'RECRUITMENT' ? 'recruitment' : 'customers' }, { quiet: true });
      } else {
        notify(data.error || 'Lỗi lưu khách hàng', 'error');
      }
    } catch {
      notify('Lỗi kết nối', 'error');
    } finally { customerSaveRef.current = false; setIsSavingCustomer(false); }
  }, [formName, formAdvisor, formFee, formNote, formStatus, editingCustomer, notify, sendCommand, eventMode]);

  // Delete customer
  const deleteCustomer = useCallback(async (id: string) => {
    mutationVersion.current++;
    try {
      const res = await fetch((eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates?id=' : '/api/customers?id=') + id, { method: 'DELETE' });
      const data = await res.json<any>();
      if (data.success) {
        notify(eventMode === 'RECRUITMENT' ? 'Đã xóa ứng viên' : 'Đã xóa khách hàng');
        setCustomers(prev => prev.filter(customer => customer.id !== id));
        setLastSync(new Date());
        void sendCommand('REFRESH_DATA', { scope: 'customers' }, { quiet: true });
      }
    } catch {
      notify('Lỗi xóa khách hàng', 'error');
    }
  }, [notify, sendCommand, eventMode]);

  // Reset form (keeps form visible)
  const resetForm = () => {
    setFormName('');
    setFormAdvisor('');
    setFormFee('');
    setFormNote('');
    setFormStatus('Chưa nhận quà');
    setEditingCustomer(null);
  };

  // Start editing
  const startEdit = (c: Customer) => {
    setFormOpen(true);
    setFormName(c.name);
    setFormAdvisor(c.advisor);
    setFormFee(eventMode === 'RECRUITMENT' ? '' : String(c.investmentFee));
    setFormNote(c.note);
    setFormStatus(c.status === 'Không nhận quà' ? 'Không nhận quà' : 'Chưa nhận quà');
    setEditingCustomer(c);
    // Scroll to top so form is visible
    formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  // Set specific status for a customer
  const setStatus = useCallback(async (id: string, status: string) => {
    const customer=customers.find(c=>c.id===id);
    if(!customer||pendingCustomerIds.current.has(id)||customer.status===status)return;
    mutationVersion.current++;pendingCustomerIds.current.add(id);setPendingCustomers(new Set(pendingCustomerIds.current));
    setCustomers(previous=>previous.map(c=>c.id===id?{...c,status}:c));
    try{
      const recruitment=eventMode==='RECRUITMENT';
      const response=await fetch(recruitment?'/api/recruitment-candidates':'/api/customers',{method:recruitment?'POST':'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(recruitment?{...customer,status}:{id,status})});
      const data=await response.json<any>();if(!response.ok||!data.success)throw Error('Chưa lưu được trạng thái');
      if(data.customer)setCustomers(previous=>upsertCustomer(previous,data.customer));
      setLastSync(new Date());void sendCommand('REFRESH_DATA',{scope:'customers'},{quiet:true});
    }catch{setCustomers(previous=>previous.map(c=>c.id===id?customer:c));notify('Chưa lưu được. Trạng thái đã được khôi phục.','error');}
    finally{mutationVersion.current++;pendingCustomerIds.current.delete(id);setPendingCustomers(new Set(pendingCustomerIds.current));}
  },[customers,eventMode,notify,sendCommand]);

  // Three mutually-exclusive highlight markers for the main customer list.
  // Selecting the active color again clears it; selecting another color replaces it.
  const setMcHighlight = useCallback(async (id: string, color: Exclude<McHighlight, ''>) => {
    const customer = customers.find(item => item.id === id);
    if (!customer) return;

    const previous = customer.mcHighlight || '';
    const next: McHighlight = previous === color ? '' : color;
    setCustomers(prev => prev.map(item => item.id === id ? { ...item, mcHighlight: next } : item));

    try {
      const res = await fetch('/api/customers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, mcHighlight: next }),
      });
      const data = await res.json<any>();
      if (!res.ok || !data.success) throw new Error(data.error || 'Không thể cập nhật');

      if (data.customer) {
        setCustomers(prev => upsertCustomer(prev, data.customer));
        setLastSync(new Date());
      }
      void sendCommand('REFRESH_DATA', { scope: 'customers' }, { quiet: true });
    } catch {
      setCustomers(prev => prev.map(item => item.id === id ? { ...item, mcHighlight: previous } : item));
      notify('Lỗi cập nhật màu đánh dấu', 'error');
    }
  }, [customers, notify, sendCommand]);

  // Get gift name by fee
  const getGiftByFee = (fee: number) => {
    const tier = giftTiers.find(t => fee >= t.minFee && fee <= t.maxFee);
    return tier ? tier.giftName : '';
  };

  // Filter customers
  const sortedCustomers = useMemo(() => {
    const keyword = searchKeyword.toLowerCase();
    return customers
      .filter(c => {
        const matchSearch = !keyword ||
          c.name.toLowerCase().includes(keyword) ||
          c.advisor.toLowerCase().includes(keyword);
        const matchStatus = !statusFilter || c.status === statusFilter;
        const matchingTier = giftTiers.find(tier => c.investmentFee >= tier.minFee && c.investmentFee <= tier.maxFee);
        const matchGift = eventMode === 'RECRUITMENT' || !giftFilter || matchingTier?.giftName === giftFilter;
        return matchSearch && matchStatus && matchGift;
      })
      .toSorted((a, b) => {
        if (eventMode === 'RECRUITMENT') {
          const direction = sortDirection === 'desc' ? 1 : -1;
          return a.name.localeCompare(b.name, 'vi') * direction;
        }
        return compareCustomerFees(a, b, sortDirection);
      });
  }, [customers, eventMode, giftFilter, giftTiers, searchKeyword, sortDirection, statusFilter]);

  // Stats
  const totalFee = customers.reduce((s, c) => s + c.investmentFee, 0);
  const getGiftValue = (fee: number) => {
    const tier = giftTiers.find(t => fee >= t.minFee && fee <= t.maxFee);
    return tier ? tier.giftValue : 0;
  };
  const totalGiftValue = customers.reduce((s, c) => s + getGiftValue(c.investmentFee), 0);

  const countChuaNhan = customers.filter(c => c.status === 'Chưa nhận quà').length;
  const countKhongNhan = customers.filter(c => c.status === 'Không nhận quà').length;

  function formatVND(v: number) {
    return new Intl.NumberFormat('vi-VN').format(v) + '₫';
  }

  const isRecruitment = eventMode === 'RECRUITMENT';
  const statusOptions = isRecruitment
    ? [{ value: 'Chưa nhận quà', label: recruitmentSettings.attendanceTitle }, { value: 'Không nhận quà', label: 'Không tham dự' }]
    : [{ value: 'Đã nhận quà', label: 'Đã nhận' }, { value: 'Chưa nhận quà', label: 'Chưa nhận' }, { value: 'Không nhận quà', label: 'Không nhận' }];
  const changeDisplaySort = async () => {
    if (sortWritePending.current) return;
    const next = displaySort === 'desc' ? 'asc' : 'desc';
    sortWritePending.current = true; sortWriteVersion.current += 1; setSortSaving(true);
    try {
      if (await sendCommand('SET_SORT_ORDER', { direction: next }, { quiet: true })) setDisplaySort(next);
      else notify('Chưa đồng bộ được thứ tự phí.', 'error');
    } finally { sortWritePending.current = false; sortWriteVersion.current += 1; setSortSaving(false); }
  };
  const confirmedCommand = async (command: string, message: string) => {
    if (confirm(message)) await sendCommand(command);
  };

  return (
    <div data-remote-silver className="remote-controller remote-silver">
      <header className="rs-header">
        <a href="/" className="rs-icon" title="Trang danh sách" aria-label="Trang danh sách"><ArrowLeft /></a>
        <h1>REMOTE</h1>
        <span className="rs-connection" data-online={feedOnline} title={lastSync ? `Đồng bộ lúc ${lastSync.toLocaleTimeString('vi-VN')}` : 'Chưa kết nối'}>
          {feedOnline ? <Wifi /> : <WifiOff />}<span>{feedOnline ? 'Đã đồng bộ' : 'Mất kết nối'}</span>
        </span>
      </header>
      {notification && <div className="rs-toast" role={notification.type === 'error' ? 'alert' : 'status'} data-error={notification.type === 'error'}>{notification.type === 'error' ? <X /> : <Check />}{notification.message}</div>}
      <div className="rs-sync-line" role="status" data-online={feedOnline}><span className="rs-sync-dot" />{feedOnline ? (displayOnline ? 'Màn hình chiếu đang kết nối' : 'Máy chủ đã kết nối · Chưa mở màn hình chiếu') : connectionError}</div>
      <main className="rs-body" aria-busy={isLoading}>
        <section className="rs-event-context"><div><span>{eventMode==='RECRUITMENT'?'Sự kiện tuyển dụng':'Hội nghị khách hàng'}</span><h2>{eventMode==='RECRUITMENT'?recruitmentSettings.name:eventInfo.name||'Sự kiện của bạn'}</h2></div><strong>{customers.length}<small>{eventMode==='RECRUITMENT'?'ứng viên':'khách hàng'}</small></strong></section>
        {loadError && <div className="rs-load-error" role="alert">{loadError}<button onClick={()=>void loadAll()}>Thử lại</button></div>}
        {isLoading ? <p className="rs-empty" role="status">Đang tải dữ liệu…</p> : <>
          <div hidden={settingsOpen} id="remote-customers" role="tabpanel" aria-labelledby="tab-customers">
            <div className="rs-filter-row" aria-label="Bộ lọc khách hàng trên Remote">
              <select aria-label="Lọc quà trên Remote" disabled={isRecruitment} value={giftFilter} onChange={e => setGiftFilter(e.target.value)}><option value="">{isRecruitment ? 'Không dùng quà' : 'Tất cả quà'}</option>{giftTiers.map(t => <option key={t.id} value={t.giftName}>{t.giftName}</option>)}</select>
              <label className="rs-search"><Search /><input aria-label="Tìm tên trên Remote" placeholder={isRecruitment ? 'Tên, CQL…' : 'Tên, TVV…'} value={searchKeyword} onChange={e => setSearchKeyword(e.target.value)} /></label>
              <select aria-label="Lọc trạng thái trên Remote" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">Trạng thái</option>{statusOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
            </div>
            <button className="rs-add-toggle" type="button" aria-expanded={formOpen} onClick={()=>{setFormOpen(open=>!open);if(editingCustomer)resetForm();}}>{formOpen?'Đóng biểu mẫu':isRecruitment?'+ Thêm ứng viên':'+ Thêm khách hàng'}</button>
            <form hidden={!formOpen} ref={formRef} className="rs-section rs-form" onSubmit={e => { e.preventDefault(); void saveCustomer(); }}>
              <div className="rs-section-heading"><h2>{editingCustomer ? 'Sửa' : 'Thêm'} {isRecruitment ? 'ứng viên' : 'khách hàng'}</h2>{editingCustomer && <button type="button" className="rs-icon" onClick={resetForm} aria-label="Hủy chỉnh sửa"><X /></button>}</div>
              <input aria-label={isRecruitment ? 'Tên ứng viên' : 'Tên khách hàng'} placeholder={isRecruitment ? 'Tên ứng viên *' : 'Tên khách hàng *'} value={formName} onChange={e => setFormName(e.target.value)} required autoComplete="off" />
              <div className={isRecruitment ? 'rs-form-one' : 'rs-form-grid'}>
                <input aria-label={isRecruitment ? 'CQL' : 'TVV'} placeholder={isRecruitment ? 'CQL' : 'TVV (Tư vấn viên)'} value={formAdvisor} onChange={e => setFormAdvisor(e.target.value)} />
                {!isRecruitment && <input aria-label="Phí đầu tư (Trđ)" type="number" inputMode="decimal" min="0" step="any" placeholder="Phí (Trđ)" value={formFee} onChange={e => setFormFee(e.target.value)} />}
              </div>
              <input aria-label="Ghi chú khách hàng" placeholder="Ghi chú (tùy chọn)" value={formNote} onChange={e => setFormNote(e.target.value)} />
              {!(editingCustomer && editingCustomer.status === 'Đã nhận quà') && <div className="rs-form-status">
                <button type="button" data-tone="amber" aria-pressed={formStatus === 'Chưa nhận quà'} onClick={() => setFormStatus('Chưa nhận quà')}>{isRecruitment ? 'Tham dự' : 'Chưa nhận quà'}</button>
                <button type="button" data-tone="red" aria-pressed={formStatus === 'Không nhận quà'} onClick={() => setFormStatus('Không nhận quà')}>{isRecruitment ? 'Không tham dự' : 'Không nhận quà'}</button>
              </div>}
              <button type="submit" className="rs-primary" disabled={isSavingCustomer}>{isSavingCustomer ? 'Đang lưu…' : editingCustomer ? 'Cập nhật' : isRecruitment ? 'Thêm ứng viên' : 'Thêm khách hàng'}</button>
            </form>
            <section className="rs-section rs-list" aria-label="Danh sách đã nhập">
              <h2>Danh sách đã nhập <span>({sortedCustomers.length}{sortedCustomers.length !== customers.length ? `/${customers.length}` : ''})</span></h2>
              <div className="rs-list-toolbar" aria-label="Sắp xếp và lọc danh sách Remote">
                <button type="button" className="rs-sort" onClick={() => setSortDirection(previous => previous === 'desc' ? 'asc' : 'desc')} aria-label={isRecruitment ? `Sắp xếp tên ${sortDirection === 'desc' ? 'Z đến A' : 'A đến Z'} trên Remote` : `Sắp xếp phí ${sortDirection === 'desc' ? 'thấp đến cao' : 'cao đến thấp'} trên Remote`}>
                  {sortDirection === 'desc' ? <ArrowDown /> : <ArrowUp />}{isRecruitment ? (sortDirection === 'desc' ? 'Tên A–Z' : 'Tên Z–A') : 'Phí'}
                </button>
                <select aria-label="Lọc trạng thái danh sách Remote" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">Tất cả trạng thái</option>{statusOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
                <select aria-label="Lọc quà danh sách Remote" disabled={isRecruitment} value={giftFilter} onChange={e => setGiftFilter(e.target.value)}><option value="">Tất cả quà</option>{giftTiers.map(t => <option key={t.id} value={t.giftName}>{t.giftName}</option>)}</select>
              </div>
              {sortedCustomers.length === 0 ? <p className="rs-empty">{customers.length ? 'Không có kết quả phù hợp bộ lọc.' : isRecruitment ? 'Chưa có ứng viên.' : 'Chưa có khách hàng.'}</p> : sortedCustomers.map(c => (
                <article key={c.id} className="rs-customer" data-status={c.status} data-customer-id={c.id} aria-busy={pendingCustomers.has(c.id)}>
                  <div className="rs-customer-top"><div className="rs-identity"><strong>{titleCase(c.name)}</strong><span>{isRecruitment ? 'CQL' : 'TVV'}: {titleCase(c.advisor) || '—'}</span></div><div className="rs-row-actions"><button className="rs-icon" type="button" onClick={() => startEdit(c)} aria-label={`Sửa ${c.name}`}><Edit3 /></button><button className="rs-icon rs-danger-icon" type="button" onClick={() => { if (confirm(`Xóa ${c.name}?`)) void deleteCustomer(c.id); }} aria-label={`Xóa ${c.name}`}><Trash2 /></button></div></div>
                  {!isRecruitment && <div className="rs-customer-details"><b>{c.investmentFee} <i>Trđ</i></b><span><Gift />{getGiftByFee(c.investmentFee) || 'Chưa có quà phù hợp'}</span></div>}
                  <span className="rs-status-badge" data-status={c.status}>{c.status === 'Đã nhận quà' ? <Check /> : c.status === 'Không nhận quà' ? <X /> : <History />}{isRecruitment ? (c.status === 'Không nhận quà' ? 'Không tham dự' : recruitmentSettings.attendanceTitle) : c.status}</span>
                  {c.note && <p className="rs-note">{c.note}</p>}
                  {!isRecruitment && <div className="rs-markers" aria-label={`Màu đánh dấu cho ${c.name}`}>{(['green', 'pink', 'yellow'] as const).map(color => <button type="button" key={color} data-marker={color} disabled={pendingCustomers.has(c.id)||!feedOnline} aria-pressed={c.mcHighlight === color} aria-label={`${c.mcHighlight === color ? 'Tắt' : 'Bật'} đánh dấu ${color === 'green' ? 'xanh lá' : color === 'pink' ? 'hồng' : 'vàng'} cho ${c.name}`} onClick={() => void setMcHighlight(c.id, color)}>{c.mcHighlight === color && <Check />}</button>)}</div>}
                  <div className="rs-customer-status">{statusOptions.map(status => <button key={status.value} type="button" data-status={status.value} disabled={pendingCustomers.has(c.id)||!feedOnline} aria-pressed={c.status === status.value} onClick={() => void setStatus(c.id, status.value)}>{c.status === status.value && <Check aria-hidden="true" />}{status.label}</button>)}</div>
                </article>
              ))}
            </section>
          </div>
          <div hidden={!settingsOpen} id="remote-control" role="tabpanel" aria-labelledby="tab-control">
            <div className="rs-mode" aria-label="Loại sự kiện"><button aria-pressed={!isRecruitment} onClick={() => void switchEventMode('CUSTOMER')}>HNKH</button><button aria-pressed={isRecruitment} onClick={() => void switchEventMode('RECRUITMENT')}>Sự kiện TD</button></div>
            <div className="rs-stats"><span>{isRecruitment ? 'UV' : 'KH'}: <b>{customers.length}</b></span><span>{isRecruitment ? 'Tham dự' : 'Phí'}: <b>{isRecruitment ? countChuaNhan : totalFee + ' Trđ'}</b></span><span>{isRecruitment ? 'Vắng' : 'Quà'}: <b>{isRecruitment ? countKhongNhan : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(totalGiftValue / 1e6) + ' Trđ'}</b></span></div>
            <div className="rs-status-counts"><span data-tone="amber">{isRecruitment ? 'Tham dự' : 'Chưa nhận'} <b>{countChuaNhan}</b></span>{!isRecruitment && <span data-tone="green">Đã nhận <b>{customers.filter(c => c.status === 'Đã nhận quà').length}</b></span>}<span data-tone="red">{isRecruitment ? 'Không tham dự' : 'Không nhận'} <b>{countKhongNhan}</b></span></div>
            <section className="rs-section"><h2><Diamond />Quay số</h2><div className="rs-spin-row"><button className="rs-spin rs-spin-start" onClick={() => void sendCommand('START_SPIN')}><Play />QUAY</button><button className="rs-spin rs-spin-stop" onClick={() => void sendCommand('STOP_SPIN')}><Pause />DỪNG</button><button className="rs-icon" title="Đặt lại kết quả quay số" aria-label="Đặt lại kết quả quay số" onClick={() => void confirmedCommand('RESET_WINNERS', 'Đặt lại danh sách trúng giải hiện tại?')}><RotateCcw /></button></div></section>
            <div className="rs-utilities" aria-label="Tiện ích điều khiển">
              <button className="rs-icon" title="Đồng bộ dữ liệu Remote" aria-label="Đồng bộ dữ liệu Remote" onClick={() => void loadAll()}><RefreshCw /><small>Đồng bộ</small></button>
              <button className="rs-icon" title="Cập nhật dữ liệu trên màn hình chiếu" aria-label="Cập nhật dữ liệu trên màn hình chiếu" onClick={() => void sendCommand('REFRESH_DATA')}><MonitorUp /><small>Cập nhật màn hình</small></button>
              <button className="rs-icon" title="Kiểm tra máy chủ và màn hình chiếu" aria-label="Kiểm tra máy chủ và màn hình chiếu" disabled={utilityBusy} onClick={() => void checkConnection()}><MonitorCheck /><small>Kiểm tra kết nối</small></button>
              <button className="rs-icon" title="Bật/tắt ảnh 1" aria-label="Bật hoặc tắt ảnh 1" onClick={() => void sendCommand('TOGGLE_IMAGE_1')}><ImageIcon /><small>Ảnh 1</small></button>
              <button className="rs-icon" title="Bật/tắt ảnh 2" aria-label="Bật hoặc tắt ảnh 2" onClick={() => void sendCommand('TOGGLE_IMAGE_2')}><ImageIcon /><small>Ảnh 2</small></button>
              <button className="rs-icon" title="Hoàn tác" aria-label="Hoàn tác thao tác gần nhất" disabled={utilityBusy} onClick={() => void undoLastAction()}><RotateCcw /><small>Hoàn tác</small></button>
              <a className="rs-icon" href="/history" title="Lịch sử sự kiện" aria-label="Lịch sử sự kiện"><History /><small>Lịch sử</small></a>
            </div>
            {checkResult && <p className="rs-check-result" role="status">{checkResult}</p>}
            <section className="rs-section"><h2><Users />Trang danh sách</h2><button className="rs-wide" onClick={() => void sendCommand('TOGGLE_AUTO_SCROLL')}><Play />Bật / tắt cuộn danh sách</button>
              <h3>Bộ lọc màn hình chiếu</h3><div className="rs-filter-row rs-display-filters"><select aria-label="Quà trên màn hình chiếu" disabled={isRecruitment} value={displayGift} onChange={e => void updateDisplayFilter('gift', e.target.value)}><option value="">Tất cả quà</option>{giftTiers.map(t => <option key={t.id} value={t.giftName}>{t.giftName}</option>)}</select><input aria-label="Tìm tên trên màn hình chiếu" placeholder="Tên, TVV…" value={displaySearch} onChange={e => void updateDisplayFilter('search', e.target.value)} /><select aria-label="Trạng thái trên màn hình chiếu" value={displayStatus} onChange={e => void updateDisplayFilter('status', e.target.value)}><option value="">Trạng thái</option>{statusOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
              <div className="rs-display-actions"><button className="rs-sort" disabled={sortSaving} onClick={() => void changeDisplaySort()}><ArrowUpDown />{displaySort === 'desc' ? 'Phí cao → thấp' : 'Phí thấp → cao'}</button><button className="rs-icon" onClick={() => void applyDisplayFilters()} title="Áp dụng bộ lọc màn hình chiếu" aria-label="Áp dụng bộ lọc màn hình chiếu"><Check /></button><button className="rs-icon" onClick={() => void applyDisplayFilters(true)} title="Xóa bộ lọc màn hình chiếu" aria-label="Xóa bộ lọc màn hình chiếu"><X /></button></div>
            </section>

            <section className="rs-section"><h2><Send />Thao tác hàng loạt</h2><div className="rs-bulk"><button onClick={() => void confirmedCommand('MARK_ALL_RECEIVED', isRecruitment ? 'Đánh dấu tất cả tham dự?' : 'Đánh dấu tất cả đã nhận quà?')}><Check />{isRecruitment ? 'Tất cả tham dự' : 'Tất cả đã nhận'}</button><button onClick={() => void confirmedCommand('MARK_ALL_NOT_RECEIVED', isRecruitment ? 'Bỏ đánh dấu tất cả tham dự?' : 'Đánh dấu tất cả chưa nhận quà?')}><X />{isRecruitment ? 'Tất cả không dự' : 'Tất cả chưa nhận'}</button></div></section>
            <section className="rs-section rs-settings"><h2><Settings />Cài đặt sự kiện</h2><SettingsModal remote onSaved={() => { void loadAll(); }} /><details><summary><Gift />Khung quà tặng <span>{giftTiers.length}</span></summary>{giftTiers.map(t => <div className="rs-setting-row" key={t.id}><span>{t.giftName}<small>{t.minFee}–{t.maxFee} Trđ</small></span><b>{formatVND(t.giftValue)}</b></div>)}</details><details><summary><Crown />Giải quay số <span>{drawPrizes.length}</span></summary>{drawPrizes.map(p => <div className="rs-setting-row" key={p.id}><span>{p.name}<small>{p.gift}</small></span><b>×{p.quantity}</b></div>)}</details></section>
            <section className="rs-section rs-links"><a href="/"><Users />Màn hình danh sách</a><a href="/lucky-draw"><Diamond />Màn hình quay số</a><a href="/downloads/Remote-NMC-Sites-2.1.2.apk" download>Tải APK Android 2.1.2</a></section>
          </div>
        </>}
      </main>
      <nav className="rs-tabs" role="tablist" aria-label="Remote"><button id="tab-customers" data-remote-tab="customers" role="tab" aria-selected={!settingsOpen} aria-controls="remote-customers" onClick={() => setSettingsOpen(false)}><Users />Khách hàng</button><button id="tab-control" data-remote-tab="control" role="tab" aria-selected={settingsOpen} aria-controls="remote-control" onClick={() => setSettingsOpen(true)}><SlidersHorizontal />Điều khiển</button></nav>
    </div>
  );
}
