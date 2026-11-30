/* Vault: WebCrypto tanpa library. PBKDF2-SHA256 (310000) + AES-GCM-256, DEK acak per halaman.
   Browser: window.Vault. Node: module.exports. */
(() => {
const C = globalThis.crypto, S = C.subtle, ITER = 310000, te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ''; for (const c of new Uint8Array(u)) s += String.fromCharCode(c); return btoa(s); };
const un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rnd = n => C.getRandomValues(new Uint8Array(n));
const kek = async (pw, salt, iter) => S.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter },
  await S.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
const gcm = (k, iv, d) => S.encrypt({ name: 'AES-GCM', iv }, k, d);
const dek = raw => S.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
const wrapRaw = async (raw, pw, iter) => {
  const salt = rnd(16), iv = rnd(12);
  return { salt: b64(salt), wrap: { iv: b64(iv), ct: b64(await gcm(await kek(pw, salt, iter), iv, raw)) } };
};
const V = {
  fetchFn: null,
  // Kunci baru: { dek: CryptoKey, crypto: {v,kdf,iter,salt,wrap} }
  async createKeys(pw) {
    const raw = rnd(32);
    return { dek: await dek(raw), crypto: { v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, ...await wrapRaw(raw, pw, ITER) } };
  },
  async openDek(page, pw) {
    if (typeof pw !== 'string' || !pw) throw new Error('WRONG_PASSWORD');
    const c = page.crypto;
    try { return await dek(await S.decrypt({ name: 'AES-GCM', iv: un(c.wrap.iv) }, await kek(pw, un(c.salt), c.iter), un(c.wrap.ct))); }
    catch { throw new Error('WRONG_PASSWORD'); }
  },
  // Enkripsi payload dengan DEK yang sudah ada; salt+wrap dari `base` dipertahankan.
  async seal(base, key, plain) {
    const iv = rnd(12), { heading = '', body = '', photos = [], video = null, audio = null, music = null } = plain;
    const json = JSON.stringify({ heading, body, photos, video, audio, music }, (k, v) => k[0] === '_' || k === 'key' ? undefined : v);
    return { slug: plain.slug, kind: plain.kind, name: plain.name, role: plain.role || '', locked: true,
      crypto: { ...base, iv: b64(iv), ct: b64(await gcm(key, iv, te.encode(json))) } };
  },
  async encryptPage(plain, pw) { const k = await V.createKeys(pw); return V.seal(k.crypto, k.dek, plain); },
  // Payload apa adanya (src masih path .enc) + DEK; dipakai admin.
  async open(page, pw) {
    const key = await V.openDek(page, pw);
    try { return { payload: JSON.parse(td.decode(await S.decrypt({ name: 'AES-GCM', iv: un(page.crypto.iv) }, key, un(page.crypto.ct)))), dek: key }; }
    catch { throw new Error('CORRUPT'); }
  },
  async unlockPage(page, pw) {
    const { payload, dek: key } = await V.open(page, pw), f = V.fetchFn || globalThis.fetch;
    const fix = async m => {
      if (!m || !m.src || !m.src.endsWith('.enc')) return;
      const r = await f(m.src); if (!r.ok) throw new Error('FETCH_FAILED ' + m.src);
      m.src = URL.createObjectURL(new Blob([await V.decryptFile(await r.arrayBuffer(), key)], { type: m.mime || '' }));
    };
    await Promise.all([...payload.photos, payload.video, payload.audio, payload.music].map(fix));
    const { crypto, ...pub } = page;
    return { ...pub, ...payload };
  },
  async rewrapDek(page, key, newPw) {
    const w = await wrapRaw(await S.exportKey('raw', key), newPw, ITER);
    return { ...page, crypto: { ...page.crypto, v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, ...w } };
  },
  async rewrap(page, oldPw, newPw) { return V.rewrapDek(page, await V.openDek(page, oldPw), newPw); },
  async encryptFile(blob, key) { const iv = rnd(12); return new Blob([iv, await gcm(key, iv, await blob.arrayBuffer())]); },
  async decryptFile(buf, key) { const u = new Uint8Array(buf); return S.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12)); }
};
if (typeof module !== 'undefined') module.exports = V; else globalThis.Vault = V;
})();
