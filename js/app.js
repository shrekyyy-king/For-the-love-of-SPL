/* app.js — layar masuk, sidebar, gerbang password, router hash, home. Milik akun 1.
   Password tidak pernah disimpan: hanya dipakai sekali untuk Vault.unlockPage lalu dikosongkan.
   Halaman terbuka hanya hidup di Map memori (hilang saat tab ditutup). */
(() => {
  'use strict';

  const FALLBACK = {
    site: { title: 'Pesan Perpisahan', owner: '', enterText: 'Ketuk untuk masuk' },
    pages: [{ slug: 'home', kind: 'home', name: 'Untuk Kalian', heading: 'Terima kasih untuk semuanya',
      body: 'content.json belum bisa dimuat. Jalankan lewat server lokal atau GitHub Pages.' }]
  };
  const PATHS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    unit: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 14c3 0 5 1.8 5 4.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 017.6-1.6"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chev: '<path d="M15 6l-6 6 6 6"/>'
  };
  const GROUP_NOTE = { unit: 'Unit', member: 'Personal' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const desktop = matchMedia('(min-width: 720px)');

  function h(tag, props, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null) n.append(k);
    return n;
  }
  const icon = (name, cls = '') => {
    const s = h('span', { class: `ico ${cls}`.trim(), 'aria-hidden': 'true' });
    s.innerHTML = `<svg viewBox="0 0 24 24" focusable="false">${PATHS[name]}</svg>`; // konstanta tepercaya
    return s;
  };

  let site = {}, pages = [], home = null, units = [], members = [];
  let entered = false, drawerOpen = false;
  const unlocked = new Map(); // "kind/slug" -> halaman lengkap (hanya memori)
  const rows = [];            // { li, a, page }

  const keyOf = p => `${p.kind}/${p.slug}`;
  const isLocked = p => !!p.locked && !unlocked.has(keyOf(p));
  const hrefFor = p => p.kind === 'home' ? '#/home' : p.kind === 'unit' ? `#/unit/${p.slug}` : `#/anggota/${p.slug}`;
  const initial = n => (n || '?').trim().charAt(0).toUpperCase();
  const paras = t => String(t || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean).map(s => h('p', { text: s }));

  function parseHash() {
    const p = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    return { type: p[0] || 'home', slug: p[1] || '' };
  }
  function findPage({ type, slug }) {
    if (type === 'home') return home;
    const kind = type === 'unit' ? 'unit' : type === 'anggota' ? 'member' : null;
    return pages.find(p => p.kind === kind && p.slug === slug) || null;
  }

  /* ---------- Avatar ---------- */
  function avatar(src, name, cls = '') {
    const box = () => h('span', { class: `avatar ${cls}`.trim(), 'aria-hidden': 'true', text: initial(name) });
    if (!src) return box();
    const img = h('img', { class: `avatar ${cls}`.trim(), src, alt: '', loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(box()), { once: true });
    return img;
  }
  const firstPhoto = p => { const f = unlocked.get(keyOf(p)) || p; return f.photos && f.photos[0] && f.photos[0].src; };

  /* ---------- Sidebar ---------- */
  function lockBadge(p) {
    if (!p.locked) return null;
    const open = unlocked.has(keyOf(p));
    const s = icon(open ? 'unlock' : 'lock', `nav-lock${open ? ' is-open' : ''}`);
    s.append(h('span', { class: 'sr', text: open ? ' (terbuka)' : ' (terkunci)' }));
    return s;
  }
  function row(p) {
    const a = h('a', { class: 'nav-item nav-item--row', href: hrefFor(p), title: p.name },
      avatar(p.locked ? '' : firstPhoto(p), p.name, 'avatar--sm'),
      h('span', { class: 'row-text' }, p.name, p.role ? h('small', { text: p.role }) : null),
      lockBadge(p));
    const li = h('li', {}, a);
    rows.push({ li, a, page: p });
    return li;
  }
  function refreshLocks() {
    rows.forEach(({ a, page }) => {
      const old = $('.nav-lock', a);
      const nw = lockBadge(page);
      if (old && nw) old.replaceWith(nw);
    });
  }

  function buildSidebar() {
    const nav = $('#sidebar');
    const sec = (id, ic, title, list) => h('section', { 'aria-labelledby': id, 'data-sec': id },
      h('h2', { class: 'sec-title', id }, icon(ic), h('span', { class: 'v-label', text: title })),
      h('ul', {}, list.map(row)));

    nav.append(
      h('div', { class: 'side-head' },
        avatar(site.avatar, site.owner || site.title, ''),
        h('div', { class: 'side-name' }, h('strong', { text: site.owner || site.title || 'Pesan' }),
          site.owner && site.title ? h('span', { text: site.title }) : null),
        h('button', { class: 'icon-btn collapse-btn', type: 'button', 'aria-expanded': 'true', 'aria-label': 'Ciutkan sidebar' }, icon('chev')),
        h('button', { class: 'icon-btn drawer-close', type: 'button', 'aria-label': 'Tutup menu' }, icon('close'))),
      h('div', { class: 'side-search', role: 'search' },
        h('label', { class: 'sr', for: 'side-search', text: 'Cari halaman' }), icon('search'),
        h('input', { id: 'side-search', type: 'search', placeholder: 'Cari nama atau unit', autocomplete: 'off' })),
      h('div', { class: 'side-scroll' },
        h('a', { class: 'nav-item nav-item--menu', href: '#/home', 'data-home': '' }, icon('home'), h('span', { class: 'v-label', text: 'Untuk Kalian' })),
        units.length ? sec('sec-unit', 'unit', 'Unit', units) : null,
        members.length ? sec('sec-personal', 'user', 'Personal', members) : null,
        h('p', { class: 'side-empty', id: 'side-empty', hidden: true, 'aria-live': 'polite', text: 'Tidak ada yang cocok.' })),
      h('div', { class: 'side-card' }, h('h2', { class: 'card-title', text: 'Lagu latar' }), h('div', { id: 'player-slot' })));

    const scrim = h('div', { id: 'scrim', class: 'scrim' });
    document.body.append(scrim);
    const menuBtn = $('#menu-btn');
    menuBtn.append(icon('menu'));

    menuBtn.addEventListener('click', () => setDrawer(true));
    $('.drawer-close', nav).addEventListener('click', () => { setDrawer(false); menuBtn.focus(); });
    scrim.addEventListener('click', () => setDrawer(false));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && drawerOpen) { setDrawer(false); menuBtn.focus(); }
    });
    desktop.addEventListener('change', () => setDrawer(false));

    const cb = $('.collapse-btn', nav);
    cb.addEventListener('click', () => {
      const c = document.body.classList.toggle('is-collapsed');
      cb.setAttribute('aria-expanded', String(!c));
      cb.setAttribute('aria-label', c ? 'Lebarkan sidebar' : 'Ciutkan sidebar');
    });

    $('#side-search').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase();
      rows.forEach(({ li, page }) => { li.hidden = !!q && !`${page.name} ${page.role || ''}`.toLowerCase().includes(q); });
      $$('[data-sec]', nav).forEach(s => { s.hidden = !$$('li', s).some(li => !li.hidden); });
      $('#side-empty').hidden = !q || rows.some(r => !r.li.hidden);
    });
    syncInert();
  }

  function setDrawer(open) {
    drawerOpen = open;
    document.body.classList.toggle('drawer-open', open);
    $('#menu-btn').setAttribute('aria-expanded', String(open));
    const sc = $('#scrim'); if (sc) sc.classList.toggle('is-open', open);
    syncInert();
    if (open) { const f = $('#side-search'); if (f) setTimeout(() => f.focus({ preventScroll: true }), 50); }
  }
  function syncInert() {
    const mobile = !desktop.matches;
    $('#sidebar').toggleAttribute('inert', !entered || (mobile && !drawerOpen));
    $('#main').toggleAttribute('inert', !entered || (mobile && drawerOpen));
  }

  function updateActive(page) {
    const cur = page ? hrefFor(page) : '';
    $$('#sidebar .nav-item').forEach(a => {
      const on = a.getAttribute('href') === cur;
      a.classList.toggle('is-active', on);
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
  }

  /* ---------- Home ---------- */
  function polaroid(m) {
    const locked = isLocked(m);
    const src = !locked && firstPhoto(m);
    let media;
    if (src) {
      media = h('img', { class: 'polaroid-img', src, alt: `Foto ${m.name}`, loading: 'lazy' });
      media.addEventListener('error', () => media.replaceWith(h('div', { class: 'polaroid-ph', 'aria-hidden': 'true', text: initial(m.name) })), { once: true });
    } else {
      media = h('div', { class: 'polaroid-ph', 'aria-hidden': 'true', text: initial(m.name) },
        m.locked ? h('span', { class: 'polaroid-lock' }, icon(locked ? 'lock' : 'unlock')) : null);
    }
    return h('li', {}, h('a', { class: 'member-polaroid', href: hrefFor(m) }, media,
      h('span', { class: 'polaroid-cap' }, m.name,
        m.role ? h('small', { text: m.role }) : null,
        m.locked ? h('span', { class: 'sr', text: locked ? 'Terkunci' : 'Terbuka' }) : null)));
  }
  function unitCard(u) {
    const full = unlocked.get(keyOf(u)) || u;
    return h('a', { class: 'unit-card', href: hrefFor(u) },
      h('span', { class: 'unit-name', text: u.name }),
      u.role ? h('span', { class: 'unit-role', text: u.role }) : null,
      isLocked(u)
        ? h('span', { class: 'unit-snippet' }, icon('lock'), 'Terkunci. Masukkan password untuk membuka.')
        : (full.heading ? h('span', { class: 'unit-snippet', text: full.heading }) : null));
  }
  /* Foto, video, dan pesan suara di home memakai komponen media.js. */
  function homeMedia(page) {
    const M = window.Media;
    if (!M) return { side: [], more: [] };
    const photos = page.photos || [];
    const open = n => M.lightbox().open(photos, n);
    const pol = n => (photos[n] ? M.photo(photos[n], n, open) : null);
    return {
      side: [pol(0), M.audio(page.audio), pol(1)].filter(Boolean),
      more: [M.video(page.video), ...photos.slice(2).map((p, k) => M.photo(p, k + 2, open))].filter(Boolean)
    };
  }
  function renderHome(page) {
    const m = homeMedia(page);
    return h('article', { class: 'home' },
      h('header', { class: 'home-hero' + (m.side.length ? ' has-side' : '') },
        h('div', { class: 'home-text' },
          h('h1', { text: page.heading || site.title || 'Untuk Kalian' }),
          h('div', { class: 'home-body' }, paras(page.body))),
        m.side.length ? h('aside', { class: 'home-media home-side' }, m.side) : null),
      m.more.length ? h('div', { class: 'home-media home-more' }, m.more) : null,
      units.length ? h('section', { class: 'home-units', 'aria-labelledby': 'h-unit' },
        h('h2', { id: 'h-unit', text: 'Unit' }), h('div', { class: 'unit-row' }, units.slice(0, 2).map(unitCard))) : null,
      members.length ? h('section', { class: 'home-members', 'aria-labelledby': 'h-personal' },
        h('h2', { id: 'h-personal', text: 'Personal' }), h('ul', { class: 'member-grid' }, members.map(polaroid))) : null);
  }

  /* ---------- Gerbang password ---------- */
  function envelope() {
    const w = h('div', { 'aria-hidden': 'true' });
    w.innerHTML = '<svg class="gate-env" viewBox="0 0 160 124" focusable="false"><rect class="env-body" x="8" y="22" width="144" height="94" rx="6"/>'
      + '<path class="env-flap" d="M10 26l70 52 70-52"/><circle class="env-seal" cx="80" cy="78" r="21"/>'
      + '<g class="env-lock"><rect x="70" y="77" width="20" height="14" rx="3"/><path d="M74 77v-4a6 6 0 0112 0v4"/></g></svg>';
    return w;
  }

  function gate(page) {
    const id = 'pw-gate';
    const input = h('input', { id, type: 'password', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off', required: true });
    const btn = h('button', { class: 'gate-btn', type: 'submit', text: 'Buka' });
    const msg = h('p', { class: 'gate-msg', 'aria-live': 'polite' });
    const card = h('div', { class: 'gate-card' }, envelope(),
      h('h1', { text: page.name }),
      h('p', { text: 'Surat ini dikunci. Masukkan password untuk membukanya.' }),
      h('form', { class: 'gate-form', novalidate: true }, h('label', { for: id, text: 'Password' }), input, btn, msg));
    const form = $('form', card);
    let busy = false;

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (busy) return;
      if (!input.value) { msg.textContent = 'Isi password dulu.'; input.focus(); return; }
      busy = true; btn.disabled = true; msg.textContent = 'Membuka…';
      const t0 = Date.now();
      let pw = input.value;
      try {
        if (!window.Vault) throw new Error('NO_VAULT');
        const res = await window.Vault.unlockPage(page, pw);
        const full = Object.assign({}, res, { slug: page.slug, kind: page.kind, name: page.name, role: page.role });
        delete full.crypto; full.locked = true; // 'locked' dipertahankan: media.js memakainya untuk menampilkan kotak catatan
        unlocked.set(keyOf(page), full);
        input.value = ''; pw = '';
        refreshLocks();
        show(); // render ulang rute ini dengan halaman terdekripsi
      } catch (err) {
        pw = ''; input.value = '';
        await wait(Math.max(0, 1000 - (Date.now() - t0)));
        msg.textContent = err && err.message === 'WRONG_PASSWORD' ? 'Password salah'
          : err && err.message === 'NO_VAULT' ? 'Modul pembuka belum terpasang.' : 'Halaman gagal dibuka. Coba lagi.';
        card.classList.remove('is-shake'); void card.offsetWidth; card.classList.add('is-shake');
        busy = false; btn.disabled = false; input.focus();
      }
    });
    return h('div', { class: 'gate' }, card);
  }

  /* ---------- Halaman lain ---------- */
  function placeholder(p, err) {
    return h('article', { class: 'ph-page' }, h('h1', { text: p.name }),
      p.role ? h('p', { text: p.role }) : null,
      p.heading ? h('h2', { text: p.heading }) : null,
      h('div', { class: 'home-body' }, paras(p.body)),
      h('p', { class: 'ph-note', text: err ? `renderPage gagal: ${err.message}` : 'Templat halaman (media.js + page.css) belum terpasang.' }));
  }
  const notFound = () => h('article', { class: 'ph-page' }, h('h1', { text: 'Halaman tidak ditemukan' }),
    h('p', {}, 'Coba kembali ke ', h('a', { href: '#/home', text: 'beranda' }), '.'));
  function toNode(out) {
    if (out instanceof Node) return out;
    const t = document.createElement('template'); t.innerHTML = String(out || ''); return t.content;
  }

  /* ---------- Router ---------- */
  function show() {
    const route = parseHash();
    const page = findPage(route);
    const mount = $('#page');
    let node, music = null, trackPage = page;

    if (!page) node = notFound();
    else if (page.kind === 'home') { node = renderHome(page); music = page.music || null; }
    else if (isLocked(page)) node = gate(page);
    else {
      const full = page.locked ? unlocked.get(keyOf(page)) : page;
      trackPage = full; music = full.music || null;
      if (typeof window.renderPage === 'function') {
        try { node = toNode(window.renderPage(full, site)); }
        catch (err) { console.error('renderPage gagal:', err.message); node = placeholder(full, err); }
      } else node = placeholder(full);
    }

    setDrawer(false);
    mount.classList.remove('is-in');
    mount.replaceChildren(node);
    void mount.offsetWidth;
    mount.classList.add('is-in');
    window.scrollTo(0, 0);
    updateActive(page);
    document.title = page && page.kind !== 'home' ? `${page.name} · ${site.title || ''}` : (site.title || 'Pesan Perpisahan');

    if (window.Player && typeof window.Player.setTrack === 'function') window.Player.setTrack(music, trackPage);
    const pw = $('#pw-gate'); if (pw && entered) pw.focus({ preventScroll: true });
  }

  /* ---------- Boot ---------- */
  async function load() {
    try {
      const r = await fetch('content.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) { console.warn('content.json gagal dimuat, memakai data cadangan.'); return FALLBACK; }
  }

  async function init() {
    const enter = $('#enter');
    enter.addEventListener('click', () => {
      try { window.Player && window.Player.unlock && window.Player.unlock(); } catch (e) { console.warn(e.message); }
      entered = true;
      document.body.classList.add('is-entered');
      syncInert();
      window.dispatchEvent(new CustomEvent('app:enter'));
      const pw = $('#pw-gate');
      (pw || $('#main')).focus({ preventScroll: true });
    }, { once: true });
    enter.focus({ preventScroll: true });

    const data = await load();
    site = data.site || {};
    pages = Array.isArray(data.pages) ? data.pages : [];
    home = pages.find(p => p.kind === 'home') || FALLBACK.pages[0];
    units = pages.filter(p => p.kind === 'unit');
    members = pages.filter(p => p.kind === 'member');

    $('#enter-title').textContent = site.title || 'Pesan Perpisahan';
    $('#enter-owner').textContent = site.owner || '';
    $('#enter-cta').textContent = site.enterText || 'Ketuk untuk masuk';

    if (window.Media && window.Media.setSite) window.Media.setSite(site);
    buildSidebar();
    window.addEventListener('hashchange', show);
    show();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
