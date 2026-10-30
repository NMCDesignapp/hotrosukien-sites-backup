import * as XLSX from 'xlsx-js-style';

export interface RecruitmentExportRow {
  name: string;
  manager: string;
  attending: boolean;
  note: string;
}

export interface RecruitmentEventInfo {
  name?: string;
  date?: string;
  location?: string;
  attendanceTitle?: string;
}

type StyledCell = XLSX.CellObject & { s?: Record<string, unknown> };

const GOLD = 'D4A843';
const GOLD_LIGHT = 'F5D870';
const NAVY = '07172F';
const BLUE = '102F58';
const GREEN = '16A34A';

function applyStyle(ws: XLSX.WorkSheet, rangeAddress: string, style: Record<string, unknown>) {
  const range = XLSX.utils.decode_range(rangeAddress);
  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const address = XLSX.utils.encode_cell({ r, c });
      if (!ws[address]) ws[address] = { t: 's', v: '' };
      (ws[address] as StyledCell).s = style;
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

export function downloadRecruitmentExport(rows: RecruitmentExportRow[], eventInfo: RecruitmentEventInfo = {}) {
  const eventName = String(eventInfo.name || 'SỰ KIỆN TUYỂN DỤNG').trim() || 'SỰ KIỆN TUYỂN DỤNG';
  const attendanceTitle = String(eventInfo.attendanceTitle || 'Tham dự BVLN tháng 8').trim() || 'Tham dự BVLN tháng 8';
  const subtitle = [eventInfo.date, eventInfo.location].map(value => String(value || '').trim()).filter(Boolean).join(' • ');
  const data: (string | number)[][] = [
    [eventName.toUpperCase()],
    [subtitle || 'Sự kiện tuyển dụng'],
    [],
    ['STT', 'Ứng viên', 'CQL', attendanceTitle, 'Ghi chú'],
  ];

  if (rows.length === 0) {
    data.push(['—', 'Chưa có ứng viên', '', '', '']);
  } else {
    rows.forEach((row, index) => {
      data.push([
        index + 1,
        row.name,
        row.manager || '—',
        row.attending ? '✓' : '',
        row.note || '',
      ]);
    });
  }

  const ws = XLSX.utils.aoa_to_sheet(data);
  ws['!merges'] = [
    XLSX.utils.decode_range('A1:E1'),
    XLSX.utils.decode_range('A2:E2'),
  ];
  ws['!cols'] = [
    { wch: 7 },
    { wch: 30 },
    { wch: 26 },
    { wch: Math.max(24, Math.min(42, attendanceTitle.length + 6)) },
    { wch: 36 },
  ];
  ws['!rows'] = [{ hpt: 30 }, { hpt: 22 }, { hpt: 8 }, { hpt: 30 }];

  applyStyle(ws, 'A1:E1', {
    fill: { fgColor: { rgb: NAVY } },
    font: { bold: true, sz: 18, color: { rgb: GOLD_LIGHT } },
    alignment: { horizontal: 'center', vertical: 'center' },
    border: { bottom: { style: 'medium', color: { rgb: GOLD } } },
  });
  applyStyle(ws, 'A2:E2', {
    fill: { fgColor: { rgb: NAVY } },
    font: { italic: true, sz: 11, color: { rgb: GOLD_LIGHT } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });
  applyStyle(ws, 'A4:E4', {
    fill: { fgColor: { rgb: BLUE } },
    font: { bold: true, color: { rgb: GOLD_LIGHT } },
    alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
    border: {
      top: { style: 'thin', color: { rgb: GOLD } },
      bottom: { style: 'thin', color: { rgb: GOLD } },
      left: { style: 'thin', color: { rgb: GOLD } },
      right: { style: 'thin', color: { rgb: GOLD } },
    },
  });

  const endRow = Math.max(5, data.length);
  applyStyle(ws, `A5:E${endRow}`, {
    fill: { fgColor: { rgb: 'F8FAFC' } },
    font: { color: { rgb: '0F172A' } },
    alignment: { vertical: 'center', wrapText: true },
    border: {
      bottom: { style: 'thin', color: { rgb: 'D6B35A' } },
      left: { style: 'thin', color: { rgb: 'E1C979' } },
      right: { style: 'thin', color: { rgb: 'E1C979' } },
    },
  });

  for (let r = 4; r < data.length; r++) {
    const stt = ws[XLSX.utils.encode_cell({ r, c: 0 })] as StyledCell | undefined;
    const attendance = ws[XLSX.utils.encode_cell({ r, c: 3 })] as StyledCell | undefined;
    if (stt) stt.s = { ...(stt.s || {}), alignment: { horizontal: 'center', vertical: 'center' } };
    if (attendance) {
      attendance.s = {
        ...(attendance.s || {}),
        alignment: { horizontal: 'center', vertical: 'center' },
        font: { bold: true, sz: 14, color: { rgb: GREEN } },
      };
    }
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sự kiện tuyển dụng');
  const suffixSource = [eventName, subtitle].filter(Boolean).join('-');
  const suffix = suffixSource ? `-${cleanFileName(suffixSource)}` : '';
  XLSX.writeFile(wb, `danh-sach-ung-vien${suffix}.xlsx`);
}
