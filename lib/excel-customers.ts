import * as XLSX from 'xlsx-js-style';

export interface ExcelCustomer {
  id: string;
  name: string;
  advisor: string;
  investmentFee?: number;
  gift?: string;
}

const NAME_HEADER_ALIASES = [
  'tên khách hàng', 'ten khach hang', 'họ tên', 'ho ten', 'họ và tên', 'ho va ten',
  'tên', 'ten', 'name', 'khách hàng', 'khach hang', 'customer', 'customer name',
];

const ADVISOR_HEADER_ALIASES = [
  'nhân viên tư vấn', 'nhan vien tu van', 'tư vấn viên', 'tu van vien', 'tvv',
  'nvtv', 'advisor', 'cố vấn', 'co van', 'nhân viên', 'nhan vien',
];

function normalizeHeader(header: unknown): string {
  return String(header ?? '').trim().toLowerCase();
}

function findColumnIndex(headerRow: unknown[], aliases: string[]): number {
  for (let i = 0; i < headerRow.length; i++) {
    const normalized = normalizeHeader(headerRow[i]);
    if (aliases.some((alias) => normalized === alias || normalized.includes(alias))) {
      return i;
    }
  }
  return -1;
}

export class ExcelParseError extends Error {}

export async function parseCustomerExcelFile(file: File): Promise<ExcelCustomer[]> {
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array' });
  } catch {
    throw new ExcelParseError('Không đọc được file. Vui lòng chọn đúng file Excel (.xlsx, .xls) hoặc CSV.');
  }

  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new ExcelParseError('File Excel không có dữ liệu (không có sheet nào).');
  }
  const sheet = workbook.Sheets[sheetName];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false });

  if (rows.length === 0) {
    throw new ExcelParseError('File Excel trống, không có dữ liệu.');
  }

  let nameIdx = findColumnIndex(rows[0], NAME_HEADER_ALIASES);
  let advisorIdx = findColumnIndex(rows[0], ADVISOR_HEADER_ALIASES);
  let dataRows = rows;

  if (nameIdx !== -1) {
    // Header row detected — skip it and use detected columns
    dataRows = rows.slice(1);
    if (advisorIdx === -1) advisorIdx = nameIdx === 0 ? 1 : 0;
  } else {
    // No recognizable header — assume column A = name, column B = advisor
    nameIdx = 0;
    advisorIdx = 1;
  }

  const customers: ExcelCustomer[] = [];
  dataRows.forEach((row, idx) => {
    const rawName = row[nameIdx];
    const name = String(rawName ?? '').trim();
    if (!name) return;
    const rawAdvisor = advisorIdx >= 0 ? row[advisorIdx] : '';
    const advisor = String(rawAdvisor ?? '').trim();
    customers.push({ id: `excel-${idx}-${name}`, name, advisor });
  });

  if (customers.length === 0) {
    throw new ExcelParseError('Không tìm thấy khách hàng hợp lệ trong file. Vui lòng kiểm tra lại cột "Tên khách hàng".');
  }

  return customers;
}

export function buildCustomerTemplateWorkbook(): XLSX.WorkBook {
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['Tên khách hàng', 'Nhân viên tư vấn'],
    ['Nguyễn Văn A', 'Trần Thị B'],
    ['Lê Văn C', 'Trần Thị B'],
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Danh sách khách hàng');
  return workbook;
}

export function downloadCustomerTemplate() {
  const workbook = buildCustomerTemplateWorkbook();
  XLSX.writeFile(workbook, 'mau-danh-sach-khach-hang.xlsx');
}

export interface ExportCustomerRow {
  name: string;
  advisor: string;
  investmentFee: number;
  giftName: string;
  giftValue: number;
  status: string;
  note: string;
}

export interface ExportWinnerRow {
  customerName: string;
  advisor: string;
  prizeName: string;
  gift: string;
}

export interface ExportEventInfo {
  name?: string;
  date?: string;
  location?: string;
}

type StyledCell = XLSX.CellObject & {
  s?: Record<string, unknown>;
};

function styleRange(
  worksheet: XLSX.WorkSheet,
  rangeAddress: string,
  style: Record<string, unknown>,
) {
  const range = XLSX.utils.decode_range(rangeAddress);
  for (let row = range.s.r; row <= range.e.r; row++) {
    for (let col = range.s.c; col <= range.e.c; col++) {
      const address = XLSX.utils.encode_cell({ r: row, c: col });
      if (!worksheet[address]) worksheet[address] = { t: 's', v: '' };
      (worksheet[address] as StyledCell).s = style;
    }
  }
}

function setCurrencyFormat(worksheet: XLSX.WorkSheet, rangeAddress: string) {
  const range = XLSX.utils.decode_range(rangeAddress);
  for (let row = range.s.r; row <= range.e.r; row++) {
    for (let col = range.s.c; col <= range.e.c; col++) {
      const address = XLSX.utils.encode_cell({ r: row, c: col });
      const cell = worksheet[address] as StyledCell | undefined;
      if (!cell) continue;
      cell.z = '#,##0"₫"';
    }
  }
}

