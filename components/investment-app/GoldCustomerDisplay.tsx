'use client';

import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUp, ArrowDown, ChevronRight, Settings, Dices, Radio, Filter, X, Check, Play, Pause, Image as ImageIcon, FileDown, Gift } from 'lucide-react';
import { useInvestmentStore, type Customer } from '@/lib/investment-store';
import { SettingsModal } from './SettingsModal';
import { CustomerFormModal } from './CustomerFormModal';
import styles from './GoldCustomerDisplay.module.css';
import { GoldParticleBackground } from './GoldParticleBackground';

type Props = {
  customers: Customer[];
  newlyAdded: Set<string>;
  autoScroll: boolean;
  setAutoScroll: (value: boolean) => void;
  containerRef: RefObject<HTMLDivElement | null>;
  rowsRef: RefObject<HTMLTableSectionElement | null>;
  imageSlot: 1 | 2 | null;
  setImageSlot: (value: 1 | 2 | null) => void;
  exportExcel: () => void;
};
const money = (value: number) => new Intl.NumberFormat('vi-VN').format(value) + '₫';
const names = (value: string) => value.split(/\s+/).map(word => word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : '').join(' ');
const giftStatusLabels = new Map([
  ['Đã nhận quà', 'Đã nhận'],
  ['Chưa nhận quà', 'Chưa nhận'],
  ['Không nhận quà', 'Không nhận'],
]);

