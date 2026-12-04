/**
 * @file denda.ts
 * @description Service tagihan denda keterlambatan v2 (`tagihan/{sesiId}_{uid}`).
 */

import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import {
  Presensi,
  SesiPraktikum,
  StatusTagihan,
  TagihanDenda,
  User,
} from '@/types';
import {
  asDate,
  asNumber,
  asOptionalString,
  asRecord,
  asString,
  chunkItems,
  type DocRecord,
  fetchQueryPage,
  type FirestoreCursor,
  type FirestorePage,
  subscribeChunkedQueries,
} from './firestore-helpers';

const BATAS_QUERY_IN_RULES = 10;

export function buatIdTagihan(sesiId: string, praktikanId: string): string {
  return `${sesiId}_${praktikanId}`;
}

function mapDocToTagihan(id: string, data: DocRecord): TagihanDenda {
  return {
    id,
    sesiId: asString(data.sesiId),
    presensiId: asString(data.presensiId),
    kelasId: asString(data.kelasId),
    kelasNama: asString(data.kelasNama),
    sesiLabel: asString(data.sesiLabel),
    praktikanId: asString(data.praktikanId),
    praktikanNama: asString(data.praktikanNama),
    praktikanNim: asString(data.praktikanNim),
    nominal: asNumber(data.nominal),
    menitTerlambat: asNumber(data.menitTerlambat),
    status: (asString(data.status, 'belum_bayar') as StatusTagihan) || 'belum_bayar',
    orderIdTerakhir: typeof data.orderIdTerakhir === 'string' ? data.orderIdTerakhir : null,
    tanggalTagihan: asOptionalString(data.tanggalTagihan),
    dibayarPada: asDate(data.dibayarPada),
    dibuatPada: asDate(data.dibuatPada),
  };
}

function urutkanTerbaru(list: TagihanDenda[]): TagihanDenda[] {
  return list.sort(
    (a, b) =>
      (b.dibuatPada?.getTime() ?? 0) - (a.dibuatPada?.getTime() ?? 0) ||
      (b.tanggalTagihan ?? '').localeCompare(a.tanggalTagihan ?? '')
  );
}

/**
 * Payload dokumen tagihan untuk ditulis dalam `writeBatch` presensi.
 * `nominal` berasal dari `konfigurasi/denda.nominalDenda`.
 */
export function payloadTagihanDenda(params: {
  sesi: SesiPraktikum;
  user: User;
  presensi: Pick<Presensi, 'terlambat' | 'menitTerlambat'>;
  nominal: number;
}): DocRecord {
  const { sesi, user, presensi, nominal } = params;
  return {
    sesiId: sesi.id,
    presensiId: user.id,
    kelasId: sesi.kelasId,
    kelasNama: sesi.kelasNama,
    sesiLabel: `${sesi.kelasNama} · Pertemuan ${sesi.pertemuan}`,
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    nominal: Math.max(0, Math.trunc(nominal)),
    menitTerlambat: Math.max(0, Math.trunc(presensi.menitTerlambat ?? 0)),
    status: 'belum_bayar',
    orderIdTerakhir: null,
    tanggalTagihan: sesi.tanggal,
    dibayarPada: null,
    dibuatPada: serverTimestamp(),
  };
}

function subscribeTagihanQuery(
  q: ReturnType<typeof query>,
  callback: (tagihanList: TagihanDenda[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    q,
    (snapshot) => {
      const list: TagihanDenda[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapDocToTagihan(docSnap.id, asRecord(docSnap.data())));
      });
      callback(urutkanTerbaru(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan tagihan milik satu praktikan.
 */
export function subscribeTagihanByPraktikan(
  praktikanId: string,
  callback: (tagihanList: TagihanDenda[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeTagihanQuery(
    query(collection(db, 'tagihan'), where('praktikanId', '==', praktikanId)),
    callback,
    onError
  );
}

/**
 * Berlangganan tagihan terbaru (Aslab shared admin, dibatasi `limitCount` untuk efisiensi).
 */
export function subscribeSemuaTagihan(
  callback: (tagihanList: TagihanDenda[]) => void,
  onError?: (err: unknown) => void,
  limitCount = 100
): () => void {
  const q = query(
    collection(db, 'tagihan'),
    orderBy('dibuatPada', 'desc'),
    limit(Math.max(1, Math.trunc(limitCount)))
  );
  return subscribeTagihanQuery(q, callback, onError);
}

/**
 * Mengambil halaman riwayat tagihan lebih lama secara on-demand.
 */
export async function fetchTagihanPage(params?: {
  limitCount?: number;
  cursor?: FirestoreCursor | null;
}): Promise<FirestorePage<TagihanDenda>> {
  const limitCount = params?.limitCount ?? 50;
  const cursor = params?.cursor ?? null;
  const baseQuery = query(
    collection(db, 'tagihan'),
    orderBy('dibuatPada', 'desc')
  );
  return fetchQueryPage(baseQuery, limitCount, cursor, mapDocToTagihan);
}

/**
 * Berlangganan tagihan berdasarkan `kelasIds` yang diampu Asprak.
 */
export function subscribeTagihanByKelasIds(
  kelasIds: readonly string[],
  callback: (tagihanList: TagihanDenda[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const chunks = chunkItems(kelasIds, BATAS_QUERY_IN_RULES);
  if (chunks.length === 0) {
    callback([]);
    return () => {};
  }

  const queries = chunks.map((chunk) =>
    query(collection(db, 'tagihan'), where('kelasId', 'in', chunk))
  );
  return subscribeChunkedQueries(
    queries,
    mapDocToTagihan,
    urutkanTerbaru,
    callback,
    onError
  );
}
