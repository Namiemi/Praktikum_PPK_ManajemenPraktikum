import React, { useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AslabLabFormModal } from '@/components/aslab/aslab-lab-form-modal';
import { BulkInsertAsprakModal } from '@/components/aslab/bulk-insert-asprak-modal';
import { BulkInsertLabModal } from '@/components/aslab/bulk-insert-lab-modal';
import { BulkInsertPraktikanModal } from '@/components/aslab/bulk-insert-praktikan-modal';
import { LabDetailModal } from '@/components/aslab/lab-detail-modal';
import { PindahAnggotaModal } from '@/components/aslab/pindah-anggota-modal';
import { ConfirmModal } from '@/components/confirm-modal';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import {
  CardCornerLeafOrnament,
  MapPinIcon,
  PencilIcon,
  PilihPeranWaveTop,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from '@/components/icons/praktikum-theme-icons';
import { LoadingState } from '@/components/loading-state';
import { PaginationControls } from '@/components/pagination-controls';
import { TabHeader } from '@/components/tab-header';
import { useAslabLab } from '@/hooks/use-aslab-lab';
import {
  GRACE_PERIOD_MENIT_DEFAULT,
  Laboratorium,
  NOMINAL_DENDA_DEFAULT,
  User,
} from '@/types';

export default function AslabLaboratoriumScreen() {
  const {
    currentUser,
    laboratoriumList,
    praktikanList,
    asprakList,
    semuaPengguna,
    daftarMataKuliah,
    kataKunci,
    setKataKunci,
    mataKuliahFilter,
    setMataKuliahFilter,
    filteredLabs,
    pagination,
    loading,
    error,
    retry,
    formOpen,
    editingLab,
    deletingLab,
    detailLab,
    setDetailLabId,
    submitting,
    actionError,
    locationStatus,
    locationMessage,
    handleOpenTambah,
    handleOpenUbah,
    handleCloseForm,
    handleClearLocationStatus,
    handleAmbilLokasiSaatIni,
    handleSimpanLab,
    handleSimpanBulkLab,
    handleTambahAnggotaLab,
    handlePindahAnggotaLab,
    handleRequestHapus,
    handleCancelHapus,
    handleConfirmHapus,
  } = useAslabLab();

  const [bulkLabOpen, setBulkLabOpen] = useState(false);
  const [defaultMkSingle, setDefaultMkSingle] = useState<string>('');
  const [insertPraktikanOpen, setInsertPraktikanOpen] = useState(false);
  const [insertAsprakOpen, setInsertAsprakOpen] = useState(false);
  const [pindahTarget, setPindahTarget] = useState<{
    user: User;
    field: 'praktikanIds' | 'asprakIds';
  } | null>(null);

  if (loading) return <LoadingState pesan="Memuat daftar laboratorium..." />;
  if (error) return <ErrorState pesan={error} onRetry={retry} />;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.waveTopWrapper} pointerEvents="none">
        <PilihPeranWaveTop width="100%" height={175} />
      </View>

      <FlatList
        data={pagination.itemsHalaman}
        style={styles.list}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <TabHeader
              userId={currentUser?.id}
              nama={currentUser?.nama ?? 'Aslab'}
              title="Laboratorium"
              isAsisten
              rightSlot={
                <View style={styles.headerActions}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.bulkButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => setBulkLabOpen(true)}
                  >
                    <Text style={styles.bulkButtonText}>Bulk</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.addButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      setDefaultMkSingle('');
                      handleOpenTambah();
                    }}
                  >
                    <PlusIcon size={14} color="#FFFFFF" />
                    <Text style={styles.addButtonText}>Lab</Text>
                  </Pressable>
                </View>
              }
            >
              {actionError && !formOpen && !deletingLab ? (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorBannerText}>{actionError}</Text>
                </View>
              ) : null}
            </TabHeader>

            <View style={styles.searchBox}>
              <SearchIcon size={16} />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari nama lab, mata kuliah, atau lokasi"
                placeholderTextColor="#8C9786"
                value={kataKunci}
                onChangeText={setKataKunci}
              />
            </View>

            {daftarMataKuliah.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRow}
              >
                <Pressable
                  onPress={() => setMataKuliahFilter(null)}
                  style={[
                    styles.filterChip,
                    !mataKuliahFilter && styles.filterChipAktif,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      !mataKuliahFilter && styles.filterChipTextAktif,
                    ]}
                  >
                    Semua ({laboratoriumList.length})
                  </Text>
                </Pressable>
                {daftarMataKuliah.map((mk) => {
                  const aktif = mataKuliahFilter === mk;
                  return (
                    <Pressable
                      key={mk}
                      onPress={() => setMataKuliahFilter(aktif ? null : mk)}
                      style={[
                        styles.filterChip,
                        aktif && styles.filterChipAktif,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          aktif && styles.filterChipTextAktif,
                        ]}
                      >
                        {mk}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <Text style={styles.sectionTitle}>
              Daftar Laboratorium ({filteredLabs.length})
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <AslabLabCard
            lab={item}
            onDetail={() => setDetailLabId(item.id)}
            onEdit={() => {
              setDefaultMkSingle('');
              handleOpenUbah(item);
            }}
            onDelete={() => handleRequestHapus(item)}
          />
        )}
        ListFooterComponent={
          <PaginationControls
            halaman={pagination.halaman}
            totalHalaman={pagination.totalHalaman}
            totalItem={pagination.totalItem}
            labelItem="laboratorium"
            onSebelumnya={pagination.sebelumnya}
            onBerikutnya={pagination.berikutnya}
          />
        }
        ListEmptyComponent={
          <EmptyState
            variant="schedule"
            judul="Belum Ada Laboratorium"
            deskripsi="Tambahkan laboratorium secara single atau bulk (.xlsx/.csv) untuk memulai pengelolaan praktikum."
          />
        }
      />

      <AslabLabFormModal
        visible={formOpen}
        editingLab={editingLab}
        defaultMataKuliah={defaultMkSingle}
        daftarMataKuliah={daftarMataKuliah}
        submitting={submitting}
        errorMessage={actionError}
        locationStatus={locationStatus}
        locationMessage={locationMessage}
        onRequestCurrentLocation={handleAmbilLokasiSaatIni}
        onClearLocationStatus={handleClearLocationStatus}
        onSubmit={handleSimpanLab}
        onClose={handleCloseForm}
      />

      <BulkInsertLabModal
        visible={bulkLabOpen}
        daftarMataKuliah={daftarMataKuliah}
        labEksisting={laboratoriumList}
        submitting={submitting}
        onSubmitBulk={handleSimpanBulkLab}
        onSwitchToSingle={(mk) => {
          setBulkLabOpen(false);
          setDefaultMkSingle(mk);
          handleOpenTambah();
        }}
        onClose={() => setBulkLabOpen(false)}
      />

      <LabDetailModal
        visible={detailLab !== null}
        lab={detailLab}
        praktikanList={praktikanList}
        asprakList={asprakList}
        onOpenInsertPraktikan={() => setInsertPraktikanOpen(true)}
        onOpenInsertAsprak={() => setInsertAsprakOpen(true)}
        onRequestPindah={(user, field) => setPindahTarget({ user, field })}
        onClose={() => setDetailLabId(null)}
      />

      <BulkInsertPraktikanModal
        visible={insertPraktikanOpen && detailLab !== null}
        lab={detailLab}
        semuaUser={semuaPengguna}
        submitting={submitting}
        onTambahAnggota={(users) =>
          detailLab
            ? handleTambahAnggotaLab(detailLab, 'praktikanIds', users)
            : Promise.resolve(0)
        }
        onClose={() => setInsertPraktikanOpen(false)}
      />

      <BulkInsertAsprakModal
        visible={insertAsprakOpen && detailLab !== null}
        lab={detailLab}
        semuaUser={semuaPengguna}
        submitting={submitting}
        onTambahAnggota={(users) =>
          detailLab
            ? handleTambahAnggotaLab(detailLab, 'asprakIds', users)
            : Promise.resolve(0)
        }
        onClose={() => setInsertAsprakOpen(false)}
      />

      <PindahAnggotaModal
        visible={pindahTarget !== null && detailLab !== null}
        user={pindahTarget?.user ?? null}
        labAsal={detailLab}
        field={pindahTarget?.field ?? 'praktikanIds'}
        semuaLab={laboratoriumList}
        submitting={submitting}
        onConfirm={async (labTujuan) => {
          if (!detailLab || !pindahTarget) return;
          await handlePindahAnggotaLab({
            labAsal: detailLab,
            labTujuan,
            field: pindahTarget.field,
            user: pindahTarget.user,
          });
        }}
        onClose={() => setPindahTarget(null)}
      />

      <ConfirmModal
        visible={deletingLab !== null}
        title="Hapus Laboratorium?"
        message={
          deletingLab
            ? `Hapus '${deletingLab.nama}'? Keanggotaan lab pada pengguna terkait akan ikut dibersihkan.`
            : ''
        }
        confirmText="Ya, Hapus"
        cancelText="Batal"
        variant="danger"
        isDestructive
        onConfirm={handleConfirmHapus}
        onCancel={handleCancelHapus}
      />
    </SafeAreaView>
  );
}

