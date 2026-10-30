export const DRAW_SOURCE_STORAGE_KEY = 'luckydraw_source_v2';
export type DrawSource = 'customers' | 'excel';
export interface DrawParticipant {
  id: string;
  name: string;
  advisor: string;
  serial?: string;
  investmentFee?: number;
  gift?: string;
}
export const isExcelParticipant = (id: string) => id.startsWith('excel:');

const text = (value: unknown) => String(value ?? '').trim();
const header = (value: unknown) => text(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');

export async function parseDrawRows(rows: unknown[][]): Promise<DrawParticipant[]> {
  const populated = rows.map((cells, index) => ({ cells, line: index + 1 }))
    .filter(({ cells }) => cells.some(value => text(value)));
  if (!populated.length) throw new Error('File Excel trống.');
  const first = populated[0].cells;
  // Column positions define the mapping; captions are never required to match.
  // Recognize common headings, or infer a custom heading above numbered rows.
  const serialHeading = ['stt', 'so thu tu', 'no', 'no.', 'index'].includes(header(first[0]));
  const nameHeading = ['ho ten', 'ho va ten', 'khach hang', 'ten khach hang', 'name', 'participant', 'customer'].includes(header(first[1]));
  const numbered = (value: unknown) => /^\d+[.)]?$/.test(text(value));
  const customHeading = !numbered(first[0]) && populated.length > 1 && numbered(populated[1].cells[0]);
  if (serialHeading || nameHeading || customHeading) populated.shift();
  if (!populated.length) throw new Error('File chỉ có tiêu đề, chưa có người tham dự.');
  const entries = populated.map(({ cells, line }) => {
    const [serial, name, group] = cells.slice(0, 3).map(text);
    if (!serial || !name || !group) throw new Error(`Dòng ${line}: cần đủ 3 cột: STT, tên quay ở cột 2 và thông tin bổ sung ở cột 3.`);
    return { serial, name, group };
  });
  // Stable across reloads and reimporting the same list, distinct from live IDs.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(entries)));
  const dataset = Array.from(new Uint8Array(digest)).map(v => v.toString(16).padStart(2, '0')).join('').slice(0, 24);
  return entries.map((entry, index) => ({
    id: `excel:${dataset}:${index}`, serial: entry.serial, name: entry.name, advisor: entry.group,
  }));
}

export async function parseDrawExcel(file: File): Promise<DrawParticipant[]> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error('File không có sheet dữ liệu.');
  return parseDrawRows(XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', blankrows: true, raw: false }));
}

