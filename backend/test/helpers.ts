/**
 * @file helpers.ts
 * @description Perangkat uji tanpa jaringan/kredensial:
 * - `InMemoryPaymentStore` meniru transaksi Firestore (termasuk idempotensi).
 * - `FakeMidtransClient` meniru Snap/Status/Cancel.
 * - Server Express nyata di port acak + `fetch` untuk menguji route.
 */

import { once } from 'node:events';
import type { AddressInfo } from 'node:net';

import type { Express } from 'express';
import { expect } from 'vitest';

import { createApp } from '../src/app';
import { ApiError } from '../src/errors';
import { silentLogger } from '../src/logger';
import type {
  CreateTransactionParams,
  MidtransClient,
  MidtransStatusPayload,
} from '../src/payments/midtrans';
import { MidtransError, MidtransNotFoundError } from '../src/payments/midtrans';
import { createSignature } from '../src/payments/signature';
import type {
  ApplyStatusResult,
  CreatePendingPaymentInput,
  PaymentNotification,
  PaymentStatusUpdate,
  PaymentStore,
  PembayaranRecord,
  TagihanRecord,
} from '../src/payments/store';
import { applyStatusTransition } from '../src/payments/store';

export const UID = 'uid-praktikan';
export const OTHER_UID = 'uid-praktikan-lain';
export const VALID_TOKEN = 'token-praktikan';
export const OTHER_TOKEN = 'token-praktikan-lain';
export const SERVER_KEY = 'SB-Mid-server-test';
export const FIXED_NOW = new Date('2026-01-02T03:04:05.000Z');

export const TAGIHAN_ID = 'sesi-1_uid-praktikan';
export const ORDER_ID = 'DENDA-sesi1uidpraktikan-1767323045000';

export function makeTagihan(
  overrides: Partial<TagihanRecord> & { id: string }
): TagihanRecord {
  return {
    sesiId: 'sesi-1',
    praktikanId: UID,
    kelasId: 'basis-data-b01',
    kelasNama: 'Basis Data - B01',
    sesiLabel: 'Basis Data - B01 · Pertemuan 3',
    praktikanNama: 'Akbar',
    praktikanNim: '12345678901234',
    nominal: 10000,
    status: 'belum_bayar',
    orderIdTerakhir: null,
    tanggalTagihan: '2026-01-01',
    ...overrides,
  };
}

export function makePembayaran(
  overrides: Partial<PembayaranRecord> & { orderId: string; tagihanId: string }
): PembayaranRecord {
  return {
    sesiId: 'sesi-1',
    kelasId: 'basis-data-b01',
    kelasNama: 'Basis Data - B01',
    sesiLabel: 'Basis Data - B01 · Pertemuan 3',
    praktikanId: UID,
    praktikanNama: 'Akbar',
    praktikanNim: '12345678901234',
    nominal: 10000,
    status: 'pending',
    metodePembayaran: null,
    snapToken: 'snap-token-existing',
    redirectUrl: 'https://app.sandbox.midtrans.com/snap/v4/redirection/existing',
    tanggalTagihan: '2026-01-01',
    waktuTransaksi: FIXED_NOW,
    dibuatPada: FIXED_NOW,
    diperbaruiPada: FIXED_NOW,
    ...overrides,
  };
}

export class InMemoryPaymentStore implements PaymentStore {
  readonly tagihan = new Map<string, TagihanRecord>();
  readonly pembayaran = new Map<string, PembayaranRecord>();
  readonly notifications: PaymentNotification[] = [];

  seedTagihan(tagihan: TagihanRecord): TagihanRecord {
    this.tagihan.set(tagihan.id, tagihan);
    return tagihan;
  }

  seedPembayaran(payment: PembayaranRecord): PembayaranRecord {
    this.pembayaran.set(payment.orderId, payment);
    return payment;
  }

  async getTagihan(tagihanId: string): Promise<TagihanRecord | null> {
    return this.tagihan.get(tagihanId) ?? null;
  }

  async getPembayaran(orderId: string): Promise<PembayaranRecord | null> {
    return this.pembayaran.get(orderId) ?? null;
  }

  async createPendingPayment(
    input: CreatePendingPaymentInput
  ): Promise<{ payment: PembayaranRecord; tagihan: TagihanRecord }> {
    const current = this.tagihan.get(input.tagihan.id);
    if (!current) throw new ApiError(404, 'Tagihan tidak ditemukan.');
    if (current.status === 'lunas') throw new ApiError(409, 'Tagihan ini sudah lunas.');

    const payment: PembayaranRecord = {
      orderId: input.orderId,
      tagihanId: current.id,
      sesiId: current.sesiId,
      kelasId: current.kelasId,
      kelasNama: current.kelasNama,
      sesiLabel: current.sesiLabel,
      praktikanId: current.praktikanId,
      praktikanNama: current.praktikanNama,
      praktikanNim: current.praktikanNim,
      nominal: current.nominal,
      status: 'pending',
      metodePembayaran: null,
      snapToken: input.snapToken,
      redirectUrl: input.redirectUrl,
      tanggalTagihan: current.tanggalTagihan,
      waktuTransaksi: input.now,
      dibuatPada: input.now,
      diperbaruiPada: input.now,
    };

    this.pembayaran.set(payment.orderId, payment);
    this.tagihan.set(current.id, {
      ...current,
      status: 'pending',
      orderIdTerakhir: input.orderId,
    });

    return { payment, tagihan: this.tagihan.get(current.id)! };
  }

