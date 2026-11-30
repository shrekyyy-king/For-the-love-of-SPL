(() => {
const $ = s => document.querySelector(s);
const LS = 'pesan-admin';
const WARN = 25 * 1024 * 1024, MAX = 95 * 1024 * 1024;
let cfg = JSON.parse(localStorage.getItem(LS) || '{}'), data, sha, cur, last, dirty = false;

const h = (t, p = {}, ...k) => {
  const e = document.createElement(t);
  for (const [a, v] of Object.entries(p)) a.startsWith('on') ? e.addEventListener(a.slice(2), v) : (a in e ? e[a] = v : e.setAttribute(a, v));
  k.flat().forEach(c => c != null && e.append(c.nodeType ? c : document.createTextNode(c)));
  return e;
};
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 3500); };
const mark = () => { dirty = true; $('#save').hidden = false; $('#stat').textContent = 'Ada perubahan belum disimpan'; };
const mb = n => (n / 1048576).toFixed(1) + ' MB';

const enc = s => { let r = ''; new TextEncoder().encode(s).forEach(c => r += String.fromCharCode(c)); return btoa(r); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\n/g, '')), c => c.charCodeAt(0)));
const blobB64 = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); });
const shrink = (f, max = 1600) => new Promise((res, rej) => {
  const i = new Image();
  i.onload = () => {
    const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = i.width * k; c.height = i.height * k;
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    c.toBlob(res, 'image/jpeg', .85);
  };
  i.onerror = () => rej(new Error('Gambar tidak bisa dibaca'));
  i.src = URL.createObjectURL(f);
});

const api = (p, o = {}) => fetch(`https://api.github.com/repos/${cfg.repo}/contents/${p}`, {
  ...o, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, ...(o.headers || {}) }
});
const put = async (path, b64, msg, shaOld) => {
  const r = await api(path, { method: 'PUT', body: JSON.stringify({ message: msg, content: b64, branch: cfg.branch, ...(shaOld && { sha: shaOld }) }) });
  if (!r.ok) throw new Error(r.status === 409 || r.status === 422 ? 'Konflik: konten di GitHub berubah. Muat ulang halaman lalu ulangi.' : `GitHub menolak (${r.status}). Cek token & izin Contents.`);
  return r.json();
};

async function load() {
  $('#stat').textContent = 'Memuat…';
  const r = await api(`content.json?ref=${cfg.branch}&t=${Date.now()}`);
  if (!r.ok) throw new Error(r.status === 401 ? 'Token ditolak.' : r.status === 404 ? 'Repo/branch/content.json tidak ditemukan.' : 'Gagal memuat (' + r.status + ').');
  const j = await r.json();
  sha = j.sha; data = JSON.parse(dec(j.content)); data.site = data.site || {};
  $('#setup').hidden = true; $('#editor').hidden = false;
  $('#stat').textContent = 'Terhubung: ' + cfg.repo;
  tabs(); open(data.pages[0].slug);
}

function tabs() {
  const t = $('#tabs'); t.replaceChildren();
  data.pages.forEach(p => t.append(h('button', { className: 'tab', role: 'tab', 'aria-selected': p.slug === last, onclick: () => open(p.slug) }, (p.locked ? '🔒 ' : '') + (p.name || p.slug))));
  t.append(h('button', { className: 'tab', role: 'tab', 'aria-selected': last === '__site', onclick: () => open('__site') }, 'Situs'));
}

function open(slug) {
  last = slug; tabs();
  const f = $('#form'); f.replaceChildren(); $('#pvc').replaceChildren();
  if (slug === '__site') { cur = null; return siteForm(); }
  cur = data.pages.find(p => p.slug === slug);
  if (cur.locked && !cur._vault) return unlockForm(cur);
  const field = (lbl, key, tag = 'input') => {
    const id = 'f-' + key, el = h(tag, { id, value: cur[key] || '', oninput: e => { cur[key] = e.target.value; mark(); pv(); } });
    return [h('label', { htmlFor: id }, lbl), el];
  };
  f.append(h('div', { className: 'card' },
    h('h2', {}, cur.kind === 'home' ? 'Beranda' : cur.kind === 'unit' ? 'Halaman unit' : 'Halaman anggota', ' ', badge(cur)),
    h('p', { className: 'hint' }, 'Alamat: #/' + (cur.kind === 'member' ? 'anggota/' : cur.kind === 'unit' ? 'unit/' : '') + cur.slug),
    field('Nama', 'name'), cur.kind === 'member' ? field('Peran', 'role') : '',
    field('Judul halaman', 'heading'),
    field('Isi pesan (pisahkan paragraf dengan baris kosong)', 'body', 'textarea')));
  f.append(passwordCard());
  f.append(photosCard());
  f.append(mediaCard('video', 'Video', ['youtube', 'file'], 'Video besar sebaiknya lewat YouTube, bukan file di repo.'));
  f.append(mediaCard('audio', 'Pesan suara', ['file', 'spotify', 'youtube'], 'Suara yang diputar di dalam halaman.'));
  f.append(mediaCard('music', 'Musik latar', ['file', 'spotify', 'youtube'], 'Lagu latar halaman ini.'));
  pv();
}

