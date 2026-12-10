# Werwolf – Architektur & Schnittstellen (verbindlich für alle Module)

Pass-and-play Web-App (ein Handy reihum), Sprache: Deutsch. Kein Server, kein Framework.
Alles wird am Ende von `build.js` zu **einer** Datei `dist/index.html` zusammengefügt
(CSS + JS inline). Alle Module hängen sich an den globalen Namespace `window.WW`.

```
src/roles.js   -> WW.ROLES            (Agent "engine")
src/engine.js  -> WW.Engine           (Agent "engine")
src/art.js     -> WW.ART              (Agent "art")
src/style.css, src/shell.html, src/ui.js, build.js   (Agent "ui")
```
Ladereihenfolge im Build: roles.js, art.js, engine.js, ui.js. Kein ES-Modul-Syntax
(`import/export`), jede Datei ist ein IIFE: `(function(){ ... window.WW = window.WW || {}; WW.X = ...; })();`
engine.js und roles.js müssen zusätzlich in Node laufen (für Tests):
am Ende `if (typeof module !== 'undefined') module.exports = ...`, und `window` nur über
`var root = typeof window !== 'undefined' ? window : globalThis;` benutzen.

Design-Vorbild: Blau `#3f51b5`-artige Kopfleiste, Pink `#e9527e` Rollen-Hintergründe mit weißen
Linien-Icons, Nacht-Szene (dunkelblau, Mond, Sterne, Berge), Tag-Szene (hellblau, Sonne, Wolken, Berge),
roter Button `#e0305f`. Eigene Zeichnungen, nichts kopieren.

---

## 1. Rollen: `WW.ROLES` (Array) und `WW.ROLE_BY_ID` (Objekt)

```js
{
  id: 'seher',              // siehe Liste unten, exakt diese IDs
  name: 'Seher',            // Anzeigename
  team: 'dorf' | 'werwolf' | 'solo',
  group: 'basis' | 'dorf' | 'werwolf' | 'solo',   // für die Gruppierung im Rollen-Bildschirm
  short: 'Sieht jede Nacht die Rolle eines Spielers.',    // 1 Satz
  long: '...',              // 2–5 Sätze für das Rollen-Lexikon, inkl. Sieg-Bedingung bei Solo
  max: 1,                   // maximale Anzahl (99 = beliebig)
  groupSize: 1,             // Schwestern 2, Brüder 3 (Zähler springt in diesen Schritten)
  power: +7                 // Balance-Gewicht: positiv hilft Dorf, negativ hilft Wölfen/Solo
}
```

Rollen-IDs (vollständig, keine weiteren):

basis: `dorfbewohner`, `werwolf`, `seher`, `hexe`, `doktor`, `jaeger`, `amor`
dorf: `raecher`, `seherlehrling`, `pazifist`, `priester`, `dorfmaedchen`, `dorfdepp`, `alte`,
`suendenbock`, `leibwaechter`, `baerenfuehrer`, `ritter`, `fuchs`, `schwestern`, `brueder`,
`magd`, `prinz`, `richter`, `lykanthrop`, `verfluchter`
werwolf: `wolfsjunges`, `urwolf`, `grosserwolf`, `wolfshund`, `wildeskind`
solo: `weisserwolf`, `pyromane`, `rattenfaenger`, `serienmoerder`, `engel`, `gerber`

(Wolfshund und Wildes Kind beginnen im Dorf, ihre `team` ist 'dorf'; `group` 'werwolf'. Verfluchter team 'dorf'.)

### Regeln je Rolle (vom Engine-Agenten umzusetzen)

- **Dorfbewohner**: keine Fähigkeit. Nachts Ablenkungsaufgabe (s. u.).
- **Werwolf**: jede Nacht (ab Nacht 1, Einstellung `firstNightKill`) Opfer wählen. Jeder Wolf stimmt reihum,
  spätere Wölfe sehen die bisherigen Stimmen (`votes`). Mehrheit gewinnt, Gleichstand → zufällig unter den Höchsten.
  Wölfe kennen sich (Info in der ersten Nacht und in jeder Wolfsaktion sichtbar).
