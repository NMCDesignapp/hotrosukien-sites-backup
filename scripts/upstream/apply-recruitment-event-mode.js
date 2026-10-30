const fs = require('fs');
const path = require('path');

const mainPath = path.resolve(__dirname, '../src/app/page.tsx');
const remotePath = path.resolve(__dirname, '../src/app/remote/page.tsx');
const marker = 'event-mode-recruitment-v1';

function replaceRequired(source, from, to, label) {
  if (!source.includes(from)) {
    throw new Error(`[Recruitment mode] Không tìm thấy ${label}`);
  }
  return source.replace(from, to);
}

function replaceRegexRequired(source, regex, to, label) {
  if (!regex.test(source)) {
    throw new Error(`[Recruitment mode] Không tìm thấy ${label}`);
  }
  regex.lastIndex = 0;
  return source.replace(regex, to);
}

function patchMainPage() {
  let source = fs.readFileSync(mainPath, 'utf8');
  if (source.includes(marker)) {
    console.log('✓ Main: chế độ HNKH / Tuyển dụng đã tồn tại.');
    return;
  }
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  source = source.replace(/\r\n/g, '\n');

  source = replaceRequired(
    source,
    "import { downloadFullCustomerExport, readSavedWinners } from '@/lib/excel-customers';",
    "import { downloadFullCustomerExport, readSavedWinners } from '@/lib/excel-customers';\nimport { downloadRecruitmentExport } from '@/lib/excel-recruitment';\n\ntype EventMode = 'CUSTOMER' | 'RECRUITMENT';\n\ninterface RecruitmentCandidate {\n  id: string;\n  name: string;\n  advisor: string;\n  status: string;\n  note: string;\n  attending: boolean;\n}",
    'import Excel của trang chính',
  );

  source = replaceRequired(
    source,
    "  'TOGGLE_IMAGE_POPUP', 'TOGGLE_IMAGE_1', 'TOGGLE_IMAGE_2',\n]);",
    "  'TOGGLE_IMAGE_POPUP', 'TOGGLE_IMAGE_1', 'TOGGLE_IMAGE_2', 'SET_EVENT_MODE',\n]);",
    'MAIN_COMMANDS',
  );

  source = replaceRequired(
    source,
    "  const tableBodyRef = useRef<HTMLDivElement>(null);",
    `  const tableBodyRef = useRef<HTMLDivElement>(null);\n  // ${marker}\n  const [eventMode, setEventMode] = useState<EventMode>('CUSTOMER');\n  const [recruitmentCandidates, setRecruitmentCandidates] = useState<RecruitmentCandidate[]>([]);\n  const [recruitmentLoading, setRecruitmentLoading] = useState(false);\n\n  const loadRecruitmentCandidates = async () => {\n    setRecruitmentLoading(true);\n    try {\n      const response = await fetch('/api/recruitment-candidates', { cache: 'no-store' });\n      const data = await response.json();\n      if (data.success) setRecruitmentCandidates(data.candidates || []);\n    } catch (error) {\n      console.error('Recruitment sync failed:', error);\n    } finally {\n      setRecruitmentLoading(false);\n    }\n  };\n\n  const loadEventMode = async () => {\n    try {\n      const response = await fetch('/api/event-mode', { cache: 'no-store' });\n      const data = await response.json();\n      const mode: EventMode = data.success && data.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';\n      setEventMode(mode);\n      if (mode === 'RECRUITMENT') await loadRecruitmentCandidates();\n    } catch (error) {\n      console.error('Event mode sync failed:', error);\n    }\n  };\n\n  useEffect(() => {\n    void loadEventMode();\n  }, []);`,
    'state chế độ sự kiện trang chính',
  );

  source = replaceRequired(
    source,
    `              case 'REFRESH_DATA':\n                if (payload.scope === 'customers') {\n                  await useInvestmentStore.getState().refreshCustomers();\n                } else {\n                  await useInvestmentStore.getState().loadAll({ silent: true });\n                }\n                break;`,
    `              case 'REFRESH_DATA':\n                if (payload.scope === 'recruitment') {\n                  await loadRecruitmentCandidates();\n                } else if (payload.scope === 'customers') {\n                  await useInvestmentStore.getState().refreshCustomers();\n                } else {\n                  await useInvestmentStore.getState().loadAll({ silent: true });\n                }\n                break;`,
    'REFRESH_DATA trang chính',
  );

  source = replaceRequired(
    source,
    `              case 'SET_SEARCH':`,
    `              case 'SET_EVENT_MODE': {\n                const nextMode: EventMode = payload.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';\n                setEventMode(nextMode);\n                useInvestmentStore.getState().setStatusFilter('');\n                useInvestmentStore.getState().setGiftTierFilter('');\n                if (nextMode === 'RECRUITMENT') {\n                  await loadRecruitmentCandidates();\n                } else {\n                  await useInvestmentStore.getState().refreshCustomers();\n                }\n                break;\n              }\n              case 'SET_SEARCH':`,
    'SET_EVENT_MODE trang chính',
  );

  source = replaceRequired(
    source,
    `  const filtered = store.getFilteredCustomers();\n  const stats = store.getStats();\n  const isEmpty = filtered.length === 0;`,
    `  const filtered = store.getFilteredCustomers();\n  const stats = store.getStats();\n  const isEmpty = filtered.length === 0;\n  const recruitmentFiltered = recruitmentCandidates.filter((candidate) => {\n    const keyword = store.searchKeyword.trim().toLowerCase();\n    const matchesSearch = !keyword || candidate.name.toLowerCase().includes(keyword) || candidate.advisor.toLowerCase().includes(keyword);\n    const matchesStatus = !store.statusFilter || candidate.status === store.statusFilter;\n    return matchesSearch && matchesStatus;\n  });\n  const recruitmentAttending = recruitmentCandidates.filter(candidate => candidate.attending).length;\n  const recruitmentNotAttending = recruitmentCandidates.length - recruitmentAttending;\n  const dashboardStats = eventMode === 'RECRUITMENT'\n    ? [\n        { label: 'Ứng viên', value: recruitmentCandidates.length, icon: Users, accentColor: '#ffe08a', unit: 'UV' },\n        { label: 'Tham dự', value: recruitmentAttending, icon: Check, accentColor: '#00e676', unit: 'UV' },\n        { label: 'Không tham dự', value: recruitmentNotAttending, icon: X, accentColor: '#f87171', unit: 'UV' },\n      ]\n    : [\n        { label: 'Tổng KH', value: stats.totalCustomers, icon: Users, accentColor: '#ffe08a', unit: 'KH' },\n        { label: 'Tổng Phí', value: stats.totalFee * 1e6, icon: DollarSign, accentColor: '#00e676', unit: undefined },\n        { label: 'Tổng Quà', value: stats.totalGiftValue, icon: Gift, accentColor: '#ffe08a', unit: undefined },\n      ];`,
    'dữ liệu lọc tuyển dụng trang chính',
  );

  source = replaceRequired(
    source,
    `  const handleExportExcel = () => {\n    const customerRows = store.customers.map((c) => {\n      const gift = store.getGiftByFee(c.investmentFee);\n      return {\n        name: titleCase(c.name),\n        advisor: titleCase(c.advisor),\n        investmentFee: c.investmentFee,\n        giftName: gift.name,\n        giftValue: gift.value,\n        status: c.status,\n        note: c.note,\n      };\n    });\n    const winnerRows = readSavedWinners().map((w) => ({\n      customerName: titleCase(w.customerName),\n      advisor: titleCase(w.advisor),\n      prizeName: w.prizeName,\n      gift: w.gift,\n    }));\n    downloadFullCustomerExport(customerRows, winnerRows, store.eventInfo);\n  };`,
    `  const handleExportExcel = () => {\n    if (eventMode === 'RECRUITMENT') {\n      downloadRecruitmentExport(\n        recruitmentCandidates.map(candidate => ({\n          name: titleCase(candidate.name),\n          manager: titleCase(candidate.advisor),\n          attending: candidate.attending,\n          note: candidate.note,\n        })),\n        store.eventInfo,\n      );\n      return;\n    }\n\n    const customerRows = store.customers.map((c) => {\n      const gift = store.getGiftByFee(c.investmentFee);\n      return {\n        name: titleCase(c.name),\n        advisor: titleCase(c.advisor),\n        investmentFee: c.investmentFee,\n        giftName: gift.name,\n        giftValue: gift.value,\n        status: c.status,\n        note: c.note,\n      };\n    });\n    const winnerRows = readSavedWinners().map((w) => ({\n      customerName: titleCase(w.customerName),\n      advisor: titleCase(w.advisor),\n      prizeName: w.prizeName,\n      gift: w.gift,\n    }));\n    downloadFullCustomerExport(customerRows, winnerRows, store.eventInfo);\n  };`,
    'xuất Excel trang chính',
  );

  source = replaceRequired(source, '  }, [autoScroll]);', '  }, [autoScroll, eventMode]);', 'dependency auto-scroll');

  source = replaceRequired(
    source,
    `              {store.eventInfo.name}`,
    `              {eventMode === 'RECRUITMENT' ? 'SỰ KIỆN TUYỂN DỤNG' : store.eventInfo.name}`,
    'tiêu đề sự kiện trang chính',
  );

  source = replaceRequired(
    source,
    `            <SettingsModal />\n            <CustomerFormModal />`,
    `            {eventMode === 'CUSTOMER' && <SettingsModal />}\n            {eventMode === 'CUSTOMER' && <CustomerFormModal />}`,
    'nút cài đặt/thêm khách hàng trang chính',
  );

  source = replaceRequired(
    source,
    `        {[\n          { label: 'Tổng KH', value: stats.totalCustomers, icon: Users, accentColor: '#ffe08a', unit: 'KH' },\n          { label: 'Tổng Phí', value: stats.totalFee * 1e6, icon: DollarSign, accentColor: '#00e676' },\n          { label: 'Tổng Quà', value: stats.totalGiftValue, icon: Gift, accentColor: '#ffe08a' },\n        ].map((stat, idx) => (`,
    `        {dashboardStats.map((stat, idx) => (`,
    '3 ô thống kê trang chính',
  );

  source = replaceRequired(
    source,
    `      {/* === SCROLLABLE TABLE AREA (desktop) === */}\n      <div className="flex-1 min-h-0 px-3 md:px-5 pt-2.5 pb-1 hidden md:flex md:flex-col">\n        {store.isLoading ? (`,
    `      {/* === SCROLLABLE TABLE AREA (desktop) === */}\n      <div className="flex-1 min-h-0 px-3 md:px-5 pt-2.5 pb-1 hidden md:flex md:flex-col">\n        {eventMode === 'RECRUITMENT' ? (\n          recruitmentLoading ? (\n            <div className="flex flex-col items-center justify-center h-full">\n              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }} className="w-10 h-10 rounded-full" style={{ border: '4px solid rgba(255,224,138,0.25)', borderTopColor: '#ffe08a' }} />\n              <p className="mt-3 font-medium text-sm" style={{ color: '#ffe08a' }}>Đang tải ứng viên...</p>\n            </div>\n          ) : recruitmentFiltered.length === 0 ? (\n            <div className="flex flex-col items-center justify-center h-full">\n              <Users className="w-12 h-12 mb-2" style={{ color: 'rgba(255,224,138,0.25)' }} />\n              <p className="text-lg font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>Chưa có ứng viên</p>\n              <p style={{ color: '#ffe08a' }} className="text-sm">Nhập ứng viên từ trang Remote</p>\n            </div>\n          ) : (\n            <div\n              ref={tableBodyRef}\n              className="h-full rounded-md shadow-lg overflow-hidden"\n              style={{ background: 'linear-gradient(155deg, rgba(21,52,98,0.97), rgba(9,30,66,0.98))', border: '2px solid rgba(245,216,112,0.72)', boxShadow: '0 8px 0 rgba(9,20,40,0.6), 0 18px 38px rgba(0,0,0,0.42), 0 0 30px rgba(212,168,67,0.14)', overflowX: 'hidden', overflowY: autoScroll ? 'hidden' : 'auto', fontFamily: 'var(--font-roboto-condensed), "Roboto Condensed", sans-serif', contain: 'layout paint' }}\n            >\n              <table className="w-full border-separate" style={{ tableLayout: 'fixed', borderSpacing: 0 }}>\n                <colgroup>\n                  <col style={{ width: '7%' }} />\n                  <col style={{ width: '29%' }} />\n                  <col style={{ width: '24%' }} />\n                  <col style={{ width: '22%' }} />\n                  <col style={{ width: '18%' }} />\n                </colgroup>\n                <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>\n                  <tr style={{ background: 'linear-gradient(180deg, #234b86, #142f5b)', boxShadow: '0 4px 12px rgba(3,17,38,0.4)' }}>\n                    {['STT', 'Ứng viên', 'CQL', 'Tham dự BVLN tháng 8', 'Ghi chú'].map((header, index) => (\n                      <th key={header} className="py-3.5 px-2 font-bold uppercase tracking-wide text-center" style={{ color: '#ffe08a', borderRight: index < 4 ? '1px solid rgba(245,216,112,0.48)' : undefined, borderBottom: '2px solid rgba(245,216,112,0.72)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.72rem, 1.05vw, 1.08rem)' }}>{header}</th>\n                    ))}\n                  </tr>\n                </thead>\n                <tbody ref={scrollWrapperRef} style={{ willChange: autoScroll ? 'transform' : 'auto' }}>\n                  {(autoScroll ? [recruitmentFiltered, recruitmentFiltered] : [recruitmentFiltered]).flat().map((candidate, idx) => {\n                    const realIdx = idx % recruitmentFiltered.length;\n                    const realCandidate = recruitmentFiltered[realIdx];\n                    return (\n                      <tr key={realCandidate.id + '-' + idx} style={{ background: realIdx % 2 === 0 ? 'rgba(24,55,104,0.72)' : 'rgba(10,35,78,0.62)' }}>\n                        <td className="py-3 px-2 text-center font-bold" style={{ color: '#f5d870', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(0.82rem, 1.2vw, 1.18rem)' }}>{realIdx + 1}</td>\n                        <td className="py-3 px-4 text-left font-bold" style={{ color: '#f8fafc', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: fitCellFontSize(titleCase(realCandidate.name)) }}>{titleCase(realCandidate.name)}</td>\n                        <td className="py-3 px-4 text-left" style={{ color: '#dbeafe', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: fitCellFontSize(titleCase(realCandidate.advisor)) }}>{titleCase(realCandidate.advisor) || '—'}</td>\n                        <td className="py-3 px-2 text-center" style={{ borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)' }}>\n                          {realCandidate.attending ? <Check className="mx-auto h-7 w-7" strokeWidth={3.4} style={{ color: '#22c55e', filter: 'drop-shadow(0 0 8px rgba(34,197,94,0.4))' }} /> : null}\n                        </td>\n                        <td className="py-3 px-3 text-left" style={{ color: '#f8fafc', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(0.76rem, 1vw, 1rem)' }}>{realCandidate.note || '—'}</td>\n                      </tr>\n                    );\n                  })}\n                </tbody>\n              </table>\n            </div>\n          )\n        ) : store.isLoading ? (`,
    'bảng desktop tuyển dụng',
  );

  source = replaceRequired(
    source,
    `      {/* === MOBILE CARDS (scrollable) === */}\n      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-2 pb-1 md:hidden">\n        {store.isLoading ? (`,
    `      {/* === MOBILE CARDS (scrollable) === */}\n      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pt-2 pb-1 md:hidden">\n        {eventMode === 'RECRUITMENT' ? (\n          recruitmentLoading ? (\n            <div className="flex flex-col items-center justify-center py-16">\n              <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }} className="w-10 h-10 rounded-full" style={{ border: '4px solid rgba(255,224,138,0.25)', borderTopColor: '#ffe08a' }} />\n              <p className="mt-3 font-medium text-sm" style={{ color: '#ffe08a' }}>Đang tải ứng viên...</p>\n            </div>\n          ) : recruitmentFiltered.length === 0 ? (\n            <div className="flex flex-col items-center justify-center py-16">\n              <Users className="w-12 h-12 mb-2" style={{ color: 'rgba(255,224,138,0.25)' }} />\n              <p className="text-lg font-bold" style={{ color: 'rgba(255,224,138,0.5)' }}>Chưa có ứng viên</p>\n            </div>\n          ) : (\n            <div className="space-y-2">\n              {recruitmentFiltered.map((candidate, idx) => (\n                <div key={candidate.id} className="rounded-lg p-3 shadow-md" style={{ background: 'linear-gradient(145deg, rgba(31,67,124,0.96), rgba(17,46,92,0.96))', border: '1px solid rgba(245,216,112,0.48)' }}>\n                  <div className="flex items-start justify-between gap-3">\n                    <div className="min-w-0">\n                      <div className="flex items-center gap-2">\n                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(245,216,112,0.12)', color: '#ffe08a' }}>#{idx + 1}</span>\n                        <h3 className="font-bold text-base" style={{ color: '#ffe08a' }}>{titleCase(candidate.name)}</h3>\n                      </div>\n                      <p className="mt-1 text-xs" style={{ color: 'rgba(219,234,254,0.78)' }}>CQL: {titleCase(candidate.advisor) || '—'}</p>\n                    </div>\n                    <div className="flex min-w-[54px] flex-col items-center gap-1 rounded-lg px-2 py-1.5" style={{ background: 'rgba(2,20,43,0.48)', border: '1px solid rgba(245,216,112,0.24)' }}>\n                      {candidate.attending ? <Check className="h-6 w-6" strokeWidth={3.4} style={{ color: '#22c55e' }} /> : <span className="h-6" />}\n                      <span className="text-[9px] font-bold text-center" style={{ color: 'rgba(245,216,112,0.68)' }}>BVLN T8</span>\n                    </div>\n                  </div>\n                  {candidate.note && <div className="mt-2 border-t pt-2 text-xs" style={{ borderColor: 'rgba(245,216,112,0.2)', color: 'rgba(248,250,252,0.78)' }}>{candidate.note}</div>}\n                </div>\n              ))}\n            </div>\n          )\n        ) : store.isLoading ? (`,
    'thẻ mobile tuyển dụng',
  );

  source = replaceRequired(
    source,
    `              placeholder="Tìm tên, TVV..."`,
    `              placeholder={eventMode === 'RECRUITMENT' ? 'Tìm ứng viên, CQL...' : 'Tìm tên, TVV...'}`,
    'placeholder tìm kiếm trang chính',
  );

  source = replaceRequired(
    source,
    `              <option value="">Tất cả</option>\n              <option value="Đã nhận quà">Đã nhận</option>\n              <option value="Chưa nhận quà">Chưa nhận</option>\n              <option value="Không nhận quà">Không nhận</option>`,
    `              <option value="">Tất cả</option>\n              {eventMode === 'RECRUITMENT' ? (\n                <>\n                  <option value="Chưa nhận quà">Tham dự BVLN T8</option>\n                  <option value="Không nhận quà">Không tham dự</option>\n                </>\n              ) : (\n                <>\n                  <option value="Đã nhận quà">Đã nhận</option>\n                  <option value="Chưa nhận quà">Chưa nhận</option>\n                  <option value="Không nhận quà">Không nhận</option>\n                </>\n              )}`,
    'lọc trạng thái trang chính',
  );

  source = replaceRequired(
    source,
    `            <select\n              value={store.giftTierFilter}`,
    `            <select\n              disabled={eventMode === 'RECRUITMENT'}\n              value={store.giftTierFilter}`,
    'disable lọc quà trang chính',
  );

  source = replaceRequired(
    source,
    `              <option value="">Tất cả quà</option>`,
    `              <option value="">{eventMode === 'RECRUITMENT' ? 'Quà: không áp dụng' : 'Tất cả quà'}</option>`,
    'nhãn lọc quà trang chính',
  );

  source = replaceRequired(
    source,
    `              title="Tải file Excel (khách hàng + trúng giải)"`,
    `              title={eventMode === 'RECRUITMENT' ? 'Tải Excel danh sách ứng viên' : 'Tải file Excel (khách hàng + trúng giải)'}`,
    'title Excel trang chính',
  );

  fs.writeFileSync(mainPath, source.replace(/\n/g, eol), 'utf8');
  console.log('✓ Main: đã thêm bảng tuyển dụng và đồng bộ chế độ sự kiện.');
}

