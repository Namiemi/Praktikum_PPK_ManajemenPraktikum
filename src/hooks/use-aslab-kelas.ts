/**
 * @file use-aslab-kelas.ts
 * @description Hook SoC manajemen kelas unik (`Basis Data - B01`) & detail anggotanya untuk Aslab.
 */

import { useMemo, useState } from 'react';

import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import {
  hapusAnggotaKelas,
  hapusKelas,
  tambahKelas,
  ubahKelas,
} from '@/services';
import { Kelas, KelasAnggota, KelasInput } from '@/types';
import { getErrorCode, getErrorMessage } from '@/utils/errors';

function pesanErrorAksi(err: unknown, fallback: string): string {
  if (err instanceof Error && !getErrorCode(err)) return err.message;
  return getErrorMessage(err, fallback);
}

export function useAslabKelas() {
  const { kelasList, kelasAnggotaList, loading, error, retry } = usePraktikum();

  const [kataKunci, setKataKunci] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingKelas, setEditingKelas] = useState<Kelas | null>(null);
  const [deletingKelas, setDeletingKelas] = useState<Kelas | null>(null);
  const [detailKelasId, setDetailKelasId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredKelas = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!q) return kelasList;
    return kelasList.filter(
      (k) =>
        k.nama.toLowerCase().includes(q) || k.id.toLowerCase().includes(q)
    );
  }, [kelasList, kataKunci]);

  const pagination = usePagination(filteredKelas);

  const anggotaPerKelas = useMemo(() => {
    const map = new Map<
      string,
      { praktikan: KelasAnggota[]; asprak: KelasAnggota[] }
    >();
    kelasAnggotaList.forEach((item) => {
      const bucket = map.get(item.kelasId) ?? { praktikan: [], asprak: [] };
      if (item.peran === 'asprak') bucket.asprak.push(item);
      else bucket.praktikan.push(item);
      map.set(item.kelasId, bucket);
    });
    return map;
  }, [kelasAnggotaList]);

  const detailKelas = useMemo(
    () => kelasList.find((k) => k.id === detailKelasId) ?? null,
    [kelasList, detailKelasId]
  );

  const detailAnggota = useMemo(
    () =>
      detailKelasId
        ? anggotaPerKelas.get(detailKelasId) ?? { praktikan: [], asprak: [] }
        : { praktikan: [], asprak: [] },
    [anggotaPerKelas, detailKelasId]
  );

  const handleOpenTambah = () => {
    setActionError(null);
    setEditingKelas(null);
    setFormOpen(true);
  };

  const handleOpenUbah = (kelas: Kelas) => {
    setActionError(null);
    setEditingKelas(kelas);
    setFormOpen(true);
  };

  const handleCloseForm = () => {
    setFormOpen(false);
    setEditingKelas(null);
    setActionError(null);
  };

  const handleSimpanKelas = async (input: KelasInput): Promise<boolean> => {
    setSubmitting(true);
    setActionError(null);
    try {
      if (editingKelas) {
        await ubahKelas(editingKelas.id, input);
      } else {
        await tambahKelas(input);
      }
      setFormOpen(false);
      setEditingKelas(null);
      return true;
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal menyimpan data kelas.'));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmHapus = async () => {
    if (!deletingKelas) return;
    setSubmitting(true);
    setActionError(null);
    try {
      const targetId = deletingKelas.id;
      await hapusKelas(targetId);
      setDeletingKelas(null);
      if (detailKelasId === targetId) setDetailKelasId(null);
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal menghapus kelas.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleHapusAnggota = async (anggota: KelasAnggota) => {
    setSubmitting(true);
    setActionError(null);
    try {
      await hapusAnggotaKelas(anggota.kelasId, anggota.userId);
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal mengeluarkan anggota kelas.'));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    loading,
    error,
    retry,
    kataKunci,
    setKataKunci,
    filteredKelas,
    pagination,
    anggotaPerKelas,
    formOpen,
    editingKelas,
    deletingKelas,
    detailKelas,
    detailAnggota,
    setDetailKelasId,
    submitting,
    actionError,
    handleOpenTambah,
    handleOpenUbah,
    handleCloseForm,
    handleSimpanKelas,
    handleRequestHapus: (kelas: Kelas) => {
      setActionError(null);
      setDeletingKelas(kelas);
    },
    handleCancelHapus: () => setDeletingKelas(null),
    handleConfirmHapus,
    handleHapusAnggota,
  };
}
