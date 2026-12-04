/**
 * @file kelas-form-modal.tsx
 * @description Modal form tambah/ubah kelas unik (`Basis Data - B01`) khusus Aslab.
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
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAndroidKeyboardHeight } from '@/hooks/use-keyboard-height';
import { buatSlugKelas } from '@/services';
import { Kelas, KelasInput } from '@/types';

export interface KelasFormModalProps {
  visible: boolean;
  editingKelas: Kelas | null;
  submitting: boolean;
  errorMessage: string | null;
  onSubmit: (input: KelasInput) => Promise<boolean>;
  onClose: () => void;
}

function KelasFormContent({
  editingKelas,
  submitting,
  errorMessage,
  onSubmit,
  onClose,
}: Omit<KelasFormModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const [nama, setNama] = useState(editingKelas?.nama ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const slugPreview = buatSlugKelas(nama);
  const pesanError = localError ?? errorMessage;

  const handleSave = async () => {
    const trimmed = nama.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 3) {
      setLocalError('Nama kelas minimal 3 karakter (contoh: Basis Data - B01).');
      return;
    }
    if (!slugPreview) {
      setLocalError('Nama kelas harus memuat huruf atau angka.');
      return;
    }
    setLocalError(null);
    await onSubmit({ nama: trimmed });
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
        <Text style={styles.title}>
          {editingKelas ? 'Ubah Nama Kelas' : 'Tambah Kelas Baru'}
        </Text>
        <View style={styles.divider} />

        <ScrollView
          style={styles.formScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {pesanError ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{pesanError}</Text>
            </View>
          ) : null}

          <Text style={styles.label}>Nama Kelas Unik</Text>
          <TextInput
            style={styles.input}
            placeholder="Contoh: Basis Data - B01"
            placeholderTextColor="#8C9786"
            value={nama}
            onChangeText={(val) => {
              setNama(val);
              if (localError) setLocalError(null);
            }}
            editable={!submitting}
            autoCapitalize="words"
          />
          <Text style={styles.helperText}>
            {editingKelas
              ? `ID Dokumen: ${editingKelas.id}`
              : `ID Unik: ${slugPreview || '-'}`}
          </Text>
        </ScrollView>

        <View style={styles.buttonRow}>
          <Pressable
            style={[styles.btn, styles.cancelBtn]}
            onPress={onClose}
            disabled={submitting}
          >
            <Text style={styles.cancelText}>Batal</Text>
          </Pressable>
          <Pressable
            style={[styles.btn, styles.primaryBtn, submitting && styles.disabled]}
            onPress={handleSave}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryText}>Simpan</Text>
            )}
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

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
          key={props.editingKelas?.id ?? 'new-kelas'}
          editingKelas={props.editingKelas}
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
  backdropDismiss: { flex: 1 },
  sheet: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    alignSelf: 'center',
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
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
    marginVertical: 14,
  },
  errorBanner: {
    backgroundColor: '#F4DFDA',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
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
  helperText: {
    fontSize: 11,
    color: '#5A6B5A',
    marginTop: 6,
    marginBottom: 18,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  btn: {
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
  disabled: { opacity: 0.6 },
});
