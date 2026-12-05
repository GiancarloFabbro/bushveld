/* Bushveld — core data, hex maths and scoring.
 * Works in the browser (window.SV) and in Node (module.exports) so it can be simulated/tested.
 */
(function (root) {
  'use strict';
  const SV = root.SV || {};

  // ---------------------------------------------------------------- RNG
  // Serialisable mulberry32: state lives on any object as `.rs`.
  function nextRand(state) {
    let a = (state.rs = (state.rs + 0x6D2B79F5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(arr, state) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand(state) * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------------------------------------------------------------- Data
  const HABITATS = {
    savanna: { name: 'Savanna', color: '#d9ad45', ink: '#7a5a12',
      fact: 'The Lowveld savanna of Kruger covers nearly 2 million hectares of grass and acacia woodland.' },
    fynbos: { name: 'Fynbos', color: '#a3ab78', ink: '#4d5226',
      fact: 'Fynbos is the richest plant kingdom on Earth for its size — over 9,000 species, 70% found nowhere else.' },
    karoo: { name: 'Karoo', color: '#c9774a', ink: '#6b2f12',
      fact: 'The Karoo\'s name comes from a Khoekhoe word meaning "land of thirst".' },
    forest: { name: 'Forest', color: '#3d7a46', ink: '#163d1d',
      fact: 'Afromontane forests like Knysna hold yellowwood trees that can live for over 800 years.' },
    wetland: { name: 'Wetland', color: '#3e8fb3', ink: '#123f55',
      fact: 'iSimangaliso Wetland Park was South Africa\'s first World Heritage Site, home to hippos, crocs and flamingos.' },
  };
  const HAB_KEYS = ['savanna', 'fynbos', 'karoo', 'forest', 'wetland'];

  const ANIMALS = {
    lion: { name: 'Lion', plural: 'Lions', emoji: '🦁', color: '#b9561a',
      fact: 'A lion\'s roar can be heard up to 8 km away across the savanna.' },
    elephant: { name: 'Elephant', plural: 'Elephants', emoji: '🐘', color: '#8794a3',
      fact: 'Elephant herds are led by the oldest female — the matriarch — who remembers water sources for decades.' },
    rhino: { name: 'Rhino', plural: 'Rhinos', emoji: '🦏', color: '#7d6b5d',
      fact: 'South Africa protects roughly 80% of the world\'s remaining rhinos.' },
    leopard: { name: 'Leopard', plural: 'Leopards', emoji: '🐆', color: '#e7c55a',
      fact: 'Leopards haul prey twice their own weight up into trees to keep it from lions and hyenas.' },
    buffalo: { name: 'Buffalo', plural: 'Buffalo', emoji: '🐃', color: '#6b4430',
      fact: 'Cape buffalo herds can number over 1,000 and will band together to drive off lions.' },
  };
  const ANIMAL_KEYS = ['lion', 'elephant', 'rhino', 'leopard', 'buffalo'];

  // ---------------------------------------------------------------- Hex maths
  // Pointy-top axial coordinates. Edge i lies between corner i and corner i+1
  // (corner 0 at the top, going clockwise), and faces neighbour DIRS[i].
  const DIRS = [[1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1]];
  const key = (q, r) => q + ',' + r;
  const parseKey = (k) => { const i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; };
  function neighborKeys(k) {
    const [q, r] = parseKey(k);
    return DIRS.map((d) => key(q + d[0], r + d[1]));
  }
  function hexDistance(a, b) {
    const [q1, r1] = parseKey(a), [q2, r2] = parseKey(b);
    const dq = q1 - q2, dr = r1 - r2;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }
  /** Habitat on edge e of a placed tile. Dual tiles: habitats[0] on edges rot..rot+2. */
  function edgeHabitat(tile, e) {
    if (tile.habitats.length === 1) return tile.habitats[0];
    const d = (e - tile.rot + 6) % 6;
    return d < 3 ? tile.habitats[0] : tile.habitats[1];
  }
  const isReserve = (tile) => tile.habitats.length === 1;

  // ---------------------------------------------------------------- The box of tiles
  function combos(list, k) {
    const out = [];
    (function rec(start, acc) {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (let i = start; i < list.length; i++) { acc.push(list[i]); rec(i + 1, acc); acc.pop(); }
    })(0, []);
    return out;
  }
  /** 85 tiles: 25 single-habitat "Reserve" tiles + 60 dual-habitat tiles. Fixed composition. */
  function buildBox() {
    const st = { rs: 1994 };
    const tiles = [];
    let id = 0;
    HAB_KEYS.forEach((h) => ANIMAL_KEYS.forEach((a) => {
      tiles.push({ id: 't' + (id++), habitats: [h], animals: [a], rot: 0 });
    }));
    const animalSets = [];
    combos(ANIMAL_KEYS, 2).forEach((p) => { for (let i = 0; i < 4; i++) animalSets.push(p); });
    combos(ANIMAL_KEYS, 3).forEach((t) => { for (let i = 0; i < 2; i++) animalSets.push(t); });
    shuffle(animalSets, st);
    let c = 0;
    combos(HAB_KEYS, 2).forEach((hp) => {
      for (let n = 0; n < 6; n++) {
        tiles.push({ id: 't' + (id++), habitats: n % 2 ? [hp[1], hp[0]] : [hp[0], hp[1]], animals: animalSets[c++].slice(), rot: 0 });
      }
    });
    return tiles;
  }
  /** Five 3-tile starting landscapes. */
  function startClusters() {
    const H = HAB_KEYS, A = ANIMAL_KEYS;
    return H.map((h, i) => [
      { q: 0, r: 0, tile: { id: 's' + i + 'a', habitats: [h], animals: [A[i]], rot: 0 } },
      { q: -1, r: 1, tile: { id: 's' + i + 'b', habitats: [H[(i + 1) % 5], H[(i + 2) % 5]], animals: [A[(i + 1) % 5], A[(i + 3) % 5]], rot: 1 } },
      { q: 0, r: 1, tile: { id: 's' + i + 'c', habitats: [H[(i + 3) % 5], H[(i + 4) % 5]], animals: [A[(i + 2) % 5], A[(i + 4) % 5], A[i]], rot: 4 } },
    ]);
  }

  // ---------------------------------------------------------------- Scoring helpers
  function tokensOf(board, animal) {
    const out = [];
    for (const k in board) if (board[k].token === animal) out.push(k);
    return out;
  }
  function groupsOf(board, animal) {
    const groups = [], seen = new Set();
    for (const k of tokensOf(board, animal)) {
      if (seen.has(k)) continue;
      const g = [], stack = [k];
      seen.add(k);
      while (stack.length) {
        const c = stack.pop(); g.push(c);
        for (const n of neighborKeys(c)) {
          if (!seen.has(n) && board[n] && board[n].token === animal) { seen.add(n); stack.push(n); }
        }
      }
      groups.push(g);
    }
    return groups;
  }
  /** table[n] for n inside; beyond the table extend by `step` per extra. */
  function lookup(table, n, step) {
    if (n < table.length) return table[n];
    return table[table.length - 1] + (n - table.length + 1) * (step || 0);
  }
  const hasNeighbor = (board, k, animal) => neighborKeys(k).some((n) => board[n] && board[n].token === animal);
  function collinear(keys) {
    if (keys.length < 2) return true;
    const pts = keys.map(parseKey);
    return pts.every((p) => p[0] === pts[0][0]) || pts.every((p) => p[1] === pts[0][1]) ||
      pts.every((p) => p[0] + p[1] === pts[0][0] + pts[0][1]);
  }

  // ---------------------------------------------------------------- Wildlife cards
  // Each score fn returns { points, hits: [tileKeys that scored], notes: [{keys, pts}] }
  const CARDS = {
    lion: {
      A: { name: 'Pride', short: 'Groups score by size',
        text: 'Each group of adjacent lions scores by its size.',
        table: [['1', 2], ['2', 5], ['3', 8], ['4', 12], ['5+', 16]],
        score(board) {
          const T = [0, 2, 5, 8, 12, 16]; let points = 0; const notes = [];
          for (const g of groupsOf(board, 'lion')) { const p = lookup(T, g.length, 4); points += p; notes.push({ keys: g, pts: p }); }
          return { points, notes };
        } },
      B: { name: 'Coalition', short: 'Groups of exactly 2 or 3',
        text: 'Each group of exactly 2 lions scores 6 and exactly 3 lions scores 11. Other group sizes score nothing.',
        table: [['2', 6], ['3', 11], ['other', 0]],
        score(board) {
          let points = 0; const notes = [];
          for (const g of groupsOf(board, 'lion')) {
            const p = g.length === 2 ? 6 : g.length === 3 ? 11 : 0;
            points += p; notes.push({ keys: g, pts: p });
          }
          return { points, notes };
        } },
      C: { name: 'Pride Lands', short: 'Prey around the pride',
        text: 'Each group of 2 or more lions scores 3 per different other species next to the group. Lone lions score nothing.',
        table: [['per species', 3], ['group size', '2+']],
        score(board) {
          let points = 0; const notes = [];
          for (const g of groupsOf(board, 'lion')) {
            if (g.length < 2) { notes.push({ keys: g, pts: 0 }); continue; }
            const set = new Set();
            g.forEach((k) => neighborKeys(k).forEach((n) => { const t = board[n] && board[n].token; if (t && t !== 'lion') set.add(t); }));
            const p = 3 * set.size; points += p; notes.push({ keys: g, pts: p });
          }
          return { points, notes };
        } },
    },
    elephant: {
      A: { name: 'Migration Trail', short: 'Groups in a straight line',
        text: 'Each group of elephants scores only if all of them stand in one straight line.',
        table: [['1', 2], ['2', 5], ['3', 9], ['4', 14], ['5+', 20]],
        score(board) {
          const T = [0, 2, 5, 9, 14, 20]; let points = 0; const notes = [];
          for (const g of groupsOf(board, 'elephant')) {
            const p = collinear(g) ? lookup(T, g.length, 6) : 0;
            points += p; notes.push({ keys: g, pts: p });
          }
          return { points, notes };
        } },
      B: { name: 'Matriarch Herd', short: 'Only your largest herd',
        text: 'Only your single largest group of elephants scores, by its size.',
        table: [['1', 2], ['2', 5], ['3', 9], ['4', 14], ['5', 19], ['6+', 24]],
        score(board) {
          const T = [0, 2, 5, 9, 14, 19, 24];
          const gs = groupsOf(board, 'elephant').sort((a, b) => b.length - a.length);
          if (!gs.length) return { points: 0, notes: [] };
          const p = lookup(T, gs[0].length, 0);
          return { points: p, notes: [{ keys: gs[0], pts: p }].concat(gs.slice(1).map((g) => ({ keys: g, pts: 0 }))) };
        },
        /** Shared reserve: the largest herd you have an elephant in (herd-leader rule applies). */
        shared(board, owner) {
          const T = [0, 2, 5, 9, 14, 19, 24];
          const gs = groupsOf(board, 'elephant').filter((g) => g.some((k) => board[k].tb === owner)).sort((a, b) => b.length - a.length);
          if (!gs.length) return { points: 0, notes: [] };
          return attribute(board, { notes: [{ keys: gs[0], pts: lookup(T, gs[0].length, 0) }] }, owner);
        } },
      C: { name: 'Waterhole Gathering', short: 'Near wetland, near family',
        text: 'Each elephant scores 1 if its tile or a tile next to it has Wetland, +1 for each elephant next to it (up to 3).',
        table: [['wetland', 1], ['per elephant', '+1'], ['max', 4]],
        score(board) {
          let points = 0; const notes = [];
          for (const k of tokensOf(board, 'elephant')) {
            const near = [k].concat(neighborKeys(k)).some((n) => board[n] && board[n].habitats.includes('wetland'));
            const fam = neighborKeys(k).filter((n) => board[n] && board[n].token === 'elephant').length;
            const p = (near ? 1 : 0) + Math.min(3, fam); points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
    },
    rhino: {
      A: { name: 'Sanctuary', short: 'Rhinos with no rhino neighbour',
        text: 'Count your rhinos that have no other rhino next to them. Score by how many there are.',
        table: [['1', 2], ['2', 4], ['3', 7], ['4', 10], ['5', 14], ['6+', 18]],
        score(board) {
          const T = [0, 2, 4, 7, 10, 14, 18];
          const all = tokensOf(board, 'rhino');
          const solo = all.filter((k) => !hasNeighbor(board, k, 'rhino'));
          const points = lookup(T, solo.length, 4);
          const notes = solo.length ? [{ keys: solo, pts: points }] : [];
          all.filter((k) => !solo.includes(k)).forEach((k) => notes.push({ keys: [k], pts: 0 }));
          return { points, notes };
        },
        /** Shared reserve: count only your own lone rhinos. */
        shared(board, owner) {
          const T = [0, 2, 4, 7, 10, 14, 18];
          const mine = tokensOf(board, 'rhino').filter((k) => board[k].tb === owner && !hasNeighbor(board, k, 'rhino'));
          const points = lookup(T, mine.length, 4);
          return { points, notes: mine.length ? [{ keys: mine, pts: points }] : [] };
        } },
      B: { name: 'Grazing Range', short: 'Habitat variety around lone rhinos',
        text: 'Each rhino with no rhino next to it scores 1 per different habitat on its own tile and the 6 tiles around it (max 4).',
        table: [['per habitat', 1], ['max', 4]],
        score(board) {
          let points = 0; const notes = [];
          for (const k of tokensOf(board, 'rhino')) {
            if (hasNeighbor(board, k, 'rhino')) { notes.push({ keys: [k], pts: 0 }); continue; }
            const set = new Set(board[k].habitats);
            for (const n of neighborKeys(k)) if (board[n]) board[n].habitats.forEach((h) => set.add(h));
            const p = Math.min(4, set.size); points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
      C: { name: 'Oxpecker Friends', short: 'Lone rhinos beside buffalo',
        text: 'Each rhino with no rhino next to it scores 2 for each buffalo next to it (up to 2 buffalo), plus 1.',
        table: [['0 buffalo', 1], ['1', 3], ['2+', 5]],
        score(board) {
          let points = 0; const notes = [];
          for (const k of tokensOf(board, 'rhino')) {
            if (hasNeighbor(board, k, 'rhino')) { notes.push({ keys: [k], pts: 0 }); continue; }
            const b = neighborKeys(k).filter((n) => board[n] && board[n].token === 'buffalo').length;
            const p = 1 + 2 * Math.min(2, b); points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
    },
    leopard: {
      A: { name: 'Ambush', short: 'Different prey next to it',
        text: 'Each leopard with no leopard next to it scores for the number of different other animals next to it.',
        table: [['1', 1], ['2', 2], ['3', 4], ['4', 6]],
        score(board) {
          const T = [0, 1, 2, 4, 6]; let points = 0; const notes = [];
          for (const k of tokensOf(board, 'leopard')) {
            if (hasNeighbor(board, k, 'leopard')) { notes.push({ keys: [k], pts: 0 }); continue; }
            const set = new Set();
            for (const n of neighborKeys(k)) if (board[n] && board[n].token && board[n].token !== 'leopard') set.add(board[n].token);
            const p = T[set.size]; points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
      B: { name: 'Vantage Point', short: 'Lone leopard, variety within 2',
        text: 'Each leopard with no other leopard within 2 spaces scores for the number of different other animals within 2 spaces of it.',
        table: [['1', 1], ['2', 2], ['3', 4], ['4', 6]],
        score(board) {
          const T = [0, 1, 2, 4, 6]; let points = 0; const notes = [];
          const all = Object.keys(board).filter((x) => board[x].token);
          const leos = tokensOf(board, 'leopard');
          for (const k of leos) {
            if (leos.some((o) => o !== k && hexDistance(k, o) <= 2)) { notes.push({ keys: [k], pts: 0 }); continue; }
            const set = new Set();
            for (const o of all) if (board[o].token !== 'leopard' && hexDistance(k, o) <= 2) set.add(board[o].token);
            const p = T[set.size]; points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
      C: { name: 'Forest Shadow', short: 'Leopards love the trees',
        text: 'Each leopard with no leopard next to it scores 2 if its tile has Forest, +1 per different species next to it.',
        table: [['in forest', '+2'], ['per species', '+1']],
        score(board) {
          let points = 0; const notes = [];
          for (const k of tokensOf(board, 'leopard')) {
            if (hasNeighbor(board, k, 'leopard')) { notes.push({ keys: [k], pts: 0 }); continue; }
            const set = new Set();
            for (const n of neighborKeys(k)) if (board[n] && board[n].token) set.add(board[n].token);
            const p = (board[k].habitats.includes('forest') ? 2 : 0) + set.size; points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
    },
    buffalo: {
      A: { name: 'Thundering Herd', short: 'Buffalo love company',
        text: 'Each buffalo scores by how many other buffalo are next to it.',
        table: [['1', 2], ['2', 3], ['3', 4], ['4+', 5]],
        score(board) {
          const T = [0, 2, 3, 4, 5, 5, 5]; let points = 0; const notes = [];
          for (const k of tokensOf(board, 'buffalo')) {
            const p = T[neighborKeys(k).filter((n) => board[n] && board[n].token === 'buffalo').length];
            points += p; notes.push({ keys: [k], pts: p });
          }
          return { points, notes };
        } },
      B: { name: 'Grazing Grounds', short: 'Herds across many habitats',
        text: 'Each group of 2 or more buffalo scores 3 per different habitat found on the tiles it stands on.',
        table: [['per habitat', 3], ['group size', '2+']],
        score(board) {
          let points = 0; const notes = [];
          for (const g of groupsOf(board, 'buffalo')) {
            if (g.length < 2) { notes.push({ keys: g, pts: 0 }); continue; }
            const set = new Set();
            g.forEach((k) => board[k].habitats.forEach((h) => set.add(h)));
            const p = 3 * set.size; points += p; notes.push({ keys: g, pts: p });
          }
          return { points, notes };
        } },
      C: { name: 'Mud Wallow', short: 'Herds that reach water',
        text: 'Each group of buffalo scores 3 per buffalo if any of its tiles has Wetland, otherwise 1 per buffalo.',
        table: [['wet herd', '3 each'], ['dry herd', '1 each']],
        score(board) {
          let points = 0; const notes = [];
          for (const g of groupsOf(board, 'buffalo')) {
            const wet = g.some((k) => board[k].habitats.includes('wetland'));
            const p = g.length * (wet ? 3 : 1); points += p; notes.push({ keys: g, pts: p });
          }
          return { points, notes };
        } },
    },
  };

  // ---------------------------------------------------------------- Sightings (public race goals)
  const corridorGoal = (hab, name, n) => ({ name, kind: 'corridor', need: n,
    text: `A ${HABITATS[hab].name} corridor of ${n} or more tiles.`, progress: (b) => largestCorridor(b, hab).size });
  function maxRosette(b, fn) {
    let best = 0;
    for (const k in b) best = Math.max(best, fn(k));
    return best;
  }
  const SIGHTINGS = {
    bigfive: { name: 'Big Five Sighting', need: 5, text: 'All five species on one tile and the six tiles around it.',
      progress: (b) => maxRosette(b, (k) => {
        const set = new Set();
        [k].concat(neighborKeys(k)).forEach((n) => { if (b[n] && b[n].token) set.add(b[n].token); });
        return set.size;
      }) },
    refuge: { name: 'Rhino Refuge', need: 3, text: '3 rhinos, each standing on a Reserve tile.',
      progress: (b) => tokensOf(b, 'rhino').filter((k) => isReserve(b[k])).length },
    predator: { name: 'Predator & Prey', need: 3, text: '3 buffalo, each next to a lion or a leopard.',
      progress: (b) => tokensOf(b, 'buffalo').filter((k) => neighborKeys(k).some((n) => b[n] && (b[n].token === 'lion' || b[n].token === 'leopard'))).length },
    gathering: { name: 'Waterhole Crowd', need: 6, text: 'A Wetland tile whose six neighbouring tiles all hold animals.',
      progress: (b) => maxRosette(b, (k) => (b[k].habitats.includes('wetland') ? neighborKeys(k).filter((n) => b[n] && b[n].token).length : 0)) },
    conservancy: { name: 'Conservancy', need: 5, text: 'Animals on 5 Reserve tiles.',
      progress: (b) => Object.keys(b).filter((k) => isReserve(b[k]) && b[k].token).length },
    herds: { name: 'Great Herds', need: 6, text: 'A group of 3+ elephants and a group of 3+ buffalo.',
      progress: (b) => Math.min(3, Math.max(0, ...groupsOf(b, 'elephant').map((g) => g.length))) + Math.min(3, Math.max(0, ...groupsOf(b, 'buffalo').map((g) => g.length))) },
    river: corridorGoal('wetland', 'River of Life', 7),
    bloom: corridorGoal('fynbos', 'Fynbos in Bloom', 7),
    plains: corridorGoal('savanna', 'Golden Plains', 7),
    karoo: corridorGoal('karoo', 'Karoo Crossing', 7),
    forest: corridorGoal('forest', 'Ancient Forest', 7),
  };
  Object.values(SIGHTINGS).forEach((s) => { s.check = (b) => s.progress(b) >= s.need; });
  const SIGHT_KEYS = Object.keys(SIGHTINGS);

  // ---------------------------------------------------------------- Seasons
  // Four seasons of 5 turns. Each favours one habitat; at the end of a season you score
  // 1 point per animal standing in your largest corridor of that habitat.
  // Each habitat has its own season; a game draws four and plays them in calendar order.
  const SEASONS = {
    wetland: { name: 'Summer Rains', blurb: 'Storms roll in, pans fill and the wetlands teem.' },
    forest: { name: 'Mist Season', blurb: 'Sea mists drift into the Afromontane forests.' },
    savanna: { name: 'Autumn Migration', blurb: 'Herds move across the golden grass.' },
    karoo: { name: 'Dry Winter', blurb: 'Water is scarce; the hardy Karoo comes into its own.' },
    fynbos: { name: 'Spring Bloom', blurb: 'Proteas and daisies carpet the Cape.' },
  };
  const SEASON_ORDER = ['wetland', 'forest', 'savanna', 'karoo', 'fynbos'];
  const SEASON_LEN = 5;
  /** owner (shared reserve only): count just that player's animals. */
  function seasonValue(board, hab, owner) {
    const c = largestCorridor(board, hab);
    return { pts: c.keys.filter((k) => board[k].token && (owner == null || board[k].tb === owner)).length, keys: c.keys };
  }
  const SIGHT_REWARD = { first: 6, later: 3, soloFast: 6, soloSlow: 3, soloBy: 14 };
  function chooseSightings(state) {
    const non = SIGHT_KEYS.filter((k) => SIGHTINGS[k].kind !== 'corridor');
    const cor = SIGHT_KEYS.filter((k) => SIGHTINGS[k].kind === 'corridor');
    shuffle(non, state); shuffle(cor, state);
    return [non[0], non[1], cor[0]];
  }

  // ---------------------------------------------------------------- Habitat corridors
  function largestCorridor(board, hab) {
    const parent = {};
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const keys = Object.keys(board).filter((k) => board[k].habitats.includes(hab));
    keys.forEach((k) => (parent[k] = k));
    for (const k of keys) {
      const [q, r] = parseKey(k);
      for (let e = 0; e < 3; e++) { // check 3 edges; the other 3 are covered from the other side
        const nk = key(q + DIRS[e][0], r + DIRS[e][1]);
        if (parent[nk] === undefined) continue;
        if (edgeHabitat(board[k], e) === hab && edgeHabitat(board[nk], (e + 3) % 6) === hab) {
          const a = find(k), b = find(nk); if (a !== b) parent[a] = b;
        }
      }
    }
    const sizes = {};
    keys.forEach((k) => { const r = find(k); (sizes[r] = sizes[r] || []).push(k); });
    let best = [];
    for (const r in sizes) if (sizes[r].length > best.length) best = sizes[r];
    return { size: best.length, keys: best };
  }

  /** Score one board (no inter-player bonuses). */
  function scoreBoard(board, cards) {
    const animals = {}, habitats = {};
    let animalTotal = 0, habitatTotal = 0;
    for (const a of ANIMAL_KEYS) {
      const r = CARDS[a][cards[a]].score(board);
      animals[a] = r; animalTotal += r.points;
    }
    for (const h of HAB_KEYS) {
      const r = largestCorridor(board, h);
      habitats[h] = r; habitatTotal += r.size;
    }
    return { animals, habitats, animalTotal, habitatTotal, total: animalTotal + habitatTotal };
  }

  /** Corridor majority bonuses for the whole table. Returns array (per player) of {hab: bonus}. */
  function corridorBonuses(sizesPerPlayer) {
    const n = sizesPerPlayer.length;
    const out = sizesPerPlayer.map(() => ({}));
    for (const h of HAB_KEYS) {
      const sizes = sizesPerPlayer.map((s) => s[h]);
      if (n === 1) { out[0][h] = sizes[0] >= 6 ? 2 : 0; continue; }
      const distinct = Array.from(new Set(sizes)).sort((a, b) => b - a);
      const top = distinct[0], second = distinct[1];
      const topCount = sizes.filter((s) => s === top).length;
      sizes.forEach((s, i) => {
        let b = 0;
        if (top > 0 && s === top) b = n === 2 ? (topCount > 1 ? 2 : 3) : (topCount > 1 ? 3 : 4);
        else if (n > 2 && topCount === 1 && second > 0 && s === second) b = 2;
        out[i][h] = b;
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- Shared reserve
  // One board for everybody. Tiles remember who placed them (tile.by) and animals who settled
  // them (tile.tb). Patterns are read across ALL animals; each scoring group/animal pays its
  // herd leader (most animals in it) in full and every other contributor half, rounded down.
  const SHARED_SIGHT = 7;
  function herdShare(board, keys, owner, pts) {
    const cnt = {};
    keys.forEach((k) => { const o = board[k].tb; cnt[o] = (cnt[o] || 0) + 1; });
    const mine = cnt[owner] || 0;
    if (!mine) return null;
    const lead = mine === Math.max(...Object.values(cnt));
    return { pts: lead ? pts : Math.floor(pts / 2), lead, mine, of: keys.length };
  }
  function attribute(board, res, owner) {
    let points = 0; const notes = [];
    for (const n of res.notes) {
      const sh = herdShare(board, n.keys, owner, n.pts);
      if (!sh) continue;
      points += sh.pts;
      notes.push({ keys: n.keys, pts: sh.pts, full: n.pts, lead: sh.lead, shared: sh.of > sh.mine });
    }
    return { points, notes };
  }
  /** Score the shared board for every player at once (card rules run once, then get split). */
  function scoreSharedAll(board, cards, n) {
    const cardRes = {};
    for (const a of ANIMAL_KEYS) { const c = CARDS[a][cards[a]]; if (!c.shared) cardRes[a] = c.score(board); }
    const cors = {};
    for (const h of HAB_KEYS) cors[h] = largestCorridor(board, h);
    const out = [];
    for (let i = 0; i < n; i++) {
      const animals = {}, habitats = {};
      let animalTotal = 0, habitatTotal = 0;
      for (const a of ANIMAL_KEYS) {
        const c = CARDS[a][cards[a]];
        const r = c.shared ? c.shared(board, i) : attribute(board, cardRes[a], i);
        animals[a] = r; animalTotal += r.points;
      }
      for (const h of HAB_KEYS) {
        const mine = cors[h].keys.filter((k) => board[k].by === i).length;
        habitats[h] = { size: mine, keys: cors[h].keys, total: cors[h].size };
        habitatTotal += mine;
      }
      out.push({ animals, habitats, animalTotal, habitatTotal, total: animalTotal + habitatTotal });
    }
    return out;
  }
  /** Score board b from player i's point of view, in whichever mode the game uses. */
  function scoreFor(game, b, i) {
    return game.shared ? scoreSharedAll(b, game.cards, game.players.length)[i] : scoreBoard(b, game.cards);
  }

  function finalScores(game) {
    const per = game.shared ? scoreSharedAll(game.board, game.cards, game.players.length)
      : game.players.map((p) => scoreBoard(p.board, game.cards));
    const bonuses = corridorBonuses(per.map((s) => {
      const o = {}; HAB_KEYS.forEach((h) => (o[h] = s.habitats[h].size)); return o;
    }));
    return per.map((s, i) => {
      const bonus = HAB_KEYS.reduce((t, h) => t + bonuses[i][h], 0);
      const badges = game.players[i].badges;
      const sights = sightingPoints(game, i);
      const sightTotal = Object.values(sights).reduce((a, b) => a + b, 0);
      const seasonPts = game.players[i].seasonPts || [];
      const seasonTotal = seasonPts.reduce((a, b) => a + (b || 0), 0);
      return Object.assign({}, s, { bonuses: bonuses[i], bonusTotal: bonus, badges, sights, sightTotal, seasonPts, seasonTotal, grand: s.total + bonus + badges + sightTotal + seasonTotal });
    });
  }

  /** Points player i earned from each Sighting. claims: {sightKey: [{p, turn}]} in claim order. */
  function sightingPoints(game, i) {
    const out = {};
    for (const sk of game.sightings || []) {
      const list = (game.claims && game.claims[sk]) || [];
      const idx = list.findIndex((c) => c.p === i);
      if (idx < 0) { out[sk] = 0; continue; }
      if (game.shared) out[sk] = idx === 0 ? SHARED_SIGHT : 0;
      else if (game.players.length === 1) out[sk] = list[idx].turn <= SIGHT_REWARD.soloBy ? SIGHT_REWARD.soloFast : SIGHT_REWARD.soloSlow;
      else out[sk] = list[idx].round === list[0].round ? SIGHT_REWARD.first : SIGHT_REWARD.later;
    }
    return out;
  }

  /** Points a player WOULD get for claiming sighting sk now. */
  function sightingValue(game, sk, playerIdx) {
    const list = (game.claims && game.claims[sk]) || [];
    const p = game.players[playerIdx];
    if (game.shared) return list.length ? 0 : SHARED_SIGHT;
    if (game.players.length === 1) return p.turns + 1 <= SIGHT_REWARD.soloBy ? SIGHT_REWARD.soloFast : SIGHT_REWARD.soloSlow;
    return !list.length || list[0].round === p.turns + 1 ? SIGHT_REWARD.first : SIGHT_REWARD.later;
  }

  const SOLO_RANKS = [
    [0, 'Day Tripper', 'You saw some impala. Lovely.'],
    [90, 'Game Spotter', 'A sharp eye — the bush is opening up to you.'],
    [106, 'Field Guide', 'Guests would happily follow you on a walking safari.'],
    [120, 'Tracker', 'You read spoor like a book.'],
    [133, 'Head Ranger', 'The reserve thrives under your care.'],
    [146, 'Legend of the Veld', 'Stories of your reserve will be told around the boma fire.'],
  ];
  function soloRank(score) {
    let r = SOLO_RANKS[0];
    for (const x of SOLO_RANKS) if (score >= x[0]) r = x;
    return { min: r[0], title: r[1], blurb: r[2], index: SOLO_RANKS.indexOf(r), next: SOLO_RANKS[SOLO_RANKS.indexOf(r) + 1] || null };
  }

  Object.assign(SV, {
    nextRand, shuffle, HABITATS, HAB_KEYS, ANIMALS, ANIMAL_KEYS, DIRS, key, parseKey, neighborKeys, hexDistance,
    edgeHabitat, isReserve, buildBox, startClusters, tokensOf, groupsOf, CARDS, largestCorridor, scoreBoard,
    corridorBonuses, finalScores, SOLO_RANKS, soloRank, SIGHTINGS, SIGHT_KEYS, SIGHT_REWARD, chooseSightings, sightingPoints, sightingValue, SEASONS, SEASON_ORDER, SEASON_LEN, seasonValue,
    SHARED_SIGHT, herdShare, attribute, scoreSharedAll, scoreFor,
  });
  root.SV = SV;
  if (typeof module !== 'undefined' && module.exports) module.exports = SV;
})(typeof window !== 'undefined' ? window : globalThis);