function patchRemotePage() {
  let source = fs.readFileSync(remotePath, 'utf8');
  if (source.includes(marker)) {
    console.log('✓ Remote: chế độ HNKH / Tuyển dụng đã tồn tại.');
    return;
  }
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  source = source.replace(/\r\n/g, '\n');

  source = replaceRequired(
    source,
    `interface EventInfo {\n  id: string;\n  name: string;\n  date: string;\n  location: string;\n  bannerImage?: string | null;\n  bannerImage2?: string | null;\n}`,
    `interface EventInfo {\n  id: string;\n  name: string;\n  date: string;\n  location: string;\n  bannerImage?: string | null;\n  bannerImage2?: string | null;\n}\n\ntype EventMode = 'CUSTOMER' | 'RECRUITMENT';`,
    'type EventMode Remote',
  );

  source = replaceRequired(
    source,
    `  const [isLoading, setIsLoading] = useState(true);`,
    `  const [isLoading, setIsLoading] = useState(true);\n  // ${marker}\n  const [eventMode, setEventMode] = useState<EventMode>('CUSTOMER');`,
    'state EventMode Remote',
  );

  source = replaceRequired(
    source,
    `      const [customersRes, tiersRes, prizesRes, eventRes] = await Promise.all([\n        fetch('/api/customers', { cache: 'no-store' }),\n        fetch('/api/gift-tiers', { cache: 'no-store' }),\n        fetch('/api/draw-prizes', { cache: 'no-store' }),\n        fetch('/api/event-info', { cache: 'no-store' }),\n      ]);\n      const customersData = await customersRes.json();\n      const tiersData = await tiersRes.json();\n      const prizesData = await prizesRes.json();\n      const eventData = await eventRes.json();\n\n      if (customersData.success) setCustomers(customersData.customers || []);\n      if (tiersData.success) setGiftTiers(tiersData.tiers || []);\n      if (prizesData.success) setDrawPrizes(prizesData.prizes || []);\n      if (eventData.success) setEventInfo(eventData.eventInfo || { id: 'default', name: '', date: '', location: '' });`,
    `      const [customersRes, recruitmentRes, tiersRes, prizesRes, eventRes, modeRes] = await Promise.all([\n        fetch('/api/customers', { cache: 'no-store' }),\n        fetch('/api/recruitment-candidates', { cache: 'no-store' }),\n        fetch('/api/gift-tiers', { cache: 'no-store' }),\n        fetch('/api/draw-prizes', { cache: 'no-store' }),\n        fetch('/api/event-info', { cache: 'no-store' }),\n        fetch('/api/event-mode', { cache: 'no-store' }),\n      ]);\n      const customersData = await customersRes.json();\n      const recruitmentData = await recruitmentRes.json();\n      const tiersData = await tiersRes.json();\n      const prizesData = await prizesRes.json();\n      const eventData = await eventRes.json();\n      const modeData = await modeRes.json();\n      const nextMode: EventMode = modeData.success && modeData.mode === 'RECRUITMENT' ? 'RECRUITMENT' : 'CUSTOMER';\n\n      setEventMode(nextMode);\n      if (nextMode === 'RECRUITMENT') {\n        if (recruitmentData.success) setCustomers(recruitmentData.candidates || []);\n      } else if (customersData.success) {\n        setCustomers(customersData.customers || []);\n      }\n      if (tiersData.success) setGiftTiers(tiersData.tiers || []);\n      if (prizesData.success) setDrawPrizes(prizesData.prizes || []);\n      if (eventData.success) setEventInfo(eventData.eventInfo || { id: 'default', name: '', date: '', location: '' });`,
    'loadAll Remote',
  );

  source = replaceRequired(
    source,
    `  // Send command to main app\n  const sendCommand = useCallback(async (`,
    `  const switchEventMode = useCallback(async (mode: EventMode) => {\n    if (mode === eventMode) return;\n    try {\n      const response = await fetch('/api/event-mode', {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json' },\n        body: JSON.stringify({ mode }),\n      });\n      const data = await response.json();\n      if (!data.success) {\n        notify(data.error || 'Không thể đổi chế độ sự kiện', 'error');\n        return;\n      }\n\n      setEventMode(mode);\n      setSearchKeyword('');\n      setStatusFilter('');\n      setGiftFilter('');\n      setFormName('');\n      setFormAdvisor('');\n      setFormFee('');\n      setFormNote('');\n      setFormStatus('Chưa nhận quà');\n      setEditingCustomer(null);\n\n      const listResponse = await fetch(mode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/customers', { cache: 'no-store' });\n      const listData = await listResponse.json();\n      if (mode === 'RECRUITMENT') {\n        if (listData.success) setCustomers(listData.candidates || []);\n      } else if (listData.success) {\n        setCustomers(listData.customers || []);\n      }\n      setLastSync(new Date());\n      notify(mode === 'RECRUITMENT' ? 'Đã chuyển sang Sự kiện tuyển dụng' : 'Đã chuyển sang HNKH');\n    } catch {\n      notify('Lỗi chuyển chế độ sự kiện', 'error');\n    }\n  }, [eventMode, notify]);\n\n  // Send command to main app\n  const sendCommand = useCallback(async (`,
    'switchEventMode Remote',
  );

  source = replaceRequired(
    source,
    `  ) => {\n    try {\n      const res = await fetch('/api/commands', {`,
    `  ) => {\n    if (eventMode === 'RECRUITMENT' && command === 'REFRESH_DATA') {\n      payload = { ...payload, scope: 'recruitment' };\n    }\n    if (eventMode === 'RECRUITMENT' && (command === 'MARK_ALL_RECEIVED' || command === 'MARK_ALL_NOT_RECEIVED')) {\n      try {\n        const status = command === 'MARK_ALL_RECEIVED' ? 'Chưa nhận quà' : 'Không nhận quà';\n        const response = await fetch('/api/recruitment-candidates', {\n          method: 'PATCH',\n          headers: { 'Content-Type': 'application/json' },\n          body: JSON.stringify({ status }),\n        });\n        const data = await response.json();\n        if (data.success) {\n          await loadAll();\n          notify(command === 'MARK_ALL_RECEIVED' ? 'Đã đánh dấu tất cả tham dự' : 'Đã bỏ đánh dấu tham dự');\n          return true;\n        }\n      } catch {\n        notify('Lỗi cập nhật ứng viên', 'error');\n      }\n      return false;\n    }\n    try {\n      const res = await fetch('/api/commands', {`,
    'intercept lệnh Remote tuyển dụng',
  );

  source = replaceRequired(source, `  }, [notify]);`, `  }, [notify, eventMode, loadAll]);`, 'dependency sendCommand Remote');

  source = replaceRequired(
    source,
    `      notify('Vui lòng nhập tên khách hàng', 'error');`,
    `      notify(eventMode === 'RECRUITMENT' ? 'Vui lòng nhập tên ứng viên' : 'Vui lòng nhập tên khách hàng', 'error');`,
    'validate tên Remote',
  );

  source = replaceRequired(
    source,
    `      const res = await fetch('/api/customers', {\n        method: 'POST',`,
    `      const res = await fetch(eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/customers', {\n        method: 'POST',`,
    'endpoint lưu Remote',
  );

  source = replaceRequired(
    source,
    `        notify(editingCustomer ? 'Đã cập nhật khách hàng' : 'Đã thêm khách hàng');`,
    `        notify(eventMode === 'RECRUITMENT'\n          ? (editingCustomer ? 'Đã cập nhật ứng viên' : 'Đã thêm ứng viên')\n          : (editingCustomer ? 'Đã cập nhật khách hàng' : 'Đã thêm khách hàng'));`,
    'toast lưu Remote',
  );

  source = replaceRequired(
    source,
    `        void sendCommand('REFRESH_DATA', { scope: 'customers' }, { quiet: true });`,
    `        void sendCommand('REFRESH_DATA', { scope: eventMode === 'RECRUITMENT' ? 'recruitment' : 'customers' }, { quiet: true });`,
    'scope refresh Remote',
  );

  source = replaceRequired(
    source,
    `  }, [formName, formAdvisor, formFee, formNote, formStatus, editingCustomer, notify, sendCommand]);`,
    `  }, [formName, formAdvisor, formFee, formNote, formStatus, editingCustomer, notify, sendCommand, eventMode]);`,
    'dependency saveCustomer Remote',
  );

  source = replaceRequired(
    source,
    `      const res = await fetch(\`/api/customers?id=\${id}\`, { method: 'DELETE' });`,
    `      const res = await fetch((eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates?id=' : '/api/customers?id=') + id, { method: 'DELETE' });`,
    'endpoint xóa Remote',
  );

  source = replaceRequired(
    source,
    `        notify('Đã xóa khách hàng');`,
    `        notify(eventMode === 'RECRUITMENT' ? 'Đã xóa ứng viên' : 'Đã xóa khách hàng');`,
    'toast xóa Remote',
  );

  source = replaceRequired(source, `  }, [notify, sendCommand]);`, `  }, [notify, sendCommand, eventMode]);`, 'dependency deleteCustomer Remote');

  source = replaceRequired(
    source,
    `      const res = await fetch('/api/toggle-status', {`,
    `      const res = await fetch(eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/toggle-status', {`,
    'toggle status endpoint Remote',
  );

  source = replaceRequired(
    source,
    `        body: JSON.stringify({ id }),`,
    `        body: JSON.stringify(eventMode === 'RECRUITMENT'\n          ? { id, ...customers.find(customer => customer.id === id), status: customers.find(customer => customer.id === id)?.status === 'Chưa nhận quà' ? 'Không nhận quà' : 'Chưa nhận quà' }\n          : { id }),`,
    'toggle status body Remote',
  );

  source = replaceRequired(
    source,
    `  }, [notify, sendCommand]);\n\n  // Reset form`,
    `  }, [notify, sendCommand, eventMode, customers]);\n\n  // Reset form`,
    'dependency toggleStatus Remote',
  );

  source = replaceRequired(
    source,
    `    setFormFee(String(c.investmentFee));`,
    `    setFormFee(eventMode === 'RECRUITMENT' ? '' : String(c.investmentFee));`,
    'form fee khi sửa ứng viên',
  );

  source = replaceRequired(
    source,
    `      const res = await fetch('/api/customers', {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json' },\n        body: JSON.stringify({ ...c, status }),`,
    `      const res = await fetch(eventMode === 'RECRUITMENT' ? '/api/recruitment-candidates' : '/api/customers', {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json' },\n        body: JSON.stringify({ ...c, status }),`,
    'setStatus endpoint Remote',
  );

  source = replaceRequired(
    source,
    `  }, [customers, notify, sendCommand]);`,
    `  }, [customers, notify, sendCommand, eventMode]);`,
    'dependency setStatus Remote',
  );

  source = replaceRequired(
    source,
    `        const matchGift = !giftFilter || matchingTier?.giftName === giftFilter;\n        return matchSearch && matchStatus && matchGift;\n      })\n      .toSorted((a, b) => compareCustomerFees(a, b, sortDirection));\n  }, [customers, giftFilter, giftTiers, searchKeyword, sortDirection, statusFilter]);`,
    `        const matchGift = eventMode === 'RECRUITMENT' || !giftFilter || matchingTier?.giftName === giftFilter;\n        return matchSearch && matchStatus && matchGift;\n      })\n      .toSorted((a, b) => {\n        if (eventMode === 'RECRUITMENT') {\n          const direction = sortDirection === 'desc' ? 1 : -1;\n          return a.name.localeCompare(b.name, 'vi') * direction;\n        }\n        return compareCustomerFees(a, b, sortDirection);\n      });\n  }, [customers, eventMode, giftFilter, giftTiers, searchKeyword, sortDirection, statusFilter]);`,
    'sort/filter Remote',
  );
  source = source.replace('if (data.success && isCustomerSortDirection(data.sortDirection)', "if (eventMode === 'CUSTOMER' && data.success && isCustomerSortDirection(data.sortDirection)");
  source = source.replace('if (sortWritePending.current) return;', "if (eventMode === 'RECRUITMENT') { setSortDirection(value); return; }\n                    if (sortWritePending.current) return;");

  source = replaceRequired(
    source,
    `      {/* Stats bar — synced with main page */}`,
    `      <div className="flex-shrink-0 px-3 py-2" style={{ background: 'rgba(5,18,42,0.88)', borderBottom: '1px solid rgba(212,168,67,0.18)' }}>\n        <div className="grid grid-cols-2 gap-1 rounded-xl p-1" style={{ background: 'rgba(8,24,52,0.9)', border: '1px solid rgba(245,216,112,0.32)' }}>\n          <motion.button\n            whileTap={{ scale: 0.97 }}\n            onClick={() => switchEventMode('CUSTOMER')}\n            className="min-h-10 rounded-lg px-3 text-xs font-black uppercase tracking-wide"\n            style={{ background: eventMode === 'CUSTOMER' ? 'linear-gradient(135deg, #d4a843, #f5d870)' : 'transparent', color: eventMode === 'CUSTOMER' ? '#0a1628' : 'rgba(245,216,112,0.55)', border: eventMode === 'CUSTOMER' ? '1px solid #f5d870' : '1px solid transparent' }}\n          >HNKH</motion.button>\n          <motion.button\n            whileTap={{ scale: 0.97 }}\n            onClick={() => switchEventMode('RECRUITMENT')}\n            className="min-h-10 rounded-lg px-3 text-xs font-black uppercase tracking-wide"\n            style={{ background: eventMode === 'RECRUITMENT' ? 'linear-gradient(135deg, #047857, #10b981)' : 'transparent', color: eventMode === 'RECRUITMENT' ? '#ecfdf5' : 'rgba(167,243,208,0.55)', border: eventMode === 'RECRUITMENT' ? '1px solid #34d399' : '1px solid transparent' }}\n          >Sự kiện TD</motion.button>\n        </div>\n      </div>\n\n      {/* Stats bar — synced with main page */}`,
    'nút chuyển chế độ Remote',
  );

  source = replaceRegexRequired(
    source,
    /      \{\/\* Stats bar — synced with main page \*\/\}[\s\S]*?\n\n      \{\/\* Status count row \*\/\}/,
    `      {/* Stats bar — synced with main page */}\n      <div className="flex-shrink-0 px-3 py-1.5 flex gap-1.5" style={{ background: 'rgba(15,34,64,0.6)', borderBottom: '1px solid rgba(212,168,67,0.15)' }}>\n        <div className="min-w-0 flex-1 flex items-center gap-1 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(20,42,82,0.8)', border: '1px solid rgba(255,224,138,0.25)' }}>\n          <Users className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#ffe08a' }} />\n          <span className="text-xs font-bold" style={{ color: 'rgba(255,224,138,0.6)' }}>{eventMode === 'RECRUITMENT' ? 'UV' : 'KH'}</span>\n          <span className="text-sm font-black" style={{ color: '#ffe08a' }}>{customers.length}</span>\n        </div>\n        <div className="min-w-0 flex-1 flex items-center gap-1 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(20,42,82,0.8)', border: '1px solid rgba(255,224,138,0.25)' }}>\n          <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#00e676' }} />\n          <span className="text-[10px] font-bold" style={{ color: 'rgba(255,224,138,0.6)' }}>{eventMode === 'RECRUITMENT' ? 'Tham dự' : 'Phí'}</span>\n          <span className="text-xs font-black truncate" style={{ color: '#00e676' }}>{eventMode === 'RECRUITMENT' ? countChuaNhan : totalFee + 'tr'}</span>\n        </div>\n        <div className="min-w-0 flex-1 flex items-center gap-1 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(20,42,82,0.8)', border: '1px solid rgba(255,224,138,0.25)' }}>\n          <Crown className="w-3.5 h-3.5 flex-shrink-0" style={{ color: '#ffe08a' }} />\n          <span className="text-[10px] font-bold" style={{ color: 'rgba(255,224,138,0.6)' }}>{eventMode === 'RECRUITMENT' ? 'Vắng' : 'Quà'}</span>\n          <span className="text-xs font-black truncate" style={{ color: eventMode === 'RECRUITMENT' ? '#f87171' : '#ffe08a' }}>{eventMode === 'RECRUITMENT' ? countKhongNhan : formatVND(totalGiftValue)}</span>\n        </div>\n      </div>\n\n      {/* Status count row */}`,
    'stats bar Remote động',
  );

  source = replaceRegexRequired(
    source,
    /      \{\/\* Status count row \*\/\}[\s\S]*?\n\n\n      \{\/\* Content — always-visible add\/edit form \+ customer list \*\/\}/,
    `      {/* Status count row */}\n      {eventMode === 'RECRUITMENT' ? (\n        <div className="flex-shrink-0 px-3 py-1 flex gap-1.5" style={{ background: 'rgba(10,18,40,0.7)', borderBottom: '1px solid rgba(212,168,67,0.12)' }}>\n          <div className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg" style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.24)' }}>\n            <Check className="h-3.5 w-3.5" style={{ color: '#22c55e' }} />\n            <span className="text-[10px] font-semibold" style={{ color: 'rgba(167,243,208,0.75)' }}>Tham dự BVLN T8</span>\n            <span className="text-xs font-black" style={{ color: '#22c55e' }}>{countChuaNhan}</span>\n          </div>\n          <div className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}>\n            <span className="text-[10px] font-semibold" style={{ color: 'rgba(248,113,113,0.75)' }}>Không tham dự</span>\n            <span className="text-xs font-black" style={{ color: '#ef4444' }}>{countKhongNhan}</span>\n          </div>\n        </div>\n      ) : (\n        <div className="flex-shrink-0 px-3 py-1 flex gap-1.5" style={{ background: 'rgba(10,18,40,0.7)', borderBottom: '1px solid rgba(212,168,67,0.12)' }}>\n          <div className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(180,83,9,0.12)', border: '1px solid rgba(245,158,11,0.2)' }}><span className="text-[10px] font-semibold" style={{ color: 'rgba(253,211,77,0.6)' }}>Chưa nhận</span><span className="text-xs font-black" style={{ color: '#fcd34d' }}>{countChuaNhan}</span></div>\n          <div className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.2)' }}><span className="text-[10px] font-semibold" style={{ color: 'rgba(0,230,118,0.6)' }}>Đã nhận</span><span className="text-xs font-black" style={{ color: '#00e676' }}>{countDaNhan}</span></div>\n          <div className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-lg" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)' }}><span className="text-[10px] font-semibold" style={{ color: 'rgba(239,68,68,0.6)' }}>Không nhận</span><span className="text-xs font-black" style={{ color: '#ef4444' }}>{countKhongNhan}</span></div>\n        </div>\n      )}\n\n\n      {/* Content — always-visible add/edit form + customer list */}`,
    'status count Remote động',
  );

  source = replaceRequired(
    source,
    `                  placeholder="Tìm tên, TVV..."`,
    `                  placeholder={eventMode === 'RECRUITMENT' ? 'Tìm ứng viên, CQL...' : 'Tìm tên, TVV...'}`,
    'placeholder search Remote',
  );

  source = replaceRequired(
    source,
    `                <option value="">Tất cả TT</option>\n                <option value="Đã nhận quà">Đã nhận</option>\n                <option value="Chưa nhận quà">Chưa nhận</option>\n                <option value="Không nhận quà">Không nhận</option>`,
    `                <option value="">Tất cả TT</option>\n                {eventMode === 'RECRUITMENT' ? (\n                  <>\n                    <option value="Chưa nhận quà">Tham dự BVLN T8</option>\n                    <option value="Không nhận quà">Không tham dự</option>\n                  </>\n                ) : (\n                  <>\n                    <option value="Đã nhận quà">Đã nhận</option>\n                    <option value="Chưa nhận quà">Chưa nhận</option>\n                    <option value="Không nhận quà">Không nhận</option>\n                  </>\n                )}`,
    'option status Remote',
  );

  source = replaceRequired(
    source,
    `              <select value={giftFilter}`,
    `              <select disabled={eventMode === 'RECRUITMENT'} value={giftFilter}`,
    'disable lọc quà Remote',
  );

  source = replaceRequired(
    source,
    `                <option value="">Tất cả quà</option>`,
    `                <option value="">{eventMode === 'RECRUITMENT' ? 'Quà: không áp dụng' : 'Tất cả quà'}</option>`,
    'label lọc quà Remote',
  );

  source = replaceRequired(source, `label: 'Phí cao → thấp'`, `label: eventMode === 'RECRUITMENT' ? 'Tên A → Z' : 'Phí cao → thấp'`, 'sort desc Remote');
  source = replaceRequired(source, `label: 'Phí thấp → cao'`, `label: eventMode === 'RECRUITMENT' ? 'Tên Z → A' : 'Phí thấp → cao'`, 'sort asc Remote');
  source = replaceRequired(source, `aria-label="Sắp xếp danh sách khách hàng theo phí đầu tư"`, `aria-label={eventMode === 'RECRUITMENT' ? 'Sắp xếp danh sách ứng viên' : 'Sắp xếp danh sách khách hàng theo phí đầu tư'}`, 'aria sort Remote');

  source = replaceRequired(
    source,
    `              <span className="text-sm font-bold" style={{ color: '#ffe08a' }}>\n                {editingCustomer ? '✏️ Sửa khách hàng' : '➕ Thêm khách hàng'}\n              </span>`,
    `              <span className="text-sm font-bold" style={{ color: '#ffe08a' }}>\n                {eventMode === 'RECRUITMENT'\n                  ? (editingCustomer ? '✏️ Sửa ứng viên' : '➕ Thêm ứng viên')\n                  : (editingCustomer ? '✏️ Sửa khách hàng' : '➕ Thêm khách hàng')}\n              </span>`,
    'tiêu đề form Remote',
  );

  source = replaceRequired(
    source,
    `            <input\n              type="text"\n              placeholder="Tên khách hàng *"`,
    `            {eventMode === 'RECRUITMENT' && (\n              <div className="rounded-lg px-2.5 py-2 text-[11px] leading-relaxed" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(52,211,153,0.22)', color: 'rgba(209,250,229,0.78)' }}>\n                Tên khách hàng → <b>Ứng viên</b> • TVV → <b>CQL</b> • Phí/Quà không dùng trong bảng tuyển dụng.\n              </div>\n            )}\n            <input\n              type="text"\n              placeholder="Tên khách hàng *"`,
    'hướng dẫn mapping form Remote',
  );

  source = replaceRegexRequired(
    source,
    /            \{formFee && giftTiers\.length > 0 && \([\s\S]*?\n            \)\}/,
    `            {eventMode === 'RECRUITMENT' ? (\n              <div className="px-2 py-1.5 rounded-lg text-xs" style={{ background: 'rgba(212,168,67,0.08)', color: 'rgba(245,216,112,0.72)', border: '1px solid rgba(212,168,67,0.16)' }}>\n                Phí và quà tặng không áp dụng cho Sự kiện tuyển dụng.\n              </div>\n            ) : formFee && giftTiers.length > 0 ? (\n              <div className="px-2 py-1.5 rounded-lg text-xs" style={{ background: 'rgba(16,185,129,0.1)', color: '#00e676' }}>\n                <Gift className="w-3 h-3 inline mr-1" />\n                Quà: {getGiftByFee(parseFloat(formFee) || 0) || 'Không thuộc khung nào'}\n              </div>\n            ) : null}`,
    'preview quà Remote',
  );

  source = replaceRequired(
    source,
    `            {/* Status picker — only when not already "Đã nhận" */}`,
    `            {eventMode === 'RECRUITMENT' && (\n              <div className="text-[10px] text-center" style={{ color: 'rgba(167,243,208,0.72)' }}>\n                <b>Chưa nhận</b> = ✓ Tham dự BVLN tháng 8 &nbsp;•&nbsp; <b>Không nhận</b> = để trống\n              </div>\n            )}\n            {/* Status picker — only when not already "Đã nhận" */}`,
    'chú thích trạng thái tuyển dụng Remote',
  );

  source = replaceRequired(
    source,
    `                <p className="text-sm" style={{ color: 'rgba(212,168,67,0.3)' }}>Không có khách hàng</p>`,
    `                <p className="text-sm" style={{ color: 'rgba(212,168,67,0.3)' }}>{eventMode === 'RECRUITMENT' ? 'Không có ứng viên' : 'Không có khách hàng'}</p>`,
    'empty list Remote',
  );

  const inlineStatusColor = `                const statusColor: Record<string, string> = {\n                  'Đã nhận quà': '#00e676',\n                  'Chưa nhận quà': '#ffe08a',\n                  'Không nhận quà': '#ef4444',\n                };\n`;
  const hadInlineStatusColor = source.includes(inlineStatusColor);
  if (hadInlineStatusColor) source = source.replace(inlineStatusColor, '');

  source = replaceRequired(
    source,
    `              sortedCustomers.map(c => {\n                const giftName = getGiftByFee(c.investmentFee);\n                const mcHighlight: McHighlight = c.mcHighlight || '';\n                const highlightChoices = [\n                  { value: 'green' as const, label: 'Xanh lá', fill: '#86efac', border: '#4ade80', glow: 'rgba(74,222,128,0.34)' },\n                  { value: 'pink' as const, label: 'Hồng đỏ', fill: '#fda4af', border: '#fb7185', glow: 'rgba(251,113,133,0.32)' },\n                  { value: 'yellow' as const, label: 'Vàng', fill: '#fde68a', border: '#facc15', glow: 'rgba(250,204,21,0.30)' },\n                ];\n                return (`,
    `              sortedCustomers.map(c => {\n                const giftName = getGiftByFee(c.investmentFee);\n                const mcHighlight: McHighlight = c.mcHighlight || '';\n                const highlightChoices = [\n                  { value: 'green' as const, label: 'Xanh lá', fill: '#86efac', border: '#4ade80', glow: 'rgba(74,222,128,0.34)' },\n                  { value: 'pink' as const, label: 'Hồng đỏ', fill: '#fda4af', border: '#fb7185', glow: 'rgba(251,113,133,0.32)' },\n                  { value: 'yellow' as const, label: 'Vàng', fill: '#fde68a', border: '#facc15', glow: 'rgba(250,204,21,0.30)' },\n                ];\n                if (eventMode === 'RECRUITMENT') {\n                  return (\n                    <motion.div\n                      key={c.id}\n                      layout\n                      className="rounded-xl p-2.5 space-y-2"\n                      style={{ background: '#334155', border: '1px solid rgba(245,216,112,0.48)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08)' }}\n                    >\n                      <div className="flex items-start gap-2">\n                        <div className="flex-1 min-w-0">\n                          <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'rgba(245,216,112,0.58)' }}>Ứng viên</div>\n                          <div className="text-sm font-bold leading-snug break-words" style={{ color: '#ffe08a' }}>{titleCase(c.name)}</div>\n                          <div className="mt-0.5 text-xs" style={{ color: 'rgba(219,234,254,0.72)' }}>CQL: {titleCase(c.advisor) || '—'}</div>\n                        </div>\n                        <div className="flex flex-shrink-0 gap-1.5">\n                          <motion.button whileTap={{ scale: 0.85 }} onClick={() => startEdit(c)} className="p-2.5 rounded-lg touch-manipulation" style={{ background: 'rgba(212,168,67,0.12)', border: '1px solid rgba(212,168,67,0.2)' }}><Edit3 className="w-4 h-4" style={{ color: '#d4a843' }} /></motion.button>\n                          <motion.button whileTap={{ scale: 0.85 }} onClick={() => { if (confirm('Xóa ' + c.name + '?')) deleteCustomer(c.id); }} className="p-2.5 rounded-lg touch-manipulation" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.16)' }}><Trash2 className="w-4 h-4" style={{ color: '#ef4444' }} /></motion.button>\n                        </div>\n                      </div>\n                      <div className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-lg px-2.5 py-2" style={{ background: '#263445', border: '1px solid rgba(245,216,112,0.24)' }}>\n                        <div>\n                          <div className="text-[9px] font-bold uppercase tracking-wider" style={{ color: 'rgba(167,243,208,0.58)' }}>Tham dự BVLN tháng 8</div>\n                          <div className="mt-1 text-xs" style={{ color: 'rgba(248,250,252,0.72)' }}>Ghi chú: {c.note || '—'}</div>\n                        </div>\n                        {c.status === 'Chưa nhận quà' ? <Check className="h-7 w-7" strokeWidth={3.4} style={{ color: '#22c55e' }} /> : <span className="h-7 w-7" />}\n                      </div>\n                      <div className="grid grid-cols-2 gap-1.5">\n                        <motion.button whileTap={{ scale: 0.94 }} onClick={() => setStatus(c.id, 'Chưa nhận quà')} className="min-h-9 rounded-lg px-2 py-1.5 text-[11px] font-bold touch-manipulation" style={c.status === 'Chưa nhận quà' ? { background: '#059669', color: '#fff', border: '1px solid #22c55e' } : { background: '#475569', color: '#e2e8f0', border: '1px solid #64748b' }}>Chưa nhận</motion.button>\n                        <motion.button whileTap={{ scale: 0.94 }} onClick={() => setStatus(c.id, 'Không nhận quà')} className="min-h-9 rounded-lg px-2 py-1.5 text-[11px] font-bold touch-manipulation" style={c.status === 'Không nhận quà' ? { background: '#dc2626', color: '#fff', border: '1px solid #ef4444' } : { background: '#475569', color: '#e2e8f0', border: '1px solid #64748b' }}>Không nhận</motion.button>\n                      </div>\n                    </motion.div>\n                  );\n                }\n                return (`,
    'card ứng viên Remote',
  );

  if (hadInlineStatusColor) {
    source = source.replace(
      `                const giftName = getGiftByFee(c.investmentFee);\n                if (eventMode === 'RECRUITMENT') {`,
      `                const giftName = getGiftByFee(c.investmentFee);\n${inlineStatusColor}                if (eventMode === 'RECRUITMENT') {`,
    );
  }

  source = source.replaceAll(
    `Đánh dấu tất cả đã nhận quà`,
    `{eventMode === 'RECRUITMENT' ? 'Đánh dấu tất cả tham dự' : 'Đánh dấu tất cả đã nhận quà'}`,
  );
  source = source.replaceAll(
    `Đánh dấu tất cả chưa nhận quà`,
    `{eventMode === 'RECRUITMENT' ? 'Bỏ đánh dấu tất cả tham dự' : 'Đánh dấu tất cả chưa nhận quà'}`,
  );

  fs.writeFileSync(remotePath, source.replace(/\n/g, eol), 'utf8');
  console.log('✓ Remote: đã thêm nút HNKH / Sự kiện TD và mapping ứng viên.');
}

patchMainPage();
patchRemotePage();
