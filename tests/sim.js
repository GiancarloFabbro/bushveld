// Headless simulation: run many bot-only games to check rules, balance and speed.
// Usage: node tests/sim.js [games]
const SV = require('../js/engine.js');
const assert = require('assert');

// --- unit checks on scoring
(function unit() {
  const cards = { lion: 'A', elephant: 'A', rhino: 'A', leopard: 'A', buffalo: 'A' };
  const T = (h, a, token, rot = 0) => ({ habitats: h, animals: a, token, rot });
  const b = {
    '0,0': T(['savanna'], ['lion'], 'lion'),
    '1,0': T(['savanna'], ['lion'], 'lion'),
    '2,0': T(['savanna', 'forest'], ['lion'], 'lion', 0),
  };
  const s = SV.scoreBoard(b, cards);
  assert.strictEqual(s.animals.lion.points, 8, 'pride of 3 = 8');
  // corridor: 0,0 and 1,0 single savanna connect; 2,0 rot0 -> savanna on edges 0,1,2; its W edge (4) is forest -> not connected
  assert.strictEqual(s.habitats.savanna.size, 2, 'savanna corridor 2');
  b['2,0'].rot = 3; // savanna on edges 3,4,5 -> W edge savanna
  assert.strictEqual(SV.scoreBoard(b, cards).habitats.savanna.size, 3, 'savanna corridor 3 after rotation');
  // elephants in a line vs bent
  const e = { '0,0': T(['karoo'], ['elephant'], 'elephant'), '1,0': T(['karoo'], ['elephant'], 'elephant'), '2,0': T(['karoo'], ['elephant'], 'elephant') };
  assert.strictEqual(SV.CARDS.elephant.A.score(e).points, 9);
  e['2,0'] = undefined; delete e['2,0']; e['1,-1'] = T(['karoo'], ['elephant'], 'elephant');
  assert.strictEqual(SV.CARDS.elephant.A.score(e).points, 0, 'bent herd scores 0');
  // bonuses
  const bo = SV.corridorBonuses([{ savanna: 5, fynbos: 1, karoo: 0, forest: 3, wetland: 3 }, { savanna: 5, fynbos: 2, karoo: 0, forest: 2, wetland: 1 }, { savanna: 1, fynbos: 2, karoo: 0, forest: 1, wetland: 2 }]);
  assert.deepStrictEqual([bo[0].savanna, bo[1].savanna, bo[2].savanna], [3, 3, 0]);
  assert.deepStrictEqual([bo[0].forest, bo[1].forest, bo[2].forest], [4, 2, 0]);
  assert.deepStrictEqual([bo[0].fynbos, bo[1].fynbos, bo[2].fynbos], [0, 3, 3]);
  assert.deepStrictEqual([bo[0].karoo, bo[1].karoo], [0, 0]);
  console.log('unit checks ok');
})();

