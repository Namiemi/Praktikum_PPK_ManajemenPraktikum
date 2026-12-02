/**
 * @file presensi.ts
 * @description Service pencatatan kehadiran praktikan, validasi keterlambatan, dan
 * pembuatan tagihan denda atomik (FR-17, FR-23, FR-26, FR-42, FR-54).
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import {
  Laboratorium,
  Presensi,
  SesiPraktikum,
  User,
} from '@/types';
import { getFormattedTime } from '@/utils';
import { isPermissionDenied } from '@/utils/errors';
import { evaluasiKeterlambatanDariSnapshot } from '@/utils/keterlambatan';
import { buatIdTagihan, payloadTagihanDenda } from './denda';
import { payloadNotifikasi } from './notification';

function keTanggal(nilai: unknown): Date | undefined {
  return nilai && typeof (nilai as { toDate?: unknown }).toDate === 'function'
    ? (nilai as { toDate: () => Date }).toDate()
    : undefined;
}

function mapDocToPresensi(sesiId: string, id: string, data: any): Presensi {
  const ts = data.waktu as Timestamp | undefined;
  const date = ts?.toDate ? ts.toDate() : new Date();

  return {
    id,
    sesiId,
    praktikanId: data.praktikanId ?? id,
    praktikanNama: data.praktikanNama ?? '',
    praktikanNim: data.praktikanNim ?? '',
    waktuPresensi: getFormattedTime(date),
    waktuAt: date,
    latitude: typeof data.latitude === 'number' ? data.latitude : null,
    longitude: typeof data.longitude === 'number' ? data.longitude : null,
    jarakMeter: typeof data.jarakMeter === 'number' ? data.jarakMeter : null,
    dalamRadius: typeof data.dalamRadius === 'boolean' ? data.dalamRadius : null,
    kode: data.kode ?? undefined,
    terlambat: typeof data.terlambat === 'boolean' ? data.terlambat : undefined,
    menitTerlambat:
      typeof data.menitTerlambat === 'number' ? data.menitTerlambat : undefined,
    acuanMulai: keTanggal(data.acuanMulai),
    batasToleransi: keTanggal(data.batasToleransi),
  };
}

/**
 * Berlangganan seluruh riwayat presensi pada satu sesi praktikum.
 * Diurutkan berdasarkan waktu kehadiran paling awal (untuk rekap Asprak).
 */
