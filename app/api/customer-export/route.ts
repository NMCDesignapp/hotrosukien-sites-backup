import * as XLSX from 'xlsx-js-style';
import { batch, statement } from '@/lib/sites-db';
import type { Customer, GiftTier } from '@/lib/db-models';
import {
  buildFullCustomerExportWorkbook,
  customerExportFilename,
  type ExportEventInfo,
  type ExportWinnerRow,
} from '@/lib/excel-customers';

function titleCase(value: string) {
  return value.trim().split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export async function GET() {
  try {
    const [customerData, tierData, eventData, winnerData] = await batch([
      statement('SELECT name, advisor, investmentFee, status, note FROM "Customer" ORDER BY investmentFee DESC'),
      statement('SELECT minFee, maxFee, giftName, giftName2, giftValue FROM "GiftTier" ORDER BY "order" ASC'),
      statement('SELECT name, date, location FROM "EventInfo" WHERE id = ?', ['default']),
      statement(`SELECT customer_name AS customerName, advisor, prize_name AS prizeName, gift
        FROM lucky_draw_winner ORDER BY created_at ASC`),
    ]);
    const customers = customerData.results as Pick<Customer, 'name' | 'advisor' | 'investmentFee' | 'status' | 'note'>[];
    const tiers = tierData.results as Pick<GiftTier, 'minFee' | 'maxFee' | 'giftName' | 'giftName2' | 'giftValue'>[];
    const eventInfo = (eventData.results[0] as ExportEventInfo | undefined) ?? { name: 'HỘI NGHỊ KHÁCH HÀNG' };
    const winners = winnerData.results as unknown as ExportWinnerRow[];
    const workbook = buildFullCustomerExportWorkbook(
      customers.map(customer => {
        const tier = tiers.find(t => customer.investmentFee >= t.minFee && customer.investmentFee <= t.maxFee);
        return {
          ...customer,
          name: titleCase(customer.name),
          advisor: titleCase(customer.advisor),
          giftName: tier?.giftName ?? '',
          giftName2: tier?.giftName2 ?? '',
          giftValue: tier?.giftValue ?? 0,
        };
      }),
      winners.map(winner => ({
        ...winner,
        customerName: titleCase(winner.customerName),
        advisor: titleCase(winner.advisor),
      })),
      eventInfo,
    );
    const file = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    return new Response(file, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${customerExportFilename(eventInfo)}"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Customer Excel export failed:', error);
    return new Response('Chưa tải được file Excel. Vui lòng thử lại.', {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
}
