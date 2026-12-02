import { describe, expect, it } from 'vitest';

import {
  callApi,
  expectJsonError,
  FIXED_NOW,
  makePembayaran,
  makeTagihan,
  midtransServerError,
  ORDER_ID,
  OTHER_TOKEN,
  setupTestContext,
  TAGIHAN_ID,
  UID,
  VALID_TOKEN,
  withServer,
} from './helpers';

const ENDPOINT = '/api/payments/create';

describe('POST /api/payments/create', () => {
  it('menolak request tanpa token (401)', async () => {
    const { app } = setupTestContext();
    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, { body: { tagihanId: TAGIHAN_ID } });
      expectJsonError(res, 401);
    });
  });

  it('menolak token tidak valid (401)', async () => {
    const { app } = setupTestContext();
    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: 'token-palsu',
        body: { tagihanId: TAGIHAN_ID },
      });
      expectJsonError(res, 401);
    });
  });

  it('menolak tagihanId kosong (400)', async () => {
    const { app } = setupTestContext();
    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: {},
      });
      expectJsonError(res, 400);
    });
  });

  it('mengembalikan 404 bila tagihan tidak ada', async () => {
    const { app } = setupTestContext();
    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: 'tidak-ada' },
      });
      expectJsonError(res, 404);
    });
  });

  it('menolak tagihan milik praktikan lain (403)', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(makeTagihan({ id: TAGIHAN_ID }));
    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: OTHER_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });
      expectJsonError(res, 403);
      expect(midtrans.created).toHaveLength(0);
    });
  });

  it('menolak tagihan yang sudah lunas (409)', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(makeTagihan({ id: TAGIHAN_ID, status: 'lunas' }));
    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });
      expectJsonError(res, 409);
      expect(midtrans.created).toHaveLength(0);
    });
  });

  it('membuat transaksi, menyimpan pembayaran pending, dan memakai expiry 60 menit', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(makeTagihan({ id: TAGIHAN_ID }));

    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });

      expect(res.status).toBe(200);
      const { orderId, snapToken, redirectUrl } = res.body ?? {};
      expect(orderId).toMatch(/^DENDA-[A-Za-z0-9]+-\d+$/);
      expect(snapToken).toMatch(/^snap-token-/);
      expect(redirectUrl).toContain('https://app.sandbox.midtrans.com/');

      const created = midtrans.created[0];
      expect(created).toBeDefined();
      expect(created?.orderId).toBe(orderId);
      expect(created?.grossAmount).toBe(10000);
      expect(created?.expiryMinutes).toBe(60);

      const payment = await store.getPembayaran(String(orderId));
      expect(payment?.status).toBe('pending');
      expect(payment?.tagihanId).toBe(TAGIHAN_ID);
      expect(payment?.praktikanId).toBe(UID);
      expect(payment?.snapToken).toBe(snapToken);
      expect(payment?.redirectUrl).toBe(redirectUrl);

      const tagihan = await store.getTagihan(TAGIHAN_ID);
      expect(tagihan?.status).toBe('pending');
      expect(tagihan?.orderIdTerakhir).toBe(orderId);
    });
  });

  it('mengambil nominal dari Firestore, bukan dari body client', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(makeTagihan({ id: TAGIHAN_ID, nominal: 17500 }));

    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID, nominal: 1, gross_amount: 1 },
      });
      expect(res.status).toBe(200);
      expect(midtrans.created[0]?.grossAmount).toBe(17500);
      const payment = await store.getPembayaran(String(res.body?.orderId));
      expect(payment?.nominal).toBe(17500);
    });
  });

  it('mencegah order ganda dan mengembalikan order pending yang masih aktif', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(makeTagihan({ id: TAGIHAN_ID }));

    await withServer(app, async (base) => {
      const first = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });
      const second = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(second.body).toEqual(first.body);
      expect(midtrans.created).toHaveLength(1);
    });
  });

  it('membuat order baru bila order pending sudah melewati 60 menit', async () => {
    const { app, store, midtrans } = setupTestContext();
    const expiredAt = new Date(FIXED_NOW.getTime() - 61 * 60_000);
    store.seedTagihan(
      makeTagihan({ id: TAGIHAN_ID, status: 'pending', orderIdTerakhir: ORDER_ID })
    );
    store.seedPembayaran(
      makePembayaran({
        orderId: ORDER_ID,
        tagihanId: TAGIHAN_ID,
        dibuatPada: expiredAt,
        waktuTransaksi: expiredAt,
      })
    );

    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });
      expect(res.status).toBe(200);
      expect(res.body?.orderId).not.toBe(ORDER_ID);
      expect(midtrans.created).toHaveLength(1);
    });
  });

  it('membuat order baru bila pembayaran terakhir sudah gagal', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(
      makeTagihan({ id: TAGIHAN_ID, status: 'pending', orderIdTerakhir: ORDER_ID })
    );
    store.seedPembayaran(
      makePembayaran({
        orderId: ORDER_ID,
        tagihanId: TAGIHAN_ID,
        status: 'failed',
      })
    );

    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });
      expect(res.status).toBe(200);
      expect(res.body?.orderId).not.toBe(ORDER_ID);
      expect(midtrans.created).toHaveLength(1);
    });
  });

  it('mengembalikan 502 bila Midtrans Snap gagal', async () => {
    const { app, store, midtrans } = setupTestContext();
    store.seedTagihan(makeTagihan({ id: TAGIHAN_ID }));
    midtrans.createError = midtransServerError();

    await withServer(app, async (base) => {
      const res = await callApi(base, 'POST', ENDPOINT, {
        token: VALID_TOKEN,
        body: { tagihanId: TAGIHAN_ID },
      });
      expectJsonError(res, 502);
    });
  });
});
