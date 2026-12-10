/* node test/engine.test.js – keine Abhängigkeiten */
'use strict';
var assert = require('assert');
var R = require('../src/roles.js');
var E = require('../src/engine.js');

var passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { failed++; console.log('  FAIL ' + name + '\n       ' + (e && e.stack || e)); }
}

var NAMES = ['Anna', 'Ben', 'Clara', 'David', 'Emma', 'Felix', 'Greta', 'Hans', 'Ida', 'Jonas', 'Kim', 'Lena', 'Max', 'Nora', 'Otto', 'Paula', 'Quirin', 'Rosa'];
function mkPlayers(n) { var a = []; for (var i = 0; i < n; i++) a.push({ id: 'p' + i, name: NAMES[i], avatar: i }); return a; }
function countsOf(roles) { var c = {}; roles.forEach(function (r) { if (r !== 'dorfbewohner') c[r] = (c[r] || 0) + 1; }); return c; }
function mkGame(roles, settings, seed) {
  return E.createGame({ players: mkPlayers(roles.length), roleCounts: countsOf(roles), roles: roles, settings: settings || {}, seed: seed || 42 });
}
function rt(game) { return JSON.parse(JSON.stringify(game)); }

// ---------------------------------------------------------------- step validation
var KINDS = ['phase', 'handoff', 'choose', 'info', 'deaths', 'discussion', 'gameOver'];
var THEMES = ['night', 'day', 'role', 'neutral'];
function isStr(x) { return typeof x === 'string'; }
function validateStep(s, game) {
  var pids = game.players.map(function (p) { return p.id; });
  assert.strictEqual(typeof s.id, 'number', 'id');
  assert.ok(KINDS.indexOf(s.kind) >= 0, 'kind ' + s.kind);
  assert.ok(THEMES.indexOf(s.theme) >= 0, 'theme ' + s.theme);
  assert.ok(isStr(s.title), 'title');
  assert.ok(isStr(s.text), 'text');
  switch (s.kind) {
    case 'phase':
      assert.ok(s.phase === 'night' || s.phase === 'day'); assert.ok(s.number >= 1); assert.ok(isStr(s.button)); break;
    case 'handoff':
      assert.ok(pids.indexOf(s.playerId) >= 0); assert.ok(isStr(s.button) && s.button.indexOf('Ich bin ') === 0); break;
    case 'choose': {
      assert.ok(pids.indexOf(s.playerId) >= 0, 'choose playerId');
      if (s.title === 'Abstimmung' || s.title === 'Hauptmannwahl') assert.strictEqual(s.roleId, null, 'Abstimmung zeigt keine Rolle');
      else assert.ok(R.ROLE_BY_ID[s.roleId], 'choose roleId ' + s.roleId);
      assert.ok(Array.isArray(s.info) && s.info.every(isStr), 'info');
      assert.ok((s.players == null) !== (s.buttons == null), 'exactly one of players/buttons');
      assert.ok(isStr(s.confirmLabel), 'confirmLabel');
      assert.ok(s.skipLabel === null || isStr(s.skipLabel), 'skipLabel');
      assert.ok(s.votes === null || Array.isArray(s.votes), 'votes');
      if (s.players) {
        var o = s.players;
        assert.ok(Array.isArray(o.options) && o.options.length > 0, 'options');
        assert.ok(Array.isArray(o.disabled), 'disabled');
        assert.ok(o.min >= 1 && o.min <= o.max, 'min/max ' + o.min + '/' + o.max);
        var enabled = o.options.filter(function (id) { return o.disabled.indexOf(id) < 0; });
        assert.ok(enabled.length >= o.min, 'enough enabled options');
        o.options.forEach(function (id) {
          var p = game.players.filter(function (x) { return x.id === id; })[0];
          assert.ok(p && p.alive, 'option must be a living player');
        });
      } else {
        assert.ok(Array.isArray(s.buttons) && s.buttons.length > 0, 'buttons');
        s.buttons.forEach(function (b) { assert.ok(isStr(b.id) && isStr(b.label) && typeof b.disabled === 'boolean'); });
        assert.ok(s.buttons.some(function (b) { return !b.disabled; }) || s.skipLabel, 'button step answerable');
      }
      assert.ok(!s.speak, 'secret step must not speak');
      break;
    }
    case 'info':
      assert.ok(Array.isArray(s.lines) && s.lines.every(isStr)); assert.ok(Array.isArray(s.highlight)); assert.ok(isStr(s.button));
      assert.ok(s.playerId === null || pids.indexOf(s.playerId) >= 0);
      assert.ok(s.roleId === null || R.ROLE_BY_ID[s.roleId]);
      if (s.playerId !== null) assert.ok(!s.speak, 'secret info must not speak');
      break;
    case 'deaths':
      assert.ok(Array.isArray(s.deaths)); assert.ok(Array.isArray(s.lines)); assert.ok(isStr(s.button));
      s.deaths.forEach(function (d) {
        assert.ok(pids.indexOf(d.playerId) >= 0); assert.ok(isStr(d.cause));
        assert.ok(d.roleId === null || R.ROLE_BY_ID[d.roleId]);
      });
      break;
    case 'discussion':
      assert.ok(typeof s.seconds === 'number'); assert.ok(isStr(s.button)); break;
    case 'gameOver':
      assert.ok(isStr(s.winnerTeam)); assert.ok(Array.isArray(s.winnerIds)); assert.ok(Array.isArray(s.log)); break;
  }
}

