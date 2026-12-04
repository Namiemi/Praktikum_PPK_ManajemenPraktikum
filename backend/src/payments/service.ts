/**
 * @file service.ts
 * @description Logika bisnis pembayaran FR-45.
 *
 * Webhook dan endpoint status memakai `reconcileOrder` yang sama sehingga
 * pemetaan status dan idempotensinya konsisten.
 */

import { ApiError } from '../errors';
import type { Logger } from '../logger';
import {
  MidtransError,
  MidtransNotFoundError,
  type MidtransClient,
  type MidtransStatusPayload,
} from './midtrans';
import { createOrderId } from './order-id';
import { verifySignature } from './signature';
import {
  mapMidtransStatus,
  type PaymentNotificationType,
} from './status-map';
import type {
  PaymentNotification,
  PaymentStatusUpdate,
  PaymentStore,
  PembayaranRecord,
  TagihanRecord,
} from './store';

const DEFAULT_EXPIRY_MINUTES = 60;
const DEFAULT_REUSE_PENDING_MINUTES = 60;

export interface BuatPembayaranResponse {
  orderId: string;
  snapToken: string;
  redirectUrl: string;
}

export interface StatusPembayaranResponse {
  orderId: string;
  status: PembayaranRecord['status'];
  tagihanId?: string;
  tagihanStatus?: TagihanRecord['status'];
  nominal?: number;
  metodePembayaran?: string | null;
  waktuTransaksi?: string | null;
}

export interface BatalkanPembayaranResponse {
  orderId: string;
  status: PembayaranRecord['status'];
  tagihanId?: string;
  tagihanStatus?: TagihanRecord['status'];
}

export interface WebhookResponse {
  received: true;
  ignored?: boolean;
}

export interface PaymentService {
  createPayment(uid: string, body: unknown): Promise<BuatPembayaranResponse>;
  handleWebhook(payload: unknown): Promise<WebhookResponse>;
  getStatus(uid: string, orderId: string): Promise<StatusPembayaranResponse>;
  cancelPayment(uid: string, orderId: string): Promise<BatalkanPembayaranResponse>;
}

export interface PaymentServiceDeps {
  store: PaymentStore;
  midtrans: MidtransClient;
  logger: Logger;
  /** Hanya dipakai untuk verifikasi signature webhook; tidak pernah di-log. */
  serverKey: string;
  now?: () => Date;
  expiryMinutes?: number;
  reusePendingMinutes?: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function requiredString(record: Record<string, unknown>, key: string, message: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new ApiError(400, message);
  }
  return value.trim();
}

/**
 * Untuk field yang ditandatangani (`order_id`, `status_code`, `gross_amount`),
 * nilai harus dipakai PERSIS seperti diterima — tanpa trim — agar signature
 * dihitung atas byte yang sama dengan yang dikirim Midtrans.
 */
function requiredRawString(
  record: Record<string, unknown>,
  key: string,
  message: string
): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new ApiError(400, message);
  }
  return value;
}

function formatRupiah(nominal: number): string {
  return `Rp${new Intl.NumberFormat('id-ID').format(nominal)}`;
}

function buildNotification(
  tipe: PaymentNotificationType,
  payment: PembayaranRecord,
  now: Date
): PaymentNotification {
  const sesi = payment.sesiLabel?.trim() || 'sesi praktikum';
  const nominal = formatRupiah(payment.nominal);

  if (tipe === 'PEMBAYARAN_BERHASIL') {
    return {
      tipe,
      judul: 'Pembayaran Berhasil',
      pesan: `Pembayaran denda ${nominal} untuk ${sesi} berhasil diverifikasi.`,
      sesiId: payment.sesiId,
      kelasId: payment.kelasId,
      tagihanId: payment.tagihanId,
      orderId: payment.orderId,
      targetUid: payment.praktikanId,
      dibuatPada: now,
    };
  }

  return {
    tipe,
    judul: 'Pembayaran Gagal',
    pesan: `Pembayaran denda ${nominal} untuk ${sesi} gagal atau dibatalkan. Silakan coba lagi.`,
    sesiId: payment.sesiId,
    kelasId: payment.kelasId,
    tagihanId: payment.tagihanId,
    orderId: payment.orderId,
    targetUid: payment.praktikanId,
    dibuatPada: now,
  };
}

