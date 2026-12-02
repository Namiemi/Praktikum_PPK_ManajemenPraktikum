import { describe, expect, it } from 'vitest';

import {
  callApi,
  expectJsonError,
  makePembayaran,
  makeTagihan,
  ORDER_ID,
  SERVER_KEY,
  setupTestContext,
  signedWebhook,
  TAGIHAN_ID,
  UID,
  withServer,
  type TestContext,
} from './helpers';

const ENDPOINT = '/api/payments/webhook';

function seedPending(ctx: TestContext): void {
  ctx.store.seedTagihan(
    makeTagihan({ id: TAGIHAN_ID, status: 'pending', orderIdTerakhir: ORDER_ID })
  );
  ctx.store.seedPembayaran(
    makePembayaran({ orderId: ORDER_ID, tagihanId: TAGIHAN_ID })
  );
}

describe('POST /api/payments/webhook', () => {
  it('menolak signature tidak valid tanpa mengubah data (401)', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ serverKey: 'SB-Mid-server-palsu' }),
      });
      expectJsonError(res, 401);
    });

    const payment = await ctx.store.getPembayaran(ORDER_ID);
    expect(payment?.status).toBe('pending');
    expect(ctx.store.notifications).toHaveLength(0);
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('pending');
  });

  it('menolak payload tanpa signature_key (401)', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const body = signedWebhook();
      delete (body as { signature_key?: string }).signature_key;
      const res = await callApi(base, 'POST', ENDPOINT, { body });
      expectJsonError(res, 401);
    });
  });

  it('settlement dengan gross_amount desimal → success, lunas, notifikasi BERHASIL', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({
          grossAmount: '10000.00',
          transactionStatus: 'settlement',
          paymentType: 'bank_transfer',
        }),
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true });
    });

    const payment = await ctx.store.getPembayaran(ORDER_ID);
    expect(payment?.status).toBe('success');
    expect(payment?.metodePembayaran).toBe('bank_transfer');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('lunas');

    expect(ctx.store.notifications).toHaveLength(1);
    const notification = ctx.store.notifications[0];
    expect(notification?.tipe).toBe('PEMBAYARAN_BERHASIL');
    expect(notification?.targetUid).toBe(UID);
    expect(notification?.tagihanId).toBe(TAGIHAN_ID);
    expect(notification?.orderId).toBe(ORDER_ID);
  });

  it('idempoten: webhook success duplikat tidak membuat notifikasi ganda', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const first = await callApi(base, 'POST', ENDPOINT, { body: signedWebhook() });
      const second = await callApi(base, 'POST', ENDPOINT, { body: signedWebhook() });
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body).toEqual({ received: true, ignored: true });
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('success');
    expect(ctx.store.notifications).toHaveLength(1);
  });

  it('tidak menurunkan status success menjadi failed saat webhook expire datang', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      await callApi(base, 'POST', ENDPOINT, { body: signedWebhook() });
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ transactionStatus: 'expire' }),
      });
      expect(res.status).toBe(200);
    });

    const payment = await ctx.store.getPembayaran(ORDER_ID);
    expect(payment?.status).toBe('success');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('lunas');
    expect(ctx.store.notifications).toHaveLength(1);
    expect(ctx.store.notifications[0]?.tipe).toBe('PEMBAYARAN_BERHASIL');
  });

  it('expire dari pending → failed, gagal, notifikasi GAGAL', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ transactionStatus: 'expire' }),
      });
      expect(res.status).toBe(200);
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('failed');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('gagal');
    expect(ctx.store.notifications).toHaveLength(1);
    expect(ctx.store.notifications[0]?.tipe).toBe('PEMBAYARAN_GAGAL');
    expect(ctx.store.notifications[0]?.targetUid).toBe(UID);
  });

  it('pemetaan capture challenge tetap pending dan tanpa notifikasi', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({
          transactionStatus: 'capture',
          fraudStatus: 'challenge',
          paymentType: 'credit_card',
        }),
      });
      expect(res.status).toBe(200);
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('pending');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('pending');
    expect(ctx.store.notifications).toHaveLength(0);
  });

  it('status Midtrans pending tidak mengubah data', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ transactionStatus: 'pending' }),
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true, ignored: true });
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('pending');
    expect(ctx.store.notifications).toHaveLength(0);
  });

  it('order tidak dikenal dibalas 200 agar Midtrans tidak retry', async () => {
    const ctx = setupTestContext();

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ orderId: 'DENDA-tidakdikenal-1' }),
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true, ignored: true });
    });

    expect(ctx.store.notifications).toHaveLength(0);
  });

  it('menolak nominal webhook yang tidak cocok dengan pembayaran (400)', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ grossAmount: '5000.00' }),
      });
      expectJsonError(res, 400);
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('pending');
    expect(ctx.store.notifications).toHaveLength(0);
  });

  it('status transaksi tak dikenal diabaikan dengan 200', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        body: signedWebhook({ transactionStatus: 'authorize' }),
      });
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ received: true, ignored: true });
    });

    expect(ctx.store.notifications).toHaveLength(0);
  });

  it('tidak memerlukan Authorization header (endpoint publik)', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, { body: signedWebhook() });
      expect(res.status).toBe(200);
    });

    // Signature tetap menjadi satu-satunya autentikasi webhook.
    expect(SERVER_KEY).toBe('SB-Mid-server-test');
  });
});
