import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

const dir = path.dirname(fileURLToPath(import.meta.url));
const rules = fs.readFileSync(path.join(dir, '..', 'firestore.rules'), 'utf8');
const PROJECT_ID = 'demo-praktikum-rules';

let testEnv;
let past;
let future;

function ts(date) {
  return Timestamp.fromDate(date);
}

function ctx(uid, email) {
  return testEnv.authenticatedContext(uid, { email });
}

function db(uid, email) {
  return ctx(uid, email).firestore();
}

function presensiPayload(uid, nama, overrides = {}) {
  return {
    praktikanId: uid,
    praktikanNama: nama,
    praktikanNim: '12345678901234',
    kode: '1234',
    waktu: serverTimestamp(),
    latitude: -6.2,
    longitude: 106.8,
    jarakMeter: 10,
    dalamRadius: true,
    terlambat: true,
    menitTerlambat: 10,
    acuanMulai: past,
    batasToleransi: past,
    ...overrides,
  };
}

function tagihanPayload(sesiId, uid, overrides = {}) {
  return {
    sesiId,
    presensiId: uid,
    kelasId: 'pemrograman-mobile-a01',
    kelasNama: 'Pemrograman Mobile - A01',
    sesiLabel: 'Pemrograman Mobile - A01 · Pertemuan 1',
    praktikanId: uid,
    praktikanNama: 'Praktikan Satu',
    praktikanNim: '12345678901234',
    nominal: 10000,
    menitTerlambat: 10,
    status: 'belum_bayar',
    orderIdTerakhir: null,
    tanggalTagihan: '2026-12-02',
    dibayarPada: null,
    dibuatPada: serverTimestamp(),
    ...overrides,
  };
}

function notifTagihanPayload(sesiId, uid, tagihanId) {
  return {
    tipe: 'TAGIHAN_DENDA_BARU',
    judul: 'Tagihan Denda Keterlambatan',
    pesan: 'Anda terlambat 10 menit.',
    sesiId,
    kelasId: 'pemrograman-mobile-a01',
    tagihanId,
    orderId: null,
    targetUid: uid,
    dibuatPada: serverTimestamp(),
  };
}

