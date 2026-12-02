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
    labId: 'lab1',
    mataKuliah: 'Pemrograman Mobile',
    sesiLabel: 'Pemrograman Mobile · Pertemuan 1',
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
    kelasId: 'kelas1',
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
      setDoc(doc(db, 'users', 'aslab1'), {
        nama: 'Aslab Satu', nim: '11111111111111', email: 'aslab1@test.com',
        peran: 'aslab', labIds: [], fcmToken: null, dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'asprak1'), {
        nama: 'Asprak Satu', nim: '22222222222222', email: 'asprak1@test.com',
        peran: 'asprak', labIds: ['lab1'], fcmToken: null, dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'asprak2'), {
        nama: 'Asprak Dua', nim: '33333333333333', email: 'asprak2@test.com',
        peran: 'asprak', labIds: ['lab2'], fcmToken: null, dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'praktikan1'), {
        nama: 'Praktikan Satu', nim: '44444444444444', email: 'praktikan1@test.com',
        peran: 'praktikan', labIds: ['lab1'], fcmToken: null, dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'praktikan2'), {
        nama: 'Praktikan Dua', nim: '55555555555555', email: 'praktikan2@test.com',
        peran: 'praktikan', labIds: ['lab1'], fcmToken: null, dibuatPada: now,
      }),
      setDoc(doc(db, 'users', 'praktikan3'), {
        nama: 'Praktikan Tiga', nim: '66666666666666', email: 'praktikan3@test.com',
        peran: 'praktikan', labIds: ['lab2'], fcmToken: null, dibuatPada: now,
      }),

      setDoc(doc(db, 'roleWhitelist', 'newaslab@test.com'), { peran: 'aslab', ditambahkanPada: now }),
      setDoc(doc(db, 'roleWhitelist', 'newasprak@test.com'), { peran: 'asprak', ditambahkanPada: now }),
      setDoc(doc(db, 'roleWhitelist', 'newasprak2@test.com'), { peran: 'asprak', ditambahkanPada: now }),
      setDoc(doc(db, 'roleWhitelist', 'wrong@test.com'), { peran: 'aslab', ditambahkanPada: now }),

      setDoc(doc(db, 'laboratorium', 'lab1'), {
        nama: 'Lab 1', mataKuliah: 'Pemrograman Mobile', lokasi: 'Gedung A',
        latitude: -6.2, longitude: 106.8, radius: 100,
        gracePeriodMenit: 15, nominalDenda: 10000,
        aslabId: 'aslab1', aslabNama: 'Aslab Satu',
        asprakIds: ['asprak1'], praktikanIds: ['praktikan1', 'praktikan2'],
        dibuatOleh: 'aslab1', dibuatPada: now, diperbaruiPada: now,
      }),
      setDoc(doc(db, 'laboratorium', 'lab2'), {
        nama: 'Lab 2', mataKuliah: 'Basis Data', lokasi: 'Gedung B',
        latitude: -6.3, longitude: 106.9, radius: 100,
        gracePeriodMenit: 10, nominalDenda: 15000,
        aslabId: 'aslab1', aslabNama: 'Aslab Satu',
        asprakIds: ['asprak2'], praktikanIds: ['praktikan3'],
        dibuatOleh: 'aslab1', dibuatPada: now, diperbaruiPada: now,
      }),

      setDoc(doc(db, 'kelas', 'kelas1'), {
        nama: 'Kelas A', mataKuliah: 'Pemrograman Mobile', labId: 'lab1',
        labNama: 'Lab 1', asprakId: 'asprak1', asprakNama: 'Asprak Satu',
        asistenId: 'asprak1', asistenNama: 'Asprak Satu', dibuatPada: now,
      }),
      setDoc(doc(db, 'kelas', 'kelas2'), {
        nama: 'Kelas B', mataKuliah: 'Basis Data', labId: 'lab2',
        labNama: 'Lab 2', asprakId: 'asprak2', asprakNama: 'Asprak Dua',
        asistenId: 'asprak2', asistenNama: 'Asprak Dua', dibuatPada: now,
      }),

      setDoc(doc(db, 'sesi', 'sesiLate'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 1, topik: 'Intro',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '08:00', jamSelesai: '09:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'DIBUKA',
        dibukaPada: past, acuanMulai: past, batasToleransi: past, dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiLate2'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 2, topik: 'Dasar',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '09:00', jamSelesai: '10:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'DIBUKA',
        dibukaPada: past, acuanMulai: past, batasToleransi: past, dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiOnTime'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 3, topik: 'Lanjut',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '10:00', jamSelesai: '11:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'DIBUKA',
        dibukaPada: past, acuanMulai: past, batasToleransi: future, dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiBatch'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 4, topik: 'Batch',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '11:00', jamSelesai: '12:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'DIBUKA',
        dibukaPada: past, acuanMulai: past, batasToleransi: past, dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiTagihan'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 5, topik: 'Tagihan',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '12:00', jamSelesai: '13:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'DIBUKA',
        dibukaPada: past, acuanMulai: past, batasToleransi: past, dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiClosed'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 6, topik: 'Closed',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '13:00', jamSelesai: '14:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'DITUTUP',
        dibukaPada: past, ditutupPada: now, acuanMulai: past,
        batasToleransi: past, dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiBelum'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 7, topik: 'Belum',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '14:00', jamSelesai: '15:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'BELUM_DIBUKA',
        dibuatPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiOpenTest'), {
        mataKuliah: 'Pemrograman Mobile', pertemuan: 8, topik: 'Open',
        kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-02',
        jamMulai: '15:00', jamSelesai: '16:00', ruang: 'Lab 1',
        labId: 'lab1', catatan: null, asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        asistenNama: 'Asprak Satu', status: 'BELUM_DIBUKA',
        dibuatPada: now,
      }),

      // Kode presensi untuk sesi yang DIBUKA.
      setDoc(doc(db, 'sesi', 'sesiLate', 'rahasia', 'kode'), { kode: '1234' }),
      setDoc(doc(db, 'sesi', 'sesiLate2', 'rahasia', 'kode'), { kode: '1234' }),
      setDoc(doc(db, 'sesi', 'sesiOnTime', 'rahasia', 'kode'), { kode: '5678' }),
      setDoc(doc(db, 'sesi', 'sesiBatch', 'rahasia', 'kode'), { kode: '4321' }),
      setDoc(doc(db, 'sesi', 'sesiTagihan', 'rahasia', 'kode'), { kode: '1111' }),
      setDoc(doc(db, 'sesi', 'sesiClosed', 'rahasia', 'kode'), { kode: '2222' }),

      // Izin diterima untuk praktikan2 pada sesiLate (proteksi presensi).
      setDoc(doc(db, 'izin', 'sesiLate_praktikan2'), {
        sesiId: 'sesiLate', kelasId: 'kelas1', labId: 'lab1',
        praktikanId: 'praktikan2', praktikanNama: 'Praktikan Dua',
        praktikanNim: '55555555555555', asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        sesiLabel: 'Pemrograman Mobile · Pertemuan 1', alasan: 'Sakit dan ada surat dokter.',
        kategoriAI: null, skorAI: null, statusAI: 'gagal', status: 'diterima',
        diajukanPada: now, diputuskanOleh: 'asprak1', diputuskanPada: now,
        catatanAsisten: 'Disetujui',
      }),
      // Izin menunggu + presensi sudah ada (proteksi arah sebaliknya).
      setDoc(doc(db, 'izin', 'sesiOnTime_praktikan2'), {
        sesiId: 'sesiOnTime', kelasId: 'kelas1', labId: 'lab1',
        praktikanId: 'praktikan2', praktikanNama: 'Praktikan Dua',
        praktikanNim: '55555555555555', asprakId: 'asprak1',
        asprakNama: 'Asprak Satu', asistenId: 'asprak1',
        sesiLabel: 'Pemrograman Mobile · Pertemuan 3', alasan: 'Ada keperluan keluarga.',
        kategoriAI: null, skorAI: null, statusAI: 'gagal', status: 'menunggu',
        diajukanPada: now,
      }),
      setDoc(doc(db, 'sesi', 'sesiOnTime', 'presensi', 'praktikan2'), {
        praktikanId: 'praktikan2', praktikanNama: 'Praktikan Dua',
        praktikanNim: '55555555555555', kode: '5678', waktu: now,
        latitude: -6.2, longitude: 106.8, jarakMeter: 10, dalamRadius: true,
        terlambat: false, menitTerlambat: 0, acuanMulai: past,
        batasToleransi: future,
      }),

      // Data pembayaran & notifikasi untuk pengujian read.
      setDoc(doc(db, 'pembayaran', 'order1'), {
        orderId: 'order1', tagihanId: 'sesiBatch_praktikan1', sesiId: 'sesiBatch',
        labId: 'lab1', sesiLabel: 'Pemrograman Mobile · Pertemuan 4',
        praktikanId: 'praktikan1', praktikanNama: 'Praktikan Satu',
        praktikanNim: '44444444444444', nominal: 10000, status: 'pending',
        metodePembayaran: null, snapToken: 'snap', redirectUrl: 'https://example.test',
        tanggalTagihan: '2026-12-02', waktuTransaksi: now, diperbaruiPada: now,
      }),
      setDoc(doc(db, 'notifikasi', 'notif1'), {
        tipe: 'PEMBAYARAN_BERHASIL', judul: 'Pembayaran Berhasil',
        pesan: 'Pembayaran Anda berhasil.', sesiId: 'sesiBatch',
        kelasId: 'kelas1', tagihanId: 'sesiBatch_praktikan1', orderId: 'order1',
        targetUid: 'praktikan1', dibuatPada: now,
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

test('users: create praktikan labIds kosong berhasil, aslab tanpa whitelist ditolak', async () => {
  await assertSucceeds(setDoc(doc(db('newprak', 'newprak@test.com'), 'users', 'newprak'), {
    nama: 'Praktikan Baru', nim: '77777777777777', email: 'newprak@test.com',
    peran: 'praktikan', labIds: [], fcmToken: null, dibuatPada: serverTimestamp(),
  }));
  await assertSucceeds(setDoc(doc(db('newaslab', 'newaslab@test.com'), 'users', 'newaslab'), {
    nama: 'Aslab Baru', nim: '88888888888888', email: 'newaslab@test.com',
    peran: 'aslab', labIds: [], fcmToken: null, dibuatPada: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(db('nowhitelist', 'nowhitelist@test.com'), 'users', 'nowhitelist'), {
    nama: 'Aslab Tanpa Whitelist', nim: '99999999999999',
    email: 'nowhitelist@test.com', peran: 'aslab', labIds: [],
    fcmToken: null, dibuatPada: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(db('wrong', 'wrong@test.com'), 'users', 'wrong'), {
    nama: 'Asprak Salah Whitelist', nim: '10101010101010',
    email: 'wrong@test.com', peran: 'asprak', labIds: [],
    fcmToken: null, dibuatPada: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(db('labids', 'newprak2@test.com'), 'users', 'labids'), {
    nama: 'Praktikan LabIds', nim: '12121212121212',
    email: 'newprak2@test.com', peran: 'praktikan', labIds: ['lab1'],
    fcmToken: null, dibuatPada: serverTimestamp(),
  }));
});

test('users: pemilik hanya boleh ubah profil/fcmToken, aslab boleh ubah labIds', async () => {
  await assertSucceeds(updateDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan1'), {
    fcmToken: null,
  }));
  await assertFails(updateDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan1'), {
    labIds: ['lab2'],
  }));
  await assertFails(updateDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'users', 'praktikan1'), {
    peran: 'aslab',
  }));
  await assertSucceeds(updateDoc(doc(db('aslab1', 'aslab1@test.com'), 'users', 'praktikan1'), {
    labIds: ['lab1', 'lab2'],
  }));
});

