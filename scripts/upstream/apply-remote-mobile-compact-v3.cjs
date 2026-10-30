const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../../app/remote/page.tsx');
let source = fs.readFileSync(filePath, 'utf8');

const markerV2 = 'remote-customer-card-v2';
const markerV3 = 'remote-customer-card-v3';

if (source.includes(markerV3)) {
  console.log('✓ Remote mobile v3: đã áp dụng giao diện compact/xám bạc.');
  require('./apply-remote-mobile-filter-width-v4.cjs');
  process.exit(0);
}

if (!source.includes(markerV2)) {
  throw new Error('Remote mobile v3 cần chạy sau apply-remote-mobile-card-layout.js (không thấy marker v2).');
}

const replaceRequired = (from, to, label, all = false) => {
  if (!source.includes(from)) {
    throw new Error(`[Remote mobile v3] Không tìm thấy ${label}`);
  }
  source = all ? source.replaceAll(from, to) : source.replace(from, to);
};

// 1) Khóa viewport mobile theo chiều ngang. Chỉ cho thao tác pan dọc.
replaceRequired(
  `<div className="min-h-screen flex flex-col" style={{ background: 'linear-gradient(135deg, #0a1628, #0f2042, #162d50)' }}>`,
  `<div className="min-h-screen flex w-full max-w-full flex-col overflow-x-hidden" style={{ background: 'linear-gradient(135deg, #0a1628, #0f2042, #162d50)', width: '100%', maxWidth: '100vw', touchAction: 'pan-y' }}>`,
  'khung Remote chính',
);
replaceRequired(
  `className="flex-1 min-h-0 overflow-y-auto"`,
  `className="flex-1 min-h-0 w-full max-w-full overflow-x-hidden overflow-y-auto"`,
  'vùng cuộn nội dung Remote',
);

// 2) Thu gọn 3 ô KH / Phí / Quà ở trên.
replaceRequired(
  `className="flex-shrink-0 px-4 py-2 flex gap-2"`,
  `className="flex-shrink-0 px-3 py-1.5 flex gap-1.5"`,
  'hàng thống kê KH/Phí/Quà',
);
replaceRequired(
  `className="flex-1 flex items-center gap-1.5 px-2 py-1 rounded-lg"`,
  `className="min-w-0 flex-1 flex items-center gap-1 px-1.5 py-0.5 rounded-lg"`,
  'ô thống kê KH/Phí/Quà',
  true,
);

// 3) Thu gọn hàng đếm Chưa nhận / Đã nhận / Không nhận.
replaceRequired(
  `className="flex-shrink-0 px-4 py-1.5 flex gap-2"`,
  `className="flex-shrink-0 px-3 py-1 flex gap-1.5"`,
  'hàng đếm trạng thái',
);
replaceRequired(
  `className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1 rounded-lg"`,
  `className="min-w-0 flex-1 flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-lg"`,
  'ô đếm trạng thái',
  true,
);

// 4) Card khách hàng: xám bạc SOLID, không xuyên nền; tổng thể compact hơn.
replaceRequired(markerV2, markerV3, 'marker card v2');
replaceRequired(
  `className="rounded-xl p-3 space-y-3"`,
  `className="rounded-xl p-2.5 space-y-2"`,
  'khoảng cách card khách hàng',
);
replaceRequired(
  `background: c.status === 'Đã nhận quà' ? 'rgba(16,185,129,0.06)' : c.status === 'Không nhận quà' ? 'rgba(239,68,68,0.04)' : 'rgba(15,34,64,0.9)',\n                      border: \`1px solid \${c.status === 'Đã nhận quà' ? 'rgba(16,185,129,0.2)' : c.status === 'Không nhận quà' ? 'rgba(239,68,68,0.15)' : 'rgba(212,168,67,0.15)'}\`,`,
  `background: '#404854',\n                      border: '1px solid #7b8794',\n                      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',`,
  'nền solid xám bạc card khách hàng',
);

// 5) Tầng Quà tặng / Giá trị quà: thấp hơn và cũng solid.
replaceRequired(
  `className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-2"`,
  `className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 rounded-lg px-2.5 py-1.5"`,
  'tầng quà tặng',
);
replaceRequired(
  `style={{ background: 'rgba(8,31,52,0.82)', border: '1px solid rgba(16,185,129,0.15)' }}`,
  `style={{ background: '#303844', border: '1px solid #697584' }}`,
  'nền tầng quà tặng',
);

// 6) Ba nút trạng thái trong card: mỏng hơn, nút chưa chọn cũng dùng màu solid.
replaceRequired(
  `className="grid grid-cols-3 gap-1.5"`,
  `className="grid grid-cols-3 gap-1"`,
  'hàng 3 nút trạng thái card',
);
replaceRequired(
  `className="min-h-10 rounded-lg px-1.5 py-2 text-[11px] font-bold leading-tight touch-manipulation"`,
  `className="min-h-8 rounded-lg px-1 py-1.5 text-[10px] font-bold leading-tight touch-manipulation"`,
  'chiều cao nút trạng thái card',
  true,
);
replaceRequired(
  `{ background: 'rgba(255,255,255,0.055)', color: 'rgba(255,255,255,0.38)', border: '1px solid rgba(255,255,255,0.1)' }`,
  `{ background: '#525c68', color: '#eef2f7', border: '1px solid #707b88' }`,
  'nút trạng thái chưa chọn solid',
  true,
);

fs.writeFileSync(filePath, source, 'utf8');
console.log('✓ Remote mobile v3: khóa ngang + card xám bạc solid + thu gọn thống kê/quà/trạng thái.');
require('./apply-remote-mobile-filter-width-v4.cjs');