async function seed() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const now = Timestamp.now();

    await Promise.all([
      setDoc(doc(db, 'konfigurasi', 'denda'), {
        nominalDenda: 10000,
        gracePeriodMenit: 15,
        diperbaruiPada: now,
      }),

      setDoc(doc(db, 'users', 'aslab1'), {
        nama: 'Aslab Satu',
        nim: '11111111111111',
        email: 'aslab1@test.com',
        peran: 'aslab',
        fcmToken: null,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'asprak1'), {
        nama: 'Asprak Satu',
        nim: '22222222222222',
        email: 'asprak1@test.com',
        peran: 'asprak',
        fcmToken: null,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'asprak2'), {
        nama: 'Asprak Dua',
        nim: '33333333333333',
        email: 'asprak2@test.com',
        peran: 'asprak',
        fcmToken: null,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'praktikan1'), {
        nama: 'Praktikan Satu',
        nim: '44444444444444',
        email: 'praktikan1@test.com',
        peran: 'praktikan',
        fcmToken: null,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'praktikan2'), {
        nama: 'Praktikan Dua',
        nim: '55555555555555',
        email: 'praktikan2@test.com',
        peran: 'praktikan',
        fcmToken: null,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'praktikan3'), {
        nama: 'Praktikan Tiga',
        nim: '66666666666666',
        email: 'praktikan3@test.com',
        peran: 'praktikan',
        fcmToken: null,
        dibuatPada: now,
      }),

      setDoc(doc(db, 'roleWhitelist', 'newaslab@test.com'), {
        peran: 'aslab',
        ditambahkanPada: now,
      }),
      setDoc(doc(db, 'roleWhitelist', 'newasprak@test.com'), {
        peran: 'asprak',
        ditambahkanPada: now,
      }),
      setDoc(doc(db, 'roleWhitelist', 'wrong@test.com'), {
        peran: 'aslab',
        ditambahkanPada: now,
      }),

      setDoc(doc(db, 'laboratorium', 'lab1'), {
        nama: 'Lab D',
        lokasi: 'Gedung A',
        latitude: -6.2,
        longitude: 106.8,
        radius: 100,
        dibuatPada: now,
        diperbaruiPada: now,
      }),
      setDoc(doc(db, 'laboratorium', 'lab2'), {
        nama: 'Lab L502',
        lokasi: 'Gedung B',
        latitude: -6.3,
        longitude: 106.9,
        radius: 100,
        dibuatPada: now,
        diperbaruiPada: now,
      }),

      setDoc(doc(db, 'kelas', 'pemrograman-mobile-a01'), {
        nama: 'Pemrograman Mobile - A01',
        namaNormalized: 'pemrograman mobile - a01',
        dibuatPada: now,
        diperbaruiPada: now,
      }),
      setDoc(doc(db, 'kelas', 'basis-data-b01'), {
        nama: 'Basis Data - B01',
        namaNormalized: 'basis data - b01',
        dibuatPada: now,
        diperbaruiPada: now,
      }),

      setDoc(doc(db, 'kelasAnggota', 'pemrograman-mobile-a01_asprak1'), {
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        userId: 'asprak1',
        userNama: 'Asprak Satu',
        userNim: '22222222222222',
        userEmail: 'asprak1@test.com',
        peran: 'asprak',
        ditambahkanPada: now,
      }),
      setDoc(doc(db, 'kelasAnggota', 'pemrograman-mobile-a01_praktikan1'), {
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        userId: 'praktikan1',
        userNama: 'Praktikan Satu',
        userNim: '44444444444444',
        userEmail: 'praktikan1@test.com',
        peran: 'praktikan',
        ditambahkanPada: now,
      }),
      setDoc(doc(db, 'kelasAnggota', 'pemrograman-mobile-a01_praktikan2'), {
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        userId: 'praktikan2',
        userNama: 'Praktikan Dua',
        userNim: '55555555555555',
        userEmail: 'praktikan2@test.com',
        peran: 'praktikan',
        ditambahkanPada: now,
      }),
      setDoc(doc(db, 'kelasAnggota', 'basis-data-b01_asprak2'), {
        kelasId: 'basis-data-b01',
        kelasNama: 'Basis Data - B01',
        userId: 'asprak2',
        userNama: 'Asprak Dua',
        userNim: '33333333333333',
        userEmail: 'asprak2@test.com',
        peran: 'asprak',
        ditambahkanPada: now,
      }),
      setDoc(doc(db, 'kelasAnggota', 'basis-data-b01_praktikan3'), {
        kelasId: 'basis-data-b01',
        kelasNama: 'Basis Data - B01',
        userId: 'praktikan3',
        userNama: 'Praktikan Tiga',
        userNim: '66666666666666',
        userEmail: 'praktikan3@test.com',
        peran: 'praktikan',
        ditambahkanPada: now,
      }),

      setDoc(doc(db, 'sesi', 'sesiLate'), {
        pertemuan: 1,
        topik: 'Intro',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '08:00',
        jamSelesai: '09:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'DIBUKA',
        dibukaPada: past,
        acuanMulai: past,
        batasToleransi: past,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiLate2'), {
        pertemuan: 2,
        topik: 'Dasar',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '09:00',
        jamSelesai: '10:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'DIBUKA',
        dibukaPada: past,
        acuanMulai: past,
        batasToleransi: past,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiOnTime'), {
        pertemuan: 3,
        topik: 'Lanjut',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '10:00',
        jamSelesai: '11:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'DIBUKA',
        dibukaPada: past,
        acuanMulai: past,
        batasToleransi: future,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiBatch'), {
        pertemuan: 4,
        topik: 'Batch',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '11:00',
        jamSelesai: '12:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'DIBUKA',
        dibukaPada: past,
        acuanMulai: past,
        batasToleransi: past,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiTagihan'), {
        pertemuan: 5,
        topik: 'Tagihan',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '12:00',
        jamSelesai: '13:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'DIBUKA',
        dibukaPada: past,
        acuanMulai: past,
        batasToleransi: past,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiClosed'), {
        pertemuan: 6,
        topik: 'Closed',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '13:00',
        jamSelesai: '14:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'DITUTUP',
        dibukaPada: past,
        ditutupPada: now,
        acuanMulai: past,
        batasToleransi: past,
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiBelum'), {
        pertemuan: 7,
        topik: 'Belum',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '14:00',
        jamSelesai: '15:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'BELUM_DIBUKA',
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiOpenTest'), {
        pertemuan: 8,
        topik: 'Open',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        labId: 'lab1',
        labNama: 'Lab D',
        tanggal: '2026-12-02',
        jamMulai: '15:00',
        jamSelesai: '16:00',
        catatan: null,
        asprakId: 'asprak1',
        asprakNama: 'Asprak Satu',
        status: 'BELUM_DIBUKA',
        dibuatPada: now,
      }),

      setDoc(doc(db, 'sesi', 'sesiLate', 'rahasia', 'kode'), { kode: '1234' }),
      setDoc(doc(db, 'sesi', 'sesiLate2', 'rahasia', 'kode'), { kode: '1234' }),
      setDoc(doc(db, 'sesi', 'sesiOnTime', 'rahasia', 'kode'), { kode: '5678' }),
      setDoc(doc(db, 'sesi', 'sesiBatch', 'rahasia', 'kode'), { kode: '4321' }),
      setDoc(doc(db, 'sesi', 'sesiTagihan', 'rahasia', 'kode'), { kode: '1111' }),
      setDoc(doc(db, 'sesi', 'sesiClosed', 'rahasia', 'kode'), { kode: '2222' }),

      setDoc(doc(db, 'izin', 'sesiLate_praktikan2'), {
        sesiId: 'sesiLate',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        praktikanId: 'praktikan2',
        praktikanNama: 'Praktikan Dua',
        praktikanNim: '55555555555555',
        sesiLabel: 'Pemrograman Mobile - A01 · Pertemuan 1',
        alasan: 'Sakit dan ada surat dokter.',
        kategoriAI: null,
        skorAI: null,
        statusAI: 'gagal',
        status: 'diterima',
        diajukanPada: now,
        diputuskanOleh: 'asprak1',
        diputuskanPada: now,
        catatanAsprak: 'Disetujui',
      }),
      setDoc(doc(db, 'izin', 'sesiOnTime_praktikan2'), {
        sesiId: 'sesiOnTime',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        praktikanId: 'praktikan2',
        praktikanNama: 'Praktikan Dua',
        praktikanNim: '55555555555555',
        sesiLabel: 'Pemrograman Mobile - A01 · Pertemuan 3',
        alasan: 'Ada keperluan keluarga.',
        kategoriAI: null,
        skorAI: null,
        statusAI: 'gagal',
        status: 'menunggu',
        diajukanPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiOnTime', 'presensi', 'praktikan2'), {
        praktikanId: 'praktikan2',
        praktikanNama: 'Praktikan Dua',
        praktikanNim: '55555555555555',
        kode: '5678',
        waktu: now,
        latitude: -6.2,
        longitude: 106.8,
        jarakMeter: 10,
        dalamRadius: true,
        terlambat: false,
        menitTerlambat: 0,
        acuanMulai: past,
        batasToleransi: future,
      }),

      setDoc(doc(db, 'pembayaran', 'order1'), {
        orderId: 'order1',
        tagihanId: 'sesiBatch_praktikan1',
        sesiId: 'sesiBatch',
        kelasId: 'pemrograman-mobile-a01',
        kelasNama: 'Pemrograman Mobile - A01',
        sesiLabel: 'Pemrograman Mobile - A01 · Pertemuan 4',
        praktikanId: 'praktikan1',
        praktikanNama: 'Praktikan Satu',
        praktikanNim: '44444444444444',
        nominal: 10000,
        status: 'pending',
        metodePembayaran: null,
        snapToken: 'snap',
        redirectUrl: 'https://example.test',
        tanggalTagihan: '2026-12-02',
        waktuTransaksi: now,
        diperbaruiPada: now,
      }),
      setDoc(doc(db, 'notifikasi', 'notif1'), {
        tipe: 'PEMBAYARAN_BERHASIL',
        judul: 'Pembayaran Berhasil',
        pesan: 'Pembayaran Anda berhasil.',
        sesiId: 'sesiBatch',
        kelasId: 'pemrograman-mobile-a01',
        tagihanId: 'sesiBatch_praktikan1',
        orderId: 'order1',
        targetUid: 'praktikan1',
        dibuatPada: now,
      }),
    ]);
  });
}

