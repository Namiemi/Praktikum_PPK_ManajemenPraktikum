/**
 * @file use-sesi-detail-listeners.ts
 * @description Listener on-demand untuk detail sesi (`kodePresensi` dan `presensi`),
 * menggantikan N+1 listener global saat membuka aplikasi.
 */

import { useEffect, useState } from 'react';

import {
  subscribeKode,
  subscribePresensiSaya,
  subscribePresensiSesi,
} from '@/services';
import type { Presensi, SesiPraktikum, User } from '@/types';

interface KeyedKode {
  sesiId: string;
  kode: string | null;
}

interface KeyedPresensiList {
  sesiId: string;
  items: Presensi[];
}

export interface SesiDetailListenersResult {
  kodePresensi: string | undefined;
  daftarPresensi: Presensi[];
  presensiSaya: Presensi | undefined;
}

export function useSesiDetailListeners(
  sesi: SesiPraktikum | undefined,
  currentUser: User | null
): SesiDetailListenersResult {
  const [kodeState, setKodeState] = useState<KeyedKode | null>(null);
  const [presensiState, setPresensiState] = useState<KeyedPresensiList | null>(
    null
  );

  const sesiId = sesi?.id;
  const status = sesi?.status;
  const uid = currentUser?.id;
  const peran = currentUser?.peran;

  useEffect(() => {
    if (!sesiId || !uid || !peran || status === 'BELUM_DIBUKA') {
      return;
    }

    const unsubs: (() => void)[] = [];

    if (peran === 'asprak' && status === 'DIBUKA') {
      unsubs.push(
        subscribeKode(sesiId, (kode) => {
          setKodeState({ sesiId, kode });
        })
      );
    }

    if (peran === 'asprak' || peran === 'aslab') {
      unsubs.push(
        subscribePresensiSesi(sesiId, (items) => {
          setPresensiState({ sesiId, items });
        })
      );
    } else if (peran === 'praktikan') {
      unsubs.push(
        subscribePresensiSaya(sesiId, uid, (p) => {
          setPresensiState({ sesiId, items: p ? [p] : [] });
        })
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [sesiId, status, uid, peran]);

  // ponytail: derived state scoped by sesiId — tanpa sinkronisasi useEffect.
  const aktifKode =
    sesiId && status === 'DIBUKA' && kodeState?.sesiId === sesiId
      ? (kodeState.kode ?? undefined)
      : undefined;

  const daftarPresensi =
    sesiId && status !== 'BELUM_DIBUKA' && presensiState?.sesiId === sesiId
      ? presensiState.items
      : [];

  const presensiSaya =
    uid ? daftarPresensi.find((p) => p.praktikanId === uid) : undefined;

  return {
    kodePresensi: aktifKode ?? sesi?.kodePresensi,
    daftarPresensi,
    presensiSaya,
  };
}
