/**
 * @file midtrans.ts
 * @description Klien Midtrans Sandbox (Snap + Status + Cancel) untuk FR-45.
 *
 * Hanya endpoint Sandbox yang dipakai. Basic Auth = base64(`SERVER_KEY:`).
 * Server Key tidak pernah di-log dan tidak pernah dikirim ke klien.
 */

const SNAP_SANDBOX_URL = 'https://app.sandbox.midtrans.com/snap/v1/transactions';
const API_SANDBOX_URL = 'https://api.sandbox.midtrans.com/v2';
const REQUEST_TIMEOUT_MS = 15_000;

export interface CreateTransactionParams {
  orderId: string;
  grossAmount: number;
  expiryMinutes: number;
}

export interface CreatedTransaction {
  token: string;
  redirectUrl: string;
}

export interface MidtransStatusPayload {
  order_id: string;
  transaction_status: string;
  status_code: string;
  gross_amount: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_time?: string;
  settlement_time?: string;
}

export class MidtransError extends Error {
  readonly httpStatus: number;

  constructor(httpStatus: number, message: string) {
    super(message);
    this.name = 'MidtransError';
    this.httpStatus = httpStatus;
  }
}

export class MidtransNotFoundError extends MidtransError {
  constructor() {
    super(404, 'Transaksi tidak ditemukan di Midtrans.');
    this.name = 'MidtransNotFoundError';
  }
}

export interface MidtransClient {
  createTransaction(params: CreateTransactionParams): Promise<CreatedTransaction>;
  getStatus(orderId: string): Promise<MidtransStatusPayload>;
  cancelTransaction(orderId: string): Promise<void>;
}

type FetchLike = typeof fetch;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseJson(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export interface SandboxMidtransClientOptions {
  serverKey: string;
  snapUrl?: string;
  apiUrl?: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
}

export class SandboxMidtransClient implements MidtransClient {
  private readonly snapUrl: string;
  private readonly apiUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly authorization: string;

  constructor(options: SandboxMidtransClientOptions) {
    this.snapUrl = options.snapUrl ?? SNAP_SANDBOX_URL;
    this.apiUrl = options.apiUrl ?? API_SANDBOX_URL;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
    this.authorization = `Basic ${Buffer.from(`${options.serverKey}:`, 'utf8').toString(
      'base64'
    )}`;
  }

  private headers(): Record<string, string> {
    return {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: this.authorization,
    };
  }

  async createTransaction(params: CreateTransactionParams): Promise<CreatedTransaction> {
    const response = await this.fetchImpl(this.snapUrl, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({
        transaction_details: {
          order_id: params.orderId,
          gross_amount: params.grossAmount,
        },
        item_details: [
          {
            id: params.orderId.slice(0, 50),
            price: params.grossAmount,
            quantity: 1,
            name: 'Denda Praktikum',
          },
        ],
        expiry: {
          duration: params.expiryMinutes,
          unit: 'minutes',
        },
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const text = await response.text();
    if (!response.ok) {
      throw new MidtransError(response.status, 'Midtrans Snap menolak pembuatan transaksi.');
    }

    const body = parseJson(text);
    const token = body?.token;
    const redirectUrl = body?.redirect_url;
    if (typeof token !== 'string' || typeof redirectUrl !== 'string' || !token || !redirectUrl) {
      throw new MidtransError(502, 'Respons Midtrans Snap tidak lengkap.');
    }
    return { token, redirectUrl };
  }

  async getStatus(orderId: string): Promise<MidtransStatusPayload> {
    const response = await this.fetchImpl(
      `${this.apiUrl}/${encodeURIComponent(orderId)}/status`,
      {
        method: 'GET',
        headers: this.headers(),
        signal: AbortSignal.timeout(this.timeoutMs),
      }
    );

    const text = await response.text();
    const body = parseJson(text);

    if (response.status === 404 || body?.status_code === '404') {
      throw new MidtransNotFoundError();
    }
    if (!response.ok || !body) {
      throw new MidtransError(response.status, 'Midtrans Status API tidak dapat diakses.');
    }
    if (
      typeof body.order_id !== 'string' ||
      typeof body.transaction_status !== 'string' ||
      typeof body.status_code !== 'string' ||
      typeof body.gross_amount !== 'string'
    ) {
      throw new MidtransError(502, 'Respons Midtrans Status API tidak lengkap.');
    }

    return body as unknown as MidtransStatusPayload;
  }

  async cancelTransaction(orderId: string): Promise<void> {
    const response = await this.fetchImpl(
      `${this.apiUrl}/${encodeURIComponent(orderId)}/cancel`,
      {
        method: 'POST',
        headers: this.headers(),
        signal: AbortSignal.timeout(this.timeoutMs),
      }
    );

    const text = await response.text();
    const body = parseJson(text);
    const bodyStatusCode = typeof body?.status_code === 'string' ? body.status_code : undefined;

    if (response.status === 404 || bodyStatusCode === '404') {
      throw new MidtransNotFoundError();
    }
    if (!response.ok || bodyStatusCode === '412') {
      throw new MidtransError(response.status === 200 ? 412 : response.status, 'Midtrans menolak pembatalan transaksi.');
    }
  }
}