export function GoldCustomerDisplay({ customers, newlyAdded, autoScroll, setAutoScroll, containerRef, rowsRef, imageSlot, setImageSlot, exportExcel }: Props) {
  const store = useInvestmentStore();
  const stats = store.getStats();
  const [expanded, setExpanded] = useState(false);
  const [panel, setPanel] = useState<'settings' | 'gift' | null>(null);
  const [error, setError] = useState('');
  const [sorting, setSorting] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setPanel(null); setExpanded(false); setImageSlot(null); } };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [setImageSlot]);
  const sort = async (direction: 'asc' | 'desc') => {
    if (sorting) return;
    setSorting(true); setError('');
    try {
      const response = await fetch('/api/commands', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ command: 'SET_SORT_ORDER', payload: { direction } }) });
      const data = await response.json<any>();
      if (!response.ok || !data.success) throw new Error('Chưa lưu được thứ tự. Vui lòng thử lại.');
      store.setSortDirection(direction);
    } catch (e) { setError(e instanceof Error ? e.message : 'Mất kết nối'); }
    finally { setSorting(false); }
  };
  const summaries = [
    { label: 'KHÁCH HÀNG', value: new Intl.NumberFormat('vi-VN').format(stats.totalCustomers), unit: 'KH', color: '#175bd5' },
    { label: 'TỔNG PHÍ', value: new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(stats.totalFee), unit: 'Trđ', color: '#138641' },
    { label: 'TỔNG QUÀ', value: new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(stats.totalGiftValue / 1e6), unit: 'Trđ', color: '#b5166b' },
  ];
  const activeImage = imageSlot === 2 ? store.eventInfo.bannerImage2 : store.eventInfo.bannerImage;
  const list = autoScroll ? [...customers, ...customers] : customers;
  return <main className={styles.page} data-gold-customer-display>
    <GoldParticleBackground className={styles.background} />
    <header className={styles.header}>
      <img className={styles.logo} src="/media/customer-logo-30.png" alt="Bảo Việt Life" />
      <div className={styles.heading}><h1>{store.eventInfo.name}</h1><p>{[store.eventInfo.date, store.eventInfo.location].filter(Boolean).join(' • ')}</p></div>
      <div className={styles.summaries}>{summaries.map((s, index) => <div key={s.label} className={styles.summary} style={{ color: s.color }} aria-label={`${s.label}: ${s.value} ${s.unit}`}>
        <div className={styles.circle}><strong>{s.value}</strong><i>{s.unit}</i></div>
        <svg viewBox="0 0 140 35" className={styles.arc} aria-hidden="true"><defs><path id={`gold-stat-${index}`} d="M 6 3 Q 70 49 134 3" /></defs><text><textPath href={`#gold-stat-${index}`} startOffset="50%" textAnchor="middle">{s.label}</textPath></text></svg>
      </div>)}</div>
    </header>
    <section ref={containerRef} className={styles.tableViewport} style={{ overflowY: autoScroll ? 'hidden' : 'auto' }} aria-label="Danh sách khách hàng">
      {store.isLoading && !customers.length ? <p className={styles.empty} role="status">Đang tải danh sách...</p> : !customers.length ? <p className={styles.empty}>{store.customers.length ? 'Không có khách hàng khớp bộ lọc.' : 'Chưa có khách hàng. Thêm từ Remote hoặc Cài đặt.'}</p> : <table className={styles.table}>
        <colgroup>{[5, 21, 18, 14, 23, 12, 7].map((width, index) => <col key={index} style={{ width: `${width}%` }} />)}</colgroup>
        <thead><tr>{['STT', 'KHÁCH HÀNG', 'TVV', 'PHÍ ĐẦU TƯ', 'QUÀ TẶNG', 'GIÁ TRỊ', 'GHI CHÚ'].map(text => <th key={text}>{text}</th>)}</tr></thead>
        <tbody ref={rowsRef} style={{ willChange: autoScroll ? 'transform' : 'auto' }}>{list.map((customer, index) => {
          const copy = index >= customers.length;
          const tierGift = store.getGiftByFee(customer.investmentFee);
          const gift = tierGift.name || tierGift.name2
            ? tierGift
            : { name: customer.gift || '', name2: customer.gift2 || '', value: customer.giftValue || 0 };
          return <tr key={`${customer.id}-${copy ? 1 : 0}`} data-customer-id={customer.id} data-mc-highlight={customer.mcHighlight || undefined} className={!copy && newlyAdded.has(customer.id) ? styles.arriving : undefined}>
            <td><div className={styles.cell}>{customer.mcRead && <Check size={13} aria-label="MC đã đọc" />}{index % customers.length + 1}</div></td>
            <td><div className={`${styles.cell} ${styles.name}`} title={names(customer.name)}><span className={styles.desktopCustomerName}>{names(customer.name)}</span><span className={styles.mobileIdentity} style={{ '--mobile-name-width': Math.max(1, names(customer.name).length * .64 + names(customer.advisor || '—').length * .44 + 2) } as CSSProperties}><strong>{names(customer.name)}</strong><small> – {names(customer.advisor) || '—'}</small></span></div></td>
            <td><div className={styles.cell} title={names(customer.advisor)}>{names(customer.advisor) || '—'}</div></td>
            <td><div className={`${styles.cell} ${styles.numeric}`}>{money(customer.investmentFee * 1e6)}</div></td>
            <td><div className={`${styles.cell} ${styles.gift}`} title={[gift.name, gift.name2].filter(Boolean).join(' + ') || '—'}>{gift.name || gift.name2 ? <><span className={styles.giftLine}><Gift className={styles.giftIcon} aria-hidden="true" /><span className={styles.giftText}>{gift.name || '—'}</span></span>{gift.name2 ? <span className={styles.giftLine}><Gift className={styles.giftIcon} aria-hidden="true" /><span className={styles.giftText}>{gift.name2}</span></span> : null}</> : '—'}</div></td>
            <td><div className={`${styles.cell} ${styles.numeric}`}>{money(gift.value)}</div></td>
            <td>
              <div className={`${styles.cell} ${styles.statusCell}`}>
                <button
                  type="button"
                  className={styles.giftStatus}
                  data-gift-status={customer.status}
                  title={customer.status === 'Đã nhận quà' ? 'Đánh dấu chưa nhận quà' : 'Đánh dấu đã nhận quà'}
                  onClick={() => void store.toggleReceivedStatus(customer.id).catch(() => setError('Chưa cập nhật được trạng thái.'))}
                >
                  {giftStatusLabels.get(customer.status) ?? (customer.status || '—')}
                </button>
              </div>
            </td>
          </tr>;
        })}</tbody>
      </table>}
    </section>
    <footer className={styles.footer}>
      <nav className={styles.dock} aria-label="Chức năng danh sách" onMouseLeave={() => setExpanded(false)}>
        <button className={styles.icon} type="button" title="Cài đặt" aria-label="Cài đặt danh sách" aria-expanded={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? null : 'settings')}><Settings size={18} /></button>
        <div className={styles.disclosure} data-expanded={expanded} onMouseEnter={() => setExpanded(true)} onFocus={() => setExpanded(true)}>
          <button className={styles.icon} type="button" title="Mở các chức năng" aria-label="Mở các chức năng" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><ChevronRight size={18} /></button>
          <div className={styles.tools} inert={!expanded}><a className={styles.icon} href="/lucky-draw" title="Quay số" aria-label="Quay số"><Dices size={18} /></a><a className={styles.icon} href="/remote" title="Remote" aria-label="Remote"><Radio size={18} /></a><button className={styles.icon} type="button" title="Lọc theo loại quà" aria-label="Lọc theo loại quà" aria-pressed={!!store.giftTierFilter} onClick={() => setPanel(panel === 'gift' ? null : 'gift')}><Filter size={18} /></button><button className={styles.icon} type="button" title="Phí thấp đến cao" aria-label="Phí thấp đến cao" disabled={sorting} aria-pressed={store.sortDirection === 'asc'} onClick={() => void sort('asc')}><ArrowUp size={18} /></button><button className={styles.icon} type="button" title="Phí cao đến thấp" aria-label="Phí cao đến thấp" disabled={sorting} aria-pressed={store.sortDirection === 'desc'} onClick={() => void sort('desc')}><ArrowDown size={18} /></button></div>
        </div>
      </nav>
      {(store.searchKeyword || store.statusFilter || store.giftTierFilter) && <button className={styles.filtered} onClick={() => setPanel('settings')}>Đang lọc danh sách</button>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </footer>
    {mounted && createPortal(<>
      {panel && <div className={styles.backdrop} onClick={() => setPanel(null)}><section role="dialog" aria-modal="true" aria-label={panel === 'gift' ? 'Lọc theo loại quà' : 'Chức năng danh sách'} className={styles.panel} onClick={e => e.stopPropagation()}><button className={styles.close} title="Đóng" aria-label="Đóng chức năng" onClick={() => setPanel(null)}><X size={18} /></button>
        {panel === 'gift' ? <label>Lọc theo loại quà<select value={store.giftTierFilter} onChange={e => store.setGiftTierFilter(e.target.value)}><option value="">Tất cả quà</option>{store.giftTiers.map(t => <option key={t.id} value={t.giftName}>{t.giftName}</option>)}</select></label> : <><h2>Chức năng danh sách</h2><div className={styles.settingsLinks}><SettingsModal /><CustomerFormModal /></div><label>Tìm khách hàng / TVV<input value={store.searchKeyword} onChange={e => store.setSearchKeyword(e.target.value)} placeholder="Tìm tên, TVV..." /></label><label>Trạng thái<select value={store.statusFilter} onChange={e => store.setStatusFilter(e.target.value)}><option value="">Tất cả</option>{['Đã nhận quà', 'Chưa nhận quà', 'Không nhận quà'].map(s => <option key={s}>{s}</option>)}</select></label><button onClick={() => setAutoScroll(!autoScroll)}>{autoScroll ? <Pause size={18} /> : <Play size={18} />}{autoScroll ? 'Dừng cuộn' : 'Cuộn tự động'}</button><button onClick={exportExcel}><FileDown size={18} />Tải Excel</button>{([1, 2] as const).map(slot => <button key={slot} onClick={() => { setImageSlot(slot); setPanel(null); }}><ImageIcon size={18} />Ảnh {slot}</button>)}<button onClick={() => { store.setSearchKeyword(''); store.setStatusFilter(''); store.setGiftTierFilter(''); }}>Xóa bộ lọc</button></>}
      </section></div>}
      {imageSlot !== null && <div className={styles.imageOverlay} role="dialog" aria-modal="true" aria-label={`Ảnh ${imageSlot}`} onClick={() => setImageSlot(null)}><button className={styles.close} title="Đóng ảnh" onClick={() => setImageSlot(null)}><X /></button>{activeImage ? <img src={activeImage} alt={`Ảnh ${imageSlot}`} /> : <p>Chưa cài Ảnh {imageSlot}</p>}</div>}
    </>, document.body)}
  </main>;
}