function photosCard() {
  const c = h('div', { className: 'card' }), list = h('div');
  const draw = () => {
    list.replaceChildren();
    cur.photos.forEach((p, i) => list.append(h('div', { className: 'ph' },
      h('img', { src: p._url || p.src, alt: '' }),
      h('input', { value: p.caption || '', placeholder: 'Keterangan foto', 'aria-label': 'Keterangan foto ' + (i + 1), oninput: e => { p.caption = e.target.value; mark(); pv(); } }),
      h('div', { className: 'row' },
        h('button', { className: 'small', title: 'Naik', disabled: !i, onclick: () => { cur.photos.splice(i - 1, 0, cur.photos.splice(i, 1)[0]); mark(); draw(); pv(); } }, '↑'),
        h('button', { className: 'small', onclick: () => { cur.photos.splice(i, 1); mark(); draw(); pv(); } }, 'Hapus')))));
    if (!cur.photos.length) list.append(h('p', { className: 'hint' }, 'Belum ada foto.'));
  };
  const inp = h('input', {
    type: 'file', accept: 'image/*', multiple: true, onchange: async e => {
      for (const f of e.target.files) {
        try { const b = await shrink(f); cur.photos.push({ src: '', caption: '', _file: b, _url: URL.createObjectURL(b), _ext: 'jpg', mime: 'image/jpeg' }); toast(`${f.name}: ${mb(f.size)} → ${mb(b.size)}`); }
        catch (x) { toast(x.message); }
      }
      e.target.value = ''; mark(); draw(); pv();
    }
  });
  c.append(h('h3', {}, 'Foto'), list, h('label', {}, 'Tambah foto (otomatis dikecilkan ke maks. 1600 px)'), inp);
  draw(); return c;
}

function mediaCard(key, title, types, note) {
  const c = h('div', { className: 'card' }), body = h('div');
  const names = { file: 'File upload', youtube: 'Link YouTube', spotify: 'Link Spotify' };
  const draw = () => {
    body.replaceChildren();
    const m = cur[key];
    const sel = h('select', {
      'aria-label': title, onchange: e => { cur[key] = e.target.value ? { type: e.target.value, src: '' } : null; mark(); draw(); pv(); }
    }, h('option', { value: '' }, '— tidak ada —'), types.map(t => h('option', { value: t, selected: m && m.type === t }, names[t])));
    body.append(sel);
    if (!m) return;
    if (m.type === 'file') {
      body.append(h('label', {}, 'Pilih file'),
        h('input', {
          type: 'file', accept: key === 'video' ? 'video/*' : 'audio/*', onchange: e => {
            const f = e.target.files[0]; if (!f) return;
            if (f.size > MAX) { e.target.value = ''; return toast(`${mb(f.size)} melebihi batas aman GitHub (100 MB). Pakai YouTube/Spotify.`); }
            m._file = f; m._url = URL.createObjectURL(f); m._ext = (f.name.split('.').pop() || 'bin').toLowerCase(); m.mime = f.type;
            m.src = m.src || ''; mark(); draw(); pv();
          }
        }));
      if (m._file) body.append(h('div', { className: 'warn' }, `${m._file.name} · ${mb(m._file.size)}` + (m._file.size > WARN ? ' — besar! Repo cepat membengkak dan halaman lambat. Sebaiknya pakai YouTube/Spotify.' : '')));
      else if (m.src) body.append(h('p', { className: 'hint' }, 'File saat ini: ' + m.src));
      body.append(h('div', { className: 'warn' }, 'Batas GitHub 100 MB per file; disarankan di bawah 25 MB.'));
    } else {
      body.append(h('label', {}, 'Tempel link'), h('input', { value: m.src, placeholder: m.type === 'youtube' ? 'https://www.youtube.com/watch?v=…' : 'https://open.spotify.com/track/…', oninput: e => { m.src = e.target.value.trim(); mark(); pv(); } }));
    }
  };
  c.append(h('h3', {}, title), h('p', { className: 'hint' }, note), body); draw(); return c;
}

