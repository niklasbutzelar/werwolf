/* DEV STUB – throwaway. Real file: src/roles.js (engine agent). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var WW = root.WW = root.WW || {};
  function r(id, name, team, group, short, max, groupSize, power) {
    return { id: id, name: name, team: team, group: group, short: short,
      long: short + ' Dies ist ein Platzhaltertext aus dem Entwicklungs-Stub. Die echte Beschreibung kommt aus roles.js.',
      max: max, groupSize: groupSize || 1, power: power };
  }
  WW.ROLES = [
    r('dorfbewohner', 'Dorfbewohner', 'dorf', 'basis', 'Hat keine besondere Fähigkeit.', 99, 1, 1),
    r('werwolf', 'Werwolf', 'werwolf', 'basis', 'Frisst jede Nacht einen Dorfbewohner.', 99, 1, -6),
    r('seher', 'Seher', 'dorf', 'basis', 'Sieht jede Nacht die Rolle eines Spielers.', 1, 1, 7),
    r('hexe', 'Hexe', 'dorf', 'basis', 'Hat einen Heiltrank und einen Gifttrank.', 1, 1, 4),
    r('doktor', 'Doktor', 'dorf', 'basis', 'Schützt jede Nacht einen Spieler.', 1, 1, 4),
    r('jaeger', 'Jäger', 'dorf', 'basis', 'Nimmt beim Sterben jemanden mit.', 1, 1, 3),
    r('amor', 'Amor', 'dorf', 'basis', 'Verliebt in der ersten Nacht zwei Spieler.', 1, 1, -3),
    r('raecher', 'Rächer', 'dorf', 'dorf', 'Sein Ziel stirbt mit ihm.', 1, 1, 2),
    r('schwestern', 'Schwestern', 'dorf', 'dorf', 'Zwei Schwestern, die sich kennen.', 2, 2, 4),
    r('brueder', 'Brüder', 'dorf', 'dorf', 'Drei Brüder, die sich kennen.', 3, 3, 6),
    r('prinz', 'Prinz', 'dorf', 'dorf', 'Überlebt die erste Hinrichtung.', 1, 1, 3),
    r('ritter', 'Ritter mit rostigem Schwert', 'dorf', 'dorf', 'Rächt sich an den Wölfen.', 1, 1, 3),
    r('wolfsjunges', 'Wolfsjunges', 'werwolf', 'werwolf', 'Stirbt es, töten die Wölfe zweimal.', 1, 1, -8),
    r('urwolf', 'Urwolf', 'werwolf', 'werwolf', 'Kann einmal ein Opfer infizieren.', 1, 1, -10),
    r('wolfshund', 'Wolfshund', 'dorf', 'werwolf', 'Wählt in der ersten Nacht seine Seite.', 1, 1, -2),
    r('weisserwolf', 'Weißer Werwolf', 'solo', 'solo', 'Will als Einziger übrig bleiben.', 1, 1, -6),
    r('gerber', 'Gerber', 'solo', 'solo', 'Gewinnt, wenn er hingerichtet wird.', 1, 1, -1)
  ];
  WW.ROLE_BY_ID = {};
  WW.ROLES.forEach(function (x) { WW.ROLE_BY_ID[x.id] = x; });
  if (typeof module !== 'undefined') module.exports = WW.ROLES;
})();
