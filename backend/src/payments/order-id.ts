/**
 * @file order-id.ts
 * @description Generator `orderId` unik Midtrans (FR-45 §5.2).
 * Format: `DENDA-<shortTagihan>-<timestamp>`.
 */

const NON_ALNUM = /[^a-zA-Z0-9]/g;

export function shortTagihanId(tagihanId: string, maxLength = 10): string {
  const cleaned = tagihanId.replace(NON_ALNUM, '');
  return (cleaned || 'TAGIHAN').slice(0, maxLength);
}

export function createOrderId(tagihanId: string, now: Date = new Date()): string {
  return `DENDA-${shortTagihanId(tagihanId)}-${now.getTime()}`;
}
