/*! media.js: komponen foto, video, audio + renderPage(page).
 *  Muat sebelum player.js. Pakai: container.replaceChildren(renderPage(page)). */
(function () {
  'use strict';

  /* ---------- util ---------- */
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => c != null && el.append(c.nodeType ? c : document.createTextNode(c)));
    return el;
  };
  const ytId = s => {
    s = String(s || '').trim();
    const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/);
    return m ? m[1] : /^[\w-]{11}$/.test(s) ? s : null;
  };
  const spotify = s => {
    const m = String(s || '').match(/(?:spotify:|open\.spotify\.com\/(?:intl-[a-z]+\/)?)(track|album|playlist|episode|show)[:/]([A-Za-z0-9]+)/);
    return m ? { kind: m[1], id: m[2], uri: `spotify:${m[1]}:${m[2]}`, embed: `https://open.spotify.com/embed/${m[1]}/${m[2]}` } : null;
  };
  const fmt = s => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
  const hold = on => window.Player && window.Player.hold(on); // jeda musik latar saat video/pesan suara jalan
  const tape = () => h('span', { class: 'tape', 'aria-hidden': 'true' });

  /* ---------- lightbox ---------- */
  let LB;
  function lightbox() {
    if (LB) return LB;
    let items = [], i = 0, back = null, x0 = 0;
    const img = h('img', { alt: '' }), cap = h('p', { class: 'lb-cap' });
    const el = h('div', { class: 'lightbox', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Foto', hidden: true },
      h('button', { class: 'lb-x', type: 'button', 'aria-label': 'Tutup', onclick: close }, '×'),
      h('button', { class: 'lb-nav lb-prev', type: 'button', 'aria-label': 'Foto sebelumnya', onclick: () => go(-1) }, '‹'),
      h('figure', { class: 'lb-fig' }, img, cap),
      h('button', { class: 'lb-nav lb-next', type: 'button', 'aria-label': 'Foto berikutnya', onclick: () => go(1) }, '›'));
    function show() {
      const p = items[i];
      img.src = p.src; img.alt = p.caption || 'Foto kenangan'; cap.textContent = p.caption || '';
      el.classList.toggle('single', items.length < 2);
    }
    function go(d) { i = (i + d + items.length) % items.length; show(); }
    function close() { el.hidden = true; document.body.classList.remove('lb-open'); back && back.focus && back.focus(); }
    el.addEventListener('click', e => { if (e.target === el) close(); });
    el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50 && items.length > 1) go(dx < 0 ? 1 : -1);
    });
    document.addEventListener('keydown', e => {
      if (el.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    });
    document.body.append(el);
    return (LB = {
      open(list, n) {
        items = list; i = n; back = document.activeElement; show();
        el.hidden = false; document.body.classList.add('lb-open'); el.querySelector('.lb-x').focus();
      }
    });
  }

  /* ---------- foto polaroid ---------- */
  const TILT = [-2.5, 1.8, -1, 2.6, -1.8, 1.2];
  function polaroid(p, i, open) {
    return h('figure', { class: 'polaroid', style: `--tilt:${TILT[i % TILT.length]}deg` },
      tape(),
      h('button', { class: 'polaroid-btn', type: 'button', 'aria-label': 'Perbesar foto', onclick: () => open(i) },
        h('img', { src: p.src, alt: p.caption || 'Foto kenangan', loading: 'lazy', decoding: 'async' })),
      p.caption ? h('figcaption', {}, p.caption) : null);
  }

  /* ---------- video berbingkai ---------- */
  function video(v) {
    if (!v || !v.src) return null;
    let inner;
    if (v.type === 'youtube') {
      const id = ytId(v.src);
      if (!id) return null;
      inner = h('iframe', {
        src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`, title: 'Video kenangan', loading: 'lazy',
        allow: 'accelerometer; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true
      });
    } else {
      inner = h('video', { src: v.src, controls: true, playsinline: true, preload: 'metadata' });
      inner.addEventListener('play', () => hold(true));
      ['pause', 'ended'].forEach(ev => inner.addEventListener(ev, () => hold(false)));
    }
    return h('figure', { class: 'vframe' }, tape(), h('div', { class: 'vframe-screen' }, inner), h('figcaption', {}, 'Rekaman kenangan'));
  }

  /* ---------- audio: kaset (file) / kartu embed (Spotify, YouTube) ---------- */
  const reel = () => h('span', { class: 'reel', 'aria-hidden': 'true' });
  function audio(a) {
    if (!a || !a.src) return null;
    if (a.type === 'spotify' || a.type === 'youtube') {
      let embed;
      if (a.type === 'spotify') {
        const s = spotify(a.src);
        if (!s) return null;
        embed = h('iframe', { class: 'cs-spotify', src: s.embed, height: s.kind === 'track' ? 152 : 352, title: 'Pesan suara (Spotify)', loading: 'lazy', allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture' });
      } else {
        const id = ytId(a.src);
        if (!id) return null;
        embed = h('div', { class: 'cs-yt' }, h('iframe', { src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, title: 'Pesan suara (YouTube)', loading: 'lazy', allow: 'encrypted-media; picture-in-picture', allowfullscreen: true }));
      }
      return h('div', { class: 'cassette cassette--embed' }, h('p', { class: 'cs-title' }, 'Pesan suara'), embed);
    }
    const el = h('audio', { src: a.src, preload: 'metadata' });
    const btn = h('button', { class: 'cs-play', type: 'button' });
    const bar = h('input', { class: 'cs-seek', type: 'range', min: 0, max: 100, value: 0, step: 0.1, 'aria-label': 'Posisi audio' });
    const time = h('span', { class: 'cs-time' }, '0:00');
    const card = h('div', { class: 'cassette' }, el,
      h('p', { class: 'cs-title' }, 'Pesan suara'),
      h('div', { class: 'cs-window' }, reel(), h('span', { class: 'cs-tape' }), reel()),
      h('div', { class: 'cs-ctl' }, btn, bar, time));
    const paint = on => {
      card.classList.toggle('playing', on);
      btn.setAttribute('aria-label', on ? 'Jeda pesan suara' : 'Putar pesan suara');
      btn.innerHTML = on
        ? '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
    };
    paint(false);
    btn.addEventListener('click', () => (el.paused ? el.play() : el.pause()));
    el.addEventListener('play', () => { paint(true); hold(true); });
    ['pause', 'ended'].forEach(ev => el.addEventListener(ev, () => { paint(false); hold(false); }));
    el.addEventListener('timeupdate', () => { bar.value = el.duration ? (el.currentTime / el.duration) * 100 : 0; time.textContent = fmt(el.currentTime); });
    el.addEventListener('loadedmetadata', () => { time.textContent = fmt(el.duration); });
    bar.addEventListener('input', () => { if (el.duration) el.currentTime = (bar.value / 100) * el.duration; });
    return card;
  }

  /* ---------- halaman ---------- */
  const paragraphs = text =>
    String(text || '').split(/\n{2,}/).filter(t => t.trim())
      .map(t => h('p', {}, t.split('\n').flatMap((l, i) => (i ? [h('br'), l] : [l]))));

  function renderPage(page) {
    const photos = page.photos || [];
    const open = n => lightbox().open(photos, n);
    const pol = n => (photos[n] ? polaroid(photos[n], n, open) : null);
    const side = [pol(0), audio(page.audio), pol(1)].filter(Boolean);
    const more = [video(page.video), ...photos.slice(2).map((p, k) => polaroid(p, k + 2, open))].filter(Boolean);

    const head = h('header', { class: 'pg-head' },
      h('h1', { class: 'pg-name' }, page.name || ''),
      page.role ? h('p', { class: 'sticky' }, page.role) : null);
    const letter = h('section', { class: 'letter' },
      page.heading ? h('h2', { class: 'letter-title' }, page.heading) : null,
      h('div', { class: 'letter-body' }, paragraphs(page.body)),
      page.kind === 'member' && page.name ? h('p', { class: 'letter-sign' }, `Dari ${page.name}`) : null);

    return h('article', { class: `page page--${page.kind || 'unit'}`, 'data-slug': page.slug || '' },
      head,
      h('div', { class: 'pg-grid' + (side.length ? '' : ' pg-grid--solo') },
        letter, side.length ? h('aside', { class: 'pg-side' }, side) : null),
      more.length ? h('div', { class: 'pg-more' }, more) : null);
  }

  window.renderPage = renderPage;
  window.Media = { renderPage, photo: polaroid, video, audio, lightbox, util: { h, ytId, spotify } };
})();
