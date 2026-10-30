const fs = require('fs');
const path = require('path');

const mainPath = path.resolve(__dirname, '../src/app/page.tsx');
const marker = 'recruitment-table-layout-v1';

function replaceRequired(source, from, to, label) {
  if (!source.includes(from)) {
    throw new Error(`[Recruitment table layout] Không tìm thấy ${label}`);
  }
  return source.replace(from, to);
}

let source = fs.readFileSync(mainPath, 'utf8');

if (source.includes(marker)) {
  console.log('✓ Recruitment table layout: đã tồn tại.');
  process.exit(0);
}

if (!source.includes('event-polish-v2-main')) {
  throw new Error('[Recruitment table layout] Cần chạy sau apply-event-polish-v2.js');
}

// Tăng độ hiện diện của header chung: cao hơn, title lớn hơn và viền gold rõ hơn.
source = replaceRequired(
  source,
  `style={{ background: 'linear-gradient(135deg, #142a52, #1c3a6e, #142a52)', borderBottom: '2px solid rgba(255,224,138,0.5)' }}`,
  `style={{ background: 'linear-gradient(135deg, #142a52, #1c3a6e, #142a52)', borderBottom: '3px solid rgba(255,224,138,0.72)', boxShadow: '0 8px 24px rgba(3,15,36,0.38), inset 0 -1px 0 rgba(255,240,180,0.16)' }}`,
  'viền header trang',
);

source = replaceRequired(
  source,
  `<div className="relative px-2 py-2 md:px-6 md:py-2.5 flex items-center justify-center md:justify-between">`,
  `<div className="relative px-2 py-2.5 md:px-7 md:py-3.5 flex items-center justify-center md:justify-between">`,
  'chiều cao header trang',
);

source = replaceRequired(
  source,
  `<img src="/logo.png" alt="Logo" className="h-[50px] w-auto object-contain" />`,
  `<img src="/logo.png" alt="Logo" className="h-[58px] w-auto object-contain" />`,
  'logo header trang',
);

source = replaceRequired(
  source,
  `fontSize: 'clamp(0.95rem, 1.8vw, 1.65rem)',`,
  `fontSize: 'clamp(1.08rem, 2.05vw, 1.9rem)',`,
  'cỡ chữ tên sự kiện',
);

source = replaceRequired(
  source,
  `className="font-medium text-[11px] md:text-sm mt-0.5 whitespace-nowrap"`,
  `className="font-semibold text-xs md:text-base mt-1 whitespace-nowrap"`,
  'ngày địa điểm header',
);

source = replaceRequired(
  source,
  `<div className={\`flex-1 min-h-0 px-3 md:px-5 pb-1 hidden md:flex md:flex-col \${eventMode === 'RECRUITMENT' ? 'pt-1' : 'pt-2.5'}\`}>`,
  `<div className={\`flex-1 min-h-0 hidden md:flex md:flex-col \${eventMode === 'RECRUITMENT' ? 'p-[clamp(30px,3vw,48px)]' : 'px-3 md:px-5 pt-2.5 pb-1'}\`} data-recruitment-table-layout="${marker}">`,
  'khoảng cách 4 phía của bảng tuyển dụng',
);

source = replaceRequired(
  source,
  `ref={tableBodyRef}\n              className="h-full rounded-md shadow-lg overflow-hidden"\n              style={{ background: 'linear-gradient(155deg, rgba(21,52,98,0.97), rgba(9,30,66,0.98))'`,
  `ref={tableBodyRef}\n              className="h-full rounded-xl shadow-lg overflow-hidden"\n              style={{ background: 'linear-gradient(155deg, rgba(21,52,98,0.97), rgba(9,30,66,0.98))'`,
  'bo góc bảng tuyển dụng',
);

source = replaceRequired(
  source,
  `className="py-3.5 px-2 font-bold uppercase tracking-wide text-center" style={{ color: '#ffe08a', borderRight: index < 4 ? '1px solid rgba(245,216,112,0.48)' : undefined, borderBottom: '2px solid rgba(245,216,112,0.72)', textShadow: '0 1px 2px rgba(0,0,0,0.6)', fontSize: 'clamp(0.72rem, 1.05vw, 1.08rem)' }}`,
  `className="py-[18px] px-3 font-black uppercase tracking-wide text-center" style={{ color: '#ffe08a', borderRight: index < 4 ? '2px solid rgba(245,216,112,0.58)' : undefined, borderBottom: '3px solid rgba(245,216,112,0.82)', textShadow: '0 1px 3px rgba(0,0,0,0.72)', fontSize: 'clamp(1.06rem, 1.45vw, 1.55rem)' }}`,
  'cỡ chữ và viền tiêu đề bảng tuyển dụng',
);

source = replaceRequired(
  source,
  `className="py-3 px-2 text-center font-bold" style={{ color: '#f5d870', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(0.82rem, 1.2vw, 1.18rem)' }}`,
  `className="py-3.5 px-2 text-center font-bold" style={{ color: '#f5d870', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(1.02rem, 1.36vw, 1.46rem)' }}`,
  'cỡ chữ STT tuyển dụng',
);

source = replaceRequired(
  source,
  `className="py-3 px-4 text-left font-bold" style={{ color: '#f8fafc', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: fitCellFontSize(titleCase(realCandidate.name)) }}`,
  `className="py-3.5 px-4 text-left font-bold" style={{ color: '#f8fafc', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(1.06rem, 1.4vw, 1.5rem)' }}`,
  'cỡ chữ ứng viên',
);

source = replaceRequired(
  source,
  `className="py-3 px-4 text-left" style={{ color: '#dbeafe', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: fitCellFontSize(titleCase(realCandidate.advisor)) }}`,
  `className="py-3.5 px-4 text-left" style={{ color: '#dbeafe', borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(1.02rem, 1.34vw, 1.44rem)' }}`,
  'cỡ chữ CQL',
);

source = replaceRequired(
  source,
  `className="py-3 px-2 text-center" style={{ borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)' }}`,
  `className="py-3.5 px-2 text-center" style={{ borderRight: '1px solid rgba(245,216,112,0.38)', borderBottom: '1px solid rgba(245,216,112,0.32)' }}`,
  'chiều cao ô tham dự',
);

source = replaceRequired(
  source,
  `<Check className="mx-auto h-7 w-7" strokeWidth={3.4}`,
  `<Check className="mx-auto h-8 w-8" strokeWidth={3.4}`,
  'dấu tick tuyển dụng',
);

source = replaceRequired(
  source,
  `className="py-3 px-3 text-left" style={{ color: '#f8fafc', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(0.76rem, 1vw, 1rem)' }}`,
  `className="py-3.5 px-4 text-left" style={{ color: '#f8fafc', borderBottom: '1px solid rgba(245,216,112,0.32)', fontSize: 'clamp(0.98rem, 1.26vw, 1.34rem)' }}`,
  'cỡ chữ ghi chú tuyển dụng',
);

fs.writeFileSync(mainPath, source, 'utf8');
console.log('✓ Recruitment table layout: header trang lớn hơn, bảng cách đều 4 phía và hàng dữ liệu gọn hơn.');
