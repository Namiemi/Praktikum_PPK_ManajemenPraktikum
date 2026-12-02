import { describe, expect, it } from 'vitest';

import {
  callApi,
  expectJsonError,
  makePembayaran,
  makeTagihan,
  midtransServerError,
  ORDER_ID,
  OTHER_TOKEN,
  setupTestContext,
  statusPayload,
  TAGIHAN_ID,
  UID,
  VALID_TOKEN,
  withServer,
  type TestContext,
} from './helpers';

const ENDPOINT = `/api/payments/${ORDER_ID}/status`;

function seedPending(ctx: TestContext): void {
  ctx.store.seedTagihan(
    makeTagihan({ id: TAGIHAN_ID, status: 'pending', orderIdTerakhir: ORDER_ID })
  );
  ctx.store.seedPembayaran(
    makePembayaran({ orderId: ORDER_ID, tagihanId: TAGIHAN_ID })
  );
}

describe('GET /api/payments/:orderId/status', () => {
  it('menolak tanpa token (401)', async () => {
    const ctx = setupTestContext();
    await withServer(ctx.app, async (base) => {
      expectJsonError(await callApi(base, 'GET', ENDPOINT), 401);
    });
  });

  it('mengembalikan 404 untuk order tidak dikenal', async () => {
    const ctx = setupTestContext();
    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN }),
        404
      );
    });
  });

  it('menolak order milik praktikan lain (403)', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);
    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'GET', ENDPOINT, { token: OTHER_TOKEN }),
        403
      );
    });
  });

  it('menyinkronkan settlement Midtrans → success/lunas + notifikasi', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);
    ctx.midtrans.statuses.set(ORDER_ID, statusPayload(ORDER_ID));

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        orderId: ORDER_ID,
        status: 'success',
        tagihanId: TAGIHAN_ID,
        tagihanStatus: 'lunas',
        nominal: 10000,
        metodePembayaran: 'bank_transfer',
      });
      expect(typeof res.body?.waktuTransaksi).toBe('string');
    });

    expect((await ctx.store.getPembayaran(ORDER_ID))?.status).toBe('success');
    expect((await ctx.store.getTagihan(TAGIHAN_ID))?.status).toBe('lunas');
    expect(ctx.store.notifications).toHaveLength(1);
    expect(ctx.store.notifications[0]?.tipe).toBe('PEMBAYARAN_BERHASIL');
    expect(ctx.store.notifications[0]?.targetUid).toBe(UID);
  });

  it('idempoten saat endpoint status dipanggil berulang', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);
    ctx.midtrans.statuses.set(ORDER_ID, statusPayload(ORDER_ID));

    await withServer(ctx.app, async (base) => {
      const first = await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN });
      const second = await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN });
      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body?.status).toBe('success');
    });

    expect(ctx.store.notifications).toHaveLength(1);
  });

  it('expire Midtrans → failed/gagal + notifikasi GAGAL', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);
    ctx.midtrans.statuses.set(
      ORDER_ID,
      statusPayload(ORDER_ID, { transaction_status: 'expire' })
    );

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'failed', tagihanStatus: 'gagal' });
    });

    expect(ctx.store.notifications).toHaveLength(1);
    expect(ctx.store.notifications[0]?.tipe).toBe('PEMBAYARAN_GAGAL');
  });

  it('mengembalikan status lokal bila order belum ada di Midtrans', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        orderId: ORDER_ID,
        status: 'pending',
        tagihanStatus: 'pending',
      });
    });
  });

  it('mengembalikan 502 bila Midtrans Status API gagal', async () => {
    const ctx = setupTestContext();
    seedPending(ctx);
    ctx.midtrans.statuses.set(ORDER_ID, midtransServerError());

    await withServer(ctx.app, async (base) => {
      expectJsonError(
        await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN }),
        502
      );
    });
  });

  it('tidak menurunkan success lokal saat Midtrans melaporkan expire', async () => {
    const ctx = setupTestContext();
    ctx.store.seedTagihan(
      makeTagihan({ id: TAGIHAN_ID, status: 'lunas', orderIdTerakhir: ORDER_ID })
    );
    ctx.store.seedPembayaran(
      makePembayaran({
        orderId: ORDER_ID,
        tagihanId: TAGIHAN_ID,
        status: 'success',
      })
    );
    ctx.midtrans.statuses.set(
      ORDER_ID,
      statusPayload(ORDER_ID, { transaction_status: 'expire' })
    );

    await withServer(ctx.app, async (base) => {
      const res = await callApi(base, 'GET', ENDPOINT, { token: VALID_TOKEN });
      expect(res.status).toBe(200);
      expect(res.body?.status).toBe('success');
      expect(res.body?.tagihanStatus).toBe('lunas');
    });

    expect(ctx.store.notifications).toHaveLength(0);
  });
});
