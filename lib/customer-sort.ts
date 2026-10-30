export type CustomerSortDirection = 'asc' | 'desc';

export function isCustomerSortDirection(value: unknown): value is CustomerSortDirection {
  return value === 'asc' || value === 'desc';
}

export function compareCustomerFees(
  a: { id: string; investmentFee: number },
  b: { id: string; investmentFee: number },
  direction: CustomerSortDirection,
) {
  const difference = a.investmentFee - b.investmentFee;
  return (direction === 'asc' ? difference : -difference) || a.id.localeCompare(b.id);
}