- **Seher**: jede Nacht einen Spieler wählen → sieht dessen Rolle (Lykanthrop erscheint als Werwolf).
- **Hexe**: je einmal Heiltrank und Gift. Heiltrank schützt *das Opfer der Werwölfe dieser Nacht*
  (blind, wie in der Vorlage – die Hexe sieht das Opfer nicht). Gift: einen Spieler töten. Pro Nacht max. ein Trank.
  Schritt 1: Buttons Heiltrank / Gift (verbrauchte deaktiviert) + Überspringen; Schritt 2 bei Gift: Spielerwahl.
- **Doktor**: schützt jede Nacht einen Spieler vor Werwolf-Angriff (auch sich selbst; nicht zweimal hintereinander denselben).
- **Jäger**: stirbt er (egal wie), wählt er sofort einen Spieler, der mit ihm stirbt.
- **Amor**: Nacht 1: zwei Spieler verlieben (auch sich selbst). Stirbt einer, stirbt der andere aus Kummer.
  Die Verliebten erfahren es in ihrem nächsten Zug (Info). Ein gemischtes Paar (Wolf + Nicht-Wolf) gewinnt nur, wenn die beiden allein übrig sind.
- **Rächer**: wählt jede Nacht ein Ziel. Stirbt der Rächer, stirbt sein aktuelles Ziel mit.
- **Seher-Lehrling**: wird Seher, sobald der Seher stirbt (Info beim nächsten Zug).
- **Pazifist**: darf bei der Tagesabstimmung nur „Enthaltung“ wählen.
- **Priester**: einmal pro Spiel nachts Weihwasser auf einen Spieler: Werwolf(-Team) → der stirbt; sonst stirbt der Priester.
- **Dorfmädchen**: kann nachts „blinzeln“ (Ja/Nein). Ja → sieht die bisher abgegebenen Wolfsstimmen und einen zufälligen Wolf-Namen;
  mit 25 % Risiko wird sie erwischt und stirbt (Ursache Werwölfe, morgens).
