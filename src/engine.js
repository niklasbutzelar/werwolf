/* Werwolf – Spiel-Engine (WW.Engine). Zustand ist reines JSON. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  root.WW = root.WW || {};
  if (!root.WW.ROLES && typeof require === 'function') {
    try { var rr = require('./roles.js'); root.WW.ROLES = rr.ROLES; root.WW.ROLE_BY_ID = rr.ROLE_BY_ID; } catch (e) { /* ignore */ }
  }
  function ROLES() { return root.WW.ROLES; }
  function BY(id) { return root.WW.ROLE_BY_ID[id]; }
  function roleName(id) { var r = BY(id); return r ? r.name : id; }

  var DEFAULT_SETTINGS = {
    revealOnDeath: true,
    tieRule: 'none',
    hauptmann: false,
    wolvesWinAtParity: true,
    firstNightKill: true,
    discussionSeconds: 180,
    narration: true,
    sounds: true
  };

  var WOLF_ROLES = ['werwolf', 'wolfsjunges', 'urwolf', 'grosserwolf'];
  var LETHAL_SOLO = ['weisserwolf', 'pyromane', 'serienmoerder'];

  var C = {
    wolves: 'Von den Werwölfen getötet',
    hexe: 'Von der Hexe vergiftet',
    jaeger: 'Vom Jäger erschossen',
    lover: 'Aus Liebeskummer gestorben',
    vote: 'Vom Dorf hingerichtet',
    scape: 'Als Sündenbock hingerichtet',
    raecher: 'Vom Rächer mit in den Tod gerissen',
    holy: 'Durch Weihwasser gestorben',
    priest: 'Vom eigenen Weihwasser gestraft',
    ritter: 'An der rostigen Klinge des Ritters gestorben',
    sm: 'Vom Serienmörder getötet',
    fire: 'Verbrannt'
  };

  // ---------------------------------------------------------------- utils
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(game) { // mulberry32, Zustand im Spiel (JSON)
    var t = (game.rng = (game.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(game, arr) { return arr[Math.floor(rnd(game) * arr.length)]; }
  function shuffleWith(arr, r) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  }
  function P(game, id) { for (var i = 0; i < game.players.length; i++) if (game.players[i].id === id) return game.players[i]; return null; }
  function nm(game, id) { var p = P(game, id); return p ? p.name : '?'; }
  function names(game, ids) { return ids.map(function (id) { return nm(game, id); }).join(', '); }
  function living(game) { return game.players.filter(function (p) { return p.alive; }); }
  function livingIds(game, exceptId) { return living(game).filter(function (p) { return p.id !== exceptId; }).map(function (p) { return p.id; }); }
  function isWolfVoter(p) { return p.alive && (p.team === 'werwolf' || p.role === 'weisserwolf'); }
  function smellsWolf(p) { return p.team === 'werwolf' || p.role === 'weisserwolf'; }
  function hasPower(game, p) {
    var r = BY(p.role);
    if (game.powersLost && r && r.team === 'dorf' && (r.group === 'basis' || r.group === 'dorf') && p.role !== 'dorfbewohner') return false;
    return true;
  }
  function displayRole(p) { return (p.role === 'verfluchter' && p.team === 'werwolf') ? 'werwolf' : p.role; }
  function apparentRole(p) {
    if (p.role === 'lykanthrop') return 'werwolf';
    return displayRole(p);
  }
  function front(game, items) { game.queue = items.filter(Boolean).concat(game.queue); }
  function log(game, s) {
    var pre = game.phase === 'night' ? 'Nacht ' + game.nightNo + ': ' : (game.phase === 'day' ? 'Tag ' + game.dayNo + ': ' : '');
    game.log.push(pre + s);
  }
  function uniq(arr) { var o = []; arr.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }

  // ---------------------------------------------------------------- setup
  function validateSetup(playerCount, roleCounts, vopts) {
    var errors = [];
    roleCounts = roleCounts || {};
    var n = playerCount | 0;
    if (n < 3) errors.push('Es werden mindestens 3 Spieler benötigt.');
    var total = 0, wolves = 0;
    Object.keys(roleCounts).forEach(function (id) {
      var c = roleCounts[id] | 0;
      if (id === 'dorfbewohner') return;
      var r = BY(id);
      if (!r) { errors.push('Unbekannte Rolle: ' + id + '.'); return; }
      if (c < 0) { errors.push('Ungültige Anzahl für ' + r.name + '.'); return; }
      if (c === 0) return;
      if (c > r.max && !(vopts && vopts.ignoreMax && r.max >= 2)) errors.push('Zu viele ' + r.name + ' (höchstens ' + r.max + ').');
      if (c % r.groupSize !== 0) errors.push(r.name + ' gibt es nur in Gruppen von ' + r.groupSize + '.');
      total += c;
      if (r.team === 'werwolf') wolves += c;
    });
    if (total > n) errors.push('Zu viele Rollen: ' + total + ' Rollen für ' + n + ' Spieler.');
    if (wolves < 1) errors.push('Es wird mindestens ein Werwolf benötigt.');
    return { ok: errors.length === 0, errors: errors, villagers: Math.max(0, n - total) };
  }

  function randomRoles(playerCount, opts) {
    opts = opts || {};
    var n = Math.max(3, playerCount | 0);
    var mode = opts.mode === 'chaos' ? 'chaos' : 'balanced';
    var rand = typeof opts.random === 'function' ? opts.random : Math.random;
    var pool = (opts.pool && opts.pool.length ? opts.pool : ROLES().map(function (r) { return r.id; }))
      .filter(function (id) { return BY(id) && id !== 'dorfbewohner'; });
    pool = uniq(pool);
    var counts = {}, used = 0, solos = 0;
    var vp = BY('dorfbewohner').power;
    function can(id) {
      var r = BY(id), c = counts[id] || 0;
      return c + r.groupSize <= r.max && used + r.groupSize <= n;
    }
    function add(id) { var r = BY(id); counts[id] = (counts[id] || 0) + r.groupSize; used += r.groupSize; if (r.team === 'solo') solos++; }
    function power() {
      var s = (n - used) * vp;
      Object.keys(counts).forEach(function (id) { s += BY(id).power * counts[id]; });
      return s;
    }
    var wolfIds = pool.filter(function (id) { return BY(id).team === 'werwolf'; });
    if (!wolfIds.length) wolfIds = ['werwolf'];
    function addWolf(preferSpecial) {
      var specials = shuffleWith(wolfIds.filter(function (id) { return id !== 'werwolf' && can(id); }), rand);
      if (specials.length && (preferSpecial || wolfIds.indexOf('werwolf') < 0)) { add(specials[0]); return true; }
      if (can('werwolf')) { add('werwolf'); return true; }
      return false;
    }
    if (mode === 'balanced') {
      var W = Math.max(1, Math.round(n / 4));
      if (W > n - 2) W = Math.max(1, n - 2);
      for (var i = 0; i < W; i++) addWolf(rand() < 0.35);
      var soloLimit = n < 9 ? 1 : 2;
      var slots = n - used;
      var wantSpecials = Math.max(1, Math.round(slots * (0.45 + rand() * 0.4)));
      var cands = shuffleWith(pool.filter(function (id) { return BY(id).team !== 'werwolf'; }), rand);
      var added = 0;
      for (var pass = 0; pass < 2; pass++) {
        for (var k = 0; k < cands.length && added < wantSpecials; k++) {
          var id = cands[k], r = BY(id);
          if ((counts[id] || 0) > 0 || !can(id)) continue;
          if (r.team === 'solo' && solos >= soloLimit) continue;
          var cur = power(), np = cur + r.groupSize * (r.power - vp);
          if (Math.abs(np) < Math.abs(cur) || Math.abs(np) <= 3 || (pass === 1 && Math.abs(np) <= Math.abs(cur) + 1)) { add(id); added++; }
        }
      }
      // Wenn das Dorf noch zu stark ist: einen Wolf dazu
      if (power() > 6 && used < n && (n - used) >= 1) {
        var wolvesNow = 0; Object.keys(counts).forEach(function (id) { if (BY(id).team === 'werwolf') wolvesNow += counts[id]; });
        if (wolvesNow < Math.floor(n / 3)) addWolf(false);
      }
    } else {
      var maxW = Math.max(1, Math.floor(n / 3));
      var Wc = 1 + Math.floor(rand() * maxW);
      for (var w = 0; w < Wc; w++) addWolf(rand() < 0.5);
      var cands2 = shuffleWith(pool.filter(function (id) { return BY(id).team !== 'werwolf'; }), rand);
      var p = 0.4 + rand() * 0.5;
      cands2.forEach(function (id) { if (can(id) && rand() < p) add(id); });
    }
    if (opts.noVillagers) {
      // Keine Dorfbewohner: Restplätze mit Rollen aus dem Pool füllen (erst Nicht-Wölfe, dann Wölfe)
      var fill = shuffleWith(pool.filter(function (id) { return BY(id).team !== 'werwolf'; }), rand).concat(shuffleWith(wolfIds.slice(), rand));
      var guard = 0;
      while (used < n && guard++ < 500) {
        var wolvesNow2 = 0; Object.keys(counts).forEach(function (id) { if (BY(id).team === 'werwolf') wolvesNow2 += counts[id]; });
        var wolfCap = Math.max(1, Math.floor(n / 3));
        var okId = function (id) { return can(id) && (BY(id).team !== 'werwolf' || wolvesNow2 < wolfCap); };
        var next = fill.filter(function (id) { return okId(id) && (BY(id).team !== 'solo' || solos < (n < 9 ? 1 : 2)); })[0];
        if (!next) next = fill.filter(okId)[0];
        // Pool reicht nicht: mehrfach erlaubte Rollen (max >= 2) beliebig oft wiederholen, Wölfe bleiben begrenzt
        if (!next) next = fill.filter(function (id) { var r = BY(id); return r.max >= 2 && r.groupSize === 1 && r.team !== 'werwolf' && used + 1 <= n; })[0];
        if (!next) break;
        add(next);
        fill.push(fill.splice(fill.indexOf(next), 1)[0]);
      }
    }
    return counts;
  }

  function createGame(opts) {
    opts = opts || {};
    var settings = {};
    Object.keys(DEFAULT_SETTINGS).forEach(function (k) { settings[k] = DEFAULT_SETTINGS[k]; });
    if (opts.settings) Object.keys(opts.settings).forEach(function (k) { settings[k] = opts.settings[k]; });
    var plist = opts.players || [];
    var rc = opts.roleCounts || {};
    var v = validateSetup(plist.length, rc, { ignoreMax: !!opts.ignoreMax });
    if (!v.ok) throw new Error(v.errors.join(' '));
    var seed = (opts.seed != null ? opts.seed : Math.floor(Math.random() * 4294967296)) | 0;
    var game = {
      version: 1, settings: settings, rng: seed,
      stepSeq: 0, cur: null, meta: null, queue: [{ t: 'nightStart' }],
      phase: 'setup', nightNo: 0, dayNo: 0, night: null,
      players: [], log: [],
      captain: null, captainElected: false, engelOpen: true, powersLost: false,
      wolfDied: false, wolfRoundsNext: 1, ritterPending: [], doubleVote: false,
      instantWin: null, intro: null, votes: [], electVotes: [], suspicions: [],
      over: false, winner: null
    };
    var roles = [];
    Object.keys(rc).forEach(function (id) { if (id === 'dorfbewohner') return; for (var i = 0; i < (rc[id] | 0); i++) roles.push(id); });
    while (roles.length < plist.length) roles.push('dorfbewohner');
    shuffleWith(roles, function () { return rnd(game); });
    // Optional (Tests/Debug): feste Rollen in Sitzreihenfolge
    if (Array.isArray(opts.roles) && opts.roles.length === plist.length) roles = opts.roles.slice();
    plist.forEach(function (pp, i) {
      var role = roles[i];
      game.players.push({
        id: pp.id, name: pp.name, avatar: pp.avatar == null ? i : pp.avatar,
        role: role, origRole: role, team: BY(role).team,
        alive: true, revealed: false, cause: null, notes: [], introDone: false, roleChanged: false,
        lover: null, enchantedBy: [], dousedBy: [], lives: role === 'alte' ? 1 : 0,
        heal: true, poison: true, lastProtected: null, raecherTarget: null, model: null,
        used: false, prinzUsed: false, noVote: false, foxLost: false, dogChosen: false, bounty: null
      });
    });
    // Kopfgeldjäger: festes Zufallsziel für das ganze Spiel
    game.players.forEach(function (k) {
      if (k.role !== 'kopfgeld') return;
      var others = game.players.filter(function (q) { return q.id !== k.id; });
      if (others.length) k.bounty = others[Math.floor(rnd(game) * others.length)].id;
    });
    game.log.push('Spielbeginn mit ' + plist.length + ' Spielern.');
    advance(game);
    return game;
  }

  // ---------------------------------------------------------------- steps
  function setCur(game, step, meta) {
    step.id = ++game.stepSeq;
    if (step.speak === undefined) step.speak = null;
    if (step.sound === undefined) step.sound = null;
    if (step.playerId != null && step.playerId === game.intro && (step.kind === 'choose' || step.kind === 'info')) {
      var p = P(game, step.playerId);
      var lines = introLines(game, p);
      game.intro = null;
      if (step.kind === 'choose') step.info = uniq(lines.concat(step.info || []));
      else step.lines = uniq(lines.concat(step.lines || []));
    }
    game.cur = step;
    game.meta = meta || { h: 'noop' };
  }

  function introLines(game, p) {
    var lines = [];
    if ((game.nightNo === 1 && !p.introDone) || p.roleChanged) {
      lines.push('Du bist ' + roleName(displayRole(p)) + '.');
      p.introDone = true; p.roleChanged = false;
      if (p.role === 'schwestern' || p.role === 'brueder') {
        var sib = game.players.filter(function (q) { return q.id !== p.id && q.role === p.role && q.origRole === p.role; }).map(function (q) { return q.id; });
        if (sib.length) lines.push((p.role === 'schwestern' ? (sib.length === 1 ? 'Deine Schwester: ' : 'Deine Schwestern: ') : (sib.length === 1 ? 'Dein Bruder: ' : 'Deine Brüder: ')) + names(game, sib));
      }
    }
    if (isWolfVoter(p)) lines.push(wolfLine(game, p));
    if (p.role === 'kopfgeld' && p.team === 'solo' && p.bounty) lines.push('Dein Ziel: ' + nm(game, p.bounty) + '. Bring das Dorf dazu, ' + nm(game, p.bounty) + ' hinzurichten.');
    lines = lines.concat(p.notes);
    p.notes = [];
    if (p.alive) p.enchantedBy.forEach(function (rfId) {
      var ench = game.players.filter(function (q) { return q.alive && q.enchantedBy.indexOf(rfId) >= 0; }).map(function (q) { return q.id; });
      lines.push('Du bist vom Rattenfänger verzaubert. Verzaubert sind: ' + names(game, ench) + '.');
    });
    return lines;
  }
  function wolfLine(game, p) {
    var others = game.players.filter(function (q) { return q.id !== p.id && isWolfVoter(q); }).map(function (q) { return q.id; });
    return others.length ? 'Die anderen Werwölfe: ' + names(game, others) : 'Du bist der einzige lebende Werwolf.';
  }

  function handoffStep(game, p, theme) {
    return { kind: 'handoff', theme: theme, title: p.name, text: 'Gib das Gerät an ' + p.name + '.',
      speak: 'Gib das Gerät an ' + p.name, playerId: p.id, button: 'Ich bin ' + p.name };
  }

  function chooseStep(p, o) {
    return {
      kind: 'choose', theme: o.theme || 'role', title: o.title || roleName(('roleId' in o ? o.roleId : null) || p.role),
      text: o.text || '', playerId: p.id, roleId: ('roleId' in o) ? o.roleId : p.role,
      info: o.info || [], players: o.players || null, buttons: o.buttons || null,
      votes: o.votes || null, confirmLabel: o.confirmLabel || 'Auswählen',
      skipLabel: o.skipLabel || null
    };
  }
  function popt(options, min, max, disabled) {
    disabled = disabled || [];
    var enabled = options.filter(function (id) { return disabled.indexOf(id) < 0; }).length;
    max = Math.min(max, enabled); min = Math.min(min, max);
    return { options: options, min: min, max: max, disabled: disabled };
  }
  function infoStep(game, p, roleId, lines, highlight, title) {
    return { kind: 'info', theme: p ? 'role' : (game.phase === 'day' ? 'day' : 'night'),
      title: title || (roleId ? roleName(roleId) : 'Info'), text: '',
      playerId: p ? p.id : null, roleId: roleId || null, lines: lines, highlight: highlight || [], button: 'Weiter' };
  }

  // ------------------------------------------------------------ night actions
  function nightActions(game, p) {
    var n = game.night, acts = [], nn = game.nightNo;
    function A(a, extra) { var it = { t: 'act', pid: p.id, a: a }; if (extra) Object.keys(extra).forEach(function (k) { it[k] = extra[k]; }); acts.push(it); }
    if (p.role === 'wolfshund' && nn === 1 && !p.dogChosen) A('wolfshund');
    if (isWolfVoter(p)) {
      for (var r = 0; r < n.rounds; r++) A('wolfVote', { round: r });
      if (p.role === 'urwolf' && !p.used && n.rounds > 0) A('urwolf');
      if (p.role === 'grosserwolf' && !game.wolfDied && n.rounds > 0) A('grosserwolf');
      if (p.role === 'weisserwolf' && nn % 2 === 0) A('weisserwolf');
    }
    if (hasPower(game, p)) {
      switch (p.role) {
        case 'seher': A('seher'); break;
        case 'hexe': if (p.heal || p.poison) A('hexe'); break;
        case 'doktor': A('doktor'); break;
        case 'amor': if (nn === 1) A('amor'); break;
        case 'raecher': A('raecher'); break;
        case 'priester': if (!p.used) A('priester'); break;
        case 'dorfmaedchen': A('dorfmaedchen'); break;
        case 'leibwaechter': A('leibwaechter'); break;
        case 'fuchs': if (!p.foxLost) A('fuchs'); break;
        case 'richter': if (!p.used) A('richter'); break;
        case 'wildeskind': if (nn === 1) A('wildeskind'); break;
        case 'pyromane': A('pyromane'); break;
        case 'rattenfaenger': A('rattenfaenger'); break;
        case 'serienmoerder': A('serienmoerder'); break;
      }
    }
    return acts;
  }

  // Jede Aktion: build(game, p, it) -> step | null ; done(game, p, it, resp, step)
  var ACT = {};

  ACT.decoy = {
    build: function (game, p) {
      var opts = livingIds(game, p.id);
      if (!opts.length) return infoStep(game, p, displayRole(p), ['Für dich gibt es gerade nichts zu tun.']);
      return chooseStep(p, { roleId: displayRole(p), text: 'Wen verdächtigst du am meisten?', players: popt(opts, 1, 1), confirmLabel: 'Auswählen' });
    },
    done: function (game, p, it, resp) { if (resp.targets) game.suspicions.push({ night: game.nightNo, voterId: p.id, targetId: resp.targets[0] }); }
  };

  ACT.wolfVote = {
    build: function (game, p, it) {
      var opts = living(game).filter(function (q) { return !smellsWolf(q); }).map(function (q) { return q.id; });
      if (!opts.length) return null;
      var text = 'Wähle einen Spieler aus, der umgebracht werden soll. Die anderen Werwölfe können deine Wahl sehen. Bei Stimmengleichheit wird ein zufälliges Opfer ausgewählt.';
      if (game.night.rounds > 1) text = (it.round === 0 ? 'Das Wolfsjunge ist tot – heute Nacht tötet ihr zwei Opfer. Erstes Opfer: ' : 'Zweites Opfer: ') + text;
      var wr = (WOLF_ROLES.indexOf(p.role) >= 0 || p.role === 'weisserwolf') ? p.role : 'werwolf';
      var prev = game.night.wolfVotes[it.round].filter(function (v) { return v.voterId !== p.id; });
      var winfo = [wolfLine(game, p)].concat(prev.length ? prev.map(function (v) { return nm(game, v.voterId) + ' hat ' + nm(game, v.targetId) + ' gewählt.'; }) : ['Du stimmst als Erster ab.']);
      return chooseStep(p, { roleId: wr, title: 'Werwolf', text: text, info: winfo, players: popt(opts, 1, 1),
        votes: clone(game.night.wolfVotes[it.round]), confirmLabel: 'Umbringen' });
    },
    done: function (game, p, it, resp) {
      var v = game.night.wolfVotes[it.round];
      for (var i = v.length - 1; i >= 0; i--) if (v[i].voterId === p.id) v.splice(i, 1);
      v.push({ voterId: p.id, targetId: resp.targets[0] });
    }
  };

  ACT.urwolf = {
    build: function (game, p) {
      return chooseStep(p, { text: 'Möchtest du das Opfer der Werwölfe in dieser Nacht infizieren, statt es zu töten? Es überlebt und wird heimlich zum Werwolf. Das geht nur einmal pro Spiel.',
        buttons: [{ id: 'infect', label: 'Infizieren', icon: 'check', disabled: false }], confirmLabel: 'Infizieren', skipLabel: 'Nicht infizieren' });
    },
    done: function (game, p, it, resp) { if (resp.button === 'infect') game.night.infects.push(p.id); }
  };

  ACT.grosserwolf = {
    build: function (game, p) {
      var opts = living(game).filter(function (q) { return !smellsWolf(q); }).map(function (q) { return q.id; });
      if (!opts.length) return null;
      return chooseStep(p, { text: 'Solange noch kein Werwolf gestorben ist, darfst du ein zusätzliches Opfer wählen.', players: popt(opts, 1, 1),
        confirmLabel: 'Umbringen', skipLabel: 'Überspringen' });
    },
    done: function (game, p, it, resp) { if (resp.targets) game.night.gws.push({ by: p.id, target: resp.targets[0] }); }
  };

  ACT.weisserwolf = {
    build: function (game, p) {
      var opts = living(game).filter(function (q) { return q.id !== p.id && q.team === 'werwolf'; }).map(function (q) { return q.id; });
      if (!opts.length) return null;
      return chooseStep(p, { text: 'Du darfst in dieser Nacht heimlich einen Werwolf töten.', players: popt(opts, 1, 1),
        confirmLabel: 'Umbringen', skipLabel: 'Überspringen' });
    },
    done: function (game, p, it, resp) { if (resp.targets) game.night.wws.push({ by: p.id, target: resp.targets[0] }); }
  };

  ACT.seher = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle einen Spieler aus, dessen Rolle du sehen möchtest.', players: popt(opts, 1, 1), confirmLabel: 'Ansehen' });
    },
    done: function (game, p, it, resp) {
      var t = P(game, resp.targets[0]); var ar = apparentRole(t);
      log(game, p.name + ' (Seher) sieht sich ' + t.name + ' an: ' + roleName(ar) + '.');
      front(game, [{ t: 'info', pid: p.id, roleId: 'seher', lines: [t.name + ' ist ' + roleName(ar) + '.'], highlight: [t.id], seenRole: ar }]);
    }
  };

  ACT.hexe = {
    build: function (game, p) {
      var noVictim = game.night.rounds === 0;
      return chooseStep(p, { text: 'Verwende das Gift, um einen Spieler umzubringen, oder den Heiltrank, um das Opfer der Werwölfe in dieser Nacht zu beschützen. Du hast beide Tränke nur einmal.',
        buttons: [{ id: 'heal', label: 'Heiltrank', icon: 'heal', disabled: !p.heal || noVictim },
                  { id: 'poison', label: 'Gift', icon: 'poison', disabled: !p.poison || livingIds(game, p.id).length === 0 }],
        confirmLabel: 'Auswählen', skipLabel: 'Überspringen' });
    },
    done: function (game, p, it, resp) {
      if (resp.button === 'heal') { p.heal = false; game.night.heals.push(p.id); log(game, p.name + ' (Hexe) benutzt den Heiltrank.'); }
      else if (resp.button === 'poison') front(game, [{ t: 'act', pid: p.id, a: 'hexePoison' }]);
    }
  };
  ACT.hexePoison = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle einen Spieler aus, den du vergiften möchtest.', players: popt(opts, 1, 1), confirmLabel: 'Vergiften', skipLabel: 'Doch nicht' });
    },
    done: function (game, p, it, resp) {
      if (resp.targets) { p.poison = false; game.night.poisons.push({ by: p.id, target: resp.targets[0] }); log(game, p.name + ' (Hexe) vergiftet ' + nm(game, resp.targets[0]) + '.'); }
    }
  };

  ACT.doktor = {
    build: function (game, p) {
      var opts = livingIds(game, null);
      var dis = p.lastProtected && opts.indexOf(p.lastProtected) >= 0 ? [p.lastProtected] : [];
      return chooseStep(p, { text: 'Wähle einen Spieler aus, den du beschützen möchtest.', info: dis.length ? ['Du darfst ' + nm(game, dis[0]) + ' nicht zweimal hintereinander beschützen.'] : [],
        players: popt(opts, 1, 1, dis), confirmLabel: 'Beschützen' });
    },
    done: function (game, p, it, resp) { p.lastProtected = resp.targets[0]; game.night.docs.push({ by: p.id, target: resp.targets[0] }); }
  };

  ACT.amor = {
    build: function (game, p) {
      var opts = livingIds(game, null); if (opts.length < 2) return null;
      return chooseStep(p, { text: 'Wähle zwei Spieler aus, die sich unsterblich ineinander verlieben. Stirbt einer von ihnen, stirbt auch der andere.', players: popt(opts, 2, 2), confirmLabel: 'Verlieben' });
    },
    done: function (game, p, it, resp) {
      var a = P(game, resp.targets[0]), b = P(game, resp.targets[1]);
      a.lover = b.id; b.lover = a.id;
      [[a, b], [b, a]].forEach(function (x) {
        var mixed = (x[0].team === 'werwolf') !== (x[1].team === 'werwolf') || x[0].team === 'solo' || x[1].team === 'solo';
        x[0].notes.push('Amor hat dich verliebt: Du liebst ' + x[1].name + '. Stirbt einer von euch, stirbt auch der andere.' +
          (mixed ? ' Gehört ihr zu verschiedenen Seiten, gewinnt ihr nur gemeinsam als die letzten Überlebenden.' : ''));
      });
      log(game, 'Amor verliebt ' + a.name + ' und ' + b.name + '.');
    }
  };

  ACT.raecher = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle einen Spieler aus. Wenn du stirbst, nimmst du ihn mit in den Tod.',
        info: p.raecherTarget && P(game, p.raecherTarget).alive ? ['Dein bisheriges Ziel: ' + nm(game, p.raecherTarget)] : [],
        players: popt(opts, 1, 1), confirmLabel: 'Auswählen' });
    },
    done: function (game, p, it, resp) { p.raecherTarget = resp.targets[0]; }
  };

  ACT.priester = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Du kannst einmal im Spiel Weihwasser auf einen Spieler werfen. Ist er ein Werwolf, stirbt er – sonst stirbst du selbst.',
        players: popt(opts, 1, 1), confirmLabel: 'Weihwasser werfen', skipLabel: 'Nicht jetzt' });
    },
    done: function (game, p, it, resp) { if (resp.targets) { p.used = true; game.night.priests.push({ by: p.id, target: resp.targets[0] }); } }
  };

  ACT.dorfmaedchen = {
    build: function (game, p) {
      return chooseStep(p, { text: 'Möchtest du heimlich blinzeln? Du siehst die bisherigen Stimmen der Werwölfe und erkennst einen Werwolf – aber mit 25 % Wahrscheinlichkeit erwischen sie dich.',
        buttons: [{ id: 'peek', label: 'Blinzeln', icon: 'eye', disabled: false }], confirmLabel: 'Blinzeln', skipLabel: 'Weiterschlafen' });
    },
    done: function (game, p, it, resp) {
      if (resp.button !== 'peek') return;
      var lines = [], hl = [];
      var votes = game.night.wolfVotes[0] || [];
      if (votes.length) lines.push('Bisherige Stimmen der Werwölfe: ' + votes.map(function (v) { return nm(game, v.voterId) + ' → ' + nm(game, v.targetId); }).join(', '));
      else lines.push('Die Werwölfe haben noch nicht abgestimmt.');
      var wolves = game.players.filter(function (q) { return isWolfVoter(q) && q.id !== p.id; });
      if (wolves.length) { var w = pick(game, wolves); lines.push('Du erkennst einen Werwolf: ' + w.name + '.'); hl.push(w.id); }
      else lines.push('Du siehst keinen Werwolf.');
      if (rnd(game) < 0.25) { game.night.girlsCaught.push(p.id); log(game, p.name + ' (Dorfmädchen) wird beim Blinzeln erwischt.'); }
      front(game, [{ t: 'info', pid: p.id, roleId: 'dorfmaedchen', lines: lines, highlight: hl }]);
    }
  };

  ACT.leibwaechter = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle einen Spieler aus, den du beschützen möchtest. Greifen die Werwölfe ihn an, stirbst du an seiner Stelle.', players: popt(opts, 1, 1), confirmLabel: 'Beschützen' });
    },
    done: function (game, p, it, resp) { game.night.guards.push({ by: p.id, target: resp.targets[0] }); }
  };

  ACT.fuchs = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle drei Spieler aus. Du erfährst, ob mindestens ein Werwolf unter ihnen ist. Ist keiner dabei, verlierst du deine Fähigkeit.', players: popt(opts, 3, 3), confirmLabel: 'Erschnüffeln' });
    },
    done: function (game, p, it, resp) {
      var any = resp.targets.some(function (id) { return smellsWolf(P(game, id)); });
      var lines = [any ? 'Unter ' + names(game, resp.targets) + ' ist mindestens ein Werwolf.' : 'Unter ' + names(game, resp.targets) + ' ist kein Werwolf. Du verlierst deine Fähigkeit.'];
      if (!any) p.foxLost = true;
      front(game, [{ t: 'info', pid: p.id, roleId: 'fuchs', lines: lines, highlight: resp.targets }]);
    }
  };

  ACT.richter = {
    build: function (game, p) {
      return chooseStep(p, { text: 'Möchtest du, dass es morgen zwei Abstimmungen gibt? Das geht nur einmal pro Spiel.',
        buttons: [{ id: 'double', label: 'Zwei Abstimmungen', icon: 'check', disabled: false }], confirmLabel: 'Festlegen', skipLabel: 'Nicht jetzt' });
    },
    done: function (game, p, it, resp) { if (resp.button === 'double') { p.used = true; game.doubleVote = true; log(game, p.name + ' (Richter) ordnet zwei Abstimmungen an.'); } }
  };

  ACT.wolfshund = {
    build: function (game, p) {
      return chooseStep(p, { text: 'Entscheide, zu wem du gehören möchtest: zum Dorf oder zu den Werwölfen.',
        buttons: [{ id: 'dorf', label: 'Dorf', icon: 'group', disabled: false }, { id: 'werwolf', label: 'Werwölfe', icon: 'skull', disabled: false }], confirmLabel: 'Auswählen' });
    },
    done: function (game, p, it, resp) {
      p.dogChosen = true;
      if (resp.button === 'werwolf') {
        p.team = 'werwolf';
        log(game, p.name + ' (Wolfshund) schließt sich den Werwölfen an.');
        var acts = [];
        for (var r = 0; r < game.night.rounds; r++) acts.push({ t: 'act', pid: p.id, a: 'wolfVote', round: r });
        front(game, acts);
      } else log(game, p.name + ' (Wolfshund) bleibt beim Dorf.');
    }
  };

  ACT.wildeskind = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle dein Vorbild. Stirbt es, wirst du zum Werwolf.', players: popt(opts, 1, 1), confirmLabel: 'Auswählen' });
    },
    done: function (game, p, it, resp) { p.model = resp.targets[0]; log(game, p.name + ' (Wildes Kind) wählt ' + nm(game, p.model) + ' als Vorbild.'); }
  };

  ACT.pyromane = {
    build: function (game, p) {
      var douseable = livingIds(game, p.id).filter(function (id) { return P(game, id).dousedBy.indexOf(p.id) < 0; });
      var doused = living(game).filter(function (q) { return q.dousedBy.indexOf(p.id) >= 0; });
      return chooseStep(p, { text: 'Übergieße einen Spieler mit Öl oder zünde alle Übergossenen an.',
        info: doused.length ? ['Mit Öl übergossen: ' + names(game, doused.map(function (q) { return q.id; }))] : ['Noch niemand ist mit Öl übergossen.'],
        buttons: [{ id: 'douse', label: 'Übergießen', icon: 'oil', disabled: douseable.length === 0 },
                  { id: 'ignite', label: 'Anzünden', icon: 'fire', disabled: doused.length === 0 }],
        confirmLabel: 'Auswählen', skipLabel: 'Überspringen' });
    },
    done: function (game, p, it, resp) {
      if (resp.button === 'ignite') { game.night.ignites.push(p.id); log(game, p.name + ' (Pyromane) zündet an.'); }
      else if (resp.button === 'douse') front(game, [{ t: 'act', pid: p.id, a: 'pyroDouse' }]);
    }
  };
  ACT.pyroDouse = {
    build: function (game, p) {
      var opts = livingIds(game, p.id).filter(function (id) { return P(game, id).dousedBy.indexOf(p.id) < 0; });
      if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle einen Spieler aus, den du mit Öl übergießen möchtest.', players: popt(opts, 1, 1), confirmLabel: 'Übergießen' });
    },
    done: function (game, p, it, resp) { P(game, resp.targets[0]).dousedBy.push(p.id); }
  };

  ACT.rattenfaenger = {
    build: function (game, p) {
      var opts = livingIds(game, p.id).filter(function (id) { return P(game, id).enchantedBy.indexOf(p.id) < 0; });
      if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle zwei Spieler aus, die du mit deiner Flöte verzauberst.', players: popt(opts, 2, 2), confirmLabel: 'Verzaubern' });
    },
    done: function (game, p, it, resp) { game.night.enchants.push({ by: p.id, targets: resp.targets.slice() }); }
  };

  ACT.serienmoerder = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { text: 'Wähle einen Spieler aus, den du töten möchtest.', players: popt(opts, 1, 1), confirmLabel: 'Töten' });
    },
    done: function (game, p, it, resp) { game.night.sms.push({ by: p.id, target: resp.targets[0] }); }
  };

  // ---- Tag-/Folge-Aktionen
  ACT.jaegerShot = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { theme: game.phase === 'day' ? 'day' : 'role', text: 'Du bist gestorben. Wähle einen Spieler aus, den du mit in den Tod nimmst.', players: popt(opts, 1, 1), confirmLabel: 'Erschießen' });
    },
    done: function (game, p, it, resp) {
      log(game, p.name + ' (Jäger) erschießt ' + nm(game, resp.targets[0]) + '.');
      var batch = killPlayers(game, [{ pid: resp.targets[0], cause: C.jaeger, by: 'jaeger', byId: p.id }]);
      front(game, deathsItems(batch, 'Der Schuss des Jägers', []));
    }
  };
  ACT.succ = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      return chooseStep(p, { theme: 'day', title: 'Hauptmann', text: 'Du warst Hauptmann. Bestimme deinen Nachfolger.', players: popt(opts, 1, 1), confirmLabel: 'Ernennen' });
    },
    done: function (game, p, it, resp) {
      game.captain = resp.targets[0];
      log(game, nm(game, game.captain) + ' wird neuer Hauptmann.');
      front(game, [{ t: 'pubinfo', title: 'Hauptmann', lines: [nm(game, game.captain) + ' ist der neue Hauptmann. Seine Stimme zählt doppelt.'], highlight: [game.captain] }]);
    }
  };
  ACT.elect = {
    build: function (game, p) {
      var opts = livingIds(game, null);
      return chooseStep(p, { roleId: null, theme: 'day', title: 'Hauptmannwahl', text: 'Wähle geheim, wer Hauptmann werden soll. Die Stimme des Hauptmanns zählt bei Abstimmungen doppelt.', players: popt(opts, 1, 1), confirmLabel: 'Wählen', skipLabel: 'Enthaltung' });
    },
    done: function (game, p, it, resp) { if (resp.targets) game.electVotes.push({ voterId: p.id, targetId: resp.targets[0] }); }
  };
  ACT.vote = {
    build: function (game, p) {
      var opts = livingIds(game, p.id); if (!opts.length) return null;
      var info = [];
      if (game.captain === p.id) info.push('Du bist Hauptmann – deine Stimme zählt doppelt.');
      if (p.role === 'pazifist' && hasPower(game, p)) {
        return chooseStep(p, { roleId: null, theme: 'day', title: 'Abstimmung', text: 'Wen soll das Dorf hinrichten? Als Pazifist darfst du nur „Enthaltung“ wählen.', info: info,
          buttons: [{ id: 'abstain', label: 'Enthaltung', icon: 'check', disabled: false }], confirmLabel: 'Abstimmen' });
      }
      return chooseStep(p, { roleId: null, theme: 'day', title: 'Abstimmung', text: 'Wen soll das Dorf hinrichten?', info: info, players: popt(opts, 1, 1), confirmLabel: 'Abstimmen', skipLabel: 'Enthaltung' });
    },
    done: function (game, p, it, resp) { if (resp.targets) game.votes.push({ voterId: p.id, targetId: resp.targets[0] }); }
  };
  ACT.magd = {
    build: function (game, p, it) {
      return chooseStep(p, { theme: 'day', text: nm(game, it.target) + ' soll hingerichtet werden. Möchtest du seine Rolle übernehmen? Das Dorf erfährt davon, aber nicht, welche Rolle es ist.',
        buttons: [{ id: 'take', label: 'Rolle übernehmen', icon: 'check', disabled: false }], confirmLabel: 'Übernehmen', skipLabel: 'Nein' });
    },
    done: function (game, p, it, resp) {
      var hide = false, items = [];
      if (resp.button === 'take') {
        var dead = P(game, it.target);
        hide = true;
        p.role = dead.role; p.team = dead.team; p.roleChanged = false;
        p.heal = true; p.poison = true; p.used = false; p.lastProtected = null; p.lives = p.role === 'alte' ? 1 : 0;
        p.prinzUsed = false; p.noVote = false; p.foxLost = false; p.dogChosen = dead.dogChosen; p.model = null;
        log(game, p.name + ' (Magd) übernimmt die Rolle von ' + dead.name + ' (' + roleName(dead.role) + ').');
        items.push({ t: 'info', pid: p.id, roleId: displayRole(p), lines: ['Du bist jetzt ' + roleName(displayRole(p)) + '.'], highlight: [] });
        items.push({ t: 'pubinfo', title: 'Ergebene Magd', lines: [p.name + ' ist die Ergebene Magd und übernimmt die Rolle von ' + dead.name + '.'], highlight: [p.id] });
      }
      items.push({ t: 'execute', target: it.target, cause: it.cause, hide: hide });
      front(game, items);
    }
  };

  // ---------------------------------------------------------------- deaths
  function killPlayers(game, list) {
    var out = { deaths: [], follow: [] };
    var q = list.slice();
    while (q.length) {
      var d = q.shift(); var p = P(game, d.pid);
      if (!p || !p.alive) continue;
      p.alive = false; p.cause = d.cause;
      var reveal = !!game.settings.revealOnDeath && !d.hide;
      if (reveal) p.revealed = true;
      out.deaths.push({ playerId: p.id, roleId: reveal ? p.role : null, cause: d.cause, by: d.by, byId: d.byId == null ? null : d.byId });
      log(game, p.name + ' stirbt (' + d.cause + ', ' + roleName(p.role) + ').');
      if (p.role === 'engel' && p.team === 'solo' && game.engelOpen && !game.instantWin) game.instantWin = { team: 'engel', ids: [p.id] };
      if (p.role === 'gerber' && d.by === 'vote' && !game.instantWin) game.instantWin = { team: 'gerber', ids: [p.id] };
      game.players.forEach(function (k) {
        if (k.role !== 'kopfgeld' || k.team !== 'solo' || k.bounty !== p.id) return;
        if (d.by === 'vote' && k.alive && k.id !== p.id) { if (!game.instantWin) game.instantWin = { team: 'kopfgeld', ids: [k.id] }; }
        else if (k.alive) { k.team = 'dorf'; k.notes.push('Dein Ziel ' + p.name + ' ist nicht durch das Dorf gestorben. Du spielst ab jetzt für das Dorf.'); log(game, k.name + ' (Kopfgeldjäger) hat sein Ziel verloren und spielt für das Dorf.'); }
      });
      if (p.team === 'werwolf') game.wolfDied = true;
      if (p.role === 'wolfsjunges') game.wolfRoundsNext = 2;
      if (p.lover) { var l = P(game, p.lover); if (l && l.alive) q.push({ pid: l.id, cause: C.lover, by: 'lover', byId: p.id }); }
      if (p.role === 'raecher' && hasPower(game, p) && p.raecherTarget) { var rt = P(game, p.raecherTarget); if (rt && rt.alive) q.push({ pid: rt.id, cause: C.raecher, by: 'raecher', byId: p.id }); }
      if (p.role === 'jaeger' && hasPower(game, p)) out.follow.push({ t: 'hunter', pid: p.id });
      if (game.captain === p.id) out.follow.push({ t: 'succ', pid: p.id });
      if (p.role === 'ritter' && hasPower(game, p) && d.by === 'wolves') game.ritterPending.push(p.id);
      if (p.role === 'seher') {
        var lehr = game.players.filter(function (x) { return x.alive && x.role === 'seherlehrling' && hasPower(game, x); })[0];
        if (lehr) { lehr.role = 'seher'; lehr.roleChanged = true; lehr.notes.push('Der Seher ist gestorben – du hast seine Gabe übernommen.'); log(game, lehr.name + ' (Seher-Lehrling) wird zum Seher.'); }
      }
      game.players.forEach(function (k) {
        if (k.alive && k.role === 'wildeskind' && k.model === p.id && k.team !== 'werwolf') {
          k.team = 'werwolf'; k.notes.push('Dein Vorbild ' + p.name + ' ist gestorben – du bist jetzt ein Werwolf!');
          log(game, k.name + ' (Wildes Kind) wird zum Werwolf.');
        }
      });
    }
    return out;
  }

  function deathsItems(batch, title, lines) {
    return [{ t: 'deaths', title: title, deaths: batch.deaths, lines: lines || [], follow: batch.follow }, { t: 'winCheck' }];
  }

  function deathsStep(game, it) {
    var speak = [];
    it.deaths.forEach(function (d) {
      var s = nm(game, d.playerId) + ' ist gestorben. ' + d.cause + '.';
      if (d.roleId) s += ' ' + nm(game, d.playerId) + ' war ' + roleName(d.roleId) + '.';
      speak.push(s);
    });
    var lines = it.lines.slice();
    if (!it.deaths.length && !lines.length) lines.push('Niemand ist gestorben.');
    return { kind: 'deaths', theme: game.phase === 'night' ? 'night' : 'day', title: it.title,
      text: it.deaths.length ? (it.deaths.length === 1 ? 'Ein Spieler ist gestorben.' : it.deaths.length + ' Spieler sind gestorben.') : '',
      speak: speak.concat(lines).join(' '), sound: it.deaths.length ? 'death' : null,
      deaths: clone(it.deaths), lines: lines, button: 'Weiter' };
  }

  // ---------------------------------------------------------------- win
  function checkWin(game) {
    if (game.instantWin) return game.instantWin;
    var al = living(game);
    if (!al.length) return { team: 'niemand', ids: [] };
    var rf = al.filter(function (p) { return p.role === 'rattenfaenger' && p.team === 'solo'; })[0];
    if (rf && al.every(function (p) { return p === rf || p.enchantedBy.indexOf(rf.id) >= 0; })) return { team: 'rattenfaenger', ids: [rf.id] };
    if (al.length === 2 && al[0].lover === al[1].id && al[0].team !== al[1].team) return { team: 'liebespaar', ids: [al[0].id, al[1].id] };
    var lethal = al.filter(function (p) { return LETHAL_SOLO.indexOf(p.role) >= 0 && p.team === 'solo'; });
    if (al.length === 1 && lethal.length === 1) return { team: lethal[0].role, ids: [lethal[0].id] };
    if (lethal.length === 1 && lethal[0].role === 'serienmoerder' && al.length <= 2) return { team: 'serienmoerder', ids: [lethal[0].id] };
    var wolves = al.filter(function (p) { return p.team === 'werwolf'; });
    if (!lethal.length) {
      if (!wolves.length) return { team: 'dorf', ids: game.players.filter(function (p) { return p.team === 'dorf'; }).map(function (p) { return p.id; }) };
      if (wolves.length === al.length || (game.settings.wolvesWinAtParity && wolves.length >= al.length - wolves.length))
        return { team: 'werwolf', ids: game.players.filter(function (p) { return p.team === 'werwolf'; }).map(function (p) { return p.id; }) };
    }
    return null;
  }

  function gameOverStep(game, w) {
    var titles = { dorf: 'Das Dorf gewinnt!', werwolf: 'Die Werwölfe gewinnen!', liebespaar: 'Das Liebespaar gewinnt!', niemand: 'Niemand gewinnt.' };
    var title = titles[w.team] || (roleName(w.team) + ' gewinnt!');
    var text = w.ids.length ? 'Gewonnen haben: ' + names(game, w.ids) + '.' : 'Alle Spieler sind tot.';
    return { kind: 'gameOver', theme: w.team === 'werwolf' ? 'night' : 'day', title: title, text: text,
      speak: title + ' ' + text, sound: 'win', winnerTeam: w.team, winnerIds: w.ids.slice(), log: game.log.slice() };
  }

  // ---------------------------------------------------------------- tallies
  function tally(game, votes, weight, exclude) {
    var counts = {};
    votes.forEach(function (v) {
      if (exclude && exclude.indexOf(v.targetId) >= 0) return;
      var t = P(game, v.targetId); if (!t || !t.alive) return;
      counts[v.targetId] = (counts[v.targetId] || 0) + (weight ? weight(v) : 1);
    });
    var max = 0, top = [];
    Object.keys(counts).forEach(function (k) { if (counts[k] > max) { max = counts[k]; top = [k]; } else if (counts[k] === max) top.push(k); });
    // Keys sind Strings – zurück auf Original-IDs
    top = top.map(function (k) { var hit = null; votes.forEach(function (v) { if (String(v.targetId) === k) hit = v.targetId; }); return hit; });
    return { top: top, max: max, counts: counts };
  }

  // ---------------------------------------------------------------- night resolution
  function resolveNight(game) {
    var n = game.night, kills = [], lines = [];
    var prot = {}; n.docs.forEach(function (d) { prot[d.target] = d.by; });
    var v1 = null, v2 = null;
    if (n.rounds >= 1) { var t1 = tally(game, n.wolfVotes[0]); if (t1.top.length) v1 = pick(game, t1.top); }
    if (n.rounds >= 2) { var t2 = tally(game, n.wolfVotes[1], null, v1 != null ? [v1] : []); if (t2.top.length) v2 = pick(game, t2.top); }
    if (v1 != null) log(game, 'Die Werwölfe wählen ' + nm(game, v1) + '.');
    if (v2 != null) log(game, 'Die Werwölfe wählen als zweites Opfer ' + nm(game, v2) + '.');
    function firstVoter(round, target) {
      var v = n.wolfVotes[round].filter(function (x) { return x.targetId === target; })[0];
      return v ? v.voterId : null;
    }
    function guardOf(pid) { // lebender Leibwächter, der genau diesen Spieler bewacht
      return n.guards.map(function (g) { return { g: P(game, g.by), t: g.target }; })
        .filter(function (x) { return x.t === pid && x.g && x.g.alive && x.g.id !== pid; }).map(function (x) { return x.g; })[0] || null;
    }
    function attack(pid, viaVote, first, attackerId) {
      var p = P(game, pid); if (!p || !p.alive) return;
      if (prot[pid] != null) { log(game, nm(game, pid) + ' wird von ' + nm(game, prot[pid]) + ' beschützt.'); return; }
      if (viaVote && n.heals.length) { log(game, nm(game, pid) + ' wird von ' + nm(game, n.heals[0]) + ' (Hexe) geheilt.'); return; }
      var g = guardOf(pid);
      if (g) { kills.push({ pid: g.id, cause: C.wolves, by: 'wolves', byId: attackerId }); log(game, g.name + ' (Leibwächter) stirbt für ' + p.name + '.'); return; }
      if (viaVote && p.role === 'verfluchter' && p.team === 'dorf') {
        p.team = 'werwolf'; p.roleChanged = true;
        p.notes.push('Die Werwölfe haben dich angegriffen – der Fluch hat dich selbst zum Werwolf gemacht!');
        log(game, p.name + ' (Verfluchter) wird zum Werwolf.'); return;
      }
      if (first) {
        var ur = n.infects.map(function (id) { return P(game, id); }).filter(function (u) { return u && u.alive && !u.used; })[0];
        if (ur) {
          ur.used = true; p.team = 'werwolf';
          p.notes.push('Der Urwolf hat dich infiziert – du bist jetzt ein Werwolf! Du behältst deine bisherige Fähigkeit.');
          log(game, p.name + ' wird von ' + ur.name + ' (Urwolf) infiziert.'); return;
        }
      }
      if (p.role === 'alte' && p.lives > 0) { p.lives--; log(game, p.name + ' (Alte) überlebt den Angriff.'); return; }
      kills.push({ pid: pid, cause: C.wolves, by: 'wolves', byId: attackerId });
    }
    if (v1 != null) attack(v1, true, true, firstVoter(0, v1));
    if (v2 != null) attack(v2, true, false, firstVoter(1, v2));
    n.gws.forEach(function (x) { attack(x.target, false, false, x.by); });
    n.wws.forEach(function (x) { attack(x.target, false, false, x.by); });
    n.sms.forEach(function (x) {
      if (prot[x.target] != null || guardOf(x.target)) log(game, nm(game, x.target) + ' wird vor dem Serienmörder beschützt.');
      else kills.push({ pid: x.target, cause: C.sm, by: 'sm', byId: x.by });
    });
    n.poisons.forEach(function (x) { kills.push({ pid: x.target, cause: C.hexe, by: 'hexe', byId: x.by }); });
    n.priests.forEach(function (x) {
      var tgt = P(game, x.target);
      if (smellsWolf(tgt)) kills.push({ pid: tgt.id, cause: C.holy, by: 'priest', byId: x.by });
      else kills.push({ pid: x.by, cause: C.priest, by: 'priest', byId: x.by });
    });
    n.ignites.forEach(function (pyroId) {
      game.players.forEach(function (p) {
        var i = p.dousedBy.indexOf(pyroId);
        if (i >= 0) { if (p.alive) kills.push({ pid: p.id, cause: C.fire, by: 'fire', byId: pyroId }); p.dousedBy.splice(i, 1); }
      });
    });
    var pend = game.ritterPending; game.ritterPending = [];
    pend.forEach(function (ritterId) {
      var ki = -1; game.players.forEach(function (p, i) { if (p.id === ritterId) ki = i; });
      for (var s = 1; s < game.players.length; s++) {
        var cand = game.players[(ki + s) % game.players.length];
        if (cand.alive && cand.team === 'werwolf') { kills.push({ pid: cand.id, cause: C.ritter, by: 'ritter', byId: ritterId }); break; }
      }
    });
    n.girlsCaught.forEach(function (id) { kills.push({ pid: id, cause: C.wolves, by: 'girl', byId: id }); });
    n.enchants.forEach(function (x) { x.targets.forEach(function (id) { var e = P(game, id); if (e && e.enchantedBy.indexOf(x.by) < 0) e.enchantedBy.push(x.by); }); });

    var batch = killPlayers(game, kills);
    var bear = game.players.filter(function (p) { return p.alive && p.role === 'baerenfuehrer' && hasPower(game, p); })[0];
    if (bear) {
      var al = game.players.filter(function (p) { return p.alive; });
      var idx = al.indexOf(bear), neigh = [];
      if (al.length > 1) { neigh.push(al[(idx + 1) % al.length]); neigh.push(al[(idx - 1 + al.length) % al.length]); }
      if (neigh.some(function (q) { return q !== bear && smellsWolf(q); })) { lines.push('Der Bär brummt!'); log(game, 'Der Bär brummt.'); }
    }
    if (!batch.deaths.length) lines.unshift('In dieser Nacht ist niemand gestorben.');
    return deathsItems(batch, 'Die Nacht ist vorbei', lines);
  }

  // ---------------------------------------------------------------- queue processing
  function process(game, it) {
    var p;
    switch (it.t) {
      case 'nightStart': {
        game.nightNo++; game.phase = 'night';
        var rounds = (game.nightNo === 1 && !game.settings.firstNightKill) ? 0 : (game.wolfRoundsNext || 1);
        game.wolfRoundsNext = 1;
        // Alle Nacht-Aktionen als Liste {by: Spieler-ID, ...} – nie pro Rolle
        game.night = { rounds: rounds, wolfVotes: [[], []], heals: [], poisons: [], docs: [], guards: [],
          infects: [], gws: [], wws: [], sms: [], priests: [], ignites: [], enchants: [], girlsCaught: [] };
        var title = game.nightNo + '. Nacht';
        var text = 'Es ist Nacht, alle Spieler schließen ihre Augen und gehen schlafen. Der Spielleiter bekommt das Gerät, schaut seine Rolle an und gibt es dem nächsten Spieler, wenn er fertig ist.';
        setCur(game, { kind: 'phase', theme: 'night', title: title, text: text, speak: title + '. ' + text, sound: 'night', phase: 'night', number: game.nightNo, button: 'Bereit' }, { h: 'nightPhase' });
        return;
      }
      case 'turn':
        p = P(game, it.pid); if (!p || !p.alive) return;
        setCur(game, handoffStep(game, p, 'night'), { h: 'noop' });
        front(game, [{ t: 'turnActs', pid: p.id }]);
        return;
      case 'turnActs':
        p = P(game, it.pid);
        game.intro = p.id;
        front(game, nightActions(game, p).concat([{ t: 'turnEnd', pid: p.id }]));
        return;
      case 'turnEnd':
        if (game.intro === it.pid) front(game, [{ t: 'act', pid: it.pid, a: 'decoy' }]);
        return;
      case 'act': {
        p = P(game, it.pid);
        var a = ACT[it.a];
        var st = a.build(game, p, it);
        if (st && st.players && st.players.max < 1) st = null;
        if (!st) { if (it.a === 'decoy') st = infoStep(game, p, displayRole(p), ['Für dich gibt es gerade nichts zu tun.']); else return; }
        setCur(game, st, { h: 'act', it: it });
        return;
      }
      case 'info':
        p = P(game, it.pid);
        setCur(game, infoStep(game, p, it.roleId, it.lines.slice(), it.highlight), { h: 'noop' });
        return;
      case 'pubinfo':
        setCur(game, (function () { var s = infoStep(game, null, null, it.lines.slice(), it.highlight, it.title); s.speak = it.lines.join(' '); return s; })(), { h: 'noop' });
        return;
      case 'nightResolve':
        front(game, [{ t: 'dayPhase' }].concat(resolveNight(game)).concat([{ t: 'dayMain' }]));
        return;
      case 'dayPhase': {
        game.phase = 'day'; game.dayNo = game.nightNo;
        var lead = living(game)[0];
        var title2 = game.dayNo + '. Tag';
        var text2 = 'Es ist Morgen, das Dorf wacht auf. Gib das Gerät an den Spielleiter.';
        setCur(game, { kind: 'phase', theme: 'day', title: title2, text: text2, speak: title2 + '. ' + text2, sound: 'morning', phase: 'day', number: game.dayNo, button: 'Bereit', leaderId: lead ? lead.id : null }, { h: 'noop' });
        return;
      }
      case 'deaths':
        setCur(game, deathsStep(game, it), { h: 'deaths', follow: it.follow });
        return;
      case 'winCheck': {
        var w = checkWin(game);
        if (w) {
          game.over = true; game.winner = { team: w.team, ids: w.ids };
          game.log.push('Spielende: ' + (w.team === 'niemand' ? 'Niemand gewinnt.' : (w.team === 'dorf' ? 'Das Dorf' : w.team === 'werwolf' ? 'Die Werwölfe' : w.team === 'liebespaar' ? 'Das Liebespaar' : roleName(w.team)) + ' gewinnt.'));
          game.players.forEach(function (x) { x.revealed = true; });
          game.queue = [];
          setCur(game, gameOverStep(game, w), { h: 'over' });
        }
        return;
      }
      case 'hunter':
        p = P(game, it.pid);
        if (!livingIds(game, p.id).length) return;
        setCur(game, handoffStep(game, p, game.phase === 'day' ? 'day' : 'night'), { h: 'noop' });
        front(game, [{ t: 'act', pid: p.id, a: 'jaegerShot' }]);
        return;
      case 'succ':
        p = P(game, it.pid);
        if (game.captain !== p.id) return;
        if (!livingIds(game, p.id).length) { game.captain = null; return; }
        setCur(game, handoffStep(game, p, 'day'), { h: 'noop' });
        front(game, [{ t: 'act', pid: p.id, a: 'succ' }]);
        return;
      case 'dayMain': {
        var items = [];
        if (game.settings.hauptmann && !game.captainElected) items.push({ t: 'election' });
        items.push({ t: 'discussion', round: 1 });
        items.push({ t: 'voteStart', round: 1 });
        front(game, items);
        return;
      }
      case 'election': {
        game.captainElected = true; game.electVotes = [];
        var el = living(game).map(function (x) { return { t: 'vturn', pid: x.id, a: 'elect' }; });
        front(game, el.concat([{ t: 'electResolve' }]));
        return;
      }
      case 'electResolve': {
        var te = tally(game, game.electVotes);
        var cands = te.top.length ? te.top : living(game).map(function (x) { return x.id; });
        if (!cands.length) return;
        game.captain = pick(game, cands);
        log(game, nm(game, game.captain) + ' wird zum Hauptmann gewählt.');
        var l = [nm(game, game.captain) + ' ist der Hauptmann. Seine Stimme zählt doppelt.'];
        if (te.top.length > 1) l.unshift('Gleichstand – das Los hat entschieden.');
        if (!te.top.length) l.unshift('Niemand hat gewählt – das Los hat entschieden.');
        front(game, [{ t: 'pubinfo', title: 'Hauptmann', lines: l, highlight: [game.captain] }]);
        return;
      }
      case 'discussion': {
        var dtext = it.round === 2 ? 'Der Richter hat eine zweite Abstimmung angeordnet. Diskutiert noch einmal kurz, danach stimmt jeder geheim ab.'
          : 'Diskutiert, wer ein Werwolf sein könnte. Danach stimmt jeder geheim ab.';
        setCur(game, { kind: 'discussion', theme: 'day', title: it.round === 2 ? 'Zweite Abstimmung' : 'Diskussion', text: dtext, speak: dtext,
          seconds: game.settings.discussionSeconds, button: 'Zur Abstimmung' }, { h: 'noop' });
        return;
      }
      case 'voteStart': {
        game.votes = [];
        var vt = living(game).filter(function (x) { return !x.noVote; }).map(function (x) { return { t: 'vturn', pid: x.id, a: 'vote' }; });
        front(game, vt.concat([{ t: 'voteResolve', round: it.round }]));
        return;
      }
      case 'vturn':
        p = P(game, it.pid); if (!p || !p.alive) return;
        setCur(game, handoffStep(game, p, 'day'), { h: 'noop' });
        var ai = { t: 'act', pid: p.id, a: it.a };
        if (it.target != null) { ai.target = it.target; ai.cause = it.cause; }
        front(game, [ai]);
        return;
      case 'voteResolve':
        front(game, resolveVote(game, it.round));
        return;
      case 'execute': {
        var ex = P(game, it.target), xl = [];
        if (!ex.alive) return;
        if (ex.role === 'alte') { game.powersLost = true; xl.push('Das Dorf hat die Alte hingerichtet – alle Dorfbewohner verlieren ihre besonderen Fähigkeiten.'); log(game, 'Die Dorfbewohner verlieren ihre Fähigkeiten.'); }
        var b = killPlayers(game, [{ pid: ex.id, cause: it.cause, by: 'vote', byId: null, hide: it.hide }]);
        if (it.hide && b.deaths[0]) xl.push('Die Rolle von ' + ex.name + ' bleibt geheim.');
        front(game, deathsItems(b, 'Hinrichtung', xl));
        return;
      }
      case 'afterVote': {
        var next = [];
        if (game.dayNo === 1 && it.round === 1 && game.engelOpen) {
          game.engelOpen = false;
          game.players.forEach(function (x) { if (x.role === 'engel' && x.team === 'solo') x.team = 'dorf'; });
          next.push({ t: 'winCheck' });
        }
        if (it.round === 1 && game.doubleVote) {
          game.doubleVote = false;
          next.push({ t: 'discussion', round: 2 }, { t: 'voteStart', round: 2 });
        } else next.push({ t: 'nightStart' });
        front(game, next);
        return;
      }
      default:
        throw new Error('Unbekannter Queue-Eintrag: ' + it.t);
    }
  }

  function resolveVote(game, round) {
    var t = tally(game, game.votes, function (v) { return v.voterId === game.captain ? 2 : 1; });
    var lines = [], target = null, cause = C.vote;
    log(game, 'Abstimmung: ' + (game.votes.length ? game.votes.map(function (v) { return nm(game, v.voterId) + ' → ' + nm(game, v.targetId); }).join(', ') : 'nur Enthaltungen') + '.');
    if (!t.top.length) lines.push('Alle haben sich enthalten – niemand wird hingerichtet.');
    else if (t.top.length === 1) target = t.top[0];
    else {
      var sb = living(game).filter(function (x) { return x.role === 'suendenbock' && hasPower(game, x); })[0];
      if (sb) { target = sb.id; cause = C.scape; lines.push('Gleichstand! Der Sündenbock muss sterben.'); }
      else if (game.settings.tieRule === 'random') { target = pick(game, t.top); lines.push('Gleichstand! Das Los entscheidet.'); }
      else lines.push('Gleichstand – niemand wird hingerichtet.');
    }
    var items = [];
    if (target != null) {
      var p = P(game, target);
      if (p.role === 'prinz' && hasPower(game, p) && !p.prinzUsed && cause === C.vote) {
        p.prinzUsed = true; p.revealed = true;
        lines.push(p.name + ' ist der Prinz! Er gibt sich zu erkennen und überlebt die Hinrichtung.');
        log(game, p.name + ' (Prinz) überlebt die Hinrichtung.');
        items = deathsItems({ deaths: [], follow: [] }, 'Abstimmung', lines);
      } else if (p.role === 'dorfdepp' && hasPower(game, p) && !p.noVote && cause === C.vote) {
        p.noVote = true; p.revealed = true;
        lines.push(p.name + ' ist der Dorfdepp! Er überlebt, darf aber nicht mehr abstimmen.');
        log(game, p.name + ' (Dorfdepp) überlebt die Hinrichtung.');
        items = deathsItems({ deaths: [], follow: [] }, 'Abstimmung', lines);
      } else {
        log(game, 'Das Dorf richtet ' + p.name + ' hin.');
        var magd = living(game).filter(function (x) { return x.role === 'magd' && x.id !== p.id && hasPower(game, x); })[0];
        if (lines.length) items.push({ t: 'pubinfo', title: 'Abstimmung', lines: lines.slice(), highlight: [p.id] });
        // Mit Magd: die Magd-Antwort plant die Hinrichtung ein
        if (magd) items.push({ t: 'vturn', pid: magd.id, a: 'magd', target: p.id, cause: cause });
        else items.push({ t: 'execute', target: p.id, cause: cause, hide: false });
      }
    } else items = deathsItems({ deaths: [], follow: [] }, 'Abstimmung', lines);
    items.push({ t: 'afterVote', round: round });
    return items;
  }

  function advance(game) {
    var guard = 0;
    while (!game.cur) {
      if (++guard > 100000) throw new Error('Engine hängt fest.');
      var it = game.queue.shift();
      if (!it) it = { t: 'nightStart' };
      process(game, it);
    }
  }

  // ---------------------------------------------------------------- handlers
  function validateChoose(s, resp) {
    if (resp.skip) { if (!s.skipLabel) throw new Error('Überspringen ist hier nicht erlaubt.'); return; }
    if (s.players) {
      var t = resp.targets;
      if (!Array.isArray(t)) throw new Error('Antwort braucht targets.');
      if (t.length < s.players.min || t.length > s.players.max) throw new Error('Falsche Anzahl an Spielern.');
      var seen = {};
      t.forEach(function (id) {
        if (s.players.options.indexOf(id) < 0) throw new Error('Spieler nicht wählbar.');
        if (s.players.disabled.indexOf(id) >= 0) throw new Error('Spieler deaktiviert.');
        if (seen[String(id)]) throw new Error('Spieler doppelt gewählt.');
        seen[String(id)] = true;
      });
      return;
    }
    if (s.buttons) {
      var b = s.buttons.filter(function (x) { return x.id === resp.button; })[0];
      if (!b || b.disabled) throw new Error('Ungültiger Button.');
      return;
    }
    throw new Error('Ungültige Antwort.');
  }

  function answer(game, response) {
    var resp = response || {};
    var s = game.cur, m = game.meta;
    if (!s) throw new Error('Kein aktueller Schritt.');
    if (s.kind === 'gameOver') throw new Error('Das Spiel ist vorbei.');
    if (resp.stepId != null && resp.stepId !== s.id) throw new Error('Antwort gehört zu einem anderen Schritt.');
    var clean = {};
    if (s.kind === 'choose') {
      validateChoose(s, resp);
      if (resp.skip) clean.skip = true;
      else if (s.players) clean.targets = resp.targets.slice();
      else clean.button = resp.button;
    }
    game.cur = null; game.meta = null;
    switch (m.h) {
      case 'noop': break;
      case 'nightPhase':
        front(game, living(game).map(function (p) { return { t: 'turn', pid: p.id }; }).concat([{ t: 'nightResolve' }]));
        break;
      case 'deaths':
        if (game.instantWin) game.queue = [{ t: 'winCheck' }];
        else front(game, m.follow || []);
        break;
      case 'act': {
        var it = m.it, p = P(game, it.pid);
        if (s.kind === 'choose') ACT[it.a].done(game, p, it, clean, s);
        break;
      }
      default: break;
    }
    advance(game);
    return game;
  }

  function step(game) {
    if (!game || !game.cur) throw new Error('Kein Spiel.');
    return clone(game.cur);
  }

  function players(game) {
    return game.players.map(function (p) {
      return { id: p.id, name: p.name, avatar: p.avatar, alive: p.alive, roleId: p.role, revealed: !!(p.revealed || game.over),
        team: p.team, cause: p.cause, hauptmann: game.captain === p.id, lover: p.lover };
    });
  }

  var Engine = {
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    validateSetup: validateSetup,
    randomRoles: randomRoles,
    createGame: createGame,
    step: step,
    answer: answer,
    players: players,
    _checkWin: checkWin
  };
  root.WW.Engine = Engine;
  if (typeof module !== 'undefined') module.exports = Engine;
})();