// ---------------------------------------------------------------- driver
function defaultAnswer(s) {
  if (s.kind !== 'choose') return {};
  if (s.players) {
    var en = s.players.options.filter(function (id) { return s.players.disabled.indexOf(id) < 0; });
    return { targets: en.slice(0, s.players.min) };
  }
  var b = s.buttons.filter(function (x) { return !x.disabled; })[0];
  return b ? { button: b.id } : { skip: true };
}
// decide(step, game) -> response | undefined (default). Läuft bis gameOver oder until(step) true.
function play(game, decide, until, max) {
  max = max || 2000;
  for (var i = 0; i < max; i++) {
    var s = E.step(game);
    validateStep(s, game);
    if (until && until(s, game)) return s;
    if (s.kind === 'gameOver') return s;
    var r = decide ? decide(s, game) : undefined;
    E.answer(game, r === undefined ? defaultAnswer(s) : r);
  }
  throw new Error('play: too many steps');
}
function roleOf(game, pid) { return game.players.filter(function (p) { return p.id === pid; })[0].role; }
function pl(game, pid) { return game.players.filter(function (p) { return p.id === pid; })[0]; }
// Script helper: rules keyed by "<playerId>:<title>" or "<playerId>:*" ; value -> response
function scripted(rules) {
  return function (s) {
    if (s.kind !== 'choose') return undefined;
    var k1 = s.playerId + ':' + s.title, k2 = s.playerId + ':*', k3 = '*:' + s.title;
    var r = rules[k1] || rules[k2] || rules[k3];
    if (typeof r === 'function') return r(s);
    return r;
  };
}
var ABSTAIN_ALL = { '*:Abstimmung': { skip: true } };
function merge() { var o = {}; for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) o[k] = arguments[i][k]; return o; }
function T(id) { return { targets: [id] }; }

// ================================================================= tests
console.log('Rollen');
test('ROLES: alle IDs aus dem Vertrag, korrekte Felder', function () {
  var ids = ['dorfbewohner', 'werwolf', 'seher', 'hexe', 'doktor', 'jaeger', 'amor', 'raecher', 'seherlehrling', 'pazifist', 'priester', 'dorfmaedchen', 'dorfdepp', 'alte',
    'suendenbock', 'leibwaechter', 'baerenfuehrer', 'ritter', 'fuchs', 'schwestern', 'brueder', 'magd', 'prinz', 'richter', 'lykanthrop', 'verfluchter',
    'wolfsjunges', 'urwolf', 'grosserwolf', 'wolfshund', 'wildeskind', 'weisserwolf', 'pyromane', 'rattenfaenger', 'serienmoerder', 'engel', 'gerber', 'kopfgeld'];
  assert.deepStrictEqual(R.ROLES.map(function (r) { return r.id; }), ids);
  R.ROLES.forEach(function (r) {
    assert.ok(r.name && r.short && r.long && r.long.length > 60, r.id);
    assert.ok(['dorf', 'werwolf', 'solo'].indexOf(r.team) >= 0);
    assert.ok(['basis', 'dorf', 'werwolf', 'solo'].indexOf(r.group) >= 0);
    assert.ok(r.max >= 1 && r.groupSize >= 1 && typeof r.power === 'number');
    assert.strictEqual(R.ROLE_BY_ID[r.id], r);
  });
  assert.strictEqual(R.ROLE_BY_ID.wolfshund.team, 'dorf'); assert.strictEqual(R.ROLE_BY_ID.wolfshund.group, 'werwolf');
  assert.strictEqual(R.ROLE_BY_ID.schwestern.groupSize, 2); assert.strictEqual(R.ROLE_BY_ID.brueder.groupSize, 3);
});

console.log('Setup');
test('validateSetup', function () {
  var v = E.validateSetup(8, { werwolf: 2, seher: 1 });
  assert.ok(v.ok); assert.strictEqual(v.villagers, 5);
  assert.ok(!E.validateSetup(2, { werwolf: 1 }).ok);
  assert.ok(!E.validateSetup(5, { seher: 1 }).ok, 'kein Wolf');
  assert.ok(!E.validateSetup(4, { werwolf: 2, seher: 1, hexe: 1, doktor: 1 }).ok, 'zu viele Rollen');
  assert.ok(!E.validateSetup(6, { werwolf: 1, amor: 2 }).ok, 'max');
  assert.ok(E.validateSetup(6, { werwolf: 1, seher: 2 }).ok, 'zwei Seher erlaubt');
  assert.ok(!E.validateSetup(6, { werwolf: 1, schwestern: 1 }).ok, 'groupSize');
  assert.ok(E.validateSetup(6, { werwolf: 1, schwestern: 2 }).ok);
  assert.ok(!E.validateSetup(6, { werwolf: 1, foo: 1 }).ok, 'unbekannt');
  assert.ok(E.validateSetup(5, { wolfsjunges: 1 }).ok, 'Spezialwolf zählt als Wolf');
  assert.ok(!E.validateSetup(5, { wolfshund: 1 }).ok, 'Wolfshund ist kein Wolf');
  assert.throws(function () { E.createGame({ players: mkPlayers(3), roleCounts: { seher: 1 } }); });
});

test('randomRoles balanced/chaos für 4–18 Spieler', function () {
  for (var n = 4; n <= 18; n++) {
    for (var k = 0; k < 40; k++) {
      ['balanced', 'chaos'].forEach(function (mode) {
        var rc = E.randomRoles(n, { mode: mode });
        var v = E.validateSetup(n, rc);
        assert.ok(v.ok, mode + ' ' + n + ': ' + v.errors.join(' ') + ' ' + JSON.stringify(rc));
        var wolves = 0, solos = 0;
        Object.keys(rc).forEach(function (id) { if (R.ROLE_BY_ID[id].team === 'werwolf') wolves += rc[id]; if (R.ROLE_BY_ID[id].team === 'solo') solos += rc[id]; });
        assert.ok(wolves >= 1);
        if (mode === 'balanced') {
          assert.ok(wolves >= Math.max(1, Math.round(n / 4)), 'balanced wolves');
          if (n < 9) assert.ok(solos <= 1, 'max 1 solo < 9');
        }
      });
    }
  }
  var rc = E.randomRoles(10, { mode: 'balanced', pool: ['werwolf', 'seher', 'hexe'] });
  Object.keys(rc).forEach(function (id) { assert.ok(['werwolf', 'seher', 'hexe'].indexOf(id) >= 0); });
});