before(async () => {
  past = ts(new Date(Date.now() - 60 * 60 * 1000));
  future = ts(new Date(Date.now() + 60 * 60 * 1000));
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  });
  await testEnv.clearFirestore();
  await seed();
});

after(async () => {
  await testEnv?.cleanup();
});

test('users: read pemilik/aslab/asprak, praktikan lain ditolak', async () => {
  await assertSucceeds(getDoc(doc(db('aslab1', 'aslab1@test.com'), 'users', 'praktikan1')));
  await assertSucceeds(getDoc(doc(db('asprak1', 'asprak1@test.com'), 'users', 'praktikan2')));
  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan1')));
  await assertFails(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan2')));
});

test('users: create tanpa labIds berhasil, dengan labIds atau tanpa whitelist ditolak', async () => {
  await assertSucceeds(
    setDoc(doc(db('newprak', 'newprak@test.com'), 'users', 'newprak'), {
      nama: 'Praktikan Baru',
      nim: '77777777777777',
      email: 'newprak@test.com',
      peran: 'praktikan',
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    })
  );
  await assertSucceeds(
    setDoc(doc(db('newaslab', 'newaslab@test.com'), 'users', 'newaslab'), {
      nama: 'Aslab Baru',
      nim: '88888888888888',
      email: 'newaslab@test.com',
      peran: 'aslab',
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('nowhitelist', 'nowhitelist@test.com'), 'users', 'nowhitelist'), {
      nama: 'Aslab Tanpa Whitelist',
      nim: '99999999999999',
      email: 'nowhitelist@test.com',
      peran: 'aslab',
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('wrong', 'wrong@test.com'), 'users', 'wrong'), {
      nama: 'Asprak Salah Whitelist',
      nim: '10101010101010',
      email: 'wrong@test.com',
      peran: 'asprak',
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('labids', 'newprak2@test.com'), 'users', 'labids'), {
      nama: 'Praktikan LabIds',
      nim: '12121212121212',
      email: 'newprak2@test.com',
      peran: 'praktikan',
      labIds: ['lab1'],
      fcmToken: null,
      dibuatPada: serverTimestamp(),
    })
  );
});

test('users: pemilik hanya ubah profil/fcmToken, aslab tidak boleh ubah labIds user', async () => {
  await assertSucceeds(
    updateDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan1'), {
      fcmToken: null,
    })
  );
  await assertFails(
    updateDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan1'), {
      peran: 'aslab',
    })
  );
  await assertFails(
    updateDoc(doc(db('aslab1', 'aslab1@test.com'), 'users', 'praktikan1'), {
      labIds: ['lab1'],
    })
  );
});

