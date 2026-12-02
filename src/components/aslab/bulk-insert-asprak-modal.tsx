/**
 * @file bulk-insert-asprak-modal.tsx
 * @description Modal Insert Asprak ke Laboratorium terpilih (FR-48, FR-49).
 */

import React from 'react';

import {
  BulkInsertAnggotaModal,
  BulkInsertAnggotaModalProps,
} from '@/components/aslab/bulk-insert-anggota-modal';

export type BulkInsertAsprakModalProps = Omit<
  BulkInsertAnggotaModalProps,
  'peranTarget'
>;

export function BulkInsertAsprakModal(props: BulkInsertAsprakModalProps) {
  return <BulkInsertAnggotaModal {...props} peranTarget="asprak" />;
}
