/**
 * @file bulk-insert-anggota-modal.tsx
 * @description Komponen bersama Insert Anggota (Praktikan / Asprak) ke lab terpilih,
 * mendukung mode Single (searchable list) dan Bulk (.xlsx/.csv + preview interaktif)
 * tanpa duplikasi kode antar peran (FR-48, FR-49).
 */

import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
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
import { SearchIcon } from '@/components/icons/praktikum-theme-icons';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import {
  PaginationControls,
  usePagination,
} from '@/components/pagination-controls';
import {
  BarisPreview,
  useBulkImportActions,
  validasiBarisBulkAnggota,
} from '@/hooks/use-aslab-bulk';
import { BarisBulkAnggota } from '@/services';
import { Laboratorium, User } from '@/types';

const ANGGOTA_FIELDS: readonly FieldDescriptor<BarisBulkAnggota>[] = [
  {
    key: 'email',
    label: 'Email',
    placeholder: 'nama@student.ac.id',
    keyboardType: 'email-address',
  },
  {
    key: 'nim',
    label: 'NIM (14 digit)',
    placeholder: '24060122140001',
    keyboardType: 'number-pad',
  },
  { key: 'nama', label: 'Nama (opsional verifikasi)', placeholder: 'Nama lengkap' },
];

export interface BulkInsertAnggotaModalProps {
  visible: boolean;
  peranTarget: 'praktikan' | 'asprak';
  lab: Laboratorium | null;
  semuaUser: readonly User[];
  submitting: boolean;
  onTambahAnggota: (usersToAdd: readonly User[]) => Promise<number>;
  onClose: () => void;
}

