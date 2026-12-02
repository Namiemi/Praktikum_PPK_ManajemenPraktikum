/**
 * @file production.ts
 * @description Wiring produksi: env → Firebase Admin → Firestore + Midtrans.
 */

import type { Express } from 'express';

import { createApp } from './app';
import { loadConfig } from './config';
import { initFirebase } from './firebase';
import { consoleLogger } from './logger';
import { FirestorePaymentStore } from './payments/firestore-store';
import { SandboxMidtransClient } from './payments/midtrans';

export function createProductionApp(env: NodeJS.ProcessEnv = process.env): Express {
  const config = loadConfig(env);
  const runtime = initFirebase(config.firebase);

  return createApp({
    store: new FirestorePaymentStore(runtime.firestore),
    midtrans: new SandboxMidtransClient({ serverKey: config.midtrans.serverKey }),
    verifyIdToken: (idToken) => runtime.auth.verifyIdToken(idToken),
    serverKey: config.midtrans.serverKey,
    logger: consoleLogger,
  });
}
