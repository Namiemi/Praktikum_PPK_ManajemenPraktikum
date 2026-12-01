/**
 * @file pembayaran.ts
 * @description Service pembayaran denda lewat backend Midtrans Snap (FR-42, FR-45, FR-55).
 *
 * Klien TIDAK pernah memanggil Midtrans langsung dan tidak pernah menulis koleksi
 * `pembayaran`. Semua status (`pending`/`success`/`failed`) berasal dari backend
 * yang memverifikasi webhook Midtrans.
 */

import {
  collection,
  onSnapshot,
  query,
  where,
} from '@react-native-firebase/firestore';

import { auth, db } from '@/lib/firebase';
import {
  StatusPembayaran,
  StatusTagihan,
  TransaksiPembayaran,
} from '@/types';

/** Batas nilai `in` Firestore. */
const BATAS_QUERY_IN = 10;
const TIMEOUT_MS = 20_000;

/** Respons `POST /api/payments/create`. */
export interface BuatPembayaranResult {
  orderId: string;
  snapToken: string;
  redirectUrl: string;
}

/** Respons `GET /api/payments/:orderId/status`. */
export interface StatusPembayaranResult {
  orderId: string;
  status: StatusPembayaran;
  tagihanId?: string;
  tagihanStatus?: StatusTagihan;
  nominal?: number;
  metodePembayaran?: string | null;
  waktuTransaksi?: string | null;
}

/** Respons `POST /api/payments/:orderId/cancel`. */
export interface BatalkanPembayaranResult {
  orderId: string;
  status: StatusPembayaran;
  tagihanId?: string;
  tagihanStatus?: StatusTagihan;
}

function ambilBaseUrl(): string {
  const baseUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error(
      'URL backend pembayaran (EXPO_PUBLIC_API_URL) belum dikonfigurasi. Hubungi admin.'
    );
  }
  return baseUrl;
}

async function ambilIdToken(): Promise<string> {
  const pengguna = auth.currentUser;
  if (!pengguna) {
    throw new Error('Sesi login tidak ditemukan. Silakan login ulang.');
  }
  return pengguna.getIdToken();
}

function pesanDariStatus(status: number, pesanServer?: string): string {
  if (pesanServer) return pesanServer;
  switch (status) {
    case 400:
      return 'Permintaan pembayaran tidak valid.';
    case 401:
      return 'Sesi login kedaluwarsa. Silakan login ulang.';
    case 403:
      return 'Anda tidak berhak memproses pembayaran tagihan ini.';
    case 404:
      return 'Tagihan atau transaksi pembayaran tidak ditemukan.';
    case 409:
      return 'Tagihan ini sudah lunas atau masih memiliki transaksi aktif.';
    default:
      return `Server pembayaran gagal memproses permintaan (HTTP ${status}).`;
  }
}

async function minta<T>(path: string, init: RequestInit = {}): Promise<T> {
  const idToken = await ambilIdToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${ambilBaseUrl()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
        ...(init.headers ?? {}),
      },
    });
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error('Server pembayaran tidak merespons. Silakan coba lagi.');
    }
    throw new Error(
      'Tidak dapat terhubung ke server pembayaran. Periksa koneksi internet Anda lalu coba lagi.'
    );
  } finally {
    clearTimeout(timer);
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const pesanServer =
      body && typeof body === 'object' && typeof (body as { message?: unknown }).message === 'string'
        ? (body as { message: string }).message
        : undefined;
    throw new Error(pesanDariStatus(response.status, pesanServer));
  }

  if (!body || typeof body !== 'object') {
    throw new Error('Respons server pembayaran tidak valid.');
  }
  return body as T;
}

function validasiBuatPembayaran(body: BuatPembayaranResult): BuatPembayaranResult {
  if (
    typeof body.orderId !== 'string' ||
    typeof body.snapToken !== 'string' ||
    typeof body.redirectUrl !== 'string'
  ) {
    throw new Error('Respons pembuatan transaksi tidak lengkap. Coba lagi.');
  }
  return body;
}

/**
 * Membuat transaksi Midtrans Snap untuk sebuah tagihan lewat backend.
 * Backend mencegah order ganda dan mengambil nominal dari Firestore.
 */