test('konfigurasi/denda: semua user login bisa baca, hanya aslab bisa ubah >= 0', async () => {
  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'konfigurasi', 'denda')));
  await assertSucceeds(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'konfigurasi', 'denda'), {
      nominalDenda: 10000,
      gracePeriodMenit: 20,
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('asprak1', 'asprak1@test.com'), 'konfigurasi', 'denda'), {
      nominalDenda: 5000,
      gracePeriodMenit: 15,
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'konfigurasi', 'denda'), {
      nominalDenda: -100,
      gracePeriodMenit: 15,
      diperbaruiPada: serverTimestamp(),
    })
  );
});

test('laboratorium: murni ruangan fisik, hanya aslab, radius >= 1', async () => {
  await assertSucceeds(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'laboratorium', 'labBaru'), {
      nama: 'Lab Baru',
      lokasi: 'Gedung C',
      latitude: -6.1,
      longitude: 106.7,
      radius: 1,
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('asprak1', 'asprak1@test.com'), 'laboratorium', 'labAsprak'), {
      nama: 'Lab Asprak',
      lokasi: 'Gedung C',
      latitude: -6.1,
      longitude: 106.7,
      radius: 50,
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(db('aslab1', 'aslab1@test.com'), 'laboratorium', 'lab1'), {
      radius: 0,
      diperbaruiPada: serverTimestamp(),
    })
  );
  // Field legacy seperti mataKuliah / nominalDenda ditolak.
  await assertFails(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'laboratorium', 'labLegacy'), {
      nama: 'Lab Legacy',
      mataKuliah: 'Test',
      lokasi: 'Gedung C',
      latitude: -6.1,
      longitude: 106.7,
      radius: 50,
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    })
  );
});