- **Dorfdepp**: wird er hingerichtet, überlebt er (aufgedeckt), verliert aber sein Stimmrecht.
- **Die Alte**: überlebt den ersten Werwolf-Angriff. Wird sie vom Dorf hingerichtet, verlieren alle Dorf-Sonderrollen ihre Fähigkeiten (werden zu Dorfbewohnern in der Wirkung).
- **Sündenbock**: bei Gleichstand der Tagesabstimmung stirbt er statt niemand.
- **Leibwächter**: schützt jede Nacht einen anderen; wird der von Wölfen angegriffen, stirbt der Leibwächter stattdessen.
- **Bärenführer**: jeden Morgen: ist ein lebender Sitznachbar (Spielerreihenfolge, Kreis, nur Lebende) Werwolf-Team, „brummt der Bär“ (öffentlich in der Morgenmeldung).
- **Ritter mit rostigem Schwert**: wird er von Wölfen getötet, stirbt in der nächsten Nacht der erste Werwolf links (nächster lebender Wolf in Sitzreihenfolge).
- **Fuchs**: nachts 3 Spieler wählen → erfährt, ob mind. ein Werwolf darunter ist. Wenn nein, verliert er die Fähigkeit.
- **Schwestern (2) / Brüder (3)**: kennen sich (Info in Nacht 1).
- **Ergebene Magd**: nach einer Hinrichtung (wenn sie lebt und nicht selbst betroffen ist) gefragt: übernimmt sie die Rolle des Hingerichteten? Dann wird sie das (öffentlich), Rolle des Toten wird nicht enthüllt.
- **Prinz**: wird er hingerichtet, wird er aufgedeckt und überlebt (einmal).
- **Stotternder Richter**: einmal pro Spiel nachts festlegen „Morgen zwei Abstimmungen“. Am nächsten Tag gibt es direkt nach der ersten Hinrichtung eine zweite Abstimmung.
- **Lykanthrop**: Dorfbewohner, wird vom Seher als Werwolf gesehen.
- **Verfluchter**: Dorf. Wird er von den Wölfen als Opfer gewählt, stirbt er nicht, sondern wird Werwolf (erfährt es im nächsten Zug).
- **Wolfsjunges**: Werwolf. Stirbt es, töten die Wölfe in der nächsten Nacht zwei Opfer (zwei Abstimmungsrunden).
- **Urwolf**: Werwolf. Einmal pro Spiel nach der Wolfsabstimmung: Opfer infizieren statt töten → Opfer wird heimlich Werwolf. (Da die Abstimmung erst am Ende feststeht: Urwolf entscheidet in seinem Zug „Infizieren ja/nein“; gilt für das endgültige Opfer.)
- **Großer böser Wolf**: Werwolf. Solange noch kein Wolf gestorben ist, tötet er jede Nacht zusätzlich ein eigenes Opfer.
- **Wolfshund**: Nacht 1: entscheidet Dorf oder Werwolf. Bei Werwolf gehört er ab sofort zu den Wölfen.
- **Wildes Kind**: Nacht 1: Vorbild wählen. Stirbt das Vorbild, wird es Werwolf.
- **Weißer Werwolf**: Solo, gilt für die Wölfe als Wolf (stimmt mit ab). Jede zweite Nacht darf er zusätzlich einen Werwolf töten. Gewinnt, wenn er als Einziger übrig ist.
- **Pyromane**: Solo. Jede Nacht: einen Spieler mit Öl übergießen ODER alle Übergossenen anzünden (sterben). Gewinnt als Letzter.
- **Rattenfänger**: Solo. Jede Nacht zwei Spieler verzaubern. Verzauberte erfahren es (Info: wer alles verzaubert ist). Gewinnt sofort, wenn alle anderen Lebenden verzaubert sind.
- **Serienmörder**: Solo. Tötet jede Nacht einen Spieler (nicht durch Doktor schützbar? → doch, Doktor/Leibwächter schützen auch davor). Gewinnt als Letzter (oder mit max. einem anderen Spieler).
- **Engel**: Solo. Gewinnt sofort, wenn er in der ersten Nacht oder bei der ersten Abstimmung stirbt. Danach normaler Dorfbewohner (team dorf).
- **Gerber**: Solo. Gewinnt sofort, wenn er hingerichtet wird. Sonst verliert er (zählt aber nicht als Dorf).

### Hauptmann (Einstellung `hauptmann`)
Am 1. Tag vor der ersten Abstimmung geheime Wahl reihum. Seine Stimme zählt doppelt. Stirbt er, bestimmt er einen Nachfolger.

### Siegbedingungen (nach jedem Todesereignis prüfen)
- Solo-Sofortsiege (Engel, Gerber, Rattenfänger) gewinnen sofort.
- Gemischtes Liebespaar sind die letzten beiden → Liebespaar gewinnt.
- Weißer Werwolf / Pyromane / Serienmörder allein übrig → gewinnt.
- Keine Werwölfe und keine tödlichen Solos mehr am Leben → Dorf gewinnt.
- Werwölfe ≥ alle anderen Lebenden (bei `wolvesWinAtParity`, sonst: nur noch Wölfe) und keine tödlichen Solos → Werwölfe gewinnen.
- Alle tot → niemand gewinnt.

---

## 2. Engine: `WW.Engine`

Spielzustand `game` ist **reines JSON** (serialisierbar, kein Function/Map/Set), damit er in localStorage gespeichert werden kann.

