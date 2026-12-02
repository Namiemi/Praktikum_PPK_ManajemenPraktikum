/**
 * @file signature.ts
 * @description Verifikasi `signature_key` webhook Midtrans (FR-45, SRS-71).
 *
 * SHA-512 dari `order_id + status_code + gross_amount + SERVER_KEY`, dengan
 * `gross_amount` PERSIS seperti string yang diterima (mis. "10000.00").
 */

import { createHash, timingSafeEqual } from 'node:crypto';

export interface SignaturePayload {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
}

export function createSignature(
  orderId: string,
  statusCode: string,
  grossAmount: string,
  serverKey: string
): string {
  return createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');
}

/** Perbandingan waktu-konstan untuk dua string (panjang berbeda → false). */
export function safeCompare(expected: string, received: string): boolean {
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(received, 'utf8');
  if (a.length !== b.length) {
    // Tetap lakukan satu perbandingan agar waktu eksekusi tidak membocorkan panjang.
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

export function verifySignature(
  payload: Partial<SignaturePayload>,
  serverKey: string
): boolean {
  const { order_id, status_code, gross_amount, signature_key } = payload;
  if (
    typeof order_id !== 'string' ||
    typeof status_code !== 'string' ||
    typeof gross_amount !== 'string' ||
    typeof signature_key !== 'string'
  ) {
    return false;
  }

  const expected = createSignature(order_id, status_code, gross_amount, serverKey);
  return safeCompare(expected, signature_key.toLowerCase());
}
