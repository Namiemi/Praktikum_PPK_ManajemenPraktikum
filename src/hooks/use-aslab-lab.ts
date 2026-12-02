/**
 * @file use-aslab-lab.ts
 * @description Hook SoC manajemen laboratorium, bulk insert, dan perpindahan anggota
 * untuk peran Aslab (FR-47, FR-48, FR-49, FR-50).
 */

import { useEffect, useMemo, useState } from 'react';

import { StatusIzinPerangkat } from '@/components/device-permission-banner';
import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import { KoordinatTitik } from '@/hooks/use-kelola-lab';
import {
  ambilPosisiSaatIni,
  cekLayananLokasiAktif,
  hapusLaboratoriumBesertaAnggota,
  pindahAnggotaLaboratoriumBatch,
  requestIzinLokasi,
  subscribeAsprak,
  tambahAnggotaLaboratoriumBatch,
  tambahBulkLaboratorium,
  tambahLaboratorium,
  ubahLaboratorium,
} from '@/services';
import { Laboratorium, LaboratoriumInput, User } from '@/types';
import { getErrorCode, getErrorMessage } from '@/utils/errors';

function pesanErrorAksi(err: unknown, fallback: string): string {
  if (err instanceof Error && !getErrorCode(err)) {
    return err.message;
  }
  return getErrorMessage(err, fallback);
}

