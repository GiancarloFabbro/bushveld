// Reference traces from the JavaScript game, in exactly the text format of rom/src/rules/trace.h.
// Usage: node rom/tests/ref-trace.js <games> [full] [first]
//   full  = also trace all card scores after every turn
const SV = require('../../js/engine.js');

const { ANIMAL_KEYS, HAB_KEYS, SIGHT_KEYS } = SV;
const LEVELS = ['easy', 'normal', 'hard'];

/** Same formula as create_test_game() in trace.h. */
function specFor(i) {
  const n = 1 + (i % 4);
  const cards = {};
  ANIMAL_KEYS.forEach((a, j) => (cards[a] = 'ABC'[(i + j * 2) % 3]));
  return {
    shared: n > 1 && i % 3 === 0, cards, seed: 1000 + i * 7,
    players: Array.from({ length: n }, (_, j) => ({ type: 'bot', level: LEVELS[(i + j) % 3] })),
  };
}

const animalIdx = (a) => (a ? ANIMAL_KEYS.indexOf(a) : -1);
const market = (g) => g.market.map((m) => `${m.tile ? +m.tile.id.slice(1) : -1}:${animalIdx(m.token)}`).join(',');

function traceGame(i, full) {
  const spec = specFor(i);
  const g = SV.createGame(spec);
  const out = [];
  out.push(`G ${i} ${g.players.length} ${g.shared ? 1 : 0} ${g.seed} ${spec.players.map((p) => LEVELS.indexOf(p.level)).join('')} ${ANIMAL_KEYS.map((a) => 'ABC'.indexOf(g.cards[a])).join('')}`);
  out.push(`S ${g.seasons.map((h) => HAB_KEYS.indexOf(h)).join(',')} ${g.sightings.map((k) => SIGHT_KEYS.indexOf(k)).join(',')} ${market(g)}`);
  let guard = 0;
  while (!g.finished && guard++ < 400) {
    const p = g.current;
    const wipe = SV.botWantsOverpop(g);
    const plan = SV.playBotTurn(g);
    if (!Number.isInteger(plan.v)) throw new Error(`game ${i}: bot value ${plan.v} is not whole`);
    const chase = plan.chase ? `${plan.chase.from}>${plan.chase.to}` : 'x';
    out.push(`T ${p} ${wipe ? 1 : 0} ${plan.tileIdx} ${plan.tokenIdx} ${plan.k} ${plan.rot} ${plan.tokenKey || 'x'} ${chase} ${plan.v}`);
    const pl = g.players[p];
    out.push(`A ${g.rs} ${market(g)} ${g.tileBag.length} ${g.tokenBag.length} ${pl.badges} ${pl.turns}`);
    for (const ev of g.events) {
      if (ev.type === 'season') out.push(`E s ${ev.season} ${ev.pts}`);
      else if (ev.type === 'sighting') out.push(`E k ${SIGHT_KEYS.indexOf(ev.key)} ${ev.pts}`);
      else if (ev.type === 'chase') out.push(`E c ${animalIdx(ev.animal)} ${ev.owner} ${ev.from}>${ev.to}`);
    }
    if (full) {
      const b = pl.board;
      const cards = ANIMAL_KEYS.flatMap((a) => ['A', 'B', 'C'].map((v) => SV.CARDS[a][v].score(b).points));
      const cors = HAB_KEYS.map((h) => SV.largestCorridor(b, h).size);
      const sights = SIGHT_KEYS.map((k) => SV.SIGHTINGS[k].progress(b));
      let line = `X ${p} ${cards.join(',')} ${cors.join(',')} ${sights.join(',')}`;
      if (g.shared) line += ' ' + SV.scoreSharedAll(b, g.cards, g.players.length).map((x) => x.total).join(',');
      out.push(line);
    }
  }
  SV.finalScores(g).forEach((f, p) => {
    out.push(`F ${p} ${f.grand} ${f.total} ${ANIMAL_KEYS.map((a) => f.animals[a].points).join(',')} ${HAB_KEYS.map((h) => f.habitats[h].size).join(',')} ${f.bonusTotal} ${f.badges} ${f.sightTotal} ${f.seasonTotal}`);
  });
  const text = out.join('\n') + '\n';
  let h = 0x811c9dc5 | 0;
  for (let c = 0; c < text.length; c++) h = Math.imul(h ^ text.charCodeAt(c), 16777619);
  return { text, hash: h };
}

if (require.main === module) {
  const games = +process.argv[2] || 20;
  const full = process.argv[3] === 'full';
  const first = +process.argv[4] || 0;
  let all = '';
  for (let i = first; i < first + games; i++) {
    const { text, hash } = traceGame(i, full);
    all += text + `H ${i} ${hash}\n`;
  }
  process.stdout.write(all);
}
module.exports = { traceGame, specFor };