const games = +process.argv[2] || 40;
const levels = ['easy', 'normal', 'hard'];
const stats = {};
const t0 = Date.now();
for (let i = 0; i < games; i++) {
  const n = 1 + (i % 4);
  const cards = {};
  SV.ANIMAL_KEYS.forEach((a, j) => (cards[a] = 'ABC'[(i + j * 2) % 3]));
  const players = Array.from({ length: n }, (_, j) => ({ name: 'Bot' + j, type: 'bot', level: levels[(i + j) % 3] }));
  const g = SV.createGame({ players, cards, seed: 1000 + i });
  let guard = 0;
  while (!g.finished && guard++ < 200) SV.playBotTurn(g);
  assert(g.finished, 'game finished');
  g.players.forEach((p) => {
    assert.strictEqual(Object.keys(p.board).length, 23, 'every board has 23 tiles');
  });
  const fs = SV.finalScores(g);
  fs.forEach((f, j) => {
    const lvl = players[j].level;
    (stats[lvl] = stats[lvl] || []).push(f.grand);
    if (n === 1) (stats['solo-' + lvl] = stats['solo-' + lvl] || []).push(f.grand);
  });
  // JSON round-trip (save/load) must work mid-game
  JSON.parse(JSON.stringify(g));
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
for (const k in stats) console.log(k.padEnd(12), 'avg', avg(stats[k]), 'min', Math.min(...stats[k]), 'max', Math.max(...stats[k]), 'n', stats[k].length);
console.log('ms per game', ((Date.now() - t0) / games).toFixed(0));

// per-card average points for normal bots
const per = {};
for (let i = 0; i < 20; i++) {
  for (const v of ['A', 'B', 'C']) {
    const cards = {}; SV.ANIMAL_KEYS.forEach((a) => (cards[a] = v));
    const g = SV.createGame({ players: [{ type: 'bot', level: 'hard' }], cards, seed: 5000 + i });
    while (!g.finished) SV.playBotTurn(g);
    const s = SV.finalScores(g)[0];
    SV.ANIMAL_KEYS.forEach((a) => { (per[a + v] = per[a + v] || []).push(s.animals[a].points); });
    (per['hab' + v] = per['hab' + v] || []).push(s.habitatTotal);
    (per['sight' + v] = per['sight' + v] || []).push(s.sightTotal);
  }
}
console.log(Object.keys(per).map((k) => k + ':' + avg(per[k]) + '/' + Math.max(...per[k])).join('  '));
// maxima across mixed multi-player games
const mx = {};
for (let i = 0; i < 30; i++) {
  const cards = {}; SV.ANIMAL_KEYS.forEach((a, j) => (cards[a] = 'ABC'[(i + j) % 3]));
  const g = SV.createGame({ players: [0, 1, 2, 3].map((j) => ({ type: 'bot', level: ['hard', 'normal', 'hard', 'easy'][j] })), cards, seed: 9000 + i });
  while (!g.finished) SV.playBotTurn(g);
  SV.finalScores(g).forEach((s) => SV.ANIMAL_KEYS.forEach((a) => { const k = a + cards[a]; mx[k] = Math.max(mx[k] || 0, s.animals[a].points); }));
}
console.log('4p maxima', JSON.stringify(mx));

// ---------------------------------------------------------------- Shared reserve
{
  // herd-leader rule: 3 lions (2 of player 0, 1 of player 1) in one group, Lion A pride of 3 = 8
  const T = (tb) => ({ habitats: ['savanna'], animals: ['lion'], rot: 0, token: 'lion', tb, by: 0 });
  const b = { '0,0': T(0), '1,0': T(0), '2,0': T(1) };
  const cards = { lion: 'A', elephant: 'A', rhino: 'A', leopard: 'A', buffalo: 'A' };
  const all = SV.scoreSharedAll(b, cards, 2);
  assert.strictEqual(all[0].animals.lion.points, 8, 'leader full');
  assert.strictEqual(all[1].animals.lion.points, 4, 'contributor half');
  assert.strictEqual(all[0].habitats.savanna.size, 3, 'corridor tiles laid');
  assert.strictEqual(all[1].habitats.savanna.size, 0);
  console.log('shared unit checks ok');
}
const sharedGames = Math.max(2, Math.round(games / 10));
for (const n of [2, 3, 4]) {
  const totals = []; let chases = 0; const ts = Date.now();
  for (let i = 0; i < sharedGames; i++) {
    const cards = {}; SV.ANIMAL_KEYS.forEach((a, j) => (cards[a] = 'ABC'[(i + j) % 3]));
    const g = SV.createGame({ shared: true, cards, seed: 7000 + i * 13 + n, players: Array.from({ length: n }, (_, j) => ({ type: 'bot', level: levels[(i + j) % 3] })) });
    while (!g.finished) SV.playBotTurn(g);
    assert(g.players.every((p) => p.board === g.board), 'shared board linked');
    assert(Object.values(g.claims).every((l) => l.length <= 1), 'sightings claimed once');
    chases += g.log.filter((l) => l.type === 'chase').length;
    SV.finalScores(g).forEach((s) => totals.push(s.grand));
  }
  console.log(`shared ${n}p`.padEnd(12), 'avg', avg(totals), 'min', Math.min(...totals), 'max', Math.max(...totals), 'chases/game', (chases / sharedGames).toFixed(1), 'ms/game', ((Date.now() - ts) / sharedGames).toFixed(0));
}
