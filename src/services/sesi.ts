/**
 * @file sesi.ts
 * @description Service pengelolaan sesi praktikum, pembukaan/penutupan, dan kode presensi v2.
 */

import {
  addDoc,
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { SesiInput, SesiPraktikum, StatusSesi, User } from '@/types';
import { generateKodePresensi, getFormattedTime } from '@/utils';
import { hitungAcuanMulai } from '@/utils/keterlambatan';
import { validateDurasiSesi } from '@/utils/validation';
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
import { getKonfigurasiDenda } from './konfigurasi';

const BATAS_QUERY_IN = 30;
const SATU_MENIT_MS = 60 * 1000;

function mapDocToSesi(id: string, data: DocRecord): SesiPraktikum {
  const dibukaDate = asDate(data.dibukaPada);
  const ditutupDate = asDate(data.ditutupPada);

  return {
    id,
    pertemuan: asNumber(data.pertemuan, 1),
    topik: asString(data.topik),
    kelasId: asString(data.kelasId),
    kelasNama: asString(data.kelasNama),
    labId: asString(data.labId),
    labNama: asString(data.labNama),
    tanggal: asString(data.tanggal),
    jamMulai: asString(data.jamMulai),
    jamSelesai: asString(data.jamSelesai),
    catatan: asOptionalString(data.catatan),
    asprakId: asString(data.asprakId),
    asprakNama: asString(data.asprakNama),
    status: (asString(data.status, 'BELUM_DIBUKA') as StatusSesi) || 'BELUM_DIBUKA',
    dibukaPada: dibukaDate,
    ditutupPada: ditutupDate,
    jamBuka: dibukaDate ? getFormattedTime(dibukaDate) : undefined,
    jamTutup: ditutupDate ? getFormattedTime(ditutupDate) : undefined,
    acuanMulai: asDate(data.acuanMulai),
    batasToleransi: asDate(data.batasToleransi),
    dibuatPada: asDate(data.dibuatPada),
    totalPraktikan: 0,
  };
}

function urutkanSesi(list: SesiPraktikum[]): SesiPraktikum[] {
  return list.sort(
    (a, b) =>
      a.tanggal.localeCompare(b.tanggal) || a.jamMulai.localeCompare(b.jamMulai)
  );
}

/**
 * Berlangganan sesi berdasarkan daftar `kelasIds` milik Asprak atau Praktikan.
 * Di-chunk per 30 `kelasId` sesuai batas query `in` Firestore.
 */
export function subscribeSesiByKelasIds(
  kelasIds: readonly string[],
  callback: (sesiList: SesiPraktikum[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const chunks = chunkItems(kelasIds, BATAS_QUERY_IN);
  if (chunks.length === 0) {
    callback([]);
    return () => {};
  }

  const queries = chunks.map((chunk) =>
    query(collection(db, 'sesi'), where('kelasId', 'in', chunk))
  );
  return subscribeChunkedQueries(
    queries,
    mapDocToSesi,
    urutkanSesi,
    callback,
    onError
  );
}

/**
 * Berlangganan sesi aktif/terkini lintas kelas (peta aktivitas lab & dashboard Aslab).
 * Saat `mulaiTanggal` diberikan, hanya menyinkronkan sesi sejak tanggal tersebut agar
 * koleksi berjumlah besar tetap ringan.
 */
export function subscribeSemuaSesi(
  callback: (sesiList: SesiPraktikum[]) => void,
  onError?: (err: unknown) => void,
  mulaiTanggal?: string
): () => void {
  const q = mulaiTanggal
    ? query(
        collection(db, 'sesi'),
        where('tanggal', '>=', mulaiTanggal),
        orderBy('tanggal', 'asc')
      )
    : query(collection(db, 'sesi'), orderBy('tanggal', 'asc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SesiPraktikum[] = [];
      snapshot.forEach((docSnap) => {
        list.push(mapDocToSesi(docSnap.id, asRecord(docSnap.data())));
      });
      callback(urutkanSesi(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Mengambil halaman arsip sesi lebih lama dari `sebelumTanggal` secara on-demand.
 */
export async function fetchSesiArsipPage(params: {
  sebelumTanggal: string;
  limitCount?: number;
  cursor?: FirestoreCursor | null;
}): Promise<FirestorePage<SesiPraktikum>> {
  const { sebelumTanggal, limitCount = 30, cursor = null } = params;
  const baseQuery = query(
    collection(db, 'sesi'),
    where('tanggal', '<', sebelumTanggal),
    orderBy('tanggal', 'desc')
  );
  return fetchQueryPage(baseQuery, limitCount, cursor, mapDocToSesi);
}

/**
 * Berlangganan kode presensi sesi (khusus Asprak pengampu kelas).
 */
export function subscribeKode(
  sesiId: string,
  callback: (kode: string | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'sesi', sesiId, 'rahasia', 'kode'),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
        return;
      }
      const kode = asRecord(snap.data()).kode;
      callback(typeof kode === 'string' ? kode : null);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Menambah sesi praktikum baru (khusus Asprak anggota kelas).
 */
export async function tambahSesi(
  input: SesiInput,
  asprak: User
): Promise<string> {
  const errDurasi = validateDurasiSesi(input.jamMulai, input.jamSelesai);
  if (errDurasi) throw new Error(errDurasi);

  const docRef = await addDoc(collection(db, 'sesi'), {
    pertemuan: Number(input.pertemuan),
    topik: input.topik.trim(),
    kelasId: input.kelasId,
    kelasNama: input.kelasNama.trim(),
    labId: input.labId,
    labNama: input.labNama.trim(),
    tanggal: input.tanggal.trim(),
    jamMulai: input.jamMulai.trim(),
    jamSelesai: input.jamSelesai.trim(),
    catatan: input.catatan ? input.catatan.trim() : null,
    asprakId: asprak.id,
    asprakNama: asprak.nama,
    status: 'BELUM_DIBUKA',
    dibuatPada: serverTimestamp(),
  });
  return docRef.id;
}

/**
 * Mengubah rincian jadwal sesi praktikum (hanya selama `BELUM_DIBUKA`).
 */
export async function ubahSesi(
  sesiId: string,
  input: SesiInput
): Promise<void> {
  const errDurasi = validateDurasiSesi(input.jamMulai, input.jamSelesai);
  if (errDurasi) throw new Error(errDurasi);

  await updateDoc(doc(db, 'sesi', sesiId), {
    pertemuan: Number(input.pertemuan),
    topik: input.topik.trim(),
    kelasId: input.kelasId,
    kelasNama: input.kelasNama.trim(),
    labId: input.labId,
    labNama: input.labNama.trim(),
    tanggal: input.tanggal.trim(),
    jamMulai: input.jamMulai.trim(),
    jamSelesai: input.jamSelesai.trim(),
    catatan: input.catatan ? input.catatan.trim() : null,
  });
}

/**
 * Menghapus sesi yang belum pernah dibuka.
 */
export async function hapusSesi(sesiId: string): Promise<void> {
  const snap = await getDoc(doc(db, 'sesi', sesiId));
  if (!snap.exists()) {
    throw new Error('Sesi praktikum tidak ditemukan.');
  }
  const status = asOptionalString(asRecord(snap.data()).status) as StatusSesi | undefined;
  if (status && status !== 'BELUM_DIBUKA') {
    throw new Error('Sesi yang sudah dibuka atau ditutup tidak dapat dihapus.');
  }

  const batch = writeBatch(db);
  batch.delete(doc(db, 'sesi', sesiId, 'rahasia', 'kode'));
  batch.delete(doc(db, 'sesi', sesiId));
  await batch.commit();
}

/**
 * Membuka sesi praktikum: status DIBUKA, kode 4 digit, serta snapshot `batasToleransi`
 * dari `konfigurasi/denda.gracePeriodMenit`.
 */
export async function bukaSesi(sesiId: string): Promise<string> {
  const sesiSnap = await getDoc(doc(db, 'sesi', sesiId));
  if (!sesiSnap.exists()) {
    throw new Error('Sesi praktikum tidak ditemukan.');
  }

  const sesiData = asRecord(sesiSnap.data());
  const status = asOptionalString(sesiData.status) as StatusSesi | undefined;
  if (status && status !== 'BELUM_DIBUKA') {
    throw new Error('Sesi praktikum sudah dibuka atau ditutup.');
  }

  const { gracePeriodMenit } = await getKonfigurasiDenda();
  const sekarang = new Date();
  const acuanMulai = hitungAcuanMulai(
    asString(sesiData.tanggal),
    asString(sesiData.jamMulai),
    sekarang
  );
  const batasToleransi = new Date(
    acuanMulai.getTime() + gracePeriodMenit * SATU_MENIT_MS
  );

  const kode = generateKodePresensi();
  const batch = writeBatch(db);

  batch.update(doc(db, 'sesi', sesiId), {
    status: 'DIBUKA',
    dibukaPada: serverTimestamp(),
    acuanMulai: Timestamp.fromDate(acuanMulai),
    batasToleransi: Timestamp.fromDate(batasToleransi),
  });

  batch.set(doc(db, 'sesi', sesiId, 'rahasia', 'kode'), { kode });

  await batch.commit();
  return kode;
}

/**
 * Menutup sesi praktikum: status DITUTUP dan mencatat waktu ditutup.
 */
export async function tutupSesi(sesiId: string): Promise<void> {
  await updateDoc(doc(db, 'sesi', sesiId), {
    status: 'DITUTUP',
    ditutupPada: serverTimestamp(),
  });
}
