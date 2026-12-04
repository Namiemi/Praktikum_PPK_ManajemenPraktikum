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
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from '@react-native-firebase/firestore';

import { auth, db } from '@/lib/firebase';
import {
  asDate,
  asNumber,
  asOptionalString,
  asRecord,
  asString,
  type DocRecord,
  fetchQueryPage,
  type FirestoreCursor,
  type FirestorePage,
} from './firestore-helpers';
import {
  StatusPembayaran,
  StatusTagihan,
  TransaksiPembayaran,
} from '@/types';

/** Batas waktu request ke backend pembayaran. */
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

function mapDocToPembayaran(id: string, data: DocRecord): TransaksiPembayaran {
  return {
    id,
    orderId: asString(data.orderId, id),
    tagihanId: asString(data.tagihanId),
    sesiId: asString(data.sesiId),
    kelasId: asString(data.kelasId),
    kelasNama: asString(data.kelasNama),
    sesiLabel: asString(data.sesiLabel),
    praktikanId: asString(data.praktikanId),
    praktikanNama: asString(data.praktikanNama),
    praktikanNim: asString(data.praktikanNim),
    nominal: asNumber(data.nominal),
    status: (asString(data.status, 'pending') as StatusPembayaran) || 'pending',
    metodePembayaran: typeof data.metodePembayaran === 'string' ? data.metodePembayaran : null,
    snapToken: typeof data.snapToken === 'string' ? data.snapToken : null,
    redirectUrl: typeof data.redirectUrl === 'string' ? data.redirectUrl : null,
    tanggalTagihan: asOptionalString(data.tanggalTagihan),
    waktuTransaksi: asDate(data.waktuTransaksi),
    dibuatPada: asDate(data.dibuatPada),
    diperbaruiPada: asDate(data.diperbaruiPada),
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
      snapshot.forEach((docSnap) =>
        list.push(mapDocToPembayaran(docSnap.id, asRecord(docSnap.data())))
      );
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
 * Berlangganan transaksi pembayaran terbaru (Aslab, FR-51, dibatasi `limitCount`).
 */
export function subscribeSemuaPembayaran(
  callback: (list: TransaksiPembayaran[]) => void,
  onError?: (err: unknown) => void,
  limitCount = 100
): () => void {
  const q = query(
    collection(db, 'pembayaran'),
    orderBy('dibuatPada', 'desc'),
    limit(Math.max(1, Math.trunc(limitCount)))
  );
  return subscribePembayaranQuery(q, callback, onError);
}

/**
 * Mengambil halaman transaksi pembayaran lebih lama secara on-demand.
 */
export async function fetchPembayaranPage(params?: {
  limitCount?: number;
  cursor?: FirestoreCursor | null;
}): Promise<FirestorePage<TransaksiPembayaran>> {
  const limitCount = params?.limitCount ?? 50;
  const cursor = params?.cursor ?? null;
  const baseQuery = query(
    collection(db, 'pembayaran'),
    orderBy('dibuatPada', 'desc')
  );
  return fetchQueryPage(baseQuery, limitCount, cursor, mapDocToPembayaran);
}