```js
WW.Engine.DEFAULT_SETTINGS = {
  revealOnDeath: true,       // Rolle Toter zeigen
  tieRule: 'none',           // 'none' | 'random'  (Gleichstand Tagesabstimmung; Sündenbock hat Vorrang)
  hauptmann: false,
  wolvesWinAtParity: true,
  firstNightKill: true,
  discussionSeconds: 180,
  narration: true,           // nur UI
  sounds: true               // nur UI
};
WW.Engine.validateSetup(playerCount, roleCounts) -> { ok: bool, errors: [string], villagers: number }
   // roleCounts: { roleId: count } OHNE dorfbewohner; dorfbewohner = Rest. Fehler: zu viele Rollen, kein Werwolf-Team, < 3 Spieler.
WW.Engine.randomRoles(playerCount, { mode: 'balanced' | 'chaos', pool: [roleIds] }) -> roleCounts
   // balanced: ~1 Wolf pro 4 Spieler (mind. 1), Summe power nahe 0, max 1 Solo bei < 9 Spielern. chaos: beliebig aus Pool, mind. 1 Wolf.
WW.Engine.createGame({ players: [{id, name, avatar}], roleCounts, settings }) -> game   // verteilt Rollen zufällig
WW.Engine.step(game) -> Step       // was jetzt angezeigt werden soll (rein lesend, idempotent)
WW.Engine.answer(game, response) -> game   // verarbeitet Antwort auf aktuellen Step, mutiert + gibt game zurück
WW.Engine.players(game) -> [{ id, name, avatar, alive, roleId, revealed }]   // roleId für UI-Spielende/Toten-Anzeige
```

Spielerreihenfolge = Sitzreihenfolge = Reihenfolge, in der das Handy weitergegeben wird.

### Ablauf
1. Phase „1. Nacht“ (`phase`) → für jeden **lebenden** Spieler in Sitzreihenfolge: `handoff` → (Nacht 1: Rolle wird im Aktions-Screen gezeigt) → 0..n Aktions-/Info-Steps → nächster Spieler.
   Jeder Spieler bekommt das Gerät, auch ohne Aktion: Dorfbewohner u. Ä. bekommen eine Ablenkungsaufgabe
   „Wen verdächtigst du?“ (Spielerwahl, wird nur für den Spielverlauf notiert).
   Mehrere Aktionen einer Person (z. B. Weißer Wolf: Wolfsstimme + Wolfsmord) hintereinander.
   Tote Spieler bekommen nachts nichts.
2. Nach dem letzten Spieler: Auflösung der Nacht. Phase „1. Tag“ (`phase`, „Gib das Gerät an den Spielleiter“ = Spieler 1).
3. `deaths` (Morgenmeldung inkl. Bär-Brummen, Ritter etc.). Danach evtl. Jäger-/Hauptmann-Nachfolge-Steps (`handoff` an den Toten + `choose`).
4. Ggf. Hauptmannwahl (Tag 1).
5. `discussion` (Timer).
6. Abstimmung: für jeden lebenden stimmberechtigten Spieler `handoff` + `choose` (Spieler oder Enthaltung als `skipLabel`).
7. `deaths` (Hingerichteter / Prinz / Dorfdepp / Gleichstand-Meldung) + Folge-Steps (Magd, Jäger, …).
8. Ggf. zweite Abstimmung (Richter). Dann Phase „2. Nacht“ usw.
Zu jedem Zeitpunkt Sieg → `gameOver`.

### Step-Protokoll (das UI rendert ausschließlich das)

Jeder Step hat:
```js
{ id: 17,                 // fortlaufend, eindeutig
  kind: 'phase'|'handoff'|'choose'|'info'|'deaths'|'discussion'|'gameOver',
  theme: 'night'|'day'|'role'|'neutral',   // role = pinker Rollen-Screen
  title: '1. Nacht',
  text: 'Es ist Nacht, alle schließen die Augen …',
  speak: 'optional: Text für Sprachausgabe (nur bei öffentlichen Steps, nie bei geheimen!)',
  sound: 'optional: night|morning|death|reveal|win|vote' }
```
Zusätzlich je `kind`:

- `phase`: `{ phase: 'night'|'day', number, button: 'Bereit' }` → answer `{}`
- `handoff`: `{ playerId, button: 'Ich bin <Name>' }` → answer `{}`.
  UI zeigt großen Avatar + Name: „Gib das Gerät an Nick“.
- `choose`: geheime Aktion eines Spielers
  ```js
  { playerId, roleId,                       // Icon + Titel aus Rolle
    info: ['Die anderen Werwölfe: Lisa, Brad'],   // Zusatzzeilen
    players: { options: [ids], min: 1, max: 1, disabled: [ids] } | null,
    buttons: [{ id: 'heal', label: 'Heiltrank', icon: 'heal', disabled: false }] | null,
    votes: [{ voterId, targetId }] | null,   // bereits abgegebene Stimmen (Wölfe) als kleine Markierungen
    confirmLabel: 'Umbringen',
    skipLabel: 'Überspringen' | null }
  ```
  Genau eines von `players`/`buttons` ist gesetzt.
  Antwort: `{ targets: [ids] }` (players) oder `{ button: 'heal' }` (buttons) oder `{ skip: true }`.
  Bei `buttons` wählt man einen Button aus und bestätigt mit `confirmLabel` (wie Hexe-Screenshot).
- `info`: `{ playerId|null, roleId|null, lines: [string], highlight: [ids], button: 'Weiter' }` → `{}`
  (geheim wenn playerId gesetzt, z. B. Seher-Ergebnis; theme 'role')
- `deaths`: `{ deaths: [{ playerId, roleId|null, cause: 'Von den Werwölfen getötet' }], lines: [string], button: 'Weiter' }` → `{}`
  `roleId` null wenn `revealOnDeath` aus. `lines` für Zusatzmeldungen („Der Bär brummt!“, „Niemand ist gestorben.“).
- `discussion`: `{ seconds, button: 'Zur Abstimmung' }` → `{}`
- `gameOver`: `{ winnerTeam: 'dorf'|'werwolf'|'liebespaar'|roleId|'niemand', winnerIds: [ids], log: [string] }`
  (keine Antwort; UI bietet „Neues Spiel“ / „Nochmal mit gleichen Spielern“)

Der Spielverlauf `game.log` (Array von Strings, z. B. „Nacht 1: Die Werwölfe wählen Nick.“) wird intern mitgeschrieben und bei `gameOver` geliefert.

---

## 3. Grafiken: `WW.ART`

Alle Rückgaben sind SVG-**Strings** (`<svg …>…</svg>`), selbst gezeichnet, ohne externe Ressourcen.
```js
WW.ART.role(id) -> svg   // Linien-Icon, viewBox 0 0 100 100, fill="none", stroke="currentColor",
                         // stroke-width 3, stroke-linecap/linejoin round. Wird weiß auf Pink UND pink auf Weiß
                         // (Rollen-Grid) benutzt → nur currentColor verwenden. Für jede Rollen-ID oben + 'unbekannt'.
WW.ART.avatarCount       // Anzahl Avatare (mind. 20)
WW.ART.avatar(i) -> svg  // farbige, flache Figur (Kopf+Schultern), viewBox 0 0 100 100, runder farbiger Hintergrund-Kreis
                         // r=50 inklusive. Vielfalt: Frisuren, Hauttöne, Accessoires, Bärte, Brillen.
WW.ART.scene('night'|'day') -> svg  // Vollbreite Landschaft, viewBox 0 0 400 700, preserveAspectRatio="xMidYMax slice":
                         // night: Sterne, Mond oben, Berge + Hügel unten. day: Sonne, Wolken, Berge, grüne Hügel.
                         // Obere 60 % ruhig lassen (dort steht Text).
WW.ART.icon(name) -> svg // UI-Icons 24x24, currentColor: back, close, plus, minus, group, book, timer, settings,
                         // speaker, speakerOff, crown, heal (Herz, farbig erlaubt), poison (Totenkopf), check, dice, play, pause, reset, skull, oil, fire, flute, eye
```
