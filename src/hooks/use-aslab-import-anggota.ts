/**
 * @file use-aslab-import-anggota.ts
 * @description Hook SoC untuk layar Import Praktikan & Import Asprak ke dalam Kelas (v2).
 * Mendukung pilih kelas / buat kelas baru inline, Bulk (.xlsx/.csv match email), dan Single insert.
 */

import { useEffect, useMemo, useState } from 'react';

import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import {
  BarisPreview,
  useBulkImportActions,
  validasiBarisBulkAnggota,
} from '@/hooks/use-aslab-bulk';
import {
  BarisBulkAnggota,
  subscribeAsprak,
  tambahAnggotaKelasBatch,
  tambahKelas,
} from '@/services';
import { PeranKelasAnggota, User } from '@/types';
import { getErrorCode, getErrorMessage } from '@/utils/errors';

export function useAslabImportAnggota(
  peranTarget: PeranKelasAnggota,
  initialKelasId?: string
) {
  const {
    currentUser,
    kelasList,
    kelasAnggotaList,
    praktikanList,
    loading,
    error,
    retry,
  } = usePraktikum();

  const [asprakList, setAsprakList] = useState<User[]>([]);
  const [selectedKelasId, setSelectedKelasId] = useState<string>(
    initialKelasId ?? ''
  );
  const [mode, setMode] = useState<'bulk' | 'single'>('bulk');
  const [cari, setCari] = useState('');
  const [namaFile, setNamaFile] = useState<string | null>(null);
  const [barisList, setBarisList] = useState<BarisPreview<BarisBulkAnggota>[]>(
    []
  );
  const [submitting, setSubmitting] = useState(false);
  const [kelasFormOpen, setKelasFormOpen] = useState(false);
  const [kelasError, setKelasError] = useState<string | null>(null);

  const bulk = useBulkImportActions();

  useEffect(() => {
    if (peranTarget !== 'asprak' || currentUser?.peran !== 'aslab') return;
    return subscribeAsprak(
      (list) => setAsprakList(list),
      () => {}
    );
  }, [peranTarget, currentUser?.peran]);

  // Sinkronkan kelas terpilih awal jika baru dimuat atau param berubah.
  const effectiveKelasId = useMemo(() => {
    if (selectedKelasId && kelasList.some((k) => k.id === selectedKelasId)) {
      return selectedKelasId;
    }
    if (initialKelasId && kelasList.some((k) => k.id === initialKelasId)) {
      return initialKelasId;
    }
    return kelasList[0]?.id ?? '';
  }, [selectedKelasId, initialKelasId, kelasList]);

  const selectedKelas = useMemo(
    () => kelasList.find((k) => k.id === effectiveKelasId) ?? null,
    [kelasList, effectiveKelasId]
  );

  const poolUsers = peranTarget === 'praktikan' ? praktikanList : asprakList;

  const eksistingIds = useMemo(
    () =>
      kelasAnggotaList
        .filter((a) => a.kelasId === effectiveKelasId && a.peran === peranTarget)
        .map((a) => a.userId),
    [kelasAnggotaList, effectiveKelasId, peranTarget]
  );

  const kandidatSingle = useMemo(() => {
    const q = cari.trim().toLowerCase();
    const eksistingSet = new Set(eksistingIds);
    return poolUsers.filter((u) => {
      if (eksistingSet.has(u.id)) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.nim.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [poolUsers, eksistingIds, cari]);

  const singlePagination = usePagination(kandidatSingle);

  const revalidasi = (
    list: readonly BarisPreview<BarisBulkAnggota>[],
    overrideEksisting?: readonly string[]
  ) =>
    validasiBarisBulkAnggota(
      list,
      peranTarget,
      poolUsers,
      overrideEksisting ?? eksistingIds
    );

  const handleSelectKelas = (kelasId: string) => {
    setSelectedKelasId(kelasId);
    bulk.setErrorFile(null);
    bulk.setStatusPesan(null);
    if (barisList.length > 0) {
      const nextEksisting = kelasAnggotaList
        .filter((a) => a.kelasId === kelasId && a.peran === peranTarget)
        .map((a) => a.userId);
      setBarisList((prev) => revalidasi(prev, nextEksisting));
    }
  };

  const handleUnggah = async () => {
    const hasil = await bulk.pilihDanParse<BarisBulkAnggota>(peranTarget);
    if (!hasil) return;
    setNamaFile(hasil.namaFile);
    setBarisList(revalidasi(hasil.baris));
  };

  const handleToggleAccept = (id: string) => {
    setBarisList((prev) =>
      prev.map((b) => (b.id === id ? { ...b, accepted: !b.accepted } : b))
    );
  };

  const handleUpdateField = (
    id: string,
    key: keyof BarisBulkAnggota & string,
    val: string
  ) => {
    setBarisList((prev) =>
      revalidasi(
        prev.map((b) =>
          b.id === id ? { ...b, data: { ...b.data, [key]: val } } : b
        )
      )
    );
  };

  const handleTerimaSemuaValid = () => {
    setBarisList((prev) =>
      prev.map((b) =>
        Object.keys(b.errors).length === 0 ? { ...b, accepted: true } : b
      )
    );
  };

  const usersSiapSimpan = useMemo(
    () =>
      barisList
        .filter(
          (b): b is BarisPreview<BarisBulkAnggota> & { userCocok: User } =>
            b.accepted &&
            Object.keys(b.errors).length === 0 &&
            b.userCocok !== undefined
        )
        .map((b) => b.userCocok),
    [barisList]
  );

  const handleSimpanBulk = async () => {
    if (!selectedKelas) {
      bulk.setErrorFile('Pilih atau buat kelas terlebih dahulu.');
      return;
    }
    if (usersSiapSimpan.length === 0) {
      bulk.setErrorFile('Tidak ada data valid yang siap disimpan.');
      return;
    }
    setSubmitting(true);
    bulk.setErrorFile(null);
    try {
      const jumlah = await tambahAnggotaKelasBatch({
        kelas: selectedKelas,
        peran: peranTarget,
        usersToAdd: usersSiapSimpan,
        eksistingUserIds: new Set(eksistingIds),
      });
      bulk.setStatusPesan(
        `${jumlah} ${peranTarget} berhasil ditambahkan ke ${selectedKelas.nama}.`
      );
      setBarisList([]);
      setNamaFile(null);
    } catch (err) {
      bulk.setErrorFile(getErrorMessage(err, 'Gagal menyimpan anggota kelas.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleTambahSingle = async (user: User) => {
    if (!selectedKelas) {
      bulk.setErrorFile('Pilih atau buat kelas terlebih dahulu.');
      return;
    }
    setSubmitting(true);
    bulk.setErrorFile(null);
    try {
      await tambahAnggotaKelasBatch({
        kelas: selectedKelas,
        peran: peranTarget,
        usersToAdd: [user],
        eksistingUserIds: new Set(eksistingIds),
      });
      bulk.setStatusPesan(
        `${user.nama} berhasil ditambahkan ke ${selectedKelas.nama}.`
      );
    } catch (err) {
      bulk.setErrorFile(getErrorMessage(err, 'Gagal menambahkan anggota.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuatKelasBaru = async (input: { nama: string }): Promise<boolean> => {
    setSubmitting(true);
    setKelasError(null);
    try {
      const kelasBaru = await tambahKelas(input);
      setSelectedKelasId(kelasBaru.id);
      setKelasFormOpen(false);
      bulk.setStatusPesan(`Kelas "${kelasBaru.nama}" dibuat dan dipilih.`);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && !getErrorCode(err)
          ? err.message
          : getErrorMessage(err, 'Gagal membuat kelas baru.');
      setKelasError(msg);
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  return {
    loading,
    error,
    retry,
    kelasList,
    selectedKelas,
    effectiveKelasId,
    eksistingCount: eksistingIds.length,
    mode,
    setMode,
    cari,
    setCari,
    kandidatSingle,
    singlePagination,
    namaFile,
    barisList,
    usersSiapSimpan,
    submitting,
    kelasFormOpen,
    setKelasFormOpen,
    kelasError,
    setKelasError,
    ...bulk,
    handleSelectKelas,
    handleUnggah,
    handleToggleAccept,
    handleUpdateField,
    handleTerimaSemuaValid,
    handleSimpanBulk,
    handleTambahSingle,
    handleBuatKelasBaru,
  };
}
