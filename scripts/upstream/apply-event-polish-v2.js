const fs = require('fs');
const path = require('path');

const mainPath = path.resolve(__dirname, '../src/app/page.tsx');
const luckyPath = path.resolve(__dirname, '../src/app/lucky-draw/page.tsx');
const mainMarker = 'event-polish-v2-main';
const luckyMarker = 'event-polish-v2-lucky';

function replaceRequired(source, from, to, label) {
  if (!source.includes(from)) {
    throw new Error(`[Event polish v2] Không tìm thấy ${label}`);
  }
  return source.replace(from, to);
}

function patchMain() {
  let source = fs.readFileSync(mainPath, 'utf8');
  if (source.includes(mainMarker)) {
    console.log('✓ Main v2: nền/bảng/cài đặt tuyển dụng đã tồn tại.');
    return;
  }

  if (!source.includes('event-mode-recruitment-v1')) {
    throw new Error('[Event polish v2] Main cần chạy sau apply-recruitment-event-mode.js');
  }

  source = replaceRequired(
    source,
    "import { SettingsModal } from '@/components/investment-app/SettingsModal';",
    "import { SettingsModal } from '@/components/investment-app/SettingsModal';\nimport { RecruitmentSettingsModal } from '@/components/investment-app/RecruitmentSettingsModal';",
    'import RecruitmentSettingsModal',
  );

  source = replaceRequired(
    source,
    "  'TOGGLE_IMAGE_POPUP', 'TOGGLE_IMAGE_1', 'TOGGLE_IMAGE_2', 'SET_EVENT_MODE',\n]);",
    "  'TOGGLE_IMAGE_POPUP', 'TOGGLE_IMAGE_1', 'TOGGLE_IMAGE_2', 'SET_EVENT_MODE', 'REFRESH_RECRUITMENT_SETTINGS',\n]);",
    'MAIN_COMMANDS tuyển dụng v2',
  );

  source = replaceRequired(
    source,
    "  const [recruitmentLoading, setRecruitmentLoading] = useState(false);",
    `  const [recruitmentLoading, setRecruitmentLoading] = useState(false);\n  // ${mainMarker}\n  const [recruitmentSettings, setRecruitmentSettings] = useState({\n    name: 'SỰ KIỆN TUYỂN DỤNG',\n    date: '',\n    location: '',\n    attendanceTitle: 'Tham dự BVLN tháng 8',\n  });\n\n  const loadRecruitmentSettings = async () => {\n    try {\n      const response = await fetch('/api/recruitment-settings', { cache: 'no-store' });\n      const data = await response.json();\n      if (data.success && data.settings) setRecruitmentSettings(data.settings);\n    } catch (error) {\n      console.error('Recruitment settings sync failed:', error);\n    }\n  };`,
    'state cài đặt tuyển dụng',
  );

  source = replaceRequired(
    source,
    `  useEffect(() => {\n    void loadEventMode();\n  }, []);`,
    `  useEffect(() => {\n    void loadEventMode();\n    void loadRecruitmentSettings();\n\n    const handleSettingsUpdated = (event) => {\n      const detail = event?.detail;\n      if (detail) setRecruitmentSettings(detail);\n    };\n    window.addEventListener('recruitment-settings-updated', handleSettingsUpdated);\n    return () => window.removeEventListener('recruitment-settings-updated', handleSettingsUpdated);\n  }, []);`,
    'effect tải cài đặt tuyển dụng',
  );

  source = replaceRequired(
    source,
    `              case 'SET_EVENT_MODE': {`,
    `              case 'REFRESH_RECRUITMENT_SETTINGS':\n                if (payload && Object.keys(payload).length > 0) {\n                  setRecruitmentSettings(prev => ({ ...prev, ...payload }));\n                } else {\n                  await loadRecruitmentSettings();\n                }\n                break;\n              case 'SET_EVENT_MODE': {`,
    'command refresh cài đặt tuyển dụng',
  );

  source = replaceRequired(
    source,
    `{eventMode === 'RECRUITMENT' ? 'SỰ KIỆN TUYỂN DỤNG' : store.eventInfo.name}`,
    `{eventMode === 'RECRUITMENT' ? recruitmentSettings.name : store.eventInfo.name}`,
    'tên sự kiện tuyển dụng trên header',
  );

  source = replaceRequired(
    source,
    `{store.eventInfo.date} &bull; {store.eventInfo.location}`,
    `{eventMode === 'RECRUITMENT' ? recruitmentSettings.date : store.eventInfo.date} &bull; {eventMode === 'RECRUITMENT' ? recruitmentSettings.location : store.eventInfo.location}`,
    'ngày/địa điểm sự kiện trên header',
  );

  source = replaceRequired(
    source,
    `{eventMode === 'CUSTOMER' && <SettingsModal />}\n            {eventMode === 'CUSTOMER' && <CustomerFormModal />}`,
    `{eventMode === 'CUSTOMER' ? <SettingsModal /> : <RecruitmentSettingsModal />}\n            {eventMode === 'CUSTOMER' && <CustomerFormModal />}`,
    'nút cài đặt theo chế độ',
  );

  source = replaceRequired(
    source,
    `      <div className="relative z-30 flex-shrink-0 grid grid-cols-3 gap-2 md:gap-4 px-2 md:px-5 pt-2 md:pt-3">`,
    `      <div className={\`relative z-30 flex-shrink-0 grid-cols-3 gap-2 md:gap-4 px-2 md:px-5 pt-2 md:pt-3 \${eventMode === 'RECRUITMENT' ? 'hidden' : 'grid'}\`}>`,
    'ẩn 3 ô tổng hợp ở tuyển dụng',
  );

  source = replaceRequired(
    source,
    `      <div className="flex-1 min-h-0 px-3 md:px-5 pt-2.5 pb-1 hidden md:flex md:flex-col">`,
    `      <div className={\`flex-1 min-h-0 px-3 md:px-5 pb-1 hidden md:flex md:flex-col \${eventMode === 'RECRUITMENT' ? 'pt-1' : 'pt-2.5'}\`}>`,
    'kéo bảng tuyển dụng lên',
  );

  source = replaceRequired(
    source,
    `{['STT', 'Ứng viên', 'CQL', 'Tham dự BVLN tháng 8', 'Ghi chú'].map((header, index) => (`,
    `{['STT', 'Ứng viên', 'CQL', recruitmentSettings.attendanceTitle, 'Ghi chú'].map((header, index) => (`,
    'tiêu đề cột tham dự desktop',
  );

  source = replaceRequired(
    source,
    `        store.eventInfo,\n      );`,
    `        {\n          name: recruitmentSettings.name,\n          date: recruitmentSettings.date,\n          location: recruitmentSettings.location,\n          attendanceTitle: recruitmentSettings.attendanceTitle,\n        },\n      );`,
    'cài đặt file Excel tuyển dụng',
  );

  source = replaceRequired(
    source,
    `<span className="text-[9px] font-bold text-center" style={{ color: 'rgba(245,216,112,0.68)' }}>BVLN T8</span>`,
    `<span className="max-w-[92px] text-[9px] font-bold text-center leading-tight" style={{ color: 'rgba(245,216,112,0.68)' }}>{recruitmentSettings.attendanceTitle}</span>`,
    'nhãn tham dự mobile tuyển dụng',
  );

  fs.writeFileSync(mainPath, source, 'utf8');
  console.log('✓ Main v2: ẩn tổng hợp tuyển dụng, thêm cài đặt và tiêu đề cột động.');
}

