/**
 * @file bulk-insert-praktikan-modal.tsx
 * @description Modal Insert Praktikan ke Laboratorium terpilih (FR-48, FR-49).
 */

import React from 'react';

import {
  BulkInsertAnggotaModal,
  BulkInsertAnggotaModalProps,
} from '@/components/aslab/bulk-insert-anggota-modal';

export type BulkInsertPraktikanModalProps = Omit<
  BulkInsertAnggotaModalProps,
  'peranTarget'
>;

export function BulkInsertPraktikanModal(props: BulkInsertPraktikanModalProps) {
  return <BulkInsertAnggotaModal {...props} peranTarget="praktikan" />;
}
