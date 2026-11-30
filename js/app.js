/* app.js — layar masuk, sidebar, router hash, home. Milik akun 1. */
(() => {
  'use strict';

  const FALLBACK = {
    site: { title: 'Pesan Perpisahan', owner: '', enterText: 'Ketuk untuk masuk' },
    pages: [{
      slug: 'home', kind: 'home', name: 'Untuk Kalian', role: '',
      heading: 'Terima kasih untuk semuanya',
      body: 'content.json belum bisa dimuat. Jalankan lewat server lokal atau GitHub Pages.',
      photos: [], video: null, audio: null, music: null
    }]
  };

  const GROUP_OF = { home: 'home', unit: 'unit', anggota: 'personal' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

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

  let site = {}, pages = [], home = null, units = [], members = [], openGroup = null;

  const hrefFor = p => p.kind === 'home' ? '#/home'
    : p.kind === 'unit' ? `#/unit/${p.slug}` : `#/anggota/${p.slug}`;

  function parseHash() {
    const p = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    return { type: p[0] || 'home', slug: p[1] || '' };
  }

  function findPage({ type, slug }) {
    if (type === 'home') return home;
    const kind = type === 'unit' ? 'unit' : type === 'anggota' ? 'member' : null;
    return pages.find(p => p.kind === kind && p.slug === slug) || null;
  }

  const paras = text => String(text || '').split(/\n{2,}/)
    .map(t => t.trim()).filter(Boolean).map(t => h('p', { text: t }));

  /* ---------- Sidebar ---------- */
  function buildSidebar() {
    const nav = $('#sidebar');
    const label = t => h('span', { class: 'rail-text', text: t });
    const toggle = (group, t) => h('button', {
      class: 'rail-btn', type: 'button', 'data-group': group,
      'aria-expanded': 'false', 'aria-controls': `flyout-${group}`
    }, label(t));

    nav.append(
      h('a', { class: 'rail-btn', 'data-group': 'home', href: '#/home' }, label('Untuk Kalian')),
      toggle('unit', 'Unit'),
      toggle('personal', 'Personal'),
      h('div', { id: 'player-slot' })
    );

    const flyout = (group, title, list) => h('div', {
      class: 'flyout', id: `flyout-${group}`, 'data-group': group, role: 'region', 'aria-label': title
    }, h('h2', { text: title }), h('ul', {}, list.map(p =>
      h('li', {}, h('a', { href: hrefFor(p), 'data-href': hrefFor(p) },
        p.name, p.role ? h('small', { text: p.role }) : null)))));

    document.body.append(
      h('div', { id: 'scrim', class: 'scrim' }),
      flyout('unit', 'Unit', units),
      flyout('personal', 'Personal', members)
    );

    nav.addEventListener('click', e => {
      const btn = e.target.closest('.rail-btn');
      if (!btn) return;
      const g = btn.dataset.group;
      setFlyout(g === 'home' || openGroup === g ? null : g);
    });
    $('#scrim').addEventListener('click', () => setFlyout(null));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') setFlyout(null); });
  }

  function setFlyout(group) {
    openGroup = group;
    $$('.flyout').forEach(f => f.classList.toggle('is-open', f.dataset.group === group));
    $$('button.rail-btn').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.group === group)));
    $('#scrim').classList.toggle('is-open', !!group);
  }

  function updateActive(route, page) {
    const group = page ? GROUP_OF[route.type] : null;
    $$('.rail-btn').forEach(b => {
      const on = b.dataset.group === group;
      b.classList.toggle('is-active', on);
      if (b.tagName === 'A') on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    });
    const cur = page ? hrefFor(page) : '';
    $$('.flyout a').forEach(a => {
      const on = a.dataset.href === cur;
      a.classList.toggle('is-active', on);
      on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    });
  }

  /* ---------- Home ---------- */
  function placeholderBox(name) {
    return h('div', { class: 'polaroid-ph', 'aria-hidden': 'true', text: (name || '?').trim().charAt(0).toUpperCase() });
  }

  function polaroid(m) {
    const src = m.photos && m.photos[0] && m.photos[0].src;
    let media;
    if (src) {
      media = h('img', { class: 'polaroid-img', src, alt: `Foto ${m.name}`, loading: 'lazy' });
      media.addEventListener('error', () => media.replaceWith(placeholderBox(m.name)), { once: true });
    } else media = placeholderBox(m.name);
    return h('li', {}, h('a', { class: 'member-polaroid', href: hrefFor(m) },
      media,
      h('span', { class: 'polaroid-cap' }, m.name, m.role ? h('small', { text: m.role }) : null)));
  }

  function unitCard(u) {
    return h('a', { class: 'unit-card', href: hrefFor(u) },
      h('span', { class: 'unit-name', text: u.name }),
      u.role ? h('span', { class: 'unit-role', text: u.role }) : null,
      u.heading ? h('span', { class: 'unit-snippet', text: u.heading }) : null);
  }

  /* Foto, video, dan pesan suara di home memakai komponen dari media.js (akun 2). */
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
        h('h2', { id: 'h-unit', text: 'Unit' }),
        h('div', { class: 'unit-row' }, units.slice(0, 2).map(unitCard))) : null,
      members.length ? h('section', { class: 'home-members', 'aria-labelledby': 'h-personal' },
        h('h2', { id: 'h-personal', text: 'Personal' }),
        h('ul', { class: 'member-grid' }, members.map(polaroid))) : null);
  }

  /* ---------- Halaman lain ---------- */
  function placeholder(p, err) {
    return h('article', { class: 'ph-page' },
      h('h1', { text: p.name }),
      p.role ? h('p', { text: p.role }) : null,
      p.heading ? h('h2', { text: p.heading }) : null,
      h('div', { class: 'home-body' }, paras(p.body)),
      h('p', { class: 'ph-note', text: err
        ? `renderPage gagal: ${err.message}`
        : 'Templat halaman (media.js + page.css) belum terpasang.' }));
  }

  function notFound() {
    return h('article', { class: 'ph-page' },
      h('h1', { text: 'Halaman tidak ditemukan' }),
      h('p', {}, 'Coba kembali ke ', h('a', { href: '#/home', text: 'beranda' }), '.'));
  }

  function toNode(out) {
    if (out instanceof Node) return out;
    const t = document.createElement('template');
    t.innerHTML = String(out || '');
    return t.content;
  }

  /* ---------- Router ---------- */
  function show() {
    const route = parseHash();
    const page = findPage(route);
    const mount = $('#page');
    let node;

    if (!page) node = notFound();
    else if (page.kind === 'home') node = renderHome(page);
    else if (typeof window.renderPage === 'function') {
      try { node = toNode(window.renderPage(page)); }
      catch (err) { console.error(err); node = placeholder(page, err); }
    } else node = placeholder(page);

    setFlyout(null);
    mount.classList.remove('is-in');
    mount.replaceChildren(node);
    void mount.offsetWidth;
    mount.classList.add('is-in');
    window.scrollTo(0, 0);
    updateActive(route, page);

    document.title = page && page.kind !== 'home' ? `${page.name} · ${site.title || ''}` : (site.title || 'Pesan Perpisahan');
    if (window.Player && typeof window.Player.setTrack === 'function') {
      window.Player.setTrack(page ? page.music || null : null, page);
    }
  }

  /* ---------- Boot ---------- */
  async function load() {
    try {
      const r = await fetch('content.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) {
      console.warn('content.json gagal dimuat, memakai data cadangan.', e);
      return FALLBACK;
    }
  }

  async function init() {
    const enter = $('#enter');
    enter.addEventListener('click', () => {
      try { window.Player && window.Player.unlock && window.Player.unlock(); } catch (e) { console.warn(e); }
      $('#sidebar').removeAttribute('inert');
      $('#main').removeAttribute('inert');
      document.body.classList.add('is-entered');
      window.dispatchEvent(new CustomEvent('app:enter'));
      $('#main').focus({ preventScroll: true });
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

    buildSidebar();
    window.addEventListener('hashchange', show);
    show();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
