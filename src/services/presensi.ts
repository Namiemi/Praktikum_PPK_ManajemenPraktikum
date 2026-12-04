/**
 * @file presensi.ts
 * @description Service pencatatan kehadiran praktikan, validasi keterlambatan, dan
 * pembuatan tagihan denda atomik v2.
 */

import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import { Presensi, SesiPraktikum, User } from '@/types';
import { getFormattedTime } from '@/utils';
import { isPermissionDenied } from '@/utils/errors';
import { evaluasiKeterlambatanDariSnapshot } from '@/utils/keterlambatan';
import { buatIdTagihan, payloadTagihanDenda } from './denda';
import { asDate, asNumber, asRecord, asString, type DocRecord } from './firestore-helpers';
import { getKonfigurasiDenda } from './konfigurasi';
import { payloadNotifikasi } from './notification';

function mapDocToPresensi(sesiId: string, id: string, data: DocRecord): Presensi {
  const date = asDate(data.waktu) ?? new Date();

  return {
    id,
    sesiId,
    praktikanId: asString(data.praktikanId, id),
    praktikanNama: asString(data.praktikanNama),
    praktikanNim: asString(data.praktikanNim),
    waktuPresensi: getFormattedTime(date),
    waktuAt: date,
    latitude: typeof data.latitude === 'number' ? data.latitude : null,
    longitude: typeof data.longitude === 'number' ? data.longitude : null,
    jarakMeter: typeof data.jarakMeter === 'number' ? data.jarakMeter : null,
    dalamRadius: typeof data.dalamRadius === 'boolean' ? data.dalamRadius : null,
    kode: typeof data.kode === 'string' ? data.kode : undefined,
    terlambat: typeof data.terlambat === 'boolean' ? data.terlambat : undefined,
    menitTerlambat:
      typeof data.menitTerlambat === 'number' ? asNumber(data.menitTerlambat) : undefined,
    acuanMulai: asDate(data.acuanMulai),
    batasToleransi: asDate(data.batasToleransi),
  };
}

/**
 * Berlangganan seluruh riwayat presensi pada satu sesi praktikum.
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
      snapshot.forEach((docSnap) => {
        list.push(mapDocToPresensi(sesiId, docSnap.id, asRecord(docSnap.data())));
      });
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
      if (snap.metadata.hasPendingWrites) {
        return;
      }
      if (!snap.exists()) {
        callback(null);
        return;
      }
      callback(mapDocToPresensi(sesiId, snap.id, asRecord(snap.data())));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan seluruh presensi milik satu praktikan lintas sesi lewat 1 query collectionGroup,
 * menggantikan N listener subcollection per sesi.
 */
export function subscribePresensiPraktikan(
  uid: string,
  callback: (presensiList: Presensi[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collectionGroup(db, 'presensi'),
    where('praktikanId', '==', uid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: Presensi[] = [];
      snapshot.forEach((docSnap) => {
        const sesiId = docSnap.ref.parent.parent?.id ?? '';
        if (!sesiId) return;
        list.push(
          mapDocToPresensi(sesiId, docSnap.id, asRecord(docSnap.data()))
        );
      });
      list.sort(
        (a, b) => (b.waktuAt?.getTime() ?? 0) - (a.waktuAt?.getTime() ?? 0)
      );
      callback(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Fallback one-shot reader saat index `COLLECTION_GROUP` untuk `presensi.praktikanId`
 * belum dibuat di project Firebase, agar Praktikan tetap berjalan tanpa error.
 */
export async function fetchPresensiPraktikanBySesiIds(
  sesiIds: readonly string[],
  uid: string
): Promise<Presensi[]> {
  const uniqueIds = Array.from(new Set(sesiIds)).filter(Boolean).slice(-50);
  if (uniqueIds.length === 0) return [];

  const results = await Promise.allSettled(
    uniqueIds.map((sesiId) => getDoc(doc(db, 'sesi', sesiId, 'presensi', uid)))
  );

  const list: Presensi[] = [];
  results.forEach((res, idx) => {
    if (res.status !== 'fulfilled' || !res.value.exists()) return;
    list.push(
      mapDocToPresensi(
        uniqueIds[idx],
        res.value.id,
        asRecord(res.value.data())
      )
    );
  });
  list.sort((a, b) => (b.waktuAt?.getTime() ?? 0) - (a.waktuAt?.getTime() ?? 0));
  return list;
}

export interface InputCatatPresensi {
  sesi: SesiPraktikum;
  user: User;
  kode: string;
  latitude: number;
  longitude: number;
  jarakMeter: number;
  dalamRadius: boolean;
}

/**
 * Mencatat presensi praktikan beserta validasi keterlambatan dan tagihan denda atomik.
 * Nominal denda dibaca dari `konfigurasi/denda`; pengecekan konflik izin dilakukan
 * langsung oleh Security Rules (#1 fix tanpa pre-check `getDoc(izin)` redundant).
 */
export async function catatPresensi(
  input: InputCatatPresensi
): Promise<Presensi> {
  const { sesi, user, kode } = input;
  const presensiRef = doc(db, 'sesi', sesi.id, 'presensi', user.id);

  const existingDoc = await getDoc(presensiRef);
  if (existingDoc.exists()) {
    throw new Error('Anda sudah melakukan presensi pada sesi ini.');
  }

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

  const batch = writeBatch(db);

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

  if (hasilKeterlambatan.terlambat) {
    const { nominalDenda } = await getKonfigurasiDenda();
    const tagihanId = buatIdTagihan(sesi.id, user.id);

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

    batch.set(doc(collection(db, 'notifikasi')), {
      ...payloadNotifikasi({
        tipe: 'TAGIHAN_DENDA_BARU',
        judul: 'Tagihan Denda Keterlambatan',
        pesan: `Anda terlambat ${hasilKeterlambatan.menitTerlambat} menit pada ${sesi.kelasNama} Pertemuan ${sesi.pertemuan}. Denda Rp ${nominalDenda.toLocaleString('id-ID')}.`,
        sesiId: sesi.id,
        kelasId: sesi.kelasId,
        tagihanId,
        targetUid: user.id,
      }),
      dibuatPada: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    if (isPermissionDenied(err)) {
      throw new Error(
        'Presensi ditolak server. Pastikan tanggal dan jam perangkat diatur otomatis, kode benar, Anda berada dalam radius laboratorium, izin belum diterima, dan sesi masih dibuka.'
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
