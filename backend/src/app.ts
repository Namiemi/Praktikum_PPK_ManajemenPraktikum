/**
 * @file app.ts
 * @description Factory aplikasi Express dengan dependency injection.
 *
 * Produksi: `production.ts` menyuntikkan Firestore Admin + Midtrans Sandbox.
 * Pengujian: in-memory store + fake Midtrans tanpa jaringan/kredensial.
 */

import express, { type Express } from 'express';

import type { VerifyIdToken } from './auth';
import { createErrorHandler, notFoundHandler } from './errors';
import { consoleLogger, type Logger } from './logger';
import type { MidtransClient } from './payments/midtrans';
import { createPaymentRouter } from './payments/routes';
import { createPaymentService } from './payments/service';
import type { PaymentStore } from './payments/store';

export interface AppDeps {
  store: PaymentStore;
  midtrans: MidtransClient;
  verifyIdToken: VerifyIdToken;
  /** Server Key Midtrans untuk verifikasi signature webhook (tidak di-log). */
  serverKey: string;
  logger?: Logger;
  now?: () => Date;
  expiryMinutes?: number;
  reusePendingMinutes?: number;
}

export function createApp(deps: AppDeps): Express {
  const logger = deps.logger ?? consoleLogger;
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  const service = createPaymentService({
    store: deps.store,
    midtrans: deps.midtrans,
    logger,
    serverKey: deps.serverKey,
    now: deps.now,
    expiryMinutes: deps.expiryMinutes,
    reusePendingMinutes: deps.reusePendingMinutes,
  });

  app.use('/api/payments', createPaymentRouter(service, deps.verifyIdToken));
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
