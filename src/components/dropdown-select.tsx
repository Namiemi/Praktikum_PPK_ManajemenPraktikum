/**
 * @file dropdown-select.tsx
 * @description Dropdown pemilih satu opsi berbentuk field ringkas yang membuka daftar
 * opsi di modal (FR-53, SRS-50). Dipakai pemilihan sesi pada form pengajuan izin.
 */

import React, { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '@/components/icons/praktikum-theme-icons';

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
}: DropdownSelectProps) {
  const insets = useSafeAreaInsets();
  const [terbuka, setTerbuka] = useState(false);
  const terpilih = opsi.find((o) => o.value === value);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.wajib}> *</Text> : null}
      </Text>

      <Pressable
        style={[styles.field, !!error && styles.fieldError, disabled && styles.fieldDisabled]}
        onPress={() => setTerbuka(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${terpilih?.label ?? placeholder}`}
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
        onRequestClose={() => setTerbuka(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setTerbuka(false)}>
          <Pressable
            style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.sheetJudul}>{label}</Text>
            <FlatList
              data={opsi}
              keyExtractor={(item) => item.value}
              style={styles.list}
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
                      setTerbuka(false);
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
          </Pressable>
        </Pressable>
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
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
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
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  placeholder: {
    fontSize: 15,
    color: '#9CA3AF',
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
  sheet: {
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 16,
    maxHeight: '70%',
  },
  sheetJudul: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1C281C',
    marginBottom: 10,
  },
  list: {
    flexGrow: 0,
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