export function subscribePresensiSesi(
  sesiId: string,
  callback: (presensiList: Presensi[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'sesi', sesiId, 'presensi'),
    orderBy('waktu', 'asc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Presensi[] = [];
      snapshot.forEach((d) => list.push(mapDocToPresensi(sesiId, d.id, d.data())));
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan status presensi seorang praktikan pada sesi tertentu.
 */
export function subscribePresensiSaya(
  sesiId: string,
  uid: string,
  callback: (presensi: Presensi | null) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, 'sesi', sesiId, 'presensi', uid),
    { includeMetadataChanges: true },
    (snap) => {
      // Tulisan lokal yang belum dikonfirmasi server diabaikan.
      if (snap.metadata.hasPendingWrites) {
        return;
      }
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(mapDocToPresensi(sesiId, snap.id, snap.data()));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export interface InputCatatPresensi {
  sesi: SesiPraktikum;
  laboratorium: Laboratorium;
  user: User;
  kode: string;
  latitude: number;
  longitude: number;
  jarakMeter: number;
  dalamRadius: boolean;
}

/**
 * Mencatat presensi praktikan beserta validasi keterlambatan.
 *
 * Bila terlambat, presensi + `tagihan/{sesiId}_{uid}` + `notifikasi` ditulis dalam
 * SATU `writeBatch` atomik sehingga tidak pernah ada presensi tanpa tagihan atau
 * sebaliknya (FR-54, SRS edge case 2).
 */
export async function catatPresensi(
  input: InputCatatPresensi
): Promise<Presensi> {
  const { sesi, laboratorium, user, kode } = input;
  const presensiRef = doc(db, 'sesi', sesi.id, 'presensi', user.id);

  // 1. Validasi awal di klien sebelum request ke server
  const existingDoc = await getDoc(presensiRef);
  if (existingDoc.exists()) {
    throw new Error('Anda sudah melakukan presensi pada sesi ini.');
  }

  // 2. Tolak presensi bila izin sesi ini sudah diterima (SRS edge case 5)
  const izinSnap = await getDoc(doc(db, 'izin', `${sesi.id}_${user.id}`));
  if (izinSnap.exists() && izinSnap.data()?.status === 'diterima') {
    throw new Error(
      'Presensi ditolak: izin untuk sesi ini sudah diterima. Kehadiran dicatat sebagai izin (bebas denda).'
    );
  }

  // 3. Hitung keterlambatan dari snapshot sesi (`bukaSesi`), bukan grace lab
  // yang bisa berubah setelah sesi dibuka (FR-54, SRS-64, FR-46).
  const now = new Date();
  if (!sesi.acuanMulai || !sesi.batasToleransi) {
    throw new Error(
      'Sesi praktikum belum memiliki acuan keterlambatan. Minta Asprak membuka ulang sesi.'
    );
  }
  const hasilKeterlambatan = evaluasiKeterlambatanDariSnapshot(
    now,
    sesi.acuanMulai,
    sesi.batasToleransi
  );

  const nominalDenda =
    typeof laboratorium.nominalDenda === 'number'
      ? laboratorium.nominalDenda
      : 0;

  const batch = writeBatch(db);

  // 4. Dokumen presensi (ID = uid mencegah presensi ganda)
  batch.set(presensiRef, {
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    kode: kode.trim(),
    waktu: serverTimestamp(),
    latitude: input.latitude,
    longitude: input.longitude,
    jarakMeter: input.jarakMeter,
    dalamRadius: input.dalamRadius,
    terlambat: hasilKeterlambatan.terlambat,
    menitTerlambat: hasilKeterlambatan.menitTerlambat,
    acuanMulai: Timestamp.fromDate(hasilKeterlambatan.acuanMulai),
    batasToleransi: Timestamp.fromDate(hasilKeterlambatan.batasToleransi),
  });

  let tagihanId: string | undefined;

  // 5. Tagihan + notifikasi hanya saat terlambat
  if (hasilKeterlambatan.terlambat) {
    tagihanId = buatIdTagihan(sesi.id, user.id);
    batch.set(
      doc(db, 'tagihan', tagihanId),
      payloadTagihanDenda({
        sesi,
        user,
        presensi: {
          terlambat: hasilKeterlambatan.terlambat,
          menitTerlambat: hasilKeterlambatan.menitTerlambat,
        },
        nominal: nominalDenda,
      })
    );

    batch.set(
      doc(collection(db, 'notifikasi')),
      {
        ...payloadNotifikasi({
          tipe: 'TAGIHAN_DENDA_BARU',
          judul: 'Tagihan Denda Keterlambatan',
          pesan: `Anda terlambat ${hasilKeterlambatan.menitTerlambat} menit pada ${sesi.mataKuliah} Pertemuan ${sesi.pertemuan}. Denda Rp ${nominalDenda.toLocaleString('id-ID')}.`,
          sesiId: sesi.id,
          kelasId: sesi.kelasId,
          tagihanId,
          targetUid: user.id,
        }),
        dibuatPada: serverTimestamp(),
      }
    );
  }

  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionDenied(err)) {
      throw new Error(
        'Presensi ditolak server. Pastikan tanggal dan jam perangkat diatur otomatis, kode benar, Anda berada dalam radius laboratorium, dan sesi masih dibuka, lalu coba lagi.'
      );
    }
    throw err;
  }

  return {
    id: user.id,
    sesiId: sesi.id,
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    waktuPresensi: getFormattedTime(now),
    waktuAt: now,
    latitude: input.latitude,
    longitude: input.longitude,
    jarakMeter: input.jarakMeter,
    dalamRadius: input.dalamRadius,
    kode: kode.trim(),
    terlambat: hasilKeterlambatan.terlambat,
    menitTerlambat: hasilKeterlambatan.menitTerlambat,
    acuanMulai: hasilKeterlambatan.acuanMulai,
    batasToleransi: hasilKeterlambatan.batasToleransi,
  };
}
