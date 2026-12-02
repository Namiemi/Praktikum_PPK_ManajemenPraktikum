import { describe, expect, it } from 'vitest';

import { mapMidtransStatus } from '../src/payments/status-map';

describe('pemetaan status Midtrans', () => {
  const cases: Array<{
    name: string;
    transaction: string;
    fraud?: string | null;
    payment?: string;
    tagihan?: string;
    notification?: string | null;
  }> = [
    {
      name: 'settlement → success/lunas/BERHASIL',
      transaction: 'settlement',
      fraud: undefined,
      payment: 'success',
      tagihan: 'lunas',
      notification: 'PEMBAYARAN_BERHASIL',
    },
    {
      name: 'capture accept → success',
      transaction: 'capture',
      fraud: 'accept',
      payment: 'success',
      tagihan: 'lunas',
      notification: 'PEMBAYARAN_BERHASIL',
    },
    {
      name: 'capture tanpa fraud_status → success',
      transaction: 'capture',
      fraud: undefined,
      payment: 'success',
      tagihan: 'lunas',
      notification: 'PEMBAYARAN_BERHASIL',
    },
    {
      name: 'capture fraud_status kosong → success',
      transaction: 'capture',
      fraud: '',
      payment: 'success',
      tagihan: 'lunas',
      notification: 'PEMBAYARAN_BERHASIL',
    },
    {
      name: 'capture challenge → pending/pending/tanpa notifikasi',
      transaction: 'capture',
      fraud: 'challenge',
      payment: 'pending',
      tagihan: 'pending',
      notification: null,
    },
    {
      name: 'pending → pending',
      transaction: 'pending',
      payment: 'pending',
      tagihan: 'pending',
      notification: null,
    },
    {
      name: 'deny → failed/gagal/GAGAL',
      transaction: 'deny',
      payment: 'failed',
      tagihan: 'gagal',
      notification: 'PEMBAYARAN_GAGAL',
    },
    {
      name: 'cancel → failed/gagal/GAGAL',
      transaction: 'cancel',
      payment: 'failed',
      tagihan: 'gagal',
      notification: 'PEMBAYARAN_GAGAL',
    },
    {
      name: 'expire → failed/gagal/GAGAL',
      transaction: 'expire',
      payment: 'failed',
      tagihan: 'gagal',
      notification: 'PEMBAYARAN_GAGAL',
    },
    {
      name: 'failure → failed/gagal/GAGAL',
      transaction: 'failure',
      payment: 'failed',
      tagihan: 'gagal',
      notification: 'PEMBAYARAN_GAGAL',
    },
  ];

  it.each(cases)('$name', ({ transaction, fraud, payment, tagihan, notification }) => {
    expect(mapMidtransStatus(transaction, fraud)).toEqual({
      paymentStatus: payment,
      tagihanStatus: tagihan,
      notification,
    });
  });

  it('mengembalikan null untuk status tak dikenal', () => {
    expect(mapMidtransStatus('authorize')).toBeNull();
    expect(mapMidtransStatus('')).toBeNull();
  });
});
