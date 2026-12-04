/**
 * @file store.ts
 * @description Kontrak penyimpanan pembayaran + logika transisi status murni.
 *
 * Implementasi produksi: `firestore-store.ts` (Firebase Admin SDK, transaksi
 * atomik). Implementasi uji: in-memory store di `test/helpers.ts`.
 * Logika idempotensi ditaruh di `applyStatusTransition` agar webhook dan
 * endpoint status memakai aturan yang sama.
 */

import type {
  PaymentNotificationType,
  PaymentStatus,
  TagihanStatus,
} from './status-map';

export interface TagihanRecord {
  id: string;
  sesiId: string;
  praktikanId: string;
  kelasId: string;
  kelasNama?: string;
  sesiLabel?: string;
  praktikanNama?: string;
  praktikanNim?: string;
  nominal: number;
  status: TagihanStatus;
  orderIdTerakhir?: string | null;
  tanggalTagihan?: string;
}

export interface PembayaranRecord {
  orderId: string;
  tagihanId: string;
  sesiId: string;
  kelasId: string;
  kelasNama?: string;
  sesiLabel?: string;
  praktikanId: string;
  praktikanNama?: string;
  praktikanNim?: string;
  nominal: number;
  status: PaymentStatus;
  metodePembayaran?: string | null;
  snapToken?: string | null;
  redirectUrl?: string | null;
  tanggalTagihan?: string;
  waktuTransaksi?: Date | null;
  dibuatPada?: Date | null;
  diperbaruiPada?: Date | null;
}

export interface PaymentNotification {
  tipe: PaymentNotificationType;
  judul: string;
  pesan: string;
  sesiId: string;
  kelasId?: string;
  tagihanId: string;
  orderId: string;
  targetUid: string;
  dibuatPada: Date;
}

export interface CreatePendingPaymentInput {
  orderId: string;
  tagihan: TagihanRecord;
  snapToken: string;
  redirectUrl: string;
  now: Date;
}

export interface PaymentStatusUpdate {
  paymentStatus: PaymentStatus;
  tagihanStatus: TagihanStatus;
  metodePembayaran?: string | null;
  waktuTransaksi?: Date | null;
  notification?: PaymentNotification | null;
  now: Date;
}

export interface ApplyStatusResult {
  payment: PembayaranRecord;
  tagihan: TagihanRecord | null;
  changed: boolean;
  notification?: PaymentNotification | null;
}

export interface PaymentStore {
  getTagihan(tagihanId: string): Promise<TagihanRecord | null>;
  getPembayaran(orderId: string): Promise<PembayaranRecord | null>;
  /** Simpan `pembayaran` + update `tagihan` secara atomik. */
  createPendingPayment(
    input: CreatePendingPaymentInput
  ): Promise<{ payment: PembayaranRecord; tagihan: TagihanRecord }>;
  /** Terapkan status baru secara atomik; `null` bila order tidak ada. */
  applyStatus(
    orderId: string,
    update: PaymentStatusUpdate
  ): Promise<ApplyStatusResult | null>;
}

/**
 * Menghitung perubahan status dengan aturan idempotensi:
 * - `success` tidak pernah diturunkan menjadi `pending`/`failed`.
 * - Status yang sama tidak menulis ulang data / notifikasi.
 * - Tagihan `lunas` tidak diturunkan oleh status selain `success`.
 * - Notifikasi hanya dibuat saat ada transisi status.
 */
export function applyStatusTransition(
  payment: PembayaranRecord,
  tagihan: TagihanRecord | null,
  update: PaymentStatusUpdate
): ApplyStatusResult {
  if (payment.status === 'success') {
    return { payment, tagihan, changed: false };
  }
  if (payment.status === update.paymentStatus) {
    return { payment, tagihan, changed: false };
  }

  const nextPayment: PembayaranRecord = {
    ...payment,
    status: update.paymentStatus,
    diperbaruiPada: update.now,
  };

  if (update.metodePembayaran !== undefined) {
    nextPayment.metodePembayaran = update.metodePembayaran;
  }
  if (update.paymentStatus === 'success' && update.waktuTransaksi !== undefined) {
    nextPayment.waktuTransaksi = update.waktuTransaksi;
  }

  let nextTagihan = tagihan;
  if (tagihan) {
    const keepLunas =
      tagihan.status === 'lunas' && update.paymentStatus !== 'success';
    nextTagihan = {
      ...tagihan,
      status: keepLunas ? 'lunas' : update.tagihanStatus,
    };
  }

  return {
    payment: nextPayment,
    tagihan: nextTagihan,
    changed: true,
    notification: update.notification ?? null,
  };
}
