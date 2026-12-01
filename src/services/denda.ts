/**
 * @file denda.ts
 * @description Service tagihan denda keterlambatan (FR-41, FR-42, FR-54, FR-55).
 *
 * Dokumen `tagihan/{sesiId}_{uid}` hanya boleh DIBUAT client dalam batch atomik
 * bersama presensi (status `belum_bayar`). Perubahan status berikutnya
 * (`pending`/`lunas`/`gagal`) adalah wewenang backend via Firebase Admin SDK.
 */

import {
  collection,
  onSnapshot,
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

/** Batas nilai `in` Firestore. */
const BATAS_QUERY_IN = 10;

/** ID deterministik tagihan: maksimal satu tagihan per sesi per praktikan. */
export function buatIdTagihan(sesiId: string, praktikanId: string): string {
  return `${sesiId}_${praktikanId}`;
}

function keTanggal(nilai: unknown): Date | undefined {
  return nilai && typeof (nilai as { toDate?: unknown }).toDate === 'function'
    ? (nilai as { toDate: () => Date }).toDate()
    : undefined;
}

function mapDocToTagihan(id: string, data: any): TagihanDenda {
  return {
    id,
    sesiId: data.sesiId ?? '',
    presensiId: data.presensiId ?? '',
    labId: data.labId ?? '',
    mataKuliah: data.mataKuliah ?? '',
    sesiLabel: data.sesiLabel ?? '',
    praktikanId: data.praktikanId ?? '',
    praktikanNama: data.praktikanNama ?? '',
    praktikanNim: data.praktikanNim ?? '',
    nominal: Number(data.nominal) || 0,
    menitTerlambat: Number(data.menitTerlambat) || 0,
    status: (data.status as StatusTagihan) || 'belum_bayar',
    orderIdTerakhir: data.orderIdTerakhir ?? null,
    tanggalTagihan: data.tanggalTagihan ?? undefined,
    dibayarPada: keTanggal(data.dibayarPada),
    dibuatPada: keTanggal(data.dibuatPada),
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
 * Payload dokumen tagihan untuk ditulis dalam `writeBatch` presensi (FR-54).
 * `nominal` wajib berasal dari `laboratorium.nominalDenda` yang sudah dibaca server.
 */
export function payloadTagihanDenda(params: {
  sesi: SesiPraktikum;
  user: User;
  presensi: Pick<Presensi, 'terlambat' | 'menitTerlambat'>;
  nominal: number;
}): Record<string, unknown> {
  const { sesi, user, presensi, nominal } = params;
  return {
    sesiId: sesi.id,
    presensiId: user.id,
    labId: sesi.labId ?? '',
    mataKuliah: sesi.mataKuliah,
    sesiLabel: `${sesi.mataKuliah} · Pertemuan ${sesi.pertemuan}`,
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

/**
 * Berlangganan tagihan milik satu praktikan.
 * Di-query lewat `praktikanId` agar tagihan lab lama tetap tampil setelah pindah lab.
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
 * Berlangganan seluruh tagihan (Aslab shared admin, FR-51).
 */
export function subscribeSemuaTagihan(
  callback: (tagihanList: TagihanDenda[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeTagihanQuery(query(collection(db, 'tagihan')), callback, onError);
}

/**
 * Berlangganan tagihan laboratorium-laboratorium Asprak.
 * Guard `labIds` kosong tidak menyentuh Firestore.
 */
export function subscribeTagihanByLabIds(
  labIds: readonly string[],
  callback: (tagihanList: TagihanDenda[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (labIds.length === 0) {
    callback([]);
    return () => {};
  }

  if (labIds.length > BATAS_QUERY_IN) {
    return subscribeSemuaTagihan(
      (list) => callback(list.filter((t) => labIds.includes(t.labId))),
      onError
    );
  }

  return subscribeTagihanQuery(
    query(collection(db, 'tagihan'), where('labId', 'in', [...labIds])),
    callback,
    onError
  );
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
      snapshot.forEach((d) => list.push(mapDocToTagihan(d.id, d.data())));
      callback(urutkanTerbaru(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}
