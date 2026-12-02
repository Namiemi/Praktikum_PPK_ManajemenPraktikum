/**
 * @file auth.ts
 * @description Middleware verifikasi Firebase ID Token (FR-45).
 * Tanpa header `Authorization: Bearer <token>` atau token invalid → 401.
 */

import type { RequestHandler } from 'express';

import { ApiError } from './errors';

export type VerifyIdToken = (idToken: string) => Promise<{ uid: string }>;

const BEARER_PATTERN = /^Bearer\s+(\S+)$/i;

export function createAuthMiddleware(verifyIdToken: VerifyIdToken): RequestHandler {
  return async (req, res, next) => {
    try {
      const header = req.header('authorization') ?? '';
      const match = BEARER_PATTERN.exec(header.trim());
      if (!match) {
        throw new ApiError(401, 'Token autentikasi tidak ditemukan. Silakan login ulang.');
      }

      let uid: string;
      try {
        const decoded = await verifyIdToken(match[1]);
        uid = decoded.uid;
      } catch {
        throw new ApiError(401, 'Sesi login tidak valid atau kedaluwarsa. Silakan login ulang.');
      }

      if (!uid) {
        throw new ApiError(401, 'Sesi login tidak valid atau kedaluwarsa. Silakan login ulang.');
      }

      res.locals.uid = uid;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Mengambil uid yang sudah diisi middleware autentikasi. */
export function getUid(res: { locals: Record<string, unknown> }): string {
  const uid = res.locals.uid;
  if (typeof uid !== 'string' || !uid) {
    throw new ApiError(401, 'Token autentikasi tidak ditemukan. Silakan login ulang.');
  }
  return uid;
}