function cleanFileName(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
}

export function buildFullCustomerExportWorkbook(
  customers: ExportCustomerRow[],
  winners: ExportWinnerRow[],
  eventInfo: ExportEventInfo = {},
): XLSX.WorkBook {
  const rows: (string | number)[][] = [];
  const merges: XLSX.Range[] = [];
  const customerDataCount = Math.max(customers.length, 1);
  const winnerDataCount = Math.max(winners.length, 1);

  const subtitleParts = [eventInfo.name, eventInfo.date, eventInfo.location]
    .map(part => String(part || '').trim())
    .filter(Boolean);
  const subtitle = subtitleParts.length > 0
    ? `Tại sự kiện ${subtitleParts.join(' • ')}`
    : 'Tại sự kiện';

  // Title and summary area, matching the LED event report layout.
  rows.push(['DANH SÁCH KHÁCH HÀNG ĐĂNG KÝ']);
  rows.push([subtitle]);
  rows.push([]);
  rows.push([
    'SL KHÁCH HÀNG ĐĂNG KÝ', '', '', customers.length,
    'TỔNG PHÍ ĐĂNG KÝ', '', customers.reduce((sum, customer) => sum + customer.investmentFee * 1e6, 0),
  ]);
  rows.push(['STT', 'Khách hàng', 'TVV', 'Phí đầu tư', 'Quà tặng', 'Giá trị quà', 'Trạng thái']);

  if (customers.length === 0) {
    rows.push(['—', 'Chưa có khách hàng', '', 0, '', 0, '']);
  } else {
    customers.forEach((customer, index) => {
      const noteName = (customer.note ?? '').trim().split(/\s+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
        .join(' ');

      rows.push([
        index + 1,
        noteName ? `${customer.name}/${noteName}` : customer.name,
        customer.advisor || '—',
        customer.investmentFee * 1e6,
        customer.giftName || '—',
        customer.giftValue,
        customer.status,
      ]);
    });
  }

  const customerHeaderRow = 5;
  const customerStartRow = 6;
  const customerEndRow = customerStartRow + customerDataCount - 1;

  rows.push([]);
  rows.push([]);

  const winnerTitleRow = rows.length + 1;
  rows.push(['DANH SÁCH KHÁCH HÀNG TRÚNG GIẢI (QUAY SỐ MAY MẮN)']);
  const winnerHeaderRow = rows.length + 1;
  rows.push(['STT', 'Khách hàng', 'TVV', 'Giải thưởng', 'Quà tặng']);
  const winnerStartRow = rows.length + 1;

  if (winners.length === 0) {
    rows.push(['—', 'Chưa có khách hàng trúng giải', '', '', '']);
  } else {
    winners.forEach((winner, index) => {
      rows.push([
        index + 1,
        winner.customerName,
        winner.advisor || '—',
        winner.prizeName || '—',
        winner.gift || '—',
      ]);
    });
  }
  const winnerEndRow = winnerStartRow + winnerDataCount - 1;

  merges.push(
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 2 } },
    { s: { r: 3, c: 4 }, e: { r: 3, c: 5 } },
    { s: { r: winnerTitleRow - 1, c: 0 }, e: { r: winnerTitleRow - 1, c: 4 } },
  );

  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  worksheet['!merges'] = merges;
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 25 },
    { wch: 18 },
    { wch: 48 },
    { wch: 18 },
    { wch: 18 },
  ];

  const rowHeights = rows.map(() => ({ hpt: 22 }));
  rowHeights[0] = { hpt: 30 };
  rowHeights[1] = { hpt: 20 };
  rowHeights[2] = { hpt: 10 };
  rowHeights[3] = { hpt: 26 };
  rowHeights[customerHeaderRow - 1] = { hpt: 24 };
  rowHeights[winnerTitleRow - 1] = { hpt: 26 };
  rowHeights[winnerHeaderRow - 1] = { hpt: 24 };
  worksheet['!rows'] = rowHeights;
  worksheet['!autofilter'] = { ref: `A${customerHeaderRow}:G${customerEndRow}` };
  (worksheet as XLSX.WorkSheet & { ['!pageSetup']?: Record<string, unknown> })['!pageSetup'] = {
    orientation: 'landscape',
    fitToWidth: 1,
    fitToHeight: 0,
    paperSize: 9,
  };
  worksheet['!margins'] = {
    left: 0.25,
    right: 0.25,
    top: 0.4,
    bottom: 0.4,
    header: 0.2,
    footer: 0.2,
  };

  const thinBorder = {
    top: { style: 'thin', color: { rgb: '8B96A4' } },
    bottom: { style: 'thin', color: { rgb: '8B96A4' } },
    left: { style: 'thin', color: { rgb: '8B96A4' } },
    right: { style: 'thin', color: { rgb: '8B96A4' } },
  };
  const headerStyle = {
    fill: { patternType: 'solid', fgColor: { rgb: '153A62' } },
    font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: thinBorder,
  };
  const bodyStyle = {
    font: { name: 'Calibri', sz: 11, color: { rgb: '344150' } },
    alignment: { vertical: 'center' },
    border: thinBorder,
  };

  styleRange(worksheet, 'A1:G1', {
    font: { name: 'Calibri', sz: 20, bold: true, color: { rgb: '293746' } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  styleRange(worksheet, 'A2:G2', {
    font: { name: 'Calibri', sz: 11, italic: true, color: { rgb: '5B6572' } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  styleRange(worksheet, 'A4:G4', {
    font: { name: 'Calibri', sz: 11, italic: true, color: { rgb: '3A4A5D' } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: {
      top: { style: 'thin', color: { rgb: 'D8DEE6' } },
      bottom: { style: 'thin', color: { rgb: 'D8DEE6' } },
      left: { style: 'thin', color: { rgb: 'D8DEE6' } },
      right: { style: 'thin', color: { rgb: 'D8DEE6' } },
    },
  });
  styleRange(worksheet, 'D4', {
    font: { name: 'Calibri', sz: 11, bold: true, italic: true, color: { rgb: '153A62' } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: thinBorder,
  });
  styleRange(worksheet, 'G4', {
    font: { name: 'Calibri', sz: 11, bold: true, italic: true, color: { rgb: '153A62' } },
    alignment: { horizontal: 'right', vertical: 'center' },
    border: thinBorder,
    numFmt: '#,##0"₫"',
  });

  styleRange(worksheet, `A${customerHeaderRow}:G${customerHeaderRow}`, headerStyle);
  styleRange(worksheet, `A${customerStartRow}:G${customerEndRow}`, bodyStyle);
  styleRange(worksheet, `A${customerStartRow}:A${customerEndRow}`, {
    ...bodyStyle,
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  styleRange(worksheet, `D${customerStartRow}:D${customerEndRow}`, {
    ...bodyStyle,
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: '#,##0"₫"',
  });
  styleRange(worksheet, `E${customerStartRow}:E${customerEndRow}`, {
    ...bodyStyle,
    alignment: { vertical: 'center', wrapText: true },
  });
  styleRange(worksheet, `F${customerStartRow}:F${customerEndRow}`, {
    ...bodyStyle,
    alignment: { horizontal: 'right', vertical: 'center' },
    numFmt: '#,##0"₫"',
  });

  styleRange(worksheet, `A${winnerTitleRow}:E${winnerTitleRow}`, {
    font: { name: 'Calibri', sz: 12, bold: true, color: { rgb: '344150' } },
    alignment: { vertical: 'center' },
  });
  styleRange(worksheet, `A${winnerHeaderRow}:E${winnerHeaderRow}`, headerStyle);
  styleRange(worksheet, `A${winnerStartRow}:E${winnerEndRow}`, bodyStyle);
  styleRange(worksheet, `A${winnerStartRow}:A${winnerEndRow}`, {
    ...bodyStyle,
    alignment: { horizontal: 'center', vertical: 'center' },
  });

  setCurrencyFormat(worksheet, `D${customerStartRow}:D${customerEndRow}`);
  setCurrencyFormat(worksheet, `F${customerStartRow}:F${customerEndRow}`);
  setCurrencyFormat(worksheet, 'G4');

  if (customers.length > 0) {
    worksheet.D4 = {
      ...worksheet.D4,
      t: 'n',
      f: `COUNTA(B${customerStartRow}:B${customerEndRow})`,
      v: customers.length,
    };
    worksheet.G4 = {
      ...worksheet.G4,
      t: 'n',
      f: `SUM(D${customerStartRow}:D${customerEndRow})`,
      v: customers.reduce((sum, customer) => sum + customer.investmentFee * 1e6, 0),
      z: '#,##0"₫"',
    };
  }

  const workbook = XLSX.utils.book_new();
  workbook.Props = {
    Title: 'Danh sách khách hàng đăng ký',
    Subject: subtitle,
    Author: 'Ứng dụng Hỗ trợ sự kiện',
    CreatedDate: new Date(),
  };
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Danh sách & Trúng giải');
  return workbook;
}

export function downloadFullCustomerExport(
  customers: ExportCustomerRow[],
  winners: ExportWinnerRow[],
  eventInfo: ExportEventInfo = {},
) {
  const workbook = buildFullCustomerExportWorkbook(customers, winners, eventInfo);
  const date = new Date();
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const eventSlug = cleanFileName(eventInfo.name || '');
  const eventSuffix = eventSlug ? `-${eventSlug}` : '';
  XLSX.writeFile(workbook, `danh-sach-khach-hang${eventSuffix}-${stamp}.xlsx`);
}

export const LUCKY_DRAW_WINNERS_STORAGE_KEY = 'luckydraw_winners';

export function readSavedWinners(): ExportWinnerRow[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LUCKY_DRAW_WINNERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (w): w is ExportWinnerRow => w && typeof w === 'object' && typeof w.customerName === 'string',
    );
  } catch {
    return [];
  }
}
