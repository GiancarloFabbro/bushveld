/* Bushveld ROM asset renderer — runs inside headless Chrome (see gen-assets.mjs).
 * Re-uses the web game's own SVG art (js/art.js) and synth (js/sound.js), and turns them into
 * packed PNG sprite sheets, bitmap fonts and WAV files for the Vircon32 build.
 * Everything is exposed on window.BV for the Node driver to call.
 */
(function () {
  'use strict';
  const SV = window.SV;
  const { HAB_KEYS, ANIMAL_KEYS, ANIMALS, corners, ptsStr, PATTERNS, iconG, tokenMarkup, SQ3 } = SV;

  const HEX = 52; // the web board's hex radius: all tile art is authored at this scale
  const TILE_SIZES = { sm: 16, md: 24, lg: 36 }; // hex radius in Vircon32 pixels (screen is 640x360)
  const MAX_TEX = 1024; // Vircon32 GPU texture limit
  const GAP = 2; // pixels between packed sprites

  const XMLNS = 'xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"';
  const EXTRA_DEFS = '<defs><filter id="hexBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>';

  // ---- UI art copied from js/ui.js (kept identical so the ROM matches the web game)
  const BINO = '<g fill="#f3c463" stroke="#2a1708" stroke-width="1.4"><rect x="-13" y="-6" width="11" height="14" rx="5"/><rect x="2" y="-6" width="11" height="14" rx="5"/><rect x="-4" y="-9" width="8" height="8" rx="2"/></g><g fill="#7cc6e8"><circle cx="-7.5" cy="4" r="3"/><circle cx="7.5" cy="4" r="3"/></g>';
  const SEASON_ICONS = [
    '<path d="M4 15 a6 6 0 0 1 2-11.5 a7 7 0 0 1 13 2 a4.5 4.5 0 0 1 0 9.5Z" fill="#cfe3ee" stroke="#3a6a85" stroke-width="1.2"/><g stroke="#3a8db3" stroke-width="1.6" stroke-linecap="round"><path d="M8 18 l-1.5 3.5"/><path d="M13 18 l-1.5 3.5"/><path d="M18 18 l-1.5 3.5"/></g>',
    '<g fill="#5b3a29"><ellipse cx="7" cy="14" rx="4" ry="2.6"/><ellipse cx="15" cy="12" rx="4" ry="2.6"/><ellipse cx="11" cy="18" rx="4" ry="2.6"/></g><path d="M2 20 Q12 4 22 8" stroke="#c98a3a" stroke-width="1.6" fill="none" stroke-dasharray="2 2"/>',
    '<circle cx="12" cy="10" r="5.5" fill="#f3b43c"/><g stroke="#f3b43c" stroke-width="1.6" stroke-linecap="round"><path d="M12 1.5v2M12 16.5v2M3.5 10h2M18.5 10h2M6 4l1.4 1.4M16.6 14.6L18 16M6 16l1.4-1.4M16.6 5.4L18 4"/></g><path d="M3 22 l4-3 l3 2 l4-4 l3 3 l4-2" stroke="#8f4a25" stroke-width="1.4" fill="none"/>',
    '<g transform="translate(12 12)"><path d="M0 8 C-7 5-7-4-2.5-8 L0-2 L2.5-8 C7-4 7 5 0 8Z" fill="#e17fa8"/><path d="M-2.5-7 L0-11 L2.5-7 L0-3Z" fill="#f7c1d5"/></g><path d="M12 20 v3" stroke="#5e7d3a" stroke-width="1.8"/>',
    '<g fill="#dfe9e4" stroke="#5f7d70" stroke-width="1.1"><path d="M3 11 h13 a3 3 0 0 0 0-6"/><path d="M5 15 h15 a3 3 0 0 1 0 6"/></g><g fill="#3d7a46"><path d="M7 20 l3-8 l3 8z"/><path d="M14 19 l2.5-6 l2.5 6z"/></g>',
  ];
  const BTN_ICONS = { // drawn in white so the ROM can tint them
    pick: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
    cull: '<path d="M19 8 A8 8 0 1 0 20 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M20 3 v5.5 h-5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    move: '<path d="M4 16 C8 16 9 8 16 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M13 4.5 L17 8 L13 11.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4.5" cy="16" r="2.4" fill="currentColor"/>',
    book: '<path d="M3 5 C6 4 9 4 12 6 C15 4 18 4 21 5 V19 C18 18 15 18 12 20 C9 18 6 18 3 19Z" fill="#f6ead2" stroke="#7a5a2a" stroke-width="1.4"/><path d="M12 6 V20" stroke="#7a5a2a" stroke-width="1.4"/>',
  };
  const SHIELD = '<path d="M0 -6 L5 -3 V2 C5 5 2 7 0 8 C-2 7 -5 5 -5 2 V-3 Z" fill="#f4d27a" stroke="#6b4a12" stroke-width="1"/><path d="M-2 0 l1.6 1.8 l3 -3.6" fill="none" stroke="#6b4a12" stroke-width="1.2"/>';
  const MODE_ICONS = {
    own: '<g stroke="#2a1708" stroke-width="1.2"><path d="M8 4 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#c9a24a"/><path d="M26 16 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#6e9b5a"/></g><circle cx="8" cy="11" r="2.6" fill="#e8642c"/><circle cx="26" cy="23" r="2.6" fill="#2f9e8f"/>',
    shared: '<g stroke="#2a1708" stroke-width="1.2"><path d="M11 5 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#c9a24a"/><path d="M23 5 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#6e9b5a"/><path d="M17 15.5 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#5d8fb0"/></g><circle cx="11" cy="12" r="2.6" fill="#e8642c"/><circle cx="23" cy="12" r="2.6" fill="#2f9e8f"/><circle cx="17" cy="22.5" r="2.6" fill="#7b5cd6"/>',
  };

  // ---- fonts: glyphs 32..126, then these extras from code 128 up
  const FONTS = [
    { name: 'body', css: '700 13px Nunito, "Segoe UI", sans-serif' },
    { name: 'body_lg', css: '700 17px Nunito, "Segoe UI", sans-serif' },
    { name: 'title', css: '800 24px Fraunces, Georgia, serif' },
    { name: 'logo', css: '800 52px Fraunces, Georgia, serif' },
  ];
  const EXTRA_CHARS = [['MIDDOT', '·'], ['EMDASH', '—'], ['RSQUO', '’'], ['EACUTE', 'é'], ['TIMES', '×'], ['STAR', '★']];

  // ---------------------------------------------------------------- sprite list
  const sprites = []; // { sheet, name, w, h, hx, hy, svg | paint }

  /** Adds an SVG sprite. box = [x0,y0,x1,y1] in art units; scale = pixels per art unit; hot = hotspot in art units. */
  function addSvg(sheet, name, box, scale, inner, hot) {
    hot = hot || [0, 0];
    const l = Math.ceil((hot[0] - box[0]) * scale), r = Math.ceil((box[2] - hot[0]) * scale);
    const t = Math.ceil((hot[1] - box[1]) * scale), b = Math.ceil((box[3] - hot[1]) * scale);
    const w = Math.max(1, l + r), h = Math.max(1, t + b);
    const vb = [hot[0] - l / scale, hot[1] - t / scale, w / scale, h / scale].map((n) => n.toFixed(4)).join(' ');
    const svg = `<svg ${XMLNS} width="${w}" height="${h}" viewBox="${vb}" style="color:#fff">${PATTERNS}${EXTRA_DEFS}${inner}</svg>`;
    sprites.push({ sheet, name, w, h, hx: l, hy: t, svg });
  }

  function addTileSheet(sz, s) {
    const sheet = 'tiles_' + sz, k = s / HEX;
    const C = corners(0, 0, HEX * 0.985);
    const hexPts = ptsStr(C);
    const half = (r) => [0, 1, 2, 3].map((i) => C[(r + i) % 6]);
    const hw = (HEX * SQ3) / 2;
    const HEXBOX = [-hw - 6, -HEX - 6, hw + 6, HEX + 9];
    const tok = HEX * 0.42;

    addSvg(sheet, 'shadow', HEXBOX, k, `<polygon points="${hexPts}" fill="#2a1a08" opacity=".45" filter="url(#hexBlur)" transform="translate(0 3)"/>`);
    HAB_KEYS.forEach((h) => addSvg(sheet, 'hab_' + h, HEXBOX, k, `<polygon points="${hexPts}" fill="url(#hab-${h})"/>`));
    HAB_KEYS.forEach((h) => { for (let r = 0; r < 6; r++) addSvg(sheet, `half_${h}_${r}`, HEXBOX, k, `<polygon points="${ptsStr(half(r))}" fill="url(#hab-${h})"/>`); });
    for (let r = 0; r < 3; r++) {
      const a = C[r], b = C[r + 3];
      addSvg(sheet, 'divider_' + r, HEXBOX, k, `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#fff6dc" stroke-opacity=".55" stroke-width="1.6" stroke-dasharray="1 3.5" stroke-linecap="round"/>`);
    }
    addSvg(sheet, 'shade', HEXBOX, k, `<polygon points="${hexPts}" fill="url(#tileShade)"/><polygon points="${hexPts}" fill="none" stroke="#3b2a14" stroke-opacity=".35" stroke-width="1.2"/>`);
    addSvg(sheet, 'reserve', HEXBOX, k, `<polygon points="${ptsStr(corners(0, 0, HEX * 0.8))}" fill="none" stroke="#fff1c2" stroke-opacity=".7" stroke-width="1.4" stroke-dasharray="5 4"/>
      <g transform="translate(0,${(-HEX * 0.62).toFixed(1)})">${SHIELD}</g>`);
    // slot: one animal option; the ROM places 1-3 of them (offsets x k: 1 -> 0,0; 2 -> ±12,0; 3 -> ±13,7 and 0,-14)
    ANIMAL_KEYS.forEach((a) => addSvg(sheet, 'slot_' + a, [-14, -14, 14, 14], k,
      `<circle r="11.5" fill="#fff8e8" fill-opacity=".9" stroke="${ANIMALS[a].color}" stroke-width="2.2"/>${iconG(a, 19)}`));
    ANIMAL_KEYS.forEach((a) => addSvg(sheet, 'token_' + a, [-tok - 7, -tok - 7, tok + 7, tok + 9], k, tokenMarkup(a, 0, 0, tok)));
    // shared reserve owner markers: white so the ROM can tint them with the player colour
    addSvg(sheet, 'collar', [-tok - 5, -tok - 5, tok + 5, tok + 5], k, `<circle r="${(tok + 3.2).toFixed(1)}" fill="#fff"/>`);
    addSvg(sheet, 'collar_rim', [-tok - 5, -tok - 5, tok + 5, tok + 5], k, `<circle r="${(tok + 3.2).toFixed(1)}" fill="none" stroke="#fff6dc" stroke-width="1.4"/>`);
    addSvg(sheet, 'flag_pole', [-3, -11, 11, 10], k, '<path d="M-1 -9 V8" stroke="#3b2a14" stroke-width="1.6" stroke-linecap="round"/>');
    addSvg(sheet, 'flag_cloth', [-3, -11, 11, 10], k, '<path d="M0 -9 L9 -6 L0 -2.5Z" fill="#fff" stroke="#2a1708" stroke-width=".8"/>');
    // cursor / highlight overlays (white, tinted at runtime)
    addSvg(sheet, 'hl_fill', HEXBOX, k, `<polygon points="${hexPts}" fill="#fff"/>`);
    addSvg(sheet, 'hl_ring', HEXBOX, k, `<polygon points="${hexPts}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`);
  }

  function addUiSheet() {
    const sheet = 'ui';
    [16, 24, 32].forEach((px) => ANIMAL_KEYS.forEach((a) => addSvg(sheet, `icon_${a}_${px}`, [-20, -20, 20, 20], px / 40, SV.ICONS[a])));
    [28, 44].forEach((px) => ANIMAL_KEYS.forEach((a) => addSvg(sheet, `token_${a}_${px}`, [-26, -26, 26, 26], px / 52, tokenMarkup(a, 0, 0, 22))));
    addSvg(sheet, 'bino', [-15, -11, 15, 11], 24 / 30, BINO);
    SEASON_ICONS.forEach((svg, i) => addSvg(sheet, 'season_' + i, [0, 0, 24, 24], 1, svg, [12, 12]));
    Object.keys(BTN_ICONS).forEach((n) => addSvg(sheet, 'btn_' + n, [0, 0, 24, 24], 1, BTN_ICONS[n], [12, 12]));
    addSvg(sheet, 'shield', [-7, -8, 7, 9], 1.2, SHIELD);
    Object.keys(MODE_ICONS).forEach((n) => addSvg(sheet, 'mode_' + n, [0, 0, 34, 34], 1, MODE_ICONS[n], [17, 17]));
    // drawing primitives, tinted and scaled at runtime
    addSvg(sheet, 'white', [0, 0, 8, 8], 1, '<rect width="8" height="8" fill="#fff"/>', [0, 0]);
    addSvg(sheet, 'dot', [-8, -8, 8, 8], 1, '<circle r="7.5" fill="#fff"/>');
    addSvg(sheet, 'ring', [-8, -8, 8, 8], 1, '<circle r="6.5" fill="none" stroke="#fff" stroke-width="1.6"/>');
  }

  function addLandscape() {
    const inner = SV.landscapeSVG().replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    addSvg('landscape', 'main', [0, 0, 1200, 400], 640 / 1200, inner, [0, 0]);
  }

  const fontMeta = [];
  function addFonts() {
    const probe = document.createElement('canvas').getContext('2d');
    FONTS.forEach((f) => {
      probe.font = f.css;
      const fm = probe.measureText('Hgjy');
      const asc = Math.ceil(fm.fontBoundingBoxAscent), desc = Math.ceil(fm.fontBoundingBoxDescent);
      const chars = [];
      for (let c = 32; c < 127; c++) chars.push(String.fromCharCode(c));
      EXTRA_CHARS.forEach(([, ch]) => chars.push(ch));
      const advances = [];
      chars.forEach((ch, i) => {
        const m = probe.measureText(ch);
        const left = Math.ceil(Math.max(0, m.actualBoundingBoxLeft)) + 1;
        const right = Math.ceil(Math.max(m.width, m.actualBoundingBoxRight)) + 1;
        advances.push(Math.round(m.width));
        sprites.push({ sheet: 'fonts', name: `${f.name}_${i}`, w: left + right, h: asc + desc, hx: left, hy: 0,
          paint(ctx, x, y) { ctx.font = f.css; ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.fillText(ch, x + left, y + asc); } });
      });
      fontMeta.push({ name: f.name, css: f.css, lineHeight: asc + desc, ascent: asc, advances, webFont: document.fonts.check(f.css) });
    });
  }

  // ---------------------------------------------------------------- packing and painting
  function packSheet(list) {
    const order = list.map((s, i) => i).sort((a, b) => list[b].h - list[a].h || list[b].w - list[a].w);
    let x = 0, y = 0, shelf = 0, W = 0;
    order.forEach((i) => {
      const s = list[i];
      if (x + s.w > MAX_TEX) { y += shelf + GAP; x = 0; shelf = 0; }
      s.x = x; s.y = y;
      x += s.w + GAP; shelf = Math.max(shelf, s.h); W = Math.max(W, s.x + s.w);
    });
    const H = y + shelf;
    if (H > MAX_TEX) throw new Error(`sheet ${list[0].sheet} is ${W}x${H}, over the ${MAX_TEX}px limit`);
    return { W, H };
  }

  function loadSvg(svg) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return img.decode().then(() => img);
  }

  async function renderSheets() {
    sprites.length = 0; fontMeta.length = 0;
    Object.keys(TILE_SIZES).forEach((sz) => addTileSheet(sz, TILE_SIZES[sz]));
    addUiSheet();
    addLandscape();
    addFonts();

    const names = [...new Set(sprites.map((s) => s.sheet))];
    const sheets = [];
    for (const name of names) {
      const list = sprites.filter((s) => s.sheet === name);
      const { W, H } = packSheet(list);
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      for (const s of list) {
        if (s.svg) ctx.drawImage(await loadSvg(s.svg), s.x, s.y);
        else s.paint(ctx, s.x, s.y);
      }
      sheets.push({
        name, width: W, height: H,
        png: canvas.toDataURL('image/png').split(',')[1],
        regions: list.map((s) => ({ name: s.name, x0: s.x, y0: s.y, x1: s.x + s.w - 1, y1: s.y + s.h - 1, hx: s.x + s.hx, hy: s.y + s.hy })),
      });
    }
    return { sheets, fonts: fontMeta, extraChars: EXTRA_CHARS.map(([n]) => n), tileSizes: TILE_SIZES,
      habitats: HAB_KEYS, animals: ANIMAL_KEYS };
  }

  // ---------------------------------------------------------------- sounds
  const SOUNDS = [
    ...['select', 'rotate', 'tile', 'token', 'badge', 'wipe', 'turn', 'error', 'swell', 'sighting', 'stamp', 'end', 'drum']
      .map((n) => ({ name: n, dur: 3, trigger: (S) => S.play(n) })),
    ...ANIMAL_KEYS.map((a) => ({ name: 'call_' + a, dur: 3, trigger: (S) => S.call(a) })),
    { name: 'ambience', dur: 34, trigger: (S) => S.ambience(true), loop: { start: 4, length: 24, fade: 1.5 } },
  ];
  let soundSrc = null;

  function seeded(seed) {
    let rs = seed | 0;
    return () => {
      let a = (rs = (rs + 0x6D2B79F5) | 0);
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

  /** Runs js/sound.js against an OfflineAudioContext with a virtual clock, so its timers play out instantly. */
  async function renderBuffer(def) {
    let T = 0, ctxRef = null;
    const queue = [];
    class VirtualAudioContext extends OfflineAudioContext {
      constructor() { super(2, Math.ceil(44100 * def.dur), 44100); ctxRef = this; }
      get currentTime() { return T; }
      get state() { return 'running'; }
      resume() { return Promise.resolve(); }
    }
    const win = { SV: {}, AudioContext: VirtualAudioContext };
    const store = { getItem: () => null, setItem() {}, removeItem() {} };
    const vTimeout = (fn, ms) => { queue.push({ at: T + (ms || 0) / 1000, fn }); return queue.length; };
    const realRandom = Math.random;
    Math.random = seeded(hash(def.name));
    try {
      // eslint-disable-next-line no-new-func
      new Function('window', 'localStorage', 'setTimeout', 'clearTimeout', soundSrc)(win, store, vTimeout, () => {});
      def.trigger(win.SV.Sound);
      while (queue.length) {
        queue.sort((a, b) => a.at - b.at);
        const job = queue.shift();
        if (job.at > def.dur - 2) break; // leave room for the last notes to ring out
        T = job.at; job.fn();
      }
      T = 0;
    } finally { Math.random = realRandom; }
    if (!ctxRef) throw new Error('sound ' + def.name + ' made no audio');
    const buf = await ctxRef.startRendering();
    return [buf.getChannelData(0), buf.getChannelData(1)];
  }

  function trim(ch) {
    const n = ch[0].length, quiet = 1e-4;
    let a = 0, b = n - 1;
    while (a < n && Math.abs(ch[0][a]) < quiet && Math.abs(ch[1][a]) < quiet) a++;
    while (b > a && Math.abs(ch[0][b]) < quiet && Math.abs(ch[1][b]) < quiet) b--;
    return ch.map((c) => c.slice(a, Math.min(n, b + 1 + 441)));
  }

  /** Cuts a seamless loop: the last `fade` seconds cross-fade into the audio just before the loop start. */
  function makeLoop(ch, loop) {
    const sr = 44100, s = Math.round(loop.start * sr), L = Math.round(loop.length * sr), C = Math.round(loop.fade * sr);
    return ch.map((c) => {
      const out = new Float32Array(L);
      for (let i = 0; i < L; i++) {
        if (i < L - C) out[i] = c[s + i];
        else { const f = (i - (L - C)) / C; out[i] = c[s + i] * (1 - f) + c[s + i - L] * f; }
      }
      return out;
    });
  }

  function wavBase64(ch) {
    const n = ch[0].length, bytes = 44 + n * 4;
    const dv = new DataView(new ArrayBuffer(bytes));
    const str = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
    str(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); str(8, 'WAVE'); str(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, 44100, true); dv.setUint32(28, 44100 * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) {
      for (let c = 0; c < 2; c++) {
        const v = Math.max(-1, Math.min(1, ch[c][i]));
        dv.setInt16(44 + i * 4 + c * 2, Math.round(v * 32767), true);
      }
    }
    const u8 = new Uint8Array(dv.buffer);
    let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  async function renderSound(name) {
    const def = SOUNDS.find((s) => s.name === name);
    let ch = await renderBuffer(def);
    ch = def.loop ? makeLoop(ch, def.loop) : trim(ch);
    let peak = 0;
    ch.forEach((c) => c.forEach((v) => { peak = Math.max(peak, Math.abs(v)); }));
    return { name, loop: !!def.loop, seconds: ch[0].length / 44100, peak, wav: wavBase64(ch) };
  }

  window.BV = {
    ready: Promise.all(FONTS.map((f) => document.fonts.load(f.css).catch(() => null))).then(() => document.fonts.ready).then(() => true),
    renderSheets,
    soundNames: () => SOUNDS.map((s) => s.name),
    setSoundSource: (src) => { soundSrc = src; return true; },
    renderSound,
  };
})();
