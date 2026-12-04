/**
 * @file firestore-helpers.ts
 * @description Helper bersama lapisan service Firestore (konversi tipe aman, chunking query `in`).
 */

import {
  type DocumentSnapshot,
  getDocs,
  limit,
  onSnapshot,
  query,
  type Query,
  startAfter,
} from '@react-native-firebase/firestore';

export type DocRecord = Record<string, unknown>;
export type FirestoreCursor = DocumentSnapshot;

export interface FirestorePage<T> {
  items: T[];
  lastDoc: FirestoreCursor | null;
  hasMore: boolean;
}

export function asRecord(nilai: unknown): DocRecord {
  return typeof nilai === 'object' && nilai !== null ? (nilai as DocRecord) : {};
}

export function asString(nilai: unknown, fallback = ''): string {
  return typeof nilai === 'string' ? nilai : fallback;
}

export function asOptionalString(nilai: unknown): string | undefined {
  return typeof nilai === 'string' ? nilai : undefined;
}

export function asNumber(nilai: unknown, fallback = 0): number {
  return typeof nilai === 'number' && Number.isFinite(nilai) ? nilai : fallback;
}

export function asDate(nilai: unknown): Date | undefined {
  if (!nilai || typeof nilai !== 'object') return undefined;
  const candidate = nilai as { toDate?: unknown };
  if (typeof candidate.toDate !== 'function') return undefined;
  const converted = (candidate.toDate as () => unknown)();
  return converted instanceof Date ? converted : undefined;
}

export function chunkItems<T>(items: readonly T[], size: number): T[][] {
  const unique = Array.from(new Set(items)).filter(Boolean);
  const chunks: T[][] = [];
  for (let i = 0; i < unique.length; i += size) {
    chunks.push(unique.slice(i, i + size));
  }
  return chunks;
}

/**
 * Menggabungkan beberapa listener query Firestore hasil chunking `in` menjadi satu callback terurut.
 * Menghindari batas maksimal elemen query `in` dan batasan evaluasi rules.
 */
export function subscribeChunkedQueries<T>(
  queries: readonly Query[],
  mapDoc: (id: string, data: DocRecord) => T,
  sortItems: (list: T[]) => T[],
  callback: (list: T[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (queries.length === 0) {
    callback([]);
    return () => {};
  }

  const perChunk = new Map<number, T[]>();
  const ready = new Set<number>();

  const emit = () => {
    // Tunggu minimal satu snapshot atau gabungkan semua chunk yang sudah tersedia.
    if (ready.size < queries.length) return;
    const merged: T[] = [];
    for (let i = 0; i < queries.length; i += 1) {
      merged.push(...(perChunk.get(i) ?? []));
    }
    callback(sortItems(merged));
  };

  const unsubs = queries.map((q, index) =>
    onSnapshot(
      q,
      (snapshot) => {
        const items: T[] = [];
        snapshot.forEach((docSnap) => {
          items.push(mapDoc(docSnap.id, asRecord(docSnap.data())));
        });
        perChunk.set(index, items);
        ready.add(index);
        emit();
      },
      (err) => {
        if (onError) onError(err);
      }
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}

/**
 * Mengambil satu halaman dokumen Firestore berbasis cursor (`limit + 1` untuk deteksi `hasMore`).
 */
export async function fetchQueryPage<T>(
  baseQuery: Query,
  limitCount: number,
  cursor: FirestoreCursor | null | undefined,
  mapDoc: (id: string, data: DocRecord) => T
): Promise<FirestorePage<T>> {
  const pageSize = Math.max(1, Math.trunc(limitCount));
  const pagedQuery = cursor
    ? query(baseQuery, startAfter(cursor), limit(pageSize + 1))
    : query(baseQuery, limit(pageSize + 1));
  const snap = await getDocs(pagedQuery);
  const hasMore = snap.docs.length > pageSize;
  const sliced = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
  const items = sliced.map((docSnap) =>
    mapDoc(docSnap.id, asRecord(docSnap.data()))
  );
  const lastDoc = sliced.length > 0 ? sliced[sliced.length - 1] : null;
  return { items, lastDoc, hasMore };
}