  async applyStatus(
    orderId: string,
    update: PaymentStatusUpdate
  ): Promise<ApplyStatusResult | null> {
    const payment = this.pembayaran.get(orderId);
    if (!payment) return null;

    const tagihan = this.tagihan.get(payment.tagihanId) ?? null;
    const transition = applyStatusTransition(payment, tagihan, update);

    if (transition.changed) {
      this.pembayaran.set(orderId, transition.payment);
      if (transition.tagihan) {
        this.tagihan.set(transition.tagihan.id, transition.tagihan);
      }
      if (transition.notification) {
        const duplicate = this.notifications.some(
          (n) =>
            n.orderId === transition.notification!.orderId &&
            n.tipe === transition.notification!.tipe
        );
        if (!duplicate) this.notifications.push(transition.notification);
      }
    }

    return {
      payment: transition.payment,
      tagihan: transition.tagihan,
      changed: transition.changed,
      notification: transition.notification ?? null,
    };
  }
}

export class FakeMidtransClient implements MidtransClient {
  readonly created: CreateTransactionParams[] = [];
  readonly cancels: string[] = [];
  readonly statuses = new Map<string, MidtransStatusPayload | Error>();
  readonly cancelErrors = new Map<string, Error>();
  createError: Error | null = null;

  async createTransaction(params: CreateTransactionParams) {
    if (this.createError) throw this.createError;
    this.created.push(params);
    return {
      token: `snap-token-${params.orderId}`,
      redirectUrl: `https://app.sandbox.midtrans.com/snap/v4/redirection/${params.orderId}`,
    };
  }

  async getStatus(orderId: string): Promise<MidtransStatusPayload> {
    const value = this.statuses.get(orderId);
    if (!value) throw new MidtransNotFoundError();
    if (value instanceof Error) throw value;
    return value;
  }

  async cancelTransaction(orderId: string): Promise<void> {
    this.cancels.push(orderId);
    const error = this.cancelErrors.get(orderId);
    if (error) throw error;
  }
}

export function statusPayload(
  orderId: string,
  overrides: Partial<MidtransStatusPayload> = {}
): MidtransStatusPayload {
  return {
    order_id: orderId,
    transaction_status: 'settlement',
    status_code: '200',
    gross_amount: '10000.00',
    fraud_status: 'accept',
    payment_type: 'bank_transfer',
    ...overrides,
  };
}

export interface TestContext {
  app: Express;
  store: InMemoryPaymentStore;
  midtrans: FakeMidtransClient;
  state: { now: Date };
}

export function setupTestContext(options: { now?: Date } = {}): TestContext {
  const store = new InMemoryPaymentStore();
  const midtrans = new FakeMidtransClient();
  const state = { now: options.now ?? FIXED_NOW };

  const app = createApp({
    store,
    midtrans,
    verifyIdToken: async (token) => {
      if (token === VALID_TOKEN) return { uid: UID };
      if (token === OTHER_TOKEN) return { uid: OTHER_UID };
      throw new Error('invalid token');
    },
    serverKey: SERVER_KEY,
    logger: silentLogger,
    now: () => state.now,
  });

  return { app, store, midtrans, state };
}

export async function withServer<T>(
  app: Express,
  fn: (baseUrl: string) => Promise<T>
): Promise<T> {
  const server = app.listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

export interface ApiResponse {
  status: number;
  body: Record<string, unknown> | null;
}

export async function callApi(
  baseUrl: string,
  method: 'GET' | 'POST',
  path: string,
  options: { token?: string; body?: unknown } = {}
): Promise<ApiResponse> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  let body: Record<string, unknown> | null = null;
  if (text) {
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      body = null;
    }
  }
  return { status: response.status, body };
}

export interface SignedWebhookOptions {
  orderId?: string;
  statusCode?: string;
  grossAmount?: string;
  transactionStatus?: string;
  fraudStatus?: string;
  paymentType?: string;
  serverKey?: string;
}

export function signedWebhook(
  options: SignedWebhookOptions = {}
): Record<string, string> {
  const orderId = options.orderId ?? ORDER_ID;
  const statusCode = options.statusCode ?? '200';
  const grossAmount = options.grossAmount ?? '10000.00';
  return {
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    transaction_status: options.transactionStatus ?? 'settlement',
    fraud_status: options.fraudStatus ?? 'accept',
    payment_type: options.paymentType ?? 'bank_transfer',
    signature_key: createSignature(
      orderId,
      statusCode,
      grossAmount,
      options.serverKey ?? SERVER_KEY
    ),
  };
}

export function expectJsonError(response: ApiResponse, status: number): void {
  expect(response.status).toBe(status);
  expect(response.body).not.toBeNull();
  expect(response.body?.error).toBeTypeOf('string');
  expect(response.body?.message).toBeTypeOf('string');
}

export function midtransServerError(): MidtransError {
  return new MidtransError(500, 'Midtrans error');
}