export async function createPayment(
  tagihanId: string
): Promise<BuatPembayaranResult> {
  const body = await minta<BuatPembayaranResult>('/api/payments/create', {
    method: 'POST',
    body: JSON.stringify({ tagihanId }),
  });
  return validasiBuatPembayaran(body);
}

/**
 * Meminta backend menyinkronkan status transaksi langsung ke Midtrans Status API.
 */
export async function getPaymentStatus(
  orderId: string
): Promise<StatusPembayaranResult> {
  return minta<StatusPembayaranResult>(
    `/api/payments/${encodeURIComponent(orderId)}/status`,
    { method: 'GET' }
  );
}

/**
 * Membatalkan transaksi `pending` agar praktikan dapat membuat order baru.
 */
export async function cancelPayment(
  orderId: string
): Promise<BatalkanPembayaranResult> {
  return minta<BatalkanPembayaranResult>(
    `/api/payments/${encodeURIComponent(orderId)}/cancel`,
    { method: 'POST' }
  );
}

function keTanggal(nilai: unknown): Date | undefined {
  return nilai && typeof (nilai as { toDate?: unknown }).toDate === 'function'
    ? (nilai as { toDate: () => Date }).toDate()
    : undefined;
}

function mapDocToPembayaran(id: string, data: any): TransaksiPembayaran {
  return {
    id,
    orderId: data.orderId ?? id,
    tagihanId: data.tagihanId ?? '',
    sesiId: data.sesiId ?? '',
    labId: data.labId ?? '',
    sesiLabel: data.sesiLabel ?? '',
    praktikanId: data.praktikanId ?? '',
    praktikanNama: data.praktikanNama ?? '',
    praktikanNim: data.praktikanNim ?? '',
    nominal: Number(data.nominal) || 0,
    status: (data.status as StatusPembayaran) || 'pending',
    metodePembayaran: data.metodePembayaran ?? null,
    snapToken: data.snapToken ?? null,
    redirectUrl: data.redirectUrl ?? null,
    tanggalTagihan: data.tanggalTagihan ?? undefined,
    waktuTransaksi: keTanggal(data.waktuTransaksi),
    diperbaruiPada: keTanggal(data.diperbaruiPada),
  };
}

function urutkanTransaksi(list: TransaksiPembayaran[]): TransaksiPembayaran[] {
  return list.sort(
    (a, b) =>
      (b.waktuTransaksi?.getTime() ?? b.diperbaruiPada?.getTime() ?? 0) -
      (a.waktuTransaksi?.getTime() ?? a.diperbaruiPada?.getTime() ?? 0)
  );
}

function subscribePembayaranQuery(
  q: ReturnType<typeof query>,
  callback: (list: TransaksiPembayaran[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    q,
    (snapshot) => {
      const list: TransaksiPembayaran[] = [];
      snapshot.forEach((d) => list.push(mapDocToPembayaran(d.id, d.data())));
      callback(urutkanTransaksi(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan riwayat pembayaran milik satu praktikan (FR-56).
 */
export function subscribePembayaranByPraktikan(
  praktikanId: string,
  callback: (list: TransaksiPembayaran[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribePembayaranQuery(
    query(collection(db, 'pembayaran'), where('praktikanId', '==', praktikanId)),
    callback,
    onError
  );
}

/**
 * Berlangganan seluruh transaksi pembayaran (Aslab, FR-51).
 */
export function subscribeSemuaPembayaran(
  callback: (list: TransaksiPembayaran[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribePembayaranQuery(
    query(collection(db, 'pembayaran')),
    callback,
    onError
  );
}

/**
 * Berlangganan transaksi pembayaran laboratorium-laboratorium Asprak.
 */
export function subscribePembayaranByLabIds(
  labIds: readonly string[],
  callback: (list: TransaksiPembayaran[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (labIds.length === 0) {
    callback([]);
    return () => {};
  }

  if (labIds.length > BATAS_QUERY_IN) {
    return subscribeSemuaPembayaran(
      (list) => callback(list.filter((p) => labIds.includes(p.labId))),
      onError
    );
  }

  return subscribePembayaranQuery(
    query(collection(db, 'pembayaran'), where('labId', 'in', [...labIds])),
    callback,
    onError
  );
}
