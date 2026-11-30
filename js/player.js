/*! player.js: mini-player melayang, tetap jalan antar halaman.
 *  Muat setelah media.js.
 *  Urutan di layar masuk:  Player.setTrack(home.music);  lalu  Player.unlock();  (di dalam handler ketukan)
 *  Tiap pindah halaman:    Player.setTrack(page.music);   (null = lanjutkan lagu yang sedang jalan) */
(function () {
  'use strict';
  const { h, ytId, spotify } = window.Media.util;
  const IC = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 4V5L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z"/></svg>'
  };
  const S = { key: null, type: '', last: null, eng: null, want: false, unlocked: false, muted: false, playing: false, held: false, t: 0 };
  let root, tgl, mut, ttl, sub, ytBox, spBox;

  /* ---------- engine ---------- */
  const noop = { play() {}, pause() {}, mute() {}, destroy() {} };

  function fileEngine(src) {
    const a = new Audio();
    a.loop = true; a.preload = 'auto'; a.src = src;
    a.addEventListener('play', () => setPlaying(true));
    a.addEventListener('pause', () => setPlaying(false));
    return {
      play() { a.play().catch(() => {}); }, pause() { a.pause(); }, mute(m) { a.muted = m; },
      destroy() { a.pause(); a.removeAttribute('src'); a.load(); }
    };
  }

  let ytLoad;
  const loadYT = () => ytLoad || (ytLoad = new Promise(res => {
    if (window.YT && window.YT.Player) return res();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev && prev(); res(); };
    document.head.append(h('script', { src: 'https://www.youtube.com/iframe_api' }));
  }));
  function ytEngine(src) {
    const id = ytId(src), host = h('div');
    let p = null, ready = false, gone = false;
    if (!id) return noop;
    ytBox.append(host);
    loadYT().then(() => {
      if (gone) return;
      p = new YT.Player(host, {
        width: 200, height: 200, videoId: id,
        playerVars: { playsinline: 1, controls: 0, loop: 1, playlist: id, rel: 0 },
        events: {
          onReady() { ready = true; S.muted ? p.mute() : p.unMute(); if (S.want && !S.held) p.playVideo(); },
          onStateChange(e) { if (e.data === 1) setPlaying(true); else if (e.data === 2 || e.data === 0) setPlaying(false); }
        }
      });
    });
    return {
      play() { ready && p.playVideo(); }, pause() { ready && p.pauseVideo(); },
      mute(m) { ready && (m ? p.mute() : p.unMute()); },
      destroy() { gone = true; p && p.destroy && p.destroy(); host.remove(); }
    };
  }

  let spLoad;
  const loadSP = () => spLoad || (spLoad = new Promise(res => {
    window.onSpotifyIframeApiReady = api => res(api);
    document.head.append(h('script', { src: 'https://open.spotify.com/embed/iframe-api/v1', async: true }));
  }));
  function spEngine(src) {
    const s = spotify(src), host = h('div');
    let ctl = null, gone = false;
    if (!s) return noop;
    spBox.replaceChildren(host);
    loadSP().then(api => {
      if (gone) return;
      api.createController(host, { uri: s.uri, width: '100%', height: 80 }, c => {
        ctl = c;
        c.addListener('ready', () => { if (S.want && !S.held) c.play(); });
        c.addListener('playback_update', e => setPlaying(!e.data.isPaused));
      });
    });
    return {
      play() { ctl && ctl.play(); }, pause() { ctl && ctl.pause(); }, mute() {}, // Spotify embed tidak punya mute
      destroy() { gone = true; ctl && ctl.destroy && ctl.destroy(); spBox.replaceChildren(); }
    };
  }

  /* ---------- UI ---------- */
  function paint() {
    tgl.innerHTML = S.playing ? IC.pause : IC.play;
    tgl.setAttribute('aria-label', S.playing ? 'Jeda musik' : 'Putar musik');
    mut.innerHTML = S.muted ? IC.mute : IC.vol;
    mut.setAttribute('aria-label', S.muted ? 'Suarakan musik' : 'Bisukan musik');
    root.classList.toggle('is-playing', S.playing);
    root.classList.toggle('is-muted', S.muted);
  }
  function setPlaying(b) {
    S.playing = b;
    if (b) { root.classList.remove('nudge'); clearTimeout(S.t); }
    paint();
  }
  function build() {
    if (root) return;
    ytBox = h('div', { class: 'pl-yt', 'aria-hidden': 'true' });
    spBox = h('div', { class: 'pl-embed' });
    tgl = h('button', { class: 'pl-btn pl-toggle', type: 'button', onclick: toggle });
    mut = h('button', { class: 'pl-btn pl-mute', type: 'button', onclick: toggleMute });
    ttl = h('span', { class: 'pl-title' }, 'Musik latar');
    sub = h('span', { class: 'pl-sub' });
    root = h('aside', { class: 'player is-hidden', 'aria-label': 'Pemutar musik' },
      spBox,
      h('div', { class: 'pl-bar' }, h('span', { class: 'pl-disc', 'aria-hidden': 'true' }), h('span', { class: 'pl-info' }, ttl, sub), tgl, mut));
    document.body.append(ytBox); // di luar root agar iframe YouTube tidak dimuat ulang saat root pindah
    mount(); paint();
    let raf = 0;
    new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(mount); }).observe(document.body, { childList: true, subtree: true });
  }

  // Ada #player-slot -> tampil sebagai kartu di slot; tidak ada -> melayang di body.
  function mount() {
    if (!root) return;
    const slot = document.getElementById('player-slot'), to = slot || document.body;
    if (root.parentNode !== to) {
      const wasSpotify = S.type === 'spotify';
      to.append(root); // memindah iframe memuatnya ulang: Spotify dibuat ulang (mulai dari awal)
      if (wasSpotify && S.last) { S.key = null; setTrack(S.last); }
    }
    root.classList.toggle('player--card', !!slot);
  }

  /* ---------- kontrol ---------- */
  function play() {
    if (S.held) return;
    S.want = true;
    S.eng && S.eng.play();
    clearTimeout(S.t);
    // autoplay diblokir? beri isyarat agar pengunjung mengetuk tombol putar
    S.t = setTimeout(() => { if (S.want && !S.playing && !S.held) root.classList.add('nudge'); }, 2500);
  }
  function toggle() {
    build(); S.unlocked = true; S.held = false; root.classList.remove('nudge');
    if (S.playing) { S.want = false; S.eng && S.eng.pause(); } else play();
  }
  function toggleMute() { S.muted = !S.muted; S.eng && S.eng.mute(S.muted); paint(); }
  function hold(on) {
    if (on && S.playing) { S.held = true; S.eng.pause(); }
    else if (!on && S.held) { S.held = false; if (S.want) play(); }
  }

  const LABEL = { file: 'File audio', youtube: 'YouTube', spotify: 'Spotify' };
  function setTrack(m) {
    build();
    if (!m || !m.src) return;
    const key = `${m.type}|${m.src}`;
    if (key === S.key) return; // lagu sama: jangan diulang dari awal
    S.eng && S.eng.destroy();
    setPlaying(false);
    S.key = key; S.type = m.type; S.last = m;
    S.eng = ({ file: fileEngine, youtube: ytEngine, spotify: spEngine }[m.type] || fileEngine)(m.src);
    S.eng.mute(S.muted);
    let name = '';
    if (m.type === 'file' && !/^(blob|data):/i.test(m.src)) { // nama file; blob/.enc tidak punya nama berarti
      try { name = decodeURIComponent(m.src.split('/').pop().replace(/\.[a-z0-9]+$/i, '')).replace(/[-_]+/g, ' '); } catch (e) { /* abaikan */ }
    }
    ttl.textContent = name || 'Musik latar';
    sub.textContent = LABEL[m.type] || '';
    root.classList.toggle('is-spotify', m.type === 'spotify');
    if (S.unlocked) { root.classList.remove('is-hidden'); if (S.want) play(); }
  }
  function unlock() { // panggil langsung di handler ketukan layar masuk
    build(); S.unlocked = true; S.want = true;
    if (S.key) { root.classList.remove('is-hidden'); play(); }
  }

  window.Player = {
    init: build, mount, setTrack, unlock, toggle, toggleMute, hold,
    pause() { S.want = false; S.eng && S.eng.pause(); },
    get playing() { return S.playing; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