export function useAslabLab() {
  const { currentUser, laboratoriumList, praktikanList, loading, error, retry } =
    usePraktikum();

  const [rawAsprakList, setRawAsprakList] = useState<User[]>([]);
  const [kataKunci, setKataKunci] = useState('');
  const [mataKuliahFilter, setMataKuliahFilter] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<Laboratorium | null>(null);
  const [deletingLab, setDeletingLab] = useState<Laboratorium | null>(null);
  const [detailLabId, setDetailLabId] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [locationStatus, setLocationStatus] =
    useState<StatusIzinPerangkat | null>(null);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser || currentUser.peran !== 'aslab') return;
    return subscribeAsprak(
      (list) => setRawAsprakList(list),
      () => {
        // Error ditangani pada state aksi jika dibutuhkan.
      }
    );
  }, [currentUser]);

  const asprakList = useMemo(
    () => (currentUser?.peran === 'aslab' ? rawAsprakList : []),
    [currentUser?.peran, rawAsprakList]
  );

  const daftarMataKuliah = useMemo(() => {
    const setMk = new Set<string>();
    laboratoriumList.forEach((lab) => {
      const mk = lab.mataKuliah?.trim();
      if (mk) setMk.add(mk);
    });
    return Array.from(setMk).sort((a, b) => a.localeCompare(b));
  }, [laboratoriumList]);

  const filteredLabs = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    return laboratoriumList.filter((lab) => {
      if (mataKuliahFilter && (lab.mataKuliah ?? '').trim() !== mataKuliahFilter) {
        return false;
      }
      if (!q) return true;
      return (
        lab.nama.toLowerCase().includes(q) ||
        lab.lokasi.toLowerCase().includes(q) ||
        (lab.mataKuliah ?? '').toLowerCase().includes(q)
      );
    });
  }, [laboratoriumList, kataKunci, mataKuliahFilter]);

  const pagination = usePagination(filteredLabs);

  const detailLab = useMemo(
    () => laboratoriumList.find((l) => l.id === detailLabId) ?? null,
    [laboratoriumList, detailLabId]
  );

  const semuaPengguna = useMemo(
    () => [...praktikanList, ...asprakList],
    [praktikanList, asprakList]
  );

  const handleOpenTambah = () => {
    setActionError(null);
    setLocationStatus(null);
    setLocationMessage(null);
    setEditingLab(null);
    setFormOpen(true);
  };

  const handleOpenUbah = (lab: Laboratorium) => {
    setActionError(null);
    setLocationStatus(null);
    setLocationMessage(null);
    setEditingLab(lab);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingLab(null);
    setActionError(null);
    setLocationStatus(null);
    setLocationMessage(null);
  };

  const handleClearLocationStatus = () => {
    setLocationStatus(null);
    setLocationMessage(null);
  };

  const handleAmbilLokasiSaatIni = async (): Promise<KoordinatTitik | null> => {
    setLocationMessage(null);
    const izin = await requestIzinLokasi();
    if (!izin.granted) {
      setLocationStatus('izin_lokasi_ditolak');
      return null;
    }

    const gpsAktif = await cekLayananLokasiAktif();
    if (!gpsAktif) {
      setLocationStatus('gps_mati');
      return null;
    }

    setLocationStatus('lokasi_memuat');
    const posisi = await ambilPosisiSaatIni();
    if (!posisi) {
      setLocationStatus(null);
      setLocationMessage(
        'Lokasi perangkat belum tersedia. Pastikan GPS aktif atau pilih titik langsung pada peta.'
      );
      return null;
    }

    setLocationStatus(null);
    setLocationMessage(null);
    return {
      latitude: posisi.coords.latitude,
      longitude: posisi.coords.longitude,
    };
  };

  const handleSimpanLab = async (input: LaboratoriumInput): Promise<boolean> => {
    if (!currentUser) return false;
    setSubmitting(true);
    setActionError(null);
    try {
      if (editingLab) {
        await ubahLaboratorium(editingLab.id, input);
      } else {
        await tambahLaboratorium(input, currentUser);
      }
      setFormOpen(false);
      setEditingLab(null);
      return true;
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal menyimpan data laboratorium.'));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimpanBulkLab = async (
    items: readonly LaboratoriumInput[]
  ): Promise<number> => {
    if (!currentUser) return 0;
    setSubmitting(true);
    setActionError(null);
    try {
      return await tambahBulkLaboratorium(items, currentUser);
    } catch (err) {
      const pesan = pesanErrorAksi(err, 'Gagal menyimpan bulk laboratorium.');
      setActionError(pesan);
      throw new Error(pesan);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTambahAnggotaLab = async (
    lab: Laboratorium,
    field: 'praktikanIds' | 'asprakIds',
    usersToAdd: readonly User[]
  ): Promise<number> => {
    setSubmitting(true);
    setActionError(null);
    try {
      return await tambahAnggotaLaboratoriumBatch({ lab, field, usersToAdd });
    } catch (err) {
      const pesan = pesanErrorAksi(err, 'Gagal menambahkan anggota laboratorium.');
      setActionError(pesan);
      throw new Error(pesan);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePindahAnggotaLab = async (params: {
    labAsal: Laboratorium;
    labTujuan: Laboratorium;
    field: 'praktikanIds' | 'asprakIds';
    user: User;
  }): Promise<void> => {
    setSubmitting(true);
    setActionError(null);
    try {
      await pindahAnggotaLaboratoriumBatch(params);
    } catch (err) {
      const pesan = pesanErrorAksi(err, 'Gagal memindahkan anggota laboratorium.');
      setActionError(pesan);
      throw new Error(pesan);
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmHapus = async () => {
    if (!deletingLab) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const targetId = deletingLab.id;
      await hapusLaboratoriumBesertaAnggota(deletingLab, semuaPengguna);
      setDeletingLab(null);
      if (detailLabId === targetId) setDetailLabId(null);
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal menghapus laboratorium.'));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    currentUser,
    laboratoriumList,
    praktikanList,
    asprakList,
    semuaPengguna,
    daftarMataKuliah,
    kataKunci,
    setKataKunci,
    mataKuliahFilter,
    setMataKuliahFilter,
    filteredLabs,
    pagination,
    loading,
    error,
    retry,
    formOpen,
    editingLab,
    deletingLab,
    detailLab,
    setDetailLabId,
    submitting,
    actionError,
    locationStatus,
    locationMessage,
    handleOpenTambah,
    handleOpenUbah,
    handleCloseForm,
    handleClearLocationStatus,
    handleAmbilLokasiSaatIni,
    handleSimpanLab,
    handleSimpanBulkLab,
    handleTambahAnggotaLab,
    handlePindahAnggotaLab,
    handleRequestHapus: (lab: Laboratorium) => {
      setActionError(null);
      setDeletingLab(lab);
    },
    handleCancelHapus: () => setDeletingLab(null),
    handleConfirmHapus,
  };
}
