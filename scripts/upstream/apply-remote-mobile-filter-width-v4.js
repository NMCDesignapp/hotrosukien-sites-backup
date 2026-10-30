const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../src/app/remote/page.tsx');
let source = fs.readFileSync(filePath, 'utf8');

const marker = 'remote-filter-mobile-v4';
if (source.includes(marker)) {
  console.log('✓ Remote mobile v4: bộ lọc đã được khóa trong viewport.');
  process.exit(0);
}

const replaceRequired = (from, to, label, all = false) => {
  if (!source.includes(from)) {
    throw new Error(`[Remote mobile v4] Không tìm thấy ${label}`);
  }
  source = all ? source.replaceAll(from, to) : source.replace(from, to);
};

// Android/WebView có thể giữ intrinsic width của <select> theo option dài.
// Dùng minmax(0,1fr) + min-w-0 để hai select luôn co trong viewport.
replaceRequired(
  `          {/* ── Bộ lọc + Bật/tắt cuộn ── */}\n          <div className="rounded-xl p-2.5 space-y-2"`,
  `          {/* ── Bộ lọc + Bật/tắt cuộn ── */}\n          {/* ${marker} */}\n          <div className="min-w-0 w-full max-w-full overflow-hidden rounded-xl p-2.5 space-y-2"`,
  'khung bộ lọc',
);

replaceRequired(
  `            {/* Row 2: status + gift + clear */}\n            <div className="flex gap-1.5">`,
  `            {/* Row 2: status + gift + clear */}\n            <div className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-1.5">`,
  'hàng lọc trạng thái/quà',
);

replaceRequired(
  `className="flex-1 px-2 py-2 rounded-lg text-xs outline-none cursor-pointer touch-manipulation"`,
  `className="min-w-0 w-full max-w-full px-2 py-2 rounded-lg text-xs outline-none cursor-pointer touch-manipulation"`,
  'hai ô select bộ lọc',
  true,
);

// Bảo đảm select không lấy lại min-width theo nội dung option trên browser mobile.
replaceRequired(
  `style={{ border: '1px solid rgba(212,168,67,0.25)', background: 'rgba(10,22,40,0.85)', color: '#ffe08a' }}`,
  `style={{ border: '1px solid rgba(212,168,67,0.25)', background: 'rgba(10,22,40,0.85)', color: '#ffe08a', minWidth: 0, width: '100%', maxWidth: '100%' }}`,
  'style select bộ lọc',
  true,
);

fs.writeFileSync(filePath, source, 'utf8');
console.log('✓ Remote mobile v4: đã cố định ô lọc quà/trạng thái, không còn tràn ngang.');
