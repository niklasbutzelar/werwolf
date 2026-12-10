/* DEV STUB – throwaway fake engine: emits one example of every step kind in sequence.
   Real file: src/engine.js (engine agent). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var WW = root.WW = root.WW || {};
  var DEFAULT_SETTINGS = {
    revealOnDeath: true, tieRule: 'none', hauptmann: false, wolvesWinAtParity: true,
    firstNightKill: true, discussionSeconds: 180, narration: true, sounds: true
  };
  function sum(c) { var s = 0; for (var k in c) s += c[k] || 0; return s; }
  function validateSetup(n, counts) {
    var errors = [], v = n - sum(counts);
    if (n < 3) errors.push('Mindestens 3 Spieler.');
    if (v < 0) errors.push('Zu viele Rollen für ' + n + ' Spieler.');
    var wolf = 0;
    for (var k in counts) { var r = WW.ROLE_BY_ID[k]; if (r && (r.team === 'werwolf' || k === 'weisserwolf')) wolf += counts[k]; }
    if (!wolf) errors.push('Es braucht mindestens einen Werwolf.');
    return { ok: !errors.length, errors: errors, villagers: Math.max(0, v) };
  }
  function randomRoles(n, opts) {
    var c = { werwolf: Math.max(1, Math.round(n / 4)) };
    var pool = (opts.pool || []).filter(function (id) { return id !== 'werwolf' && id !== 'dorfbewohner'; });
    if (pool.length && sum(c) < n) c[pool[0]] = 1;
    return c;
  }
  function createGame(o) {
    var ids = [];
    for (var k in o.roleCounts) for (var i = 0; i < o.roleCounts[k]; i++) ids.push(k);
    while (ids.length < o.players.length) ids.push('dorfbewohner');
    return {
      players: o.players.map(function (p, i) { return { id: p.id, name: p.name, avatar: p.avatar, roleId: ids[i], alive: true, revealed: false }; }),
      settings: Object.assign({}, DEFAULT_SETTINGS, o.settings || {}), idx: 0, answers: [],
      log: ['Nacht 1: Die Werwölfe wählen ' + o.players[1].name + '.', 'Nacht 1: Die Hexe benutzt ihren Heiltrank.', 'Tag 1: Das Dorf richtet ' + o.players[2].name + ' hin.']
    };
  }
  function script(g) {
    var P = g.players, a = P[0], b = P[1], c = P[2], d = P[3] || P[0], ids = P.map(function (p) { return p.id; });
    return [
      { kind: 'phase', theme: 'night', title: '1. Nacht', text: 'Es ist Nacht. Alle schließen die Augen. Das Handy wird reihum weitergegeben.', speak: 'Es ist Nacht. Alle schließen die Augen.', sound: 'night', phase: 'night', number: 1, button: 'Bereit' },
      { kind: 'handoff', theme: 'neutral', title: 'Weitergeben', text: '', playerId: a.id, button: 'Ich bin ' + a.name },
      { kind: 'choose', theme: 'role', title: '1. Nacht', text: 'Du bist ein Werwolf. Wählt gemeinsam ein Opfer.', playerId: a.id, roleId: 'werwolf',
        info: ['Die anderen Werwölfe: ' + d.name], players: { options: ids.slice(1), min: 1, max: 1, disabled: [d.id] }, buttons: null,
        votes: [{ voterId: d.id, targetId: b.id }], confirmLabel: 'Umbringen', skipLabel: null },
      { kind: 'info', theme: 'role', title: 'Seher', text: 'Das Ergebnis deiner Vision:', playerId: a.id, roleId: 'seher', lines: [c.name + ' ist ein Dorfbewohner.'], highlight: [c.id], button: 'Weiter' },
      { kind: 'handoff', theme: 'neutral', title: 'Weitergeben', text: '', playerId: b.id, button: 'Ich bin ' + b.name },
      { kind: 'choose', theme: 'role', title: '1. Nacht', text: 'Du bist die Hexe. Willst du einen Trank benutzen?', playerId: b.id, roleId: 'hexe', info: [],
        players: null, buttons: [{ id: 'heal', label: 'Heiltrank', icon: 'heal', disabled: false }, { id: 'poison', label: 'Gift', icon: 'poison', disabled: true }],
        votes: null, confirmLabel: 'Benutzen', skipLabel: 'Überspringen' },
      { kind: 'choose', theme: 'role', title: '1. Nacht', text: 'Du bist Amor. Wähle zwei Spieler, die sich verlieben.', playerId: b.id, roleId: 'amor', info: [],
        players: { options: ids, min: 2, max: 2, disabled: [] }, buttons: null, votes: null, confirmLabel: 'Verlieben', skipLabel: null },
      { kind: 'phase', theme: 'day', title: '1. Tag', text: 'Die Sonne geht auf. Gib das Gerät an den Spielleiter: ' + a.name + '.', speak: 'Die Sonne geht auf. Alle wachen auf.', sound: 'morning', phase: 'day', number: 1, button: 'Bereit' },
      { kind: 'deaths', theme: 'day', title: 'Morgenmeldung', text: 'Heute Nacht sind gestorben:', speak: b.name + ' und ' + c.name + ' sind gestorben.', sound: 'death',
        deaths: [{ playerId: b.id, roleId: 'hexe', cause: 'Von den Werwölfen getötet' }, { playerId: c.id, roleId: null, cause: 'Aus Kummer gestorben' }], lines: ['Der Bär brummt!'], button: 'Weiter' },
      { kind: 'discussion', theme: 'day', title: 'Diskussion', text: 'Diskutiert, wer ein Werwolf sein könnte.', speak: 'Ihr habt jetzt Zeit zu diskutieren.', seconds: g.settings.discussionSeconds, button: 'Zur Abstimmung' },
      { kind: 'handoff', theme: 'neutral', title: 'Abstimmung', text: '', playerId: d.id, button: 'Ich bin ' + d.name },
      { kind: 'choose', theme: 'role', title: 'Abstimmung', text: 'Wen soll das Dorf hinrichten?', playerId: d.id, roleId: null, info: [],
        players: { options: [a.id, d.id], min: 1, max: 1, disabled: [d.id] }, buttons: null, votes: null, confirmLabel: 'Abstimmen', skipLabel: 'Enthaltung', sound: 'vote' },
      { kind: 'info', theme: 'neutral', title: 'Ergebnis', text: 'Die Abstimmung ist beendet.', speak: 'Gleichstand. Niemand wird hingerichtet.', playerId: null, roleId: null, lines: ['Gleichstand.', 'Niemand wird hingerichtet.'], highlight: [], button: 'Weiter' },
      { kind: 'gameOver', theme: 'day', title: 'Das Dorf gewinnt!', text: 'Alle Werwölfe sind besiegt.', speak: 'Das Dorf gewinnt!', sound: 'win', winnerTeam: 'dorf', winnerIds: [a.id, c.id], log: g.log }
    ];
  }
  WW.Engine = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    validateSetup: validateSetup,
    randomRoles: randomRoles,
    createGame: createGame,
    step: function (g) { var s = script(g); var st = s[Math.min(g.idx, s.length - 1)]; st.id = g.idx + 1; return st; },
    answer: function (g, resp) {
      g.answers.push(resp);
      if (g.idx === 8) { g.players[1].alive = false; g.players[2].alive = false; g.players[1].revealed = true; }
      g.idx++; return g;
    },
    players: function (g) { return g.players.map(function (p) { return Object.assign({}, p); }); }
  };
  if (typeof module !== 'undefined') module.exports = WW.Engine;
})();
