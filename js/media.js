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
  // src boleh blob:, data: (gambar/audio/video), http(s), atau path relatif; skema skrip ditolak
  const safe = s => (s && !/^\s*(javascript|vbscript|data:text)/i.test(s) ? s : '');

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
      img.src = safe(p.src); img.alt = p.caption || 'Foto kenangan'; cap.textContent = p.caption || '';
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
        h('img', { src: safe(p.src), alt: p.caption || 'Foto kenangan', loading: 'lazy', decoding: 'async' })),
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
      inner = h('video', { src: safe(v.src), controls: true, playsinline: true, preload: 'metadata' });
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
    const el = h('audio', { src: safe(a.src), preload: 'metadata' });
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
    el.addEventListener('timeupdate', () => { bar.value = isFinite(el.duration) && el.duration ? (el.currentTime / el.duration) * 100 : 0; time.textContent = fmt(el.currentTime); });
    el.addEventListener('loadedmetadata', () => { time.textContent = fmt(el.duration); });
    bar.addEventListener('input', () => { if (isFinite(el.duration) && el.duration) el.currentTime = (bar.value / 100) * el.duration; });
    return card;
  }

  /* ---------- feedback (halaman terkunci) ----------
     Teks/nama/pesan hanya hidup di DOM & body request. Tidak ditulis ke storage atau log.
     Satu-satunya yang disimpan: cap waktu kirim terakhir (sessionStorage) untuk jeda 30 detik. */
  let SITE = {};
  const REACTIONS = [['❤️', 'Suka'], ['🥹', 'Terharu'], ['😂', 'Lucu']];
  const COOLDOWN = 30000, MAX = 1000;
  const lastSent = () => { try { return +sessionStorage.getItem('fb:last') || 0; } catch (e) { return 0; } };
  const markSent = () => { try { sessionStorage.setItem('fb:last', String(Date.now())); } catch (e) { /* abaikan */ } };

  function feedback(page, site) {
    const ep = String(((site && site.site) || site || SITE).feedbackEndpoint || '').trim();
    const wrap = h('section', { class: 'fb', 'aria-labelledby': 'fb-t' });
    if (!/^https:\/\//i.test(ep)) {
      wrap.append(h('div', { class: 'fb-card fb-off' }, tape(),
        h('h2', { class: 'fb-title', id: 'fb-t' }, 'Kotak catatan'),
        h('p', { class: 'fb-note' }, 'Belum diaktifkan. Kotak catatan muncul di sini setelah pemilik situs mengaktifkannya.')));
      return wrap;
    }
    const name = h('input', { class: 'fb-input', type: 'text', maxlength: 60, autocomplete: 'off', placeholder: 'Nama (boleh dikosongkan)', 'aria-label': 'Nama (opsional)' });
    const msg = h('textarea', { class: 'fb-input fb-msg', maxlength: MAX, rows: 5, placeholder: 'Tulis catatanmu di sini', 'aria-label': 'Pesan' });
    const count = h('span', { class: 'fb-count' }, `0/${MAX}`);
    const hp = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off' });
    const status = h('p', { class: 'fb-status', role: 'status', 'aria-live': 'polite' });
    const send = h('button', { class: 'fb-send', type: 'submit' }, 'Kirim');
    const react = h('fieldset', { class: 'fb-react' }, h('legend', {}, 'Reaksimu'),
      REACTIONS.map(([e, t]) => h('label', { title: t }, h('input', { type: 'radio', name: 'fb-r', value: e }), h('span', { class: 'fb-emoji', 'aria-hidden': 'true' }, e), h('span', { class: 'sr' }, t))));
    const form = h('form', { class: 'fb-form', novalidate: true },
      name, msg, h('div', { class: 'fb-row' }, count), react,
      h('div', { class: 'fb-hp', 'aria-hidden': 'true' }, hp), status, send);
    const again = h('button', { class: 'fb-send fb-again', type: 'button' }, 'Tulis catatan lain');
    const thanks = h('div', { class: 'fb-thanks', hidden: true }, h('p', {}, 'Terima kasih. Catatanmu sudah sampai.'), again);

    const say = (t, kind) => { status.textContent = t; status.dataset.kind = kind || ''; };
    msg.addEventListener('input', () => { count.textContent = `${msg.value.length}/${MAX}`; count.classList.toggle('warn', msg.value.length > 900); });
    let timer = 0;
    const tick = () => {
      const left = Math.ceil((COOLDOWN - (Date.now() - lastSent())) / 1000);
      if (left > 0 && wrap.isConnected) { again.disabled = true; again.textContent = `Tulis lagi dalam ${left} detik`; timer = setTimeout(tick, 1000); }
      else { again.disabled = false; again.textContent = 'Tulis catatan lain'; }
    };
    const done = () => {
      form.reset(); count.textContent = `0/${MAX}`; count.classList.remove('warn'); say('');
      send.disabled = false; form.hidden = true; thanks.hidden = false; clearTimeout(timer); tick();
    };
    again.addEventListener('click', () => { thanks.hidden = true; form.hidden = false; msg.focus(); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const message = msg.value.trim().slice(0, MAX);
      const reaction = (form.querySelector('input[name="fb-r"]:checked') || {}).value || '';
      if (!message && !reaction) return say('Tulis pesan atau pilih satu reaksi dulu.', 'err');
      const wait = COOLDOWN - (Date.now() - lastSent());
      if (wait > 0) return say(`Tunggu ${Math.ceil(wait / 1000)} detik sebelum mengirim lagi.`, 'err');
      if (hp.value) return done(); // bot: pura-pura berhasil, tidak dikirim
      send.disabled = true; say('Mengirim…', 'busy');
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 15000);
      try {
        await fetch(ep, {
          method: 'POST', mode: 'no-cors', signal: ac.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ slug: page.slug || '', kind: page.kind || '', name: name.value.trim().slice(0, 60), message, reaction, ts: new Date().toISOString(), hp: '' })
        });
        markSent(); done();
      } catch (err) {
        say('Gagal mengirim. Periksa koneksi lalu coba lagi. Tulisanmu masih ada.', 'err'); send.disabled = false;
      } finally { clearTimeout(t); }
    });

    wrap.append(h('div', { class: 'fb-card' }, tape(), h('h2', { class: 'fb-title', id: 'fb-t' }, 'Tinggalkan catatan'), form, thanks));
    return wrap;
  }

  /* ---------- halaman ---------- */
  const paragraphs = text =>
    String(text || '').split(/\n{2,}/).filter(t => t.trim())
      .map(t => h('p', {}, t.split('\n').flatMap((l, i) => (i ? [h('br'), l] : [l]))));

  function renderPage(page, site) {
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
      more.length ? h('div', { class: 'pg-more' }, more) : null,
      page.locked || page.crypto ? feedback(page, site) : null);
  }

  window.renderPage = renderPage;
  window.Media = { renderPage, feedback, setSite(x) { SITE = x || {}; }, photo: polaroid, video, audio, lightbox, util: { h, ytId, spotify } };
})();
