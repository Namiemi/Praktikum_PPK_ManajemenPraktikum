/**
 * @file use-aslab-konfigurasi-denda.ts
 * @description Hook SoC pengaturan global `konfigurasi/denda` (`nominalDenda` & `gracePeriodMenit`).
 */

import { useState } from 'react';

import { usePraktikum } from '@/context/praktikum-context';
import { simpanKonfigurasiDenda } from '@/services';
import { getErrorMessage } from '@/utils/errors';

export function useAslabKonfigurasiDenda() {
  const { konfigurasiDenda, loading, error, retry } = usePraktikum();

  // Draft lokal bernilai null mengikuti nilai snapshot terbaru dari Firestore tanpa useEffect.
  const [nominalDraft, setNominalDraft] = useState<string | null>(null);
  const [graceDraft, setGraceDraft] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const nominalText = nominalDraft ?? String(konfigurasiDenda.nominalDenda);
  const graceText = graceDraft ?? String(konfigurasiDenda.gracePeriodMenit);

  const handleSimpan = async () => {
    setActionError(null);
    setStatusMessage(null);

    const nominal = Number(nominalText.trim());
    const grace = Number(graceText.trim());

    if (!nominalText.trim() || !Number.isFinite(nominal) || nominal < 0) {
      setActionError('Nominal denda wajib berupa angka ≥ 0.');
      return;
    }
    if (!graceText.trim() || !Number.isFinite(grace) || grace < 0) {
      setActionError('Grace period wajib berupa angka ≥ 0 menit.');
      return;
    }

    setSubmitting(true);
    try {
      await simpanKonfigurasiDenda({
        nominalDenda: Math.trunc(nominal),
        gracePeriodMenit: Math.trunc(grace),
      });
      setNominalDraft(null);
      setGraceDraft(null);
      setStatusMessage('Konfigurasi denda global berhasil disimpan.');
    } catch (err) {
      setActionError(
        getErrorMessage(err, 'Gagal menyimpan konfigurasi denda.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return {
    konfigurasiDenda,
    loading,
    error,
    retry,
    nominalText,
    setNominalText: setNominalDraft,
    graceText,
    setGraceText: setGraceDraft,
    submitting,
    actionError,
    statusMessage,
    handleSimpan,
  };
}
