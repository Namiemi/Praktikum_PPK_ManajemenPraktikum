/**
 * @file import-anggota-view.tsx
 * @description Komponen tampilan bersama layar Import Praktikan & Import Asprak (v2).
 * Mendukung pemilihan/pembuatan kelas unik, bulk (.xlsx/.csv match email), dan single insert.
 */

import React from 'react';
import {
  ActivityIndicator,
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
import { KelasFormModal } from '@/components/aslab/kelas-form-modal';
import { DropdownSelect } from '@/components/dropdown-select';
import { ErrorState } from '@/components/error-state';
import { PlusIcon, SearchIcon } from '@/components/icons/praktikum-theme-icons';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import { useAslabImportAnggota } from '@/hooks/use-aslab-import-anggota';
import { BarisBulkAnggota } from '@/services';
import { PeranKelasAnggota } from '@/types';

const ANGGOTA_FIELDS: readonly FieldDescriptor<BarisBulkAnggota>[] = [
  { key: 'nama', label: 'Nama (verifikasi)', placeholder: 'Nama lengkap' },
  {
    key: 'nim',
    label: 'NIM (14 digit)',
    placeholder: '24060122140001',
    keyboardType: 'number-pad',
  },
  {
    key: 'email',
    label: 'Email (kunci pencocokan)',
    placeholder: 'nama@student.ac.id',
    keyboardType: 'email-address',
  },
];

export interface ImportAnggotaViewProps {
  peranTarget: PeranKelasAnggota;
  initialKelasId?: string;
}

export function ImportAnggotaView({
  peranTarget,
  initialKelasId,
}: ImportAnggotaViewProps) {
  const insets = useSafeAreaInsets();
  const labelPeran = peranTarget === 'praktikan' ? 'Praktikan' : 'Asprak';
  const state = useAslabImportAnggota(peranTarget, initialKelasId);

  if (state.loading) {
    return <LoadingState pesan={`Memuat data ${labelPeran.toLowerCase()}...`} />;
  }
  if (state.error) {
    return <ErrorState pesan={state.error} onRetry={state.retry} />;
  }

  return (
    <View style={styles.container}>
      <KeyboardAwareScroll
        containerStyle={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 24 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardVerticalOffset={80}
      >
        {/* 1. Pilih atau buat kelas unik */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>1. Pilih Kelas Tujuan</Text>
            <Pressable
              style={styles.newKelasBtn}
              onPress={() => {
                state.setKelasError(null);
                state.setKelasFormOpen(true);
              }}
            >
              <PlusIcon size={12} color="#2D3E2D" />
              <Text style={styles.newKelasBtnText}>Kelas Baru</Text>
            </Pressable>
          </View>

          {state.kelasList.length === 0 ? (
            <Text style={styles.emptyKelasText}>
              Belum ada kelas. Tekan &ldquo;+ Kelas Baru&rdquo; untuk membuat
              kelas unik terlebih dahulu.
            </Text>
          ) : (
            <DropdownSelect
              label=""
              placeholder="Pilih kelas tujuan..."
              searchable
              searchPlaceholder="Cari nama kelas..."
              opsi={state.kelasList.map((k) => ({
                value: k.id,
                label: k.nama,
              }))}
              value={state.effectiveKelasId || null}
              onChange={state.handleSelectKelas}
              disabled={state.submitting}
            />
          )}

          {state.selectedKelas ? (
            <Text style={styles.kelasMeta}>
              Terpilih: {state.selectedKelas.nama} · {state.eksistingCount}{' '}
              {labelPeran.toLowerCase()} terdaftar
            </Text>
          ) : null}
        </View>

        {/* 2. Mode Bulk / Single */}
        <View style={styles.modeRow}>
          <Pressable
            onPress={() => state.setMode('bulk')}
            style={[styles.modeBtn, state.mode === 'bulk' && styles.modeBtnAktif]}
          >
            <Text
              style={[
                styles.modeText,
                state.mode === 'bulk' && styles.modeTextAktif,
              ]}
            >
              Bulk (.xlsx / .csv)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => state.setMode('single')}
            style={[
              styles.modeBtn,
              state.mode === 'single' && styles.modeBtnAktif,
            ]}
          >
            <Text
              style={[
                styles.modeText,
                state.mode === 'single' && styles.modeTextAktif,
              ]}
            >
              Single (Pilih Akun)
            </Text>
          </Pressable>
        </View>

        {state.statusPesan ? (
          <View style={styles.infoBanner}>
            <Text style={styles.infoText}>{state.statusPesan}</Text>
          </View>
        ) : null}

        {state.errorFile ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{state.errorFile}</Text>
          </View>
        ) : null}

        {state.mode === 'single' ? (
          <View style={styles.singleWrap}>
            <View style={styles.searchBox}>
              <SearchIcon size={16} />
              <TextInput
                style={styles.searchInput}
                placeholder={`Cari nama, NIM, atau email ${labelPeran}...`}
                placeholderTextColor="#8C9786"
                value={state.cari}
                onChangeText={state.setCari}
              />
            </View>

            {state.kandidatSingle.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  {state.loadingUsers
                    ? `Memuat akun ${labelPeran.toLowerCase()}...`
                    : `Semua akun ${labelPeran.toLowerCase()} terdaftar di halaman ini sudah berada di kelas ini atau tidak cocok dengan pencarian.`}
                </Text>
                {state.cari.includes('@') && !state.loadingUsers ? (
                  <Pressable
                    style={styles.loadMoreBtn}
                    onPress={state.handleCariEmailServer}
                  >
                    <Text style={styles.loadMoreText}>
                      Cari Email Langsung di Server
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <>
                {state.singlePagination.itemsHalaman.map((user) => (
                  <View key={user.id} style={styles.userCard}>
                    <View style={styles.userInfo}>
                      <Text style={styles.userName}>{user.nama}</Text>
                      <Text style={styles.userMeta}>
                        {user.nim} · {user.email}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => state.handleTambahSingle(user)}
                      disabled={state.submitting || !state.selectedKelas}
                      style={styles.addOneBtn}
                    >
                      <Text style={styles.addOneText}>+ Tambah</Text>
                    </Pressable>
                  </View>
                ))}
                <PaginationControls
                  halaman={state.singlePagination.halaman}
                  totalHalaman={state.singlePagination.totalHalaman}
                  totalItem={state.singlePagination.totalItem}
                  labelItem={labelPeran.toLowerCase()}
                  onSebelumnya={state.singlePagination.sebelumnya}
                  onBerikutnya={state.singlePagination.berikutnya}
                  onKeHalaman={state.singlePagination.keHalaman}
                />
                {state.hasMoreUsers ? (
                  <Pressable
                    style={styles.loadMoreBtn}
                    onPress={state.handleMuatLebihBanyakUser}
                    disabled={state.loadingUsers}
                  >
                    <Text style={styles.loadMoreText}>
                      {state.loadingUsers
                        ? 'Memuat akun berikutnya...'
                        : 'Muat Lebih Banyak Akun'}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        ) : (
          <View>
            <Text style={styles.helperNote}>
              Format sheet: nama, nim, email. Sistem mencocokkan akun utama
              berdasarkan email dan menampilkan nama serta NIM di preview.
            </Text>
            <View style={styles.actionGrid}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => state.unduhTemplate(peranTarget, 'xlsx')}
                disabled={state.memprosesFile || state.submitting}
              >
                <Text style={styles.secondaryText}>Template .xlsx</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => state.unduhTemplate(peranTarget, 'csv')}
                disabled={state.memprosesFile || state.submitting}
              >
                <Text style={styles.secondaryText}>Template .csv</Text>
              </Pressable>
            </View>

            <Pressable
              style={styles.uploadBtn}
              onPress={state.handleUnggah}
              disabled={
                state.memprosesFile ||
                state.memvalidasiEmail ||
                state.submitting
              }
            >
              {state.memprosesFile || state.memvalidasiEmail ? (
                <ActivityIndicator size="small" color="#2D3E2D" />
              ) : (
                <Text style={styles.uploadText}>
                  {state.namaFile
                    ? `Ganti File (${state.namaFile})`
                    : 'Unggah File .xlsx / .csv'}
                </Text>
              )}
            </Pressable>

            <BulkPreviewList
              barisList={state.barisList}
              fields={ANGGOTA_FIELDS}
              onToggleAccept={state.handleToggleAccept}
              onUpdateField={state.handleUpdateField}
              onTerimaSemuaValid={state.handleTerimaSemuaValid}
              disabled={state.submitting}
            />

            {state.barisList.length > 0 ? (
              <Pressable
                style={[
                  styles.saveBulkBtn,
                  (state.usersSiapSimpan.length === 0 ||
                    state.submitting ||
                    !state.selectedKelas) &&
                    styles.btnDisabled,
                ]}
                onPress={state.handleSimpanBulk}
                disabled={
                  state.usersSiapSimpan.length === 0 ||
                  state.submitting ||
                  !state.selectedKelas
                }
              >
                {state.submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveBulkText}>
                    Simpan ({state.usersSiapSimpan.length} {labelPeran})
                  </Text>
                )}
              </Pressable>
            ) : null}
          </View>
        )}
      </KeyboardAwareScroll>

      <KelasFormModal
        visible={state.kelasFormOpen}
        editingKelas={null}
        submitting={state.submitting}
        errorMessage={state.kelasError}
        onSubmit={state.handleBuatKelasBaru}
        onClose={() => state.setKelasFormOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FDFBF7' },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, gap: 12 },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 14,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#1C281C' },
  newKelasBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  newKelasBtnText: { fontSize: 11, fontWeight: '700', color: '#2D3E2D' },
  emptyKelasText: { fontSize: 12, color: '#5A6B5A', lineHeight: 18 },
  kelasMeta: { fontSize: 11, fontWeight: '600', color: '#4A5D4A' },
  emptyWrap: { gap: 8, alignItems: 'center' },
  loadMoreBtn: {
    alignSelf: 'center',
    backgroundColor: '#EEF2EC',
    borderWidth: 1,
    borderColor: '#D0DCCF',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 4,
  },
  loadMoreText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#263B29',
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: '#EAE8E1',
    borderRadius: 12,
    padding: 3,
  },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  modeBtnAktif: { backgroundColor: '#FFFFFF' },
  modeText: { fontSize: 12, fontWeight: '600', color: '#5A6B5A' },
  modeTextAktif: { color: '#1C281C', fontWeight: '700' },
  infoBanner: { backgroundColor: '#E5EAD7', borderRadius: 12, padding: 11 },
  infoText: { fontSize: 12, fontWeight: '600', color: '#2D3E2D' },
  errorBanner: { backgroundColor: '#F4DFDA', borderRadius: 12, padding: 11 },
  errorText: { fontSize: 12, fontWeight: '600', color: '#9E3B2B' },
  singleWrap: { gap: 10 },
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
  searchInput: { flex: 1, height: 42, fontSize: 13, color: '#1C281C' },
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
  userInfo: { flex: 1, gap: 2 },
  userName: { fontSize: 14, fontWeight: '700', color: '#1C281C' },
  userMeta: { fontSize: 12, color: '#5A6B5A' },
  addOneBtn: {
    backgroundColor: '#2D3E2D',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addOneText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  helperNote: { fontSize: 12, color: '#5A6B5A', marginBottom: 10, lineHeight: 17 },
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
  saveBulkBtn: {
    marginTop: 14,
    backgroundColor: '#2D3E2D',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBulkText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  btnDisabled: { opacity: 0.55 },
});