function toStatusResponse(
  result: { payment: PembayaranRecord; tagihan: TagihanRecord | null },
  fallbackOrderId: string
): StatusPembayaranResponse {
  return {
    orderId: result.payment.orderId || fallbackOrderId,
    status: result.payment.status,
    tagihanId: result.payment.tagihanId,
    tagihanStatus: result.tagihan?.status,
    nominal: result.payment.nominal,
    metodePembayaran: result.payment.metodePembayaran ?? null,
    waktuTransaksi: result.payment.waktuTransaksi
      ? result.payment.waktuTransaksi.toISOString()
      : null,
  };
}

/** Apakah order pending lama masih boleh dipakai ulang. */
function isReusable(
  payment: PembayaranRecord,
  now: Date,
  windowMinutes: number
): boolean {
  if (payment.status !== 'pending') return false;
  if (!payment.redirectUrl || !payment.snapToken) return false;

  const created = payment.dibuatPada ?? payment.waktuTransaksi ?? null;
  if (!created) return true;
  const ageMs = now.getTime() - created.getTime();
  return ageMs >= 0 && ageMs < windowMinutes * 60_000;
}

export function createPaymentService(deps: PaymentServiceDeps): PaymentService {
  const { store, midtrans, logger, serverKey } = deps;
  const now = deps.now ?? (() => new Date());
  const expiryMinutes = deps.expiryMinutes ?? DEFAULT_EXPIRY_MINUTES;
  const reusePendingMinutes = deps.reusePendingMinutes ?? DEFAULT_REUSE_PENDING_MINUTES;

  /**
   * Terapkan hasil Midtrans (webhook/status) dengan idempotensi yang sama.
   */
  async function reconcileOrder(
    payment: PembayaranRecord,
    midtransStatus: MidtransStatusPayload,
    source: 'webhook' | 'status'
  ): Promise<{ payment: PembayaranRecord; tagihan: TagihanRecord | null; ignored: boolean }> {
    const mapping = mapMidtransStatus(
      midtransStatus.transaction_status,
      midtransStatus.fraud_status
    );
    if (!mapping) {
      logger.info('payment.status.unknown', {
        orderId: payment.orderId,
        tagihanId: payment.tagihanId,
        status: midtransStatus.transaction_status,
      });
      return { payment, tagihan: null, ignored: true };
    }

    const timestamp = now();
    const update: PaymentStatusUpdate = {
      paymentStatus: mapping.paymentStatus,
      tagihanStatus: mapping.tagihanStatus,
      metodePembayaran: midtransStatus.payment_type ?? payment.metodePembayaran ?? null,
      waktuTransaksi: timestamp,
      notification: mapping.notification
        ? buildNotification(mapping.notification, payment, timestamp)
        : null,
      now: timestamp,
    };

    const result = await store.applyStatus(payment.orderId, update);
    if (!result) {
      return { payment, tagihan: null, ignored: true };
    }

    logger.info('payment.status.applied', {
      orderId: result.payment.orderId,
      tagihanId: result.payment.tagihanId,
      status: result.payment.status,
      source,
      changed: result.changed,
    });

    return {
      payment: result.payment,
      tagihan: result.tagihan,
      ignored: !result.changed,
    };
  }

  async function loadOwnedPayment(uid: string, orderId: string): Promise<PembayaranRecord> {
    if (!orderId || !orderId.trim()) {
      throw new ApiError(404, 'Transaksi pembayaran tidak ditemukan.');
    }

    const payment = await store.getPembayaran(orderId);
    if (!payment) {
      throw new ApiError(404, 'Transaksi pembayaran tidak ditemukan.');
    }
    if (payment.praktikanId !== uid) {
      throw new ApiError(403, 'Anda tidak berhak memproses transaksi pembayaran ini.');
    }
    return payment;
  }

  return {
    async createPayment(uid, rawBody) {
      const body = asRecord(rawBody);
      const tagihanId = body
        ? requiredString(body, 'tagihanId', 'tagihanId wajib diisi.')
        : '';

      if (!tagihanId) {
        throw new ApiError(400, 'tagihanId wajib diisi.');
      }

      const tagihan = await store.getTagihan(tagihanId);
      if (!tagihan) {
        throw new ApiError(404, 'Tagihan tidak ditemukan.');
      }
      if (tagihan.praktikanId !== uid) {
        throw new ApiError(403, 'Anda tidak berhak membayar tagihan ini.');
      }
      if (tagihan.status === 'lunas') {
        throw new ApiError(409, 'Tagihan ini sudah lunas.');
      }

      const timestamp = now();

      // Cegah order ganda: pakai kembali order pending yang masih aktif.
      if (tagihan.status === 'pending' && tagihan.orderIdTerakhir) {
        const existing = await store.getPembayaran(tagihan.orderIdTerakhir);
        if (
          existing &&
          existing.orderId === tagihan.orderIdTerakhir &&
          isReusable(existing, timestamp, reusePendingMinutes) &&
          existing.snapToken &&
          existing.redirectUrl
        ) {
          logger.info('payment.create.reused', {
            orderId: existing.orderId,
            tagihanId,
            status: existing.status,
          });
          return {
            orderId: existing.orderId,
            snapToken: existing.snapToken,
            redirectUrl: existing.redirectUrl,
          };
        }
      }

      if (!Number.isFinite(tagihan.nominal) || tagihan.nominal <= 0) {
        throw new ApiError(500, 'Nominal tagihan tidak valid. Hubungi admin.');
      }

      const orderId = createOrderId(tagihan.id, timestamp);
      let created;
      try {
        created = await midtrans.createTransaction({
          orderId,
          grossAmount: Math.round(tagihan.nominal),
          expiryMinutes,
        });
      } catch (err) {
        logger.warn('payment.create.midtrans_failed', {
          orderId,
          tagihanId,
          status: err instanceof MidtransError ? err.httpStatus : 0,
        });
        throw new ApiError(
          502,
          'Gagal membuat transaksi ke Midtrans. Silakan coba lagi beberapa saat lagi.'
        );
      }

      try {
        await store.createPendingPayment({
          orderId,
          tagihan,
          snapToken: created.token,
          redirectUrl: created.redirectUrl,
          now: timestamp,
        });
      } catch (err) {
        if (err instanceof ApiError) throw err;
        logger.error('payment.create.store_failed', { orderId, tagihanId });
        throw new ApiError(500, 'Gagal menyimpan transaksi pembayaran.');
      }

      logger.info('payment.create.created', {
        orderId,
        tagihanId,
        status: 'pending',
      });

      return {
        orderId,
        snapToken: created.token,
        redirectUrl: created.redirectUrl,
      };
    },

    async handleWebhook(rawPayload) {
      const payload = asRecord(rawPayload);
      if (!payload) {
        throw new ApiError(400, 'Payload webhook tidak valid.');
      }

      const orderId = requiredRawString(payload, 'order_id', 'Payload webhook tidak lengkap.');
      const statusCode = requiredRawString(
        payload,
        'status_code',
        'Payload webhook tidak lengkap.'
      );
      const grossAmount = requiredRawString(
        payload,
        'gross_amount',
        'Payload webhook tidak lengkap.'
      );
      const transactionStatus = requiredRawString(
        payload,
        'transaction_status',
        'Payload webhook tidak lengkap.'
      );

      const signatureKey = payload.signature_key;
      if (typeof signatureKey !== 'string' || !signatureKey) {
        logger.warn('payment.webhook.invalid_signature', { orderId });
        throw new ApiError(401, 'Signature webhook tidak valid.');
      }

      if (
        !verifySignature(
          {
            order_id: orderId,
            status_code: statusCode,
            gross_amount: grossAmount,
            signature_key: signatureKey,
          },
          serverKey
        )
      ) {
        logger.warn('payment.webhook.invalid_signature', { orderId });
        throw new ApiError(401, 'Signature webhook tidak valid.');
      }

      const payment = await store.getPembayaran(orderId);
      if (!payment) {
        logger.warn('payment.webhook.unknown_order', { orderId });
        return { received: true, ignored: true };
      }

      const gross = Number(grossAmount);
      if (!Number.isFinite(gross) || Math.abs(gross - payment.nominal) > 0.005) {
        logger.warn('payment.webhook.nominal_mismatch', {
          orderId,
          tagihanId: payment.tagihanId,
        });
        throw new ApiError(400, 'Nominal webhook tidak sesuai dengan tagihan.');
      }

      const result = await reconcileOrder(
        payment,
        {
          order_id: orderId,
          status_code: statusCode,
          gross_amount: grossAmount,
          transaction_status: transactionStatus,
          fraud_status:
            typeof payload.fraud_status === 'string' ? payload.fraud_status : undefined,
          payment_type:
            typeof payload.payment_type === 'string' ? payload.payment_type : undefined,
        },
        'webhook'
      );

      return result.ignored ? { received: true, ignored: true } : { received: true };
    },

    async getStatus(uid, orderId) {
      const payment = await loadOwnedPayment(uid, orderId);

      let midtransStatus: MidtransStatusPayload;
      try {
        midtransStatus = await midtrans.getStatus(payment.orderId);
      } catch (err) {
        if (err instanceof MidtransNotFoundError) {
          const tagihan = await store.getTagihan(payment.tagihanId);
          return toStatusResponse({ payment, tagihan }, orderId);
        }
        logger.warn('payment.status.midtrans_failed', {
          orderId: payment.orderId,
          tagihanId: payment.tagihanId,
          status: err instanceof MidtransError ? err.httpStatus : 0,
        });
        throw new ApiError(
          502,
          'Gagal memeriksa status pembayaran ke Midtrans. Silakan coba lagi.'
        );
      }

      const result = await reconcileOrder(payment, midtransStatus, 'status');
      if (!result.tagihan) {
        const tagihan = await store.getTagihan(payment.tagihanId);
        return toStatusResponse({ payment: result.payment, tagihan }, orderId);
      }
      return toStatusResponse({ payment: result.payment, tagihan: result.tagihan }, orderId);
    },

    async cancelPayment(uid, orderId) {
      const payment = await loadOwnedPayment(uid, orderId);
      if (payment.status === 'success') {
        throw new ApiError(409, 'Pembayaran ini sudah berhasil dan tidak dapat dibatalkan.');
      }

      try {
        await midtrans.cancelTransaction(payment.orderId);
      } catch (err) {
        const ignorable =
          err instanceof MidtransNotFoundError ||
          (err instanceof MidtransError && err.httpStatus === 412);
        if (!ignorable) {
          logger.warn('payment.cancel.midtrans_failed', {
            orderId: payment.orderId,
            tagihanId: payment.tagihanId,
            status: err instanceof MidtransError ? err.httpStatus : 0,
          });
          throw new ApiError(
            502,
            'Gagal membatalkan transaksi di Midtrans. Silakan coba lagi.'
          );
        }
        logger.info('payment.cancel.midtrans_unavailable', {
          orderId: payment.orderId,
          tagihanId: payment.tagihanId,
          status: err instanceof MidtransError ? err.httpStatus : 404,
        });
      }

      const timestamp = now();
      const result = await store.applyStatus(payment.orderId, {
        paymentStatus: 'failed',
        tagihanStatus: 'gagal',
        notification: null,
        now: timestamp,
      });

      if (!result) {
        throw new ApiError(404, 'Transaksi pembayaran tidak ditemukan.');
      }
      if (!result.changed && result.payment.status === 'success') {
        throw new ApiError(409, 'Pembayaran ini sudah berhasil dan tidak dapat dibatalkan.');
      }

      logger.info('payment.cancel.applied', {
        orderId: result.payment.orderId,
        tagihanId: result.payment.tagihanId,
        status: result.payment.status,
      });

      return {
        orderId: result.payment.orderId || orderId,
        status: result.payment.status,
        tagihanId: result.payment.tagihanId,
        tagihanStatus: result.tagihan?.status,
      };
    },
  };
}

