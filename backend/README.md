# Backend Pembayaran Midtrans Sandbox (FR-45)

Layanan Node.js + TypeScript untuk pembayaran denda praktikum lewat **Midtrans Sandbox Snap** dan **Firebase Admin SDK**. Dipakai oleh aplikasi React Native melalui `EXPO_PUBLIC_API_URL`.

Backend ini **hanya berjalan di mode Sandbox**. Start akan ditolak bila `MIDTRANS_IS_PRODUCTION` bukan `"false"`.

## Endpoint

| Method | Path | Autentikasi | Keterangan |
| --- | --- | --- | --- |
| `POST` | `/api/payments/create` | Firebase ID Token | Buat transaksi Snap untuk `{ tagihanId }` |
| `POST` | `/api/payments/webhook` | Signature SHA-512 | Callback publik Midtrans |
| `GET` | `/api/payments/:orderId/status` | Firebase ID Token | Sinkronisasi status ke Midtrans Status API |
| `POST` | `/api/payments/:orderId/cancel` | Firebase ID Token | Batalkan order pending |
| `GET` | `/health` | — | Health check (Render/Vercel) |

Format error seragam:

```json
{ "error": "NOT_FOUND", "message": "Tagihan tidak ditemukan." }
```

Status HTTP yang dipakai klien: `400`, `401`, `403`, `404`, `409`, `413`, `500`, `502`.

### Contoh request

```bash
# Create
curl -X POST http://localhost:3001/api/payments/create \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"tagihanId":"sesi123_uidPraktikan456"}'

# Response 200
# { "orderId": "DENDA-...", "snapToken": "...", "redirectUrl": "https://app.sandbox.midtrans.com/..." }

# Status
curl http://localhost:3001/api/payments/DENDA-.../status \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"

# Cancel
curl -X POST http://localhost:3001/api/payments/DENDA-.../cancel \
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>"
```

Contoh payload webhook (signature dihitung Midtrans):

```json
{
  "order_id": "DENDA-sesi123uidPraktikan456-1732790000000",
  "status_code": "200",
  "gross_amount": "10000.00",
  "transaction_status": "settlement",
  "fraud_status": "accept",
  "payment_type": "bank_transfer",
  "signature_key": "<sha512(order_id + status_code + gross_amount + SERVER_KEY)>"
}
```

## Variabel environment

Salin `backend/.env.example` menjadi `backend/.env`, lalu isi nilainya. **Jangan commit `backend/.env`.**

| Nama | Wajib | Dipakai backend |
| --- | --- | --- |
| `PORT` | tidak (default `3001`) | Port server lokal/Render |
| `MIDTRANS_IS_PRODUCTION` | ya | Harus `false` |
| `MIDTRANS_SERVER_KEY` | ya | Basic Auth Midtrans + verifikasi signature |
| `MIDTRANS_CLIENT_KEY` | tidak | Hanya untuk aplikasi mobile |
| `FIREBASE_PROJECT_ID` | ya | Firebase Admin SDK |
| `FIREBASE_CLIENT_EMAIL` | ya | Firebase Admin SDK |
| `FIREBASE_PRIVATE_KEY` | ya | Firebase Admin SDK (`\n` dinormalisasi otomatis) |

Tidak perlu menaruh file service account JSON di folder ini; kredensial dibaca dari environment.

## Menjalankan lokal

Prasyarat: Node.js 20+.

```bash
cd backend
npm install
cp .env.example .env    # Windows: copy .env.example .env
# isi backend/.env
npm run dev             # http://localhost:3001
```

Perintah lain:

```bash
npm test                # 60 unit test (mock Midtrans + Firestore, tanpa jaringan)
npm run typecheck       # tsc --noEmit
npm run build           # kompilasi ke dist/
npm start               # jalankan hasil build (dist/src/server.js)
```

## Cara kerja singkat

- **Autentikasi**: `Authorization: Bearer <Firebase ID Token>` diverifikasi Admin SDK; tanpa/invalid → `401`.
- **Create**: validasi tagihan (`404`/`403`/`409`), pakai ulang order pending yang masih aktif (maksimal 60 menit), `gross_amount` selalu dari `tagihan.nominal`, `expiry` 60 menit, lalu simpan `pembayaran/{orderId}` + `tagihan.status='pending'` secara atomik.
- **Webhook**: verifikasi `SHA-512(order_id + status_code + gross_amount + SERVER_KEY)` dengan `crypto.timingSafeEqual`; `gross_amount` dipakai persis seperti string yang diterima. Order tak dikenal dibalas `200` agar Midtrans tidak retry.
- **Idempotensi**: `pembayaran` berstatus `success` tidak pernah diturunkan; webhook duplikat tidak membuat notifikasi ganda (ID notifikasi deterministik). Webhook dan endpoint status memakai fungsi rekonsiliasi yang sama.
- **Atomik**: perubahan `pembayaran`, `tagihan`, dan dokumen `notifikasi` ditulis dalam satu transaksi Firestore.
- **Kehadiran tidak disentuh**: pembayaran tidak pernah mengubah dokumen `presensi` (SRS-66).
- **Logging**: hanya `orderId`, `tagihanId`, `status`, dan nama event. Tidak ada token/key/payload sensitif.

## Deploy (pilih salah satu)

### Opsi A — Vercel (disarankan)

1. Import repository ke Vercel.
2. **Root Directory**: `backend`. Framework Preset: **Other**.
3. Build Command: `npm run build` (opsional; Vercel tetap mengompilasi `api/index.ts`).
4. Tambahkan semua environment wajib di **Project Settings → Environment Variables**.
5. Deploy, lalu buka `https://<domain-vercel>/health` → `{ "status": "ok" }`.
6. `vercel.json` sudah mengarahkan semua route ke `api/index.ts`.

### Opsi B — Render

1. Buat **Web Service** dari repository, **Root Directory** `backend`.
2. Build Command: `npm install && npm run build`.
3. Start Command: `npm start`.
4. Health Check Path: `/health`.
5. Tambahkan environment yang sama, lalu deploy.
6. Catatan: instance gratis bisa tidur; Midtrans akan mengulang webhook, dan idempotensi backend tetap aman.

### Registrasi Webhook (manual, sekali)

1. Buka **Midtrans Sandbox Dashboard → Settings → Configuration**.
2. Isi **Payment Notification URL**:
   `https://<domain-backend>/api/payments/webhook`
3. Simpan, lalu set `EXPO_PUBLIC_API_URL=https://<domain-backend>` di environment aplikasi mobile.
4. Uji dari Simulator Midtrans Sandbox (VA/GoPay/QRIS) untuk memicu `settlement`, `pending`, dan `expire`.

## Catatan & batasan

- Backend memanggil Midtrans Snap **sebelum** menyimpan `pembayaran`. Bila penyimpanan Firestore gagal setelah Snap berhasil, akan ada transaksi Midtrans tanpa dokumen lokal (tercatat di log berdasarkan `orderId`). Pembuatan order bersamaan dari dua perangkat sangat jarang; klien juga mencegahnya lewat tombol tunggal.
- Order pending dipakai ulang maksimal **60 menit** (sama dengan expiry Snap). Setelah itu `create` membuat order baru.
- `POST /cancel` tetap menyelesaikan pembatalan lokal bila order belum ada di Midtrans (`404`) atau Midtrans menolak cancel karena status tidak memungkinkan (`412`).
