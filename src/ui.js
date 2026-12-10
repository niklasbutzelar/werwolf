/* Werwolf – UI (screens, game runner, sound, narration). Depends on WW.ROLES, WW.ART, WW.Engine. */
(function () {
  'use strict';
  var WW = window.WW = window.WW || {};

  /* ------------------------------------------------------------------ utils */
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode / sandbox */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function uid() { return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function haptic(p) { try { if (navigator.vibrate) navigator.vibrate(p || 12); } catch (e) { /* ignore */ } }
  function reducedMotion() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  // Icons not covered by WW.ART.icon (or as fallback if the art module is missing a name).
  var SV = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">';
  var LOCAL_ICONS = {
    info: SV + '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/></svg>',
    search: SV + '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>',
    trash: SV + '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    left: SV + '<path d="M15 5l-7 7 7 7"/></svg>',
    right: SV + '<path d="M9 5l7 7-7 7"/></svg>',
    back: SV + '<path d="M15 5l-7 7 7 7"/></svg>',
    close: SV + '<path d="M6 6l12 12M18 6L6 18"/></svg>',
    plus: SV + '<path d="M12 5v14M5 12h14"/></svg>',
    minus: SV + '<path d="M5 12h14"/></svg>',
    check: SV + '<path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    dot: SV + '<circle cx="12" cy="12" r="5"/></svg>'
  };
  var iconCache = {};
  function icon(name) {
    if (iconCache[name]) return iconCache[name];
    var s = '';
    try { if (WW.ART && WW.ART.icon) s = WW.ART.icon(name) || ''; } catch (e) { s = ''; }
    if (!s) s = LOCAL_ICONS[name] || LOCAL_ICONS.dot;
    return (iconCache[name] = s);
  }
  function roleSvg(id) {
    try { return WW.ART.role(id || 'unbekannt') || WW.ART.role('unbekannt'); } catch (e) { return LOCAL_ICONS.dot; }
  }
  function avatarSvg(i) {
    try {
      var n = WW.ART.avatarCount || 1; i = Number(i) || 0;
      return WW.ART.avatar(((i % n) + n) % n);
    } catch (e) { return '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#7986cb"/></svg>'; }
  }
  function scene(kind) { try { return WW.ART.scene(kind); } catch (e) { return ''; } }
  function roles() { return WW.ROLES || []; }
  function roleById(id) { return (WW.ROLE_BY_ID && WW.ROLE_BY_ID[id]) || null; }
  function roleName(id) { var r = roleById(id); return r ? r.name : (id || ''); }
  var TEAM_LABEL = { dorf: 'Dorf', werwolf: 'Werwolf', solo: 'Solo' };
  var GROUPS = [
    { id: 'basis', label: '' }, { id: 'dorf', label: 'Dorf' },
    { id: 'werwolf', label: 'Werwolf-Varianten' }, { id: 'solo', label: 'Solo' }
  ];

  /* ------------------------------------------------------------------ state */
  function engine() { return WW.Engine; }
  function defaults() { return (WW.Engine && WW.Engine.DEFAULT_SETTINGS) || { narration: true, sounds: true, discussionSeconds: 180 }; }
  function loadSettings() { return Object.assign({}, defaults(), LS.get('ww.settings', {})); }

  var S = {
    screen: 'start',
    returnTo: null,          // screen to return to from lexikon/settings
    players: LS.get('ww.players', []),
    settings: loadSettings(),
    setup: Object.assign({ random: false, mode: 'balanced', counts: {}, poolOff: [] }, LS.get('ww.setup', {})),
    game: null,
    step: null,
    shownStepId: null,       // step whose effects (speech/sound) already ran
    sel: { targets: [], button: null },
    timer: null,
    sheet: null,
    dialog: null,
    lexQuery: '',
    suppressClick: false
  };
  if (!Array.isArray(S.players)) S.players = [];
  if (!S.setup.counts || typeof S.setup.counts !== 'object') S.setup.counts = {};
  if (!Array.isArray(S.setup.poolOff)) S.setup.poolOff = [];
  if (!LS.get('ww.setup', null)) S.setup.counts = { werwolf: 1 };   // sensible first-run default
  function savePlayers() { LS.set('ww.players', S.players); }
  function saveSetup() { LS.set('ww.setup', S.setup); }
  function saveSettings() { LS.set('ww.settings', S.settings); }

  function savedGame() {
    var g = LS.get('ww.game', null);
    if (!g || !engine()) return null;
    try { var st = engine().step(g); return st && st.kind !== 'gameOver' ? g : null; } catch (e) { return null; }
  }

  /* ------------------------------------------------------------------ audio */
  var AC = null, master = null;
  function audio() {
    if (!AC) {
      var C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { AC = new C(); master = AC.createGain(); master.gain.value = 0.55; master.connect(AC.destination); } catch (e) { AC = null; return null; }
    }
    if (AC.state === 'suspended') { try { AC.resume(); } catch (e) { /* ignore */ } }
    return AC;
  }
  function tone(f, t, d, type, g, attack) {
    var o = AC.createOscillator(), v = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(g || 0.2, t + (attack || 0.015));
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v); v.connect(master); o.start(t); o.stop(t + d + 0.05);
    return o;
  }
  function playSound(kind) {
    if (!S.settings.sounds || !kind || !audio()) return;
    var t = AC.currentTime + 0.03;
    try {
      if (kind === 'night') {
        [146.8, 174.6, 220, 293.7].forEach(function (f, i) { tone(f, t + i * 0.06, 2.2, 'sine', 0.09, 0.35); });
      } else if (kind === 'morning') {
        [523.3, 659.3, 784, 1046.5].forEach(function (f, i) { tone(f, t + i * 0.11, 0.6, 'triangle', 0.16); });
      } else if (kind === 'death') {
        var o = tone(110, t, 0.5, 'sine', 0.45); o.frequency.exponentialRampToValueAtTime(45, t + 0.45);
        tone(220, t + 0.12, 2, 'sine', 0.1, 0.01); tone(331, t + 0.12, 1.6, 'sine', 0.05, 0.01);
      } else if (kind === 'reveal') {
        for (var i = 0; i < 9; i++) tone(1200 + Math.random() * 1400, t + i * 0.045, 0.35, 'sine', 0.05);
      } else if (kind === 'win') {
        [[523.3, 0, 0.14], [523.3, 0.16, 0.14], [659.3, 0.32, 0.14], [784, 0.48, 0.7]].forEach(function (n) {
          tone(n[0], t + n[1], n[2] + 0.2, 'triangle', 0.2); tone(n[0] / 2, t + n[1], n[2] + 0.2, 'square', 0.03);
        });
      } else if (kind === 'vote') {
        tone(1400, t, 0.05, 'square', 0.08, 0.003);
      } else if (kind === 'alarm') {
        [0, 0.35, 0.7].forEach(function (d) { tone(880, t + d, 0.28, 'triangle', 0.25); tone(1320, t + d, 0.28, 'sine', 0.08); });
      }
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ speech */
  var voice = null;
  function pickVoice() {
    try {
      var vs = window.speechSynthesis.getVoices() || [];
      var de = vs.filter(function (v) { return /^de([-_]|$)/i.test(v.lang); });
      voice = de.filter(function (v) { return /de[-_]DE/i.test(v.lang); })[0] || de[0] || null;
    } catch (e) { voice = null; }
  }
  try { if (window.speechSynthesis) { pickVoice(); window.speechSynthesis.onvoiceschanged = pickVoice; } } catch (e) { /* ignore */ }
  function speak(text) {
    var ss = window.speechSynthesis;
    if (!ss || !text) return;
    try {
      ss.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE'; if (!voice) pickVoice(); if (voice) u.voice = voice;
      u.rate = 0.95; u.pitch = 0.95;
      ss.speak(u);
    } catch (e) { /* ignore */ }
  }
  function stopSpeech() { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } }

  /* ------------------------------------------------------------------ toast */
  var toastT = null;
  function toast(msg) {
    var t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ------------------------------------------------------------------ render core */
  function header(o) {
    // o: { left: html, title, right: html, cls }
    return '<header class="bar ' + (o.cls || '') + '"><div class="bar-side">' + (o.left || '') + '</div>' +
      '<h1 class="bar-title">' + esc(o.title || '') + '</h1><div class="bar-side right">' + (o.right || '') + '</div></header>';
  }
  function iconBtn(act, name, label, arg) {
    return '<button class="icon-btn" data-act="' + act + '"' + (arg != null ? ' data-arg="' + esc(arg) + '"' : '') +
      ' aria-label="' + esc(label) + '">' + icon(name) + '</button>';
  }
  function backBtn(act, label) {
    return '<button class="back-btn" data-act="' + act + '" aria-label="Zurück' + (label ? ' zu ' + esc(label) : '') + '">' +
      '<span class="icon-btn-c">' + icon('back') + '</span>' + (label ? '<span>' + esc(label) + '</span>' : '') + '</button>';
  }

  function screenKey() {
    if (S.screen === 'game' && S.step) return 'game:' + S.step.id + (S.gate ? 'g' : '');
    return S.screen;
  }

  function render() {
    var root = $('#app'); if (!root) return;
    var key = screenKey();
    var out;
    try { out = SCREENS[S.screen](); } catch (e) { console.error(e); out = { cls: 't-neutral', html: errorHtml(e) }; }
    var old = root.querySelector('.screen');
    var same = old && old.getAttribute('data-key') === key;
    var scroll = same && old.querySelector('.scroll') ? old.querySelector('.scroll').scrollTop : 0;
    var el = document.createElement('div');
    el.className = 'screen ' + (out.cls || '');
    el.setAttribute('data-key', key);
    el.innerHTML = out.html;
    if (old && !same && !reducedMotion()) el.classList.add(S.screen === 'game' ? 'enter-step' : 'enter');
    if (old) old.parentNode.removeChild(old);
    root.appendChild(el);
    if (scroll && el.querySelector('.scroll')) el.querySelector('.scroll').scrollTop = scroll;
    if (!same && !(S.screen === 'game' && S.step && S.step.kind === 'discussion')) stopTimerLoop();
    if (S.screen === 'game' && S.step && S.step.kind === 'discussion') updateTimerDom();
    setThemeColor(out.theme || '#3f51b5');
  }
  function setThemeColor(c) { var m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', c); }
  function errorHtml(e) {
    return header({ title: 'Fehler' }) + '<div class="scroll pad"><div class="card"><p>Da ist etwas schiefgelaufen.</p><p class="muted small">' +
      esc(e && e.message) + '</p></div></div><div class="footer"><button class="btn-primary" data-act="home">Zum Start</button></div>';
  }

  function renderLayer() {
    var L = $('#layer'); if (!L) return;
    var h = '';
    if (S.sheet) h += '<div class="backdrop" data-act="closeSheet"></div><div class="sheet' + (S.sheet.anim ? ' sheet-in' : '') + '" role="dialog" aria-modal="true">' + SHEETS[S.sheet.type]() + '</div>';
    if (S.dialog) h += '<div class="backdrop dlg-bd"></div><div class="dialog" role="alertdialog" aria-modal="true">' + dialogHtml() + '</div>';
    L.innerHTML = h;
    L.classList.toggle('active', !!h);
    if (S.sheet) S.sheet.anim = false;
  }
  function openSheet(type, data) { S.sheet = Object.assign({ type: type, anim: !reducedMotion() }, data || {}); renderLayer(); }
  function closeSheet() { S.sheet = null; renderLayer(); }

  /* ------------------------------------------------------------------ dialog */
  function dialog(o) { S.dialog = o; renderLayer(); }
  function dialogHtml() {
    var d = S.dialog;
    return '<h3>' + esc(d.title) + '</h3>' + (d.text ? '<p>' + esc(d.text) + '</p>' : '') +
      (d.list ? '<ul class="dlg-list">' + d.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="dlg-actions">' + (d.cancel ? '<button class="btn-text" data-act="dlgCancel">' + esc(d.cancel) + '</button>' : '') +
      '<button class="btn-text ' + (d.danger ? 'danger' : 'strong') + '" data-act="dlgOk">' + esc(d.ok || 'OK') + '</button></div>';
  }

  /* ================================================================== SCREENS */
  var SCREENS = {};

  /* ---------------- start */
  SCREENS.start = function () {
    var hasGame = !!savedGame();
    return {
      cls: 't-start', theme: '#1f2a5c',
      html: '<div class="scene-bg">' + scene('night') + '</div>' +
        '<div class="start-top"><div class="start-logo">' + roleSvg('werwolf') + '</div>' +
        '<h1 class="start-title">Werwolf</h1><p class="start-sub">Der Spielleiter für ein Handy,<br>das reihum geht.</p></div>' +
        '<div class="start-actions">' +
        '<button class="btn-pill red" data-act="newGame">' + icon('group') + '<span>Neues Spiel</span></button>' +
        (hasGame ? '<button class="btn-pill white" data-act="resume">' + icon('play') + '<span>Fortsetzen</span></button>' : '') +
        '<div class="start-row"><button class="btn-pill glass" data-act="lexikon">' + icon('book') + '<span>Rollen-Lexikon</span></button>' +
        '<button class="btn-pill glass" data-act="settings">' + icon('settings') + '<span>Einstellungen</span></button></div>' +
        '</div>'
    };
  };

  /* ---------------- players */
  SCREENS.players = function () {
    var n = S.players.length;
    var tiles = S.players.map(function (p, i) {
      return '<button class="ptile" data-act="editPlayer" data-arg="' + i + '"><span class="av">' + avatarSvg(p.avatar) +
        '<span class="seat">' + (i + 1) + '</span></span><span class="pname">' + esc(p.name) + '</span></button>';
    }).join('');
    tiles += '<button class="ptile add" data-act="addPlayer"><span class="av add-av">' + icon('plus') + '</span><span class="pname">Hinzufügen</span></button>';
    return {
      cls: 't-page',
      html: header({ left: backBtn('home'), title: 'Spieler', right: '<span class="bar-count">' + n + '</span>' }) +
        '<div class="subbar">Die Reihenfolge ist die Sitzreihenfolge: In dieser Reihenfolge wird das Handy weitergegeben. Tippe auf einen Spieler zum Bearbeiten oder Verschieben.</div>' +
        '<div class="scroll pad">' +
        '<div class="pgrid">' + tiles + '</div>' +
        '<button class="btn-secondary wide" data-act="addPlayer">' + icon('plus') + '<span>Spieler hinzufügen</span></button>' +
        (n < 3 ? '<p class="hint">Mindestens 3 Spieler, noch ' + (3 - n) + ' fehlen.</p>' : '<p class="hint">' + n + ' Spieler. Zum Start eines Spiels mindestens 3.</p>') +
        '</div>' +
        '<div class="footer"><button class="btn-primary" data-act="toRoles"' + (n < 3 ? ' disabled' : '') + '>Weiter</button></div>'
    };
  };

  /* ---------------- roles */
  function sumCounts(c) { var s = 0; for (var k in c) if (k !== 'dorfbewohner') s += c[k] || 0; return s; }
  function cleanCounts(c) {
    var o = {};
    for (var k in c) if (k !== 'dorfbewohner' && c[k] > 0 && roleById(k)) o[k] = c[k];
    return o;
  }
  function poolIds() {
    return roles().filter(function (r) { return r.id !== 'dorfbewohner' && (r.id === 'werwolf' || S.setup.poolOff.indexOf(r.id) === -1); })
      .map(function (r) { return r.id; });
  }
  function validation() {
    var n = S.players.length;
    if (S.setup.random) {
      var errs = [];
      if (n < 3) errs.push('Mindestens 3 Spieler.');
      return { ok: !errs.length, errors: errs, villagers: 0 };
    }
    try { return engine().validateSetup(n, cleanCounts(S.setup.counts)); }
    catch (e) { return { ok: false, errors: [e.message], villagers: 0 }; }
  }
  function roleCard(r, v) {
    var random = S.setup.random;
    var isDorf = r.id === 'dorfbewohner';
    var c = isDorf ? v.villagers : (S.setup.counts[r.id] || 0);
    var on = random ? (r.id === 'werwolf' || S.setup.poolOff.indexOf(r.id) === -1) : c > 0;
    var lp = ' data-lp="' + r.id + '"';
    var controls;
    if (random) {
      controls = '<div class="rpool">' + (isDorf ? (on ? 'Rest' : 'Aus') : r.id === 'werwolf' ? 'Immer' : on ? 'Im Pool' : 'Aus') + '</div>';
    } else if (isDorf) {
      controls = '<div class="rcount rest"><span class="num">' + c + '</span><span class="rest-l">Rest</span></div>';
    } else {
      var step = r.groupSize || 1, total = sumCounts(S.setup.counts);
      var canInc = c + step <= (r.max || 99) && total + step <= S.players.length;
      controls = '<div class="rcount"><button class="cbtn" data-act="dec" data-arg="' + r.id + '"' + (c <= 0 ? ' disabled' : '') + ' aria-label="' + esc(r.name) + ' weniger">' + icon('minus') + '</button>' +
        '<span class="num">' + c + '</span><button class="cbtn" data-act="inc" data-arg="' + r.id + '"' + (canInc ? '' : ' disabled') + ' aria-label="' + esc(r.name) + ' mehr">' + icon('plus') + '</button></div>';
    }
    var tapAct = random ? ' data-act="togglePool" data-arg="' + r.id + '"' : ' data-act="roleInfo" data-arg="' + r.id + '"';
    return '<div class="rcard' + (on ? ' on' : '') + (random ? ' pool' : '') + '"' + lp + '>' +
      '<button class="rinfo" data-act="roleInfo" data-arg="' + r.id + '" aria-label="Info zu ' + esc(r.name) + '">' + LOCAL_ICONS.info + '</button>' +
      '<button class="rtap"' + tapAct + '><span class="ricon">' + roleSvg(r.id) + '</span><span class="rname">' + esc(r.name) + '</span></button>' +
      controls + '</div>';
  }
  SCREENS.roles = function () {
    var v = validation(), n = S.players.length, random = S.setup.random;
    var grid = GROUPS.map(function (g) {
      var list = roles().filter(function (r) { return r.group === g.id; });
      if (!list.length) return '';
      return (g.label ? '<h2 class="group-h">' + esc(g.label) + '</h2>' : '') +
        '<div class="rgrid">' + list.map(function (r) { return roleCard(r, v); }).join('') + '</div>';
    }).join('');
    var status;
    if (random) {
      var pc = poolIds().length; status = n + ' Spieler · ' + pc + (pc === 1 ? ' Rolle' : ' Rollen') + ' im Pool';
      if (S.setup.poolOff.indexOf('dorfbewohner') !== -1) status += ' · ohne Dorfbewohner (Rollen können mehrfach vorkommen)';
    } else {
      var y = sumCounts(cleanCounts(S.setup.counts));
      status = n + ' Spieler · ' + y + ' Rolle' + (y === 1 ? '' : 'n') + ' · ' + v.villagers + ' Dorfbewohner';
    }
    var modeCtl = random ? '<div class="seg" role="tablist">' +
      '<button class="' + (S.setup.mode === 'balanced' ? 'on' : '') + '" data-act="mode" data-arg="balanced">Ausgewogen</button>' +
      '<button class="' + (S.setup.mode === 'chaos' ? 'on' : '') + '" data-act="mode" data-arg="chaos">Chaos</button></div>' +
      '<p class="hint left">' + (S.setup.mode === 'balanced'
        ? 'Etwa ein Werwolf pro vier Spieler, die Rollen gleichen sich aus.'
        : 'Alles ist möglich. Mindestens ein Werwolf ist dabei.') +
      ' Tippe auf eine Rolle, um sie aus dem Pool zu nehmen. Niemand erfährt, welche Rollen im Spiel sind.</p>' +
      '<div class="poolbar"><button class="btn-chip" data-act="poolAll" data-arg="on">Alle auswählen</button>' +
      '<button class="btn-chip" data-act="poolAll" data-arg="off">Alle abwählen</button></div>' : '';
    return {
      cls: 't-page',
      html: header({ left: backBtn('toPlayers', 'Spieler'), title: 'Rollen', right: iconBtn('lexikon', 'book', 'Rollen-Lexikon') }) +
        '<div class="subbar toggle-row" data-act="toggleRandom" role="switch" aria-checked="' + random + '">' +
        '<span>Zufällige Rollenverteilung</span><span class="switch' + (random ? ' on' : '') + '"><i></i></span></div>' +
        '<div class="scroll pad roles-scroll">' + modeCtl + grid + '</div>' +
        '<div class="status' + (v.ok ? '' : ' bad') + '"><div>' + esc(status) + '</div>' +
        (v.errors && v.errors.length ? v.errors.map(function (e) { return '<div class="err">' + esc(e) + '</div>'; }).join('') : '') + '</div>' +
        '<div class="footer"><button class="btn-primary" data-act="startGame"' + (v.ok ? '' : ' disabled') + '>Weiter</button></div>'
    };
  };

  /* ---------------- lexikon */
  function norm(s) { return String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss'); }
  function lexList() {
    var q = norm(S.lexQuery.trim());
    var list = roles().filter(function (r) {
      return !q || norm(r.name + ' ' + r.short + ' ' + r.long + ' ' + (TEAM_LABEL[r.team] || '')).indexOf(q) !== -1;
    });
    if (!list.length) return '<p class="hint">Keine Rolle gefunden.</p>';
    return list.map(function (r) {
      return '<article class="lex-item"><div class="lex-icon">' + roleSvg(r.id) + '</div><div class="lex-body">' +
        '<div class="lex-head"><h3>' + esc(r.name) + '</h3><span class="badge team-' + r.team + '">' + esc(TEAM_LABEL[r.team] || r.team) + '</span></div>' +
        '<p class="lex-short">' + esc(r.short) + '</p><p class="lex-long">' + esc(r.long) + '</p></div></article>';
    }).join('');
  }
  SCREENS.lexikon = function () {
    return {
      cls: 't-page',
      html: header({ left: backBtn('back'), title: 'Rollen-Lexikon' }) +
        '<div class="subbar search-bar"><label class="search">' + LOCAL_ICONS.search +
        '<input type="search" id="lexq" data-input="lexq" placeholder="Rolle suchen" value="' + esc(S.lexQuery) + '" autocomplete="off" enterkeyhint="search"></label></div>' +
        '<div class="scroll pad" id="lexlist">' + lexList() + '</div>'
    };
  };

  /* ---------------- settings */
  var SET_META = {
    revealOnDeath: { label: 'Rollen von Toten aufdecken', desc: 'Bei jedem Todesfall wird die Rolle gezeigt.' },
    tieRule: { label: 'Gleichstand bei der Abstimmung', desc: 'Der Sündenbock hat immer Vorrang.', options: [['none', 'Niemand'], ['random', 'Zufall']] },
    hauptmann: { label: 'Hauptmann wählen', desc: 'Am ersten Tag geheime Wahl. Seine Stimme zählt doppelt.' },
    wolvesWinAtParity: { label: 'Werwölfe gewinnen bei Gleichstand', desc: 'Sieg, sobald es mindestens so viele Wölfe wie andere gibt. Sonst erst, wenn nur noch Wölfe leben.' },
    firstNightKill: { label: 'Opfer schon in der 1. Nacht', desc: 'Die Werwölfe töten bereits in der ersten Nacht.' },
    discussionSeconds: { label: 'Diskussionszeit', desc: 'Länge des Timers vor jeder Abstimmung.', options: [[60, '1 Minute'], [90, '1,5 Minuten'], [120, '2 Minuten'], [180, '3 Minuten'], [240, '4 Minuten'], [300, '5 Minuten'], [420, '7 Minuten'], [600, '10 Minuten']] },
    narration: { label: 'Sprachausgabe', desc: 'Ein Erzähler liest öffentliche Ansagen vor.', ui: true },
    sounds: { label: 'Töne', desc: 'Kurze Klänge für Nacht, Morgen, Tod und Sieg.', ui: true }
  };
  function settingRow(k) {
    var m = SET_META[k] || { label: k }, val = S.settings[k], ctl;
    if (typeof defaults()[k] === 'boolean') {
      ctl = '<span class="switch' + (val ? ' on' : '') + '"><i></i></span>';
      return '<div class="set-row tap" data-act="toggleSet" data-arg="' + k + '" role="switch" aria-checked="' + !!val + '">' +
        '<div class="set-txt"><div class="set-l">' + esc(m.label) + '</div>' + (m.desc ? '<div class="set-d">' + esc(m.desc) + '</div>' : '') + '</div>' + ctl + '</div>';
    }
    if (m.options) {
      var opts = m.options.slice();
      if (!opts.some(function (o) { return String(o[0]) === String(val); })) opts.push([val, String(val)]);
      ctl = '<select data-change="setSel" data-arg="' + k + '">' + opts.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select>';
    } else if (typeof defaults()[k] === 'number') {
      ctl = '<input type="number" inputmode="numeric" data-change="setNum" data-arg="' + k + '" value="' + esc(val) + '">';
    } else {
      ctl = '<input type="text" data-change="setTxt" data-arg="' + k + '" value="' + esc(val) + '">';
    }
    return '<label class="set-row"><div class="set-txt"><div class="set-l">' + esc(m.label) + '</div>' + (m.desc ? '<div class="set-d">' + esc(m.desc) + '</div>' : '') + '</div>' + ctl + '</label>';
  }
  SCREENS.settings = function () {
    var keys = Object.keys(defaults());
    var rules = keys.filter(function (k) { return !(SET_META[k] && SET_META[k].ui); });
    var ui = keys.filter(function (k) { return SET_META[k] && SET_META[k].ui; });
    var inGame = S.returnTo === 'game';
    return {
      cls: 't-page',
      html: header({ left: backBtn('back'), title: 'Einstellungen' }) +
        (inGame ? '<div class="subbar">Regeländerungen gelten ab dem nächsten Spiel. Ton und Sprache sofort.</div>' : '') +
        '<div class="scroll pad">' +
        '<h2 class="group-h">Spielregeln</h2><div class="card list">' + rules.map(settingRow).join('') + '</div>' +
        '<h2 class="group-h">Ton und Sprache</h2><div class="card list">' + ui.map(settingRow).join('') +
        '<div class="set-row"><div class="set-txt"><div class="set-l">Probe hören</div><div class="set-d">Sprache und Ton testen</div></div>' +
        '<button class="btn-mini" data-act="testSound">' + icon('speaker') + '<span>Test</span></button></div></div>' +
        '<p class="hint">Spieler, Rollen und Einstellungen werden auf diesem Gerät gespeichert.</p></div>'
    };
  };

  /* ---------------- game runner */
  function gamePlayers() { try { return engine().players(S.game) || []; } catch (e) { return []; } }
  function playerMap() { var m = {}; gamePlayers().forEach(function (p) { m[p.id] = p; }); return m; }
  function pauseBtn() { return iconBtn('pause', 'close', 'Pause'); }

  SCREENS.game = function () {
    var st = S.step;
    if (!st) return { cls: 't-neutral', html: errorHtml({ message: 'Kein Spielschritt.' }) };
    if (S.gate && st.playerId && (st.kind === 'choose' || st.kind === 'info')) {
      // Resumed in the middle of a secret step: hand the device over first.
      var p = playerMap()[st.playerId] || { name: '?' };
      var out = STEP.handoff({ playerId: st.playerId, text: 'Das Spiel geht weiter.', button: 'Ich bin ' + p.name }, playerMap());
      out.html = out.html.replace('data-act="answer"', 'data-act="ungate"');
      return out;
    }
    var fn = STEP[st.kind] || STEP.info;
    return fn(st, playerMap());
  };

  var STEP = {};
  function footerBtn(label, act, extra) {
    return '<div class="footer"><button class="btn-primary" data-act="' + (act || 'answer') + '"' + (extra || '') + '>' + esc(label || 'Weiter') + '</button></div>';
  }
  function linesHtml(lines, cls) {
    if (!lines || !lines.length) return '';
    return '<ul class="lines ' + (cls || '') + '">' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
  }
  function colorTheme(st, fallback) {
    var t = st.theme || fallback;
    return t === 'role' ? 'role' : t === 'night' ? 'night' : 'neutral';
  }
  var THEME_COLOR = { role: '#e9527e', night: '#1f2a5c', neutral: '#3f51b5', day: '#3f51b5' };

  STEP.phase = function (st) {
    var kind = st.phase === 'day' ? 'day' : 'night';
    return {
      cls: 't-phase t-' + kind, theme: kind === 'night' ? '#1f2a5c' : '#5aa9e6',
      html: '<div class="scene-bg">' + scene(kind) + '</div>' +
        '<div class="phase-top">' + pauseBtn() + '</div>' +
        '<div class="phase-body">' + (/nacht|tag/i.test(st.title || '') ? '' : '<div class="phase-kicker">' + (kind === 'night' ? 'Nacht' : 'Tag') + (st.number ? ' ' + esc(st.number) : '') + '</div>') +
        '<h1 class="phase-title">' + esc(st.title) + '</h1>' + (st.text ? '<p class="phase-text">' + esc(st.text) + '</p>' : '') + '</div>' +
        '<div class="footer"><button class="btn-primary" data-act="answer">' + icon('crown') + '<span>' + esc(st.button || 'Bereit') + '</span></button></div>'
    };
  };

  STEP.handoff = function (st, pm) {
    var p = pm[st.playerId] || { name: '?', avatar: 0 };
    return {
      cls: 't-color t-neutral', theme: THEME_COLOR.neutral,
      html: header({ left: pauseBtn(), title: '' , cls: 'flat' }) +
        '<div class="handoff">' +
        '<div class="handoff-av">' + avatarSvg(p.avatar) + '</div>' +
        '<p class="handoff-pre">Gib das Gerät an</p><h1 class="handoff-name">' + esc(p.name) + '</h1>' +
        (st.text ? '<p class="handoff-text">' + esc(st.text) + '</p>' : '<p class="handoff-text">Alle anderen schauen weg.</p>') +
        '</div>' + footerBtn(st.button || ('Ich bin ' + p.name))
    };
  };

  function heroHtml(st) {
    var r = roleById(st.roleId);
    var title = r ? r.name : (st.title || '');
    var ico = st.roleId ? roleSvg(st.roleId) : icon('group');
    return '<div class="hero"><div class="hero-icon' + (st.roleId ? '' : ' small') + '">' + ico + '</div>' +
      '<h2 class="hero-title">' + esc(title) + '</h2>' + (st.text ? '<p class="hero-text">' + esc(st.text) + '</p>' : '') +
      linesHtml(st.info || st.lines, 'hero-info') + '</div>';
  }
  function gameHeader(st, heroTitle) {
    var t = st.title && norm(st.title) !== norm(heroTitle) ? st.title : '';
    return header({ left: pauseBtn(), title: t, cls: 'flat-blue' });
  }

  function chooseValid(st) {
    if (st.players) {
      var n = S.sel.targets.length, min = st.players.min == null ? 1 : st.players.min, max = st.players.max == null ? 1 : st.players.max;
      return n >= min && n <= max && n > 0;
    }
    if (st.buttons) return !!S.sel.button;
    return false;
  }
  STEP.choose = function (st, pm) {
    var th = colorTheme(st, 'role');
    var heroTitle = roleById(st.roleId) ? roleName(st.roleId) : st.title;
    var body = heroHtml(st);
    if (st.players) {
      var opts = st.players.options || [], dis = st.players.disabled || [];
      var order = gamePlayers().map(function (p) { return p.id; });
      var shown = order.filter(function (id) { return opts.indexOf(id) !== -1 || dis.indexOf(id) !== -1; });
      opts.concat(dis).forEach(function (id) { if (shown.indexOf(id) === -1) shown.push(id); });
      var votes = st.votes || [];
      var max = st.players.max == null ? 1 : st.players.max;
      body += (max > 1 ? '<p class="pick-hint">Wähle ' + (st.players.min === max ? max : (st.players.min || 1) + ' bis ' + max) + ' Spieler · ' + S.sel.targets.length + ' gewählt</p>' : '') +
        '<div class="cgrid">' + shown.map(function (id) {
          var p = pm[id] || { name: '?', avatar: 0 };
          var off = dis.indexOf(id) !== -1 || opts.indexOf(id) === -1;
          var on = S.sel.targets.indexOf(id) !== -1;
          var vs = votes.filter(function (v) { return v.targetId === id; });
          return '<button class="ctile' + (on ? ' on' : '') + (off ? ' off' : '') + '" data-act="pick" data-arg="' + esc(id) + '"' + (off ? ' disabled' : '') + ' aria-pressed="' + on + '">' +
            '<span class="cav">' + avatarSvg(p.avatar) + '<span class="cbadge">' + icon('check') + '</span></span>' +
            '<span class="cname">' + esc(p.name) + '</span>' +
            (vs.length ? '<span class="vchips">' + vs.map(function (v) {
              var vp = pm[v.voterId] || { avatar: 0, name: '' };
              return '<span class="vchip" title="' + esc(vp.name) + '">' + avatarSvg(vp.avatar) + '</span>';
            }).join('') + '</span>' : '') + '</button>';
        }).join('') + '</div>';
      if (votes.length) body += '<p class="vote-legend">Kleine Bilder zeigen, wer schon wen gewählt hat.</p>';
    } else if (st.buttons) {
      body += '<div class="obtns">' + st.buttons.map(function (b) {
        var on = S.sel.button === b.id;
        return '<button class="obtn' + (on ? ' on' : '') + (b.disabled ? ' off' : '') + '" data-act="pickBtn" data-arg="' + esc(b.id) + '"' + (b.disabled ? ' disabled' : '') + ' aria-pressed="' + on + '">' +
          '<span class="ocircle">' + icon(b.icon || b.id) + '<span class="cbadge">' + icon('check') + '</span></span><span class="olabel">' + esc(b.label) + '</span></button>';
      }).join('') + '</div>';
    }
    var valid = chooseValid(st);
    var foot = '<div class="footer split">' +
      (st.skipLabel ? '<button class="btn-secondary-bar" data-act="skip">' + esc(st.skipLabel) + '</button>' : '') +
      '<button class="btn-primary" data-act="confirm"' + (valid ? '' : ' disabled') + '>' + esc(st.confirmLabel || 'Bestätigen') + '</button></div>';
    return {
      cls: 't-color t-' + th, theme: THEME_COLOR[th],
      html: gameHeader(st, heroTitle) + '<div class="scroll role-scroll">' + body + '</div>' + foot
    };
  };

  STEP.info = function (st, pm) {
    var th = st.playerId ? colorTheme(st, 'role') : (st.theme === 'night' ? 'night' : 'neutral');
    var heroTitle = roleById(st.roleId) ? roleName(st.roleId) : st.title;
    var hl = (st.highlight || []).map(function (id) {
      var p = pm[id] || { name: '?', avatar: 0 };
      return '<div class="hl"><span class="cav">' + avatarSvg(p.avatar) + '</span><span class="cname">' + esc(p.name) + '</span></div>';
    }).join('');
    var stc = Object.assign({}, st, { info: null, lines: null });
    var body = heroHtml(stc) + linesHtml(st.lines, 'info-lines') + (hl ? '<div class="hl-row">' + hl + '</div>' : '');
    return {
      cls: 't-color t-' + th, theme: THEME_COLOR[th],
      html: gameHeader(st, heroTitle) + '<div class="scroll role-scroll">' + body + '</div>' + footerBtn(st.button || 'Weiter')
    };
  };

  STEP.deaths = function (st, pm) {
    var list = (st.deaths || []).map(function (d) {
      var p = pm[d.playerId] || { name: '?', avatar: 0 };
      return '<div class="death"><span class="dav">' + avatarSvg(p.avatar) + '<span class="dskull">' + icon('skull') + '</span></span>' +
        '<div class="dbody"><div class="dname">' + esc(p.name) + '</div>' +
        (d.roleId ? '<div class="drole"><span class="drole-i">' + roleSvg(d.roleId) + '</span>' + esc(roleName(d.roleId)) + '</div>' : '') +
        (d.cause ? '<div class="dcause">' + esc(d.cause) + '</div>' : '') + '</div></div>';
    }).join('');
    return {
      cls: 't-day', theme: '#3f51b5',
      html: header({ left: pauseBtn(), title: st.title || 'Morgen' }) +
        '<div class="scroll">' +
        '<div class="day-band">' + scene('day') + '</div>' +
        '<div class="pad day-body">' + (st.text ? '<p class="lead">' + esc(st.text) + '</p>' : '') +
        (list ? '<div class="card deaths">' + list + '</div>' : '') +
        linesHtml(st.lines, 'news') + '</div></div>' + footerBtn(st.button || 'Weiter')
    };
  };

  /* discussion timer */
  function initTimer(st) {
    var total = Math.max(1, Number(st.seconds) || Number(S.settings.discussionSeconds) || 180);
    S.timer = { stepId: st.id, total: total, left: total, running: false, endAt: 0, done: false, iv: null };
  }
  function timerLeft() {
    var T = S.timer; if (!T) return 0;
    return T.running ? Math.max(0, (T.endAt - Date.now()) / 1000) : T.left;
  }
  function fmt(sec) { sec = Math.ceil(sec); var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  var RING_R = 88, RING_C = 2 * Math.PI * RING_R;
  function updateTimerDom() {
    var T = S.timer; if (!T) return;
    var left = timerLeft();
    var prog = $('#ring-prog'), txt = $('#ring-txt');
    if (prog) prog.setAttribute('stroke-dashoffset', String(RING_C * (1 - left / Math.max(T.total, left))));
    if (txt) txt.textContent = fmt(left);
    if (T.running && left <= 0) {
      T.running = false; T.left = 0; T.done = true; stopTimerLoop();
      haptic([300, 120, 300, 120, 300]); playSound('alarm'); if (S.settings.narration) speak('Die Zeit ist um.');
      render();
    }
  }
  function startTimerLoop() { stopTimerLoop(); if (S.timer) S.timer.iv = setInterval(updateTimerDom, 200); }
  function stopTimerLoop() { if (S.timer && S.timer.iv) { clearInterval(S.timer.iv); S.timer.iv = null; } }

  STEP.discussion = function (st) {
    if (!S.timer || S.timer.stepId !== st.id) initTimer(st);
    var T = S.timer, left = timerLeft();
    return {
      cls: 't-day', theme: '#3f51b5',
      html: header({ left: pauseBtn(), title: st.title || 'Diskussion' }) +
        '<div class="scroll pad disc">' + (st.text ? '<p class="lead center">' + esc(st.text) + '</p>' : '') +
        '<div class="ring' + (T.done ? ' done' : '') + (T.running ? ' running' : '') + '"><svg viewBox="0 0 200 200">' +
        '<circle cx="100" cy="100" r="' + RING_R + '" class="ring-bg"/>' +
        '<circle id="ring-prog" cx="100" cy="100" r="' + RING_R + '" class="ring-fg" stroke-dasharray="' + RING_C + '" stroke-dashoffset="' + (RING_C * (1 - left / Math.max(T.total, left))) + '" transform="rotate(-90 100 100)"/></svg>' +
        '<div class="ring-center"><div id="ring-txt" class="ring-txt">' + fmt(left) + '</div><div class="ring-sub">' + (T.done ? 'Zeit ist um' : T.running ? 'läuft' : 'pausiert') + '</div></div></div>' +
        '<div class="tctl">' +
        '<button class="tbtn" data-act="tReset" aria-label="Zurücksetzen">' + icon('reset') + '<span>Neu</span></button>' +
        '<button class="tbtn big" data-act="tToggle" aria-label="' + (T.running ? 'Pause' : 'Start') + '">' + icon(T.running ? 'pause' : 'play') + '</button>' +
        '<button class="tbtn" data-act="tPlus" aria-label="30 Sekunden mehr"><b>+30</b><span>Sek.</span></button></div>' +
        '</div>' + footerBtn(st.button || 'Zur Abstimmung')
    };
  };

  function winnerInfo(st) {
    var w = st.winnerTeam;
    if (w === 'dorf') return { label: 'Das Dorf gewinnt', icon: roleSvg('dorfbewohner'), cls: 'w-dorf' };
    if (w === 'werwolf') return { label: 'Die Werwölfe gewinnen', icon: roleSvg('werwolf'), cls: 'w-wolf' };
    if (w === 'liebespaar') return { label: 'Das Liebespaar gewinnt', icon: roleSvg('amor'), cls: 'w-solo' };
    if (w === 'niemand' || !w) return { label: 'Niemand gewinnt', icon: icon('skull'), cls: 'w-none' };
    return { label: roleName(w) + ' gewinnt', icon: roleSvg(w), cls: 'w-solo' };
  }
  STEP.gameOver = function (st) {
    var wi = winnerInfo(st), win = st.winnerIds || [];
    var rows = gamePlayers().map(function (p) {
      var isW = win.indexOf(p.id) !== -1;
      return '<div class="orow' + (p.alive ? '' : ' dead') + '"><span class="oav">' + avatarSvg(p.avatar) + '</span>' +
        '<div class="obody"><div class="oname">' + esc(p.name) + (isW ? '<span class="ocrown">' + icon('crown') + '</span>' : '') + '</div>' +
        '<div class="orole"><span class="orole-i">' + roleSvg(p.roleId) + '</span>' + esc(roleName(p.roleId)) + '</div></div>' +
        '<span class="ostate ' + (p.alive ? 'alive' : '') + '">' + (p.alive ? 'lebt' : 'tot') + '</span></div>';
    }).join('');
    var log = st.log || (S.game && S.game.log) || [];
    return {
      cls: 't-page t-over', theme: '#3f51b5',
      html: header({ left: iconBtn('home', 'close', 'Zum Start'), title: 'Spielende' }) +
        '<div class="scroll">' +
        '<div class="winner ' + wi.cls + '"><div class="winner-icon">' + wi.icon + '</div><div class="winner-k">Sieg</div><h2>' + esc(wi.label) + '</h2>' +
        (st.text ? '<p>' + esc(st.text) + '</p>' : '') + '</div>' +
        '<div class="pad"><div class="card list">' + rows + '</div>' +
        (log.length ? '<details class="log card"><summary>Spielverlauf</summary><ol>' + log.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ol></details>' : '') +
        '</div></div>' +
        '<div class="footer split"><button class="btn-secondary-bar" data-act="again">Nochmal (gleiche Spieler)</button><button class="btn-primary" data-act="newGame">Neues Spiel</button></div>'
    };
  };

  /* ================================================================== SHEETS */
  var SHEETS = {};
  SHEETS.player = function () {
    var sh = S.sheet, edit = sh.idx != null, n = (WW.ART && WW.ART.avatarCount) || 20;
    var used = {};
    S.players.forEach(function (p, i) { if (i !== sh.idx) used[p.avatar] = true; });
    var avs = '';
    for (var i = 0; i < n; i++) {
      avs += '<button class="avpick' + (sh.avatar === i ? ' on' : '') + (used[i] ? ' used' : '') + '" data-act="pickAvatar" data-arg="' + i + '" aria-label="Avatar ' + (i + 1) + '">' + avatarSvg(i) + '</button>';
    }
    return '<div class="grab"></div><div class="sheet-head"><h3>' + (edit ? 'Spieler bearbeiten' : 'Spieler hinzufügen') + '</h3>' +
      iconBtn('closeSheet', 'close', 'Schließen') + '</div>' +
      '<div class="sheet-body"><div class="name-row"><span class="name-av">' + avatarSvg(sh.avatar) + '</span>' +
      '<input id="pname" type="text" maxlength="16" placeholder="Name" value="' + esc(sh.name) + '" autocomplete="off" autocapitalize="words" enterkeyhint="done" data-input="pname"></div>' +
      '<div class="field-err" id="perr">' + esc(sh.err || '') + '</div>' +
      (edit ? '<div class="move-row"><button class="btn-outline" data-act="movePlayer" data-arg="-1"' + (sh.idx === 0 ? ' disabled' : '') + '>' + LOCAL_ICONS.left + '<span>Nach links</span></button>' +
        '<span class="seat-l">Platz ' + (sh.idx + 1) + '</span>' +
        '<button class="btn-outline" data-act="movePlayer" data-arg="1"' + (sh.idx === S.players.length - 1 ? ' disabled' : '') + '><span>Nach rechts</span>' + LOCAL_ICONS.right + '</button></div>' : '') +
      '<div class="label">Avatar wählen</div><div class="avgrid">' + avs + '</div>' +
      '</div><div class="sheet-foot">' +
      (edit ? '<button class="btn-danger-text" data-act="deletePlayer">' + LOCAL_ICONS.trash + '<span>Löschen</span></button>' : '') +
      '<button class="btn-primary rounded" data-act="savePlayer">' + (edit ? 'Speichern' : 'Hinzufügen') + '</button></div>';
  };
  SHEETS.roleInfo = function () {
    var r = roleById(S.sheet.id) || { name: S.sheet.id, long: '', short: '', team: '' };
    return '<div class="grab"></div><div class="sheet-head"><h3>' + esc(r.name) + '</h3>' + iconBtn('closeSheet', 'close', 'Schließen') + '</div>' +
      '<div class="sheet-body rinfo-body"><div class="rinfo-icon">' + roleSvg(r.id) + '</div>' +
      '<span class="badge team-' + r.team + '">' + esc(TEAM_LABEL[r.team] || '') + '</span>' +
      '<p class="lex-short">' + esc(r.short) + '</p><p class="lex-long">' + esc(r.long) + '</p>' +
      (r.max && r.max < 99 ? '<p class="muted small">Höchstens ' + r.max + (r.groupSize > 1 ? ', nur als Gruppe von ' + r.groupSize : '') + '.</p>' : '') +
      '</div>';
  };
  SHEETS.pause = function () {
    return '<div class="grab"></div><div class="sheet-head"><h3>Pause</h3>' + iconBtn('closeSheet', 'close', 'Schließen') + '</div>' +
      '<div class="sheet-body menu">' +
      '<button class="menu-item" data-act="closeSheet">' + icon('play') + '<span>Weiter spielen</span></button>' +
      '<button class="menu-item" data-act="lexikon">' + icon('book') + '<span>Rollen-Lexikon</span></button>' +
      '<button class="menu-item" data-act="settings">' + icon('settings') + '<span>Einstellungen</span></button>' +
      '<button class="menu-item danger" data-act="endGame">' + icon('close') + '<span>Spiel beenden</span></button>' +
      '</div>';
  };

  /* ================================================================== GAME FLOW */
  function refreshStep() {
    try { S.step = engine().step(S.game); } catch (e) { console.error(e); S.step = null; showError(e); }
    if (!S.step || S.sel.stepId !== S.step.id) S.sel = { stepId: S.step && S.step.id, targets: [], button: null };
  }
  function stepEffects() {
    var st = S.step;
    if (!st || S.shownStepId === st.id) return;
    S.shownStepId = st.id;
    if (st.kind === 'handoff') haptic([30, 60, 30]);
    if (st.sound) playSound(st.sound);
    if (S.settings.narration && st.speak) speak(st.speak);
    else if (st.kind === 'handoff' || (st.kind === 'choose' || (st.kind === 'info' && st.playerId))) stopSpeech();
    if (st.kind === 'gameOver') { LS.set('ww.game', S.game); }
  }
  function showError(e) {
    dialog({ title: 'Fehler im Spielablauf', text: String((e && e.message) || e), ok: 'OK' });
  }
  function answer(resp) {
    if (!S.game || !S.step) return;
    haptic(15);
    try { engine().answer(S.game, resp); } catch (e) { console.error(e); showError(e); return; }
    LS.set('ww.game', S.game);
    refreshStep(); render(); stepEffects();
  }
  function enterGame(game, gate) {
    S.game = game; S.screen = 'game'; S.shownStepId = null; S.timer = null; S.gate = !!gate;
    refreshStep(); render(); stepEffects();
  }
  function startGame(playersOverride) {
    var E = engine(); if (!E) return;
    var players = (playersOverride || S.players).map(function (p) { return { id: p.id, name: p.name, avatar: p.avatar }; });
    var n = players.length, counts;
    try {
      counts = S.setup.random ? E.randomRoles(n, { mode: S.setup.mode, pool: poolIds(), noVillagers: S.setup.poolOff.indexOf('dorfbewohner') !== -1 }) : cleanCounts(S.setup.counts);
      var v = E.validateSetup(n, cleanCounts(counts), { ignoreMax: !!S.setup.random });
      if (!v.ok) { dialog({ title: 'So geht es noch nicht', list: v.errors, ok: 'OK' }); return; }
      var game = E.createGame({ players: players, roleCounts: cleanCounts(counts), settings: Object.assign({}, S.settings), ignoreMax: !!S.setup.random });
      LS.set('ww.game', game);
      enterGame(game);
    } catch (e) { console.error(e); showError(e); }
  }

  /* ================================================================== ACTIONS */
  function go(screen) { S.screen = screen; render(); }
  function openAside(screen) {
    if (S.screen !== 'lexikon' && S.screen !== 'settings') S.returnTo = S.screen;
    S.sheet = null; renderLayer(); go(screen);
  }
  function nextFreeAvatar() {
    var n = (WW.ART && WW.ART.avatarCount) || 20, used = {};
    S.players.forEach(function (p) { used[p.avatar] = true; });
    for (var i = 0; i < n; i++) if (!used[i]) return i;
    return S.players.length % n;
  }

  var A = {
    home: function () { stopSpeech(); S.sheet = null; renderLayer(); go('start'); },
    newGame: function () { stopSpeech(); go('players'); },
    resume: function () { var g = savedGame(); if (g) enterGame(g, true); else render(); },
    ungate: function () { S.gate = false; haptic(15); render(); },
    lexikon: function () { openAside('lexikon'); },
    settings: function () { openAside('settings'); },
    back: function () {
      var to = S.returnTo || 'start'; S.returnTo = null;
      if (to === 'game' && S.game) { S.screen = 'game'; refreshStep(); render(); } else go(to);
    },
    toPlayers: function () { go('players'); },
    toRoles: function () { if (S.players.length >= 3) go('roles'); },

    addPlayer: function () { openSheet('player', { idx: null, name: '', avatar: nextFreeAvatar(), err: '' }); focusName(); },
    editPlayer: function (i) { i = Number(i); var p = S.players[i]; if (p) openSheet('player', { idx: i, name: p.name, avatar: p.avatar, err: '' }); },
    pickAvatar: function (i) {
      S.sheet.avatar = Number(i);
      var inp = $('#pname'); if (inp) S.sheet.name = inp.value;
      document.querySelectorAll('.avpick').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-arg') === String(i)); });
      var na = $('.name-av'); if (na) na.innerHTML = avatarSvg(i);
      haptic(8);
    },
    savePlayer: function () {
      var sh = S.sheet, inp = $('#pname');
      var name = (inp ? inp.value : sh.name).replace(/\s+/g, ' ').trim();
      var err = !name ? 'Bitte einen Namen eingeben.' :
        S.players.some(function (p, i) { return i !== sh.idx && p.name.toLowerCase() === name.toLowerCase(); }) ? 'Diesen Namen gibt es schon.' : '';
      if (err) { sh.err = err; sh.name = name; var e = $('#perr'); if (e) e.textContent = err; haptic([20, 40, 20]); return; }
      if (sh.idx == null) S.players.push({ id: uid(), name: name, avatar: sh.avatar });
      else { S.players[sh.idx].name = name; S.players[sh.idx].avatar = sh.avatar; }
      savePlayers(); closeSheet(); render();
    },
    movePlayer: function (d) {
      var sh = S.sheet, i = sh.idx, j = i + Number(d);
      if (j < 0 || j >= S.players.length) return;
      var inp = $('#pname'); if (inp) sh.name = inp.value;
      var t = S.players[i]; S.players[i] = S.players[j]; S.players[j] = t;
      sh.idx = j; savePlayers(); render(); renderLayer();
    },
    deletePlayer: function () {
      var sh = S.sheet, p = S.players[sh.idx];
      dialog({ title: p.name + ' löschen?', text: 'Der Spieler wird aus der Gruppe entfernt.', ok: 'Löschen', cancel: 'Abbrechen', danger: true,
        onOk: function () { S.players.splice(sh.idx, 1); savePlayers(); S.sheet = null; render(); } });
    },
    closeSheet: function () { closeSheet(); },

    toggleRandom: function () { S.setup.random = !S.setup.random; saveSetup(); render(); },
    mode: function (m) { S.setup.mode = m; saveSetup(); render(); },
    inc: function (id) {
      var r = roleById(id); if (!r) return;
      var step = r.groupSize || 1, c = S.setup.counts[id] || 0;
      if (c + step > (r.max || 99) || sumCounts(S.setup.counts) + step > S.players.length) return;
      S.setup.counts[id] = c + step; saveSetup(); haptic(8); render();
    },
    dec: function (id) {
      var r = roleById(id); if (!r) return;
      var c = S.setup.counts[id] || 0; if (c <= 0) return;
      S.setup.counts[id] = Math.max(0, c - (r.groupSize || 1)); saveSetup(); haptic(8); render();
    },
    poolAll: function (v) {
      S.setup.poolOff = v === 'on' ? [] : roles().filter(function (r) { return r.id !== 'werwolf'; }).map(function (r) { return r.id; });
      saveSetup(); haptic(8); render();
    },
    togglePool: function (id) {
      if (id === 'werwolf') { toast('Werwölfe sind immer dabei.'); return; }
      var i = S.setup.poolOff.indexOf(id);
      if (i === -1) S.setup.poolOff.push(id); else S.setup.poolOff.splice(i, 1);
      saveSetup(); haptic(8); render();
    },
    roleInfo: function (id) { openSheet('roleInfo', { id: id }); },
    startGame: function () { if (validation().ok) startGame(); },

    toggleSet: function (k) {
      S.settings[k] = !S.settings[k]; saveSettings(); render();
      if (k === 'narration' && !S.settings[k]) stopSpeech();
    },
    testSound: function () {
      var old = S.settings.sounds; S.settings.sounds = true; playSound('morning'); S.settings.sounds = old;
      speak('Es ist Nacht. Alle schließen die Augen.');
    },

    pause: function () { openSheet('pause'); },
    endGame: function () {
      dialog({ title: 'Spiel beenden?', text: 'Der aktuelle Spielstand wird gelöscht.', ok: 'Beenden', cancel: 'Abbrechen', danger: true,
        onOk: function () { stopSpeech(); stopTimerLoop(); LS.del('ww.game'); S.game = null; S.step = null; S.sheet = null; go('start'); } });
    },
    answer: function () { answer({}); },
    pick: function (id) {
      var st = S.step; if (!st || !st.players) return;
      var t = S.sel.targets, i = t.indexOf(id), max = st.players.max == null ? 1 : st.players.max;
      if (i !== -1) t.splice(i, 1);
      else if (max === 1) S.sel.targets = [id];
      else if (t.length < max) t.push(id);
      else { haptic([15, 40, 15]); toast('Höchstens ' + max + ' Spieler.'); return; }
      haptic(8); render();
    },
    pickBtn: function (id) { S.sel.button = S.sel.button === id ? null : id; haptic(8); render(); },
    confirm: function () {
      var st = S.step; if (!st || !chooseValid(st)) return;
      if (st.players) answer({ targets: S.sel.targets.slice() }); else answer({ button: S.sel.button });
    },
    skip: function () { answer({ skip: true }); },
    tToggle: function () {
      var T = S.timer; if (!T) return;
      if (T.running) { T.left = timerLeft(); T.running = false; stopTimerLoop(); }
      else { if (T.left <= 0) { T.left = T.total; } T.done = false; T.running = true; T.endAt = Date.now() + T.left * 1000; startTimerLoop(); }
      haptic(10); render();
    },
    tPlus: function () {
      var T = S.timer; if (!T) return;
      if (T.running) T.endAt += 30000; else T.left = timerLeft() + 30;
      if (T.done) { T.done = false; }
      T.total = Math.max(T.total, timerLeft()); render();
    },
    tReset: function () { var T = S.timer; if (!T) return; stopTimerLoop(); T.running = false; T.done = false; T.left = T.total = Math.max(1, Number(S.step.seconds) || 180); render(); },
    again: function () {
      var ps = gamePlayers();
      stopSpeech(); LS.del('ww.game');
      startGame(ps.length ? ps : S.players);
    },
    dlgOk: function () { var d = S.dialog; S.dialog = null; if (d && d.onOk) d.onOk(); renderLayer(); },
    dlgCancel: function () { S.dialog = null; renderLayer(); }
  };
  // "Neues Spiel" from the game-over screen clears the finished game first.
  var newGameBase = A.newGame;
  A.newGame = function () { if (S.screen === 'game') { LS.del('ww.game'); S.game = null; S.step = null; } newGameBase(); };

  function focusName() {
    // Only auto-focus on devices with a fine pointer (avoids keyboard covering the avatar grid on phones).
    try { if (window.matchMedia('(pointer: fine)').matches) { var i = $('#pname'); if (i) i.focus(); } } catch (e) { /* ignore */ }
  }

  /* ================================================================== EVENTS */
  function onClick(ev) {
    if (S.suppressClick) { S.suppressClick = false; ev.preventDefault(); return; }
    var el = ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var fn = A[el.getAttribute('data-act')];
    if (fn) { ev.preventDefault(); fn(el.getAttribute('data-arg'), el, ev); }
  }
  var lpTimer = null, lpStart = null;
  function onPointerDown(ev) {
    audio();
    var el = ev.target.closest('[data-lp]');
    if (!el) return;
    lpStart = { x: ev.clientX, y: ev.clientY };
    clearTimeout(lpTimer);
    lpTimer = setTimeout(function () {
      S.suppressClick = true; haptic(25); A.roleInfo(el.getAttribute('data-lp'));
      setTimeout(function () { S.suppressClick = false; }, 600);
    }, 480);
  }
  function cancelLp(ev) {
    if (!lpTimer) return;
    if (ev && ev.type === 'pointermove' && lpStart && Math.abs(ev.clientX - lpStart.x) + Math.abs(ev.clientY - lpStart.y) < 10) return;
    clearTimeout(lpTimer); lpTimer = null;
  }
  function onInput(ev) {
    var el = ev.target, k = el.getAttribute('data-input');
    if (k === 'lexq') { S.lexQuery = el.value; var l = $('#lexlist'); if (l) { l.innerHTML = lexList(); l.scrollTop = 0; } }
    if (k === 'pname' && S.sheet) { S.sheet.name = el.value; if (S.sheet.err) { S.sheet.err = ''; var e = $('#perr'); if (e) e.textContent = ''; } }
  }
  function onChange(ev) {
    var el = ev.target, k = el.getAttribute('data-change'), key = el.getAttribute('data-arg');
    if (!k) return;
    if (k === 'setSel') { var d = defaults()[key]; S.settings[key] = typeof d === 'number' ? Number(el.value) : el.value; }
    else if (k === 'setNum') { var n = Number(el.value); if (isFinite(n)) S.settings[key] = n; }
    else if (k === 'setTxt') S.settings[key] = el.value;
    saveSettings();
  }
  function onKey(ev) {
    if (ev.key === 'Enter' && ev.target && ev.target.id === 'pname') { ev.preventDefault(); A.savePlayer(); }
    if (ev.key === 'Escape') { if (S.dialog) A.dlgCancel(); else if (S.sheet) closeSheet(); }
  }

  function init() {
    var root = $('#phone') || document.body;
    root.addEventListener('click', onClick);
    root.addEventListener('pointerdown', onPointerDown, { passive: true });
    ['pointerup', 'pointercancel', 'pointerleave', 'pointermove'].forEach(function (t) { root.addEventListener(t, cancelLp, { passive: true }); });
    root.addEventListener('contextmenu', function (e) { if (e.target.closest('[data-lp]')) e.preventDefault(); });
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    if (!WW.Engine || !WW.ROLES || !WW.ART) {
      $('#app').innerHTML = '<div class="screen t-page"><div class="scroll pad"><div class="card"><p>Die App ist unvollständig geladen (' +
        ['ROLES', 'ART', 'Engine'].filter(function (k) { return !WW[k]; }).join(', ') + ' fehlt).</p></div></div></div>';
      return;
    }
    render();
    try {
      if (window.claude && window.claude.hot && typeof window.claude.hot.snapshot === 'function') {
        window.claude.hot.snapshot(function () { return { screen: S.screen, game: S.game }; });
      }
    } catch (e) { /* optional */ }
  }
  WW.UI = { state: S, render: render };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
