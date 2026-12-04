/**
 * @file use-aslab-ruangan.ts
 * @description Hook SoC manajemen ruangan laboratorium fisik (single & bulk) untuk Aslab.
 */

import { useMemo, useState } from 'react';

import { StatusIzinPerangkat } from '@/components/device-permission-banner';
import { usePagination } from '@/components/pagination-controls';
import { usePraktikum } from '@/context/praktikum-context';
import {
  ambilPosisiSaatIni,
  cekLayananLokasiAktif,
  hapusLaboratorium,
  requestIzinLokasi,
  tambahBulkLaboratorium,
  tambahLaboratorium,
  ubahLaboratorium,
} from '@/services';
import { KoordinatTitik, Laboratorium, LaboratoriumInput } from '@/types';
import { getErrorCode, getErrorMessage } from '@/utils/errors';

function pesanErrorAksi(err: unknown, fallback: string): string {
  if (err instanceof Error && !getErrorCode(err)) {
    return err.message;
  }
  return getErrorMessage(err, fallback);
}

export function useAslabRuangan() {
  const { laboratoriumList, loading, error, retry } = usePraktikum();

  const [kataKunci, setKataKunci] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingLab, setEditingLab] = useState<Laboratorium | null>(null);
  const [deletingLab, setDeletingLab] = useState<Laboratorium | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [locationStatus, setLocationStatus] =
    useState<StatusIzinPerangkat | null>(null);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const filteredLabs = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!q) return laboratoriumList;
    return laboratoriumList.filter(
      (lab) =>
        lab.nama.toLowerCase().includes(q) ||
        lab.lokasi.toLowerCase().includes(q)
    );
  }, [laboratoriumList, kataKunci]);

  const pagination = usePagination(filteredLabs);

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
    setSubmitting(true);
    setActionError(null);
    try {
      if (editingLab) {
        await ubahLaboratorium(editingLab.id, input);
      } else {
        await tambahLaboratorium(input);
      }
      setFormOpen(false);
      setEditingLab(null);
      return true;
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal menyimpan data ruangan.'));
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleSimpanBulkLab = async (
    items: readonly LaboratoriumInput[]
  ): Promise<number> => {
    setSubmitting(true);
    setActionError(null);
    try {
      return await tambahBulkLaboratorium(items);
    } catch (err) {
      const pesan = pesanErrorAksi(err, 'Gagal menyimpan bulk ruangan.');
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
      await hapusLaboratorium(deletingLab.id);
      setDeletingLab(null);
    } catch (err) {
      setActionError(pesanErrorAksi(err, 'Gagal menghapus ruangan.'));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    laboratoriumList,
    kataKunci,
    setKataKunci,
    filteredLabs,
    pagination,
    loading,
    error,
    retry,
    formOpen,
    editingLab,
    deletingLab,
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
    handleRequestHapus: (lab: Laboratorium) => {
      setActionError(null);
      setDeletingLab(lab);
    },
    handleCancelHapus: () => setDeletingLab(null),
    handleConfirmHapus,
  };
}
