/**
 * @file bulk-insert-lab-modal.tsx
 * @description Modal Insert Laboratorium berbasis satu mata kuliah dengan mode
 * Bulk (.xlsx/.csv + template + preview interaktif) dan Single Insert (FR-48, FR-49).
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BulkPreviewList,
  FieldDescriptor,
} from '@/components/aslab/bulk-preview-list';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import {
  BarisPreview,
  konversiBarisLabKeInput,
  useBulkImportActions,
  validasiBarisBulkLab,
} from '@/hooks/use-aslab-bulk';
import { BarisBulkLaboratorium } from '@/services';
import { Laboratorium, LaboratoriumInput } from '@/types';

const LAB_FIELDS: readonly FieldDescriptor<BarisBulkLaboratorium>[] = [
  { key: 'nama_lab', label: 'Nama Lab', placeholder: 'Lab Pemrograman 1' },
  { key: 'lokasi', label: 'Lokasi / Gedung', placeholder: 'Gedung D Lt. 2' },
  {
    key: 'latitude',
    label: 'Latitude',
    placeholder: '-7.7662',
    keyboardType: 'numbers-and-punctuation',
  },
  {
    key: 'longitude',
    label: 'Longitude',
    placeholder: '110.3768',
    keyboardType: 'numbers-and-punctuation',
  },
  {
    key: 'radius_meter',
    label: 'Radius (meter)',
    placeholder: '50',
    keyboardType: 'number-pad',
  },
  {
    key: 'grace_period_menit',
    label: 'Grace Period (menit)',
    placeholder: '15',
    keyboardType: 'number-pad',
  },
  {
    key: 'nominal_denda',
    label: 'Nominal Denda (Rp)',
    placeholder: '10000',
    keyboardType: 'number-pad',
  },
];

export interface BulkInsertLabModalProps {
  visible: boolean;
  daftarMataKuliah: readonly string[];
  labEksisting: readonly Laboratorium[];
  submitting: boolean;
  onSubmitBulk: (items: readonly LaboratoriumInput[]) => Promise<number>;
  onSwitchToSingle: (mataKuliah: string) => void;
  onClose: () => void;
}

function BulkInsertLabContent({
  daftarMataKuliah,
  labEksisting,
  submitting,
  onSubmitBulk,
  onSwitchToSingle,
  onClose,
}: Omit<BulkInsertLabModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const {
    statusPesan,
    errorFile,
    memprosesFile,
    setErrorFile,
    setStatusPesan,
    unduhTemplate,
    pilihDanParse,
  } = useBulkImportActions();

  const [mode, setMode] = useState<'bulk' | 'single'>('bulk');
  const [mataKuliah, setMataKuliah] = useState(daftarMataKuliah[0] ?? '');
  const [namaFile, setNamaFile] = useState<string | null>(null);
  const [barisList, setBarisList] = useState<
    BarisPreview<BarisBulkLaboratorium>[]
  >([]);

  const revalidasi = (
    list: readonly BarisPreview<BarisBulkLaboratorium>[],
    mk: string
  ) => validasiBarisBulkLab(list, mk, labEksisting);

  const handleUbahMk = (mkBaru: string) => {
    setMataKuliah(mkBaru);
    if (barisList.length > 0) {
      setBarisList((prev) => revalidasi(prev, mkBaru));
    }
  };

  const handleUnggah = async () => {
    const hasil = await pilihDanParse<BarisBulkLaboratorium>('laboratorium');
    if (!hasil) return;
    setNamaFile(hasil.namaFile);
    setBarisList(revalidasi(hasil.baris, mataKuliah));
  };

  const handleToggleAccept = (id: string) => {
    setBarisList((prev) =>
      prev.map((b) => (b.id === id ? { ...b, accepted: !b.accepted } : b))
    );
  };

  const handleUpdateField = (
    id: string,
    key: keyof BarisBulkLaboratorium & string,
    val: string
  ) => {
    setBarisList((prev) =>
      revalidasi(
        prev.map((b) =>
          b.id === id ? { ...b, data: { ...b.data, [key]: val } } : b
        ),
        mataKuliah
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

  const siapSimpan = konversiBarisLabKeInput(barisList, mataKuliah);

  const handleSimpan = async () => {
    if (!mataKuliah.trim()) {
      setErrorFile('Mata kuliah wajib diisi terlebih dahulu.');
      return;
    }
    if (siapSimpan.length === 0) {
      setErrorFile('Tidak ada baris valid yang diterima untuk disimpan.');
      return;
    }
    setErrorFile(null);
    try {
      const jumlah = await onSubmitBulk(siapSimpan);
      setStatusPesan(`${jumlah} laboratorium berhasil disimpan.`);
      onClose();
    } catch (err) {
      setErrorFile(
        err instanceof Error ? err.message : 'Gagal menyimpan laboratorium.'
      );
    }
  };

  return (
    <View style={styles.backdrop}>
      <Pressable style={styles.backdropDismiss} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <View style={styles.dragHandle} />
        <Text style={styles.title}>Insert Laboratorium</Text>
        <View style={styles.divider} />

        <View style={styles.modeRow}>
          <Pressable
            onPress={() => setMode('bulk')}
            style={[styles.modeBtn, mode === 'bulk' && styles.modeBtnAktif]}
          >
            <Text
              style={[styles.modeText, mode === 'bulk' && styles.modeTextAktif]}
            >
              Bulk (.xlsx / .csv)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('single')}
            style={[styles.modeBtn, mode === 'single' && styles.modeBtnAktif]}
          >
            <Text
              style={[
                styles.modeText,
                mode === 'single' && styles.modeTextAktif,
              ]}
            >
              Single Insert
            </Text>
          </Pressable>
        </View>

        <KeyboardAwareScroll
          containerStyle={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardVerticalOffset={64}
        >
          <Text style={styles.label}>Mata Kuliah</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Pemrograman Mobile"
            placeholderTextColor="#8C9786"
            value={mataKuliah}
            onChangeText={handleUbahMk}
            editable={!submitting}
          />
          {daftarMataKuliah.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroll}
              contentContainerStyle={styles.chipRow}
            >
              {daftarMataKuliah.map((mk) => {
                const aktif = mataKuliah.trim() === mk;
                return (
                  <Pressable
                    key={mk}
                    onPress={() => handleUbahMk(mk)}
                    style={[styles.chip, aktif && styles.chipAktif]}
                  >
                    <Text
                      style={[styles.chipText, aktif && styles.chipTextAktif]}
                    >
                      {mk}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}

          {mode === 'single' ? (
            <View style={styles.singleBox}>
              <Text style={styles.singleDesc}>
                Tambah satu laboratorium untuk mata kuliah{' '}
                <Text style={styles.bold}>{mataKuliah.trim() || '(belum diisi)'}</Text>{' '}
                dengan pemilihan titik koordinat di peta / GPS.
              </Text>
              <Pressable
                style={styles.singleActionBtn}
                onPress={() => onSwitchToSingle(mataKuliah.trim())}
              >
                <Text style={styles.singleActionText}>
                  Buka Form Tambah 1 Lab
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <Text style={[styles.label, styles.mt14]}>
                1. Unduh Template & Unggah File
              </Text>
              <View style={styles.actionGrid}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => unduhTemplate('laboratorium', 'xlsx')}
                  disabled={memprosesFile || submitting}
                >
                  <Text style={styles.secondaryText}>Template .xlsx</Text>
                </Pressable>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => unduhTemplate('laboratorium', 'csv')}
                  disabled={memprosesFile || submitting}
                >
                  <Text style={styles.secondaryText}>Template .csv</Text>
                </Pressable>
              </View>

              <Pressable
                style={styles.uploadBtn}
                onPress={handleUnggah}
                disabled={memprosesFile || submitting}
              >
                {memprosesFile ? (
                  <ActivityIndicator size="small" color="#2D3E2D" />
                ) : (
                  <Text style={styles.uploadText}>
                    {namaFile
                      ? `Ganti File (${namaFile})`
                      : 'Unggah File .xlsx / .csv'}
                  </Text>
                )}
              </Pressable>

              {statusPesan ? (
                <View style={styles.infoBanner}>
                  <Text style={styles.infoText}>{statusPesan}</Text>
                </View>
              ) : null}

              {errorFile ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorFile}</Text>
                </View>
              ) : null}

              <BulkPreviewList
                barisList={barisList}
                fields={LAB_FIELDS}
                onToggleAccept={handleToggleAccept}
                onUpdateField={handleUpdateField}
                onTerimaSemuaValid={handleTerimaSemuaValid}
                disabled={submitting}
              />
            </>
          )}
        </KeyboardAwareScroll>

        {mode === 'bulk' ? (
          <View style={styles.footerRow}>
            <Pressable
              style={[styles.footerBtn, styles.cancelBtn]}
              onPress={onClose}
              disabled={submitting}
            >
              <Text style={styles.cancelText}>Tutup</Text>
            </Pressable>
            <Pressable
              style={[
                styles.footerBtn,
                styles.primaryBtn,
                (siapSimpan.length === 0 || submitting) && styles.btnDisabled,
              ]}
              onPress={handleSimpan}
              disabled={siapSimpan.length === 0 || submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryText}>
                  Simpan ({siapSimpan.length} Lab)
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function BulkInsertLabModal(props: BulkInsertLabModalProps) {
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
    >
      {props.visible ? (
        <BulkInsertLabContent
          daftarMataKuliah={props.daftarMataKuliah}
          labEksisting={props.labEksisting}
          submitting={props.submitting}
          onSubmitBulk={props.onSubmitBulk}
          onSwitchToSingle={props.onSwitchToSingle}
          onClose={props.onClose}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 40, 28, 0.65)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    width: '100%',
    maxWidth: 540,
    height: '92%',
    alignSelf: 'center',
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D7C9',
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1C281C',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#EAECE3',
    marginVertical: 12,
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 12,
    padding: 3,
    marginBottom: 12,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  modeBtnAktif: {
    backgroundColor: '#FFFFFF',
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A6B5A',
  },
  modeTextAktif: {
    color: '#1C281C',
    fontWeight: '700',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E3E2E',
    marginBottom: 6,
  },
  mt14: {
    marginTop: 14,
  },
  input: {
    height: 44,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#1C281C',
  },
  chipScroll: {
    flexGrow: 0,
    marginTop: 8,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E0D5',
    backgroundColor: '#F5F2EB',
  },
  chipAktif: {
    backgroundColor: '#2D3E2D',
    borderColor: '#2D3E2D',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3E543E',
  },
  chipTextAktif: {
    color: '#FFFFFF',
  },
  singleBox: {
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    gap: 12,
  },
  singleDesc: {
    fontSize: 13,
    color: '#4A5D4A',
    lineHeight: 19,
  },
  bold: {
    fontWeight: '700',
    color: '#1C281C',
  },
  singleActionBtn: {
    backgroundColor: '#2D3E2D',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  singleActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#E5EAD7',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2D3E2D',
  },
  uploadBtn: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#344E38',
    paddingVertical: 12,
    alignItems: 'center',
  },
  uploadText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#344E38',
  },
  infoBanner: {
    marginTop: 10,
    backgroundColor: '#E5EAD7',
    borderRadius: 10,
    padding: 10,
  },
  infoText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2D3E2D',
  },
  errorBanner: {
    marginTop: 10,
    backgroundColor: '#F4DFDA',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  footerRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 10,
  },
  footerBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    backgroundColor: '#E5EAD7',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3E2D',
  },
  primaryBtn: {
    backgroundColor: '#2D3E2D',
  },
  primaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  btnDisabled: {
    opacity: 0.55,
  },
});