test('laboratorium: hanya aslab, validasi radius/grace/nominal', async () => {
  await assertSucceeds(setDoc(doc(db('aslab1', 'aslab1@test.com'), 'laboratorium', 'labBaru'), {
    nama: 'Lab Baru', mataKuliah: 'Test', lokasi: 'Gedung C',
    latitude: -6.1, longitude: 106.7, radius: 50,
    gracePeriodMenit: 15, nominalDenda: 10000,
    aslabId: 'aslab1', aslabNama: null, asprakIds: [], praktikanIds: [],
    dibuatOleh: 'aslab1', dibuatPada: serverTimestamp(), diperbaruiPada: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(db('asprak1', 'asprak1@test.com'), 'laboratorium', 'labAsprak'), {
    nama: 'Lab Asprak', mataKuliah: 'Test', lokasi: 'Gedung C',
    latitude: -6.1, longitude: 106.7, radius: 50,
    gracePeriodMenit: 15, nominalDenda: 10000,
    aslabId: 'asprak1', aslabNama: 'Asprak Satu', asprakIds: [], praktikanIds: [],
    dibuatOleh: 'asprak1', dibuatPada: serverTimestamp(), diperbaruiPada: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(db('aslab1', 'aslab1@test.com'), 'laboratorium', 'lab1'), {
    radius: 0,
  }));
});

test('kelas: hanya asprak anggota lab; lab lama dan baru dicek', async () => {
  await assertSucceeds(setDoc(doc(db('asprak1', 'asprak1@test.com'), 'kelas', 'kelasBaru'), {
    nama: 'Kelas Baru', mataKuliah: 'Pemrograman Mobile', labId: 'lab1',
    labNama: 'Lab 1', asprakId: 'asprak1', asprakNama: 'Asprak Satu',
    asistenId: 'asprak1', asistenNama: 'Asprak Satu', dibuatPada: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(db('asprak2', 'asprak2@test.com'), 'kelas', 'kelasPalsu'), {
    nama: 'Kelas Palsu', mataKuliah: 'Pemrograman Mobile', labId: 'lab1',
    labNama: 'Lab 1', asprakId: 'asprak2', asprakNama: 'Asprak Dua',
    asistenId: 'asprak2', asistenNama: 'Asprak Dua', dibuatPada: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(db('asprak1', 'asprak1@test.com'), 'kelas', 'kelas2'), {
    nama: 'Bajak Kelas',
  }));
});

test('sesi: create/delete dibatasi lab dan status BELUM_DIBUKA', async () => {
  await assertSucceeds(setDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiBaru'), {
    mataKuliah: 'Pemrograman Mobile', pertemuan: 9, topik: 'Baru',
    kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-03',
    jamMulai: '08:00', jamSelesai: '09:00', ruang: 'Lab 1', labId: 'lab1',
    catatan: null, asprakId: 'asprak1', asprakNama: 'Asprak Satu',
    asistenId: 'asprak1', asistenNama: 'Asprak Satu',
    status: 'BELUM_DIBUKA', dibuatPada: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(db('asprak2', 'asprak2@test.com'), 'sesi', 'sesiPalsu'), {
    mataKuliah: 'Pemrograman Mobile', pertemuan: 9, topik: 'Palsu',
    kelasId: 'kelas1', kelas: 'Kelas A', tanggal: '2026-12-03',
    jamMulai: '08:00', jamSelesai: '09:00', ruang: 'Lab 1', labId: 'lab1',
    catatan: null, asprakId: 'asprak2', asprakNama: 'Asprak Dua',
    asistenId: 'asprak2', asistenNama: 'Asprak Dua',
    status: 'BELUM_DIBUKA', dibuatPada: serverTimestamp(),
  }));
  await assertSucceeds(deleteDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiBelum')));
  await assertFails(deleteDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiLate')));
});

test('sesi: buka sesi + tulis kode rahasia dalam batch berhasil; kode hanya untuk asprak lab', async () => {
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

  await assertSucceeds(getDoc(doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiOpenTest', 'rahasia', 'kode')));
  await assertFails(getDoc(doc(db('asprak2', 'asprak2@test.com'), 'sesi', 'sesiOpenTest', 'rahasia', 'kode')));
  await assertFails(getDoc(doc(db('aslab1', 'aslab1@test.com'), 'sesi', 'sesiOpenTest', 'rahasia', 'kode')));
});

test('presensi: anti manipulasi jam, radius, presensi ganda, dan update/delete', async () => {
  await assertSucceeds(setDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan1'),
    presensiPayload('praktikan1', 'Praktikan Satu')
  ));

  await assertFails(setDoc(
    doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan2'),
    presensiPayload('praktikan2', 'Praktikan Dua', { terlambat: false, menitTerlambat: 0 })
  ));
  await assertFails(setDoc(
    doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan2'),
    presensiPayload('praktikan2', 'Praktikan Dua', { waktu: Timestamp.now() })
  ));
  await assertFails(setDoc(
    doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan2'),
    presensiPayload('praktikan2', 'Praktikan Dua', { jarakMeter: 101 })
  ));

  // Izin sudah diterima => presensi ditolak.
  await assertFails(setDoc(
    doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan2'),
    presensiPayload('praktikan2', 'Praktikan Dua')
  ));

  // Presensi ganda (create pada dokumen yang sudah ada) ditolak.
  await assertFails(setDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan1'),
    presensiPayload('praktikan1', 'Praktikan Satu')
  ));
  await assertFails(updateDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan1'),
    { terlambat: false }
  ));
  await assertFails(deleteDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiLate', 'presensi', 'praktikan1')
  ));

  // Sesi DITUTUP tidak menerima presensi.
  await assertFails(setDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiClosed', 'presensi', 'praktikan1'),
    presensiPayload('praktikan1', 'Praktikan Satu', { kode: '2222' })
  ));
});

test('izin: terima izin ditolak bila presensi sudah ada', async () => {
  await assertFails(updateDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiOnTime_praktikan2'),
    {
      status: 'diterima',
      catatanAsisten: 'Disetujui',
      diputuskanOleh: 'asprak1',
      diputuskanPada: serverTimestamp(),
    }
  ));
  await assertSucceeds(updateDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiOnTime_praktikan2'),
    {
      status: 'ditolak',
      catatanAsisten: 'Ditolak',
      diputuskanOleh: 'asprak1',
      diputuskanPada: serverTimestamp(),
    }
  ));
});