function AslabLabCard({
  lab,
  onDetail,
  onEdit,
  onDelete,
}: {
  lab: Laboratorium;
  onDetail: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const grace = lab.gracePeriodMenit ?? GRACE_PERIOD_MENIT_DEFAULT;
  const denda = lab.nominalDenda ?? NOMINAL_DENDA_DEFAULT;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={onDetail}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleWrap}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {lab.nama}
          </Text>
          {lab.mataKuliah ? (
            <Text style={styles.mkText}>{lab.mataKuliah}</Text>
          ) : null}
        </View>
        <View style={styles.radiusPill}>
          <Text style={styles.radiusPillText}>Radius {lab.radius} m</Text>
        </View>
      </View>

      <View style={styles.infoRow}>
        <MapPinIcon size={13} color="#5A6B5A" />
        <Text style={styles.lokasiText} numberOfLines={1}>
          {lab.lokasi || 'Lokasi belum diisi'}
        </Text>
      </View>

      <Text style={styles.policyText}>
        Toleransi {grace} mnt · Denda Rp {denda.toLocaleString('id-ID')}
      </Text>
      <Text style={styles.memberSummary}>
        Praktikan: {(lab.praktikanIds ?? []).length} · Asprak:{' '}
        {(lab.asprakIds ?? []).length}
      </Text>

      <View style={styles.actionRow}>
        <Pressable style={styles.detailPill} onPress={onDetail}>
          <Text style={styles.detailPillText}>Anggota</Text>
        </Pressable>
        <Pressable style={styles.editPill} onPress={onEdit}>
          <PencilIcon size={13} color="#3E543E" />
          <Text style={styles.editPillText}>Ubah</Text>
        </Pressable>
        <Pressable style={styles.deletePill} onPress={onDelete}>
          <TrashIcon size={13} color="#9E3B2B" />
          <Text style={styles.deletePillText}>Hapus</Text>
        </Pressable>
      </View>

      <View style={styles.cornerOrnament} pointerEvents="none">
        <CardCornerLeafOrnament width={72} height={72} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FDFBF7',
    position: 'relative',
  },
  waveTopWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
  },
  list: {
    flex: 1,
    zIndex: 1,
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 32,
    flexGrow: 1,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  bulkButton: {
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    justifyContent: 'center',
  },
  bulkButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2D3E2D',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#344E38',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.84,
  },
  errorBanner: {
    backgroundColor: '#F4DFDA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  errorBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9E3B2B',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E4DD',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 13,
    color: '#1C281C',
  },
  filterRow: {
    gap: 8,
    marginBottom: 14,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E0D5',
    backgroundColor: '#FFFFFF',
  },
  filterChipAktif: {
    backgroundColor: '#2D3E2D',
    borderColor: '#2D3E2D',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3E543E',
  },
  filterChipTextAktif: {
    color: '#FFFFFF',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2E3E2E',
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E6E4DD',
    padding: 16,
    marginBottom: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitleWrap: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1C281C',
  },
  mkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#344E38',
  },
  radiusPill: {
    backgroundColor: '#E5EAD7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  radiusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2D3E2D',
    fontVariant: ['tabular-nums'],
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingRight: 44,
  },
  lokasiText: {
    flex: 1,
    fontSize: 12,
    color: '#4A5D4A',
  },
  policyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2E3E2E',
    marginTop: 4,
    paddingRight: 44,
    fontVariant: ['tabular-nums'],
  },
  memberSummary: {
    fontSize: 11,
    color: '#5A6B5A',
    marginTop: 2,
    paddingRight: 44,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingRight: 44,
  },
  detailPill: {
    backgroundColor: '#2D3E2D',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  detailPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F5F2EB',
    borderWidth: 1,
    borderColor: '#D5E0D5',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  editPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3E543E',
  },
  deletePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F4DFDA',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  deletePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9E3B2B',
  },
  cornerOrnament: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
});