function embed(m) {
  if (!m) return null;
  const s = m._url || m.src; if (!s) return null;
  if (m.type === 'file') return m.key === 'video' ? h('video', { src: s, controls: true }) : h('audio', { src: s, controls: true });
  if (m.type === 'youtube') { const id = (s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/) || [])[1]; return id ? h('iframe', { src: 'https://www.youtube.com/embed/' + id, allowfullscreen: true, title: 'YouTube' }) : h('p', { className: 'hint' }, 'Link YouTube belum valid.'); }
  if (m.type === 'spotify') return /open\.spotify\.com\//.test(s) ? h('iframe', { src: s.split('?')[0].replace('open.spotify.com/', 'open.spotify.com/embed/'), style: 'height:152px;aspect-ratio:auto', title: 'Spotify', allow: 'encrypted-media' }) : h('p', { className: 'hint' }, 'Link Spotify belum valid.');
}

function pv() {
  const c = $('#pvc'); c.replaceChildren();
  c.append(h('h2', {}, cur.heading || '(tanpa judul)'));
  if (cur.role) c.append(h('p', { className: 'hint' }, cur.name + ' · ' + cur.role));
  c.append(h('div', { className: 'msg' }, cur.body || ''));
  const wrap = h('div'); cur.photos.forEach(p => wrap.append(h('figure', { className: 'pol', style: 'margin:8px' }, h('img', { src: p._url || p.src, alt: p.caption || '' }), h('small', {}, p.caption || ''))));
  c.append(wrap);
  [['video', cur.video], ['audio', cur.audio], ['music', cur.music]].forEach(([k, m]) => {
    if (m) m.key = k === 'video' ? 'video' : 'audio';
    const e = embed(m); if (e) c.append(h('p', { className: 'hint' }, { video: 'Video', audio: 'Pesan suara', music: 'Musik latar' }[k]), e);
  });
}

const WORDS = 'api awan angin apel atap bambu bulan bunga batu burung biru buku bola benang cahaya cemara cerah daun danau debu delima dermaga embun fajar gunung gelombang gula guntur hujan hijau halaman ikan indah jalan jagung jeruk jendela kabut kapal kelapa kopi kucing kunci kuning laut langit lampu layang lembah madu malam mangga melati merah nasi nyiur ombak padi pagi pantai pasir payung pelangi pisang pohon pulau rumah rembulan roti sabun salju samudra sawah sayap senja sungai surya tanah tebing teh tenang timur topi tugu ubi udara ungu usia warna wangi yakin angsa asam awal bakso barat batik bening bintang cabai cincin damai dapur elang gading gerbang gitar jahe jala kenari kerang koral kupu lapang layar lilin lumbung mawar mimpi nada oasis pelita permata rindu ruang sabit seruni sutra taman tikar tunas ulat utara wijen'.split(' ');
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const badge = p => h('span', { className: 'badge ' + (p.locked ? 'lock' : 'pub') }, p.locked ? '🔒 TERKUNCI' : p.kind === 'home' ? 'PUBLIK (beranda)' : 'PUBLIK');