test('batch penuh: presensi terlambat + tagihan + notifikasi berhasil', async () => {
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

  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'tagihan', 'sesiBatch_praktikan1')));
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

  // Tagihan tanpa presensi di batch yang sama juga ditolak.
  await assertFails(setDoc(
    doc(dbP, 'tagihan', 'sesiTagihan_praktikan1_tanpa_presensi'),
    tagihanPayload('sesiTagihan', 'praktikan1')
  ));

  await assertFails(updateDoc(
    doc(dbP, 'tagihan', 'sesiBatch_praktikan1'),
    { status: 'lunas' }
  ));
  await assertFails(deleteDoc(doc(dbP, 'tagihan', 'sesiBatch_praktikan1')));
});

test('pembayaran: read pemilik/aslab, asprak dan write ditolak', async () => {
  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'pembayaran', 'order1')));
  await assertSucceeds(getDoc(doc(db('aslab1', 'aslab1@test.com'), 'pembayaran', 'order1')));
  await assertFails(getDoc(doc(db('asprak1', 'asprak1@test.com'), 'pembayaran', 'order1')));
  await assertFails(setDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'pembayaran', 'order2'),
    { praktikanId: 'praktikan1', status: 'success' }
  ));
});

test('notifikasi: read hanya target, create sesuai peran/tipe', async () => {
  await assertSucceeds(getDoc(doc(db('praktikan1', 'praktikan1@test.com'), 'notifikasi', 'notif1')));
  await assertFails(getDoc(doc(db('praktikan2', 'praktikan2@test.com'), 'notifikasi', 'notif1')));

  await assertSucceeds(setDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'notifikasi', 'notifAsprak'),
    {
      tipe: 'SESI_DIBUKA', judul: 'Sesi Dibuka', pesan: 'Sesi dibuka.',
      sesiId: 'sesiLate', kelasId: 'kelas1', tagihanId: null, orderId: null,
      targetUid: 'praktikan1', dibuatPada: serverTimestamp(),
    }
  ));
  await assertFails(setDoc(
    doc(db('aslab1', 'aslab1@test.com'), 'notifikasi', 'notifAslab'),
    {
      tipe: 'IZIN_DIPUTUSKAN', judul: 'Izin', pesan: 'Izin diputuskan.',
      sesiId: 'sesiLate', kelasId: 'kelas1', tagihanId: null, orderId: null,
      targetUid: 'praktikan1', dibuatPada: serverTimestamp(),
    }
  ));
  await assertFails(setDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'notifikasi', 'notifBayar'),
    {
      tipe: 'PEMBAYARAN_BERHASIL', judul: 'Bayar', pesan: 'Berhasil.',
      sesiId: 'sesiBatch', kelasId: 'kelas1', tagihanId: 'sesiBatch_praktikan1',
      orderId: 'order1', targetUid: 'praktikan1', dibuatPada: serverTimestamp(),
    }
  ));
});

