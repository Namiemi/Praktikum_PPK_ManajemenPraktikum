/**
 * @file config.ts
 * @description Pembacaan konfigurasi backend dari environment (FR-45).
 *
 * Tidak ada kredensial yang ditulis di kode. Semua nilai diambil dari
 * `process.env` (lokal: `backend/.env`, produksi: dashboard Vercel/Render).
 */

export interface FirebaseConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

export interface MidtransConfig {
  serverKey: string;
  /** Hanya untuk informasi; backend tidak memakainya. */
  clientKey?: string;
  /** Selalu `false` — backend menolak berjalan di mode produksi. */
  isProduction: false;
}

export interface Config {
  port: number;
  firebase: FirebaseConfig;
  midtrans: MidtransConfig;
}

/** Normalisasi private key: `\\n` literal menjadi newline asli (FR-45). */
export function normalizePrivateKey(raw: string): string {
  return raw.replace(/\\n/g, '\n').trim();
}

function requireEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = (env[name] ?? '').trim();
  if (!value) {
    throw new Error(
      `Konfigurasi backend tidak lengkap: ${name} belum diisi. Isi backend/.env (lihat backend/.env.example).`
    );
  }
  return value;
}

/**
 * Membaca dan memvalidasi environment. Melempar error yang hanya menyebut
 * NAMA variabel (tanpa nilai) agar tidak membocorkan kredensial ke log.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const isProduction = (env.MIDTRANS_IS_PRODUCTION ?? '').trim().toLowerCase();
  if (isProduction !== 'false') {
    throw new Error(
      'MIDTRANS_IS_PRODUCTION harus bernilai "false". Backend ini hanya mendukung Midtrans Sandbox.'
    );
  }

  const portRaw = (env.PORT ?? '3001').trim();
  const port = Number(portRaw);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error('PORT harus berupa angka 1-65535.');
  }

  return {
    port,
    firebase: {
      projectId: requireEnv(env, 'FIREBASE_PROJECT_ID'),
      clientEmail: requireEnv(env, 'FIREBASE_CLIENT_EMAIL'),
      privateKey: normalizePrivateKey(requireEnv(env, 'FIREBASE_PRIVATE_KEY')),
    },
    midtrans: {
      serverKey: requireEnv(env, 'MIDTRANS_SERVER_KEY'),
      clientKey: (env.MIDTRANS_CLIENT_KEY ?? '').trim() || undefined,
      isProduction: false,
    },
  };
}
