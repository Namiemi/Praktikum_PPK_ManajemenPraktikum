/**
 * @file use-aslab-dashboard.ts
 * @description Hook SoC untuk Dashboard Keberlangsungan & Keuangan Laboratorium Aslab
 * dengan filter Hari / Minggu / Bulan (FR-51, SRS-61, SRS-62).
 */

import { useEffect, useMemo, useState } from 'react';

import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import {
  hitungDataDashboardAslab,
  type PeriodeDashboard,
} from '@/utils/aslab-dashboard';

export {
  dalamRentangPeriode,
  formatTanggalIsoLokal,
  hitungDataDashboardAslab,
  type ItemKeuanganDashboard,
  type PeriodeDashboard,
  type StatusLabItem,
} from '@/utils/aslab-dashboard';

export function useAslabDashboard() {
  const {
    currentUser,
    laboratoriumList,
    semuaSesiList,
    praktikanList,
    tagihanList,
    pembayaranList,
    loading,
    error,
    retry,
  } = usePraktikum();

  const [periode, setPeriode] = useState<PeriodeDashboard>('hari');
  const [sekarang, setSekarang] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setSekarang(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const ringkasan = useMemo(
    () =>
      hitungDataDashboardAslab({
        periode,
        laboratoriumList,
        semuaSesiList,
        praktikanList,
        tagihanList,
        pembayaranList,
        sekarang,
      }),
    [
      periode,
      laboratoriumList,
      semuaSesiList,
      praktikanList,
      tagihanList,
      pembayaranList,
      sekarang,
    ]
  );

  const jadwalPagination = usePagination(ringkasan.jadwalAktif);
  const riwayatKegiatanPagination = usePagination(ringkasan.riwayatKegiatan);
  const keuanganPagination = usePagination(ringkasan.riwayatKeuangan);

  return {
    currentUser,
    loading,
    error,
    retry,
    periode,
    setPeriode,
    laboratoriumList,
    ...ringkasan,
    jadwalPagination,
    riwayatKegiatanPagination,
    keuanganPagination,
  };
}