test('createGame verteilt Rollen, Spielzustand ist JSON', function () {
  var g = E.createGame({ players: mkPlayers(8), roleCounts: { werwolf: 2, seher: 1, hexe: 1 } });
  var roles = g.players.map(function (p) { return p.role; }).sort();
  assert.deepStrictEqual(roles, ['dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'hexe', 'seher', 'werwolf', 'werwolf']);
  assert.deepStrictEqual(rt(g), g);
  var s = E.step(g);
  assert.strictEqual(s.kind, 'phase'); assert.strictEqual(s.title, '1. Nacht');
  assert.deepStrictEqual(E.step(g), s, 'step idempotent');
  var ps = E.players(g);
  assert.strictEqual(ps.length, 8); assert.ok('roleId' in ps[0] && 'revealed' in ps[0] && 'alive' in ps[0]);
  assert.strictEqual(E.DEFAULT_SETTINGS.tieRule, 'none');
});

test('answer validiert Antworten', function () {
  var g = mkGame(['werwolf', 'seher', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  E.answer(g, {}); E.answer(g, {}); // phase, handoff Anna
  var s = E.step(g);
  assert.strictEqual(s.kind, 'choose'); assert.strictEqual(s.title, 'Werwolf'); assert.strictEqual(s.confirmLabel, 'Umbringen');
  assert.ok(s.info.indexOf('Du bist Werwolf.') >= 0);
  assert.throws(function () { E.answer(g, { skip: true }); });
  assert.throws(function () { E.answer(g, { targets: ['p0'] }); });
  assert.throws(function () { E.answer(g, { targets: ['p1', 'p2'] }); });
  assert.throws(function () { E.answer(g, { targets: ['zzz'] }); });
  assert.throws(function () { E.answer(g, { button: 'x' }); });
  assert.strictEqual(E.step(g).id, s.id, 'invalid answer does not advance');
  E.answer(g, T('p2'));
  assert.notStrictEqual(E.step(g).id, s.id);
});

console.log('Szenarien');
test('Dorf gewinnt (geskriptet)', function () {
  var g = mkGame(['werwolf', 'seher', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var sawSeer = false;
  var end = play(g, function (s) {
    var r = scripted(merge({ 'p0:Werwolf': T('p2'), 'p1:Seher': T('p0'), '*:Abstimmung': function (st) { return st.playerId === 'p0' ? T('p1') : T('p0'); } }))(s);
    if (s.kind === 'info' && s.playerId === 'p1') { assert.ok(s.lines[0].indexOf('Anna ist Werwolf') === 0); sawSeer = true; }
    if (s.kind === 'deaths' && s.title === 'Die Nacht ist vorbei') { assert.strictEqual(s.deaths.length, 1); assert.strictEqual(s.deaths[0].playerId, 'p2'); assert.strictEqual(s.deaths[0].roleId, 'dorfbewohner'); }
    return r;
  });
  assert.ok(sawSeer);
  assert.strictEqual(end.kind, 'gameOver'); assert.strictEqual(end.winnerTeam, 'dorf');
  assert.deepStrictEqual(end.winnerIds.sort(), ['p1', 'p2', 'p3', 'p4']);
  assert.ok(end.log.length > 3);
  assert.ok(E.players(g).every(function (p) { return p.revealed; }));
  assert.throws(function () { E.answer(g, {}); });
});

test('Werwölfe gewinnen (geskriptet)', function () {
  var g = mkGame(['werwolf', 'werwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var sawVotes = false;
  var end = play(g, function (s) {
    if (s.kind === 'choose' && s.title === 'Werwolf' && s.playerId === 'p1') {
      assert.deepStrictEqual(s.votes, [{ voterId: 'p0', targetId: 'p3' }]); sawVotes = true;
      assert.ok(s.info.indexOf('Die anderen Werwölfe: Anna') >= 0);
    }
    return scripted({ '*:Werwolf': T('p3') })(s);
  });
  assert.ok(sawVotes);
  assert.strictEqual(end.winnerTeam, 'werwolf');
  assert.deepStrictEqual(end.winnerIds.sort(), ['p0', 'p1']);
});

test('Phasentexte Nacht/Tag', function () {
  var g = mkGame(['werwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var s = E.step(g);
  assert.strictEqual(s.text, 'Es ist Nacht, alle Spieler schließen ihre Augen und gehen schlafen. Der Spielleiter bekommt das Gerät, schaut seine Rolle an und gibt es dem nächsten Spieler, wenn er fertig ist.');
  var day = play(g, scripted({ '*:Werwolf': T('p5') }), function (st) { return st.kind === 'phase' && st.phase === 'day'; });
  assert.strictEqual(day.title, '1. Tag');
  assert.strictEqual(day.text, 'Es ist Morgen, das Dorf wacht auf. Gib das Gerät an den Spielleiter.');
  var h = play(g, null, function (st) { return st.kind === 'handoff'; });
  assert.strictEqual(h.speak, 'Gib das Gerät an Anna');
});

test('Hexe-Heiltrank rettet das Wolfsopfer', function () {
  var g = mkGame(['werwolf', 'hexe', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var sawHexe = false;
  var d = play(g, function (s) {
    if (s.kind === 'choose' && s.title === 'Hexe') {
      sawHexe = true; assert.strictEqual(s.confirmLabel, 'Auswählen'); assert.strictEqual(s.skipLabel, 'Überspringen');
      assert.deepStrictEqual(s.buttons.map(function (b) { return b.id; }), ['heal', 'poison']);
      return { button: 'heal' };
    }
    return scripted({ 'p0:Werwolf': T('p2') })(s);
  }, function (s) { return s.kind === 'deaths'; });
  assert.ok(sawHexe);
  assert.strictEqual(d.deaths.length, 0);
  assert.ok(pl(g, 'p2').alive); assert.strictEqual(pl(g, 'p1').heal, false);
  // Nacht 2: Heiltrank deaktiviert
  var hx = play(g, scripted(ABSTAIN_ALL), function (s) { return s.kind === 'choose' && s.title === 'Hexe'; });
  assert.strictEqual(hx.buttons[0].disabled, true); assert.strictEqual(hx.buttons[1].disabled, false);
});

test('Doktor beschützt', function () {
  var g = mkGame(['werwolf', 'doktor', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var d = play(g, scripted({ 'p0:Werwolf': T('p3'), 'p1:Doktor': T('p3') }), function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(d.deaths.length, 0); assert.ok(pl(g, 'p3').alive);
  var doc = play(g, scripted(ABSTAIN_ALL), function (s) { return s.kind === 'choose' && s.title === 'Doktor'; });
  assert.deepStrictEqual(doc.players.disabled, ['p3']);
  assert.ok(doc.players.options.indexOf('p1') >= 0, 'Doktor darf sich selbst schützen');
});

test('Liebespaar stirbt gemeinsam', function () {
  var g = mkGame(['werwolf', 'amor', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var loverInfo = false;
  var d = play(g, function (s) {
    if (s.kind === 'choose' && s.playerId === 'p3' && s.info.some(function (l) { return l.indexOf('Du liebst Emma') >= 0; })) loverInfo = true;
    return scripted({ 'p0:Werwolf': T('p3'), 'p1:Amor': { targets: ['p3', 'p4'] } })(s);
  }, function (s) { return s.kind === 'deaths'; });
  assert.ok(loverInfo, 'Verliebte erfahren es im nächsten Zug');
  assert.strictEqual(d.deaths.length, 2);
  assert.strictEqual(d.deaths[1].playerId, 'p4'); assert.strictEqual(d.deaths[1].cause, 'Aus Liebeskummer gestorben');
});

test('Gemischtes Liebespaar gewinnt als letzte zwei', function () {
  var g = mkGame(['werwolf', 'amor', 'dorfbewohner', 'dorfbewohner']);
  var end = play(g, function (s) {
    return scripted(merge({ 'p0:Werwolf': T('p2'), 'p1:Amor': { targets: ['p0', 'p1'] }, '*:Abstimmung': function (st) { return st.playerId === 'p3' ? T('p0') : T('p3'); } }))(s);
  });
  assert.strictEqual(end.winnerTeam, 'liebespaar');
  assert.deepStrictEqual(end.winnerIds.sort(), ['p0', 'p1']);
});

test('Jäger nimmt jemanden mit', function () {
  var g = mkGame(['werwolf', 'jaeger', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var seq = [];
  var end = play(g, function (s) {
    if (s.kind === 'deaths' || (s.kind === 'handoff' && s.playerId === 'p1' && !pl(g, 'p1').alive) || (s.kind === 'choose' && s.playerId === 'p1' && !pl(g, 'p1').alive)) seq.push(s.kind);
    if (s.kind === 'choose' && s.playerId === 'p1' && !pl(g, 'p1').alive) {
      assert.strictEqual(s.confirmLabel, 'Erschießen'); assert.ok(s.players.options.indexOf('p1') < 0);
      return T('p0');
    }
    return scripted({ 'p0:Werwolf': T('p1') })(s);
  });
  assert.deepStrictEqual(seq, ['deaths', 'handoff', 'choose', 'deaths']);
  assert.strictEqual(end.winnerTeam, 'dorf');
  assert.strictEqual(pl(g, 'p0').cause, 'Vom Jäger erschossen');
});

test('Gerber gewinnt bei Hinrichtung', function () {
  var g = mkGame(['werwolf', 'gerber', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var end = play(g, scripted({ 'p0:Werwolf': T('p2'), '*:Abstimmung': function (s) { return s.playerId === 'p1' ? T('p0') : T('p1'); } }));
  assert.strictEqual(end.winnerTeam, 'gerber'); assert.deepStrictEqual(end.winnerIds, ['p1']);
});

test('Narr heißt Narr', function () { assert.strictEqual(R.ROLE_BY_ID.gerber.name, 'Narr'); });

test('Kopfgeldjäger: festes Ziel, gewinnt bei Hinrichtung des Ziels', function () {
  var g = mkGame(['werwolf', 'kopfgeld', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var k = pl(g, 'p1'); var target = k.bounty;
  assert.ok(target && target !== 'p1');
  var sawLine = false;
  var end = play(g, function (s) {
    if (s.playerId === 'p1' && s.kind === 'choose' && (s.info || []).some(function (l) { return l.indexOf('Dein Ziel: ') === 0; })) sawLine = true;
    if (s.kind === 'choose' && s.title === 'Werwolf') { var o = s.players.options.filter(function (id) { return id !== target && id !== 'p1'; }); return T(o[0]); }
    if (s.kind === 'choose' && s.title === 'Abstimmung') { assert.strictEqual(s.roleId, null); return T(s.playerId === target ? s.players.options.filter(function (x) { return x !== target; })[0] : target); }
    return defaultAnswer(s);
  });
  assert.ok(sawLine, 'Kopfgeldjäger sieht sein Ziel');
  assert.strictEqual(pl(g, 'p1').bounty, target, 'Ziel bleibt das ganze Spiel gleich');
  assert.strictEqual(end.winnerTeam, 'kopfgeld');
  assert.deepStrictEqual(end.winnerIds, ['p1']);
});

test('Kopfgeldjäger: Ziel stirbt nachts → spielt für das Dorf', function () {
  for (var seed = 1; seed < 40; seed++) {
    var g = mkGame(['werwolf', 'kopfgeld', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner'], null, seed);
    var target = pl(g, 'p1').bounty; if (target === 'p0') continue;
    play(g, function (s) {
      if (s.kind === 'choose' && s.title === 'Werwolf') return T(target);
      return defaultAnswer(s);
    }, function () { return !pl(g, target).alive; });
    assert.strictEqual(pl(g, 'p1').team, 'dorf');
    return;
  }
  assert.fail('kein passender Seed');
});

test('Prinz überlebt die Hinrichtung', function () {
  var g = mkGame(['werwolf', 'prinz', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var d = play(g, scripted({ 'p0:Werwolf': T('p2'), '*:Abstimmung': function (s) { return s.playerId === 'p1' ? T('p0') : T('p1'); } }),
    function (s) { return s.kind === 'deaths' && s.title === 'Abstimmung'; });
  assert.strictEqual(d.deaths.length, 0);
  assert.ok(d.lines.some(function (l) { return l.indexOf('Prinz') >= 0; }));
  assert.ok(pl(g, 'p1').alive); assert.ok(E.players(g)[1].revealed);
  play(g, null, function (s) { return s.kind === 'phase' && s.phase === 'night'; });
  assert.strictEqual(E.step(g).title, '2. Nacht');
});

test('Verfluchter wird zum Werwolf', function () {
  var g = mkGame(['werwolf', 'verfluchter', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var d = play(g, scripted({ 'p0:Werwolf': T('p1') }), function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(d.deaths.length, 0);
  assert.strictEqual(pl(g, 'p1').team, 'werwolf');
  var wv = play(g, scripted(ABSTAIN_ALL), function (s) { return s.kind === 'choose' && s.playerId === 'p1' && s.theme === 'role'; });
  assert.strictEqual(wv.title, 'Werwolf');
  assert.ok(wv.info.indexOf('Du bist Werwolf.') >= 0, JSON.stringify(wv.info));
  assert.ok(wv.info.some(function (l) { return l.indexOf('Fluch') >= 0; }));
  assert.ok(wv.info.indexOf('Die anderen Werwölfe: Anna') >= 0);
});

test('Hexe-Gift, Sündenbock, Seher-Lehrling, Bär', function () {
  var g = mkGame(['werwolf', 'hexe', 'seher', 'seherlehrling', 'suendenbock', 'baerenfuehrer', 'dorfbewohner', 'dorfbewohner']);
  var d = play(g, function (s) {
    if (s.kind === 'choose' && s.roleId === 'hexe' && s.buttons) return { button: 'poison' };
    if (s.kind === 'choose' && s.roleId === 'hexe' && s.players) return T('p6');
    return scripted({ 'p0:Werwolf': T('p2') })(s);
  }, function (s) { return s.kind === 'deaths'; });
  assert.deepStrictEqual(d.deaths.map(function (x) { return x.playerId; }).sort(), ['p2', 'p6']);
  assert.strictEqual(pl(g, 'p3').role, 'seher');
  // Bär (p5): Nachbarn p4 und p6(tot) -> p7 ; kein Wolf => kein Brummen
  assert.ok(!d.lines.some(function (l) { return l.indexOf('Bär') >= 0; }));
  // Gleichstand -> Sündenbock
  var v = play(g, scripted({ '*:Abstimmung': function (s) { return ['p0', 'p1', 'p3'].indexOf(s.playerId) >= 0 ? T('p7') : T(s.playerId === 'p7' ? 'p5' : 'p0'); } }),
    function (s) { return s.kind === 'deaths' && s.title === 'Hinrichtung'; });
  // Stimmen: p7 bekommt 3 (p0,p1,p3), p0 bekommt p4,p5 = 2, p5 bekommt p7 = 1 -> kein Gleichstand: p7 stirbt
  assert.strictEqual(v.deaths[0].playerId, 'p7');
  // Nacht 2: Seher-Lehrling ist jetzt Seher
  var sl = play(g, null, function (s) { return s.kind === 'choose' && s.playerId === 'p3' && s.theme === 'role'; });
  assert.strictEqual(sl.roleId, 'seher');
  assert.ok(sl.info.indexOf('Du bist Seher.') >= 0);
});

test('Sündenbock stirbt bei Gleichstand', function () {
  var g = mkGame(['werwolf', 'suendenbock', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var v = play(g, scripted({ 'p0:Werwolf': T('p6'), '*:Abstimmung': function (s) { return s.playerId === 'p2' ? T('p3') : s.playerId === 'p3' ? T('p2') : { skip: true }; } }),
    function (s) { return s.kind === 'deaths' && s.title === 'Hinrichtung'; });
  assert.strictEqual(v.deaths[0].playerId, 'p1'); assert.strictEqual(v.deaths[0].cause, 'Als Sündenbock hingerichtet');
});

test('Hauptmann: Wahl, doppelte Stimme, Nachfolger', function () {
  var g = mkGame(['werwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner'], { hauptmann: true });
  var info = play(g, scripted({ 'p0:Werwolf': T('p6'), '*:Hauptmannwahl': T('p2') }), function (s) { return s.kind === 'info' && s.title === 'Hauptmann'; });
  assert.ok(info.lines[0].indexOf('Clara ist der Hauptmann') === 0);
  // p2 (Hauptmann) stimmt p0, p1 stimmt p3 -> p0 hat 2 Stimmen
  var v = play(g, scripted({ '*:Abstimmung': function (s) { return s.playerId === 'p2' ? T('p0') : s.playerId === 'p1' ? T('p3') : { skip: true }; } }),
    function (s) { return s.kind === 'gameOver' || (s.kind === 'deaths' && s.title === 'Hinrichtung'); });
  assert.strictEqual(v.deaths[0].playerId, 'p0');
  // Nachfolger in neuem Spiel
  var g2 = mkGame(['werwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner'], { hauptmann: true });
  play(g2, scripted({ 'p0:Werwolf': T('p6'), '*:Hauptmannwahl': T('p2'), '*:Abstimmung': { skip: true } }), function (s) { return s.kind === 'phase' && s.number === 2; });
  var succ = play(g2, scripted({ 'p0:Werwolf': T('p2') }), function (s) { return s.kind === 'choose' && s.title === 'Hauptmann'; });
  assert.strictEqual(succ.playerId, 'p2');
  E.answer(g2, T('p4'));
  assert.strictEqual(g2.captain, 'p4');
});

test('Engel gewinnt bei erster Abstimmung; danach Dorf', function () {
  var g = mkGame(['werwolf', 'engel', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var end = play(g, scripted({ 'p0:Werwolf': T('p2'), '*:Abstimmung': function (s) { return s.playerId === 'p1' ? T('p0') : T('p1'); } }));
  assert.strictEqual(end.winnerTeam, 'engel');
  var g2 = mkGame(['werwolf', 'engel', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  play(g2, scripted({ 'p0:Werwolf': T('p2'), '*:Abstimmung': { skip: true } }), function (s) { return s.kind === 'phase' && s.number === 2; });
  assert.strictEqual(pl(g2, 'p1').team, 'dorf');
});

test('Wolfsjunges: zwei Opfer in der nächsten Nacht', function () {
  var g = mkGame(['wolfsjunges', 'werwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  play(g, scripted({ '*:Werwolf': T('p8'), '*:Abstimmung': function (s) { return s.playerId === 'p0' ? T('p2') : T('p0'); } }), function (s) { return s.kind === 'phase' && s.number === 2; });
  assert.ok(!pl(g, 'p0').alive);
  var d = play(g, scripted({ '*:Werwolf': function (s) { return /Zweites/.test(s.text) ? T('p3') : T('p2'); } }), function (s) { return s.kind === 'deaths'; });
  assert.deepStrictEqual(d.deaths.map(function (x) { return x.playerId; }).sort(), ['p2', 'p3']);
});

test('Ritter: Wolf links stirbt in der nächsten Nacht', function () {
  var g = mkGame(['dorfbewohner', 'ritter', 'dorfbewohner', 'werwolf', 'werwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  play(g, scripted({ '*:Werwolf': T('p1'), '*:Abstimmung': { skip: true } }), function (s) { return s.kind === 'phase' && s.number === 2; });
  var d = play(g, scripted({ '*:Werwolf': T('p8') }), function (s) { return s.kind === 'deaths'; });
  assert.ok(d.deaths.some(function (x) { return x.playerId === 'p3' && /Ritter/.test(x.cause); }), JSON.stringify(d.deaths));
});

test('Magd übernimmt Rolle; Rolle bleibt geheim', function () {
  var g = mkGame(['werwolf', 'magd', 'seher', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var sawSecret = false;
  var d = play(g, function (s) {
    if (s.kind === 'choose' && s.playerId === 'p1' && s.buttons) return { button: 'take' };
    if (s.kind === 'info' && s.playerId === 'p1' && s.lines[0] === 'Du bist jetzt Seher.') sawSecret = true;
    return scripted({ 'p0:Werwolf': T('p6'), '*:Abstimmung': function (st) { return st.playerId === 'p2' ? T('p0') : T('p2'); } })(s);
  }, function (s) { return s.kind === 'deaths' && s.title === 'Hinrichtung'; });
  assert.ok(sawSecret);
  assert.strictEqual(d.deaths[0].roleId, null);
  assert.strictEqual(pl(g, 'p1').role, 'seher');
});

test('Alte überlebt ersten Angriff; Hinrichtung kostet Fähigkeiten', function () {
  var g = mkGame(['werwolf', 'alte', 'seher', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var dec = scripted({ 'p0:Werwolf': T('p1'), '*:Abstimmung': function (s) { return s.playerId === 'p1' ? T('p0') : T('p1'); } });
  var d = play(g, dec, function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(d.deaths.length, 0);
  E.answer(g, {});
  var x = play(g, dec, function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(x.deaths[0].playerId, 'p1'); assert.ok(g.powersLost);
  var seer = play(g, null, function (s) { return s.kind === 'choose' && s.playerId === 'p2' && s.theme === 'role'; });
  assert.strictEqual(seer.text, 'Wen verdächtigst du am meisten?');
});

test('Dorfdepp überlebt, verliert Stimmrecht', function () {
  var g = mkGame(['werwolf', 'dorfdepp', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  play(g, scripted({ 'p0:Werwolf': T('p6'), '*:Abstimmung': function (s) { return s.playerId === 'p1' ? T('p0') : T('p1'); } }), function (s) { return s.kind === 'deaths' && s.title === 'Abstimmung'; });
  assert.ok(pl(g, 'p1').alive && pl(g, 'p1').noVote);
  play(g, scripted({ 'p0:Werwolf': T('p5') }), function (s) { return s.kind === 'discussion'; });
  var handoffs = [];
  play(g, function (s) { if (s.kind === 'handoff') handoffs.push(s.playerId); return { skip: true }; }, function (s) { return s.kind === 'deaths'; });
  assert.ok(handoffs.indexOf('p1') < 0);
});

test('Pazifist kann nur Enthaltung wählen', function () {
  var g = mkGame(['werwolf', 'pazifist', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var s = play(g, scripted({ 'p0:Werwolf': T('p5') }), function (st) { return st.kind === 'choose' && st.title === 'Abstimmung' && st.playerId === 'p1'; });
  assert.strictEqual(s.players, null); assert.deepStrictEqual(s.buttons.map(function (b) { return b.id; }), ['abstain']);
});

test('Urwolf infiziert', function () {
  var g = mkGame(['urwolf', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner', 'dorfbewohner']);
  var d = play(g, function (s) {
    if (s.kind === 'choose' && s.buttons && s.playerId === 'p0') return { button: 'infect' };
    return scripted({ 'p0:Werwolf': T('p3') })(s);
  }, function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(d.deaths.length, 0); assert.strictEqual(pl(g, 'p3').team, 'werwolf');
});

test('Rattenfänger gewinnt', function () {
  var g = mkGame(['werwolf', 'rattenfaenger', 'dorfbewohner', 'dorfbewohner']);
  var end = play(g, scripted({ 'p0:Werwolf': T('p2'), 'p1:Rattenfänger': { targets: ['p0', 'p3'] } }));
  assert.strictEqual(end.winnerTeam, 'rattenfaenger');
});


console.log('Fähigkeiten pro Spieler (mehrfache Rollen)');
var D = 'dorfbewohner';
test('Zwei Rächer: nur das eigene Ziel stirbt mit', function () {
  var g = mkGame(['werwolf', 'raecher', 'raecher', D, D, D, D, D]);
  var d = play(g, scripted({ 'p0:Werwolf': T('p1'), 'p1:Rächer': T('p3'), 'p2:Rächer': T('p4') }), function (s) { return s.kind === 'deaths'; });
  assert.deepStrictEqual(d.deaths.map(function (x) { return x.playerId; }), ['p1', 'p3']);
  assert.strictEqual(d.deaths[1].byId, 'p1');
  assert.ok(pl(g, 'p4').alive, 'Ziel von Rächer 2 lebt');
  assert.strictEqual(pl(g, 'p2').raecherTarget, 'p4');
  // Später stirbt Rächer 2 -> jetzt (und nur jetzt) stirbt p4
  E.answer(g, {});
  var v = play(g, scripted({ '*:Abstimmung': function (s) { return s.playerId === 'p2' ? T('p5') : T('p2'); } }), function (s) { return s.kind === 'deaths' && s.title === 'Hinrichtung'; });
  assert.deepStrictEqual(v.deaths.map(function (x) { return x.playerId; }), ['p2', 'p4']);
  assert.strictEqual(v.deaths[1].byId, 'p2');
});

test('Zwei Hexen mit eigenen Tränken', function () {
  var g = mkGame(['werwolf', 'hexe', 'hexe', D, D, D, D, D]);
  var d = play(g, function (s) {
    if (s.kind === 'choose' && s.title === 'Hexe' && s.playerId === 'p1') return { button: 'heal' };
    if (s.kind === 'choose' && s.title === 'Hexe' && s.playerId === 'p2' && s.buttons) { assert.strictEqual(s.buttons[0].disabled, false); return { button: 'poison' }; }
    if (s.kind === 'choose' && s.playerId === 'p2' && s.confirmLabel === 'Vergiften') return T('p7');
    return scripted({ 'p0:Werwolf': T('p3') })(s);
  }, function (s) { return s.kind === 'deaths'; });
  assert.deepStrictEqual(d.deaths.map(function (x) { return x.playerId; }), ['p7']);
  assert.strictEqual(d.deaths[0].byId, 'p2');
  assert.deepStrictEqual([pl(g, 'p1').heal, pl(g, 'p1').poison, pl(g, 'p2').heal, pl(g, 'p2').poison], [false, true, true, false]);
  var h1 = play(g, scripted(ABSTAIN_ALL), function (s) { return s.kind === 'choose' && s.title === 'Hexe' && s.playerId === 'p1'; });
  assert.deepStrictEqual(h1.buttons.map(function (b) { return b.disabled; }), [true, false]);
  E.answer(g, { skip: true });
  var h2 = play(g, null, function (s) { return s.kind === 'choose' && s.title === 'Hexe' && s.playerId === 'p2'; });
  assert.deepStrictEqual(h2.buttons.map(function (b) { return b.disabled; }), [false, true]);
});

test('Zwei Doktoren schützen verschiedene Spieler', function () {
  var g = mkGame(['werwolf', 'doktor', 'doktor', 'serienmoerder', D, D, D, D, D]);
  var d = play(g, scripted({ 'p0:Werwolf': T('p4'), 'p1:Doktor': T('p4'), 'p2:Doktor': T('p5'), 'p3:Serienmörder': T('p5') }), function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(d.deaths.length, 0);
  E.answer(g, {});
  var d1 = play(g, scripted(ABSTAIN_ALL), function (s) { return s.kind === 'choose' && s.title === 'Doktor' && s.playerId === 'p1'; });
  assert.deepStrictEqual(d1.players.disabled, ['p4']);
  E.answer(g, T('p6'));
  var d2 = play(g, null, function (s) { return s.kind === 'choose' && s.title === 'Doktor' && s.playerId === 'p2'; });
  assert.deepStrictEqual(d2.players.disabled, ['p5']);
});

test('Zwei Jäger sterben in derselben Nacht – jeder schießt selbst', function () {
  var g = mkGame(['werwolf', 'werwolf', 'jaeger', 'jaeger', 'hexe', D, D, D, D, D]);
  var shots = [];
  play(g, function (s) {
    if (s.kind === 'choose' && s.title === 'Hexe' && s.buttons) return { button: 'poison' };
    if (s.kind === 'choose' && s.confirmLabel === 'Vergiften') return T('p3');
    if (s.kind === 'choose' && s.confirmLabel === 'Erschießen') { shots.push(s.playerId); return T(s.playerId === 'p2' ? 'p8' : 'p9'); }
    return scripted({ '*:Werwolf': T('p2') })(s);
  }, function (s) { return s.kind === 'discussion' || s.kind === 'gameOver'; });
  assert.deepStrictEqual(shots, ['p2', 'p3']);
  assert.strictEqual(pl(g, 'p8').cause, 'Vom Jäger erschossen'); assert.strictEqual(pl(g, 'p9').cause, 'Vom Jäger erschossen');
  var log = g.log.join('\n');
  assert.ok(/Clara \(Jäger\) erschießt Ida/.test(log) && /David \(Jäger\) erschießt Jonas/.test(log), log);
});

test('Zwei Seher sehen unabhängig', function () {
  var g = mkGame(['werwolf', 'seher', 'seher', 'lykanthrop', D, D]);
  var infos = {};
  play(g, function (s) {
    if (s.kind === 'info' && s.roleId === 'seher') infos[s.playerId] = s.lines.slice(-1)[0];
    return scripted({ 'p0:Werwolf': T('p5'), 'p1:Seher': T('p0'), 'p2:Seher': T('p3') })(s);
  }, function (s) { return s.kind === 'deaths'; });
  assert.strictEqual(infos.p1, 'Anna ist Werwolf.');
  assert.strictEqual(infos.p2, 'David ist Werwolf.', 'Lykanthrop erscheint als Werwolf');
});


// Jeder Tod muss auf einen konkreten handelnden Spieler (oder Abstimmung/Liebeskummer) zurückführbar sein.
var BY_ROLE = { jaeger: 'jaeger', raecher: 'raecher', hexe: 'hexe', sm: 'serienmoerder', priest: 'priester', fire: 'pyromane', ritter: 'ritter', girl: 'dorfmaedchen' };
function checkDeathCause(d, game) {
  assert.ok(['vote', 'lover', 'wolves'].concat(Object.keys(BY_ROLE)).indexOf(d.by) >= 0, 'unknown death source ' + d.by);
  var dead = pl(game, d.playerId);
  assert.ok(!dead.alive);
  if (d.by === 'vote') { assert.strictEqual(d.byId, null); return; }
  assert.ok(d.byId != null, 'death needs an acting player');
  var actor = pl(game, d.byId);
  assert.ok(actor, 'actor exists');
  if (d.by === 'lover') { assert.strictEqual(actor.lover, d.playerId); assert.strictEqual(dead.lover, actor.id); return; }
  if (d.by === 'wolves') { assert.ok(actor.team === 'werwolf' || actor.role === 'weisserwolf', 'wolf attacker'); return; }
  // Magd kann eine Rolle übernommen haben – Rolle des Handelnden muss zur Ursache passen
  assert.strictEqual(actor.role, BY_ROLE[d.by], 'actor role for ' + d.by);
  if (d.by === 'raecher') assert.strictEqual(actor.raecherTarget, d.playerId, 'Rächer zieht nur sein eigenes Ziel mit');
  if (d.by === 'jaeger' || d.by === 'raecher' || d.by === 'ritter') assert.ok(!actor.alive);
}

// ---------------------------------------------------------------- fuzz
console.log('Fuzz');
test('300 Zufallsspiele mit Zufalls-Bot', function () {
  var seen = {}, results = {}, overs = 0, capped = 0, totalSteps = 0;
  var allIds = R.ROLES.map(function (r) { return r.id; });
  var DUP_IDS = R.ROLES.filter(function (r) { return r.max >= 2 && r.groupSize === 1 && r.id !== 'dorfbewohner'; }).map(function (r) { return r.id; });
  var dupSeen = {};
  var seed = +(process.env.FUZZ_SEED || 12345);
  function rand() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  for (var gi = 0; gi < 300; gi++) {
    var n = 4 + Math.floor(rand() * 15);
    var rc = E.randomRoles(n, { mode: rand() < 0.5 ? 'chaos' : 'balanced', random: rand });
    // Jede Rolle garantiert abdecken: Rolle gi % 37 hineinzwingen, wenn möglich
    var force = allIds[gi % allIds.length];
    if (force !== 'dorfbewohner' && !rc[force]) {
      var r = R.ROLE_BY_ID[force], trial = JSON.parse(JSON.stringify(rc));
      trial[force] = r.groupSize;
      if (E.validateSetup(n, trial).ok) rc = trial;
    }
    // Duplikate jeder Rolle mit max >= 2 erzeugen
    var dupRole = DUP_IDS[gi % DUP_IDS.length];
    [dupRole].concat(Object.keys(rc)).forEach(function (id, idx) {
      var r = R.ROLE_BY_ID[id]; if (r.max < 2 || r.groupSize !== 1 || (idx > 0 && rand() < 0.5)) return;
      var trial = JSON.parse(JSON.stringify(rc)); trial[id] = Math.min(r.max, (trial[id] || 0) + (trial[id] ? 1 : 2));
      if (!E.validateSetup(n, trial).ok && idx === 0) { // Platz schaffen: eine andere Nicht-Wolf-Rolle entfernen
        Object.keys(trial).forEach(function (o) { if (!E.validateSetup(n, trial).ok && o !== id && R.ROLE_BY_ID[o].team !== 'werwolf') delete trial[o]; });
      }
      if (E.validateSetup(n, trial).ok) rc = trial;
    });
    Object.keys(rc).forEach(function (id) { if (rc[id] >= 2) dupSeen[id] = true; });
    var settings = { hauptmann: rand() < 0.5, tieRule: rand() < 0.5 ? 'none' : 'random', wolvesWinAtParity: rand() < 0.7,
      firstNightKill: rand() < 0.8, revealOnDeath: rand() < 0.7, discussionSeconds: 60 };
    var game = E.createGame({ players: mkPlayers(n), roleCounts: rc, settings: settings, seed: Math.floor(rand() * 1e9) });
    game.players.forEach(function (p) { seen[p.role] = true; });
    var lastId = -1, ids = {}, steps = 0, s;
    for (steps = 0; steps < 2000; steps++) {
      s = E.step(game);
      try { validateStep(s, game); } catch (e) { e.message += ' | game ' + gi + ' step ' + JSON.stringify(s); throw e; }
      assert.ok(s.id > lastId, 'step ids increase'); assert.ok(!ids[s.id]); ids[s.id] = true; lastId = s.id;
      assert.deepStrictEqual(E.step(game), s, 'idempotent');
      if (s.kind === 'deaths') s.deaths.forEach(function (d) {
        try { checkDeathCause(d, game); } catch (e) { e.message += ' | game ' + gi + ' death ' + JSON.stringify(d); throw e; }
      });
      if (s.kind === 'gameOver') break;
      var resp = {};
      if (s.kind === 'choose') {
        if (s.skipLabel && rand() < 0.2) resp = { skip: true };
        else if (s.players) {
          var en = s.players.options.filter(function (id) { return s.players.disabled.indexOf(id) < 0; });
          for (var i = en.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = en[i]; en[i] = en[j]; en[j] = t; }
          var k = s.players.min + Math.floor(rand() * (s.players.max - s.players.min + 1));
          resp = { targets: en.slice(0, k) };
        } else {
          var bs = s.buttons.filter(function (b) { return !b.disabled; });
          resp = bs.length ? { button: bs[Math.floor(rand() * bs.length)].id } : { skip: true };
        }
      }
      try { E.answer(game, resp); } catch (e) { e.message += ' | game ' + gi + ' answer ' + JSON.stringify(resp) + ' to ' + JSON.stringify(s); throw e; }
      var copy = rt(game);
      assert.deepStrictEqual(copy, game, 'JSON round-trip');
      game = copy; // weiter mit der deserialisierten Kopie
    }
    totalSteps += steps;
    if (s.kind === 'gameOver') { overs++; results[s.winnerTeam] = (results[s.winnerTeam] || 0) + 1; }
    else capped++;
  }
  var missing = allIds.filter(function (id) { return !seen[id]; });
  assert.deepStrictEqual(missing, [], 'all roles appear');
  var dupMissing = DUP_IDS.filter(function (id) { return !dupSeen[id]; });
  assert.deepStrictEqual(dupMissing, [], 'duplicates of every multi role appear');
  console.log('       ' + overs + ' Spiele beendet, ' + capped + ' am 2000-Schritte-Limit, Ø ' + Math.round(totalSteps / 300) + ' Schritte. Sieger: ' + JSON.stringify(results));
  assert.ok(overs >= 280, 'most games finish');
});

console.log('\n' + passed + ' bestanden, ' + failed + ' fehlgeschlagen');
process.exit(failed ? 1 : 0);
