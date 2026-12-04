/**
 * @file kelas-anggota-modal.tsx
 * @description Modal daftar peserta kelas (`Praktikan` & `Asprak`) dengan pagination.
 * Dipakai bersama oleh Aslab (bisa hapus & shortcut import) dan Asprak (mode read-only).
 */

import React, { useMemo, useState } from 'react';
import {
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

import { SearchIcon } from '@/components/icons/praktikum-theme-icons';
import {
  PaginationControls,
  usePagination,
} from '@/components/pagination-controls';
import { useAndroidKeyboardHeight } from '@/hooks/use-keyboard-height';
import { Kelas, KelasAnggota } from '@/types';

export interface KelasAnggotaModalProps {
  visible: boolean;
  kelas: Kelas | null;
  praktikan: readonly KelasAnggota[];
  asprak: readonly KelasAnggota[];
  readOnly?: boolean;
  submitting?: boolean;
  onHapusAnggota?: (anggota: KelasAnggota) => void;
  onOpenImportPraktikan?: (kelasId: string) => void;
  onOpenImportAsprak?: (kelasId: string) => void;
  onClose: () => void;
}

function KelasAnggotaContent({
  kelas,
  praktikan,
  asprak,
  readOnly = false,
  submitting = false,
  onHapusAnggota,
  onOpenImportPraktikan,
  onOpenImportAsprak,
  onClose,
}: Omit<KelasAnggotaModalProps, 'visible'>) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useAndroidKeyboardHeight();
  const [tab, setTab] = useState<'praktikan' | 'asprak'>('praktikan');
  const [kataKunci, setKataKunci] = useState('');

  const sumberAktif = tab === 'praktikan' ? praktikan : asprak;
  const daftarAktif = useMemo(() => {
    const q = kataKunci.trim().toLowerCase();
    if (!q) return sumberAktif;
    return sumberAktif.filter(
      (a) =>
        a.userNama.toLowerCase().includes(q) ||
        a.userNim.toLowerCase().includes(q) ||
        a.userEmail.toLowerCase().includes(q)
    );
  }, [sumberAktif, kataKunci]);
  const pagination = usePagination(daftarAktif);

  if (!kelas) return null;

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
        style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 12 }]}
      >
        <View style={styles.dragHandle} />
        <Text style={styles.title}>{kelas.nama}</Text>
        <Text style={styles.subtitle}>
          {readOnly ? 'Daftar Peserta Kelas' : `ID: ${kelas.id}`}
        </Text>
        <View style={styles.divider} />

        <View style={styles.tabRow}>
          <Pressable
            onPress={() => setTab('praktikan')}
            style={[styles.tabBtn, tab === 'praktikan' && styles.tabBtnAktif]}
          >
            <Text
              style={[
                styles.tabText,
                tab === 'praktikan' && styles.tabTextAktif,
              ]}
            >
              Praktikan ({praktikan.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('asprak')}
            style={[styles.tabBtn, tab === 'asprak' && styles.tabBtnAktif]}
          >
            <Text
              style={[styles.tabText, tab === 'asprak' && styles.tabTextAktif]}
            >
              Asprak ({asprak.length})
            </Text>
          </Pressable>
        </View>

        {!readOnly ? (
          <Pressable
            style={styles.importBtn}
            onPress={() => {
              if (tab === 'praktikan') onOpenImportPraktikan?.(kelas.id);
              else onOpenImportAsprak?.(kelas.id);
            }}
          >
            <Text style={styles.importBtnText}>
              + Import {tab === 'praktikan' ? 'Praktikan' : 'Asprak'} ke Kelas Ini
            </Text>
          </Pressable>
        ) : null}

        {sumberAktif.length > 0 ? (
          <View style={styles.searchBox}>
            <SearchIcon size={15} />
            <TextInput
              style={styles.searchInput}
              placeholder={`Cari nama, NIM, atau email ${tab}...`}
              placeholderTextColor="#8C9786"
              value={kataKunci}
              onChangeText={setKataKunci}
            />
          </View>
        ) : null}

        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {daftarAktif.length === 0 ? (
            <Text style={styles.emptyText}>
              {sumberAktif.length === 0
                ? `Belum ada ${tab === 'praktikan' ? 'praktikan' : 'asprak'} di kelas ini.`
                : 'Tidak ada peserta yang cocok dengan pencarian.'}
            </Text>
          ) : (
            <>
              {pagination.itemsHalaman.map((anggota) => (
                <View key={anggota.id} style={styles.memberCard}>
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{anggota.userNama}</Text>
                    <Text style={styles.memberMeta}>
                      {anggota.userNim} · {anggota.userEmail}
                    </Text>
                  </View>
                  {!readOnly && onHapusAnggota ? (
                    <Pressable
                      style={styles.removeBtn}
                      disabled={submitting}
                      onPress={() => onHapusAnggota(anggota)}
                    >
                      <Text style={styles.removeBtnText}>Keluarkan</Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
              <PaginationControls
                halaman={pagination.halaman}
                totalHalaman={pagination.totalHalaman}
                totalItem={pagination.totalItem}
                labelItem={tab}
                onSebelumnya={pagination.sebelumnya}
                onBerikutnya={pagination.berikutnya}
                onKeHalaman={pagination.keHalaman}
              />
            </>
          )}
        </ScrollView>

        <Pressable style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeText}>Tutup</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

export function KelasAnggotaModal(props: KelasAnggotaModalProps) {
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
    >
      {props.visible ? (
        <KelasAnggotaContent
          key={props.kelas?.id ?? 'none'}
          kelas={props.kelas}
          praktikan={props.praktikan}
          asprak={props.asprak}
          readOnly={props.readOnly}
          submitting={props.submitting}
          onHapusAnggota={props.onHapusAnggota}
          onOpenImportPraktikan={props.onOpenImportPraktikan}
          onOpenImportAsprak={props.onOpenImportAsprak}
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
    height: '86%',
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
  subtitle: {
    fontSize: 12,
    color: '#5A6B5A',
    textAlign: 'center',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#EAECE3',
    marginVertical: 12,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 12,
    padding: 3,
    marginBottom: 10,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabBtnAktif: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#5A6B5A' },
  tabTextAktif: { color: '#1C281C', fontWeight: '700' },
  importBtn: {
    backgroundColor: '#344E38',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  importBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2EBE0',
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 13,
    color: '#1C281C',
  },
  list: { flex: 1 },
  listContent: { gap: 8, paddingBottom: 12 },
  emptyText: {
    fontSize: 13,
    color: '#5A6B5A',
    textAlign: 'center',
    paddingVertical: 24,
  },
  memberCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
  },
  memberInfo: { flex: 1, gap: 2 },
  memberName: { fontSize: 14, fontWeight: '700', color: '#1C281C' },
  memberMeta: { fontSize: 11, color: '#5A6B5A' },
  removeBtn: {
    backgroundColor: '#F4DFDA',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  removeBtnText: { fontSize: 11, fontWeight: '700', color: '#9E3B2B' },
  closeBtn: {
    backgroundColor: '#2D3E2D',
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 8,
  },
  closeText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
});