test('roleWhitelist: get tanpa login berhasil, list/write ditolak', async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(unauthDb, 'roleWhitelist', 'newaslab@test.com')));
  await assertFails(getDocs(collection(unauthDb, 'roleWhitelist')));
  await assertFails(setDoc(doc(unauthDb, 'roleWhitelist', 'x@test.com'), { peran: 'aslab' }));
});

test('sesi: semua peran login boleh membaca (Peta lintas lab)', async () => {
  await assertSucceeds(getDoc(doc(db('praktikan3', 'praktikan3@test.com'), 'sesi', 'sesiLate')));
  await assertSucceeds(getDoc(doc(db('asprak2', 'asprak2@test.com'), 'sesi', 'sesiLate')));
});

test('presensi: aslab boleh membaca rekap, praktikan lain ditolak', async () => {
  await assertSucceeds(getDoc(doc(db('aslab1', 'aslab1@test.com'), 'sesi', 'sesiBatch', 'presensi', 'praktikan1')));
  await assertFails(getDoc(doc(db('praktikan2', 'praktikan2@test.com'), 'sesi', 'sesiBatch', 'presensi', 'praktikan1')));
});

test('presensi: tepat waktu diterima, bukan anggota lab ditolak', async () => {
  await assertSucceeds(setDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'sesi', 'sesiOnTime', 'presensi', 'praktikan1'),
    presensiPayload('praktikan1', 'Praktikan Satu', {
      kode: '5678', terlambat: false, menitTerlambat: 0,
      batasToleransi: future,
    })
  ));
  await assertFails(setDoc(
    doc(db('praktikan3', 'praktikan3@test.com'), 'sesi', 'sesiLate2', 'presensi', 'praktikan3'),
    presensiPayload('praktikan3', 'Praktikan Tiga')
  ));
});

