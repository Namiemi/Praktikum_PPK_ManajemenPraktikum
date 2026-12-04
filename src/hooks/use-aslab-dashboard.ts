/**
 * @file use-aslab-dashboard.ts
 * @description Hook SoC Dashboard Keberlangsungan & Keuangan Aslab v2.
 * Mendukung pencarian, filter status, dan pemuatan arsip Firestore bertahap (cursor pagination).
 */

import { useEffect, useMemo, useState } from 'react';

import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import {
  fetchPembayaranPage,
  fetchSesiArsipPage,
  fetchTagihanPage,
  type FirestoreCursor,
} from '@/services';
import type {
  SesiPraktikum,
  TagihanDenda,
  TransaksiPembayaran,
} from '@/types';
import {
  hitungDataDashboardAslab,
  type ItemKeuanganDashboard,
  type PeriodeDashboard,
  type StatusLabItem,
} from '@/utils/aslab-dashboard';
import { getErrorMessage } from '@/utils/errors';

export {
  dalamRentangPeriode,
  formatTanggalIsoLokal,
  hitungDataDashboardAslab,
  type ItemKeuanganDashboard,
  type PeriodeDashboard,
  type StatusLabItem,
} from '@/utils/aslab-dashboard';

export type DashboardTab = 'ruangan' | 'jadwal' | 'riwayat';
export type StatusLabFilter = 'semua' | StatusLabItem['status'];
export type StatusKeuanganFilter =
  | 'semua'
  | ItemKeuanganDashboard['status'];

const LIMIT_LIVE_KEUANGAN = 100;

