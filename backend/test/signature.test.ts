import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  createSignature,
  safeCompare,
  verifySignature,
} from '../src/payments/signature';

const SERVER_KEY = 'SB-Mid-server-test';
const ORDER_ID = 'DENDA-abc123-1732790000';

function payload(overrides: Partial<Parameters<typeof verifySignature>[0]> = {}) {
  return {
    order_id: ORDER_ID,
    status_code: '200',
    gross_amount: '10000.00',
    signature_key: createSignature(ORDER_ID, '200', '10000.00', SERVER_KEY),
    ...overrides,
  };
}

describe('signature webhook Midtrans', () => {
  it('menghitung SHA-512 sesuai rumus Midtrans', () => {
    const expected = createHash('sha512')
      .update(`${ORDER_ID}20010000.00${SERVER_KEY}`)
      .digest('hex');
    expect(createSignature(ORDER_ID, '200', '10000.00', SERVER_KEY)).toBe(expected);
  });

  it('menerima signature valid dengan gross_amount desimal', () => {
    expect(verifySignature(payload(), SERVER_KEY)).toBe(true);
  });

  it('menerima signature valid saat huruf besar/kecil berbeda', () => {
    const valid = payload();
    expect(
      verifySignature(
        { ...valid, signature_key: valid.signature_key.toUpperCase() },
        SERVER_KEY
      )
    ).toBe(true);
  });

  it('menolak signature dengan server key salah', () => {
    expect(verifySignature(payload(), 'SB-Mid-server-lain')).toBe(false);
  });

  it('menolak bila gross_amount diubah formatnya (10000 vs 10000.00)', () => {
    const valid = payload();
    expect(
      verifySignature({ ...valid, gross_amount: '10000' }, SERVER_KEY)
    ).toBe(false);
  });

  it('menolak bila order_id atau status_code diubah', () => {
    const valid = payload();
    expect(verifySignature({ ...valid, order_id: 'lain' }, SERVER_KEY)).toBe(false);
    expect(verifySignature({ ...valid, status_code: '201' }, SERVER_KEY)).toBe(false);
  });

  it('menolak field yang hilang atau bukan string', () => {
    const valid = payload();
    expect(verifySignature({ ...valid, signature_key: '' }, SERVER_KEY)).toBe(false);
    expect(verifySignature({ ...valid, gross_amount: undefined }, SERVER_KEY)).toBe(false);
    expect(verifySignature({}, SERVER_KEY)).toBe(false);
  });

  it('safeCompare aman untuk panjang berbeda', () => {
    expect(safeCompare('abcdef', 'abcdef')).toBe(true);
    expect(safeCompare('abcdef', 'abcde')).toBe(false);
    expect(safeCompare('abcdef', 'abcdef0')).toBe(false);
  });
});
