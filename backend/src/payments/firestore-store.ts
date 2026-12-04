/**
 * @file firestore-store.ts
 * @description Implementasi `PaymentStore` dengan Firebase Admin SDK.
 *
 * Semua penulisan `pembayaran`, perubahan `tagihan`, dan pembuatan
 * `notifikasi` dilakukan dalam satu transaksi Firestore sehingga atomik
 * (FR-45 §5.2, §6.4).
 */

import type { Firestore } from 'firebase-admin/firestore';
import { Timestamp } from 'firebase-admin/firestore';

import { ApiError } from '../errors';
import type {
  ApplyStatusResult,
  CreatePendingPaymentInput,
  PaymentStatusUpdate,
  PaymentStore,
  PembayaranRecord,
  TagihanRecord,
} from './store';
import { applyStatusTransition } from './store';

const TAGIHAN = 'tagihan';
const PEMBAYARAN = 'pembayaran';
const NOTIFIKASI = 'notifikasi';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function numberValue(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (isRecord(value) && typeof value.toDate === 'function') {
    const converted = (value.toDate as () => unknown)();
    return converted instanceof Date ? converted : null;
  }
  return null;
}

function timestamp(date: Date | null | undefined): Timestamp | null {
  return date ? Timestamp.fromDate(date) : null;
}

function mapTagihan(id: string, data: Record<string, unknown>): TagihanRecord {
  return {
    id,
    sesiId: text(data.sesiId),
    praktikanId: text(data.praktikanId),
    kelasId: text(data.kelasId),
    kelasNama: text(data.kelasNama),
    sesiLabel: text(data.sesiLabel),
    praktikanNama: text(data.praktikanNama),
    praktikanNim: text(data.praktikanNim),
    nominal: numberValue(data.nominal),
    status: (text(data.status, 'belum_bayar') as TagihanRecord['status']) ?? 'belum_bayar',
    orderIdTerakhir:
      typeof data.orderIdTerakhir === 'string' ? data.orderIdTerakhir : null,
    tanggalTagihan: text(data.tanggalTagihan),
  };
}

function mapPembayaran(id: string, data: Record<string, unknown>): PembayaranRecord {
  return {
    orderId: text(data.orderId, id),
    tagihanId: text(data.tagihanId),
    sesiId: text(data.sesiId),
    kelasId: text(data.kelasId),
    kelasNama: text(data.kelasNama),
    sesiLabel: text(data.sesiLabel),
    praktikanId: text(data.praktikanId),
    praktikanNama: text(data.praktikanNama),
    praktikanNim: text(data.praktikanNim),
    nominal: numberValue(data.nominal),
    status: (text(data.status, 'pending') as PembayaranRecord['status']) ?? 'pending',
    metodePembayaran: typeof data.metodePembayaran === 'string' ? data.metodePembayaran : null,
    snapToken: typeof data.snapToken === 'string' ? data.snapToken : null,
    redirectUrl: typeof data.redirectUrl === 'string' ? data.redirectUrl : null,
    tanggalTagihan: text(data.tanggalTagihan),
    waktuTransaksi: toDate(data.waktuTransaksi),
    dibuatPada: toDate(data.dibuatPada),
    diperbaruiPada: toDate(data.diperbaruiPada),
  };
}

function serializePayment(payment: PembayaranRecord): Record<string, unknown> {
  return {
    orderId: payment.orderId,
    tagihanId: payment.tagihanId,
    sesiId: payment.sesiId,
    kelasId: payment.kelasId,
    kelasNama: payment.kelasNama ?? '',
    sesiLabel: payment.sesiLabel ?? '',
    praktikanId: payment.praktikanId,
    praktikanNama: payment.praktikanNama ?? '',
    praktikanNim: payment.praktikanNim ?? '',
    nominal: payment.nominal,
    status: payment.status,
    metodePembayaran: payment.metodePembayaran ?? null,
    snapToken: payment.snapToken ?? null,
    redirectUrl: payment.redirectUrl ?? null,
    tanggalTagihan: payment.tanggalTagihan ?? '',
    waktuTransaksi: timestamp(payment.waktuTransaksi),
    dibuatPada: timestamp(payment.dibuatPada),
    diperbaruiPada: timestamp(payment.diperbaruiPada),
  };
}

export class FirestorePaymentStore implements PaymentStore {
  constructor(private readonly db: Firestore) {}

  private tagihanRef(tagihanId: string) {
    return this.db.collection(TAGIHAN).doc(tagihanId);
  }

  private pembayaranRef(orderId: string) {
    return this.db.collection(PEMBAYARAN).doc(orderId);
  }