function BulkInsertAnggotaContent({
  peranTarget,
  lab,
  semuaUser,
  submitting,
  onTambahAnggota,
  onClose,
}: Omit<BulkInsertAnggotaModalProps, 'visible'>) {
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
  const [cari, setCari] = useState('');
  const [namaFile, setNamaFile] = useState<string | null>(null);
  const [barisList, setBarisList] = useState<BarisPreview<BarisBulkAnggota>[]>(
    []
  );

  const labelPeran = peranTarget === 'praktikan' ? 'Praktikan' : 'Asprak';
  const fieldLab = peranTarget === 'praktikan' ? 'praktikanIds' : 'asprakIds';
  const eksistingIds = useMemo(
    () => (lab ? lab[fieldLab] ?? [] : []),
    [lab, fieldLab]
  );

  const kandidatSingle = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return semuaUser.filter((u) => {
      if (u.peran !== peranTarget) return false;
      if (eksistingIds.includes(u.id)) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) ||
        u.nim.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [semuaUser, peranTarget, eksistingIds, cari]);

  const pagination = usePagination(kandidatSingle);

  if (!lab) return null;

  const revalidasi = (list: readonly BarisPreview<BarisBulkAnggota>[]) =>
    validasiBarisBulkAnggota(list, peranTarget, semuaUser, eksistingIds);

  const handleUnggah = async () => {
    const hasil = await pilihDanParse<BarisBulkAnggota>(peranTarget);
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
    key: keyof BarisBulkAnggota & string,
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

  const usersSiapSimpan = barisList
    .filter(
      (b): b is BarisPreview<BarisBulkAnggota> & { userCocok: User } =>
        b.accepted &&
        Object.keys(b.errors).length === 0 &&
        b.userCocok !== undefined
    )
    .map((b) => b.userCocok);

  const handleSimpanBulk = async () => {
    if (usersSiapSimpan.length === 0) {
      setErrorFile(`Tidak ada ${labelPeran.toLowerCase()} valid untuk disimpan.`);
      return;
    }
    setErrorFile(null);
    try {
      const jumlah = await onTambahAnggota(usersSiapSimpan);
      setStatusPesan(`${jumlah} ${labelPeran} ditambahkan ke ${lab.nama}.`);
      onClose();
    } catch (err) {
      setErrorFile(
        err instanceof Error ? err.message : 'Gagal menyimpan anggota.'
      );
    }
  };

  const handlePilihSingle = async (user: User) => {
    setErrorFile(null);
    try {
      await onTambahAnggota([user]);
      setStatusPesan(`${user.nama} ditambahkan ke ${lab.nama}.`);
    } catch (err) {
      setErrorFile(
        err instanceof Error ? err.message : 'Gagal menambahkan anggota.'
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
        <Text style={styles.title}>Insert {labelPeran} ke Lab</Text>
        <Text style={styles.subtitle}>
          {lab.nama}
          {lab.mataKuliah ? ` · ${lab.mataKuliah}` : ''}
        </Text>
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
              Single (Pilih Akun)
            </Text>
          </Pressable>
        </View>

        <KeyboardAwareScroll
          containerStyle={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardVerticalOffset={64}
        >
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

          {mode === 'single' ? (
            <View style={styles.singleWrap}>
              <View style={styles.searchBox}>
                <SearchIcon size={16} />
                <TextInput
                  style={styles.searchInput}
                  placeholder={`Cari nama, NIM, atau email ${labelPeran}...`}
                  placeholderTextColor="#8C9786"
                  value={cari}
                  onChangeText={setCari}
                />
              </View>

              {kandidatSingle.length === 0 ? (
                <Text style={styles.emptyText}>
                  Semua akun {labelPeran.toLowerCase()} terdaftar sudah berada di
                  lab ini atau tidak cocok dengan pencarian.
                </Text>
              ) : (
                <>
                  {pagination.itemsHalaman.map((user) => (
                    <View key={user.id} style={styles.userCard}>
                      <View style={styles.userInfo}>
                        <Text style={styles.userName}>{user.nama}</Text>
                        <Text style={styles.userMeta}>
                          {user.nim} · {user.email}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() => handlePilihSingle(user)}
                        disabled={submitting}
                        style={styles.addOneBtn}
                      >
                        <Text style={styles.addOneText}>+ Tambah</Text>
                      </Pressable>
                    </View>
                  ))}
                  <PaginationControls
                    halaman={pagination.halaman}
                    totalHalaman={pagination.totalHalaman}
                    totalItem={pagination.totalItem}
                    labelItem={labelPeran.toLowerCase()}
                    onSebelumnya={pagination.sebelumnya}
                    onBerikutnya={pagination.berikutnya}
                  />
                </>
              )}
            </View>
          ) : (
            <>
              <View style={styles.actionGrid}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => unduhTemplate(peranTarget, 'xlsx')}
                  disabled={memprosesFile || submitting}
                >
                  <Text style={styles.secondaryText}>Template .xlsx</Text>
                </Pressable>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => unduhTemplate(peranTarget, 'csv')}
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

              <BulkPreviewList
                barisList={barisList}
                fields={ANGGOTA_FIELDS}
                onToggleAccept={handleToggleAccept}
                onUpdateField={handleUpdateField}
                onTerimaSemuaValid={handleTerimaSemuaValid}
                disabled={submitting}
              />
            </>
          )}
        </KeyboardAwareScroll>

        <View style={styles.footerRow}>
          <Pressable
            style={[styles.footerBtn, styles.cancelBtn]}
            onPress={onClose}
            disabled={submitting}
          >
            <Text style={styles.cancelText}>Tutup</Text>
          </Pressable>
          {mode === 'bulk' ? (
            <Pressable
              style={[
                styles.footerBtn,
                styles.primaryBtn,
                (usersSiapSimpan.length === 0 || submitting) &&
                  styles.btnDisabled,
              ]}
              onPress={handleSimpanBulk}
              disabled={usersSiapSimpan.length === 0 || submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryText}>
                  Simpan ({usersSiapSimpan.length} {labelPeran})
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

export function BulkInsertAnggotaModal(props: BulkInsertAnggotaModalProps) {
  return (
    <Modal
      transparent
      visible={props.visible}
      animationType="slide"
      onRequestClose={props.onClose}
    >
      {props.visible ? (
        <BulkInsertAnggotaContent
          key={`${props.peranTarget}-${props.lab?.id ?? 'none'}`}
          peranTarget={props.peranTarget}
          lab={props.lab}
          semuaUser={props.semuaUser}
          submitting={props.submitting}
          onTambahAnggota={props.onTambahAnggota}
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
  singleWrap: {
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    height: 42,
    fontSize: 13,
    color: '#1C281C',
  },
  emptyText: {
    fontSize: 13,
    color: '#5A6B5A',
    textAlign: 'center',
    paddingVertical: 20,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 12,
  },
  userInfo: {
    flex: 1,
    gap: 2,
  },
  userName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1C281C',
  },
  userMeta: {
    fontSize: 12,
    color: '#5A6B5A',
  },
  addOneBtn: {
    backgroundColor: '#2D3E2D',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addOneText: {
    fontSize: 11,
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
    marginBottom: 10,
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
    marginBottom: 10,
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
