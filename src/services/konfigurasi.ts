/**
 * @file konfigurasi.ts
 * @description Service pengelolaan konfigurasi denda global (`konfigurasi/denda`).
 */

import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from '@react-native-firebase/firestore';

import { db } from '@/lib/firebase';
import {
  GRACE_PERIOD_MENIT_DEFAULT,
  KonfigurasiDenda,
  NOMINAL_DENDA_DEFAULT,
} from '@/types';
import { asDate, asNumber, asRecord } from './firestore-helpers';

const KONFIGURASI_DENDA_REF = () => doc(db, 'konfigurasi', 'denda');

export const KONFIGURASI_DENDA_DEFAULT: KonfigurasiDenda = {
  nominalDenda: NOMINAL_DENDA_DEFAULT,
  gracePeriodMenit: GRACE_PERIOD_MENIT_DEFAULT,
};

function mapDocToKonfigurasi(data: unknown): KonfigurasiDenda {
  const record = asRecord(data);
  const nominal = asNumber(record.nominalDenda, NOMINAL_DENDA_DEFAULT);
  const grace = asNumber(record.gracePeriodMenit, GRACE_PERIOD_MENIT_DEFAULT);
  return {
    nominalDenda: nominal >= 0 ? nominal : NOMINAL_DENDA_DEFAULT,
    gracePeriodMenit: grace >= 0 ? grace : GRACE_PERIOD_MENIT_DEFAULT,
    diperbaruiPada: asDate(record.diperbaruiPada),
  };
}

/**
 * Berlangganan konfigurasi denda global (`konfigurasi/denda`).
 */
export function subscribeKonfigurasiDenda(
  callback: (config: KonfigurasiDenda) => void,
  onError?: (err: unknown) => void
): () => void {
  return onSnapshot(
    KONFIGURASI_DENDA_REF(),
    (snap) => {
      if (!snap.exists()) {
        callback(KONFIGURASI_DENDA_DEFAULT);
        return;
      }
      callback(mapDocToKonfigurasi(snap.data()));
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Mengambil konfigurasi denda global terbaru langsung dari Firestore (untuk `bukaSesi` & `catatPresensi`).
 */
export async function getKonfigurasiDenda(): Promise<KonfigurasiDenda> {
  const snap = await getDoc(KONFIGURASI_DENDA_REF());
  if (!snap.exists()) {
    return KONFIGURASI_DENDA_DEFAULT;
  }
  return mapDocToKonfigurasi(snap.data());
}

/**
 * Menyimpan pengaturan global nominal denda & grace period (khusus Aslab).
 */
export async function simpanKonfigurasiDenda(input: {
  nominalDenda: number;
  gracePeriodMenit: number;
}): Promise<void> {
  if (!Number.isFinite(input.nominalDenda) || input.nominalDenda < 0) {
    throw new Error('Nominal denda harus berupa angka rupiah ≥ 0.');
  }
  if (!Number.isFinite(input.gracePeriodMenit) || input.gracePeriodMenit < 0) {
    throw new Error('Grace period harus berupa angka menit ≥ 0.');
  }

  await setDoc(KONFIGURASI_DENDA_REF(), {
    nominalDenda: Math.trunc(input.nominalDenda),
    gracePeriodMenit: Math.trunc(input.gracePeriodMenit),
    diperbaruiPada: serverTimestamp(),
  });
}
