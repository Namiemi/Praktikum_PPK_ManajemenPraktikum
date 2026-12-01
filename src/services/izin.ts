/**
 * @file izin.ts
 * @description Service pengajuan izin praktikan dan persetujuan izin oleh Asprak
 * (FR-17, FR-24, FR-28, FR-42).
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

/** Batas nilai `in` Firestore. */
const BATAS_QUERY_IN = 10;

function keTanggal(nilai: unknown): Date | undefined {
  return nilai && typeof (nilai as { toDate?: unknown }).toDate === 'function'
    ? (nilai as { toDate: () => Date }).toDate()
    : undefined;
}

function mapDocToIzin(id: string, data: any): Izin {
  const diajukanDate = keTanggal(data.diajukanPada);
  const diputuskanDate = keTanggal(data.diputuskanPada);
  const asprakId = data.asprakId ?? data.asistenId ?? '';

  return {
    id,
    sesiId: data.sesiId ?? '',
    praktikanId: data.praktikanId ?? '',
    praktikanNama: data.praktikanNama ?? '',
    praktikanNim: data.praktikanNim ?? '',
    kelasId: data.kelasId ?? undefined,
    labId: data.labId ?? undefined,
    asprakId: data.asprakId ?? undefined,
    asprakNama: data.asprakNama ?? undefined,
    // TODO FR-52: hapus alias legacy.
    asistenId: asprakId,
    sesiLabel: data.sesiLabel ?? '',
    alasan: data.alasan ?? '',
    kategoriAI: data.kategoriAI ?? null,
    skorAI: data.skorAI ?? null,
    statusAI: (data.statusAI as StatusAI) || 'gagal',
    status: (data.status as StatusIzin) || 'menunggu',
    catatanAsisten: data.catatanAsisten ?? undefined,
    diajukanPada: diajukanDate,
    diputuskanOleh: data.diputuskanOleh ?? undefined,
    diputuskanPada: diputuskanDate,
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
      snapshot.forEach((d) => list.push(mapDocToIzin(d.id, d.data())));
      callback(urutkanIzinTerbaru(list));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Berlangganan daftar seluruh izin yang diajukan oleh seorang praktikan.
 * Tetap tampil meski praktikan pindah lab karena di-query lewat `praktikanId`.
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
 * Berlangganan seluruh izin (Aslab shared admin, FR-51).
 */
export function subscribeSemuaIzin(
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeIzinQuery(query(collection(db, 'izin')), callback, onError);
}

/**
 * Berlangganan izin pada laboratorium-laboratorium Asprak (FR-42).
 * Guard `labIds` kosong tidak menyentuh Firestore.
 */
export function subscribeIzinByLabIds(
  labIds: readonly string[],
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (labIds.length === 0) {
    callback([]);
    return () => {};
  }

  if (labIds.length > BATAS_QUERY_IN) {
    return subscribeSemuaIzin(
      (list) => callback(list.filter((i) => i.labId && labIds.includes(i.labId))),
      onError
    );
  }

  return subscribeIzinQuery(
    query(collection(db, 'izin'), where('labId', 'in', [...labIds])),
    callback,
    onError
  );
}

/**
 * @deprecated Sprint 4 memakai `subscribeIzinByLabIds`.
 * TODO FR-52: hapus setelah layar asisten migrasi.
 */
export function subscribeIzinAsisten(
  asistenId: string,
  callback: (izinList: Izin[]) => void,
  onError?: (err: unknown) => void
): () => void {
  return subscribeIzinQuery(
    query(collection(db, 'izin'), where('asistenId', '==', asistenId)),
    callback,
    onError
  );
}

/**
 * Mengajukan izin praktikan untuk suatu sesi praktikum.
 * Dokumen disimpan dengan ID `{sesiId}_{praktikanId}` agar satu praktikan hanya
 * memiliki satu pengajuan izin per sesi.
 */
export async function ajukanIzin(
  sesi: SesiPraktikum,
  user: User,
  alasan: string,
  hasilAI?: HasilAI
): Promise<Izin> {
  const id = `${sesi.id}_${user.id}`;
  const sesiLabel = `${sesi.mataKuliah} · Pertemuan ${sesi.pertemuan}`;
  const asprakId = sesi.asprakId ?? sesi.asistenId;

  await setDoc(doc(db, 'izin', id), {
    sesiId: sesi.id,
    kelasId: sesi.kelasId,
    labId: sesi.labId ?? null,
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    asprakId,
    asprakNama: sesi.asprakNama ?? sesi.asistenNama,
    // TODO FR-52: hapus duplikasi field legacy.
    asistenId: asprakId,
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
    praktikanId: user.id,
    praktikanNama: user.nama,
    praktikanNim: user.nim,
    kelasId: sesi.kelasId,
    labId: sesi.labId ?? undefined,
    asprakId: sesi.asprakId ?? undefined,
    asprakNama: sesi.asprakNama ?? undefined,
    asistenId: asprakId,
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
 * Izin `diterima` ditolak bila praktikan sudah tercatat presensi pada sesi tersebut
 * (SRS edge case 5).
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
    const data = izinSnap.data() ?? {};
    const sesiId = data.sesiId as string | undefined;
    const praktikanId = data.praktikanId as string | undefined;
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
    catatanAsisten: catatan ? catatan.trim() : null,
    diputuskanOleh: asprakId,
    diputuskanPada: serverTimestamp(),
  });
}
