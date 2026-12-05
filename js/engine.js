/* Bushveld — game state, turn flow, market and bots. Pure logic (no DOM). */
(function (root) {
  'use strict';
  const SV = root.SV || require('./core.js');
  const { nextRand, shuffle, ANIMAL_KEYS, HAB_KEYS, key, parseKey, neighborKeys, edgeHabitat, isReserve,
    buildBox, startClusters, scoreBoard, DIRS } = SV;

  const TURNS = 20;
  const PLAYER_COLORS = ['#e8642c', '#2f9e8f', '#7b5cd6', '#d1405b'];

  function createGame(opts) {
    const seed = (opts.seed != null ? opts.seed : Math.floor(Math.random() * 2147483647)) >>> 0;
    const g = {
      version: 2, seed, rs: seed, cards: Object.assign({}, opts.cards),
      players: [], tileBag: [], tokenBag: [], market: [], current: 0,
      turnsPerPlayer: opts.turns || TURNS, phase: 'choose', ts: null, log: [], finished: false,
      firstSeen: {}, events: [], claims: {},
    };
    const n = opts.players.length;
    g.tileBag = shuffle(buildBox(), g).slice(0, n * g.turnsPerPlayer + 3);
    ANIMAL_KEYS.forEach((a) => { for (let i = 0; i < 20; i++) g.tokenBag.push(a); });
    shuffle(g.tokenBag, g);
    g.seasons = shuffle(HAB_KEYS.slice(), g).slice(0, 4).sort((a, b) => SV.SEASON_ORDER.indexOf(a) - SV.SEASON_ORDER.indexOf(b));
    g.sightings = SV.chooseSightings(g);
    g.sightings.forEach((k) => (g.claims[k] = []));
    const clusters = shuffle(startClusters(), g);
    g.shared = !!opts.shared && n > 1;
    if (g.shared) {
      // One reserve for everybody: one starting landscape, two for 3–4 players. Start tiles belong to no one.
      g.board = {};
      const offs = n > 2 ? [[0, 0], [2, -1]] : [[0, 0]];
      offs.forEach((o, ci) => clusters[ci].forEach((c) => (g.board[key(c.q + o[0], c.r + o[1])] = Object.assign({}, c.tile, { token: null, by: -1, tb: null }))));
    }
    g.players = opts.players.map((p, i) => {
      let board = g.board;
      if (!g.shared) {
        board = {};
        clusters[i].forEach((c) => (board[key(c.q, c.r)] = Object.assign({}, c.tile, { token: null })));
      }
      return { name: p.name || 'Player ' + (i + 1), type: p.type || 'human', level: p.level || 'normal',
        color: PLAYER_COLORS[i % 4], board, badges: 0, turns: 0, seasonPts: [] };
    });
    for (let i = 0; i < 4; i++) g.market.push({ tile: g.tileBag.pop(), token: g.tokenBag.pop() });
    resolveAutoOverpop(g);
    startTurn(g);
    return g;
  }

  /** Shared reserve: every player's board is the one game board (JSON copies must be re-linked). */
  function linkShared(g) {
    if (g && g.shared && g.board) g.players.forEach((p) => (p.board = g.board));
    return g;
  }
  // Bot evaluations are whole numbers in thousandths of a point ("milli-points"), never fractions,
  // so the Vircon32 port (rom/src/rules) reproduces every bot decision exactly.
  const M = 1000;
  /** Score of board b for player i, used by the bots (milli-points): in a shared reserve, own points minus a share of the best rival's. */
  function evalFor(g, b, i) {
    if (!g.shared) return scoreBoard(b, g.cards).total * M;
    const all = SV.scoreSharedAll(b, g.cards, g.players.length);
    let rival = 0;
    all.forEach((x, j) => { if (j !== i && x.total > rival) rival = x.total; });
    return all[i].total * M - 450 * rival;
  }

  // ---------------------------------------------------------------- Market helpers
  function drawToken(g) {
    if (!g.tokenBag.length) return null;
    return g.tokenBag.pop();
  }
  function returnTokens(g, list) {
    list.forEach((t) => t && g.tokenBag.push(t));
    shuffle(g.tokenBag, g);
  }
  /** Replace tokens at given market indices. Old ones are set aside until the new ones are drawn. */
  function replaceTokens(g, idxs) {
    const old = idxs.map((i) => g.market[i].token);
    idxs.forEach((i) => (g.market[i].token = drawToken(g)));
    returnTokens(g, old);
  }
  function marketCounts(g) {
    const c = {};
    g.market.forEach((m) => { if (m.token) c[m.token] = (c[m.token] || 0) + 1; });
    return c;
  }
  /** If all four tokens match, they're replaced automatically (repeat as needed). */
  function resolveAutoOverpop(g) {
    let guard = 0, happened = 0;
    while (guard++ < 30) {
      const c = marketCounts(g);
      const full = Object.keys(c).find((a) => c[a] === 4);
      if (!full) break;
      replaceTokens(g, [0, 1, 2, 3]);
      happened++;
    }
    if (happened) g.log.push({ type: 'auto-wipe', count: happened });
    return happened;
  }
  /** Returns animal key when exactly three market tokens match and the free wipe is still available. */
  function overpopAnimal(g) {
    if (g.phase !== 'choose' || g.ts.overpopUsed) return null;
    const c = marketCounts(g);
    return Object.keys(c).find((a) => c[a] === 3) || null;
  }
  function doOverpopWipe(g) {
    const a = overpopAnimal(g);
    if (!a) return false;
    replaceTokens(g, g.market.map((m, i) => (m.token === a ? i : -1)).filter((i) => i >= 0));
    g.ts.overpopUsed = true;
    resolveAutoOverpop(g);
    g.ts.snapshot = snapshot(g);
    return true;
  }
  function badgeCull(g, idxs) {
    const p = g.players[g.current];
    if (g.phase !== 'choose' || p.badges < 1 || !idxs.length) return false;
    p.badges--;
    replaceTokens(g, idxs);
    resolveAutoOverpop(g);
    g.ts.snapshot = snapshot(g);
    return true;
  }

  /** Ranger badge: move one of your animals to another empty tile that accepts it (no badge from the new tile). */
  function relocateSpots(board, from) {
    const a = board[from] && board[from].token;
    return a ? tokenSpots(board, a) : [];
  }
  function relocate(g, from, to) {
    const p = g.players[g.current];
    if (g.phase !== 'choose' || p.badges < 1) return false;
    if (!relocateSpots(p.board, from).includes(to)) return false;
    p.badges--;
    const owner = p.board[from].tb;
    p.board[to] = Object.assign({}, p.board[to], { token: p.board[from].token, tb: owner });
    p.board[from] = Object.assign({}, p.board[from], { token: null, tb: null });
    g.log.push({ type: 'relocate', player: g.current, from, to, owner });
    return true;
  }

  // ---------------------------------------------------------------- Turn flow
  function snapshot(g) {
    const s = Object.assign({}, g); delete s.ts;
    return JSON.stringify(s);
  }
  function startTurn(g) {
    g.phase = 'choose';
    g.ts = { overpopUsed: false, tile: null, token: null, tileIdx: -1, tokenIdx: -1, placedKey: null, badgePick: false };
    g.ts.snapshot = snapshot(g);
  }
  /** Restore the state from the start of this turn (or the last random reveal). */
  function restartTurn(g) {
    const ts = g.ts;
    const s = JSON.parse(ts.snapshot);
    Object.keys(g).forEach((k) => delete g[k]);
    Object.assign(g, s);
    linkShared(g);
    g.phase = 'choose';
    g.ts = { overpopUsed: ts.overpopUsed, tile: null, token: null, tileIdx: -1, tokenIdx: -1, placedKey: null, badgePick: false, snapshot: ts.snapshot };
  }
  function choose(g, tileIdx, tokenIdx) {
    if (g.phase !== 'choose') return false;
    const p = g.players[g.current];
    if (tokenIdx == null) tokenIdx = tileIdx;
    const mt = g.market[tileIdx], mk = g.market[tokenIdx];
    if (!mt || !mt.tile || !mk) return false;
    const badgePick = tileIdx !== tokenIdx;
    if (badgePick && p.badges < 1) return false;
    if (badgePick) p.badges--;
    Object.assign(g.ts, { tile: mt.tile, token: mk.token, tileIdx, tokenIdx, badgePick });
    mt.tile = null; mk.token = null;
    g.phase = 'tile';
    return true;
  }
  function openSpots(board) {
    const out = new Set();
    for (const k in board) for (const n of neighborKeys(k)) if (!board[n]) out.add(n);
    return Array.from(out);
  }
  function tokenSpots(board, animal) {
    if (!animal) return [];
    return Object.keys(board).filter((k) => !board[k].token && board[k].animals.includes(animal));
  }
  function placeTile(g, k, rot) {
    if (g.phase !== 'tile') return false;
    const p = g.players[g.current];
    if (p.board[k] || !neighborKeys(k).some((n) => p.board[n])) return false;
    p.board[k] = Object.assign({}, g.ts.tile, { rot: isReserve(g.ts.tile) ? 0 : ((rot % 6) + 6) % 6, token: null, by: g.current });
    g.ts.placedKey = k;
    g.phase = 'token';
    return true;
  }
  function placeToken(g, k) {
    if (g.phase !== 'token') return false;
    const p = g.players[g.current];
    const t = p.board[k];
    if (!t || t.token || !t.animals.includes(g.ts.token)) return false;
    t.token = g.ts.token;
    t.tb = g.current;
    let badge = false;
    if (isReserve(t)) { p.badges++; badge = true; }
    g.log.push({ type: 'turn', player: g.current, tile: g.ts.placedKey, token: k, animal: t.token, badge });
    g.ts.settled = k;
    if (chaseOptions(g).length) { g.phase = 'chase'; return { badge, chase: true }; }
    finishTurn(g);
    return { badge };
  }

  // ---------------------------------------------------------------- Predator's Chase (shared reserve)
  // Settle a lion or leopard and you may chase one rival prey animal next to it to another empty
  // tile within 2 spaces that accepts it. The animal keeps its owner.
  const PREDATORS = ['lion', 'leopard'];
  function chaseOptions(g) {
    if (!g.shared || !g.ts || !g.ts.settled) return [];
    const b = g.board, k = g.ts.settled;
    if (!b[k] || !PREDATORS.includes(b[k].token)) return [];
    const out = [];
    for (const n of neighborKeys(k)) {
      const t = b[n];
      if (!t || !t.token || PREDATORS.includes(t.token) || t.tb == null || t.tb === g.current || t.tb < 0) continue;
      const tos = tokenSpots(b, t.token).filter((x) => SV.hexDistance(x, n) <= 2);
      if (tos.length) out.push({ from: n, tos });
    }
    return out;
  }
  function doChase(g, from, to) {
    if (g.phase !== 'chase') return false;
    const opt = chaseOptions(g).find((o) => o.from === from);
    if (!opt || !opt.tos.includes(to)) return false;
    const b = g.board, owner = b[from].tb, animal = b[from].token;
    b[to] = Object.assign({}, b[to], { token: animal, tb: owner });
    b[from] = Object.assign({}, b[from], { token: null, tb: null });
    g.log.push({ type: 'chase', player: g.current, from, to, owner, animal });
    finishTurn(g, { type: 'chase', player: g.current, owner, animal, from, to });
    return true;
  }
  function skipChase(g) {
    if (g.phase !== 'chase') return false;
    finishTurn(g);
    return true;
  }
  function discardToken(g) {
    if (g.phase !== 'token') return false;
    returnTokens(g, [g.ts.token]);
    g.log.push({ type: 'turn', player: g.current, tile: g.ts.placedKey, token: null, animal: g.ts.token });
    finishTurn(g);
    return true;
  }
  function finishTurn(g, chased) {
    const p = g.players[g.current];
    g.events = chased ? [chased] : [];
    const pre = {};
    for (const sk of g.sightings || []) pre[sk] = SV.sightingValue(g, sk, g.current);
    p.turns++;
    if (g.seasons && p.turns % SV.SEASON_LEN === 0) {
      const si = p.turns / SV.SEASON_LEN - 1;
      const v = SV.seasonValue(p.board, g.seasons[si], g.shared ? g.current : null);
      p.seasonPts = p.seasonPts || [];
      p.seasonPts[si] = v.pts;
      g.events.push({ type: 'season', season: si, player: g.current, pts: v.pts, hab: g.seasons[si] });
    }
    for (const sk of g.sightings || []) {
      const list = g.claims[sk];
      if (g.shared ? list.length : list.some((c) => c.p === g.current)) continue;
      if (SV.SIGHTINGS[sk].check(p.board)) {
        const pts = pre[sk];
        list.push({ p: g.current, turn: p.turns, round: p.turns });
        g.events.push({ type: 'sighting', key: sk, player: g.current, pts });
      }
    }
    g.market.forEach((m) => {
      if (!m.tile) m.tile = g.tileBag.pop() || null;
      if (!m.token) m.token = drawToken(g);
    });
    resolveAutoOverpop(g);
    if (g.players.every((x) => x.turns >= g.turnsPerPlayer)) {
      g.finished = true; g.phase = 'over'; g.ts = { snapshot: null };
      return;
    }
    g.current = (g.current + 1) % g.players.length;
    startTurn(g);
  }

  // ---------------------------------------------------------------- Bots
  function matchingEdges(board, k, tile) {
    const [q, r] = parseKey(k);
    let m = 0, n = 0;
    for (let e = 0; e < 6; e++) {
      const nb = board[key(q + DIRS[e][0], r + DIRS[e][1])];
      if (!nb) continue;
      n++;
      if (edgeHabitat(tile, e) === edgeHabitat(nb, (e + 3) % 6)) m++;
    }
    return { m, n };
  }
  function habitatScore(board) {
    let s = 0;
    for (const h of HAB_KEYS) s += SV.largestCorridor(board, h).size;
    return s;
  }
  function withTile(board, k, tile, rot, owner) {
    const b = Object.assign({}, board);
    b[k] = Object.assign({}, tile, { rot, token: null, by: owner });
    return b;
  }
  function withToken(board, k, animal, owner) {
    const b = Object.assign({}, board);
    b[k] = Object.assign({}, b[k], { token: animal, tb: owner });
    return b;
  }
  function withMove(board, from, to) {
    const b = Object.assign({}, board);
    b[to] = Object.assign({}, b[to], { token: board[from].token, tb: board[from].tb });
    b[from] = Object.assign({}, b[from], { token: null, tb: null });
    return b;
  }
  /** Best (position, rotation) list for a tile ranked by corridors + edge harmony. */
  function rankPlacements(board, tile, limit) {
    const out = [];
    const rots = isReserve(tile) ? [0] : [0, 1, 2, 3, 4, 5];
    for (const k of openSpots(board)) {
      for (const rot of rots) {
        const t = Object.assign({}, tile, { rot });
        const b = withTile(board, k, tile, rot);
        const { m, n } = matchingEdges(board, k, t);
        const v = habitatScore(b) * M + 350 * m - 150 * (n - m) + 50 * n; // milli-points
        out.push({ k, rot, v });
      }
    }
    out.sort((a, b) => b.v - a.v);
    return out.slice(0, limit);
  }
  /** Milli-points; always a multiple of 60. */
  function openSlotValue(board) {
    let v = 0;
    for (const k in board) if (!board[k].token) v += 120 * board[k].animals.length + (isReserve(board[k]) ? 300 : 0);
    return v;
  }
  function potential(board, evalB, base, owner, cap) {
    let total = 0;
    for (const a of ANIMAL_KEYS) {
      let bestGain = 0;
      let spots = tokenSpots(board, a);
      if (cap && spots.length > cap) spots = spots.filter((_, i) => i % Math.ceil(spots.length / cap) === 0);
      for (const sk of spots) {
        const gain = evalB(withToken(board, sk, a, owner)) - base;
        if (gain > bestGain) bestGain = gain;
      }
      total += bestGain;
    }
    return total * 2 / 5; // gains are multiples of 50, so this stays whole (and a multiple of 20)
  }
  /**
   * Plan a full bot turn from the current state (phase must be 'choose').
   * Returns { tileIdx, tokenIdx, k, rot, tokenKey|null }.
   */
  function planBotTurn(g) {
    const p = g.players[g.current];
    const lvl = p.level || 'normal';
    const cards = g.cards;
    const turnsLeft = g.turnsPerPlayer - p.turns;
    const options = g.market.map((m, i) => [i, i, 0]).filter((o) => g.market[o[0]].tile);
    if (lvl === 'hard' && p.badges > 0) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j && g.market[i].tile && g.market[j].token) options.push([i, j, 1]);
    }
    const K = lvl === 'easy' ? 3 : lvl === 'hard' ? 8 : 5;
    const future = lvl === 'easy' ? 0 : turnsLeft > 2 ? 1 : 0;
    let cands = [];
    const cache = {};
    const seasonIdx = Math.min(3, Math.floor(p.turns / SV.SEASON_LEN));
    const seasonW = lvl === 'easy' ? 300 : 250 + 150 * ((p.turns % SV.SEASON_LEN) + 1); // milli-points per season point
    const me = g.current, sh = !!g.shared;
    const evalB = (b) => evalFor(g, b, me);
    const open = (g.sightings || []).filter((sk) => (sh ? !g.claims[sk].length : !g.claims[sk].some((c) => c.p === me)));
    for (const [ti, ki, cost] of options) {
      const tile = g.market[ti].tile, animal = g.market[ki].token;
      const placements = cache[ti] || (cache[ti] = rankPlacements(p.board, tile, K));
      for (const pl of placements) {
        const b = withTile(p.board, pl.k, tile, pl.rot, me);
        const choices = [{ tokenKey: null, board: b, badge: 0 }];
        for (const sk of tokenSpots(b, animal)) choices.push({ tokenKey: sk, board: withToken(b, sk, animal, me), badge: isReserve(b[sk]) ? 1 : 0 });
        for (const c of choices) {
          const s = evalB(c.board);
          let sv = 0;
          for (const sk of open) if (SV.SIGHTINGS[sk].check(c.board)) sv += sh ? SV.SHARED_SIGHT : (g.claims[sk].length ? 3 : 6);
          const slots = future ? openSlotValue(c.board) : 0;
          let v = s + sv * M + seasonW * (g.seasons ? SV.seasonValue(c.board, g.seasons[seasonIdx], sh ? me : null).pts : 0) + c.badge * 1400 - cost * 1600 + pl.v / 50 + (c.tokenKey ? slots : slots * 3 / 5);
          if (lvl === 'easy') v += Math.floor(nextRand(g) * 6000);
          cands.push({ v, s, board: c.board, tileIdx: ti, tokenIdx: ki, k: pl.k, rot: pl.rot, tokenKey: c.tokenKey });
        }
      }
    }
    cands.sort((a, b) => b.v - a.v);
    if (future) {
      // Look one token ahead: how much could the next animal of each kind add on this board?
      cands = cands.slice(0, lvl === 'hard' ? 14 : 8);
      for (const c of cands) {
        const pot = potential(c.board, evalB, c.s, me, sh ? 10 : 0);
        c.v += lvl === 'hard' ? pot * 9 / 20 : pot * 3 / 10; // weights 0.45 / 0.3, exact on multiples of 20
      }
      cands.sort((a, b) => b.v - a.v);
    }
    // Predator's Chase: a settled lion/leopard may push a rival animal away.
    if (sh && lvl !== 'easy') {
      for (const c of cands.slice(0, 6)) {
        c.chase = bestChase(g, c.board, c.tokenKey, me, evalB, c.s);
        if (c.chase) c.v += c.chase.gain;
      }
      cands.sort((a, b) => b.v - a.v);
    }
    const best = cands[0];
    delete best.board;
    return best;
  }
  /** Best chase after settling at key k on board b (or null when none helps). */
  function bestChase(g, b, k, me, evalB, base) {
    if (!k || !PREDATORS.includes(b[k].token)) return null;
    let best = null;
    for (const n of neighborKeys(k)) {
      const t = b[n];
      if (!t || !t.token || PREDATORS.includes(t.token) || t.tb == null || t.tb === me || t.tb < 0) continue;
      for (const to of tokenSpots(b, t.token)) {
        if (SV.hexDistance(to, n) > 2) continue;
        const gain = evalB(withMove(b, n, to)) - base;
        if (gain > 400 && (!best || gain > best.gain)) best = { from: n, to, gain };
      }
    }
    return best;
  }
  /** Should the bot take the free three-of-a-kind wipe? */
  function botWantsOverpop(g) {
    const a = overpopAnimal(g);
    if (!a) return false;
    const p = g.players[g.current];
    return tokenSpots(p.board, a).length < 2 || p.level === 'hard';
  }
  /** Run a complete bot turn synchronously (used in simulation/tests). */
  function playBotTurn(g) {
    if (botWantsOverpop(g)) doOverpopWipe(g);
    const plan = planBotTurn(g);
    choose(g, plan.tileIdx, plan.tokenIdx);
    placeTile(g, plan.k, plan.rot);
    if (plan.tokenKey && tokenSpots(g.players[g.current].board, g.ts.token).includes(plan.tokenKey)) {
      placeToken(g, plan.tokenKey);
      if (g.phase === 'chase') { if (!(plan.chase && doChase(g, plan.chase.from, plan.chase.to))) skipChase(g); }
    } else discardToken(g);
    return plan;
  }

  Object.assign(SV, {
    TURNS, PLAYER_COLORS, createGame, overpopAnimal, doOverpopWipe, badgeCull, restartTurn, choose, openSpots,
    tokenSpots, relocate, relocateSpots, placeTile, placeToken, discardToken, planBotTurn, botWantsOverpop, playBotTurn, marketCounts,
    withTile, withToken, withMove, matchingEdges, linkShared, evalFor, chaseOptions, doChase, skipChase, PREDATORS,
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = SV;
})(typeof window !== 'undefined' ? window : globalThis);
