import { useState } from 'react';

import { usePraktikum } from '@/context/praktikum-context';
import { hapusKelas, tambahKelas, ubahKelas } from '@/services';
import { Kelas, KelasInput } from '@/types';
import { getErrorMessage } from '@/utils/errors';

/**
 * Custom hook CRUD kelas Asprak (FR-21, FR-52). Peserta kelas tidak lagi diatur
 * Asprak; jumlah peserta mengikuti `laboratorium.praktikanIds` yang dikelola Aslab.
 */
export function useKelolaKelas() {
  const { currentUser, kelasList, laboratoriumList, loading, error, retry } =
    usePraktikum();

  const [formOpen, setFormOpen] = useState(false);
  const [editingKelas, setEditingKelas] = useState<Kelas | null>(null);
  const [deletingKelas, setDeletingKelas] = useState<Kelas | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Laboratorium tempat Asprak aktif ditugaskan oleh Aslab.
  const labTugas = laboratoriumList.filter(
    (lab) =>
      !!currentUser &&
      ((lab.asprakIds ?? []).includes(currentUser.id) ||
        (currentUser.labIds ?? []).includes(lab.id))
  );

  const getJumlahPeserta = (kelas: Kelas) =>
    laboratoriumList.find((lab) => lab.id === kelas.labId)?.praktikanIds?.length ?? 0;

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
    if (!currentUser) return false;
    setSubmitting(true);
    setActionError(null);
    try {
      if (editingKelas) {
        await ubahKelas(editingKelas.id, input);
      } else {
        await tambahKelas(input, currentUser);
      }
      setFormOpen(false);
      setEditingKelas(null);
      return true;
    } catch (err) {
      setActionError(getErrorMessage(err, 'Gagal menyimpan data kelas.'));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestHapus = (kelas: Kelas) => {
    setActionError(null);
    setDeletingKelas(kelas);
  };

  const handleCancelHapus = () => {
    setDeletingKelas(null);
  };

  const handleConfirmHapus = async () => {
    if (!deletingKelas) return;
    setSubmitting(true);
    setActionError(null);
    try {
      await hapusKelas(deletingKelas.id);
      setDeletingKelas(null);
    } catch (err) {
      setActionError(getErrorMessage(err, 'Gagal menghapus kelas.'));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    currentUser,
    kelasList,
    labTugas,
    loading,
    error,
    retry,
    formOpen,
    editingKelas,
    deletingKelas,
    submitting,
    actionError,
    getJumlahPeserta,
    handleOpenTambah,
    handleOpenUbah,
    handleCloseForm,
    handleSimpanKelas,
    handleRequestHapus,
    handleCancelHapus,
    handleConfirmHapus,
  };
}
