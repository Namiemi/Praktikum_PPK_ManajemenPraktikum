/**
 * @file status-map.ts
 * @description Pemetaan status Midtrans → status aplikasi (FR-45 §5.2).
 *
 * Satu sumber kebenaran untuk webhook DAN endpoint status.
 */

export type PaymentStatus = 'pending' | 'success' | 'failed';
export type TagihanStatus = 'belum_bayar' | 'pending' | 'lunas' | 'gagal';
export type PaymentNotificationType = 'PEMBAYARAN_BERHASIL' | 'PEMBAYARAN_GAGAL';

export interface StatusMapping {
  paymentStatus: PaymentStatus;
  tagihanStatus: TagihanStatus;
  notification: PaymentNotificationType | null;
}

const SUCCESS: StatusMapping = {
  paymentStatus: 'success',
  tagihanStatus: 'lunas',
  notification: 'PEMBAYARAN_BERHASIL',
};

const PENDING: StatusMapping = {
  paymentStatus: 'pending',
  tagihanStatus: 'pending',
  notification: null,
};

const FAILED: StatusMapping = {
  paymentStatus: 'failed',
  tagihanStatus: 'gagal',
  notification: 'PEMBAYARAN_GAGAL',
};

/**
 * Mengembalikan `null` bila status tidak dikenal (data tidak diubah).
 */
export function mapMidtransStatus(
  transactionStatus: string,
  fraudStatus?: string | null
): StatusMapping | null {
  switch (transactionStatus) {
    case 'settlement':
      return SUCCESS;
    case 'capture': {
      const fraud = (fraudStatus ?? '').toLowerCase();
      if (fraud === 'challenge') return PENDING;
      if (fraud === '' || fraud === 'accept') return SUCCESS;
      return PENDING;
    }
    case 'pending':
      return PENDING;
    case 'deny':
    case 'cancel':
    case 'expire':
    case 'failure':
      return FAILED;
    default:
      return null;
  }
}
