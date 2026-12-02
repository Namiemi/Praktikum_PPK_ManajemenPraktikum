/**
 * @file firebase.ts
 * @description Inisialisasi Firebase Admin SDK dari environment (FR-45).
 *
 * Kredensial hanya dibaca dari `process.env`; file service account tidak
 * pernah dibaca dari disk dan tidak pernah di-log.
 */

import type { App } from 'firebase-admin/app';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import type { Auth } from 'firebase-admin/auth';
import { getAuth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import { getFirestore } from 'firebase-admin/firestore';

import type { FirebaseConfig } from './config';

export interface FirebaseRuntime {
  app: App;
  auth: Auth;
  firestore: Firestore;
}

export function initFirebase(config: FirebaseConfig): FirebaseRuntime {
  const existing = getApps();
  const app =
    existing.length > 0
      ? existing[0]
      : initializeApp({
          credential: cert({
            projectId: config.projectId,
            clientEmail: config.clientEmail,
            privateKey: config.privateKey,
          }),
          projectId: config.projectId,
        });

  return {
    app,
    auth: getAuth(app),
    firestore: getFirestore(app),
  };
}
