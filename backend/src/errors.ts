/**
 * @file errors.ts
 * @description Error HTTP seragam + middleware penanganan error (FR-45).
 *
 * Bentuk respons error: `{ "error": "<KODE>", "message": "<pesan>" }`.
 * Klien `src/services/pembayaran.ts` hanya membaca field `message`.
 */

import type { ErrorRequestHandler, RequestHandler, Response } from 'express';

import type { Logger } from './logger';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code ?? defaultCode(status);
  }
}

function defaultCode(status: number): string {
  switch (status) {
    case 400:
      return 'BAD_REQUEST';
    case 401:
      return 'UNAUTHORIZED';
    case 403:
      return 'FORBIDDEN';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 413:
      return 'PAYLOAD_TOO_LARGE';
    case 502:
      return 'UPSTREAM_ERROR';
    default:
      return 'INTERNAL_ERROR';
  }
}

export function sendError(res: Response, status: number, message: string): void {
  res.status(status).json({ error: defaultCode(status), message });
}

/** Handler 404 untuk route yang tidak dikenali. */
export const notFoundHandler: RequestHandler = (_req, res) => {
  sendError(res, 404, 'Endpoint tidak ditemukan.');
};

/**
 * Error handler terakhir. Tidak pernah menulis pesan error mentah dari
 * Firebase/Midtrans ke log atau respons agar kredensial tidak bocor.
 */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err, _req, res, _next) => {
    if (err instanceof ApiError) {
      if (err.status >= 500) {
        logger.error('request.failed', { status: err.status, name: err.name });
      }
      sendError(res, err.status, err.message);
      return;
    }

    const type = (err as { type?: unknown } | null)?.type;
    if (type === 'entity.parse.failed') {
      sendError(res, 400, 'Body JSON tidak valid.');
      return;
    }
    if (type === 'entity.too.large') {
      sendError(res, 413, 'Body request terlalu besar.');
      return;
    }

    logger.error('request.failed', {
      status: 500,
      name: err instanceof Error ? err.name : 'UnknownError',
    });
    sendError(res, 500, 'Terjadi kesalahan pada server pembayaran.');
  };
}