function passwordCard() {
  if (cur.kind === 'home') return '';
  const c = h('div', { className: 'card' }), meter = h('div', { className: 'meter' }, h('i')), lbl = h('p', { className: 'hint' });
  let gen = null;
  const bits = v => gen && gen.pw === v ? gen.bits : Math.round(v.length * Math.log2((/[a-z]/.test(v) * 26 + /[A-Z]/.test(v) * 26 + /\d/.test(v) * 10 + /[^a-zA-Z\d]/.test(v) * 32) || 1) * .5);
  const show = () => { const b = pw.value ? bits(pw.value) : 0, k = b < 36 ? 0 : b < 50 ? 1 : 2; meter.firstChild.style.width = Math.min(100, b * 1.6) + '%'; meter.dataset.k = k; lbl.textContent = pw.value ? ['Lemah', 'Cukup', 'Kuat'][k] + ' (±' + b + ' bit). Kata acak 5 buah ≈ 42 bit.' : ''; };
  const pw = h('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Minimal 8 karakter', 'aria-label': 'Password halaman', oninput: () => { gen = null; show(); } });
  const nw = h('select', { 'aria-label': 'Jumlah kata' }, [3, 4, 5].map(n => h('option', { value: n, selected: n === 5 }, n + ' kata')));
  const apply = async () => {
    const v = pw.value; if (v.length < 8) return toast('Password minimal 8 karakter.');
    if (bits(v) < 36) return toast('Password terlalu lemah, mudah ditebak. Pakai beberapa kata dipisah tanda hubung, atau tombol Buat otomatis.');
    try {
      if (cur._vault && !cur._vault.fresh) cur._vault.crypto = (await Vault.rewrapDek({ crypto: cur._vault.crypto }, cur._vault.dek, v)).crypto;
      else cur._vault = { ...await Vault.createKeys(v), fresh: true };
    } catch (e) { return toast('Gagal: ' + e.message); }
    cur.locked = true; pw.value = ''; gen = null; mark(); open(cur.slug);
    toast('Password diterapkan dan tidak akan tampil lagi. Berlaku setelah Simpan.');
  };
  c.append(h('h3', {}, 'Password'),
    cur.locked ? h('p', {}, '🔒 Terkunci. Mengganti password hanya membungkus ulang kunci; file tidak dienkripsi ulang.')
      : h('div', { className: 'warn' }, 'PUBLIK: halaman ini terbaca siapa saja, dan riwayat git bersifat publik selamanya. Pasang password sebelum mengisi konten asli.'),
    h('p', { className: 'hint' }, 'Password tidak disimpan di mana pun dan hanya tampil di sini. Salin dulu sebelum menerapkan.'),
    pw, meter, lbl,
    h('div', { className: 'row' }, nw,
      h('button', { onclick: () => { const k = +nw.value, p = Array.from({ length: k }, () => WORDS[rnd(WORDS.length)]).join('-') + '-' + String(rnd(100)).padStart(2, '0'); gen = { pw: p, bits: Math.round(k * Math.log2(WORDS.length) + Math.log2(100)) }; pw.value = p; show(); } }, 'Buat otomatis'),
      h('button', { onclick: () => pw.value ? navigator.clipboard.writeText(pw.value).then(() => toast('Password disalin'), () => toast('Gagal menyalin, salin manual.')) : toast('Belum ada password.') }, 'Salin'),
      h('button', { className: 'primary', onclick: apply }, cur.locked ? 'Ganti password' : 'Kunci halaman')));
  return c;
}

function unlockForm(p) {
  const inp = h('input', { type: 'password', autocomplete: 'off', 'aria-label': 'Password', onkeydown: e => e.key === 'Enter' && go() });
  const go = async () => {
    try {
      const { payload, dek } = await Vault.open(p, inp.value); inp.value = '';
      Object.assign(p, payload, { _vault: { dek, crypto: p.crypto } }); delete p.crypto;
      await decryptPreviews(p); open(p.slug);
    } catch (e) { inp.value = ''; toast(e.message === 'WRONG_PASSWORD' ? 'Password salah.' : 'Gagal membuka: ' + e.message); }
  };
  $('#form').append(h('div', { className: 'card' }, h('h2', {}, '🔒 ' + p.name), h('p', { className: 'hint' }, 'Halaman terkunci. Masukkan password untuk membaca dan mengedit.'),
    h('label', {}, 'Password'), inp, h('div', { className: 'row' }, h('button', { className: 'primary', onclick: go }, 'Buka'))));
}

async function decryptPreviews(p) {
  for (const m of [...p.photos, p.video, p.audio, p.music]) {
    if (!m || !m.src || !m.src.endsWith('.enc') || m._url) continue;
    try {
      const r = await api(m.src + '?ref=' + cfg.branch, { headers: { Accept: 'application/vnd.github.raw+json' } });
      if (!r.ok) throw 0;
      m._url = URL.createObjectURL(new Blob([await Vault.decryptFile(await r.arrayBuffer(), p._vault.dek)], { type: m.mime || '' }));
    } catch { toast('Sebagian media gagal didekripsi.'); }
  }
}

function siteForm() {
  const s = data.site, f = $('#form'), fld = (l, k, ph = '') => [h('label', {}, l), h('input', { value: s[k] || '', placeholder: ph, oninput: e => { s[k] = e.target.value; mark(); } })];
  const prev = h('img', { src: s._url || s.avatar || '', alt: '', style: 'width:72px;height:72px;object-fit:cover;border-radius:50%;border:3px solid #fff' });
  f.append(h('div', { className: 'card' }, h('h2', {}, 'Pengaturan situs'),
    fld('Judul situs', 'title'), fld('Pemilik', 'owner'), fld('Teks layar masuk', 'enterText'),
    fld('Endpoint feedback (URL web app Apps Script)', 'feedbackEndpoint', 'https://script.google.com/macros/s/…/exec'),
    h('label', {}, 'Avatar situs'), prev, fld('Path/URL avatar', 'avatar', 'img/avatar.jpg'),
    h('label', {}, 'Atau unggah (dikecilkan ke 512 px; avatar bersifat publik)'),
    h('input', { type: 'file', accept: 'image/*', onchange: async e => { const x = e.target.files[0]; if (!x) return; try { const b = await shrink(x, 512); s._file = b; s._url = URL.createObjectURL(b); prev.src = s._url; mark(); } catch (er) { toast(er.message); } } })));
}

