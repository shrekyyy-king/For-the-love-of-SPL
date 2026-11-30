(() => {
const $ = s => document.querySelector(s);
const LS = 'pesan-admin';
const WARN = 25 * 1024 * 1024, MAX = 95 * 1024 * 1024;
let cfg = JSON.parse(localStorage.getItem(LS) || '{}'), data, sha, cur, dirty = false;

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
const shrink = f => new Promise((res, rej) => {
  const i = new Image();
  i.onload = () => {
    const k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas');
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
  sha = j.sha; data = JSON.parse(dec(j.content));
  $('#setup').hidden = true; $('#editor').hidden = false;
  $('#stat').textContent = 'Terhubung: ' + cfg.repo;
  tabs(); open(data.pages[0].slug);
}

function tabs() {
  const t = $('#tabs'); t.replaceChildren();
  data.pages.forEach(p => t.append(h('button', { className: 'tab', role: 'tab', 'aria-selected': p.slug === (cur && cur.slug), onclick: () => open(p.slug) }, p.name || p.slug)));
}

function open(slug) {
  cur = data.pages.find(p => p.slug === slug);
  tabs();
  const f = $('#form'); f.replaceChildren();
  const field = (lbl, key, tag = 'input') => {
    const id = 'f-' + key, el = h(tag, { id, value: cur[key] || '', oninput: e => { cur[key] = e.target.value; mark(); pv(); } });
    return [h('label', { htmlFor: id }, lbl), el];
  };
  f.append(h('div', { className: 'card' },
    h('h2', {}, cur.kind === 'home' ? 'Beranda' : cur.kind === 'unit' ? 'Halaman unit' : 'Halaman anggota'),
    h('p', { className: 'hint' }, 'Alamat: #/' + (cur.kind === 'member' ? 'anggota/' : cur.kind === 'unit' ? 'unit/' : '') + cur.slug),
    field('Nama', 'name'), cur.kind === 'member' ? field('Peran', 'role') : '',
    field('Judul halaman', 'heading'),
    field('Isi pesan (pisahkan paragraf dengan baris kosong)', 'body', 'textarea')));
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
        try { const b = await shrink(f); cur.photos.push({ src: '', caption: '', _file: b, _url: URL.createObjectURL(b), _ext: 'jpg' }); toast(`${f.name}: ${mb(f.size)} → ${mb(b.size)}`); }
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
            m._file = f; m._url = URL.createObjectURL(f); m._ext = (f.name.split('.').pop() || 'bin').toLowerCase();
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

async function save() {
  const btn = $('#save'); btn.disabled = true;
  try {
    let n = 0; const ts = Date.now();
    for (const p of data.pages) {
      const items = [...p.photos.map(x => [x, 'img']), ...['video', 'audio', 'music'].filter(k => p[k]).map(k => [p[k], 'media'])];
      for (const [m, dir] of items) {
        if (!m._file) continue;
        const path = `${dir}/${p.slug}-${ts}-${++n}.${m._ext}`;
        $('#stat').textContent = `Mengunggah ${path}…`;
        await put(path, await blobB64(m._file), `Admin: unggah ${path}`);
        m.src = path; delete m._file; delete m._url;
      }
    }
    $('#stat').textContent = 'Menyimpan content.json…';
    const clean = JSON.stringify(data, (k, v) => k[0] === '_' || k === 'key' ? undefined : v, 1);
    const r = await put('content.json', enc(clean + '\n'), 'Admin: perbarui konten', sha);
    sha = r.content.sha; dirty = false; btn.hidden = true;
    $('#stat').textContent = 'Tersimpan. Situs terbarui dalam ±1 menit.';
    toast('Tersimpan ke GitHub'); open(cur.slug);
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
