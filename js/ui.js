/* Bushveld — browser UI: screens, board rendering, interaction, bots, results. */
(function () {
  'use strict';
  const SV = window.SV, Sound = SV.Sound;
  const { ANIMALS, ANIMAL_KEYS, HABITATS, HAB_KEYS, CARDS } = SV;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const HEX = 52;
  const SAVE_KEY = 'bushveld.save.v2', SETUP_KEY = 'bushveld.setup.v2', BEST_KEY = 'bushveld.best.v2';
  const BOT_NAMES = ['Thandi', 'Sipho', 'Anika', 'Pieter', 'Lerato', 'Kagiso', 'Zanele', 'Johan', 'Naledi', 'Ruan'];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w.toLowerCase();
  const poss = (n) => (n.trim().toLowerCase() === 'you' ? 'Your' : n + '’s');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  let G = null;
  const ui = {
    view: 0, pending: null, mode: null, pickTile: -1, pickToken: -1, cull: new Set(), busy: false, vb: null,
    last: {}, hl: null, botPick: null, prevPts: {}, setup: null, factIdx: 0, opts: { fast: false, hints: true },
    seenFacts: {}, botToken: 0, timers: [], annUntil: 0,
  };

  // ================================================================ boot
  $('#svg-defs').innerHTML = SV.PATTERNS;
  $('#landscape').innerHTML = SV.landscapeSVG();

  function show(id) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    if (id === 'screen-title') refreshTitle();
    Sound.ambience(id === 'screen-game');
    if (id !== 'screen-game') $('#coach').hidden = true;
  }
  function refreshTitle() {
    const saved = store.get(SAVE_KEY, null);
    $('#btn-continue').hidden = !(saved && saved.G && !saved.G.finished);
    const best = store.get(BEST_KEY, null);
    $('#title-best').textContent = best ? `Best solo reserve: ${best.score} pts — ${best.title}` : '';
  }

  // ================================================================ toasts, modal, floaters
  function toast(html, cls) {
    const t = document.createElement('div');
    t.className = 'toast ' + (cls || '');
    t.innerHTML = html;
    const box = $('#toasts');
    box.appendChild(t);
    const cap = window.innerWidth <= 720 ? 2 : 3;
    while (box.children.length > cap) box.firstElementChild.remove();
    setTimeout(() => t.remove(), 3100);
  }
  /** Timers for queued announcements, cancelled when a game is reset. */
  function later(fn, ms) { const id = setTimeout(() => { ui.timers = ui.timers.filter((x) => x !== id); fn(); }, ms); ui.timers.push(id); return id; }
  function modal(html) {
    $('#modal-card').innerHTML = html;
    $('#modal').hidden = false;
    $('#modal-card').scrollTop = 0;
  }
  function closeModal() { $('#modal').hidden = true; }
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !$('#modal').dataset.locked) closeModal(); });

  function worldToScreen(x, y) {
    const svg = $('#board');
    const m = svg.getScreenCTM();
    const wrap = $('#board-wrap').getBoundingClientRect();
    if (!m) return [0, 0];
    return [m.a * x + m.c * y + m.e - wrap.left, m.b * x + m.d * y + m.f - wrap.top];
  }
  function floater(k, text) {
    const [q, r] = SV.parseKey(k);
    const [x, y] = SV.hexToPixel(q, r, HEX);
    const [sx, sy] = worldToScreen(x, y);
    const f = document.createElement('div');
    f.className = 'floater';
    f.style.left = sx + 'px'; f.style.top = sy + 'px';
    f.textContent = text;
    $('#floaters').appendChild(f);
    setTimeout(() => f.remove(), 1600);
  }

  // ================================================================ setup screen
  function defaultSetup() {
    return {
      players: [{ name: 'You', type: 'human', level: 'normal' }, { name: 'Thandi', type: 'bot', level: 'normal' }],
      cards: { lion: 'A', elephant: 'A', rhino: 'A', leopard: 'A', buffalo: 'A' },
      fast: false, hints: true, shared: false,
    };
  }
  const MODE_ICONS = {
    own: '<svg viewBox="0 0 34 34"><g stroke="#2a1708" stroke-width="1.2"><path d="M8 4 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#c9a24a"/><path d="M26 16 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#6e9b5a"/></g><circle cx="8" cy="11" r="2.6" fill="#e8642c"/><circle cx="26" cy="23" r="2.6" fill="#2f9e8f"/></svg>',
    shared: '<svg viewBox="0 0 34 34"><g stroke="#2a1708" stroke-width="1.2"><path d="M11 5 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#c9a24a"/><path d="M23 5 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#6e9b5a"/><path d="M17 15.5 l6 3.5 v7 l-6 3.5 l-6 -3.5 v-7z" fill="#5d8fb0"/></g><circle cx="11" cy="12" r="2.6" fill="#e8642c"/><circle cx="23" cy="12" r="2.6" fill="#2f9e8f"/><circle cx="17" cy="22.5" r="2.6" fill="#7b5cd6"/></svg>',
  };
  function renderSetup() {
    const s = ui.setup;
    $('#setup-players').innerHTML = s.players.map((p, i) => `
      <div class="p-row">
        <span class="dot" style="background:${SV.PLAYER_COLORS[i]}"></span>
        <input data-i="${i}" class="p-name" maxlength="14" value="${esc(p.name)}" aria-label="Name">
        <select data-i="${i}" class="p-type" aria-label="Player type">
          <option value="human" ${p.type === 'human' ? 'selected' : ''}>🧑 Human</option>
          <option value="bot:easy" ${p.type === 'bot' && p.level === 'easy' ? 'selected' : ''}>🤖 Bot · Easy</option>
          <option value="bot:normal" ${p.type === 'bot' && p.level === 'normal' ? 'selected' : ''}>🤖 Bot · Normal</option>
          <option value="bot:hard" ${p.type === 'bot' && p.level === 'hard' ? 'selected' : ''}>🤖 Bot · Hard</option>
        </select>
        <button class="x" data-rm="${i}" ${s.players.length < 2 ? 'disabled' : ''} title="Remove">✕</button>
      </div>`).join('');
    $('#add-player').disabled = s.players.length >= 4;
    $('#setup-cards').innerHTML = ANIMAL_KEYS.map((a) => `
      <div class="card-pick">
        ${SV.tokenSVG(a)}
        <div class="ab">${['A', 'B', 'C'].map((v) => `
          <button class="opt ${s.cards[a] === v ? 'sel' : ''}" data-card="${a}" data-v="${v}">
            <b>${ANIMALS[a].name} ${v} · ${CARDS[a][v].name}</b><span>${CARDS[a][v].text}</span></button>`).join('')}
        </div>
      </div>`).join('');
    const canShare = s.players.length > 1;
    if (!canShare) s.shared = false;
    $('#setup-mode').innerHTML = [
      [false, 'own', 'Own reserves', 'Each ranger builds a private reserve. The classic race.'],
      [true, 'shared', 'Shared reserve', 'Everyone builds one reserve together. Herds are shared, predators chase, and badges can move rivals’ animals.'],
    ].map(([v, ic, t, d]) => `<button class="opt ${!!s.shared === v ? 'sel' : ''}" data-shared="${v ? 1 : 0}" ${v && !canShare ? 'disabled' : ''}>${MODE_ICONS[ic]}<div><b>${t}</b><span>${d}${v && !canShare ? ' Needs 2+ rangers.' : ''}</span></div></button>`).join('');
    $('#opt-fast').checked = !!s.fast;
    $('#opt-hints').checked = s.hints !== false;
  }
  $('#setup-players').addEventListener('input', (e) => {
    if (e.target.classList.contains('p-name')) ui.setup.players[+e.target.dataset.i].name = e.target.value;
  });
  $('#setup-players').addEventListener('change', (e) => {
    if (e.target.classList.contains('p-type')) {
      const p = ui.setup.players[+e.target.dataset.i];
      const [t, l] = e.target.value.split(':');
      const wasBot = p.type === 'bot';
      p.type = t; p.level = l || 'normal';
      if (t === 'bot' && !wasBot && /^(You|Player \d)$/.test(p.name)) p.name = pickBotName();
      if (t === 'human' && wasBot) p.name = 'Player ' + (+e.target.dataset.i + 1);
      renderSetup();
    }
  });
  $('#setup-players').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-rm]');
    if (rm && ui.setup.players.length > 1) { ui.setup.players.splice(+rm.dataset.rm, 1); renderSetup(); }
  });
  function pickBotName() {
    const used = new Set(ui.setup.players.map((p) => p.name));
    return BOT_NAMES.find((n) => !used.has(n)) || 'Ranger';
  }
  $('#add-player').addEventListener('click', () => {
    if (ui.setup.players.length >= 4) return;
    ui.setup.players.push({ name: pickBotName(), type: 'bot', level: 'normal' });
    renderSetup();
  });
  $('#setup-cards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-card]');
    if (!b) return;
    ui.setup.cards[b.dataset.card] = b.dataset.v; Sound.play('select'); renderSetup();
  });
  $('#rand-cards').addEventListener('click', () => {
    ANIMAL_KEYS.forEach((a) => (ui.setup.cards[a] = 'ABC'[Math.floor(Math.random() * 3)]));
    Sound.play('rotate'); renderSetup();
  });
  $('#setup-mode').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shared]');
    if (!b || b.disabled) return;
    ui.setup.shared = b.dataset.shared === '1'; Sound.play('select'); renderSetup();
  });
  $('#opt-fast').addEventListener('change', (e) => (ui.setup.fast = e.target.checked));
  $('#opt-hints').addEventListener('change', (e) => (ui.setup.hints = e.target.checked));
  $('#start-game').addEventListener('click', () => {
    ui.setup.players.forEach((p, i) => { if (!p.name.trim()) p.name = p.type === 'bot' ? pickBotName() : 'Player ' + (i + 1); });
    store.set(SETUP_KEY, ui.setup);
    startGame(ui.setup);
  });

  function startGame(setup) {
    ui.opts = { fast: !!setup.fast, hints: setup.hints !== false };
    G = SV.createGame({ players: setup.players, cards: setup.cards, shared: !!setup.shared });
    G.opts = ui.opts;
    resetUi();
    ui.view = firstHumanOr(G.current);
    show('screen-game');
    Sound.play('drum');
    requestAnimationFrame(() => { fit(); render(); });
    const solo = G.players.length === 1;
    if (G.shared) toast('One reserve, shared by all. Lead the herds — and keep an eye on the predators.');
    else toast(solo ? 'Welcome, ranger. 20 turns to build the finest reserve in the land.' : `Safari begins! ${G.players[G.current].name.trim().toLowerCase() === 'you' ? 'You go' : esc(G.players[G.current].name) + ' goes'} first.`);
    save();
    if (cur().type === 'bot') runBot();
  }
  function resetUi() {
    (ui.timers || []).forEach(clearTimeout);
    $$('.banner').forEach((b) => b.remove());
    Object.assign(ui, { chaseFrom: null, pending: null, mode: null, pickTile: -1, pickToken: -1, busy: false, last: {}, hl: null, botPick: null, prevPts: {}, seenFacts: {}, timers: [], annUntil: 0, resultsShown: false, newBest: false });
    ui.cull = new Set();
  }
  function firstHumanOr(i) { return G.players[i].type === 'human' ? i : Math.max(0, G.players.findIndex((p) => p.type === 'human')); }
  const cur = () => G.players[G.current];
  function save() { if (G) store.set(SAVE_KEY, { G }); }
  function resume() {
    const s = store.get(SAVE_KEY, null);
    if (!s || !s.G) return;
    G = SV.linkShared(s.G);
    ui.opts = G.opts || { fast: false, hints: true };
    resetUi();
    ui.view = firstHumanOr(G.current);
    show('screen-game');
    requestAnimationFrame(() => { fit(); render(); });
    if (G.finished) showResults();
    else if (cur().type === 'bot') runBot();
  }

  // ================================================================ title + global buttons
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'new') { ui.setup = store.get(SETUP_KEY, null) || defaultSetup(); renderSetup(); show('screen-setup'); }
    else if (act === 'continue') resume();
    else if (act === 'quick') {
      const cards = {}; ANIMAL_KEYS.forEach((a) => (cards[a] = 'ABC'[Math.floor(Math.random() * 3)]));
      startGame({ players: [{ name: 'You', type: 'human' }], cards, hints: true });
    }
    else if (act === 'rules') showRules();
    else if (act === 'home') show('screen-title');
    else if (act === 'menu') showMenu();
    else if (act === 'sound') { Sound.toggle(); $('#btn-sound').textContent = Sound.enabled ? '🔊' : '🔈'; }
    else if (act === 'zoom-in') zoomBoard(0.8);
    else if (act === 'zoom-out') zoomBoard(1.25);
    else if (act === 'fit') { fit(); renderBoard(); }
    else if (act === 'close') closeModal();
  });
  $('#btn-sound').textContent = Sound.enabled ? '🔊' : '🔈';
  $('#side-toggle').addEventListener('click', () => { $('#side-panel').classList.toggle('open'); syncSideToggle(); });

  // ================================================================ rendering
  let render = function () {
    if (!G) return;
    renderTopbar();
    renderMarket();
    renderBoard();
    renderSide();
    renderActionBar();
  }

  /** Shared reserve: scores and seasons are per owner; own reserves: per board. */
  const own = (i) => (G.shared ? i : null);
  const scoreOf = (b, i) => SV.scoreFor(G, b, i);
  const ownerColor = (i) => (i != null && i >= 0 && G.players[i] ? G.players[i].color : null);
  function liveScore(i) {
    const p = G.players[i];
    const s = scoreOf(p.board, i);
    const seasons = (p.seasonPts || []).reduce((a, b) => a + (b || 0), 0);
    const sights = Object.values(SV.sightingPoints(G, i)).reduce((a, b) => a + b, 0);
    return { s, seasons, sights, total: s.total + p.badges + seasons + sights };
  }
  function currentSeason(p) {
    const si = Math.min(3, Math.floor(Math.min(p.turns, G.turnsPerPlayer - 1) / SV.SEASON_LEN));
    return { si, hab: G.seasons[si], left: SV.SEASON_LEN - (p.turns % SV.SEASON_LEN) };
  }

  function renderTopbar() {
    $('#players-bar').innerHTML = G.players.map((p, i) => {
      const sc = liveScore(i).total;
      const cls = (i === G.current && !G.finished ? ' current' : '') + (i === ui.view ? ' is-viewing' : '');
      return `<button class="pchip${cls}" data-view="${i}" title="${G.shared ? 'See ' + esc(poss(p.name)) + ' scores' : 'View ' + esc(p.name) + '’s reserve'}">
        <span class="av" style="background:${p.color}">${p.type === 'bot' ? '🤖' : esc(p.name.trim()[0] || '?').toUpperCase()}</span>
        <span class="nm">${esc(p.name)}</span><span class="sc">${sc}</span><span class="tn">${Math.min(p.turns + (i === G.current && !G.finished ? 1 : 0), G.turnsPerPlayer)}/${G.turnsPerPlayer}</span></button>`;
    }).join('');
    $('#bag-info').textContent = `${G.tileBag.length} tiles in the bag`;
  }
  $('#players-bar').addEventListener('click', (e) => {
    const c = e.target.closest('[data-view]');
    if (!c) return;
    ui.view = +c.dataset.view; ui.hl = null;
    fit(); render();
  });

  function isMyTurn() { return G && !G.finished && cur().type === 'human' && !ui.busy; }

  const BINO = `<g fill="#f3c463" stroke="#2a1708" stroke-width="1.4"><rect x="-13" y="-6" width="11" height="14" rx="5"/><rect x="2" y="-6" width="11" height="14" rx="5"/><rect x="-4" y="-9" width="8" height="8" rx="2"/></g><g fill="#7cc6e8"><circle cx="-7.5" cy="4" r="3"/><circle cx="7.5" cy="4" r="3"/></g>`;
  const binoSVG = () => `<svg class="ic" viewBox="-15 -11 30 22">${BINO}</svg>`;
  const SEASON_ICONS = [
    '<path d="M4 15 a6 6 0 0 1 2-11.5 a7 7 0 0 1 13 2 a4.5 4.5 0 0 1 0 9.5Z" fill="#cfe3ee" stroke="#3a6a85" stroke-width="1.2"/><g stroke="#3a8db3" stroke-width="1.6" stroke-linecap="round"><path d="M8 18 l-1.5 3.5"/><path d="M13 18 l-1.5 3.5"/><path d="M18 18 l-1.5 3.5"/></g>',
    '<g fill="#5b3a29"><ellipse cx="7" cy="14" rx="4" ry="2.6"/><ellipse cx="15" cy="12" rx="4" ry="2.6"/><ellipse cx="11" cy="18" rx="4" ry="2.6"/></g><path d="M2 20 Q12 4 22 8" stroke="#c98a3a" stroke-width="1.6" fill="none" stroke-dasharray="2 2"/>',
    '<circle cx="12" cy="10" r="5.5" fill="#f3b43c"/><g stroke="#f3b43c" stroke-width="1.6" stroke-linecap="round"><path d="M12 1.5v2M12 16.5v2M3.5 10h2M18.5 10h2M6 4l1.4 1.4M16.6 14.6L18 16M6 16l1.4-1.4M16.6 5.4L18 4"/></g><path d="M3 22 l4-3 l3 2 l4-4 l3 3 l4-2" stroke="#8f4a25" stroke-width="1.4" fill="none"/>',
    '<g transform="translate(12 12)"><path d="M0 8 C-7 5-7-4-2.5-8 L0-2 L2.5-8 C7-4 7 5 0 8Z" fill="#e17fa8"/><path d="M-2.5-7 L0-11 L2.5-7 L0-3Z" fill="#f7c1d5"/></g><path d="M12 20 v3" stroke="#5e7d3a" stroke-width="1.8"/>',
  ];
  const SEASON_ICON_OF = { wetland: 0, savanna: 1, karoo: 2, fynbos: 3, forest: 4 };
  SEASON_ICONS.push('<g fill="#dfe9e4" stroke="#5f7d70" stroke-width="1.1"><path d="M3 11 h13 a3 3 0 0 0 0-6"/><path d="M5 15 h15 a3 3 0 0 1 0 6"/></g><g fill="#3d7a46"><path d="M7 20 l3-8 l3 8z"/><path d="M14 19 l2.5-6 l2.5 6z"/></g>');
  const seasonSVG = (h) => `<svg class="ic" viewBox="0 0 24 24">${SEASON_ICONS[SEASON_ICON_OF[h] || 0]}</svg>`;
  const ICON_BTN = {
    pick: '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
    cull: '<svg class="ic" viewBox="0 0 24 24"><path d="M19 8 A8 8 0 1 0 20 13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M20 3 v5.5 h-5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    move: '<svg class="ic" viewBox="0 0 24 24"><path d="M4 16 C8 16 9 8 16 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M13 4.5 L17 8 L13 11.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4.5" cy="16" r="2.4" fill="currentColor"/></svg>',
    book: '<svg class="ic" viewBox="0 0 24 24"><path d="M3 5 C6 4 9 4 12 6 C15 4 18 4 21 5 V19 C18 18 15 18 12 20 C9 18 6 18 3 19Z" fill="#f6ead2" stroke="#7a5a2a" stroke-width="1.4"/><path d="M12 6 V20" stroke="#7a5a2a" stroke-width="1.4"/></svg>',
  };
  const shieldSVG = (cls) => `<svg viewBox="-7 -8 14 17" class="b ic ${cls || ''}"><path d="M0 -6 L5 -3 V2 C5 5 2 7 0 8 C-2 7 -5 5 -5 2 V-3 Z" fill="#f4d27a" stroke="#6b4a12" stroke-width="1"/><path d="M-2 0 l1.6 1.8 l3 -3.6" fill="none" stroke="#6b4a12" stroke-width="1.2"/></svg>`;

  function renderMarket() {
    const mine = isMyTurn() && G.phase === 'choose';
    const crowd = mine ? SV.overpopAnimal(G) : null;
    const mode = ui.mode;
    $('#market').innerHTML = G.market.map((m, i) => {
      const empty = !m.tile && !m.token;
      let cls = '';
      if (empty) cls += ' empty';
      if (!mine) cls += ' disabled';
      if (mode === 'pick') cls += ' ranger';
      if (ui.botPick && (ui.botPick.tileIdx === i || ui.botPick.tokenIdx === i)) cls += ' bot-pick';
      const tcls = (mode === 'pick' && ui.pickTile === i ? ' picked' : '') + (ui.botPick && ui.botPick.tileIdx === i ? ' picked' : '');
      const kcls = (mode === 'pick' && ui.pickToken === i ? ' picked' : '') + (mode === 'cull' && ui.cull.has(i) ? ' culled' : '') +
        (crowd && m.token === crowd ? ' crowd' : '') + (ui.botPick && ui.botPick.tokenIdx === i ? ' picked' : '');
      return `<div class="pair${cls}" data-i="${i}" title="${mine ? 'Press ' + (i + 1) : ''}">
        <div class="t${tcls}" data-t="${i}">${m.tile ? SV.tileSVG(m.tile) : ''}</div>
        <div class="k${kcls}" data-k="${i}">${m.token ? SV.tokenSVG(m.token) : ''}</div></div>`;
    }).join('');
    const ov = $('#overpop');
    if (crowd && !mode) {
      ov.hidden = false;
      ov.innerHTML = `Three <b>${ANIMALS[crowd].plural}</b> crowd the waterhole. Shoo them away for free?
        <div class="btns"><button class="btn small primary" id="ov-yes">Replace them</button><button class="btn small ghost" id="ov-no">Keep</button></div>`;
    } else ov.hidden = true;
    const p = G.players[isMyTurn() ? G.current : ui.view];
    $('#badge-count').innerHTML = `<span class="lbl">Ranger badges</span>` + (p.badges ? Array.from({ length: p.badges }, () => shieldSVG()).join('') : '<span class="lbl">none yet — fill Reserve tiles</span>');
    const canSpend = mine && cur().badges > 0;
    $('#btn-pick').disabled = !canSpend && mode !== 'pick';
    $('#btn-cull').disabled = !canSpend && mode !== 'cull';
    $('#btn-pick').classList.toggle('on', mode === 'pick');
    $('#btn-cull').classList.toggle('on', mode === 'cull');
    $('#btn-move').disabled = !canSpend && mode !== 'move';
    $('#btn-move').classList.toggle('on', mode === 'move');
  }

  document.querySelector('.market-panel').addEventListener('click', (e) => {
    if (e.target.id === 'ov-yes') { SV.doOverpopWipe(G); Sound.play('wipe'); toast('The herd scatters — fresh animals arrive.'); save(); render(); return; }
    if (e.target.id === 'ov-no') { G.ts.overpopUsed = true; render(); return; }
    if (e.target.closest('#btn-pick')) { setMode(ui.mode === 'pick' ? null : 'pick'); return; }
    if (e.target.closest('#btn-cull')) { setMode(ui.mode === 'cull' ? null : 'cull'); return; }
    if (e.target.closest('#btn-move')) { setMode(ui.mode === 'move' ? null : 'move'); if (ui.mode === 'move' && ui.view !== G.current) { ui.view = G.current; fit(); render(); } return; }
    if (!isMyTurn() || G.phase !== 'choose') return;
    const pair = e.target.closest('.pair');
    if (!pair) return;
    const i = +pair.dataset.i;
    if (ui.mode === 'pick') {
      if (e.target.closest('.t')) ui.pickTile = i;
      else if (e.target.closest('.k')) ui.pickToken = i;
      else return;
      Sound.play('select');
      if (ui.pickTile >= 0 && ui.pickToken >= 0) doChoose(ui.pickTile, ui.pickToken);
      else render();
    } else if (ui.mode === 'cull') {
      if (!G.market[i].token) return;
      ui.cull.has(i) ? ui.cull.delete(i) : ui.cull.add(i);
      Sound.play('select'); render();
    } else doChoose(i, i);
  });
  function setMode(m) {
    if (!isMyTurn() || G.phase !== 'choose') return;
    if (m && cur().badges < 1) { Sound.play('error'); return; }
    ui.mode = m; ui.pickTile = -1; ui.pickToken = -1; ui.cull = new Set(); ui.moveFrom = null;
    Sound.play('select'); render();
  }
  function doChoose(ti, ki) {
    const kEl = $(`#market [data-k="${ki}"]`);
    ui.handRect = kEl ? kEl.getBoundingClientRect() : null;
    if (!SV.choose(G, ti, ki)) { Sound.play('error'); return; }
    if (ti !== ki) toast(`${shieldSVG()} Ranger badge spent — free pick!`);
    ui.mode = null; ui.pending = null;
    Sound.play('select');
    ui.view = G.current;
    render();
    coachTick();
  }

  // ---------------------------------------------------------------- board svg
  function boardPixels(board) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const keys = Object.keys(board).concat(SV.openSpots(board));
    for (const k of keys) {
      const [q, r] = SV.parseKey(k);
      const [x, y] = SV.hexToPixel(q, r, HEX);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    return { x0: x0 - HEX, y0: y0 - HEX, x1: x1 + HEX, y1: y1 + HEX };
  }
  function svgSize() { const r = $('#board').getBoundingClientRect(); return { W: r.width || 800, H: r.height || 600 }; }
  function fit() {
    if (!G) return;
    const b = boardPixels(G.players[ui.view].board);
    const { W, H } = svgSize();
    const usableH = Math.max(200, H - 90);
    let s = Math.max((b.x1 - b.x0) / W, (b.y1 - b.y0) / usableH, 0.62);
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2 + 36 * s;
    ui.vb = { x: cx - (W * s) / 2, y: cy - (H * s) / 2, w: W * s, h: H * s };
    applyVB();
  }
  function ensureVisible() {
    if (!ui.vb) return fit();
    const b = boardPixels(G.players[ui.view].board);
    const v = ui.vb;
    if (b.x0 < v.x || b.y0 < v.y || b.x1 > v.x + v.w || b.y1 > v.y + v.h - 60 * (v.w / svgSize().W)) fit();
  }
  function applyVB() {
    const v = ui.vb;
    $('#board').setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`);
  }
  function zoomBy(f, px, py) {
    const v = ui.vb; if (!v) return;
    const { W, H } = svgSize();
    const nw = Math.min(Math.max(v.w * f, W * 0.45), W * 6);
    const ratio = nw / v.w;
    const fx = px == null ? 0.5 : px / W, fy = py == null ? 0.5 : py / H;
    const ax = v.x + v.w * fx, ay = v.y + v.h * fy;
    ui.vb = { x: ax - (ax - v.x) * ratio, y: ay - (ay - v.y) * ratio, w: v.w * ratio, h: v.h * ratio };
    applyVB();
  }

  function zoomBoard(f) {
    if (!G || !ui.vb) return;
    const b = boardPixels(G.players[ui.view].board);
    const { W, H } = svgSize();
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const px = ((cx - ui.vb.x) / ui.vb.w) * W, py = ((cy - ui.vb.y) / ui.vb.h) * H;
    zoomBy(f, Math.max(0, Math.min(W, px)), Math.max(0, Math.min(H, py)));
  }
  function bestRotation(board, tile, k) {
    if (SV.isReserve(tile)) return 0;
    let best = 0, bv = -1;
    for (let r = 0; r < 6; r++) {
      const { m } = SV.matchingEdges(board, k, Object.assign({}, tile, { rot: r }));
      const hv = habitatSum(SV.withTile(board, k, tile, r));
      const v = hv * 10 + m;
      if (v > bv) { bv = v; best = r; }
    }
    return best;
  }
  function habitatSum(board) { return HAB_KEYS.reduce((t, h) => t + SV.largestCorridor(board, h).size, 0); }

  function renderBoard() {
    if (!G) return;
    const p = G.players[ui.view];
    const board = p.board;
    const mine = isMyTurn() && ui.view === G.current;
    let html = '';

    // highlight sets
    let hlKeys = null, notes = null, glowKeys = null;
    if (ui.hl) {
      const sc = scoreOf(board, ui.view);
      if (ui.hl.a) { notes = sc.animals[ui.hl.a].notes; hlKeys = new Set(notes.flatMap((n) => n.keys)); }
      if (ui.hl.h) { glowKeys = sc.habitats[ui.hl.h].keys; hlKeys = new Set(glowKeys); }
    }

    // open spots for tile placement
    if (mine && G.phase === 'tile') {
      for (const k of SV.openSpots(board)) {
        if (ui.pending && ui.pending.k === k) continue;
        const [q, r] = SV.parseKey(k);
        const [x, y] = SV.hexToPixel(q, r, HEX);
        html += `<g class="spot" data-spot="${k}"><polygon points="${SV.ptsStr(SV.corners(x, y, HEX * 0.93))}"/><text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">+</text></g>`;
      }
    }

    // token targets + deltas
    let targets = new Set(), deltas = {};
    if (G.phase === 'token' && ui.view === G.current && !G.finished) {
      targets = new Set(SV.tokenSpots(board, G.ts.token));
      if (mine && ui.opts.hints) {
        const base = scoreOf(board, G.current).total;
        for (const k of targets) {
          const nb = SV.withToken(board, k, G.ts.token, G.current);
          deltas[k] = { d: scoreOf(nb, G.current).total - base + (SV.isReserve(board[k]) ? 1 : 0), s: sightGain(board, nb), n: seasonGain(board, nb) };
        }
      }
    }

    // relocation (Ranger badge) highlights
    let moveSrc = null, moveDst = new Set();
    if (mine && G.phase === 'choose' && ui.mode === 'move') {
      if (ui.moveFrom) {
        moveDst = new Set(SV.relocateSpots(board, ui.moveFrom));
        if (ui.opts.hints) {
          const base = scoreOf(board, G.current).total;
          for (const k of moveDst) {
            const nb = SV.withMove(board, ui.moveFrom, k);
            deltas[k] = { d: scoreOf(nb, G.current).total - base, s: sightGain(board, nb), n: seasonGain(board, nb) };
          }
        }
      }
      moveSrc = new Set(Object.keys(board).filter((k) => board[k].token && SV.relocateSpots(board, k).length));
    }
    // Predator's Chase highlights (shared reserve)
    let chaseSrc = null, chaseDst = new Set();
    if (mine && G.phase === 'chase') {
      const opts = SV.chaseOptions(G);
      chaseSrc = new Set(opts.map((o) => o.from));
      const o = opts.find((x) => x.from === ui.chaseFrom);
      if (o) {
        chaseDst = new Set(o.tos);
        if (ui.opts.hints) {
          const base = scoreOf(board, G.current).total;
          for (const k of o.tos) { const nb = SV.withMove(board, o.from, k); deltas[k] = { d: scoreOf(nb, G.current).total - base, s: 0, n: seasonGain(board, nb) }; }
        }
      }
    }
    if (!glowKeys && ui.pulse && ui.view === G.current) glowKeys = ui.pulse.keys;

    // tiles (sorted by y so shadows layer nicely)
    const keys = Object.keys(board).sort((a, b) => SV.parseKey(a)[1] - SV.parseKey(b)[1]);
    for (const k of keys) {
      const [q, r] = SV.parseKey(k);
      const [x, y] = SV.hexToPixel(q, r, HEX);
      let cls = '';
      if (ui.last.tile === k) cls += ' drop';
      if (targets.has(k) && mine) cls += ' can-token';
      if (hlKeys) cls += hlKeys.has(k) ? ' hl' : ' dim';
      else if (G.phase === 'token' && ui.view === G.current && targets.size && !targets.has(k) && mine) cls += ' dim';
      else if (moveSrc) cls += moveDst.has(k) ? ' can-token' : k === ui.moveFrom ? ' hl' : moveSrc.has(k) && !ui.moveFrom ? ' movable' : ' dim';
      else if (chaseSrc) cls += chaseDst.has(k) ? ' can-token' : k === ui.chaseFrom || k === G.ts.settled ? ' hl' : chaseSrc.has(k) && !ui.chaseFrom ? ' movable' : ' dim';
      const t = board[k];
      html += SV.tileMarkup(t, x, y, HEX, { cls, attrs: `data-key="${k}"`, tokenCls: ui.last.token === k ? 'pop' : '',
        tokenOwner: G.shared ? ownerColor(t.tb) : null, tileOwner: G.shared ? ownerColor(t.by) : null });
    }

    // corridor glow
    if (glowKeys) {
      for (const k of glowKeys) {
        const [q, r] = SV.parseKey(k); const [x, y] = SV.hexToPixel(q, r, HEX);
        html += `<polygon class="corridor-glow${ui.pulse && glowKeys === ui.pulse.keys ? ' pulse' : ''}" points="${SV.ptsStr(SV.corners(x, y, HEX * 0.9))}"/>`;
      }
    }
    // current season's corridor: soft dashed outline
    if (!G.finished && !ui.hl) {
      const cs = currentSeason(p);
      const sc = SV.seasonValue(board, cs.hab);
      if (sc.keys.length > 1) for (const k of sc.keys) {
        const [q, r] = SV.parseKey(k); const [x, y] = SV.hexToPixel(q, r, HEX);
        html += `<polygon class="season-ring" points="${SV.ptsStr(SV.corners(x, y, HEX * 0.86))}"/>`;
      }
    }
    // animal-card notes
    if (notes) {
      for (const n of notes) {
        const col = n.pts > 0 ? (n.lead === false ? '#9fd3ff' : '#ffe680') : '#ff7a5c';
        let sx = 0, sy = 0;
        for (const k of n.keys) {
          const [q, r] = SV.parseKey(k); const [x, y] = SV.hexToPixel(q, r, HEX);
          sx += x; sy += y;
          html += `<circle class="note-ring" cx="${x}" cy="${y}" r="${HEX * 0.5}" stroke="${col}"/>`;
        }
        sx /= n.keys.length; sy /= n.keys.length;
        html += `<g class="note-pt" transform="translate(${sx},${sy - HEX * 0.62})"><rect x="-17" y="-11" width="34" height="22" rx="11" stroke="${col}" stroke-width="2"/><text text-anchor="middle" dominant-baseline="central">${n.pts > 0 ? '+' + n.pts : '0'}</text></g>`;
      }
    }

    // ghost tile being placed
    if (mine && G.phase === 'tile' && ui.pending) {
      const { k, rot } = ui.pending;
      const [q, r] = SV.parseKey(k);
      const [x, y] = SV.hexToPixel(q, r, HEX);
      const tile = Object.assign({}, G.ts.tile, { rot });
      html += `<g class="ghost" data-ghost="1">${SV.tileMarkup(tile, x, y, HEX, {})}`;
      const c = SV.corners(x, y, HEX * 0.93);
      for (let e = 0; e < 6; e++) {
        const nk = SV.key(q + SV.DIRS[e][0], r + SV.DIRS[e][1]);
        if (!board[nk]) continue;
        const ok = SV.edgeHabitat(tile, e) === SV.edgeHabitat(board[nk], (e + 3) % 6);
        const a = c[e], b = c[(e + 1) % 6];
        const ix = (p0, p1, t) => p0 + (p1 - p0) * t;
        html += `<line class="${ok ? 'edge-ok' : 'edge-bad'}" x1="${ix(a[0], b[0], 0.15)}" y1="${ix(a[1], b[1], 0.15)}" x2="${ix(a[0], b[0], 0.85)}" y2="${ix(a[1], b[1], 0.85)}"/>`;
      }
      html += `</g>`;
    }

    // deltas on top
    for (const k in deltas) {
      const [q, r] = SV.parseKey(k);
      const [x, y] = SV.hexToPixel(q, r, HEX);
      const { d, s, n } = deltas[k];
      const cls = d > 0 ? 'pos' : d < 0 ? 'neg' : 'zero';
      const parts = [`<text x="X" text-anchor="middle" dominant-baseline="central">${d > 0 ? '+' : ''}${d}</text>`];
      const widths = [30];
      if (s) { parts.push(`<g transform="translate(X0,0) scale(.5)">${BINO}</g><text class="st" x="X1" text-anchor="middle" dominant-baseline="central">+${s}</text>`); widths.push(36); }
      if (n) { parts.push(`<g transform="translate(X0,-8) scale(.68)">${SEASON_ICONS[SEASON_ICON_OF[currentSeason(cur()).hab]]}</g><text class="sn" x="X1" text-anchor="middle" dominant-baseline="central">${n > 0 ? '+' : ''}${n}</text>`); widths.push(36); }
      const w = widths.reduce((a, b) => a + b, 0) + 8;
      let off = -w / 2 + 4, inner = '';
      parts.forEach((pt, i) => {
        const cw = widths[i];
        inner += i === 0 ? pt.replace('x="X"', `x="${off + cw / 2}"`) : pt.replace('X0', off + 8).replace('X1', off + 25);
        off += cw;
      });
      html += `<g data-key="${k}" class="delta ${cls}${s ? ' has-sight' : ''}${n && !s ? ' has-season' : ''}" transform="translate(${x},${y + HEX * 0.6})"><rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12"/>${inner}</g>`;
    }

    $('#board').innerHTML = html;
    const chip = $('#season-chip');
    if (!G.finished) {
      const cs = currentSeason(p);
      const sv = SV.seasonValue(board, cs.hab, own(ui.view)).pts;
      chip.hidden = false;
      chip.dataset.h = cs.hab;
      chip.innerHTML = p.turns >= G.turnsPerPlayer
        ? `${seasonSVG(cs.hab)}<div><b>Seasons complete</b><small>banked <b class="banked">${liveScore(ui.view).seasons}</b> · awaiting the final tally</small></div>`
        : `${seasonSVG(cs.hab)}<div><b>${SV.SEASONS[cs.hab].name}</b> · <span style="color:${HABITATS[cs.hab].color}">${HABITATS[cs.hab].name}</span><small>${cs.left} turn${cs.left === 1 ? '' : 's'} left · worth <b>${sv}</b> · banked <b class="banked">${liveScore(ui.view).seasons}</b></small></div>`;
      $('#board-wrap').dataset.season = cs.hab;
    } else { chip.hidden = true; delete $('#board-wrap').dataset.season; }
    const pill = $('#hl-pill');
    if (ui.hl) {
      pill.hidden = false;
      pill.innerHTML = ui.hl.a ? `${SV.iconSVG(ui.hl.a)} ${CARDS[ui.hl.a][G.cards[ui.hl.a]].name} <b>✕</b>` : `${HABITATS[ui.hl.h].name} corridor <b>✕</b>`;
    } else pill.hidden = true;
    const vw = $('#viewing');
    if (G.shared) {
      // one board for all: the pill only says whose scores are on show when it isn't the active ranger
      if (ui.view !== G.current && !G.finished && cur().type === 'human') {
        vw.hidden = false;
        vw.innerHTML = `${binoSVG()} ${esc(poss(p.name))} scores <button class="btn small" id="back-mine">Back to ${esc(cur().name)}</button>`;
      } else vw.hidden = true;
    } else if (ui.view !== G.current && !G.finished && cur().type === 'human') {
      vw.hidden = false;
      vw.innerHTML = `${binoSVG()} Viewing ${esc(poss(p.name))} reserve <button class="btn small" id="back-mine">Back to ${esc(cur().name)}</button>`;
    } else if (G.finished || (cur().type === 'bot' && ui.view !== G.current)) {
      vw.hidden = false; vw.innerHTML = `${esc(poss(p.name))} reserve`;
    } else vw.hidden = true;
  }
  $('#hl-pill').addEventListener('click', () => { ui.hl = null; renderBoard(); });
  $('#season-chip').addEventListener('click', (e) => { const h = e.currentTarget.dataset.h; ui.hl = ui.hl && ui.hl.h === h ? null : { h }; renderBoard(); });
  $('#viewing').addEventListener('click', (e) => {
    if (e.target.id === 'back-mine') { ui.view = G.current; fit(); render(); }
  });

  // ---------------------------------------------------------------- board interaction
  const svgEl = $('#board');
  const ptrs = new Map();
  let drag = null, dragged = false, pinch = null;
  svgEl.addEventListener('pointerdown', (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) { drag = { x: e.clientX, y: e.clientY, vb: Object.assign({}, ui.vb) }; dragged = false; }
    if (ptrs.size === 2) {
      const [a, b] = Array.from(ptrs.values());
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), vb: Object.assign({}, ui.vb) }; drag = null;
    }
  });
  svgEl.addEventListener('pointermove', (e) => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { W } = svgSize();
    if (pinch && ptrs.size === 2) {
      const [a, b] = Array.from(ptrs.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      ui.vb = Object.assign({}, pinch.vb); zoomBy(pinch.d / d); dragged = true; return;
    }
    if (!drag || !ui.vb) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    if (!dragged) { try { svgEl.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
    dragged = true; svgEl.classList.add('dragging');
    const s = drag.vb.w / W;
    ui.vb = Object.assign({}, drag.vb, { x: drag.vb.x - dx * s, y: drag.vb.y - dy * s });
    applyVB();
  });
  const endPtr = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { drag = null; svgEl.classList.remove('dragging'); } };
  svgEl.addEventListener('pointerup', endPtr);
  svgEl.addEventListener('pointercancel', endPtr);
  svgEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = svgEl.getBoundingClientRect();
    zoomBy(e.deltaY > 0 ? 1.12 : 0.89, e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });

  svgEl.addEventListener('click', (e) => {
    if (dragged) { dragged = false; return; }
    if (!isMyTurn() || ui.view !== G.current) return;
    const p = cur();
    if (G.phase === 'tile') {
      const ghost = e.target.closest('[data-ghost]');
      if (ghost && ui.pending) { rotate(1); return; }
      const spot = e.target.closest('[data-spot]');
      if (spot) {
        const k = spot.dataset.spot;
        ui.pending = { k, rot: bestRotation(p.board, G.ts.tile, k) };
        Sound.play('select'); render();
      }
    } else if (G.phase === 'token') {
      const t = e.target.closest('[data-key]');
      if (t && SV.tokenSpots(p.board, G.ts.token).includes(t.dataset.key)) doPlaceToken(t.dataset.key);
    } else if (G.phase === 'choose' && ui.mode === 'move') {
      const t = e.target.closest('[data-key]');
      if (!t) return;
      const k = t.dataset.key;
      if (ui.moveFrom && SV.relocateSpots(p.board, ui.moveFrom).includes(k)) {
        const from = ui.moveFrom, animal = p.board[from].token;
        const before = liveScore(G.current).total;
        SV.relocate(G, from, k);
        ui.mode = null; ui.moveFrom = null; ui.last = { token: k };
        Sound.play('token'); Sound.call(animal);
        render();
        const d = liveScore(G.current).total - before;
        floater(k, (d > 0 ? '+' : d < 0 ? '' : '±') + d + ' · moved');
        save();
      } else if (p.board[k].token && SV.relocateSpots(p.board, k).length) {
        ui.moveFrom = k; Sound.play('select'); render();
      } else Sound.play('error');
    } else if (G.phase === 'chase') {
      const t = e.target.closest('[data-key]');
      if (!t) return;
      const k = t.dataset.key;
      const opts = SV.chaseOptions(G);
      const o = opts.find((x) => x.from === ui.chaseFrom);
      if (o && o.tos.includes(k)) doChaseUi(ui.chaseFrom, k);
      else if (opts.some((x) => x.from === k)) { ui.chaseFrom = k; Sound.play('select'); render(); }
      else Sound.play('error');
    }
  });
  function doChaseUi(from, to) {
    const pi = G.current, b = cur().board;
    const pred = b[G.ts.settled].token;
    const before = liveScore(pi).total;
    if (!SV.doChase(G, from, to)) { Sound.play('error'); return; }
    ui.chaseFrom = null; ui.last = { token: to };
    Sound.play('wipe'); Sound.call(pred);
    render();
    floater(to, deltaText(liveScore(pi).total - before, 'chased'));
    announceEvents();
    afterTurn(pi);
  }
  function skipChaseUi() {
    const pi = G.current;
    SV.skipChase(G);
    ui.chaseFrom = null;
    render();
    announceEvents();
    afterTurn(pi);
  }

  function rotate(d) {
    if (!ui.pending || SV.isReserve(G.ts.tile)) return;
    ui.pending.rot = (ui.pending.rot + d + 6) % 6;
    Sound.play('rotate'); renderBoard(); renderActionBar();
  }
  /** Briefly glow any corridor that grew when a tile was placed. */
  function pulseCorridors(board, before, k) {
    const tile = board[k];
    let best = null;
    for (const h of tile.habitats) {
      const c = SV.largestCorridor(board, h);
      if (c.size > before[h] && c.keys.includes(k) && c.size >= 3 && (!best || c.size > best.size)) best = { h, size: c.size, keys: c.keys };
    }
    if (!best) return;
    ui.pulse = best;
    setTimeout(() => { if (ui.pulse === best) { ui.pulse = null; renderBoard(); } }, 1600);
    if (best.size >= 5 && best.size % 1 === 0) Sound.play('swell');
  }
  function corridorSizes(board) { const o = {}; HAB_KEYS.forEach((h) => (o[h] = SV.largestCorridor(board, h).size)); return o; }
  function confirmTile() {
    if (!ui.pending) return;
    const k = ui.pending.k;
    const before = corridorSizes(cur().board);
    if (!SV.placeTile(G, k, ui.pending.rot)) { Sound.play('error'); return; }
    ui.pending = null; ui.last = { tile: k };
    Sound.play('tile');
    pulseCorridors(cur().board, before, k);
    ensureVisible();
    render();
    coachTick();
    if (!SV.tokenSpots(cur().board, G.ts.token).length) toast(`No tile has room for this ${ANIMALS[G.ts.token].name.toLowerCase()} — release it back to the wild.`);
  }
  /** Which card gained most from a placement — for "+5 · Pride" style floaters. */
  function bestGain(before, after) {
    let best = null;
    for (const a of ANIMAL_KEYS) {
      const d = after.animals[a].points - before.animals[a].points;
      if (d > 0 && (!best || d > best.d)) best = { a, d };
    }
    return best ? CARDS[best.a][G.cards[best.a]].name : null;
  }
  function deltaText(d, label) { return (d > 0 ? '+' + d : d === 0 ? '±0' : String(d)) + (label ? ' · ' + label : ''); }

  /** Fly a token from a screen rect to a board key. */
  function hop(fromRect, k, animal) {
    if (!fromRect || !fromRect.width) return Promise.resolve();
    const [q, r] = SV.parseKey(k);
    const [x, y] = SV.hexToPixel(q, r, HEX);
    const [sx, sy] = worldToScreen(x, y);
    const wrap = $('#board-wrap').getBoundingClientRect();
    const size = Math.max(34, Math.min(70, HEX * 0.84 * (svgSize().W / ui.vb.w)));
    const el = document.createElement('div');
    el.className = 'hop';
    el.innerHTML = SV.tokenSVG(animal);
    Object.assign(el.style, { left: fromRect.left + fromRect.width / 2 - size / 2 + 'px', top: fromRect.top + fromRect.height / 2 - size / 2 + 'px', width: size + 'px', height: size + 'px' });
    document.body.appendChild(el);
    const tx = wrap.left + sx - size / 2 - (fromRect.left + fromRect.width / 2 - size / 2);
    const ty = wrap.top + sy - size / 2 - (fromRect.top + fromRect.height / 2 - size / 2);
    return new Promise((res) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transform = `translate(${tx}px, ${ty}px)`;
        el.classList.add('go');
      }));
      setTimeout(() => { el.remove(); res(); }, ui.opts.fast ? 300 : 520);
    });
  }

  async function doPlaceToken(k) {
    if (ui.hopping) return;
    const pi = G.current, p = cur();
    const animal = G.ts.token;
    if (!SV.tokenSpots(p.board, animal).includes(k)) { Sound.play('error'); return; }
    const beforeS = scoreOf(p.board, pi);
    const before = beforeS.total + p.badges;
    ui.hopping = true;
    await hop(ui.handRect, k, animal);
    ui.hopping = false;
    const res = SV.placeToken(G, k);
    if (!res) { Sound.play('error'); return; }
    ui.last = { token: k };
    const afterS = scoreOf(p.board, pi);
    const after = afterS.total + p.badges;
    Sound.play('token'); Sound.call(animal);
    if (res.chase) {
      // Predator's Chase: the turn waits for the player to chase a rival animal or skip
      if (res.badge) { Sound.play('badge'); toast(`${shieldSVG()} Reserve filled — Ranger badge earned!`); }
      render();
      floater(k, deltaText(after - before, bestGain(beforeS, afterS)));
      toast(`${SV.iconSVG(animal)} Your ${ANIMALS[animal].name.toLowerCase()} can chase a rival’s animal away — tap one, or skip.`);
      return;
    }
    const evDelay = announceEvents();
    if (res.badge) setTimeout(() => { Sound.play('badge'); toast(`${shieldSVG()} Reserve filled — Ranger badge earned!`); }, evDelay ? evDelay + 200 : 180);
    render();
    floater(k, deltaText(after - before, bestGain(beforeS, afterS)));
    if (!evDelay) maybeFact(animal);
    afterTurn(pi);
  }
  function doDiscard() {
    const pi = G.current;
    SV.discardToken(G);
    Sound.play('wipe');
    ui.last = {};
    render();
    announceEvents();
    afterTurn(pi);
  }
  function announceEvents() {
    let delay = 0;
    for (const ev of G.events || []) {
      const who = G.players[ev.player];
      const nm = esc(who.name.trim().toLowerCase() === 'you' ? 'You' : who.name);
      const showBig = ui.view === ev.player || who.type === 'human';
      if (ev.type === 'chase') {
        const vic = G.players[ev.owner];
        if (ev.player !== ui.view) toast(`${SV.iconSVG(ev.animal)} ${nm} chased ${ev.owner === ui.view ? 'your' : esc(poss(vic.name))} ${ANIMALS[ev.animal].name.toLowerCase()} away!`);
        continue;
      }
      if (ev.type === 'sighting') {
        const S = SV.SIGHTINGS[ev.key];
        later(() => {
          if (showBig) { banner(`${binoSVG()} Sighting!`, `${nm} — ${S.name} <b>+${ev.pts}</b>`); Sound.play('sighting'); }
          else toast(`${binoSVG()} ${nm} spotted <b>${S.name}</b> (+${ev.pts})`);
        }, delay);
        delay += 1400;
      } else if (ev.type === 'season') {
        const se = SV.SEASONS[ev.hab], h = HABITATS[ev.hab];
        later(() => {
          if (showBig) { flashSeasonChip(ev.pts); banner(`${seasonSVG(ev.hab)} ${se.name} ends`, `${nm}: <b>+${ev.pts}</b> for animals in the ${h.name} corridor`, 'banner-season'); Sound.play('swell'); Sound.call(ANIMAL_KEYS[(ev.season * 3 + ev.pts) % 5]); }
          else toast(`${seasonSVG(ev.hab)} ${nm}: ${se.name} <b>+${ev.pts}</b>`);
        }, delay);
        delay += 1400;
      }
    }
    if (delay) ui.annUntil = Math.max(ui.annUntil || 0, Date.now() + delay + 1300);
    return delay;
  }
  function flashSeasonChip(pts) {
    const el = $('#season-chip');
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    const b = $('#season-chip .banked');
    if (b) {
      const to = +b.textContent || 0, from = Math.max(0, to - pts), t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1200); b.textContent = Math.round(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    const tr = $('#season-box .season');
    if (tr) { tr.classList.remove('flash'); void tr.offsetWidth; tr.classList.add('flash'); }
  }
  /** Change in the current season's end score between boards a and b. */
  function seasonGain(a, b) {
    if (!G.seasons) return 0;
    const h = currentSeason(cur()).hab;
    return SV.seasonValue(b, h, own(G.current)).pts - SV.seasonValue(a, h, own(G.current)).pts;
  }
  /** Points from Sightings a change from board a to board b would newly earn. */
  function sightGain(a, b) {
    let s = 0;
    for (const sk of G.sightings || []) {
      const cl = G.claims[sk] || [];
      if (G.shared ? cl.length : cl.some((c) => c.p === G.current)) continue;
      const S = SV.SIGHTINGS[sk];
      if (!S.check(a) && S.check(b)) s += SV.sightingValue(G, sk, G.current);
    }
    return s;
  }
  function banner(title, sub, cls) {
    const b = document.createElement('div');
    b.className = 'banner ' + (cls || '');
    b.innerHTML = `<div class="bt">${title}</div><div class="bs">${sub}</div>`;
    $('#board-wrap').appendChild(b);
    setTimeout(() => b.remove(), 2600);
  }
  function maybeFact(animal) {
    if (ui.seenFacts[animal]) return;
    ui.seenFacts[animal] = true;
    setTimeout(() => toast(`<b>${SV.iconSVG(animal)} Field note:</b> ${ANIMALS[animal].fact}`, 'fact-t'), 700);
  }

  async function afterTurn(prev) {
    save();
    const gameRef = G;
    const annWait = () => Math.max(0, (ui.annUntil || 0) - Date.now());
    if (G.finished) {
      render();
      await wait(Math.max(1100, annWait() + 400));
      if (G === gameRef) showResults();
      return;
    }
    ui.mode = null; ui.pending = null; ui.moveFrom = null; ui.chaseFrom = null;
    await wait(Math.max(ui.opts.fast ? 250 : 650, annWait()));
    if (G !== gameRef) return;
    if (cur().type === 'bot') { runBot(); return; }
    const humans = G.players.filter((p) => p.type === 'human').length;
    if (humans > 1 && G.current !== prev) {
      toast(`<span class="tdot" style="background:${cur().color}"></span> ${esc(poss(cur().name))} turn`);
      Sound.play('turn');
    }
    if (ui.view !== G.current) { ui.view = G.current; fit(); }
    ui.last = {};
    render();
    coachTick();
  }

  async function runBot() {
    if (ui.busy || !G || G.finished) return;
    ui.busy = true;
    const token = ++ui.botToken;
    const gameRef = G;
    const idx = G.current, bot = cur();
    const d = ui.opts.fast ? 220 : 720;
    const alive = () => G === gameRef && ui.botToken === token;
    const humans = G.players.filter((p) => p.type === 'human').length;
    // With one human at the table, keep their reserve on screen unless they opted to watch bots.
    const watch = !G.shared && (humans !== 1 || ui.opts.watch);
    const onBoard = () => G.shared || ui.view === idx;
    if (watch && ui.view !== idx) { ui.view = idx; fit(); }
    ui.last = {};
    render();
    await wait(d);
    if (!alive()) return;
    if (SV.botWantsOverpop(G)) {
      SV.doOverpopWipe(G); Sound.play('wipe');
      toast(`${esc(bot.name)} scatters a crowded herd at the waterhole`);
      render(); await wait(d); if (!alive()) return;
    }
    await wait(30);
    const plan = SV.planBotTurn(G);
    ui.botPick = plan; Sound.play('select'); render();
    await wait(d * 1.1); if (!alive()) return;
    const kEl = $(`#market [data-k="${plan.tokenIdx}"]`);
    const fromRect = kEl ? kEl.getBoundingClientRect() : null;
    const beforeS = scoreOf(bot.board, idx);
    const before = beforeS.total + bot.badges;
    SV.choose(G, plan.tileIdx, plan.tokenIdx);
    if (plan.tileIdx !== plan.tokenIdx) toast(`${esc(bot.name)} spends a Ranger badge on a free pick`);
    ui.botPick = null;
    const cBefore = corridorSizes(bot.board);
    SV.placeTile(G, plan.k, plan.rot);
    ui.last = { tile: plan.k }; Sound.play('tile');
    if (onBoard()) { pulseCorridors(bot.board, cBefore, plan.k); ensureVisible(); }
    render();
    await wait(d); if (!alive()) return;
    const animal = G.ts.token;
    if (plan.tokenKey && SV.tokenSpots(bot.board, animal).includes(plan.tokenKey)) {
      if (onBoard()) await hop(fromRect, plan.tokenKey, animal);
      if (!alive()) return;
      SV.placeToken(G, plan.tokenKey);
      ui.last = { token: plan.tokenKey }; Sound.play('token');
      render();
      const afterS = scoreOf(bot.board, idx);
      const dd = afterS.total + bot.badges - before;
      if (ui.view === idx) floater(plan.tokenKey, deltaText(dd, bestGain(beforeS, afterS)));
      else toast(`${SV.iconSVG(animal)} ${esc(bot.name)} settled ${an(ANIMALS[animal].name)} <b>${deltaText(dd)}</b>`);
      if (G.phase === 'chase') {
        await wait(d); if (!alive()) return;
        const c = plan.chase;
        if (c && SV.chaseOptions(G).some((o) => o.from === c.from && o.tos.includes(c.to))) {
          SV.doChase(G, c.from, c.to);
          ui.last = { token: c.to }; Sound.play('wipe'); Sound.call(animal);
        } else SV.skipChase(G);
        render();
      }
    } else {
      SV.discardToken(G); ui.last = {}; render();
      if (ui.view !== idx) toast(`${esc(bot.name)} released ${an(ANIMALS[animal].name)}`);
    }
    announceEvents();
    await wait(d * 1.2);
    if (!alive()) return;
    ui.busy = false;
    afterTurn(idx);
  }

  // ---------------------------------------------------------------- action bar
  function renderActionBar() {
    const bar = $('#action-bar');
    bar.className = 'action-bar';
    if (!G) return;
    if (G.finished) {
      bar.innerHTML = `<div class="msg">The safari is over</div><div class="btns"><button class="btn primary small" id="ab-results">See results</button></div>`;
      return;
    }
    const p = cur();
    if (p.type === 'bot') {
      bar.classList.add('bot');
      bar.innerHTML = `<div class="spinner"></div><div class="msg">${esc(p.name)} is tracking…<small>Bot · ${p.level}</small></div>`;
      return;
    }
    if (ui.view !== G.current) {
      bar.innerHTML = `<div class="msg">It's ${esc(poss(p.name))} turn</div><div class="btns"><button class="btn small primary" id="back-mine2">Go to board</button></div>`;
      return;
    }
    const restart = `<button class="btn small ghost" id="ab-restart" title="Undo everything this turn">↶ Undo</button>`;
    if (G.phase === 'choose') {
      if (ui.mode === 'pick') {
        bar.innerHTML = `<span class="step">1</span><div class="msg">Free pick: tap any tile, then any animal<small>Costs 1 Ranger badge</small></div><div class="btns"><button class="btn small ghost" id="ab-cancel">Cancel</button></div>`;
      } else if (ui.mode === 'move') {
        bar.innerHTML = `<span class="step">★</span><div class="msg">${ui.moveFrom ? 'Now tap a glowing tile to move it there' : G.shared ? 'Tap any animal — yours or a rival’s — to move it' : 'Tap one of your animals to relocate'}<small>Costs 1 Ranger badge · no badge from the new tile</small></div><div class="btns"><button class="btn small ghost" id="ab-cancel">Cancel</button></div>`;
      } else if (ui.mode === 'cull') {
        bar.innerHTML = `<span class="step">1</span><div class="msg">Tap the animals you want to replace<small>Costs 1 Ranger badge</small></div><div class="btns"><button class="btn small primary" id="ab-cull" ${ui.cull.size ? '' : 'disabled'}>Replace ${ui.cull.size || ''}</button><button class="btn small ghost" id="ab-cancel">Cancel</button></div>`;
      } else {
        bar.innerHTML = `<span class="step">1</span><div class="msg">Choose a tile + animal at the waterhole<small>Turn ${p.turns + 1} of ${G.turnsPerPlayer}<span class="kbd"> · keys 1–4</span></small></div>`;
      }
    } else if (G.phase === 'tile') {
      const hand = `<span class="hand">${SV.tileSVG(G.ts.tile)}${G.ts.token ? SV.tokenSVG(G.ts.token) : ''}</span>`;
      if (!ui.pending) {
        bar.innerHTML = `${hand}<span class="step">2</span><div class="msg">Place your tile — tap a <b>+</b> space<small>It must touch ${G.shared ? 'the shared' : 'your'} reserve</small></div><div class="btns">${restart}</div>`;
      } else {
        const board = p.board;
        const nb = SV.withTile(board, ui.pending.k, G.ts.tile, ui.pending.rot);
        const changes = G.ts.tile.habitats.map((h) => {
          const a = SV.largestCorridor(board, h).size, b = SV.largestCorridor(nb, h).size;
          return `<span style="color:${HABITATS[h].color}">${HABITATS[h].name}</span> ${a}→<b>${b}</b>`;
        }).join(' · ');
        const rotBtns = SV.isReserve(G.ts.tile) ? '' : `<button class="icon-btn" id="ab-rl" title="Rotate (Q)">⟲</button><button class="icon-btn" id="ab-rr" title="Rotate (E)">⟳</button>`;
        bar.innerHTML = `${hand}<span class="step">2</span><div class="msg">${changes}<small>${SV.isReserve(G.ts.tile) ? 'Reserve tile' : 'Tap the tile to rotate'}<span class="kbd"> · Q/E rotate · Enter place</span></small></div>
          <div class="btns">${rotBtns}<button class="btn small primary" id="ab-place">✓ Place</button><button class="btn small ghost" id="ab-cancel-tile">✕</button></div>`;
      }
    } else if (G.phase === 'chase') {
      const pred = p.board[G.ts.settled].token;
      bar.innerHTML = `<span class="step">!</span><div class="msg">${SV.iconSVG(pred)} Predator’s Chase — ${ui.chaseFrom ? 'tap a glowing tile to send it there' : 'tap a rival animal next to your ' + ANIMALS[pred].name.toLowerCase()}<small>Optional · it stays theirs, but leaves its herd</small></div><div class="btns"><button class="btn small primary" id="ab-skipchase">Skip</button>${restart}</div>`;
    } else if (G.phase === 'token') {
      const a = G.ts.token;
      const spots = SV.tokenSpots(p.board, a);
      const icon = SV.iconSVG(a);
      bar.innerHTML = spots.length
        ? `<span class="step">3</span><div class="msg">Place the ${icon} ${ANIMALS[a].name} on a glowing tile<small>Reserve tiles (🛡) give a Ranger badge</small></div><div class="btns"><button class="btn small ghost" id="ab-discard">Release it</button>${restart}</div>`
        : `<span class="step">3</span><div class="msg">No home for the ${icon} ${ANIMALS[a].name}<small>Release it back to the wild</small></div><div class="btns"><button class="btn small primary" id="ab-discard">Release it</button>${restart}</div>`;
    }
  }
  $('#action-bar').addEventListener('click', (e) => {
    const id = e.target.closest('button') && e.target.closest('button').id;
    if (!id) return;
    if (id === 'ab-results') return showResults();
    if (id === 'back-mine2') { ui.view = G.current; fit(); render(); return; }
    if (!isMyTurn()) return;
    if (id === 'ab-cancel') setMode(null);
    else if (id === 'ab-cull') {
      if (SV.badgeCull(G, Array.from(ui.cull))) { Sound.play('wipe'); toast(`${shieldSVG()} Ranger badge spent — new animals arrive`); }
      ui.mode = null; ui.cull = new Set(); save(); render();
    } else if (id === 'ab-rl') rotate(-1);
    else if (id === 'ab-rr') rotate(1);
    else if (id === 'ab-place') confirmTile();
    else if (id === 'ab-cancel-tile') { ui.pending = null; render(); }
    else if (id === 'ab-discard') doDiscard();
    else if (id === 'ab-skipchase') skipChaseUi();
    else if (id === 'ab-restart') { SV.restartTurn(G); ui.pending = null; ui.last = {}; ui.mode = null; ui.chaseFrom = null; Sound.play('rotate'); render(); }
  });

  document.addEventListener('keydown', (e) => {
    if (!$('#screen-game').classList.contains('active')) return;
    if (!$('#modal').hidden) { if (e.key === 'Escape') closeModal(); return; }
    if (e.target.tagName === 'INPUT') return;
    if (!isMyTurn()) return;
    const k = e.key.toLowerCase();
    if (G.phase === 'choose' && !ui.mode && '1234'.includes(k) && k) { const i = +k - 1; if (G.market[i] && G.market[i].tile) doChoose(i, i); }
    else if (G.phase === 'tile' && ui.pending) {
      if (k === 'q' || k === 'arrowleft') rotate(-1);
      else if (k === 'e' || k === 'arrowright' || k === 'r') rotate(1);
      else if (k === 'enter' || k === ' ') { e.preventDefault(); confirmTile(); }
      else if (k === 'escape') { ui.pending = null; render(); }
    } else if (k === 'escape' && ui.mode) setMode(null);
  });

  // ---------------------------------------------------------------- side panel
  function renderSide() {
    const i = ui.view, p = G.players[i];
    const { s, total, seasons, sights } = liveScore(i);
    $('#side-sub').textContent = p.name;
    $('#score-total').innerHTML = `<div><div class="big">${total}</div></div>
      <div class="parts">Wildlife ${s.animalTotal} · Habitats ${s.habitatTotal}<br>Seasons ${seasons} · Sightings ${sights}<br>Badges ${p.badges}<br><i>+ corridor bonuses at the end</i></div>`;
    const prev = ui.prevPts[i] || {};
    const now = {};
    $('#cards-list').innerHTML = `<h4>Wildlife cards · <span class="hov">hover</span><span class="tap">tap</span> to inspect</h4>` + ANIMAL_KEYS.map((a) => {
      const v = G.cards[a], c = CARDS[a][v], pts = s.animals[a].points;
      now[a] = pts;
      const bump = prev[a] != null && prev[a] !== pts ? ' bump' : '';
      return `<div class="wcard" data-a="${a}">${SV.tokenSVG(a)}<div><div class="nm">${c.name}<em>${ANIMALS[a].name} ${v}</em></div><div class="ds">${c.text}</div>
        <div class="tbl">${c.table.map((t) => `<span>${t[0]} → <b>${t[1]}</b></span>`).join('')}</div></div><div class="pts${bump}">${pts}</div></div>`;
    }).join('');
    $('#habitats-list').innerHTML = `<h4>Largest corridors · 1 pt per tile${G.shared ? ' you laid' : ''}</h4>` + HAB_KEYS.map((h) => {
      const size = s.habitats[h].size;
      const of = G.shared ? `<small> /${s.habitats[h].total}</small>` : '';
      now[h] = size;
      const bump = prev[h] != null && prev[h] !== size ? ' bump' : '';
      return `<div class="hrow" data-h="${h}"><svg class="sw" viewBox="0 0 26 26"><rect width="26" height="26" fill="url(#hab-${h})"/></svg><div class="nm">${HABITATS[h].name}</div><div class="pts${bump}">${size}${of}</div></div>`;
    }).join('');
    ui.prevPts[i] = now;
    // sightings (public race goals)
    const solo = G.players.length === 1;
    $('#sightings-list').innerHTML = `<h4>Sightings · first to spot ${G.shared ? `it +${SV.SHARED_SIGHT} — then it’s gone` : solo ? `by turn ${SV.SIGHT_REWARD.soloBy}: +${SV.SIGHT_REWARD.soloFast}, later +${SV.SIGHT_REWARD.soloSlow}` : `+${SV.SIGHT_REWARD.first}, later +${SV.SIGHT_REWARD.later}`}</h4>` +
      (G.sightings || []).map((sk) => {
        const S = SV.SIGHTINGS[sk], list = G.claims[sk] || [];
        const mineDone = G.shared ? list.length > 0 : list.some((c) => c.p === i);
        const dots = list.map((c) => `<span class="cl" style="background:${G.players[c.p].color}" title="${esc(G.players[c.p].name)}"></span>`).join('');
        const prog = Math.min(S.need, S.progress(p.board));
        let rival = '';
        if (!solo && !mineDone && !G.shared) {
          let bi = -1, bv = -1;
          G.players.forEach((op, j) => { if (j !== i && !list.some((c) => c.p === j)) { const v = S.progress(op.board); if (v > bv) { bv = v; bi = j; } } });
          if (bi >= 0) rival = `<span class="rv" style="color:${G.players[bi].color}">${esc(G.players[bi].name)} ${Math.min(bv, S.need)}/${S.need}</span>`;
        }
        return `<div class="sight${mineDone ? ' done' : ''}"><div class="si">${mineDone ? '✓' : binoSVG()}</div><div><div class="nm">${S.name}</div><div class="ds">${S.text}</div>
          <div class="bar"><i style="width:${(100 * prog / S.need).toFixed(0)}%"></i></div><div class="pg">${mineDone ? (G.shared ? `Spotted by ${esc(G.players[list[0].p].name)}` : 'Spotted!') : `${prog}/${S.need}`} ${rival}</div></div><div class="cls">${dots}</div></div>`;
      }).join('');
    // seasons
    const si = Math.min(3, Math.floor(Math.min(p.turns, G.turnsPerPlayer - 1) / SV.SEASON_LEN));
    const sh = G.seasons[si];
    const left = SV.SEASON_LEN - (p.turns % SV.SEASON_LEN);
    const sv = SV.seasonValue(p.board, sh, own(i)).pts;
    $('#season-box').innerHTML = `<h4>Season ${si + 1} of 4</h4>
      <div class="season" data-h="${sh}"><div class="sic">${seasonSVG(sh)}</div><div><div class="nm">${SV.SEASONS[sh].name} · <span style="color:${HABITATS[sh].color}">${HABITATS[sh].name}</span></div>
      <div class="ds">At season's end score 1 per ${G.shared ? 'animal of yours' : 'animal'} in ${G.shared ? 'the' : 'your'} largest ${HABITATS[sh].name} corridor. ${G.finished || p.turns >= G.turnsPerPlayer ? 'All seasons complete.' : `Ends in <b>${left}</b> turn${left === 1 ? '' : 's'}.`}</div>
      <div class="track">${G.seasons.map((h, j) => `<span class="${j < si ? 'past' : j === si ? 'now' : ''}" title="${SV.SEASONS[h].name}: ${HABITATS[h].name}${p.seasonPts && p.seasonPts[j] != null ? ' — scored ' + p.seasonPts[j] : ''}"><svg viewBox="0 0 26 26"><rect width="26" height="26" rx="13" fill="url(#hab-${h})"/></svg>${p.seasonPts && p.seasonPts[j] != null ? `<b>${p.seasonPts[j]}</b>` : ''}</span>`).join('')}</div></div>
      <div class="pts">${sv}</div></div>`;
    // facts rotate per turn
    const pool = ANIMAL_KEYS.map((a) => ['🐾 ' + ANIMALS[a].name, ANIMALS[a].fact]).concat(HAB_KEYS.map((h) => ['🌿 ' + HABITATS[h].name, HABITATS[h].fact]));
    const turnNo = G.players.reduce((t, x) => t + x.turns, 0);
    const f = pool[(turnNo + G.seed) % pool.length];
    $('#fact').innerHTML = `<b>Field note · ${f[0]}</b>${f[1]}`;
  }
  const sideEl = $('#side-panel');
  sideEl.addEventListener('mouseover', (e) => {
    const c = e.target.closest('[data-a],[data-h]');
    const nh = c ? (c.dataset.a ? { a: c.dataset.a } : { h: c.dataset.h }) : null;
    if (JSON.stringify(nh) === JSON.stringify(ui.hl)) return;
    ui.hl = nh; renderBoard();
  });
  sideEl.addEventListener('mouseleave', () => { if (ui.hl) { ui.hl = null; renderBoard(); } });
  sideEl.addEventListener('click', (e) => {
    const c = e.target.closest('[data-a],[data-h]');
    if (!c) return;
    const nh = c.dataset.a ? { a: c.dataset.a } : { h: c.dataset.h };
    const drawer = sideEl.classList.contains('open');
    ui.hl = !drawer && JSON.stringify(nh) === JSON.stringify(ui.hl) ? null : nh;
    if (drawer) { sideEl.classList.remove('open'); syncSideToggle(); }
    renderBoard();
  });
  function syncSideToggle() { $('#side-toggle').innerHTML = sideEl.classList.contains('open') ? '✕' : ICON_BTN.book; }

  // ================================================================ rules / menu / results
  function showRules() {
    const dual = { habitats: ['savanna', 'wetland'], animals: ['lion', 'buffalo'], rot: 0 };
    const res = { habitats: ['fynbos'], animals: ['rhino'], rot: 0 };
    const cardRows = ANIMAL_KEYS.map((a) => `<li><b>${SV.iconSVG(a)} ${ANIMALS[a].name}</b> — ${['A', 'B', 'C'].map((v) => `<i>${v}: ${CARDS[a][v].name}</i> — ${CARDS[a][v].text}`).join(' ')}</li>`).join('');
    modal(`<h2>How to play Bushveld</h2>
      <p>You are a ranger building a private game reserve. Over <b>20 turns</b> you add landscape tiles and settle animals on them. Score points for the wildlife patterns on the five <b>Wildlife cards</b> and for your biggest connected <b>habitat corridors</b>.</p>
      <div class="hab-chips">${HAB_KEYS.map((h) => `<span class="hab-chip"><i style="background:${HABITATS[h].color}"></i>${HABITATS[h].name}</span>`).join('')}</div>
      <h3>Your turn</h3>
      <ol>
        <li><b>Draft.</b> Take one tile + animal pair from the Waterhole.</li>
        <li><b>Place the tile</b> next to your reserve. Rotate it so habitats line up — matching edges glow green.</li>
        <li><b>Place the animal</b> on any empty tile showing that animal's icon — or release it back into the bag.</li>
      </ol>
      <div class="rules-tiles">
        <figure>${SV.tileSVG(dual)}<figcaption>Dual tile: two habitats, a choice of animals</figcaption></figure>
        <figure>${SV.tileSVG(res)}<figcaption>Reserve tile (🛡): one habitat, one animal</figcaption></figure>
        <figure>${SV.tileSVG(Object.assign({}, res, { token: 'rhino' }))}<figcaption>Settling a Reserve earns a Ranger badge</figcaption></figure>
      </div>
      <h3>Crowding at the waterhole</h3>
      <p>If all four animals on offer match, they are replaced automatically. If three match, you may replace those three for free once at the start of your turn.</p>
      <h3>Ranger badges</h3>
      <p>Earn one each time you place an animal on a Reserve tile. Spend one to <b>take any tile with any animal</b>, to <b>replace any number of animals</b> at the waterhole, or to <b>move one of your animals</b> to another tile that accepts it. Unspent badges are worth 1 point each.</p>
      <h3>Seasons</h3>
      <p>The safari runs through four seasons of 5 turns — Summer Rains, Autumn Migration, Dry Winter and Spring Bloom. Each favours one habitat (shown in the Field Guide). When a season ends, you score <b>1 point per animal standing in your largest corridor of that habitat</b>. Plan ahead: the next season's habitat is visible on the season track.</p>
      <h3>Sightings</h3>
      <p>Three public goals are drawn each game. The first ranger to achieve one scores +${SV.SIGHT_REWARD.first} (everyone who gets it that same round too); later rangers score +${SV.SIGHT_REWARD.later}. Solo: +${SV.SIGHT_REWARD.soloFast} by turn ${SV.SIGHT_REWARD.soloBy}, +${SV.SIGHT_REWARD.soloSlow} after. Point previews show a binocular bonus when a placement would complete one.</p>
      <h3>Scoring</h3>
      <ul>
        <li><b>Wildlife cards</b> — each species scores by its card (A or B, chosen at setup). Hover a card during play to see exactly which animals are scoring.</li>
        <li><b>Habitat corridors</b> — for each habitat, your single largest group of connected tiles scores 1 point per tile. Tiles connect when the touching edges share a habitat.</li>
        <li><b>Corridor bonus</b> — with 2 players, the largest corridor of each habitat earns +3 (tie +2 each). With 3–4 players: +4 for largest, +2 for second (tie for largest: +3 each). Solo: +2 for every corridor of 6+ tiles.</li>
        <li><b>Seasons &amp; Sightings</b> — as above.</li>
        <li><b>Ranger badges</b> — 1 point each.</li>
      </ul>
      <h3>Shared reserve mode (2–4 rangers)</h3>
      <p>Everyone builds <b>one reserve together</b>. Tiles carry a small flag and animals a coloured collar showing who placed them.</p>
      <ul>
        <li><b>Open range</b> — lay your tile anywhere touching the reserve, and settle your animal on any empty tile that shows it, even one a rival laid.</li>
        <li><b>Shared herds</b> — wildlife cards look at <i>all</i> animals. Each scoring group pays its <b>herd leader</b> (most animals in it, ties all lead) in full; everyone else with an animal in it scores half, rounded down. Single-animal patterns pay the animal’s owner, but count every neighbour. <i>Sanctuary</i> counts your own lone rhinos; <i>Matriarch Herd</i> scores the largest herd you have an elephant in.</li>
        <li><b>Corridors</b> — each habitat’s largest corridor pays 1 point per tile you laid in it, and the corridor bonus goes to whoever laid the most tiles in it.</li>
        <li><b>Predator’s Chase</b> — when you settle a lion or leopard you may chase one rival animal next to it (not a lion or leopard) to an empty tile within 2 spaces that accepts it. It stays theirs, but it leaves its herd.</li>
        <li><b>Ranger Move</b> — a badge can move <i>any</i> animal, yours or a rival’s.</li>
        <li><b>Seasons</b> — you score 1 per animal of yours in the season’s largest corridor. <b>Sightings</b> pay +${SV.SHARED_SIGHT} to the first ranger to complete them, then close.</li>
      </ul>
      <h3>The wildlife cards</h3>
      <ul>${cardRows}</ul>
      <h3>Solo ranks</h3>
      <p>${SV.SOLO_RANKS.map((r) => `${r[1]} (${r[0]}+)`).join(' · ')}</p>
      <div class="row"><button class="btn primary" data-act="close">Got it</button></div>`);
  }
  function showMenu() {
    modal(`<h2>Camp</h2><p>Your game is saved automatically after every turn.</p>
      <div class="menu-list">
        <button class="btn primary" data-act="close">Back to the bush</button>
        <button class="btn" id="m-rules">How to play</button>
        <label class="check"><input type="checkbox" id="m-hints" ${ui.opts.hints ? 'checked' : ''}> Show point previews when placing animals</label>
        <label class="check"><input type="checkbox" id="m-fast" ${ui.opts.fast ? 'checked' : ''}> Fast bots</label>
        <label class="check"><input type="checkbox" id="m-watch" ${ui.opts.watch ? 'checked' : ''}> Watch bots play on their own boards</label>
        <label class="check"><input type="checkbox" id="m-sound" ${Sound.enabled ? 'checked' : ''}> Sound &amp; ambience</label>
        <button class="btn ghost" id="m-coach">Replay the tutorial tips</button>
        <button class="btn" id="m-new">New safari</button>
        <button class="btn ghost" id="m-home">Save &amp; return to title</button>
      </div>`);
  }
  $('#modal-card').addEventListener('change', (e) => {
    if (e.target.id === 'm-hints') { ui.opts.hints = e.target.checked; if (G) { G.opts = ui.opts; save(); render(); } }
    if (e.target.id === 'm-sound') { if (Sound.enabled !== e.target.checked) Sound.toggle(); $('#btn-sound').textContent = Sound.enabled ? '🔊' : '🔈'; }
    if (e.target.id === 'm-watch') { ui.opts.watch = e.target.checked; if (G) { G.opts = ui.opts; save(); } }
    if (e.target.id === 'm-fast') { ui.opts.fast = e.target.checked; if (G) { G.opts = ui.opts; save(); } }
  });
  $('#modal-card').addEventListener('click', (e) => {
    const id = e.target.id;
    if (id === 'm-rules') showRules();
    else if (id === 'm-coach') { closeModal(); store.del(COACH_KEY); ui.coach = { step: 0, off: false }; coachTick(); }
    else if (id === 'r-close') closeModal();
    else if (id === 'm-new') { closeModal(); ui.botToken++; resetUi(); ui.setup = store.get(SETUP_KEY, null) || defaultSetup(); renderSetup(); show('screen-setup'); }
    else if (id === 'm-home') { closeModal(); ui.botToken++; save(); resetUi(); show('screen-title'); }
    else if (id === 'r-again') { closeModal(); ui.botToken++; ui.busy = false; startGame(lastSetupFromGame()); }
    else if (id === 'r-new') { closeModal(); ui.setup = store.get(SETUP_KEY, null) || defaultSetup(); renderSetup(); show('screen-setup'); }
    else if (id === 'r-boards') closeModal();
  });
  function lastSetupFromGame() {
    return { players: G.players.map((p) => ({ name: p.name, type: p.type, level: p.level })), cards: G.cards, fast: ui.opts.fast, hints: ui.opts.hints, shared: !!G.shared };
  }

  function confetti() {
    for (let i = 0; i < 40; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.innerHTML = i % 3 === 2 ? `<svg viewBox="0 0 20 20" class="ic"><path d="M10 18 C4 15 3 6 7.5 3 L10 9 L12.5 3 C17 6 16 15 10 18Z" fill="#e48fb3"/></svg>` : SV.iconSVG(ANIMAL_KEYS[i % 5]);
      c.style.left = Math.random() * 100 + 'vw';
      c.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      c.style.animationDelay = Math.random() * 1.2 + 's';
      c.style.fontSize = 16 + Math.random() * 18 + 'px';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 6500);
    }
  }

  const RES_A = ['Marula', 'Leadwood', 'Tamboti', 'Baobab', 'Fever Tree', 'Kiepersol', 'Umhlaba', 'Sabie', 'Kudu', 'Klipspringer', 'Ndlovu', 'Ingwe', 'Ubuntu', 'Thorn', 'Sunbird'];
  const RES_B = ['Creek', 'Ridge', 'Pan', 'Kloof', 'Drift', 'Vlei', 'Koppie', 'Hollow', 'Plains', 'Springs'];
  function reserveName(seed, i) { return `${RES_A[(seed + i * 7) % RES_A.length]} ${RES_B[Math.floor(seed / 7 + i * 3) % RES_B.length]} Reserve`; }

  function countUp(el, to, ms) {
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function showResults() {
    const first = !ui.resultsShown;
    ui.resultsShown = true;
    const fs = SV.finalScores(G);
    const n = G.players.length;
    const best = Math.max(...fs.map((f) => f.grand));
    const winners = fs.map((f, i) => (f.grand === best ? i : -1)).filter((i) => i >= 0);
    const winTie = winners.length > 1 ? (() => { const mb = Math.max(...winners.map((i) => fs[i].badges)); return winners.filter((i) => fs[i].badges === mb); })() : winners;
    const head = (() => {
      if (n === 1) {
        const rank = SV.soloRank(best);
        const prevBest = store.get(BEST_KEY, null);
        if (first && (!prevBest || best > prevBest.score)) { store.set(BEST_KEY, { score: best, title: rank.title }); ui.newBest = true; }
        return `<div class="results-head"><div class="permit">
            <div class="pm-top">Conservation Permit · Bushveld Parks Board</div>
            <div class="pm-name">${reserveName(G.seed, 0)}</div>
            <div class="pm-score"><span class="count" data-to="${best}">0</span><small>points</small></div>
            <div class="stamp">${rank.title}</div>
          </div>
          <p>${rank.blurb}${ui.newBest ? ' <b>New personal best!</b>' : ''}${rank.next ? ` <br><small>${rank.next[0] - best} more for <b>${rank.next[1]}</b>.</small>` : ''}</p>
          <div class="rank-ladder">${SV.SOLO_RANKS.map((r, i) => `<span class="${i <= rank.index ? 'got' : ''}">${r[1]} <i>${r[0]}+</i></span>`).join('')}</div></div>`;
      }
      const names = winTie.map((i) => esc(G.players[i].name)).join(' & ');
      const humanWon = winTie.some((i) => G.players[i].type === 'human');
      return `<div class="results-head"><div class="permit win">
          <div class="pm-top">Champion of the safari</div>
          <div class="pm-name">${names}</div>
          <div class="pm-score"><span class="count" data-to="${best}">0</span><small>points</small></div>
          <div class="stamp">${humanWon ? 'Head Ranger' : 'Gone bush!'}</div>
        </div>
        <p>${winners.length > 1 && winTie.length === 1 ? 'Tied on points — won on Ranger badges.' : G.shared ? `${esc(reserveName(G.seed, 0))} thrives — and ${names} led the herds.` : `${esc(reserveName(G.seed, winTie[0]))} is the finest reserve in the land.`}</p></div>`;
    })();
    const col = (fn, cls) => fs.map((f, i) => `<td class="${cls ? cls(f, i) : ''}">${fn(f, i)}</td>`).join('');
    const maxOf = (fn) => Math.max(...fs.map(fn));
    const winCls = (fn) => (f) => (n > 1 && fn(f) === maxOf(fn) && fn(f) > 0 ? 'win' : '');
    let rows = '';
    ANIMAL_KEYS.forEach((a) => { const fn = (f) => f.animals[a].points; rows += `<tr><td>${SV.iconSVG(a)} ${CARDS[a][G.cards[a]].name}</td>${col(fn, winCls(fn))}</tr>`; });
    rows += `<tr class="sub"><td>Wildlife</td>${col((f) => f.animalTotal)}</tr>`;
    HAB_KEYS.forEach((h) => { const fn = (f) => f.habitats[h].size; rows += `<tr><td><svg class="ic" viewBox="0 0 26 26"><rect width="26" height="26" rx="6" fill="url(#hab-${h})"/></svg> ${HABITATS[h].name}</td>${col((f) => fn(f) + (f.bonuses[h] ? ` <small style="color:var(--good)">+${f.bonuses[h]}</small>` : ''), winCls(fn))}</tr>`; });
    rows += `<tr class="sub"><td>Habitats + bonus</td>${col((f) => f.habitatTotal + f.bonusTotal)}</tr>`;
    rows += `<tr><td>${binoSVG()} Sightings</td>${col((f) => f.sightTotal || '–', winCls((f) => f.sightTotal))}</tr>`;
    rows += `<tr><td>Seasons</td>${col((f) => f.seasonTotal, winCls((f) => f.seasonTotal))}</tr>`;
    rows += `<tr><td>${shieldSVG('ic')} Ranger badges</td>${col((f) => f.badges)}</tr>`;
    rows += `<tr class="sum"><td>Total</td>${col((f) => f.grand)}</tr>`;
    $('#modal').dataset.locked = '1';
    modal(`${head}
      <div class="table-wrap"><table class="results"><thead><tr><th></th>${G.players.map((p) => `<th style="color:${p.color}">${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
      <div class="row"><button class="btn ghost" id="r-close">View reserves</button><button class="btn" id="r-new">New setup</button><button class="btn primary" id="r-again">Play again</button></div>`);
    $$('table.results tbody tr').forEach((tr, i) => { tr.classList.add('reveal'); tr.style.animationDelay = 0.4 + i * 0.08 + 's'; });
    $$('.count').forEach((el) => countUp(el, +el.dataset.to, first ? 1800 : 1));
    if (first) {
      Sound.play('end');
      if (n === 1 ? best >= 95 : winTie.some((i) => G.players[i].type === 'human')) setTimeout(confetti, 1500);
      setTimeout(() => Sound.play('stamp'), 1700);
    } else $$('.stamp').forEach((el) => (el.style.animation = 'none'));
    store.del(SAVE_KEY);
  }

  // ================================================================ coach marks (first game)
  const COACH_KEY = 'bushveld.coached.v2';
  ui.coach = { step: (() => { const v = store.get(COACH_KEY, 0); return v === true ? 99 : +v || 0; })() };
  const saveCoach = () => store.set(COACH_KEY, ui.coach.step >= COACH.length ? true : ui.coach.step);
  const COACH = [
    { when: () => G.phase === 'choose' && !ui.mode, target: '#market', side: 'right',
      text: '<b>1 · Draft.</b> Each turn take one landscape tile <i>and</i> the animal beside it from the Waterhole. Tap a pair.' },
    { when: () => G.phase === 'tile' && !ui.pending, target: '#board-wrap', side: 'center',
      text: '<b>2 · Explore.</b> Tap a <b>+</b> space to lay your tile beside your reserve.' },
    { when: () => G.phase === 'tile' && ui.pending, target: '#action-bar', side: 'top',
      text: '<b>Rotate to connect.</b> Green edges join habitats into corridors — your biggest corridor of each habitat scores 1 per tile. Tap the tile to spin it, then <b>Place</b>.' },
    { when: () => G.phase === 'token', target: '#action-bar', side: 'top',
      text: '<b>3 · Settle.</b> Glowing tiles can take this animal; the bubbles preview the points. 🛡 Reserve tiles also give a Ranger badge.' },
    { when: () => G.phase === 'choose', target: '#cards-list', side: 'left', mobileTarget: '#side-toggle',
      text: '<b>Score patterns.</b> Each species scores by its card. Hover or tap a card to see exactly which animals score. Race for the <b>Sightings</b> too!' },
    { when: () => G.phase === 'choose', target: '#season-chip', side: 'below',
      text: '<b>Seasons.</b> Every 5 turns a season ends and you score 1 point per animal in your largest corridor of its habitat. The dashed outline on your board shows that corridor; previews show the season gain.' },
    { when: () => G.phase === 'choose', target: '.ranger', side: 'right',
      text: '<b>Ranger badges</b> buy flexibility: take any tile with any animal, refresh the Waterhole, or move an animal. Have a great safari!' },
  ];
  function coachTick() {
    const el = $('#coach');
    $$('.coach-target').forEach((x) => x.classList.remove('coach-target'));
    if (!G || ui.coach.step >= COACH.length || G.finished || cur().type !== 'human' || ui.view !== G.current || !$('#screen-game').classList.contains('active')) { el.hidden = true; return; }
    const st = COACH[ui.coach.step];
    if (!st.when()) { el.hidden = true; return; }
    const narrow = window.innerWidth <= 1100;
    const tgt = $(narrow && st.mobileTarget ? st.mobileTarget : st.target);
    if (!tgt) { el.hidden = true; return; }
    tgt.classList.add('coach-target');
    el.innerHTML = `<div>${st.text}</div><div class="cb"><button class="btn small ghost" id="coach-skip">Skip tips</button><button class="btn small primary" id="coach-ok">${ui.coach.step === COACH.length - 1 ? 'Done' : 'Got it'}</button></div>`;
    el.hidden = false;
    const r = tgt.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    const cw = Math.min(320, W - 24);
    el.style.width = cw + 'px';
    const ch = el.offsetHeight;
    let side = st.side;
    if (narrow) side = (r.top + r.height / 2) > H / 2 ? 'top' : 'below';
    let x, y;
    if (narrow && side === 'top' && st.target === '#action-bar') { x = 12; y = 64; side = 'free'; }
    if (side === 'free') { /* already placed at the top edge, clear of the board centre */ }
    else if (side === 'below') { x = r.left + r.width / 2 - cw / 2; y = r.bottom + 12; }
    else if (side === 'right') { x = r.right + 14; y = r.top + 20; }
    else if (side === 'left') { x = r.left - cw - 14; y = r.top + 20; }
    else if (side === 'top') { x = r.left + r.width / 2 - cw / 2; y = r.top - ch - 14; }
    else { x = r.left + r.width / 2 - cw / 2; y = r.top + 70; }
    el.style.left = Math.max(12, Math.min(W - cw - 12, x)) + 'px';
    el.style.top = Math.max(64, Math.min(H - ch - 12, y)) + 'px';
  }
  $('#coach').addEventListener('click', (e) => {
    if (e.target.id === 'coach-skip') { ui.coach.step = 99; saveCoach(); }
    else if (e.target.id === 'coach-ok') { ui.coach.step++; saveCoach(); }
    else return;
    coachTick();
  });
  // advance automatically when the player does what a step describes
  const baseRender = render;
  render = function () { baseRender(); autoCoach(); };
  function autoCoach() {
    if (!G || ui.coach.step >= COACH.length) return coachTick();
    const st = ui.coach.step;
    if ((st === 0 && G.phase !== 'choose') || (st === 1 && (ui.pending || G.phase !== 'tile')) || (st === 2 && G.phase === 'token') ||
      (st === 3 && G.phase === 'choose' && cur().turns > 0)) ui.coach.step++;
    if (ui.coach.step !== st) saveCoach();
    coachTick();
  }

  // ================================================================ misc
  let rt = null;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (G && $('#screen-game').classList.contains('active')) { fit(); renderBoard(); } }, 120); });

  refreshTitle();
  $('#btn-pick').innerHTML = ICON_BTN.pick + ' Any pair';
  $('#btn-cull').innerHTML = ICON_BTN.cull + ' Refresh';
  $('#btn-move').innerHTML = ICON_BTN.move + ' Move';
  syncSideToggle();
  document.addEventListener('visibilitychange', () => Sound.ambience(!document.hidden && $('#screen-game').classList.contains('active')));
  if (window.matchMedia && window.matchMedia('(hover: none)').matches) document.body.classList.add('touch');
  // debug hook for automated testing
  window.__bushveld = { get game() { return G; }, ui, render, startGame, showResults };
})();
