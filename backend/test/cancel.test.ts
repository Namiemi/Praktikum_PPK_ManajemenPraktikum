import { describe, expect, it } from 'vitest';

import { MidtransError, MidtransNotFoundError } from '../src/payments/midtrans';
import {
  callApi,
  expectJsonError,
  makePembayaran,
  makeTagihan,
  ORDER_ID,
  OTHER_TOKEN,
  setupTestContext,
  TAGIHAN_ID,
  VALID_TOKEN,
  withServer,
  type TestContext,
} from './helpers';

const ENDPOINT = `/api/payments/${ORDER_ID}/cancel`;

function seed(ctx: TestContext, status: 'pending' | 'success' = 'pending'): void {
  ctx.store.seedTagihan(
    makeTagihan({
      id: TAGIHAN_ID,
      status: status === 'success' ? 'lunas' : 'pending',
      orderIdTerakhir: ORDER_ID,
    })
  );
  ctx.store.seedPembayaran(
    makePembayaran({ orderId: ORDER_ID, tagihanId: TAGIHAN_ID, status })
  );
}

describe('POST /api/payments/:orderId/cancel', () => {
  it('menolak tanpa token (401)', async () => {
    const ctx = setupTestContext();
    await withServer(ctx.app, async (base) => {
      expectJsonError(await callApi(base, 'POST', ENDPOINT), 401);
    });
  });

  it('mengembalikan 404 untuk order tidak dikenal', async () => {
    const ctx = setupTestContext();
    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'POST', ENDPOINT, { token: VALID_TOKEN }),
        404
      );
    });
  });

  it('menolak order milik praktikan lain (403)', async () => {
    const ctx = setupTestContext();
    seed(ctx);
    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'POST', ENDPOINT, { token: OTHER_TOKEN }),
        403
      );
    });
  });

  it('menolak pembatalan order yang sudah success (409)', async () => {
    const ctx = setupTestContext();
    seed(ctx, 'success');

    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'POST', ENDPOINT, { token: VALID_TOKEN }),
        409
      );
    });

    expect(ctx.midtrans.cancels).toHaveLength(0);
    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('success');
  });

  it('tetap membatalkan lokal bila order belum ada di Midtrans', async () => {
    const ctx = setupTestContext();
    seed(ctx);
    ctx.midtrans.cancelErrors.set(ORDER_ID, new MidtransNotFoundError());

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        orderId: ORDER_ID,
        status: 'failed',
        tagihanId: TAGIHAN_ID,
        tagihanStatus: 'gagal',
      });
    });

    expect(ctx.midtrans.cancels).toContain(ORDER_ID);
    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('failed');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('gagal');
  });

  it('tetap membatalkan lokal bila Midtrans menolak cancel (412)', async () => {
    const ctx = setupTestContext();
    seed(ctx);
    ctx.midtrans.cancelErrors.set(
      ORDER_ID,
      new MidtransError(412, 'Transaction status not allowed')
    );

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body?.status).toBe('failed');
    });

    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('gagal');
  });

  it('membatalkan transaksi pending dan mengubah tagihan menjadi gagal', async () => {
    const ctx = setupTestContext();
    seed(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'failed', tagihanStatus: 'gagal' });
    });

    expect(ctx.midtrans.cancels).toEqual([ORDER_ID]);
    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('failed');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('gagal');
    // Cancel tidak membuat notifikasi pembayaran.
    expect(ctx.store.notifications).toHaveLength(0);
  });

  it('mengembalikan 502 dan tidak mengubah data bila Midtrans error lain', async () => {
    const ctx = setupTestContext();
    seed(ctx);
    ctx.midtrans.cancelErrors.set(ORDER_ID, new MidtransError(500, 'Midtrans down'));

    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'POST', ENDPOINT, { token: VALID_TOKEN }),
        502
      );
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('pending');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('pending');
  });
});
