const fs = require('fs');
const path = require('path');

const mainPath = path.resolve(__dirname, '../src/app/page.tsx');
const marker = 'main-scroll-continuity-v1';

function replaceRequired(source, from, to, label) {
  if (!source.includes(from)) {
    throw new Error(`[Main scroll continuity] Không tìm thấy ${label}`);
  }
  return source.replace(from, to);
}

let source = fs.readFileSync(mainPath, 'utf8');
if (source.includes(marker)) {
  console.log('✓ Main scroll continuity: đã tồn tại.');
  process.exit(0);
}

if (!source.includes('event-mode-recruitment-v1')) {
  throw new Error('[Main scroll continuity] Cần chạy sau apply-recruitment-event-mode.js');
}

source = replaceRequired(
  source,
  `  const viewportHeightRef = useRef(0);`,
  `  const viewportHeightRef = useRef(0);\n  // ${marker}: giữ nguyên thứ tự đang chạy khi dữ liệu Remote thay đổi.\n  const scrollOrderRef = useRef<string[]>([]);\n  const scrollOrderActiveRef = useRef(false);\n  const scrollSortDirectionRef = useRef(store.sortDirection);`,
  'refs cuộn tự động',
);

source = replaceRequired(
  source,
  `  }, [autoScroll, eventMode]);`,
  `  }, [autoScroll, eventMode]);\n\n  // Trong lúc HNKH đang cuộn, không áp lại thứ tự sort từ server khi có khách mới.\n  // Các dòng đang chạy giữ nguyên vị trí; khách mới được nối vào cuối vòng hiện tại.\n  // Khi tắt cuộn, danh sách trở lại đúng thứ tự dữ liệu bình thường.\n  let desktopCustomers = filtered;\n  if (autoScroll && eventMode === 'CUSTOMER') {\n    const currentById = new Map(filtered.map((customer) => [customer.id, customer]));\n\n    if (!scrollOrderActiveRef.current || scrollSortDirectionRef.current !== store.sortDirection) {\n      scrollSortDirectionRef.current = store.sortDirection;\n      scrollOrderRef.current = filtered.map((customer) => customer.id);\n      scrollOrderActiveRef.current = true;\n    } else {\n      const availableIds = new Set(currentById.keys());\n      const stableOrder = scrollOrderRef.current.filter((id) => availableIds.has(id));\n      const stableIds = new Set(stableOrder);\n\n      for (const customer of filtered) {\n        if (!stableIds.has(customer.id)) {\n          stableOrder.push(customer.id);\n          stableIds.add(customer.id);\n        }\n      }\n      scrollOrderRef.current = stableOrder;\n    }\n\n    desktopCustomers = scrollOrderRef.current.flatMap((id) => {\n      const customer = currentById.get(id);\n      return customer ? [customer] : [];\n    });\n  } else {\n    scrollOrderActiveRef.current = false;\n    scrollOrderRef.current = [];\n  }`,
  'điểm chèn thứ tự cuộn ổn định',
);

source = replaceRequired(
  source,
  `<tbody ref={scrollWrapperRef} style={{ willChange: autoScroll ? 'transform' : 'auto' }}>`,
  `<tbody ref={scrollWrapperRef} style={{ willChange: autoScroll ? 'transform' : 'auto', overflowAnchor: 'none' }}>`,
  'tbody HNKH',
);

source = replaceRequired(
  source,
  `{(autoScroll ? [filtered, filtered] : [filtered]).flat().map((c, idx) => {`,
  `{(autoScroll ? [desktopCustomers, desktopCustomers] : [desktopCustomers]).flat().map((c, idx) => {`,
  'nguồn dòng HNKH khi cuộn',
);

source = replaceRequired(
  source,
  `                    const realIdx = idx % filtered.length;\n                    const realC = filtered[realIdx];\n                    const isNew = idx < filtered.length && newlyAddedIds.has(realC.id);`,
  `                    const realIdx = idx % desktopCustomers.length;\n                    const realC = desktopCustomers[realIdx];\n                    const copyIndex = autoScroll && idx >= desktopCustomers.length ? 1 : 0;\n                    const isNew = copyIndex === 0 && newlyAddedIds.has(realC.id);`,
  'chỉ số dòng HNKH ổn định',
);

source = replaceRequired(
  source,
  `key={\`${'${realC.id}-${idx}'}\`}`,
  `key={\`${'${realC.id}-${copyIndex}'}\`}`,
  'key dòng HNKH',
);

fs.writeFileSync(mainPath, source, 'utf8');
console.log('✓ Main scroll continuity: thêm khách từ Remote không reset vị trí hoặc thứ tự vòng cuộn.');