async function save() {
  const pub = data.pages.filter(p => p.kind !== 'home' && !p.locked).length;
  if (pub && !confirm(`${pub} halaman unit/anggota masih PUBLIK (tanpa password): isinya terbaca siapa saja dan tersimpan permanen di riwayat git. Tetap simpan?`)) return;
  const btn = $('#save'); btn.disabled = true;
  try {
    const ts = Date.now(); let n = 0; const out = [];
    const items = p => [...p.photos.map(x => [x, 'img']), ...['video', 'audio', 'music'].filter(k => p[k] && p[k].type === 'file').map(k => [p[k], 'media'])];
    if (data.site._file) { const path = `img/avatar-${ts}.jpg`; await put(path, await blobB64(data.site._file), 'Admin: avatar'); data.site.avatar = path; delete data.site._file; }
    for (const p of data.pages) {
      if (p.locked && !p._vault) { out.push(p); continue; }          // terkunci & tidak dibuka: tidak disentuh
      const dek = p._vault && p._vault.dek;
      if (p.locked && !dek) throw new Error('Batal: halaman terkunci tanpa kunci.');
      for (const [m, dir] of items(p)) {
        let blob = m._file;
        if (!blob && dek && m.src && !m.src.endsWith('.enc') && !/^(data:|https?:|blob:)/.test(m.src)) {   // file lama yang kini harus dikunci
          const r = await api(m.src + '?ref=' + cfg.branch, { headers: { Accept: 'application/vnd.github.raw+json' } });
          if (!r.ok) throw new Error('Tidak bisa membaca ' + m.src + ' untuk dienkripsi.');
          blob = new Blob([await r.arrayBuffer()], { type: m.mime || (dir === 'img' ? 'image/jpeg' : '') }); m._url = m._url || URL.createObjectURL(blob);
        }
        if (!blob) continue;
        const path = `${dir}/${p.slug}-${++n}-${ts}.${dek ? 'enc' : m._ext}`;
        if (dek && !path.endsWith('.enc')) throw new Error('Batal: mencegah unggahan plaintext.');
        $('#stat').textContent = 'Mengunggah ' + path + '…';
        await put(path, await blobB64(dek ? await Vault.encryptFile(blob, dek) : blob), 'Admin: unggah ' + path);
        m.src = path; m.mime = m.mime || blob.type; delete m._file; if (!dek) delete m._url;
      }
      if (dek) { out.push(await Vault.seal(p._vault.crypto, dek, p)); p._vault.fresh = false; } else out.push(p);
    }
    $('#stat').textContent = 'Menyimpan content.json…';
    const json = JSON.stringify({ site: data.site, pages: out }, (k, v) => k[0] === '_' || k === 'key' || k === 'mime' ? undefined : v, 1);
    const r = await put('content.json', enc(json + '\n'), 'Admin: perbarui konten', sha);
    sha = r.content.sha; dirty = false; btn.hidden = true;
    $('#stat').textContent = 'Tersimpan. Situs terbarui dalam ±1 menit.';
    toast('Tersimpan ke GitHub'); open(last);
  } catch (e) { toast(e.message); $('#stat').textContent = 'Gagal menyimpan'; }
  btn.disabled = false;
}

$('#connect').onclick = async () => {
  cfg = { repo: $('#repo').value.trim(), branch: $('#branch').value.trim() || 'main', token: $('#token').value.trim() };
  if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo) || !cfg.token) return toast('Isi repo (pemilik/nama) dan token.');
  try { await load(); localStorage.setItem(LS, JSON.stringify(cfg)); } catch (e) { toast(e.message); }
};
$('#save').onclick = save;
$('#logout').onclick = () => { if (!dirty || confirm('Perubahan belum disimpan akan hilang. Lanjut?')) { localStorage.removeItem(LS); location.reload(); } };
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

if (cfg.token) load().catch(e => { toast(e.message); $('#setup').hidden = false; });
else $('#setup').hidden = false;
})();
