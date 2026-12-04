/**
 * @file izin.ts
 * @description Service pengajuan izin praktikan dan persetujuan izin oleh Asprak v2.
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { HasilAI, Izin, SesiPraktikum, StatusAI, StatusIzin, User } from '@/types';
import {
  asDate,
  asOptionalString,
  asRecord,
  asString,
  chunkItems,
  type DocRecord,
  subscribeChunkedQueries,
} from './firestore-helpers';

// Batasi `in` pada `izin` ke 10 agar evaluasi rules `isKelasAsprak()` tetap aman.
const BATAS_QUERY_IN_RULES = 10;

function mapDocToIzin(id: string, data: DocRecord): Izin {
  return {
    id,
    sesiId: asString(data.sesiId),
    kelasId: asString(data.kelasId),
    kelasNama: asString(data.kelasNama),
    praktikanId: asString(data.praktikanId),
    praktikanNama: asString(data.praktikanNama),
    praktikanNim: asString(data.praktikanNim),
    sesiLabel: asString(data.sesiLabel),
    alasan: asString(data.alasan),
    kategoriAI: typeof data.kategoriAI === 'string' ? data.kategoriAI : null,
    skorAI: typeof data.skorAI === 'number' ? data.skorAI : null,
    statusAI: (asString(data.statusAI, 'gagal') as StatusAI) || 'gagal',
    status: (asString(data.status, 'menunggu') as StatusIzin) || 'menunggu',
    catatanAsprak: asOptionalString(data.catatanAsprak),
    diajukanPada: asDate(data.diajukanPada),
    diputuskanOleh: asOptionalString(data.diputuskanOleh),
    diputuskanPada: asDate(data.diputuskanPada),
  };
}

function urutkanIzinTerbaru(list: Izin[]): Izin[] {
  return list.sort(
    (a, b) =>
      (b.diajukanPada?.getTime() ?? 0) - (a.diajukanPada?.getTime() ?? 0)
  );
}

function subscribeIzinQuery(
  q: ReturnType<typeof query>,
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Izin[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapDocToIzin(docSnap.id, asRecord(docSnap.data())));
      });
      callback(urutkanIzinTerbaru(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan seluruh izin yang diajukan oleh seorang praktikan.
 */
export function subscribeIzinPraktikan(
  uid: string,
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeIzinQuery(
    query(collection(db, 'izin'), where('praktikanId', '==', uid)),
    callback,
    onError
  );
}

/**
 * Berlangganan seluruh izin (Aslab shared admin).
 */
export function subscribeSemuaIzin(
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeIzinQuery(query(collection(db, 'izin')), callback, onError);
}

/**
 * Berlangganan izin pada kelas-kelas yang diampu Asprak.
 */
export function subscribeIzinByKelasIds(
  kelasIds: readonly string[],
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const chunks = chunkItems(kelasIds, BATAS_QUERY_IN_RULES);
  if (chunks.length === 0) {
    callback([]);
    return () => {};
  }

  const queries = chunks.map((chunk) =>
    query(collection(db, 'izin'), where('kelasId', 'in', chunk))
  );
  return subscribeChunkedQueries(
    queries,
    mapDocToIzin,
    urutkanIzinTerbaru,
    callback,
    onError
  );
}

/**
 * Mengajukan izin praktikan untuk suatu sesi praktikum (`izin/{sesiId}_{uid}`).
 */
export async function ajukanIzin(
  sesi: SesiPraktikum,
  user: User,
  alasan: string,
  hasilAI?: HasilAI
): Promise<Izin> {
  const id = `${sesi.id}_${user.id}`;
  const sesiLabel = `${sesi.kelasNama} · Pertemuan ${sesi.pertemuan}`;

  await setDoc(doc(db, 'izin', id), {
    sesiId: sesi.id,
    kelasId: sesi.kelasId,
    kelasNama: sesi.kelasNama,
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    sesiLabel,
    alasan: alasan.trim(),
    kategoriAI: hasilAI?.kategoriAI ?? null,
    skorAI: hasilAI?.skorAI ?? null,
    statusAI: hasilAI?.statusAI ?? 'gagal',
    status: 'menunggu',
    diajukanPada: serverTimestamp(),
  });

  return {
    id,
    sesiId: sesi.id,
    kelasId: sesi.kelasId,
    kelasNama: sesi.kelasNama,
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    sesiLabel,
    alasan: alasan.trim(),
    kategoriAI: hasilAI?.kategoriAI ?? null,
    skorAI: hasilAI?.skorAI ?? null,
    statusAI: hasilAI?.statusAI ?? 'gagal',
    status: 'menunggu',
    diajukanPada: new Date(),
  };
}

/**
 * Memutuskan status pengajuan izin (Diterima / Ditolak) oleh Asprak.
 */
export async function putuskanIzin(
  izinId: string,
  keputusan: 'diterima' | 'ditolak',
  asprakId: string,
  catatan?: string
): Promise<void> {
  const ref = doc(db, 'izin', izinId);

  if (keputusan === 'diterima') {
    const izinSnap = await getDoc(ref);
    if (!izinSnap.exists()) {
      throw new Error('Data pengajuan izin tidak ditemukan.');
    }
    const data = asRecord(izinSnap.data());
    const sesiId = asOptionalString(data.sesiId);
    const praktikanId = asOptionalString(data.praktikanId);
    if (sesiId && praktikanId) {
      const presensiSnap = await getDoc(
        doc(db, 'sesi', sesiId, 'presensi', praktikanId)
      );
      if (presensiSnap.exists()) {
        throw new Error(
          'Izin tidak dapat diterima karena praktikan sudah tercatat presensi pada sesi ini.'
        );
      }
    }
  }

  await updateDoc(ref, {
    status: keputusan,
    catatanAsprak: catatan ? catatan.trim() : null,
    diputuskanOleh: asprakId,
    diputuskanPada: serverTimestamp(),
  });
}
