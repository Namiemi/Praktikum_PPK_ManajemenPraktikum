/**
 * @file bulk-insert-lab-modal.tsx
 * @description Modal Bulk Insert Ruangan Laboratorium (5 kolom ruangan fisik, tanpa mata kuliah/denda).
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BulkPreviewList,
  FieldDescriptor,
} from '@/components/aslab/bulk-preview-list';
import {
  BarisPreview,
  konversiBarisLabKeInput,
  useBulkImportActions,
  validasiBarisBulkLab,
} from '@/hooks/use-aslab-bulk';
import { useAndroidKeyboardHeight } from '@/hooks/use-keyboard-height';
import { BarisBulkLaboratorium } from '@/services';
import { Laboratorium, LaboratoriumInput } from '@/types';

const LAB_FIELDS: readonly FieldDescriptor<BarisBulkLaboratorium>[] = [
  { key: 'nama_lab', label: 'Nama Ruangan', placeholder: 'Lab D' },
  { key: 'lokasi', label: 'Lokasi / Gedung', placeholder: 'Gedung E Lt. 2' },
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
    label: 'Radius (meter, >= 1)',
    placeholder: '50',
    keyboardType: 'number-pad',
  },
];

export interface BulkInsertLabModalProps {
  visible: boolean;
  labEksisting: readonly Laboratorium[];
  submitting: boolean;
  onSubmitBulk: (items: readonly LaboratoriumInput[]) => Promise<number>;
  onClose: () => void;
}

function BulkInsertLabContent({
  labEksisting,
  submitting,
  onSubmitBulk,
  onClose,
}: Omit<BulkInsertLabModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const {
    statusPesan,
    errorFile,
    memprosesFile,
    setErrorFile,
    setStatusPesan,
    unduhTemplate,
    pilihDanParse,
  } = useBulkImportActions();

  const [namaFile, setNamaFile] = useState<string | null>(null);
  const [barisList, setBarisList] = useState<
    BarisPreview<BarisBulkLaboratorium>[]
  >([]);

  const revalidasi = (list: readonly BarisPreview<BarisBulkLaboratorium>[]) =>
    validasiBarisBulkLab(list, labEksisting);

  const handleUnggah = async () => {
    const hasil = await pilihDanParse<BarisBulkLaboratorium>('laboratorium');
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
    key: keyof BarisBulkLaboratorium & string,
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

  const siapSimpan = konversiBarisLabKeInput(barisList);

  const handleSimpan = async () => {
    if (siapSimpan.length === 0) {
      setErrorFile('Tidak ada baris valid yang diterima untuk disimpan.');
      return;
    }
    setErrorFile(null);
    try {
      const jumlah = await onSubmitBulk(siapSimpan);
      setStatusPesan(`${jumlah} ruangan laboratorium berhasil disimpan.`);
      onClose();
    } catch (err) {
      setErrorFile(
        err instanceof Error ? err.message : 'Gagal menyimpan ruangan.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[
        styles.backdrop,
        keyboardHeight > 0 && { paddingBottom: keyboardHeight },
      ]}
    >
      <Pressable style={styles.backdropDismiss} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <View style={styles.dragHandle} />
        <Text style={styles.title}>Bulk Insert Ruangan Lab</Text>
        <View style={styles.divider} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>
            Kolom: nama_lab, lokasi, latitude, longitude, radius_meter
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
        </ScrollView>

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
                Simpan ({siapSimpan.length} Ruang)
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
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
          labEksisting={props.labEksisting}
          submitting={props.submitting}
          onSubmitBulk={props.onSubmitBulk}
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
  backdropDismiss: { flex: 1 },
  sheet: {
    width: '100%',
    maxWidth: 540,
    height: '88%',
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
  divider: { height: 1, backgroundColor: '#EAECE3', marginVertical: 12 },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 16 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4A5D4A',
    marginBottom: 8,
  },
  actionGrid: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#E5EAD7',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  secondaryText: { fontSize: 12, fontWeight: '700', color: '#2D3E2D' },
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
  uploadText: { fontSize: 13, fontWeight: '700', color: '#344E38' },
  infoBanner: {
    marginTop: 10,
    backgroundColor: '#E5EAD7',
    borderRadius: 10,
    padding: 10,
  },
  infoText: { fontSize: 12, fontWeight: '600', color: '#2D3E2D' },
  errorBanner: {
    marginTop: 10,
    backgroundColor: '#F4DFDA',
    borderRadius: 10,
    padding: 10,
  },
  errorText: { fontSize: 12, fontWeight: '600', color: '#9E3B2B' },
  footerRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  footerBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: { backgroundColor: '#E5EAD7' },
  cancelText: { fontSize: 14, fontWeight: '600', color: '#2D3E2D' },
  primaryBtn: { backgroundColor: '#2D3E2D' },
  primaryText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  btnDisabled: { opacity: 0.55 },
});