export function useAslabDashboard() {
  const {
    currentUser,
    laboratoriumList,
    kelasList,
    kelasAnggotaList,
    semuaSesiList,
    tagihanList,
    pembayaranList,
    batasTanggalSesiAktif,
    loading,
    error,
    retry,
  } = usePraktikum();

  const [periode, setPeriode] = useState<PeriodeDashboard>('hari');
  const [activeTab, setActiveTab] = useState<DashboardTab>('ruangan');
  const [statusLabFilter, setStatusLabFilter] =
    useState<StatusLabFilter>('semua');
  const [statusKeuanganFilter, setStatusKeuanganFilter] =
    useState<StatusKeuanganFilter>('semua');
  const [kataKunci, setKataKunci] = useState('');
  const [kataKunciKeuangan, setKataKunciKeuangan] = useState('');
  const [kelasIdFilter, setKelasIdFilter] = useState<string | null>(null);
  const [sekarang, setSekarang] = useState(() => new Date());

  const [arsipSesiList, setArsipSesiList] = useState<SesiPraktikum[]>([]);
  const [arsipSesiCursor, setArsipSesiCursor] =
    useState<FirestoreCursor | null>(null);
  const [hasMoreArsipSesi, setHasMoreArsipSesi] = useState(true);
  const [loadingArsipSesi, setLoadingArsipSesi] = useState(false);

  const [extraTagihanList, setExtraTagihanList] = useState<TagihanDenda[]>([]);
  const [tagihanCursor, setTagihanCursor] = useState<FirestoreCursor | null>(
    null
  );
  const [hasMoreTagihan, setHasMoreTagihan] = useState(true);

  const [extraPembayaranList, setExtraPembayaranList] = useState<
    TransaksiPembayaran[]
  >([]);
  const [pembayaranCursor, setPembayaranCursor] =
    useState<FirestoreCursor | null>(null);
  const [hasMorePembayaran, setHasMorePembayaran] = useState(true);
  const [loadingKeuangan, setLoadingKeuangan] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setSekarang(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const ringkasan = useMemo(
    () =>
      hitungDataDashboardAslab({
        periode,
        laboratoriumList,
        kelasList,
        kelasAnggotaList,
        semuaSesiList,
        arsipSesiList,
        tagihanList,
        extraTagihanList,
        pembayaranList,
        extraPembayaranList,
        kelasIdFilter,
        sekarang,
      }),
    [
      periode,
      laboratoriumList,
      kelasList,
      kelasAnggotaList,
      semuaSesiList,
      arsipSesiList,
      tagihanList,
      extraTagihanList,
      pembayaranList,
      extraPembayaranList,
      kelasIdFilter,
      sekarang,
    ]
  );

  const berlangsungLabCount = useMemo(
    () =>
      ringkasan.statusLabList.filter((i) => i.status === 'berlangsung').length,
    [ringkasan.statusLabList]
  );

  const terjadwalLabCount = useMemo(
    () =>
      ringkasan.statusLabList.filter((i) => i.status === 'terjadwal').length,
    [ringkasan.statusLabList]
  );

  const qDashboard = kataKunci.trim().toLowerCase();

  const filteredStatusLabList = useMemo(
    () =>
      ringkasan.statusLabList.filter((i) => {
        if (statusLabFilter !== 'semua' && i.status !== statusLabFilter) {
          return false;
        }
        if (!qDashboard) return true;
        const sesiUtama = i.aktivitas.berlangsung[0] ?? i.aktivitas.berikutnya;
        return [
          i.lab.nama,
          i.lab.lokasi,
          sesiUtama?.kelasNama,
          sesiUtama?.topik,
        ].some((teks) => (teks ?? '').toLowerCase().includes(qDashboard));
      }),
    [ringkasan.statusLabList, statusLabFilter, qDashboard]
  );

  const filteredJadwalAktif = useMemo(() => {
    if (!qDashboard) return ringkasan.jadwalAktif;
    return ringkasan.jadwalAktif.filter((s) =>
      [s.kelasNama, s.topik, s.labNama, s.asprakNama].some((teks) =>
        (teks ?? '').toLowerCase().includes(qDashboard)
      )
    );
  }, [ringkasan.jadwalAktif, qDashboard]);

  const filteredRiwayatKegiatan = useMemo(() => {
    if (!qDashboard) return ringkasan.riwayatKegiatan;
    return ringkasan.riwayatKegiatan.filter((s) =>
      [s.kelasNama, s.topik, s.labNama, s.asprakNama].some((teks) =>
        (teks ?? '').toLowerCase().includes(qDashboard)
      )
    );
  }, [ringkasan.riwayatKegiatan, qDashboard]);

  const qKeuangan = kataKunciKeuangan.trim().toLowerCase();

  const filteredRiwayatKeuangan = useMemo(
    () =>
      ringkasan.riwayatKeuangan.filter((item) => {
        if (
          statusKeuanganFilter !== 'semua' &&
          item.status !== statusKeuanganFilter
        ) {
          return false;
        }
        if (!qKeuangan) return true;
        return [
          item.praktikanNama,
          item.praktikanNim,
          item.kelasNama,
          item.sesiLabel,
        ].some((teks) => teks.toLowerCase().includes(qKeuangan));
      }),
    [ringkasan.riwayatKeuangan, statusKeuanganFilter, qKeuangan]
  );

  const handleMuatArsipSesi = async () => {
    if (loadingArsipSesi || !hasMoreArsipSesi) return;
    setLoadingArsipSesi(true);
    setArchiveError(null);
    try {
      const page = await fetchSesiArsipPage({
        sebelumTanggal: batasTanggalSesiAktif,
        limitCount: 30,
        cursor: arsipSesiCursor,
      });
      setArsipSesiList((prev) => {
        const map = new Map(prev.map((s) => [s.id, s]));
        page.items.forEach((s) => map.set(s.id, s));
        return Array.from(map.values());
      });
      setArsipSesiCursor(page.lastDoc);
      setHasMoreArsipSesi(page.hasMore);
    } catch (err) {
      setArchiveError(getErrorMessage(err, 'Gagal memuat arsip sesi.'));
    } finally {
      setLoadingArsipSesi(false);
    }
  };

  const handleMuatKeuanganLama = async () => {
    if (loadingKeuangan || (!hasMoreTagihan && !hasMorePembayaran)) return;
    setLoadingKeuangan(true);
    setArchiveError(null);
    try {
      const [tagPage, payPage] = await Promise.all([
        hasMoreTagihan
          ? fetchTagihanPage({ limitCount: 100, cursor: tagihanCursor })
          : Promise.resolve(null),
        hasMorePembayaran
          ? fetchPembayaranPage({ limitCount: 100, cursor: pembayaranCursor })
          : Promise.resolve(null),
      ]);

      if (tagPage) {
        setExtraTagihanList((prev) => {
          const map = new Map(prev.map((t) => [t.id, t]));
          tagPage.items.forEach((t) => map.set(t.id, t));
          return Array.from(map.values());
        });
        setTagihanCursor(tagPage.lastDoc);
        setHasMoreTagihan(tagPage.hasMore);
      }

      if (payPage) {
        setExtraPembayaranList((prev) => {
          const map = new Map(prev.map((p) => [p.orderId, p]));
          payPage.items.forEach((p) => map.set(p.orderId, p));
          return Array.from(map.values());
        });
        setPembayaranCursor(payPage.lastDoc);
        setHasMorePembayaran(payPage.hasMore);
      }
    } catch (err) {
      setArchiveError(getErrorMessage(err, 'Gagal memuat transaksi lama.'));
    } finally {
      setLoadingKeuangan(false);
    }
  };

  const hasMoreKeuangan =
    (tagihanList.length >= LIMIT_LIVE_KEUANGAN ||
      pembayaranList.length >= LIMIT_LIVE_KEUANGAN ||
      tagihanCursor !== null ||
      pembayaranCursor !== null) &&
    (hasMoreTagihan || hasMorePembayaran);

  const statusLabPagination = usePagination(filteredStatusLabList);
  const jadwalPagination = usePagination(filteredJadwalAktif);
  const riwayatKegiatanPagination = usePagination(filteredRiwayatKegiatan);
  const keuanganPagination = usePagination(filteredRiwayatKeuangan);

  return {
    currentUser,
    loading,
    error,
    retry,
    periode,
    setPeriode,
    activeTab,
    setActiveTab,
    statusLabFilter,
    setStatusLabFilter,
    statusKeuanganFilter,
    setStatusKeuanganFilter,
    kataKunci,
    setKataKunci,
    kataKunciKeuangan,
    setKataKunciKeuangan,
    kelasIdFilter,
    setKelasIdFilter,
    kelasList,
    laboratoriumList,
    ...ringkasan,
    berlangsungLabCount,
    terjadwalLabCount,
    filteredStatusLabList,
    filteredJadwalAktif,
    filteredRiwayatKegiatan,
    filteredRiwayatKeuangan,
    hasMoreArsipSesi,
    loadingArsipSesi,
    handleMuatArsipSesi,
    hasMoreKeuangan,
    loadingKeuangan,
    handleMuatKeuanganLama,
    archiveError,
    statusLabPagination,
    jadwalPagination,
    riwayatKegiatanPagination,
    keuanganPagination,
  };
}