  async getTagihan(tagihanId: string): Promise<TagihanRecord | null> {
    const snapshot = await this.tagihanRef(tagihanId).get();
    if (!snapshot.exists) return null;
    return mapTagihan(snapshot.id, snapshot.data() ?? {});
  }

  async getPembayaran(orderId: string): Promise<PembayaranRecord | null> {
    const snapshot = await this.pembayaranRef(orderId).get();
    if (!snapshot.exists) return null;
    return mapPembayaran(snapshot.id, snapshot.data() ?? {});
  }

  async createPendingPayment(
    input: CreatePendingPaymentInput
  ): Promise<{ payment: PembayaranRecord; tagihan: TagihanRecord }> {
    const { orderId, tagihan, snapToken, redirectUrl, now } = input;

    return this.db.runTransaction(async (tx) => {
      const tagihanRef = this.tagihanRef(tagihan.id);
      const tagihanSnapshot = await tx.get(tagihanRef);
      if (!tagihanSnapshot.exists) {
        throw new ApiError(404, 'Tagihan tidak ditemukan.');
      }

      const current = mapTagihan(tagihanSnapshot.id, tagihanSnapshot.data() ?? {});
      if (current.status === 'lunas') {
        throw new ApiError(409, 'Tagihan ini sudah lunas.');
      }

      const payment: PembayaranRecord = {
        orderId,
        tagihanId: current.id,
        sesiId: current.sesiId,
        kelasId: current.kelasId,
        kelasNama: current.kelasNama,
        sesiLabel: current.sesiLabel,
        praktikanId: current.praktikanId,
        praktikanNama: current.praktikanNama,
        praktikanNim: current.praktikanNim,
        nominal: current.nominal,
        status: 'pending',
        metodePembayaran: null,
        snapToken,
        redirectUrl,
        tanggalTagihan: current.tanggalTagihan,
        waktuTransaksi: now,
        dibuatPada: now,
        diperbaruiPada: now,
      };

      tx.set(this.pembayaranRef(orderId), serializePayment(payment));
      tx.set(
        tagihanRef,
        { status: 'pending', orderIdTerakhir: orderId },
        { merge: true }
      );

      return {
        payment,
        tagihan: { ...current, status: 'pending', orderIdTerakhir: orderId },
      };
    });
  }

  async applyStatus(
    orderId: string,
    update: PaymentStatusUpdate
  ): Promise<ApplyStatusResult | null> {
    return this.db.runTransaction(async (tx) => {
      const paymentRef = this.pembayaranRef(orderId);
      const paymentSnapshot = await tx.get(paymentRef);
      if (!paymentSnapshot.exists) return null;

      const payment = mapPembayaran(paymentSnapshot.id, paymentSnapshot.data() ?? {});

      const tagihanRef = payment.tagihanId ? this.tagihanRef(payment.tagihanId) : null;
      const tagihanSnapshot = tagihanRef ? await tx.get(tagihanRef) : null;
      const tagihan =
        tagihanSnapshot && tagihanSnapshot.exists
          ? mapTagihan(tagihanSnapshot.id, tagihanSnapshot.data() ?? {})
          : null;

      const transition = applyStatusTransition(payment, tagihan, update);
      if (!transition.changed) {
        return { payment: transition.payment, tagihan: transition.tagihan, changed: false };
      }

      tx.set(paymentRef, serializePayment(transition.payment), { merge: true });

      if (tagihanRef && transition.tagihan) {
        const tagihanPatch: Record<string, unknown> = {
          status: transition.tagihan.status,
        };
        if (transition.tagihan.status === 'lunas') {
          tagihanPatch.dibayarPada = Timestamp.fromDate(update.now);
        }
        tx.set(tagihanRef, tagihanPatch, { merge: true });
      }

      if (transition.notification) {
        const notification = transition.notification;
        const notifRef = this.db
          .collection(NOTIFIKASI)
          .doc(`${orderId}_${notification.tipe}`);
        tx.set(notifRef, {
          tipe: notification.tipe,
          judul: notification.judul,
          pesan: notification.pesan,
          sesiId: notification.sesiId,
          kelasId: notification.kelasId ?? null,
          tagihanId: notification.tagihanId,
          orderId: notification.orderId,
          targetUid: notification.targetUid,
          dibuatPada: Timestamp.fromDate(notification.dibuatPada),
        });
      }

      return {
        payment: transition.payment,
        tagihan: transition.tagihan,
        changed: true,
        notification: transition.notification ?? null,
      };
    });
  }
}