test('tagihan & izin: asprak anggota lab boleh membaca, asprak lab lain ditolak', async () => {
  await assertSucceeds(getDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'tagihan', 'sesiBatch_praktikan1')
  ));
  await assertFails(getDoc(
    doc(db('asprak2', 'asprak2@test.com'), 'tagihan', 'sesiBatch_praktikan1')
  ));
  await assertSucceeds(getDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiLate_praktikan2')
  ));
  await assertFails(getDoc(
    doc(db('asprak2', 'asprak2@test.com'), 'izin', 'sesiLate_praktikan2')
  ));
});

test('izin & notifikasi: delete/update klien ditolak', async () => {
  await assertFails(deleteDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'izin', 'sesiLate_praktikan2')
  ));
  await assertFails(deleteDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'notifikasi', 'notif1')
  ));
  await assertFails(updateDoc(
    doc(db('praktikan1', 'praktikan1@test.com'), 'notifikasi', 'notif1'),
    { judul: 'Diubah' }
  ));
});

test('batch penuh: notifikasi tagihan dapat dibaca pemilik setelah commit', async () => {
  const dbP = db('praktikan1', 'praktikan1@test.com');
  const snap = await getDocs(query(
    collection(dbP, 'notifikasi'),
    where('targetUid', '==', 'praktikan1')
  ));
  assert.ok(snap.docs.some((d) => d.data().tipe === 'TAGIHAN_DENDA_BARU'));
});

test('sesi: ubah rincian setelah DIBUKA ditolak', async () => {
  await assertFails(updateDoc(
    doc(db('asprak1', 'asprak1@test.com'), 'sesi', 'sesiBatch'),
    { topik: 'Diubah setelah dibuka' }
  ));
});
