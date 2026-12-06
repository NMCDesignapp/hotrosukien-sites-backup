import { compareCustomerFees, type CustomerSortDirection } from './customer-sort';
import { create } from 'zustand';

export interface Customer {
  id: string;
  name: string;
  advisor: string;
  investmentFee: number;
  gift: string;
  gift2: string;
  giftValue: number;
  status: string;
  note: string;
  mcRead: boolean;
  mcHighlight?: '' | 'green' | 'pink' | 'yellow';
  createdAt: string;
  updatedAt: string;
}

export interface GiftTier {
  id: string;
  minFee: number;
  maxFee: number;
  giftName: string;
  giftName2: string;
  giftValue: number;
  order: number;
}

export interface EventInfo {
  id: string;
  name: string;
  date: string;
  location: string;
  bannerImage?: string | null;
  bannerImage2?: string | null;
}

export interface DrawPrize {
  id: string;
  name: string;
  quantity: number;
  gift: string;
  order: number;
}

export interface LuckyDrawEventInfo {
  id: string;
  name: string;
  date: string;
  location: string;
}

interface InvestmentStore {
  // Data
  customers: Customer[];
  giftTiers: GiftTier[];
  drawPrizes: DrawPrize[];
  eventInfo: EventInfo;
  luckyDrawEvent: LuckyDrawEventInfo;
  isLoading: boolean;
  searchKeyword: string;
  statusFilter: string;
  giftTierFilter: string;
  sortDirection: CustomerSortDirection;
  setSortDirection: (direction: CustomerSortDirection) => void;

  // Actions
  setSearchKeyword: (keyword: string) => void;
  setStatusFilter: (status: string) => void;
  setGiftTierFilter: (giftName: string) => void;
  loadAll: (options?: { silent?: boolean }) => Promise<void>;
  refreshCustomers: () => Promise<void>;
  saveCustomer: (customer: Partial<Customer> & { name: string }) => Promise<void>;
  saveCustomerSilent: (customer: Partial<Customer> & { name: string }) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  toggleReceivedStatus: (id: string) => Promise<void>;
  saveEventInfo: (info: Partial<EventInfo>) => Promise<void>;
  saveGiftTiers: (tiers: Omit<GiftTier, 'id' | 'order'>[]) => Promise<void>;
  saveDrawPrizes: (prizes: { name: string; quantity: number; gift?: string }[]) => Promise<void>;
  saveLuckyDrawEvent: (info: Partial<LuckyDrawEventInfo>) => Promise<void>;

  // Computed
  getFilteredCustomers: () => Customer[];
  getStats: () => { totalCustomers: number; totalFee: number; totalGiftValue: number };
  getGiftByFee: (fee: number) => { name: string; name2: string; value: number };
}

function mergeCustomers(current: Customer[], incoming: Customer[]) {
  if (current.length !== incoming.length) return incoming;

  const currentById = new Map(current.map(customer => [customer.id, customer]));
  let changed = false;
  const merged = incoming.map((customer, index) => {
    const existing = currentById.get(customer.id);
    if (
      !existing ||
      existing.updatedAt !== customer.updatedAt ||
      existing.mcHighlight !== customer.mcHighlight
    ) {
      changed = true;
      return customer;
    }
    if (current[index]?.id !== customer.id) changed = true;
    return existing;
  });

  return changed ? merged : current;
}

function broadcastRefresh(scope: 'customers' | 'event' | 'settings' | 'all') {
  if (typeof window === 'undefined') return;
  void fetch('/api/commands', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ command: 'REFRESH_DATA', payload: { scope } }),
  }).catch((error) => {
    console.warn('Failed to broadcast refresh:', error);
  });
}

let customerReadVersion=0;