function patchLuckyDraw() {
  let source = fs.readFileSync(luckyPath, 'utf8');
  if (source.includes(luckyMarker)) {
    console.log('✓ Lucky draw v2: sidebar đã đồng tone và bỏ KH/TVV.');
    return;
  }

  source = replaceRequired(
    source,
    `  const [drawMode, setDrawMode] = useState<DrawMode>('customer');`,
    `  const [drawMode] = useState<DrawMode>('customer'); // ${luckyMarker}: cố định DS khách hàng tham dự theo yêu cầu giao diện`,
    'state drawMode',
  );

  const mobileToggle = `              <div className="flex gap-0.5 p-0.5 rounded-md" style={{ background: 'rgba(10,22,40,0.6)' }}>\n                <button onClick={() => setDrawMode('customer')} className="px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-all"\n                  style={{ background: drawMode === 'customer' ? 'linear-gradient(135deg, #d4a843, #c9a227)' : 'transparent', color: drawMode === 'customer' ? '#0a1628' : 'rgba(212,168,67,0.5)' }}>KH</button>\n                <button onClick={() => setDrawMode('advisor')} className="px-2 py-0.5 rounded text-[9px] font-bold uppercase transition-all"\n                  style={{ background: drawMode === 'advisor' ? 'linear-gradient(135deg, #d4a843, #c9a227)' : 'transparent', color: drawMode === 'advisor' ? '#0a1628' : 'rgba(212,168,67,0.5)' }}>TVV</button>\n              </div>`;
  source = replaceRequired(
    source,
    mobileToggle,
    `              <span className="rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-wider" style={{ background: 'rgba(7,19,38,0.72)', border: '1px solid rgba(245,216,112,0.28)', color: '#f5d870' }}>DS tham dự quay số</span>`,
    'KH/TVV mobile',
  );

  source = replaceRequired(
    source,
    `          <div className="flex-1 min-h-0 flex flex-col" style={{ background: 'rgba(10,22,40,0.95)' }}>`,
    `          <div className="flex-1 min-h-0 flex flex-col" style={{ background: 'linear-gradient(155deg, rgba(5,18,42,0.98), rgba(11,32,64,0.98) 55%, rgba(24,20,66,0.96))' }}>`,
    'nền danh sách mobile quay số',
  );

  source = replaceRequired(
    source,
    `            <div className="flex-shrink-0 flex items-center px-3 py-1.5" style={{ background: 'linear-gradient(135deg, #0f2042, #162d50)', borderBottom: '1px solid rgba(212,168,67,0.3)' }}>`,
    `            <div className="flex-shrink-0 flex items-center px-3 py-1.5" style={{ background: 'linear-gradient(135deg, rgba(10,31,67,0.98), rgba(24,28,78,0.94))', borderBottom: '1px solid rgba(245,216,112,0.42)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)' }}>`,
    'header danh sách mobile quay số',
  );

  source = replaceRequired(
    source,
    `            background: 'linear-gradient(160deg, rgba(8,50,68,0.99) 0%, rgba(15,72,91,0.99) 46%, rgba(46,28,89,0.99) 100%)',\n            borderRight: '2px solid rgba(103,232,249,0.62)',\n            boxShadow: 'inset -14px 0 34px rgba(34,211,238,0.08), 12px 0 34px rgba(0,0,0,0.28), 0 0 34px rgba(34,211,238,0.08)',`,
    `            background: 'linear-gradient(160deg, rgba(5,18,42,0.995) 0%, rgba(10,34,68,0.99) 48%, rgba(27,22,74,0.98) 100%)',\n            borderRight: '2px solid rgba(245,216,112,0.42)',\n            boxShadow: 'inset -14px 0 34px rgba(59,130,246,0.06), 12px 0 34px rgba(0,0,0,0.34), 0 0 28px rgba(139,92,246,0.08)',`,
    'nền sidebar desktop quay số',
  );

  source = replaceRequired(
    source,
    `            <div className="flex-shrink-0 flex items-center px-3 py-2" style={{ background: 'linear-gradient(135deg, rgba(8,145,178,0.94), rgba(14,116,144,0.82))', borderBottom: '1px solid rgba(165,243,252,0.52)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.16)' }}>\n              <Users className="w-6 h-6" style={{ color: '#cffafe' }} />\n              <span style={{ color: '#ecfeff' }} className="font-extrabold text-2xl uppercase ml-1.5">Khách Hàng</span>\n              <span style={{ color: 'rgba(207,250,254,0.72)' }} className="text-base ml-1">({allCustomers.length})</span>\n              <div className="ml-auto flex gap-0.5 p-0.5 rounded" style={{ background: 'rgba(15,34,64,0.6)' }}>\n                <button onClick={() => setDrawMode('customer')} className="px-2.5 py-0.5 rounded text-base font-bold uppercase transition-all"\n                  style={{ background: drawMode === 'customer' ? 'linear-gradient(135deg, #e8b84a, #c9a227)' : 'transparent', color: drawMode === 'customer' ? '#0f2240' : 'rgba(232,184,74,0.5)' }}>KH</button>\n                <button onClick={() => setDrawMode('advisor')} className="px-2.5 py-0.5 rounded text-base font-bold uppercase transition-all"\n                  style={{ background: drawMode === 'advisor' ? 'linear-gradient(135deg, #e8b84a, #c9a227)' : 'transparent', color: drawMode === 'advisor' ? '#0f2240' : 'rgba(232,184,74,0.5)' }}>TVV</button>\n              </div>\n            </div>`,
    `            <div className="flex-shrink-0 flex items-center px-3 py-2" style={{ background: 'linear-gradient(135deg, rgba(10,31,67,0.99), rgba(27,25,80,0.96))', borderBottom: '1px solid rgba(245,216,112,0.46)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.07)' }}>\n              <Users className="w-5 h-5" style={{ color: '#f5d870' }} />\n              <span style={{ color: '#f8fafc' }} className="font-extrabold text-xl uppercase ml-1.5">Khách Hàng</span>\n              <span style={{ color: 'rgba(245,216,112,0.66)' }} className="text-sm ml-1">({allCustomers.length})</span>\n              <span className="ml-auto rounded-lg px-2.5 py-1 text-[10px] font-black uppercase tracking-wider" style={{ background: 'rgba(5,18,42,0.72)', border: '1px solid rgba(245,216,112,0.28)', color: '#f5d870' }}>DS tham dự quay số</span>\n            </div>`,
    'header khách hàng desktop quay số',
  );

  source = replaceRequired(
    source,
    `          <div className="flex-[1] min-h-0 flex flex-col" style={{ borderTop: '2px solid rgba(196,181,253,0.46)', background: 'rgba(35,20,75,0.3)' }}>\n            <div className="flex-shrink-0 flex items-center px-3 py-2" style={{ background: 'linear-gradient(135deg, rgba(109,40,217,0.88), rgba(76,29,149,0.92))', borderBottom: '1px solid rgba(221,214,254,0.45)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)' }}>\n              <Gift className="w-6 h-6" style={{ color: '#f5d0fe' }} />\n              <span style={{ color: '#faf5ff' }} className="font-extrabold text-2xl uppercase ml-1.5">Giải & Quà</span>`,
    `          <div className="flex-[1] min-h-0 flex flex-col" style={{ borderTop: '2px solid rgba(245,216,112,0.32)', background: 'rgba(8,22,51,0.44)' }}>\n            <div className="flex-shrink-0 flex items-center px-3 py-2" style={{ background: 'linear-gradient(135deg, rgba(13,35,73,0.98), rgba(36,24,86,0.94))', borderBottom: '1px solid rgba(245,216,112,0.38)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.07)' }}>\n              <Gift className="w-5 h-5" style={{ color: '#f5d870' }} />\n              <span style={{ color: '#f8fafc' }} className="font-extrabold text-xl uppercase ml-1.5">Giải & Quà</span>`,
    'khối giải & quà desktop',
  );

  fs.writeFileSync(luckyPath, source, 'utf8');
  console.log('✓ Lucky draw v2: sidebar cùng tone sân khấu, KH/TVV đổi thành DS tham dự quay số.');
}

patchMain();
patchLuckyDraw();
