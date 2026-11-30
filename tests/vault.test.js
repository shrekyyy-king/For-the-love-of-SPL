const { test } = require('node:test');
const assert = require('node:assert/strict');
const Vault = require('../js/vault.js');
const plain = { slug: 'dina', kind: 'member', name: 'Dina', role: 'Ketua', heading: 'Rahasia Judul', body: 'Isi RAHASIA pesan', photos: [{ src: 'data:x', caption: 'Cap' }], video: { type: 'youtube', src: 'https://youtu.be/abcdefghijk' }, audio: null, music: null };

test('bolak-balik enkripsi/dekripsi, tanpa teks asli di output', async () => {
  const locked = await Vault.encryptPage(plain, 'kopi-laut-senja-47');
  assert.equal(locked.locked, true);
  assert.equal(locked.crypto.iter, 310000);
  const s = JSON.stringify(locked);
  for (const t of ['Rahasia Judul', 'RAHASIA', 'abcdefghijk', 'Cap']) assert.ok(!s.includes(t), t);
  const back = await Vault.unlockPage(locked, 'kopi-laut-senja-47');
  assert.equal(back.heading, plain.heading); assert.equal(back.body, plain.body);
  assert.deepEqual(back.video, plain.video); assert.equal(back.name, 'Dina'); assert.ok(!back.crypto);
});

test('password salah / kosong / data diubah -> error', async () => {
  const locked = await Vault.encryptPage(plain, 'benar-benar-1');
  await assert.rejects(Vault.unlockPage(locked, 'salah'), { message: 'WRONG_PASSWORD' });
  await assert.rejects(Vault.unlockPage(locked, ''), { message: 'WRONG_PASSWORD' });
  const bad = { ...locked, crypto: { ...locked.crypto, ct: Buffer.from('xxxxxxxxxxxxxxxxxxxxxxxxxxxx').toString('base64') } };
  await assert.rejects(Vault.unlockPage(bad, 'benar-benar-1'), { message: 'CORRUPT' });
});

test('rewrap: password lama gagal, baru berhasil, payload & file tetap', async () => {
  const k = await Vault.createKeys('lama-lama-11');
  const locked = await Vault.seal(k.crypto, k.dek, plain);
  const enc = await Vault.encryptFile(new Blob(['isi-foto']), k.dek);
  const re = await Vault.rewrap(locked, 'lama-lama-11', 'baru-baru-22');
  assert.equal(re.crypto.ct, locked.crypto.ct); assert.equal(re.crypto.iv, locked.crypto.iv);
  assert.notEqual(re.crypto.salt, locked.crypto.salt);
  await assert.rejects(Vault.unlockPage(re, 'lama-lama-11'), { message: 'WRONG_PASSWORD' });
  assert.equal((await Vault.unlockPage(re, 'baru-baru-22')).body, plain.body);
  const dek2 = await Vault.openDek(re, 'baru-baru-22');
  assert.equal(Buffer.from(await Vault.decryptFile(await enc.arrayBuffer(), dek2)).toString(), 'isi-foto');
});

test('encryptFile/decryptFile: format IV(12)+ciphertext; unlockPage memuat .enc', async () => {
  const k = await Vault.createKeys('file-file-33');
  const enc = await Vault.encryptFile(new Blob(['halo dunia']), k.dek);
  assert.equal(enc.size, 12 + 10 + 16);
  const buf = await enc.arrayBuffer();
  assert.equal(Buffer.from(await Vault.decryptFile(buf, k.dek)).toString(), 'halo dunia');
  const other = await Vault.createKeys('lain-lain-44');
  await assert.rejects(Vault.decryptFile(buf, other.dek));
  const locked = await Vault.seal(k.crypto, k.dek, { ...plain, photos: [{ src: 'img/a.enc', caption: 'x' }] });
  Vault.fetchFn = async () => ({ ok: true, arrayBuffer: async () => buf });
  const page = await Vault.unlockPage(locked, 'file-file-33');
  assert.match(page.photos[0].src, /^blob:/);
  assert.equal(await (await fetch(page.photos[0].src)).text(), 'halo dunia');
});
