/**
 * @file dropdown-select.tsx
 * @description Dropdown pemilih satu opsi berbentuk field ringkas yang membuka daftar
 * opsi di modal (FR-53, SRS-50). Mendukung mode pencarian (`searchable`) untuk daftar besar.
 */

import React, { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  CheckIcon,
  SearchIcon,
} from '@/components/icons/praktikum-theme-icons';
import { useAndroidKeyboardHeight } from '@/hooks/use-keyboard-height';

export interface OpsiDropdown {
  value: string;
  label: string;
  /** Baris kedua yang lebih kecil, misalnya tanggal dan jam */
  deskripsi?: string;
}

export interface DropdownSelectProps {
  label: string;
  placeholder: string;
  opsi: OpsiDropdown[];
  value: string | null;
  onChange: (value: string) => void;
  error?: string | null;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
}

export function DropdownSelect({
  label,
  placeholder,
  opsi,
  value,
  onChange,
  error,
  required,
  disabled,
  searchable = false,
  searchPlaceholder = 'Cari pilihan...',
}: DropdownSelectProps) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const [terbuka, setTerbuka] = useState(false);
  const [kataKunci, setKataKunci] = useState('');

  const terpilih = opsi.find((o) => o.value === value);

  const opsiTampil = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!searchable || !q) return opsi;
    return opsi.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.deskripsi ?? '').toLowerCase().includes(q)
    );
  }, [opsi, searchable, kataKunci]);

  const handleOpen = () => {
    setKataKunci('');
    setTerbuka(true);
  };

  const handleClose = () => {
    setTerbuka(false);
    setKataKunci('');
  };

  return (
    <View style={styles.container}>
      {label ? (
        <Text style={styles.label}>
          {label}
          {required ? <Text style={styles.wajib}> *</Text> : null}
        </Text>
      ) : null}

      <Pressable
        style={[
          styles.field,
          !!error && styles.fieldError,
          disabled && styles.fieldDisabled,
        ]}
        onPress={handleOpen}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label || placeholder}: ${terpilih?.label ?? placeholder}`}
        accessibilityHint="Membuka daftar pilihan"
      >
        <View style={styles.fieldTeks}>
          <Text
            style={terpilih ? styles.nilai : styles.placeholder}
            numberOfLines={1}
          >
            {terpilih?.label ?? placeholder}
          </Text>
          {terpilih?.deskripsi ? (
            <Text style={styles.deskripsi} numberOfLines={1}>
              {terpilih.deskripsi}
            </Text>
          ) : null}
        </View>
        <Text style={styles.chevron}>▾</Text>
      </Pressable>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <Modal
        transparent
        visible={terbuka}
        animationType="fade"
        onRequestClose={handleClose}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            styles.backdrop,
            keyboardHeight > 0 && { paddingBottom: keyboardHeight },
          ]}
        >
          <Pressable style={styles.backdropDismiss} onPress={handleClose} />
          <View
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}
          >
            <Text style={styles.sheetJudul}>{label || placeholder}</Text>

            {searchable ? (
              <View style={styles.searchBox}>
                <SearchIcon size={15} />
                <TextInput
                  style={styles.searchInput}
                  placeholder={searchPlaceholder}
                  placeholderTextColor="#8C9786"
                  value={kataKunci}
                  onChangeText={setKataKunci}
                />
              </View>
            ) : null}

            <FlatList
              data={opsiTampil}
              keyExtractor={(item) => item.value}
              style={styles.list}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.emptyOpsiText}>
                  Tidak ada pilihan yang cocok.
                </Text>
              }
              renderItem={({ item }) => {
                const aktif = item.value === value;
                return (
                  <Pressable
                    style={({ pressed }) => [
                      styles.opsi,
                      aktif && styles.opsiAktif,
                      pressed && styles.opsiPressed,
                    ]}
                    onPress={() => {
                      onChange(item.value);
                      handleClose();
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: aktif }}
                    accessibilityLabel={item.label}
                  >
                    <View style={styles.fieldTeks}>
                      <Text style={styles.opsiLabel}>{item.label}</Text>
                      {item.deskripsi ? (
                        <Text style={styles.deskripsi}>{item.deskripsi}</Text>
                      ) : null}
                    </View>
                    {aktif ? <CheckIcon size={16} color="#2D3E2D" /> : null}
                  </Pressable>
                );
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  wajib: {
    color: '#DC2626',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D5E0D5',
    backgroundColor: '#FFFFFF',
  },
  fieldError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  fieldDisabled: {
    opacity: 0.6,
  },
  fieldTeks: {
    flex: 1,
  },
  nilai: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C281C',
  },
  placeholder: {
    fontSize: 14,
    color: '#8C9786',
  },
  deskripsi: {
    fontSize: 12,
    color: '#5A6B5A',
    marginTop: 2,
  },
  chevron: {
    fontSize: 16,
    color: '#4A5D4A',
  },
  errorText: {
    marginTop: 4,
    fontSize: 12,
    color: '#DC2626',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(28, 40, 28, 0.55)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 16,
    maxHeight: '75%',
  },
  sheetJudul: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C281C',
    marginBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2EBE0',
    paddingHorizontal: 11,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 13,
    color: '#1C281C',
  },
  list: {
    flexGrow: 0,
  },
  emptyOpsiText: {
    fontSize: 13,
    color: '#5A6B5A',
    textAlign: 'center',
    paddingVertical: 18,
  },
  opsi: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E4DD',
  },
  opsiAktif: {
    borderColor: '#2D3E2D',
    backgroundColor: '#F3F6EE',
  },
  opsiPressed: {
    opacity: 0.85,
  },
  opsiLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1C281C',
  },
});
