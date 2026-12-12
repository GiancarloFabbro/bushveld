/* Bushveld — languages. English and Dutch interface text, plus Dutch names and rules for the
   game data in core.js (swapped in place, so the rest of the code can keep reading SV.ANIMALS etc). */
(function (root) {
  'use strict';
  const SV = root.SV;
  const LANG_KEY = 'bushveld.lang';
  const LANGS = { en: 'English', nl: 'Nederlands' };

  // ---------------------------------------------------------------- interface text
  // {name} placeholders are filled by t(key, vars). Keys ending in .1 / .n are singular / plural.
  const STR = {
    en: {
      'you': 'You',
      'player': 'Player {n}',
      'lvl.easy': 'Easy', 'lvl.normal': 'Normal', 'lvl.hard': 'Hard',
      // title + static screens
      'title.eyebrow': 'A South African safari of tiles &amp; tokens',
      'title.tagline': 'Build a thriving reserve from savanna, fynbos, Karoo, forest and wetland — and give the Big Five a home.',
      'title.new': 'New Safari', 'title.continue': 'Continue', 'title.quick': 'Quick Solo', 'title.rules': 'How to Play',
      'title.best': 'Best solo reserve: {score} pts — {title}',
      'setup.back': '← Back', 'setup.title': 'Plan your safari', 'setup.rangers': 'Rangers', 'setup.add': '+ Add ranger',
      'setup.hint': '1–4 players. Mix humans (pass-and-play) and bots.', 'setup.reserve': 'Reserve',
      'setup.cards': 'Wildlife cards', 'setup.random': '🎲 Randomise', 'setup.fast': 'Fast bots', 'setup.hints': 'Show point previews',
      'setup.start': 'Begin the safari →', 'setup.name': 'Name', 'setup.type': 'Player type', 'setup.human': '🧑 Human',
      'setup.bot': '🤖 Bot · {lvl}', 'setup.remove': 'Remove',
      'mode.own': 'Own reserves', 'mode.ownDesc': 'Each ranger builds a private reserve. The classic race.',
      'mode.shared': 'Shared reserve', 'mode.sharedDesc': 'Everyone builds one reserve together. Herds are shared, predators chase, and badges can move rivals’ animals.',
      'mode.needs': ' Needs 2+ rangers.',
      'game.menu': 'Menu', 'game.rules': 'How to play', 'game.sound': 'Sound', 'game.waterhole': 'The Waterhole',
      'game.waterholeSub': 'choose a tile + animal', 'game.zoomIn': 'Zoom in', 'game.zoomOut': 'Zoom out', 'game.fit': 'Fit board',
      'game.guide': 'Field Guide', 'game.scores': 'Scores',
      'btn.anyPair': 'Any pair', 'btn.refresh': 'Refresh', 'btn.move': 'Move',
      'btn.anyPairTip': 'Spend a Ranger badge: take any tile with any animal',
      'btn.refreshTip': 'Spend a Ranger badge: replace any animals at the waterhole',
      'btn.moveTip': 'Spend a Ranger badge: move an animal to another tile',
      'lang.label': 'Language',
      // start
      'start.shared': 'One reserve, shared by all. Lead the herds — and keep an eye on the predators.',
      'start.solo': 'Welcome, ranger. 20 turns to build the finest reserve in the land.',
      'start.you': 'Safari begins! You go first.', 'start.other': 'Safari begins! {name} goes first.',
      // top bar + market
      'top.seeScores': 'See {poss} scores', 'top.viewReserve': 'View {poss} reserve', 'top.bag': '{n} tiles in the bag',
      'mk.press': 'Press {n}',
      'mk.crowd': 'Three <b>{plural}</b> crowd the waterhole. Shoo them away for free?',
      'mk.replace': 'Replace them', 'mk.keep': 'Keep', 'mk.badges': 'Ranger badges', 'mk.noBadges': 'none yet — fill Reserve tiles',
      'mk.scatter': 'The herd scatters — fresh animals arrive.', 'mk.freePick': '{shield} Ranger badge spent — free pick!',
      'mk.culled': '{shield} Ranger badge spent — new animals arrive',
      // board
      'bd.corridor': '{hab} corridor', 'bd.scoresOf': '{poss} scores', 'bd.backTo': 'Back to {name}',
      'bd.viewing': 'Viewing {poss} reserve', 'bd.reserveOf': '{poss} reserve',
      'chip.done': 'Seasons complete', 'chip.final': 'awaiting the final tally', 'chip.banked': 'banked', 'chip.worth': 'worth',
      'chip.left.1': '{n} turn left', 'chip.left.n': '{n} turns left',
      'fl.moved': 'moved', 'fl.chased': 'chased',
      'tk.noRoom': 'No tile has room for this {animal} — release it back to the wild.',
      'tk.badge': '{shield} Reserve filled — Ranger badge earned!',
      'tk.canChase': '{icon} Your {animal} can chase a rival’s animal away — tap one, or skip.',
      'ev.chased': '{icon} {nm} chased {whose} {animal} away!', 'ev.your': 'your',
      'ev.sighting': '{bino} Sighting!', 'ev.spotted': '{bino} {nm} spotted <b>{name}</b> (+{pts})',
      'ev.seasonEnds': '{icon} {season} ends', 'ev.seasonSub': '{nm}: <b>+{pts}</b> for animals in the {hab} corridor',
      'ev.fieldNote': 'Field note:', 'ev.turn': '{dot} {poss} turn',
      'bot.scatter': '{name} scatters a crowded herd at the waterhole', 'bot.freePick': '{name} spends a Ranger badge on a free pick',
      'bot.settled': '{icon} {name} settled {an} <b>{d}</b>', 'bot.released': '{name} released {an}',
      // action bar
      'ab.over': 'The safari is over', 'ab.results': 'See results', 'ab.tracking': '{name} is tracking…', 'ab.bot': 'Bot · {lvl}',
      'ab.theirTurn': 'It’s {poss} turn', 'ab.goBoard': 'Go to board', 'ab.undo': '↶ Undo', 'ab.undoTip': 'Undo everything this turn',
      'ab.pick': 'Free pick: tap any tile, then any animal', 'ab.costs': 'Costs 1 Ranger badge', 'ab.cancel': 'Cancel',
      'ab.moveTo': 'Now tap a glowing tile to move it there', 'ab.moveAny': 'Tap any animal — yours or a rival’s — to move it',
      'ab.moveOwn': 'Tap one of your animals to relocate', 'ab.moveCost': 'Costs 1 Ranger badge · no badge from the new tile',
      'ab.cull': 'Tap the animals you want to replace', 'ab.cullBtn': 'Replace {n}',
      'ab.choose': 'Choose a tile + animal at the waterhole', 'ab.turnOf': 'Turn {n} of {total}', 'ab.keys': ' · keys 1–4',
      'ab.placeTile': 'Place your tile — tap a <b>+</b> space', 'ab.touchShared': 'It must touch the shared reserve',
      'ab.touchOwn': 'It must touch your reserve', 'ab.reserveTile': 'Reserve tile', 'ab.tapRotate': 'Tap the tile to rotate',
      'ab.rotKeys': ' · Q/E rotate · Enter place', 'ab.rotL': 'Rotate (Q)', 'ab.rotR': 'Rotate (E)', 'ab.place': '✓ Place',
      'ab.chase': 'Predator’s Chase', 'ab.chaseTo': 'tap a glowing tile to send it there',
      'ab.chasePick': 'tap a rival animal next to your {pred}', 'ab.chaseSub': 'Optional · it stays theirs, but leaves its herd',
      'ab.skip': 'Skip', 'ab.placeAnimal': 'Place the {icon} {animal} on a glowing tile',
      'ab.reserveBadge': 'Reserve tiles (🛡) give a Ranger badge', 'ab.release': 'Release it',
      'ab.noHome': 'No home for the {icon} {animal}', 'ab.releaseWild': 'Release it back to the wild',
      // side panel
      'sd.parts': 'Wildlife {w} · Habitats {h}<br>Seasons {s} · Sightings {v}<br>Badges {b}<br><i>+ corridor bonuses at the end</i>',
      'sd.cards': 'Wildlife cards · <span class="hov">hover</span><span class="tap">tap</span> to inspect',
      'sd.corridors': 'Largest corridors · 1 pt per tile', 'sd.corridorsShared': 'Largest corridors · 1 pt per tile you laid',
      'sd.sightShared': 'Sightings · first to spot it +{n} — then it’s gone',
      'sd.sightSolo': 'Sightings · first to spot by turn {by}: +{fast}, later +{slow}',
      'sd.sightMulti': 'Sightings · first to spot +{first}, later +{later}',
      'sd.spottedBy': 'Spotted by {name}', 'sd.spotted': 'Spotted!',
      'sd.season': 'Season {n} of 4', 'sd.ruleOwn': 'At season’s end score 1 per animal in your largest {hab} corridor.',
      'sd.ruleShared': 'At season’s end score 1 per animal of yours in the largest {hab} corridor.',
      'sd.allDone': 'All seasons complete.', 'sd.ends.1': 'Ends in <b>{n}</b> turn.', 'sd.ends.n': 'Ends in <b>{n}</b> turns.',
      'sd.scored': ' — scored {n}', 'sd.fieldNote': 'Field note · {title}',
      // menu
      'mn.camp': 'Camp', 'mn.saved': 'Your game is saved automatically after every turn.', 'mn.back': 'Back to the bush',
      'mn.rules': 'How to play', 'mn.hints': 'Show point previews when placing animals', 'mn.fast': 'Fast bots',
      'mn.watch': 'Watch bots play on their own boards', 'mn.sound': 'Sound &amp; ambience', 'mn.coach': 'Replay the tutorial tips',
      'mn.new': 'New safari', 'mn.home': 'Save &amp; return to title',
      // results
      'rs.permit': 'Conservation Permit · Bushveld Parks Board', 'rs.points': 'points', 'rs.newBest': ' <b>New personal best!</b>',
      'rs.more': '{n} more for <b>{title}</b>.', 'rs.champion': 'Champion of the safari', 'rs.headRanger': 'Head Ranger',
      'rs.goneBush': 'Gone bush!', 'rs.tied': 'Tied on points — won on Ranger badges.',
      'rs.sharedWin': '{reserve} thrives — and {names} led the herds.', 'rs.win': '{reserve} is the finest reserve in the land.',
      'rs.reserveName': '{a} {b} Reserve', 'rs.wildlife': 'Wildlife', 'rs.habitats': 'Habitats + bonus', 'rs.sightings': 'Sightings',
      'rs.seasons': 'Seasons', 'rs.badges': 'Ranger badges', 'rs.total': 'Total', 'rs.view': 'View reserves', 'rs.newSetup': 'New setup',
      'rs.again': 'Play again',
      // coach
      'co.0': '<b>1 · Draft.</b> Each turn take one landscape tile <i>and</i> the animal beside it from the Waterhole. Tap a pair.',
      'co.1': '<b>2 · Explore.</b> Tap a <b>+</b> space to lay your tile beside your reserve.',
      'co.2': '<b>Rotate to connect.</b> Green edges join habitats into corridors — your biggest corridor of each habitat scores 1 per tile. Tap the tile to spin it, then <b>Place</b>.',
      'co.3': '<b>3 · Settle.</b> Glowing tiles can take this animal; the bubbles preview the points. 🛡 Reserve tiles also give a Ranger badge.',
      'co.4': '<b>Score patterns.</b> Each species scores by its card. Hover or tap a card to see exactly which animals score. Race for the <b>Sightings</b> too!',
      'co.5': '<b>Seasons.</b> Every 5 turns a season ends and you score 1 point per animal in your largest corridor of its habitat. The dashed outline on your board shows that corridor; previews show the season gain.',
      'co.6': '<b>Ranger badges</b> buy flexibility: take any tile with any animal, refresh the Waterhole, or move an animal. Have a great safari!',
      'co.skip': 'Skip tips', 'co.done': 'Done', 'co.ok': 'Got it',
      // rules
      'ru.fig1': 'Dual tile: two habitats, a choice of animals', 'ru.fig2': 'Reserve tile (🛡): one habitat, one animal',
      'ru.fig3': 'Settling a Reserve earns a Ranger badge',
      'ru.body': `<h2>How to play Bushveld</h2>
      <p>You are a ranger building a private game reserve. Over <b>20 turns</b> you add landscape tiles and settle animals on them. Score points for the wildlife patterns on the five <b>Wildlife cards</b> and for your biggest connected <b>habitat corridors</b>.</p>
      {chips}
      <h3>Your turn</h3>
      <ol>
        <li><b>Draft.</b> Take one tile + animal pair from the Waterhole.</li>
        <li><b>Place the tile</b> next to your reserve. Rotate it so habitats line up — matching edges glow green.</li>
        <li><b>Place the animal</b> on any empty tile showing that animal’s icon — or release it back into the bag.</li>
      </ol>
      {figures}
      <h3>Crowding at the waterhole</h3>
      <p>If all four animals on offer match, they are replaced automatically. If three match, you may replace those three for free once at the start of your turn.</p>
      <h3>Ranger badges</h3>
      <p>Earn one each time you place an animal on a Reserve tile. Spend one to <b>take any tile with any animal</b>, to <b>replace any number of animals</b> at the waterhole, or to <b>move one of your animals</b> to another tile that accepts it. Unspent badges are worth 1 point each.</p>
      <h3>Seasons</h3>
      <p>The safari runs through four seasons of 5 turns — Summer Rains, Autumn Migration, Dry Winter and Spring Bloom. Each favours one habitat (shown in the Field Guide). When a season ends, you score <b>1 point per animal standing in your largest corridor of that habitat</b>. Plan ahead: the next season’s habitat is visible on the season track.</p>
      <h3>Sightings</h3>
      <p>Three public goals are drawn each game. The first ranger to achieve one scores +{first} (everyone who gets it that same round too); later rangers score +{later}. Solo: +{soloFast} by turn {soloBy}, +{soloSlow} after. Point previews show a binocular bonus when a placement would complete one.</p>
      <h3>Scoring</h3>
      <ul>
        <li><b>Wildlife cards</b> — each species scores by its card (A, B or C, chosen at setup). Hover a card during play to see exactly which animals are scoring.</li>
        <li><b>Habitat corridors</b> — for each habitat, your single largest group of connected tiles scores 1 point per tile. Tiles connect when the touching edges share a habitat.</li>
        <li><b>Corridor bonus</b> — with 2 players, the largest corridor of each habitat earns +3 (tie +2 each). With 3–4 players: +4 for largest, +2 for second (tie for largest: +3 each). Solo: +2 for every corridor of 6+ tiles.</li>
        <li><b>Seasons &amp; Sightings</b> — as above.</li>
        <li><b>Ranger badges</b> — 1 point each.</li>
      </ul>
      <h3>Shared reserve mode (2–4 rangers)</h3>
      <p>Everyone builds <b>one reserve together</b>. Tiles carry a small flag and animals a coloured collar showing who placed them.</p>
      <ul>
        <li><b>Open range</b> — lay your tile anywhere touching the reserve, and settle your animal on any empty tile that shows it, even one a rival laid.</li>
        <li><b>Shared herds</b> — wildlife cards look at <i>all</i> animals. Each scoring group pays its <b>herd leader</b> (most animals in it, ties all lead) in full; everyone else with an animal in it scores half, rounded down. Single-animal patterns pay the animal’s owner, but count every neighbour. <i>{sanctuary}</i> counts your own lone rhinos; <i>{matriarch}</i> scores the largest herd you have an elephant in.</li>
        <li><b>Corridors</b> — each habitat’s largest corridor pays 1 point per tile you laid in it, and the corridor bonus goes to whoever laid the most tiles in it.</li>
        <li><b>Predator’s Chase</b> — when you settle a lion or leopard you may chase one rival animal next to it (not a lion or leopard) to an empty tile within 2 spaces that accepts it. It stays theirs, but it leaves its herd.</li>
        <li><b>Ranger Move</b> — a badge can move <i>any</i> animal, yours or a rival’s.</li>
        <li><b>Seasons</b> — you score 1 per animal of yours in the season’s largest corridor. <b>Sightings</b> pay +{shared} to the first ranger to complete them, then close.</li>
      </ul>
      <h3>The wildlife cards</h3>
      <ul>{cards}</ul>
      <h3>Solo ranks</h3>
      <p>{ranks}</p>
      <div class="row"><button class="btn primary" data-act="close">Got it</button></div>`,
    },
    nl: {
      'you': 'Jij',
      'player': 'Speler {n}',
      'lvl.easy': 'Makkelijk', 'lvl.normal': 'Normaal', 'lvl.hard': 'Moeilijk',
      'title.eyebrow': 'Een Zuid-Afrikaanse safari met tegels &amp; fiches',
      'title.tagline': 'Bouw een bloeiend reservaat van savanne, fynbos, Karoo, bos en wetland — en geef de Big Five een thuis.',
      'title.new': 'Nieuwe safari', 'title.continue': 'Verder spelen', 'title.quick': 'Snel solo', 'title.rules': 'Spelregels',
      'title.best': 'Beste solo-reservaat: {score} punten — {title}',
      'setup.back': '← Terug', 'setup.title': 'Plan je safari', 'setup.rangers': 'Rangers', 'setup.add': '+ Ranger toevoegen',
      'setup.hint': '1–4 spelers. Combineer mensen (om de beurt op één apparaat) en bots.', 'setup.reserve': 'Reservaat',
      'setup.cards': 'Wildkaarten', 'setup.random': '🎲 Willekeurig', 'setup.fast': 'Snelle bots', 'setup.hints': 'Puntvoorspellingen tonen',
      'setup.start': 'Begin de safari →', 'setup.name': 'Naam', 'setup.type': 'Soort speler', 'setup.human': '🧑 Mens',
      'setup.bot': '🤖 Bot · {lvl}', 'setup.remove': 'Verwijderen',
      'mode.own': 'Eigen reservaten', 'mode.ownDesc': 'Elke ranger bouwt een eigen reservaat. De klassieke race.',
      'mode.shared': 'Gedeeld reservaat', 'mode.sharedDesc': 'Iedereen bouwt samen aan één reservaat. Kuddes worden gedeeld, roofdieren jagen, en met badges verplaats je dieren van rivalen.',
      'mode.needs': ' Vereist 2+ rangers.',
      'game.menu': 'Menu', 'game.rules': 'Spelregels', 'game.sound': 'Geluid', 'game.waterhole': 'De drinkplaats',
      'game.waterholeSub': 'kies een tegel + dier', 'game.zoomIn': 'Inzoomen', 'game.zoomOut': 'Uitzoomen', 'game.fit': 'Hele bord tonen',
      'game.guide': 'Veldgids', 'game.scores': 'Scores',
      'btn.anyPair': 'Vrije keuze', 'btn.refresh': 'Verversen', 'btn.move': 'Verplaats',
      'btn.anyPairTip': 'Besteed een rangerbadge: neem een willekeurige tegel met een willekeurig dier',
      'btn.refreshTip': 'Besteed een rangerbadge: vervang dieren bij de drinkplaats',
      'btn.moveTip': 'Besteed een rangerbadge: verplaats een dier naar een andere tegel',
      'lang.label': 'Taal',
      'start.shared': 'Eén reservaat, gedeeld door iedereen. Leid de kuddes — en houd de roofdieren in de gaten.',
      'start.solo': 'Welkom, ranger. 20 beurten om het mooiste reservaat van het land te bouwen.',
      'start.you': 'De safari begint! Jij begint.', 'start.other': 'De safari begint! {name} begint.',
      'top.seeScores': 'Bekijk {poss} scores', 'top.viewReserve': 'Bekijk {poss} reservaat', 'top.bag': '{n} tegels in de zak',
      'mk.press': 'Druk op {n}',
      'mk.crowd': 'Drie <b>{plural}</b> verdringen zich bij de drinkplaats. Gratis wegjagen?',
      'mk.replace': 'Vervangen', 'mk.keep': 'Houden', 'mk.badges': 'Rangerbadges', 'mk.noBadges': 'nog geen — vul reservaattegels',
      'mk.scatter': 'De kudde verspreidt zich — er komen nieuwe dieren.', 'mk.freePick': '{shield} Rangerbadge besteed — vrije keuze!',
      'mk.culled': '{shield} Rangerbadge besteed — er komen nieuwe dieren',
      'bd.corridor': '{hab}-corridor', 'bd.scoresOf': '{poss} scores', 'bd.backTo': 'Terug naar {name}',
      'bd.viewing': 'Je bekijkt {poss} reservaat', 'bd.reserveOf': '{poss} reservaat',
      'chip.done': 'Seizoenen voorbij', 'chip.final': 'wacht op de eindtelling', 'chip.banked': 'behaald', 'chip.worth': 'waard',
      'chip.left.1': 'nog {n} beurt', 'chip.left.n': 'nog {n} beurten',
      'fl.moved': 'verplaatst', 'fl.chased': 'verjaagd',
      'tk.noRoom': 'Geen enkele tegel heeft plek voor {an} — laat het dier vrij.',
      'tk.badge': '{shield} Reservaat gevuld — rangerbadge verdiend!',
      'tk.canChase': '{icon} Je {animal} kan een dier van een rivaal verjagen — tik er een aan, of sla over.',
      'ev.chased': '{icon} {nm} heeft {whose} {animal} verjaagd!', 'ev.your': 'jouw',
      'ev.sighting': '{bino} Waarneming!', 'ev.spotted': '{bino} {nm} zag <b>{name}</b> (+{pts})',
      'ev.seasonEnds': '{icon} {season} is voorbij', 'ev.seasonSub': '{nm}: <b>+{pts}</b> voor dieren in de {hab}-corridor',
      'ev.fieldNote': 'Veldnotitie:', 'ev.turn': '{dot} {poss} beurt',
      'bot.scatter': '{name} jaagt een drukke kudde bij de drinkplaats weg', 'bot.freePick': '{name} besteedt een rangerbadge aan een vrije keuze',
      'bot.settled': '{icon} {name} plaatste {an} <b>{d}</b>', 'bot.released': '{name} liet {an} vrij',
      'ab.over': 'De safari is voorbij', 'ab.results': 'Bekijk de uitslag', 'ab.tracking': '{name} is op spoor…', 'ab.bot': 'Bot · {lvl}',
      'ab.theirTurn': '{poss} beurt', 'ab.goBoard': 'Naar het bord', 'ab.undo': '↶ Ongedaan', 'ab.undoTip': 'Maak deze hele beurt ongedaan',
      'ab.pick': 'Vrije keuze: tik een tegel aan en daarna een dier', 'ab.costs': 'Kost 1 rangerbadge', 'ab.cancel': 'Annuleren',
      'ab.moveTo': 'Tik nu op een oplichtende tegel om het daarheen te verplaatsen', 'ab.moveAny': 'Tik op een dier — van jou of van een rivaal — om het te verplaatsen',
      'ab.moveOwn': 'Tik op een van je dieren om het te verplaatsen', 'ab.moveCost': 'Kost 1 rangerbadge · geen badge van de nieuwe tegel',
      'ab.cull': 'Tik op de dieren die je wilt vervangen', 'ab.cullBtn': 'Vervang {n}',
      'ab.choose': 'Kies een tegel + dier bij de drinkplaats', 'ab.turnOf': 'Beurt {n} van {total}', 'ab.keys': ' · toetsen 1–4',
      'ab.placeTile': 'Leg je tegel — tik op een <b>+</b>-vak', 'ab.touchShared': 'Hij moet aan het gedeelde reservaat grenzen',
      'ab.touchOwn': 'Hij moet aan je reservaat grenzen', 'ab.reserveTile': 'Reservaattegel', 'ab.tapRotate': 'Tik op de tegel om te draaien',
      'ab.rotKeys': ' · Q/E draaien · Enter leggen', 'ab.rotL': 'Draaien (Q)', 'ab.rotR': 'Draaien (E)', 'ab.place': '✓ Leggen',
      'ab.chase': 'Roofdierjacht', 'ab.chaseTo': 'tik op een oplichtende tegel om het daarheen te sturen',
      'ab.chasePick': 'tik op een dier van een rivaal naast je {pred}', 'ab.chaseSub': 'Optioneel · het blijft van hen, maar verlaat zijn kudde',
      'ab.skip': 'Overslaan', 'ab.placeAnimal': 'Zet {icon} {animal} op een oplichtende tegel',
      'ab.reserveBadge': 'Reservaattegels (🛡) geven een rangerbadge', 'ab.release': 'Vrijlaten',
      'ab.noHome': 'Geen plek voor {icon} {animal}', 'ab.releaseWild': 'Laat het dier vrij in het wild',
      'sd.parts': 'Wild {w} · Habitats {h}<br>Seizoenen {s} · Waarnemingen {v}<br>Badges {b}<br><i>+ corridorbonussen aan het eind</i>',
      'sd.cards': 'Wildkaarten · <span class="hov">wijs aan</span><span class="tap">tik</span> om te bekijken',
      'sd.corridors': 'Grootste corridors · 1 punt per tegel', 'sd.corridorsShared': 'Grootste corridors · 1 punt per tegel die jij legde',
      'sd.sightShared': 'Waarnemingen · wie het eerst ziet +{n} — daarna is het weg',
      'sd.sightSolo': 'Waarnemingen · gezien tot beurt {by}: +{fast}, later +{slow}',
      'sd.sightMulti': 'Waarnemingen · wie het eerst ziet +{first}, later +{later}',
      'sd.spottedBy': 'Gezien door {name}', 'sd.spotted': 'Gezien!',
      'sd.season': 'Seizoen {n} van 4', 'sd.ruleOwn': 'Aan het eind van het seizoen scoor je 1 per dier in je grootste {hab}-corridor.',
      'sd.ruleShared': 'Aan het eind van het seizoen scoor je 1 per dier van jou in de grootste {hab}-corridor.',
      'sd.allDone': 'Alle seizoenen zijn voorbij.', 'sd.ends.1': 'Eindigt over <b>{n}</b> beurt.', 'sd.ends.n': 'Eindigt over <b>{n}</b> beurten.',
      'sd.scored': ' — {n} gescoord', 'sd.fieldNote': 'Veldnotitie · {title}',
      'mn.camp': 'Kamp', 'mn.saved': 'Je spel wordt na elke beurt automatisch opgeslagen.', 'mn.back': 'Terug de bush in',
      'mn.rules': 'Spelregels', 'mn.hints': 'Puntvoorspellingen tonen bij het plaatsen van dieren', 'mn.fast': 'Snelle bots',
      'mn.watch': 'Bots op hun eigen bord zien spelen', 'mn.sound': 'Geluid &amp; sfeer', 'mn.coach': 'Uitleg-tips opnieuw tonen',
      'mn.new': 'Nieuwe safari', 'mn.home': 'Opslaan &amp; terug naar het begin',
      'rs.permit': 'Natuurvergunning · Bushveld Parkenbeheer', 'rs.points': 'punten', 'rs.newBest': ' <b>Nieuw persoonlijk record!</b>',
      'rs.more': 'Nog {n} voor <b>{title}</b>.', 'rs.champion': 'Kampioen van de safari', 'rs.headRanger': 'Hoofdranger',
      'rs.goneBush': 'De bush in!', 'rs.tied': 'Gelijk op punten — gewonnen op rangerbadges.',
      'rs.sharedWin': '{reserve} bloeit — en {names} leidde de kuddes.', 'rs.win': '{reserve} is het mooiste reservaat van het land.',
      'rs.reserveName': 'Reservaat {a} {b}', 'rs.wildlife': 'Wild', 'rs.habitats': 'Habitats + bonus', 'rs.sightings': 'Waarnemingen',
      'rs.seasons': 'Seizoenen', 'rs.badges': 'Rangerbadges', 'rs.total': 'Totaal', 'rs.view': 'Bekijk het bord', 'rs.newSetup': 'Nieuwe opzet',
      'rs.again': 'Opnieuw spelen',
      'co.0': '<b>1 · Kies.</b> Neem elke beurt één landschapstegel <i>en</i> het dier ernaast van de drinkplaats. Tik op een paar.',
      'co.1': '<b>2 · Verken.</b> Tik op een <b>+</b>-vak om je tegel naast je reservaat te leggen.',
      'co.2': '<b>Draai om te verbinden.</b> Groene randen verbinden habitats tot corridors — je grootste corridor van elk habitat scoort 1 per tegel. Tik op de tegel om hem te draaien en daarna op <b>Leggen</b>.',
      'co.3': '<b>3 · Plaats.</b> Oplichtende tegels kunnen dit dier hebben; de bubbels tonen de punten. 🛡 Reservaattegels geven ook een rangerbadge.',
      'co.4': '<b>Scoor patronen.</b> Elke soort scoort volgens zijn kaart. Wijs een kaart aan of tik erop om precies te zien welke dieren scoren. Ga ook voor de <b>Waarnemingen</b>!',
      'co.5': '<b>Seizoenen.</b> Elke 5 beurten eindigt een seizoen en scoor je 1 punt per dier in je grootste corridor van dat habitat. De stippellijn op je bord toont die corridor; de voorspellingen tonen wat het seizoen oplevert.',
      'co.6': '<b>Rangerbadges</b> geven je speelruimte: neem een tegel met een willekeurig dier, ververs de drinkplaats of verplaats een dier. Fijne safari!',
      'co.skip': 'Tips overslaan', 'co.done': 'Klaar', 'co.ok': 'Begrepen',
      'ru.fig1': 'Dubbele tegel: twee habitats, keuze uit dieren', 'ru.fig2': 'Reservaattegel (🛡): één habitat, één dier',
      'ru.fig3': 'Een reservaattegel vullen levert een rangerbadge op',
      'ru.body': `<h2>Zo speel je Bushveld</h2>
      <p>Je bent een ranger die een eigen wildreservaat bouwt. In <b>20 beurten</b> leg je landschapstegels en plaats je er dieren op. Je scoort punten voor de patronen op de vijf <b>wildkaarten</b> en voor je grootste aaneengesloten <b>habitatcorridors</b>.</p>
      {chips}
      <h3>Je beurt</h3>
      <ol>
        <li><b>Kies.</b> Neem één paar van tegel + dier van de drinkplaats.</li>
        <li><b>Leg de tegel</b> naast je reservaat. Draai hem zodat de habitats aansluiten — passende randen lichten groen op.</li>
        <li><b>Plaats het dier</b> op een lege tegel met het symbool van dat dier — of laat het terug in de zak.</li>
      </ol>
      {figures}
      <h3>Drukte bij de drinkplaats</h3>
      <p>Zijn alle vier de aangeboden dieren gelijk, dan worden ze automatisch vervangen. Zijn er drie gelijk, dan mag je die drie aan het begin van je beurt één keer gratis vervangen.</p>
      <h3>Rangerbadges</h3>
      <p>Je krijgt er een telkens als je een dier op een reservaattegel plaatst. Besteed er een om <b>een willekeurige tegel met een willekeurig dier te nemen</b>, om <b>zoveel dieren als je wilt te vervangen</b> bij de drinkplaats, of om <b>een van je dieren te verplaatsen</b> naar een andere tegel die het accepteert. Elke ongebruikte badge is 1 punt waard.</p>
      <h3>Seizoenen</h3>
      <p>De safari kent vier seizoenen van 5 beurten — bijvoorbeeld Zomerregens, Herfsttrek, Droge winter en Lentebloei. Elk seizoen hoort bij één habitat (zie de veldgids). Aan het eind van een seizoen scoor je <b>1 punt per dier in je grootste corridor van dat habitat</b>. Plan vooruit: het habitat van het volgende seizoen staat al op de seizoensbalk.</p>
      <h3>Waarnemingen</h3>
      <p>Elk spel worden drie openbare doelen getrokken. De eerste ranger die er een haalt scoort +{first} (en iedereen die het in dezelfde ronde haalt ook); latere rangers scoren +{later}. Solo: +{soloFast} tot en met beurt {soloBy}, daarna +{soloSlow}. De puntvoorspellingen tonen een verrekijker als een zet er een voltooit.</p>
      <h3>Puntentelling</h3>
      <ul>
        <li><b>Wildkaarten</b> — elke soort scoort volgens zijn kaart (A, B of C, gekozen bij de opzet). Wijs tijdens het spel een kaart aan om precies te zien welke dieren scoren.</li>
        <li><b>Habitatcorridors</b> — per habitat scoort je grootste groep verbonden tegels 1 punt per tegel. Tegels zijn verbonden als de aangrenzende randen hetzelfde habitat hebben.</li>
        <li><b>Corridorbonus</b> — met 2 spelers levert de grootste corridor van elk habitat +3 op (gelijkspel +2 elk). Met 3–4 spelers: +4 voor de grootste, +2 voor de tweede (gelijkspel om de grootste: +3 elk). Solo: +2 voor elke corridor van 6+ tegels.</li>
        <li><b>Seizoenen &amp; waarnemingen</b> — zie hierboven.</li>
        <li><b>Rangerbadges</b> — 1 punt per stuk.</li>
      </ul>
      <h3>Gedeeld reservaat (2–4 rangers)</h3>
      <p>Iedereen bouwt <b>samen aan één reservaat</b>. Tegels hebben een vlaggetje en dieren een gekleurde halsband die laat zien wie ze plaatste.</p>
      <ul>
        <li><b>Vrij terrein</b> — leg je tegel overal tegen het reservaat aan, en plaats je dier op elke lege tegel die het toont, ook als een rivaal die tegel legde.</li>
        <li><b>Gedeelde kuddes</b> — wildkaarten kijken naar <i>alle</i> dieren. Elke scorende groep betaalt de <b>kudde-leider</b> (de meeste dieren erin; bij gelijkspel leidt iedereen) volledig uit; iedereen anders met een dier erin scoort de helft, naar beneden afgerond. Patronen van één dier betalen de eigenaar, maar alle buren tellen mee. <i>{sanctuary}</i> telt alleen je eigen losse neushoorns; <i>{matriarch}</i> scoort de grootste kudde waarin jij een olifant hebt.</li>
        <li><b>Corridors</b> — de grootste corridor van elk habitat betaalt 1 punt per tegel die jij erin legde, en de corridorbonus gaat naar wie er de meeste tegels in legde.</li>
        <li><b>Roofdierjacht</b> — plaats je een leeuw of luipaard, dan mag je één dier van een rivaal ernaast (geen leeuw of luipaard) verjagen naar een lege tegel binnen 2 vakken die het accepteert. Het blijft van de rivaal, maar het verlaat zijn kudde.</li>
        <li><b>Rangerzet</b> — met een badge verplaats je <i>elk</i> dier, van jou of van een rivaal.</li>
        <li><b>Seizoenen</b> — je scoort 1 per dier van jou in de grootste corridor van het seizoen. <b>Waarnemingen</b> leveren +{shared} op voor de eerste ranger die ze voltooit; daarna sluiten ze.</li>
      </ul>
      <h3>De wildkaarten</h3>
      <ul>{cards}</ul>
      <h3>Solo-rangen</h3>
      <p>{ranks}</p>
      <div class="row"><button class="btn primary" data-act="close">Begrepen</button></div>`,
    },
  };

  // ---------------------------------------------------------------- Dutch game data
  const NL = {
    habitats: {
      savanna: ['Savanne', 'De laagveld-savanne van Kruger beslaat bijna 2 miljoen hectare gras en acaciabos.'],
      fynbos: ['Fynbos', 'Fynbos is voor zijn oppervlakte het rijkste plantenrijk op aarde — meer dan 9.000 soorten, waarvan 70% nergens anders voorkomt.'],
      karoo: ['Karoo', 'De naam Karoo komt van een Khoekhoe-woord dat "land van dorst" betekent.'],
      forest: ['Bos', 'Afromontane bossen zoals dat van Knysna hebben geelhoutbomen die meer dan 800 jaar oud kunnen worden.'],
      wetland: ['Wetland', 'iSimangaliso Wetland Park was het eerste werelderfgoed van Zuid-Afrika, thuis van nijlpaarden, krokodillen en flamingo’s.'],
    },
    animals: {
      lion: ['Leeuw', 'Leeuwen', 'Het gebrul van een leeuw is tot 8 km ver over de savanne te horen.'],
      elephant: ['Olifant', 'Olifanten', 'Olifantenkuddes worden geleid door het oudste vrouwtje — de matriarch — die waterbronnen tientallen jaren onthoudt.'],
      rhino: ['Neushoorn', 'Neushoorns', 'Zuid-Afrika beschermt ongeveer 80% van alle neushoorns die nog in de wereld leven.'],
      leopard: ['Luipaard', 'Luipaarden', 'Luipaarden slepen prooien tot twee keer hun eigen gewicht een boom in, buiten bereik van leeuwen en hyena’s.'],
      buffalo: ['Buffel', 'Buffels', 'Kaapse buffelkuddes kunnen meer dan 1.000 dieren tellen en verdrijven samen leeuwen.'],
    },
    // [name, short, text, table labels (null = keep)]
    cards: {
      lion: {
        A: ['Roedel', 'Groepen scoren naar grootte', 'Elke groep aangrenzende leeuwen scoort naar zijn grootte.'],
        B: ['Coalitie', 'Groepen van precies 2 of 3', 'Elke groep van precies 2 leeuwen scoort 6 en van precies 3 leeuwen 11. Andere groepsgroottes scoren niets.', ['2', '3', 'anders']],
        C: ['Roedelgebied', 'Prooi rond de roedel', 'Elke groep van 2 of meer leeuwen scoort 3 per andere soort naast de groep. Losse leeuwen scoren niets.', ['per soort', 'groepsgrootte']],
      },
      elephant: {
        A: ['Trekroute', 'Groepen op een rechte lijn', 'Een groep olifanten scoort alleen als ze allemaal op één rechte lijn staan.'],
        B: ['Matriarchkudde', 'Alleen je grootste kudde', 'Alleen je allergrootste groep olifanten scoort, naar zijn grootte.'],
        C: ['Samenkomst bij het water', 'Dicht bij water, dicht bij familie', 'Elke olifant scoort 1 als zijn tegel of een tegel ernaast wetland heeft, +1 voor elke olifant ernaast (tot 3).', ['wetland', 'per olifant', 'max']],
      },
      rhino: {
        A: ['Toevluchtsoord', 'Neushoorns zonder neushoornburen', 'Tel je neushoorns zonder andere neushoorn ernaast. Je scoort naar hoeveel het er zijn.'],
        B: ['Graasgebied', 'Habitats rond losse neushoorns', 'Elke neushoorn zonder neushoorn ernaast scoort 1 per verschillend habitat op zijn eigen tegel en de 6 tegels eromheen (max 4).', ['per habitat', 'max']],
        C: ['Ossenpikkervrienden', 'Losse neushoorns naast buffels', 'Elke neushoorn zonder neushoorn ernaast scoort 2 voor elke buffel ernaast (tot 2 buffels), plus 1.', ['0 buffels', '1', '2+']],
      },
      leopard: {
        A: ['Hinderlaag', 'Verschillende prooi ernaast', 'Elk luipaard zonder luipaard ernaast scoort naar het aantal verschillende andere dieren ernaast.'],
        B: ['Uitkijkpost', 'Los luipaard, variatie binnen 2', 'Elk luipaard zonder ander luipaard binnen 2 vakken scoort naar het aantal verschillende andere dieren binnen 2 vakken.'],
        C: ['Bosschaduw', 'Luipaarden houden van bomen', 'Elk luipaard zonder luipaard ernaast scoort 2 als zijn tegel bos heeft, +1 per verschillende soort ernaast.', ['in bos', 'per soort']],
      },
      buffalo: {
        A: ['Donderende kudde', 'Buffels houden van gezelschap', 'Elke buffel scoort naar het aantal andere buffels ernaast.'],
        B: ['Graasgronden', 'Kuddes over veel habitats', 'Elke groep van 2 of meer buffels scoort 3 per verschillend habitat op de tegels waar hij staat.', ['per habitat', 'groepsgrootte']],
        C: ['Modderbad', 'Kuddes die het water bereiken', 'Elke groep buffels scoort 3 per buffel als een van zijn tegels wetland heeft, anders 1 per buffel.', ['natte kudde', 'droge kudde'], ['3 elk', '1 elk']],
      },
    },
    sightings: {
      bigfive: ['Big Five-waarneming', 'Alle vijf soorten op één tegel en de zes tegels eromheen.'],
      refuge: ['Neushoorntoevlucht', '3 neushoorns, elk op een reservaattegel.'],
      predator: ['Roofdier & prooi', '3 buffels, elk naast een leeuw of luipaard.'],
      gathering: ['Drukte bij de drinkplaats', 'Een wetlandtegel waarvan alle zes buurtegels dieren hebben.'],
      conservancy: ['Natuurbeheer', 'Dieren op 5 reservaattegels.'],
      herds: ['Grote kuddes', 'Een groep van 3+ olifanten en een groep van 3+ buffels.'],
      river: ['Rivier van het leven'], bloom: ['Fynbos in bloei'], plains: ['Gouden vlakten'], karoo: ['Karoo-oversteek'], forest: ['Oerbos'],
    },
    corridorHab: { river: 'wetland', bloom: 'fynbos', plains: 'savanna', karoo: 'karoo', forest: 'forest' },
    seasons: {
      wetland: ['Zomerregens', 'Stormen trekken binnen, pannen lopen vol en de wetlands wemelen van leven.'],
      forest: ['Mistseizoen', 'Zeemist drijft de Afromontane bossen in.'],
      savanna: ['Herfsttrek', 'Kuddes trekken over het gouden gras.'],
      karoo: ['Droge winter', 'Water is schaars; de taaie Karoo komt tot zijn recht.'],
      fynbos: ['Lentebloei', 'Protea’s en madeliefjes bedekken de Kaap.'],
    },
    ranks: [
      ['Dagjesmens', 'Je zag wat impala’s. Leuk.'],
      ['Wildspotter', 'Een scherp oog — de bush gaat voor je open.'],
      ['Veldgids', 'Gasten zouden je graag volgen op een wandelsafari.'],
      ['Spoorzoeker', 'Je leest sporen als een boek.'],
      ['Hoofdranger', 'Het reservaat bloeit onder jouw zorg.'],
      ['Legende van het veld', 'Verhalen over jouw reservaat worden rond het kampvuur verteld.'],
    ],
    reserveB: ['Kreek', 'Rug', 'Pan', 'Kloof', 'Drift', 'Vlei', 'Koppie', 'Holte', 'Vlakte', 'Bronnen'],
  };

  // ---------------------------------------------------------------- swapping the data
  let EN = null;
  function snapshot() {
    EN = { habitats: {}, animals: {}, cards: {}, sightings: {}, seasons: {}, ranks: SV.SOLO_RANKS.map((r) => [r[1], r[2]]) };
    for (const h in SV.HABITATS) EN.habitats[h] = [SV.HABITATS[h].name, SV.HABITATS[h].fact];
    for (const a in SV.ANIMALS) EN.animals[a] = [SV.ANIMALS[a].name, SV.ANIMALS[a].plural, SV.ANIMALS[a].fact];
    for (const a in SV.CARDS) {
      EN.cards[a] = {};
      for (const v in SV.CARDS[a]) { const c = SV.CARDS[a][v]; EN.cards[a][v] = [c.name, c.short, c.text, c.table.map((r) => r.slice())]; }
    }
    for (const k in SV.SIGHTINGS) EN.sightings[k] = [SV.SIGHTINGS[k].name, SV.SIGHTINGS[k].text];
    for (const k in SV.SEASONS) EN.seasons[k] = [SV.SEASONS[k].name, SV.SEASONS[k].blurb];
  }
  function applyData(lang) {
    if (!EN) snapshot();
    const nl = lang === 'nl';
    for (const h in SV.HABITATS) { const d = nl ? NL.habitats[h] : EN.habitats[h]; SV.HABITATS[h].name = d[0]; SV.HABITATS[h].fact = d[1]; }
    for (const a in SV.ANIMALS) { const d = nl ? NL.animals[a] : EN.animals[a]; Object.assign(SV.ANIMALS[a], { name: d[0], plural: d[1], fact: d[2] }); }
    for (const a in SV.CARDS) for (const v in SV.CARDS[a]) {
      const c = SV.CARDS[a][v], e = EN.cards[a][v], d = nl ? NL.cards[a][v] : null;
      c.name = d ? d[0] : e[0]; c.short = d ? d[1] : e[1]; c.text = d ? d[2] : e[2];
      c.table = e[3].map((r, i) => [d && d[3] ? d[3][i] : r[0], d && d[4] ? d[4][i] : r[1]]);
    }
    for (const k in SV.SIGHTINGS) {
      const S = SV.SIGHTINGS[k], e = EN.sightings[k];
      if (!nl) { S.name = e[0]; S.text = e[1]; continue; }
      const d = NL.sightings[k];
      S.name = d[0];
      S.text = d[1] || `Een ${NL.habitats[NL.corridorHab[k]][0].toLowerCase()}corridor van ${S.need} of meer tegels.`;
    }
    for (const k in SV.SEASONS) { const d = nl ? NL.seasons[k] : EN.seasons[k]; SV.SEASONS[k].name = d[0]; SV.SEASONS[k].blurb = d[1]; }
    SV.SOLO_RANKS.forEach((r, i) => { const d = nl ? NL.ranks[i] : EN.ranks[i]; r[1] = d[0]; r[2] = d[1]; });
  }

  // ---------------------------------------------------------------- API
  let lang = 'en';
  function t(k, vars) {
    let s = STR[lang][k];
    if (s == null) s = STR.en[k];
    if (s == null) return k;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, v) => (vars[v] != null ? vars[v] : m));
    return s;
  }
  /** Singular/plural: key.1 when n is 1, key.n otherwise. */
  const tn = (k, n, vars) => t(k + (n === 1 ? '.1' : '.n'), Object.assign({ n }, vars));
  const isYou = (n) => /^(you|jij)$/i.test(String(n).trim());
  /** "Your" / "Thandi’s" — Dutch: "Jouw" / "Thandi's", "Pieters", "Klaas'". */
  function poss(n) {
    if (isYou(n)) return lang === 'nl' ? 'Jouw' : 'Your';
    if (lang !== 'nl') return n + '’s';
    if (/[sxz]$/i.test(n)) return n + '’';
    return /[aeiouy]$/i.test(n) ? n + '’s' : n + 's';
  }
  /** Indefinite article + lower-case noun. */
  const an = (w) => (lang === 'nl' ? 'een ' : /^[aeiou]/i.test(w) ? 'an ' : 'a ') + w.toLowerCase();

  function applyDom(doc) {
    doc.documentElement.lang = lang;
    doc.querySelectorAll('[data-i18n]').forEach((el) => (el.innerHTML = t(el.dataset.i18n)));
    doc.querySelectorAll('[data-i18n-title]').forEach((el) => (el.title = t(el.dataset.i18nTitle)));
    doc.querySelectorAll('[data-lang]').forEach((el) => el.classList.toggle('on', el.dataset.lang === lang));
  }
  function set(l, persist) {
    lang = STR[l] ? l : 'en';
    applyData(lang);
    if (persist !== false) { try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ } }
    if (typeof document !== 'undefined') applyDom(document);
    return lang;
  }
  function initial() {
    try { const s = localStorage.getItem(LANG_KEY); if (s && STR[s]) return s; } catch (e) { /* ignore */ }
    const nav = (typeof navigator !== 'undefined' && (navigator.language || '')) || '';
    return /^nl\b/i.test(nav) ? 'nl' : 'en';
  }

  SV.I18N = { LANGS, STR, NL, t, tn, poss, an, isYou, set, get lang() { return lang; }, initial, applyDom };
  set(initial(), false);
})(typeof window !== 'undefined' ? window : globalThis);
