/**
 * @file use-aslab-import-anggota.ts
 * @description Hook SoC Import Praktikan & Asprak (v2).
 * Pencocokan email bulk menggunakan lookup on-demand `fetchUsersByEmails`, dan mode Single
 * memakai cursor pagination `fetchUsersPage` tanpa mendengarkan seluruh koleksi `users`.
 */

import { useMemo, useState } from 'react';

import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import {
  BarisPreview,
  useBulkImportActions,
  validasiBarisBulkAnggota,
} from '@/hooks/use-aslab-bulk';
import {
  BarisBulkAnggota,
  fetchUsersByEmails,
  fetchUsersPage,
  type FirestoreCursor,
  tambahAnggotaKelasBatch,
  tambahKelas,
} from '@/services';
import { PeranKelasAnggota, User } from '@/types';
import { getErrorCode, getErrorMessage } from '@/utils/errors';

const PAGE_SIZE_SINGLE_USER = 20;

export function useAslabImportAnggota(
  peranTarget: PeranKelasAnggota,
  initialKelasId?: string
) {
  const {
    currentUser,
    kelasList,
    kelasAnggotaList,
    loading,
    error,
    retry,
  } = usePraktikum();

  const [userCache, setUserCache] = useState<Record<string, User>>({});
  const [singleCursor, setSingleCursor] = useState<FirestoreCursor | null>(
    null
  );
  const [hasMoreUsers, setHasMoreUsers] = useState(true);
  const [singleLoaded, setSingleLoaded] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [memvalidasiEmail, setMemvalidasiEmail] = useState(false);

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

  const poolUsers = useMemo(
    () =>
      Object.values(userCache).sort((a, b) => a.nama.localeCompare(b.nama)),
    [userCache]
  );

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
    overridePool?: readonly User[],
    overrideEksisting?: readonly string[]
  ) =>
    validasiBarisBulkAnggota(
      list,
      peranTarget,
      overridePool ?? poolUsers,
      overrideEksisting ?? eksistingIds
    );

  const lookupAndMergeUsers = async (
    emails: readonly string[]
  ): Promise<User[]> => {
    const uncached = Array.from(
      new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))
    ).filter((email) => !userCache[email]);

    if (uncached.length === 0) return poolUsers;

    setMemvalidasiEmail(true);
    try {
      const found = await fetchUsersByEmails(peranTarget, uncached);
      if (found.length === 0) return poolUsers;

      const nextCache: Record<string, User> = { ...userCache };
      found.forEach((u) => {
        nextCache[u.email.trim().toLowerCase()] = u;
      });
      setUserCache(nextCache);
      return Object.values(nextCache).sort((a, b) =>
        a.nama.localeCompare(b.nama)
      );
    } finally {
      setMemvalidasiEmail(false);
    }
  };

  const handleMuatLebihBanyakUser = async () => {
    if (loadingUsers || !hasMoreUsers || currentUser?.peran !== 'aslab') {
      return;
    }
    setLoadingUsers(true);
    try {
      const page = await fetchUsersPage({
        peran: peranTarget,
        limitCount: PAGE_SIZE_SINGLE_USER,
        cursor: singleCursor,
      });
      setUserCache((prev) => {
        const next = { ...prev };
        page.items.forEach((u) => {
          next[u.email.trim().toLowerCase()] = u;
        });
        return next;
      });
      setSingleCursor(page.lastDoc);
      setHasMoreUsers(page.hasMore);
      setSingleLoaded(true);
    } catch (err) {
      bulk.setErrorFile(getErrorMessage(err, 'Gagal memuat daftar akun.'));
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleSetMode = (nextMode: 'bulk' | 'single') => {
    setMode(nextMode);
    if (nextMode === 'single' && !singleLoaded && !loadingUsers) {
      void handleMuatLebihBanyakUser();
    }
  };

  const handleCariEmailServer = async () => {
    const email = cari.trim().toLowerCase();
    if (!email) return;
    setLoadingUsers(true);
    bulk.setErrorFile(null);
    try {
      const found = await fetchUsersByEmails(peranTarget, [email]);
      if (found.length === 0) {
        bulk.setErrorFile(
          `Akun ${peranTarget} dengan email "${email}" tidak ditemukan.`
        );
        return;
      }
      setUserCache((prev) => {
        const next = { ...prev };
        found.forEach((u) => {
          next[u.email.trim().toLowerCase()] = u;
        });
        return next;
      });
    } catch (err) {
      bulk.setErrorFile(getErrorMessage(err, 'Gagal mencari email di server.'));
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleSelectKelas = (kelasId: string) => {
    setSelectedKelasId(kelasId);
    bulk.setErrorFile(null);
    bulk.setStatusPesan(null);
    if (barisList.length > 0) {
      const nextEksisting = kelasAnggotaList
        .filter((a) => a.kelasId === kelasId && a.peran === peranTarget)
        .map((a) => a.userId);
      setBarisList((prev) => revalidasi(prev, poolUsers, nextEksisting));
    }
  };

  const handleUnggah = async () => {
    const hasil = await bulk.pilihDanParse<BarisBulkAnggota>(peranTarget);
    if (!hasil) return;
    setNamaFile(hasil.namaFile);
    try {
      const mergedPool = await lookupAndMergeUsers(
        hasil.baris.map((b) => b.data.email)
      );
      setBarisList(revalidasi(hasil.baris, mergedPool));
    } catch (err) {
      bulk.setErrorFile(
        getErrorMessage(err, 'Gagal mencocokkan email dengan server.')
      );
      setBarisList(revalidasi(hasil.baris, poolUsers));
    }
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
    const updated = barisList.map((b) =>
      b.id === id ? { ...b, data: { ...b.data, [key]: val } } : b
    );
    setBarisList(revalidasi(updated));

    if (key === 'email' && val.includes('@')) {
      const normalized = val.trim().toLowerCase();
      if (!userCache[normalized]) {
        void lookupAndMergeUsers([normalized]).then((mergedPool) => {
          setBarisList((curr) => revalidasi(curr, mergedPool));
        });
      }
    }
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

  const handleBuatKelasBaru = async (input: {
    nama: string;
  }): Promise<boolean> => {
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
    setMode: handleSetMode,
    cari,
    setCari,
    kandidatSingle,
    singlePagination,
    hasMoreUsers,
    loadingUsers,
    memvalidasiEmail,
    handleMuatLebihBanyakUser,
    handleCariEmailServer,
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