export const useInvestmentStore = create<InvestmentStore>((set, get) => ({
  customers: [],
  giftTiers: [],
  drawPrizes: [],
  eventInfo: { id: 'default', name: 'HỘI NGHỊ KHÁCH HÀNG', date: '', location: 'TP. Hồ Chí Minh', bannerImage: null, bannerImage2: null },
  luckyDrawEvent: { id: 'default', name: 'QUAY SỐ MAY MẮN', date: '', location: '' },
  isLoading: true,
  searchKeyword: '',
  statusFilter: '',
  giftTierFilter: '',
  sortDirection: 'desc',
  setSortDirection: (direction) => set(state => state.sortDirection === direction ? state : { sortDirection: direction }),

  setSearchKeyword: (keyword) => set({ searchKeyword: keyword }),
  setStatusFilter: (status) => set({ statusFilter: status }),
  setGiftTierFilter: (giftName) => set({ giftTierFilter: giftName }),

  loadAll: async (options) => {
    const silent = options?.silent ?? false;
    const customerVersion=++customerReadVersion;
    if (!silent) set({ isLoading: true });
    try {
      const fetchWithRetry = async (url: string, retries = 2): Promise<Response> => {
        for (let attempt = 0; attempt <= retries; attempt++) {
          try {
            const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) return res;
            if (attempt < retries) {
              await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
            }
          } catch (err) {
            if (attempt === retries) throw err;
            await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
          }
        }
        throw new Error(`Failed to fetch ${url} after retries`);
      };

      const [customersRes, tiersRes, eventRes, drawPrizesRes, luckyDrawEventRes] = await Promise.all([
        fetchWithRetry('/api/customers'),
        fetchWithRetry('/api/gift-tiers'),
        fetchWithRetry('/api/event-info'),
        fetchWithRetry('/api/draw-prizes'),
        fetchWithRetry('/api/lucky-draw-event'),
      ]);

      const customersData = await customersRes.json<any>();
      const tiersData = await tiersRes.json<any>();
      const eventData = await eventRes.json<any>();
      const drawPrizesData = await drawPrizesRes.json<any>();
      const luckyDrawEventData = await luckyDrawEventRes.json<any>();

      if (customersData.success && customerVersion===customerReadVersion) {
        set(state => {
          const customers = mergeCustomers(state.customers, customersData.customers || []);
          return customers === state.customers ? state : { customers };
        });
      }
      if (tiersData.success) set({ giftTiers: tiersData.tiers || [] });
      if (eventData.success) set({ eventInfo: eventData.eventInfo || { id: 'default', name: 'HỘI NGHỊ KHÁCH HÀNG', date: '', location: 'TP. Hồ Chí Minh', bannerImage: null, bannerImage2: null } });
      if (drawPrizesData.success) set({ drawPrizes: drawPrizesData.prizes || [] });
      if (luckyDrawEventData.success) set({ luckyDrawEvent: luckyDrawEventData.eventInfo || { id: 'default', name: 'QUAY SỐ MAY MẮN', date: '', location: '' } });
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      if (!silent) set({ isLoading: false });
    }
  },

  // Refresh customers silently (no loading spinner) - used for background sync after optimistic updates
  refreshCustomers: async () => {
    const customerVersion=++customerReadVersion;
    try {
      const res = await fetch('/api/customers', { cache: 'no-store' });
      const data = await res.json<any>();
      if (data.success && customerVersion===customerReadVersion) {
        set(state => {
          const customers = mergeCustomers(state.customers, data.customers || []);
          return customers === state.customers ? state : { customers };
        });
      }
    } catch (error) {
      console.error('Failed to refresh customers:', error);
    }
  },

  // Save customer to API without triggering optimistic UI updates (used internally by toggleReceivedStatus)
  saveCustomerSilent: async (customer) => {
    customerReadVersion++;
    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(customer),
    });
    const data = await res.json<any>();
    customerReadVersion++;
    if (!data.success) {
      throw new Error(data.error || 'Failed to save');
    }
    broadcastRefresh('customers');
  },

  saveCustomer: async (customer) => {
    customerReadVersion++;
    // Optimistic: update local state immediately to avoid flicker
    const isEdit = !!customer.id && get().customers.some(c => c.id === customer.id);
    if (isEdit) {
      // Update existing customer locally
      const gift = get().getGiftByFee(customer.investmentFee || 0);
      set({
        customers: get().customers.map(c =>
          c.id === customer.id
            ? { ...c, ...customer, gift: gift.name || c.gift, gift2: gift.name2 || c.gift2, giftValue: gift.value || c.giftValue, updatedAt: new Date().toISOString() }
            : c
        ),
      });
    }

    const res = await fetch('/api/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(customer),
    });
    const data = await res.json<any>();
    customerReadVersion++;
    if (data.success) {
      if (isEdit) {
        // Already updated optimistically, refresh data silently in background (no loading spinner)
        get().refreshCustomers();
      } else {
        // New customer: add from API response immediately, then refresh silently for correct sort order
        if (data.customer) {
          set({ customers: [...get().customers, data.customer] });
          // Refresh silently in background to get correct sort order from server
          get().refreshCustomers();
        } else {
          await get().refreshCustomers();
        }
      }
      broadcastRefresh('customers');
    } else {
      // Revert on failure
      if (isEdit) await get().refreshCustomers();
      throw new Error(data.error || 'Failed to save');
    }
  },

  deleteCustomer: async (id) => {
    customerReadVersion++;
    // Optimistic: remove from local state immediately
    set({ customers: get().customers.filter(c => c.id !== id) });

    const res = await fetch(`/api/customers?id=${id}`, { method: 'DELETE' });
    const data = await res.json<any>();
    customerReadVersion++;
    if (data.success) {
      // Already removed optimistically, no need for full reload
      broadcastRefresh('customers');
    } else {
      // Revert on failure: reload from server
      await get().refreshCustomers();
      throw new Error(data.error || 'Failed to delete');
    }
  },

  toggleReceivedStatus: async (id) => {
    customerReadVersion++;
    const customer = get().customers.find(c => c.id === id);
    if (!customer) return;
    const newStatus = customer.status === 'Đã nhận quà' ? 'Chưa nhận quà' : 'Đã nhận quà';

    // Optimistic: update local state immediately
    set({
      customers: get().customers.map(c =>
        c.id === id ? { ...c, status: newStatus, updatedAt: new Date().toISOString() } : c
      ),
    });

    // Save to API in background (no await to avoid any delay)
    try {
      await get().saveCustomerSilent({ ...customer, status: newStatus });
    } catch {
      // Revert on failure
      set({
        customers: get().customers.map(c =>
          c.id === id ? { ...c, status: customer.status } : c
        ),
      });
    }
  },

  saveEventInfo: async (info) => {
    // Merge with existing eventInfo so partial updates don't wipe out other fields
    const current = get().eventInfo;
    const merged = {
      name: info.name ?? current.name,
      date: info.date ?? current.date,
      location: info.location ?? current.location,
      bannerImage: info.bannerImage !== undefined ? info.bannerImage : current.bannerImage,
      bannerImage2: info.bannerImage2 !== undefined ? info.bannerImage2 : current.bannerImage2,
    };
    const res = await fetch('/api/event-info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(merged),
    });
    const data = await res.json<any>();
    if (data.success) {
      set({ eventInfo: data.eventInfo });
      broadcastRefresh('event');
    }
  },

  saveGiftTiers: async (tiers) => {
    const res = await fetch('/api/gift-tiers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tiers }),
    });
    const data = await res.json<any>();
    if (data.success) {
      set({ giftTiers: data.tiers });
      broadcastRefresh('settings');
    }
  },

  saveDrawPrizes: async (prizes) => {
    const res = await fetch('/api/draw-prizes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prizes }),
    });
    const data = await res.json<any>();
    if (data.success) {
      set({ drawPrizes: data.prizes });
      broadcastRefresh('settings');
    }
  },

  saveLuckyDrawEvent: async (info) => {
    const current = get().luckyDrawEvent;
    const merged = {
      name: info.name ?? current.name,
      date: info.date ?? current.date,
      location: info.location ?? current.location,
    };
    const res = await fetch('/api/lucky-draw-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(merged),
    });
    const data = await res.json<any>();
    if (data.success) {
      set({ luckyDrawEvent: data.eventInfo });
      broadcastRefresh('settings');
    }
  },

  getFilteredCustomers: () => {
    const { customers, searchKeyword, statusFilter, giftTierFilter, giftTiers, sortDirection } = get();
    return customers.filter(c => {
      const matchKeyword = !searchKeyword ||
        c.name.toLowerCase().includes(searchKeyword.toLowerCase()) ||
        c.advisor.toLowerCase().includes(searchKeyword.toLowerCase());
      const matchStatus = !statusFilter || c.status === statusFilter;
      const matchGiftTier = !giftTierFilter || (() => {
        const tier = giftTiers.find(t => c.investmentFee >= t.minFee && c.investmentFee <= t.maxFee);
        return tier ? tier.giftName === giftTierFilter : false;
      })();
      return matchKeyword && matchStatus && matchGiftTier;
    }).sort((a, b) => compareCustomerFees(a, b, sortDirection));
  },

  getStats: () => {
    const { customers } = get();
    const getGift = get().getGiftByFee;
    return {
      totalCustomers: customers.length,
      totalFee: customers.reduce((s, c) => s + (c.investmentFee || 0), 0),
      totalGiftValue: customers.reduce((s, c) => {
        const g = getGift(c.investmentFee || 0);
        return s + ((g.name || g.name2) ? g.value : (c.giftValue || 0));
      }, 0),
    };
  },

  getGiftByFee: (fee) => {
    const { giftTiers } = get();
    const tier = giftTiers.find(t => fee >= t.minFee && fee <= t.maxFee);
    return tier ? { name: tier.giftName, name2: tier.giftName2 || '', value: tier.giftValue } : { name: '', name2: '', value: 0 };
  },
}));