test('kelas: hanya aslab boleh CRUD dengan slug deterministik; asprak ditolak', async () => {
  await assertSucceeds(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'kelas', 'jaringan-komputer-c01'), {
      nama: 'Jaringan Komputer - C01',
      namaNormalized: 'jaringan komputer - c01',
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'kelas', 'Slug Invalid!'), {
      nama: 'Invalid',
      namaNormalized: 'invalid',
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('asprak1', 'asprak1@test.com'), 'kelas', 'kelas-asprak'), {
      nama: 'Kelas Asprak',
      namaNormalized: 'kelas asprak',
      dibuatPada: serverTimestamp(),
      diperbaruiPada: serverTimestamp(),
    })
  );
  await assertFails(
    updateDoc(doc(db('asprak1', 'asprak1@test.com'), 'kelas', 'basis-data-b01'), {
      nama: 'Diubah Asprak',
      namaNormalized: 'diubah asprak',
      diperbaruiPada: serverTimestamp(),
    })
  );
});

test('kelasAnggota: CRUD hanya aslab, read pemilik/aslab/asprak kelas, list query in berhasil', async () => {
  await assertSucceeds(
    setDoc(doc(db('aslab1', 'aslab1@test.com'), 'kelasAnggota', 'basis-data-b01_praktikan1'), {
      kelasId: 'basis-data-b01',
      kelasNama: 'Basis Data - B01',
      userId: 'praktikan1',
      userNama: 'Praktikan Satu',
      userNim: '44444444444444',
      userEmail: 'praktikan1@test.com',
      peran: 'praktikan',
      ditambahkanPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('asprak1', 'asprak1@test.com'), 'kelasAnggota', 'pemrograman-mobile-a01_praktikan3'), {
      kelasId: 'pemrograman-mobile-a01',
      kelasNama: 'Pemrograman Mobile - A01',
      userId: 'praktikan3',
      userNama: 'Praktikan Tiga',
      userNim: '66666666666666',
      userEmail: 'praktikan3@test.com',
      peran: 'praktikan',
      ditambahkanPada: serverTimestamp(),
    })
  );
  // Query list oleh pemilik (userId == uid) berhasil.
  await assertSucceeds(
    getDocs(
      query(
        collection(db('praktikan1', 'praktikan1@test.com'), 'kelasAnggota'),
        where('userId', '==', 'praktikan1')
      )
    )
  );
  // Query list oleh Asprak untuk kelasnya berhasil.
  await assertSucceeds(
    getDocs(
      query(
        collection(db('asprak1', 'asprak1@test.com'), 'kelasAnggota'),
        where('kelasId', 'in', ['pemrograman-mobile-a01'])
      )
    )
  );
  // Asprak kelas lain ditolak membaca anggota kelas yang tidak diampunya.
  await assertFails(
    getDoc(
      doc(db('asprak2', 'asprak2@test.com'), 'kelasAnggota', 'pemrograman-mobile-a01_praktikan1')
    )
  );
});

