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
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '@/components/icons/praktikum-theme-icons';
import { useAndroidKeyboardHeight } from '@/hooks/use-keyboard-height';
import { Kelas, KelasInput, Laboratorium } from '@/types';
import { validateRequired } from '@/utils/validation';

export interface KelasFormModalProps {
  visible: boolean;
  editingKelas: Kelas | null;
  /** Laboratorium tempat Asprak ditugaskan (`asprakId in lab.asprakIds`) */
  labTugas: Laboratorium[];
  submitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: KelasInput) => Promise<boolean>;
  onClose: () => void;
}

function KelasFormContent({
  editingKelas,
  labTugas,
  submitting,
  errorMessage,
  onSubmit,
  onClose,
}: Omit<KelasFormModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const [nama, setNama] = useState(editingKelas?.nama ?? '');
  const [labId, setLabId] = useState<string | null>(
    editingKelas?.labId ?? (labTugas.length === 1 ? labTugas[0].id : null)
  );
  const [namaError, setNamaError] = useState<string | null>(null);
  const [labError, setLabError] = useState<string | null>(null);
  const labTerpilih = labTugas.find((l) => l.id === labId);

  const handleSave = async () => {
    const errNama = validateRequired(nama, 'Nama kelas');
    const errLab = labTerpilih ? null : 'Pilih laboratorium tempat Anda ditugaskan.';
    setNamaError(errNama);
    setLabError(errLab);
    if (errNama || !labTerpilih) return;

    await onSubmit({
      nama,
      mataKuliah: labTerpilih.mataKuliah || labTerpilih.nama,
      labId: labTerpilih.id,
      labNama: labTerpilih.nama,
    });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.backdrop}
    >
      <Pressable style={styles.backdropDismiss} onPress={onClose} />
      <View
        style={[
          styles.sheetContainer,
          styles.kelasFormSheet,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 + keyboardHeight },
        ]}
      >
        <View style={styles.dragHandle} />
        <Text style={styles.title}>
          {editingKelas ? 'Ubah Kelas' : 'Tambah Kelas'}
        </Text>
        <View style={styles.divider} />

        <ScrollView
          style={styles.formScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {errorMessage ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nama Kelas</Text>
            <TextInput
              style={[styles.input, !!namaError && styles.inputError]}
              placeholder="Contoh: A"
              placeholderTextColor="#8C9786"
              value={nama}
              onChangeText={(text) => {
                setNama(text);
                if (namaError) setNamaError(null);
              }}
              editable={!submitting}
            />
            {namaError ? <Text style={styles.fieldError}>{namaError}</Text> : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Laboratorium & Mata Kuliah</Text>
            {labTugas.length === 0 ? (
              <Text style={styles.fieldError}>
                Anda belum ditugaskan ke laboratorium mana pun. Hubungi Aslab.
              </Text>
            ) : (
              labTugas.map((lab) => {
                const aktif = lab.id === labId;
                return (
                  <Pressable
                    key={lab.id}
                    style={[styles.labOption, aktif && styles.labOptionAktif]}
                    onPress={() => {
                      setLabId(lab.id);
                      if (labError) setLabError(null);
                    }}
                    disabled={submitting}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: aktif, disabled: submitting }}
                    accessibilityLabel={`${lab.nama}, ${lab.mataKuliah ?? ''}`}
                  >
                    <View style={styles.labInfo}>
                      <Text style={styles.labNama}>{lab.nama}</Text>
                      <Text style={styles.labMatkul}>
                        {lab.mataKuliah || 'Mata kuliah belum diatur'}
                      </Text>
                    </View>
                    {aktif ? <CheckIcon size={16} color="#2D3E2D" /> : null}
                  </Pressable>
                );
              })
            )}
            {labError ? <Text style={styles.fieldError}>{labError}</Text> : null}
          </View>
        </ScrollView>

        <View style={styles.buttonRow}>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.cancelButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={onClose}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Batal"
          >
            <Text style={styles.cancelButtonText}>Batal</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.button,
              styles.primaryButton,
              submitting && styles.buttonDisabled,
              pressed && !submitting && styles.buttonPressed,
            ]}
            onPress={handleSave}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityLabel="Simpan Kelas"
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryButtonText}>Simpan</Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

/**
 * Modal bottom-sheet untuk menambah atau mengubah kelas praktikum (FR-21, FR-52).
 * Peserta tidak diatur di sini; distribusi praktikan dilakukan Aslab per laboratorium.
 */
export function KelasFormModal(props: KelasFormModalProps) {
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
    >
      {props.visible ? (
        <KelasFormContent
          key={props.editingKelas?.id ?? 'new'}
          editingKelas={props.editingKelas}
          labTugas={props.labTugas}
          submitting={props.submitting}
          errorMessage={props.errorMessage}
          onSubmit={props.onSubmit}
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
  sheetContainer: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  kelasFormSheet: {
    maxHeight: '90%',
  },
  formScroll: {
    flexGrow: 0,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D7C9',
    alignSelf: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 24,
    color: '#1C281C',
    textAlign: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: '#EAECE3',
    marginVertical: 14,
  },
  errorBanner: {
    backgroundColor: '#F4DFDA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  labOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  labOptionAktif: {
    borderColor: '#2D3E2D',
    backgroundColor: '#F3F6EE',
  },
  labInfo: {
    flex: 1,
  },
  labNama: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C281C',
  },
  labMatkul: {
    fontSize: 12,
    color: '#5A6B5A',
    marginTop: 2,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E3E2E',
    marginBottom: 6,
  },
  input: {
    height: 46,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#1C281C',
  },
  inputError: {
    borderColor: '#B84A39',
    backgroundColor: '#FDF4F2',
  },
  fieldError: {
    fontSize: 12,
    color: '#9E3B2B',
    marginTop: 4,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  button: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#E5EAD7',
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3E2D',
  },
  primaryButton: {
    backgroundColor: '#2D3E2D',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.84,
  },
});
