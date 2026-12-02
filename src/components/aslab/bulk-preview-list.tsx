/**
 * @file bulk-preview-list.tsx
 * @description Daftar preview interaktif baris bulk insert di dalam ScrollView:
 * ringkasan jumlah, toggle Accept/Deny per baris, edit inline, dan error validasi (FR-49).
 */

import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

import { BarisPreview } from '@/hooks/use-aslab-bulk';
import { BarisBulkImport } from '@/services';

export interface FieldDescriptor<T extends BarisBulkImport> {
  key: keyof T & string;
  label: string;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
}

export interface BulkPreviewListProps<T extends BarisBulkImport> {
  barisList: readonly BarisPreview<T>[];
  fields: readonly FieldDescriptor<T>[];
  onToggleAccept: (id: string) => void;
  onUpdateField: (id: string, key: keyof T & string, value: string) => void;
  onTerimaSemuaValid?: () => void;
  disabled?: boolean;
}

export function BulkPreviewList<T extends BarisBulkImport>({
  barisList,
  fields,
  onToggleAccept,
  onUpdateField,
  onTerimaSemuaValid,
  disabled = false,
}: BulkPreviewListProps<T>) {
  if (barisList.length === 0) return null;

  const total = barisList.length;
  const jumlahError = barisList.filter(
    (b) => Object.keys(b.errors).length > 0
  ).length;
  const jumlahDitolak = barisList.filter((b) => !b.accepted).length;
  const jumlahSiap = barisList.filter(
    (b) => b.accepted && Object.keys(b.errors).length === 0
  ).length;

  return (
    <View style={styles.container}>
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          Ringkasan Preview ({total} baris)
        </Text>
        <View style={styles.summaryRow}>
          <View style={[styles.badge, styles.badgeValid]}>
            <Text style={styles.badgeValidText}>Siap: {jumlahSiap}</Text>
          </View>
          <View style={[styles.badge, styles.badgeError]}>
            <Text style={styles.badgeErrorText}>Error: {jumlahError}</Text>
          </View>
          <View style={[styles.badge, styles.badgeMuted]}>
            <Text style={styles.badgeMutedText}>Ditolak: {jumlahDitolak}</Text>
          </View>
        </View>
        {onTerimaSemuaValid ? (
          <Pressable
            onPress={onTerimaSemuaValid}
            disabled={disabled}
            style={styles.acceptAllBtn}
          >
            <Text style={styles.acceptAllText}>Terima Semua Baris Valid</Text>
          </Pressable>
        ) : null}
      </View>

      {barisList.map((baris) => {
        const adaError = Object.keys(baris.errors).length > 0;
        const rowError = baris.errors._row;

        return (
          <View
            key={baris.id}
            style={[
              styles.rowCard,
              !baris.accepted && styles.rowCardDenied,
              baris.accepted && adaError && styles.rowCardError,
            ]}
          >
            <View style={styles.rowHeader}>
              <View style={styles.rowHeaderLeft}>
                <Text style={styles.rowNum}>Baris #{baris.nomorBaris}</Text>
                {baris.userCocok ? (
                  <Text style={styles.matchedText} numberOfLines={1}>
                    Cocok: {baris.userCocok.nama} ({baris.userCocok.peran})
                  </Text>
                ) : null}
              </View>

              <Pressable
                onPress={() => onToggleAccept(baris.id)}
                disabled={disabled}
                style={[
                  styles.togglePill,
                  baris.accepted ? styles.toggleAccept : styles.toggleDeny,
                ]}
                accessibilityRole="switch"
                accessibilityState={{ checked: baris.accepted }}
              >
                <Text
                  style={[
                    styles.toggleText,
                    baris.accepted
                      ? styles.toggleAcceptText
                      : styles.toggleDenyText,
                  ]}
                >
                  {baris.accepted ? 'Accept' : 'Deny'}
                </Text>
              </Pressable>
            </View>

            {rowError ? (
              <View style={styles.rowErrorBox}>
                <Text style={styles.rowErrorText}>{rowError}</Text>
              </View>
            ) : null}

            <View style={styles.fieldsWrap}>
              {fields.map((field) => {
                const rawVal = String(
                  (baris.data as unknown as Record<string, string>)[field.key] ?? ''
                );
                const errField = baris.errors[field.key];
                return (
                  <View key={field.key} style={styles.fieldItem}>
                    <Text style={styles.fieldLabel}>{field.label}</Text>
                    <TextInput
                      style={[
                        styles.fieldInput,
                        !!errField && styles.fieldInputError,
                      ]}
                      value={rawVal}
                      placeholder={field.placeholder ?? field.label}
                      placeholderTextColor="#8C9786"
                      keyboardType={field.keyboardType ?? 'default'}
                      onChangeText={(val) =>
                        onUpdateField(baris.id, field.key, val)
                      }
                      editable={!disabled}
                    />
                    {errField ? (
                      <Text style={styles.fieldErrorText}>{errField}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    marginTop: 12,
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
    gap: 8,
  },
  summaryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C281C',
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeValid: {
    backgroundColor: '#C8D7B8',
  },
  badgeValidText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1C281C',
  },
  badgeError: {
    backgroundColor: '#F4DFDA',
  },
  badgeErrorText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9E3B2B',
  },
  badgeMuted: {
    backgroundColor: '#EAE8E1',
  },
  badgeMutedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A6B5A',
  },
  acceptAllBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  acceptAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#344E38',
  },
  rowCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#D5E0D5',
    padding: 12,
    gap: 8,
  },
  rowCardDenied: {
    backgroundColor: '#F6F5F0',
    borderColor: '#E6E4DD',
    opacity: 0.72,
  },
  rowCardError: {
    borderColor: '#D98A7C',
    backgroundColor: '#FFFDFC',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowHeaderLeft: {
    flex: 1,
    gap: 2,
  },
  rowNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C281C',
  },
  matchedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#344E38',
  },
  togglePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  toggleAccept: {
    backgroundColor: '#2D3E2D',
  },
  toggleDeny: {
    backgroundColor: '#EAE8E1',
  },
  toggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  toggleAcceptText: {
    color: '#FFFFFF',
  },
  toggleDenyText: {
    color: '#5A6B5A',
  },
  rowErrorBox: {
    backgroundColor: '#F4DFDA',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rowErrorText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  fieldsWrap: {
    gap: 8,
  },
  fieldItem: {
    gap: 3,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A6B5A',
  },
  fieldInput: {
    height: 38,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    backgroundColor: '#FAF9F5',
    paddingHorizontal: 10,
    fontSize: 13,
    color: '#1C281C',
  },
  fieldInputError: {
    borderColor: '#B84A39',
    backgroundColor: '#FDF4F2',
  },
  fieldErrorText: {
    fontSize: 11,
    color: '#9E3B2B',
  },
});