test('sesi: create/delete dibatasi asprak kelas & status BELUM_DIBUKA', async () => {
  await assertSucceeds(
    setDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiBaru'), {
      pertemuan: 9,
      topik: 'Baru',
      kelasId: 'pemrograman-mobile-a01',
      kelasNama: 'Pemrograman Mobile - A01',
      labId: 'lab1',
      labNama: 'Lab D',
      tanggal: '2026-12-03',
      jamMulai: '08:00',
      jamSelesai: '09:00',
      catatan: null,
      asprakId: 'asprak1',
      asprakNama: 'Asprak Satu',
      status: 'BELUM_DIBUKA',
      dibuatPada: serverTimestamp(),
    })
  );
  await assertFails(
    setDoc(doc(db('asprak2', 'asprak2@test.com'), 'sesi', 'sesiPalsu'), {
      pertemuan: 9,
      topik: 'Palsu',
      kelasId: 'pemrograman-mobile-a01',
      kelasNama: 'Pemrograman Mobile - A01',
      labId: 'lab1',
      labNama: 'Lab D',
      tanggal: '2026-12-03',
      jamMulai: '08:00',
      jamSelesai: '09:00',
      catatan: null,
      asprakId: 'asprak2',
      asprakNama: 'Asprak Dua',
      status: 'BELUM_DIBUKA',
      dibuatPada: serverTimestamp(),
    })
  );
  await assertSucceeds(deleteDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiBelum')));
  await assertFails(deleteDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiLate')));
});

test('sesi: buka sesi + tulis kode rahasia dalam batch berhasil; kode hanya untuk asprak kelas', async () => {
  const dbAsprak = db('asprak1', 'asprak1@test.com');
  const batch = writeBatch(dbAsprak);
  batch.update(doc(dbAsprak, 'sesi', 'sesiOpenTest'), {
    status: 'DIBUKA',
    dibukaPada: serverTimestamp(),
    acuanMulai: past,
    batasToleransi: future,
  });
  batch.set(doc(dbAsprak, 'sesi', 'sesiOpenTest', 'rahasia', 'kode'), { kode: '9999' });
  await assertSucceeds(batch.commit());

  await assertSucceeds(
    getDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiOpenTest', 'rahasia', 'kode'))
  );
  await assertFails(
    getDoc(doc(db('asprak2', 'asprak2@test.com'), 'sesi', 'sesiOpenTest', 'rahasia', 'kode'))
  );
  await assertFails(
    getDoc(doc(db('aslab1', 'aslab1@test.com'), 'sesi', 'sesiOpenTest', 'rahasia', 'kode'))
  );
});

test('presensi (#5): terlambat tanpa tagihan ditolak; dengan tagihan & notif berhasil', async () => {
  // #5 anti-bypass: terlambat: true tanpa dokumen tagihan ditolak.
  await assertFails(
    setDoc(
      doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan1'),
      presensiPayload('praktikan1', 'Praktikan Satu')
    )
  );

  // Batch penuh presensi terlambat + tagihan + notifikasi berhasil.
  const dbP = db('praktikan1', 'praktikan1@test.com');
  const batch = writeBatch(dbP);
  batch.set(
    doc(dbP, 'sesi', 'sesiBatch', 'presensi', 'praktikan1'),
    presensiPayload('praktikan1', 'Praktikan Satu', { kode: '4321' })
  );
  batch.set(
    doc(dbP, 'tagihan', 'sesiBatch_praktikan1'),
    tagihanPayload('sesiBatch', 'praktikan1')
  );
  batch.set(
    doc(collection(dbP, 'notifikasi')),
    notifTagihanPayload('sesiBatch', 'praktikan1', 'sesiBatch_praktikan1')
  );
  await assertSucceeds(batch.commit());

  await assertSucceeds(
    getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'tagihan', 'sesiBatch_praktikan1'))
  );
});

