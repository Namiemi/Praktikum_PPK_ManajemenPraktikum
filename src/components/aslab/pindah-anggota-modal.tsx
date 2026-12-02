/**
 * @file pindah-anggota-modal.tsx
 * @description Modal perpindahan Praktikan atau Asprak antar laboratorium secara
 * atomik tanpa memindahkan jadwal praktikum (FR-50, SRS-60).
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckIcon } from '@/components/icons/praktikum-theme-icons';
import { Laboratorium, User } from '@/types';

export interface PindahAnggotaModalProps {
  visible: boolean;
  user: User | null;
  labAsal: Laboratorium | null;
  field: 'praktikanIds' | 'asprakIds';
  semuaLab: readonly Laboratorium[];
  submitting: boolean;
  onConfirm: (labTujuan: Laboratorium) => Promise<void>;
  onClose: () => void;
}

function PindahAnggotaContent({
  user,
  labAsal,
  field,
  semuaLab,
  submitting,
  onConfirm,
  onClose,
}: Omit<PindahAnggotaModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const [selectedLabId, setSelectedLabId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user || !labAsal) return null;

  const kandidatLab = semuaLab.filter((l) => l.id !== labAsal.id);
  const labTujuan = kandidatLab.find((l) => l.id === selectedLabId) ?? null;
  const labelPeran = field === 'praktikanIds' ? 'Praktikan' : 'Asprak';

  const handleSubmit = async () => {
    if (!labTujuan) {
      setError('Pilih laboratorium tujuan terlebih dahulu.');
      return;
    }
    setError(null);
    try {
      await onConfirm(labTujuan);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memindahkan anggota.'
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
        <Text style={styles.title}>Pindah {labelPeran}</Text>
        <View style={styles.divider} />

        <View style={styles.infoCard}>
          <Text style={styles.memberName}>{user.nama}</Text>
          <Text style={styles.memberMeta}>
            {user.nim} · {user.email}
          </Text>
          <Text style={styles.fromLab}>
            Dari: {labAsal.nama}
            {labAsal.mataKuliah ? ` (${labAsal.mataKuliah})` : ''}
          </Text>
        </View>

        <View style={styles.noteBox}>
          <Text style={styles.noteText}>
            Hanya keanggotaan laboratorium yang dipindahkan. Jadwal dan sesi
            praktikum tidak ikut dipindahkan.
          </Text>
        </View>

        {error ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        <Text style={styles.sectionLabel}>Pilih Laboratorium Tujuan</Text>
        <ScrollView
          style={styles.labList}
          showsVerticalScrollIndicator={false}
        >
          {kandidatLab.length === 0 ? (
            <Text style={styles.emptyText}>
              Belum ada laboratorium lain yang tersedia.
            </Text>
          ) : (
            kandidatLab.map((lab) => {
              const sudahAda = (lab[field] ?? []).includes(user.id);
              const aktif = selectedLabId === lab.id;
              return (
                <Pressable
                  key={lab.id}
                  disabled={sudahAda || submitting}
                  onPress={() => {
                    setSelectedLabId(lab.id);
                    setError(null);
                  }}
                  style={[
                    styles.labOption,
                    aktif && styles.labOptionActive,
                    sudahAda && styles.labOptionDisabled,
                  ]}
                >
                  <View style={styles.labInfo}>
                    <Text style={styles.labName}>{lab.nama}</Text>
                    <Text style={styles.labMeta}>
                      {lab.mataKuliah || 'Umum'} · {lab.lokasi}
                      {sudahAda ? ' · Sudah terdaftar' : ''}
                    </Text>
                  </View>
                  {aktif ? <CheckIcon size={16} color="#2D3E2D" /> : null}
                </Pressable>
              );
            })
          )}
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
            style={[
              styles.btn,
              styles.primaryBtn,
              (!labTujuan || submitting) && styles.btnDisabled,
            ]}
            onPress={handleSubmit}
            disabled={!labTujuan || submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.primaryText}>Pindahkan</Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function PindahAnggotaModal(props: PindahAnggotaModalProps) {
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
    >
      {props.visible ? (
        <PindahAnggotaContent
          key={`${props.user?.id ?? 'none'}-${props.labAsal?.id ?? 'none'}`}
          user={props.user}
          labAsal={props.labAsal}
          field={props.field}
          semuaLab={props.semuaLab}
          submitting={props.submitting}
          onConfirm={props.onConfirm}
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
    maxHeight: '85%',
    alignSelf: 'center',
    backgroundColor: '#FAF9F5',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 12,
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
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
    gap: 2,
  },
  memberName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C281C',
  },
  memberMeta: {
    fontSize: 12,
    color: '#5A6B5A',
  },
  fromLab: {
    fontSize: 12,
    fontWeight: '600',
    color: '#344E38',
    marginTop: 4,
  },
  noteBox: {
    backgroundColor: '#E5EAD7',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  noteText: {
    fontSize: 11,
    color: '#2D3E2D',
    lineHeight: 16,
  },
  errorBanner: {
    backgroundColor: '#F4DFDA',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2E3E2E',
    marginTop: 14,
    marginBottom: 8,
  },
  labList: {
    maxHeight: 240,
  },
  emptyText: {
    fontSize: 13,
    color: '#5A6B5A',
    textAlign: 'center',
    paddingVertical: 16,
  },
  labOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
    marginBottom: 8,
  },
  labOptionActive: {
    borderColor: '#2D3E2D',
    backgroundColor: '#EEF3E6',
  },
  labOptionDisabled: {
    opacity: 0.5,
  },
  labInfo: {
    flex: 1,
    gap: 2,
  },
  labName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C281C',
  },
  labMeta: {
    fontSize: 12,
    color: '#5A6B5A',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  btn: {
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