test('presensi: manipulasi jam, radius, izin diterima, presensi ganda & bukan anggota ditolak', async () => {
  await assertFails(
    setDoc(
      doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan2'),
      presensiPayload('praktikan2', 'Praktikan Dua', { terlambat: false, menitTerlambat: 0 })
    )
  );
  await assertFails(
    setDoc(
      doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan2'),
      presensiPayload('praktikan2', 'Praktikan Dua', { waktu: Timestamp.now() })
    )
  );
  await assertFails(
    setDoc(
      doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan2'),
      presensiPayload('praktikan2', 'Praktikan Dua', { jarakMeter: 101 })
    )
  );

  // Izin sudah diterima => presensi ditolak.
  await assertFails(
    setDoc(
      doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan2'),
      presensiPayload('praktikan2', 'Praktikan Dua')
    )
  );

  // Tepat waktu diterima untuk anggota kelas; non-anggota ditolak.
  await assertSucceeds(
    setDoc(
      doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiOnTime', 'presensi', 'praktikan1'),
      presensiPayload('praktikan1', 'Praktikan Satu', {
        kode: '5678',
        terlambat: false,
        menitTerlambat: 0,
        batasToleransi: future,
      })
    )
  );
  await assertFails(
    setDoc(
      doc(db('praktikan3', 'praktikan3@test.com'), 'sesi', 'sesiOnTime', 'presensi', 'praktikan3'),
      presensiPayload('praktikan3', 'Praktikan Tiga', {
        kode: '5678',
        terlambat: false,
        menitTerlambat: 0,
        batasToleransi: future,
      })
    )
  );

  // Update/delete & sesi DITUTUP ditolak.
  await assertFails(
    updateDoc(
      doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiOnTime', 'presensi', 'praktikan1'),
      { terlambat: false }
    )
  );
  await assertFails(
    deleteDoc(
      doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiOnTime', 'presensi', 'praktikan1')
    )
  );
  await assertFails(
    setDoc(
      doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiClosed', 'presensi', 'praktikan1'),
      presensiPayload('praktikan1', 'Praktikan Satu', { kode: '2222' })
    )
  );
});

test('izin (#1): read dokumen non-existent berhasil; catatanAsprak diterima, catatanAsisten ditolak', async () => {
  // #1: getDoc izin yang belum ada harus diizinkan (resource == null).
  await assertSucceeds(
    getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'izin', 'sesiOnTime_praktikan1'))
  );

  // Pengajuan izin baru skema v2 berhasil.
  await assertSucceeds(
    setDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'izin', 'sesiLate2_praktikan1'), {
      sesiId: 'sesiLate2',
      kelasId: 'pemrograman-mobile-a01',
      kelasNama: 'Pemrograman Mobile - A01',
      praktikanId: 'praktikan1',
      praktikanNama: 'Praktikan Satu',
      praktikanNim: '44444444444444',
      sesiLabel: 'Pemrograman Mobile - A01 · Pertemuan 2',
      alasan: 'Menghadiri kegiatan akademik fakultas.',
      kategoriAI: null,
      skorAI: null,
      statusAI: 'gagal',
      status: 'menunggu',
      diajukanPada: serverTimestamp(),
    })
  );

  // Terima izin ditolak bila sudah presensi.
  await assertFails(
    updateDoc(doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiOnTime_praktikan2'), {
      status: 'diterima',
      catatanAsprak: 'Disetujui',
      diputuskanOleh: 'asprak1',
      diputuskanPada: serverTimestamp(),
    })
  );
  // Field legacy catatanAsisten ditolak.
  await assertFails(
    updateDoc(doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiOnTime_praktikan2'), {
      status: 'ditolak',
      catatanAsisten: 'Ditolak',
      diputuskanOleh: 'asprak1',
      diputuskanPada: serverTimestamp(),
    })
  );
  // catatanAsprak diterima.
  await assertSucceeds(
    updateDoc(doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiOnTime_praktikan2'), {
      status: 'ditolak',
      catatanAsprak: 'Ditolak karena sudah presensi',
      diputuskanOleh: 'asprak1',
      diputuskanPada: serverTimestamp(),
    })
  );
});

test('tagihan: nominal salah ditolak, update/delete klien ditolak', async () => {
  const dbP = db('praktikan1', 'praktikan1@test.com');
  const batch = writeBatch(dbP);
  batch.set(
    doc(dbP, 'sesi', 'sesiTagihan', 'presensi', 'praktikan1'),
    presensiPayload('praktikan1', 'Praktikan Satu', { kode: '1111' })
  );
  batch.set(
    doc(dbP, 'tagihan', 'sesiTagihan_praktikan1'),
    tagihanPayload('sesiTagihan', 'praktikan1', { nominal: 5000 })
  );
  await assertFails(batch.commit());

  await assertFails(
    setDoc(
      doc(dbP, 'tagihan', 'sesiTagihan_praktikan1_tanpa_presensi'),
      tagihanPayload('sesiTagihan', 'praktikan1')
    )
  );
  await assertFails(
    updateDoc(doc(dbP, 'tagihan', 'sesiBatch_praktikan1'), { status: 'lunas' })
  );
  await assertFails(deleteDoc(doc(dbP, 'tagihan', 'sesiBatch_praktikan1')));
});

test('pembayaran: read pemilik/aslab, asprak dan write ditolak', async () => {
  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'pembayaran', 'order1')));
  await assertSucceeds(getDoc(doc(db('aslab1', 'aslab1@test.com'), 'pembayaran', 'order1')));
  await assertFails(getDoc(doc(db('asprak1', 'asprak1@test.com'), 'pembayaran', 'order1')));
  await assertFails(
    setDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'pembayaran', 'order2'), {
      praktikanId: 'praktikan1',
      status: 'success',
    })
  );
});

test('notifikasi & tagihan/izin list queries', async () => {
  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'notifikasi', 'notif1')));
  await assertFails(getDoc(doc(db('praktikan2', 'praktikan2@test.com'), 'notifikasi', 'notif1')));

  const dbP = db('praktikan1', 'praktikan1@test.com');
  const snap = await getDocs(
    query(collection(dbP, 'notifikasi'), where('targetUid', '==', 'praktikan1'))
  );
  assert.ok(snap.docs.some((d) => d.data().tipe === 'TAGIHAN_DENDA_BARU'));

  // Asprak dapat melakukan list query tagihan & izin untuk kelas yang diampu.
  await assertSucceeds(
    getDocs(
      query(
        collection(db('asprak1', 'asprak1@test.com'), 'tagihan'),
        where('kelasId', 'in', ['pemrograman-mobile-a01'])
      )
    )
  );
  await assertSucceeds(
    getDocs(
      query(
        collection(db('asprak1', 'asprak1@test.com'), 'izin'),
        where('kelasId', 'in', ['pemrograman-mobile-a01'])
      )
    )
  );
  // Asprak lain ditolak list query untuk kelas yang bukan miliknya.
  await assertFails(
    getDocs(
      query(
        collection(db('asprak2', 'asprak2@test.com'), 'izin'),
        where('kelasId', 'in', ['pemrograman-mobile-a01'])
      )
    )
  );
});

test('sesi: ubah rincian setelah DIBUKA ditolak', async () => {
  await assertFails(
    updateDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiBatch'), {
      topik: 'Diubah setelah dibuka',
    })
  );
});

test('collectionGroup presensi: praktikan hanya baca milik sendiri; aslab baca semua', async () => {
  const snapPrak1 = await assertSucceeds(
    getDocs(
      query(
        collectionGroup(db('praktikan1', 'praktikan1@test.com'), 'presensi'),
        where('praktikanId', '==', 'praktikan1')
      )
    )
  );
  assert.ok(snapPrak1.size >= 1);

  await assertFails(
    getDocs(
      query(
        collectionGroup(db('praktikan1', 'praktikan1@test.com'), 'presensi'),
        where('praktikanId', '==', 'praktikan2')
      )
    )
  );

  await assertFails(
    getDocs(collectionGroup(db('praktikan1', 'praktikan1@test.com'), 'presensi'))
  );

  await assertSucceeds(
    getDocs(collectionGroup(db('aslab1', 'aslab1@test.com'), 'presensi'))
  );
});
