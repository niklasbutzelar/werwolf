/* Werwolf – Rollen-Definitionen (WW.ROLES, WW.ROLE_BY_ID) */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  root.WW = root.WW || {};

  function R(id, name, team, group, power, max, groupSize, short, long) {
    return { id: id, name: name, team: team, group: group, short: short, long: long,
      max: max, groupSize: groupSize, power: power };
  }

  var ROLES = [
    // ---------- basis ----------
    R('dorfbewohner', 'Dorfbewohner', 'dorf', 'basis', 1, 99, 1,
      'Ein einfacher Dorfbewohner ohne besondere Fähigkeit.',
      'Der Dorfbewohner hat keine besondere Fähigkeit. Er muss am Tag gut zuhören, Lügen entlarven und mit seiner Stimme helfen, die Werwölfe zu finden. Nachts bekommt er eine kleine Ablenkungsaufgabe, damit niemand an der Dauer seines Zuges erkennt, wer er ist. Das Dorf gewinnt, wenn alle Werwölfe und gefährlichen Einzelgänger tot sind.'),
    R('werwolf', 'Werwolf', 'werwolf', 'basis', -6, 99, 1,
      'Wählt jede Nacht gemeinsam mit den anderen Werwölfen ein Opfer.',
      'Die Werwölfe kennen sich gegenseitig. Jede Nacht stimmt jeder Werwolf reihum für ein Opfer, spätere Wölfe sehen die bisherigen Stimmen. Die Mehrheit entscheidet, bei Gleichstand wird zufällig gewählt. Am Tag tarnen sich die Werwölfe als harmlose Dorfbewohner. Sie gewinnen, wenn sie mindestens so viele sind wie alle übrigen Spieler.'),
    R('seher', 'Seher', 'dorf', 'basis', 7, 1, 1,
      'Sieht jede Nacht die Rolle eines Spielers.',
      'Der Seher wählt jede Nacht einen Spieler und erfährt dessen Rolle. Mit diesem Wissen kann er das Dorf am Tag in die richtige Richtung lenken – sollte sich aber nicht zu früh verraten, sonst wird er schnell zum Ziel der Werwölfe. Achtung: Der Lykanthrop erscheint ihm als Werwolf.'),
    R('hexe', 'Hexe', 'dorf', 'basis', 4, 1, 1,
      'Besitzt je einmal einen Heiltrank und einen Gifttrank.',
      'Die Hexe hat einen Heiltrank und einen Gifttrank, beide nur einmal im Spiel. Der Heiltrank rettet das Opfer der Werwölfe in dieser Nacht, ohne dass die Hexe erfährt, wer es ist. Mit dem Gift kann sie einen beliebigen Spieler töten. Pro Nacht darf sie höchstens einen Trank benutzen.'),
    R('doktor', 'Doktor', 'dorf', 'basis', 4, 1, 1,
      'Beschützt jede Nacht einen Spieler vor dem Angriff der Werwölfe.',
      'Der Doktor wählt jede Nacht einen Spieler, den er beschützt – auch sich selbst. Wird dieser Spieler angegriffen, überlebt er. Er darf aber nicht zweimal hintereinander denselben Spieler beschützen.'),
    R('jaeger', 'Jäger', 'dorf', 'basis', 3, 1, 1,
      'Wenn er stirbt, nimmt er einen Spieler mit in den Tod.',
      'Der Jäger hat keine nächtliche Fähigkeit. Stirbt er jedoch – egal ob nachts oder durch die Abstimmung –, darf er sofort einen Spieler erschießen, der mit ihm stirbt. Ein guter Schuss kann das Spiel entscheiden.'),
    R('amor', 'Amor', 'dorf', 'basis', -1, 1, 1,
      'Verliebt in der ersten Nacht zwei Spieler ineinander.',
      'Amor wählt in der ersten Nacht zwei Spieler (auch sich selbst), die sich unsterblich ineinander verlieben. Stirbt einer der beiden, stirbt der andere sofort aus Liebeskummer. Gehören die Verliebten zu verschiedenen Seiten, gewinnen sie nur gemeinsam, wenn sie als Letzte übrig bleiben.'),

    // ---------- dorf ----------
    R('raecher', 'Rächer', 'dorf', 'dorf', 2, 1, 1,
      'Wählt jede Nacht ein Ziel, das mit ihm stirbt, falls er getötet wird.',
      'Der Rächer bestimmt jede Nacht einen Spieler als sein Ziel. Stirbt der Rächer, egal auf welche Weise, reißt er sein aktuelles Ziel mit in den Tod. Er sollte also immer den Spieler wählen, den er am meisten verdächtigt.'),
    R('seherlehrling', 'Seher-Lehrling', 'dorf', 'dorf', 4, 1, 1,
      'Wird zum Seher, sobald der Seher stirbt.',
      'Der Seher-Lehrling ist zunächst ein einfacher Dorfbewohner. Stirbt der Seher, übernimmt er dessen Gabe und sieht ab dann jede Nacht die Rolle eines Spielers. Er erfährt es in seinem nächsten Zug.'),
    R('pazifist', 'Pazifist', 'dorf', 'dorf', -1, 1, 1,
      'Darf bei der Abstimmung nur „Enthaltung“ wählen.',
      'Der Pazifist gehört zum Dorf, lehnt aber jede Gewalt ab. Bei der Tagesabstimmung darf er nur „Enthaltung“ wählen. Mit Worten kann er dem Dorf aber trotzdem helfen.'),
    R('priester', 'Priester', 'dorf', 'dorf', 3, 1, 1,
      'Kann einmal im Spiel Weihwasser auf einen Spieler werfen.',
      'Einmal pro Spiel darf der Priester nachts Weihwasser auf einen Spieler werfen. Ist dieser ein Werwolf, stirbt er. Ist er es nicht, stirbt der Priester selbst. Er sollte sich also sehr sicher sein.'),
    R('dorfmaedchen', 'Dorfmädchen', 'dorf', 'dorf', 3, 1, 1,
      'Kann nachts blinzeln und die Werwölfe beobachten – riskant!',
      'Das Dorfmädchen darf nachts heimlich blinzeln. Dann sieht es die bisher abgegebenen Stimmen der Werwölfe und erkennt einen Werwolf. Doch mit 25 % Wahrscheinlichkeit wird es dabei erwischt und am Morgen tot aufgefunden.'),
    R('dorfdepp', 'Dorfdepp', 'dorf', 'dorf', 1, 1, 1,
      'Überlebt seine Hinrichtung, verliert aber sein Stimmrecht.',
      'Wird der Dorfdepp vom Dorf hingerichtet, erkennt man im letzten Moment, dass er nur ein harmloser Trottel ist: Er wird aufgedeckt und überlebt. Allerdings darf er ab dann nicht mehr mit abstimmen. Ansonsten ist er ein normaler Dorfbewohner.'),
    R('alte', 'Die Alte', 'dorf', 'dorf', 2, 1, 1,
      'Überlebt den ersten Angriff der Werwölfe.',
      'Die Alte ist zäh: Den ersten Angriff der Werwölfe überlebt sie. Wird sie aber vom Dorf hingerichtet, ist die Schande so groß, dass alle Dorfbewohner mit Sonderrollen ihre Fähigkeiten verlieren. Das Dorf sollte also gut überlegen, bevor es sie verdächtigt.'),
    R('suendenbock', 'Sündenbock', 'dorf', 'dorf', 1, 1, 1,
      'Stirbt bei Gleichstand in der Abstimmung.',
      'Endet die Tagesabstimmung mit einem Gleichstand, wird nicht niemand, sondern der Sündenbock hingerichtet. Er gehört zum Dorf und hat sonst keine Fähigkeit.'),
    R('leibwaechter', 'Leibwächter', 'dorf', 'dorf', 3, 1, 1,
      'Beschützt jede Nacht einen anderen Spieler und stirbt notfalls für ihn.',
      'Der Leibwächter wählt jede Nacht einen anderen Spieler, den er beschützt. Greifen die Werwölfe diesen Spieler an, wirft sich der Leibwächter dazwischen und stirbt an seiner Stelle.'),
    R('baerenfuehrer', 'Bärenführer', 'dorf', 'dorf', 3, 1, 1,
      'Sein Bär brummt morgens, wenn ein Werwolf neben ihm sitzt.',
      'Jeden Morgen schnüffelt der Bär des Bärenführers an seinen beiden lebenden Sitznachbarn. Gehört einer von ihnen zu den Werwölfen, brummt der Bär – das hört das ganze Dorf in der Morgenmeldung.'),
    R('ritter', 'Ritter mit dem rostigen Schwert', 'dorf', 'dorf', 2, 1, 1,
      'Wird er von den Werwölfen getötet, stirbt in der nächsten Nacht ein Werwolf.',
      'Der Ritter trägt ein rostiges Schwert. Wird er von den Werwölfen getötet, verletzt er dabei den nächsten Werwolf zu seiner Linken (in Sitzreihenfolge). Dieser stirbt in der folgenden Nacht an einer Blutvergiftung.'),
    R('fuchs', 'Fuchs', 'dorf', 'dorf', 3, 1, 1,
      'Erschnüffelt nachts, ob unter drei Spielern ein Werwolf ist.',
      'Der Fuchs wählt nachts drei Spieler und erfährt, ob mindestens ein Werwolf unter ihnen ist. Riecht er keinen Werwolf, verliert er seine Fähigkeit für den Rest des Spiels.'),
    R('schwestern', 'Schwestern', 'dorf', 'dorf', 2, 2, 2,
      'Zwei Schwestern, die einander kennen.',
      'Die beiden Schwestern erfahren in der ersten Nacht, wer die andere ist. Sie wissen also sicher, dass sie einander vertrauen können, und können sich am Tag gegenseitig unterstützen.'),
    R('brueder', 'Brüder', 'dorf', 'dorf', 2, 3, 3,
      'Drei Brüder, die einander kennen.',
      'Die drei Brüder erfahren in der ersten Nacht, wer die anderen sind. Sie können sich blind vertrauen und gemeinsam das Dorf anführen.'),
    R('magd', 'Ergebene Magd', 'dorf', 'dorf', 2, 1, 1,
      'Kann die Rolle eines Hingerichteten übernehmen.',
      'Nach einer Hinrichtung wird die Magd gefragt, ob sie die Rolle des Hingerichteten übernehmen möchte. Tut sie es, ist das öffentlich, aber die Rolle des Toten wird nicht verraten – nur die Magd erfährt sie. Sie spielt dann mit dieser Rolle (und deren Seite) weiter.'),
    R('prinz', 'Prinz', 'dorf', 'dorf', 2, 1, 1,
      'Überlebt einmal seine Hinrichtung.',
      'Wird der Prinz vom Dorf hingerichtet, gibt er sich zu erkennen und überlebt. Das klappt nur einmal. Ansonsten ist er ein normaler Dorfbewohner.'),
    R('richter', 'Stotternder Richter', 'dorf', 'dorf', 3, 1, 1,
      'Kann einmal pro Spiel eine zweite Abstimmung anordnen.',
      'Einmal im Spiel darf der Richter nachts festlegen, dass es am nächsten Tag zwei Abstimmungen gibt. Direkt nach der ersten Hinrichtung wird dann noch einmal abgestimmt.'),
    R('lykanthrop', 'Lykanthrop', 'dorf', 'dorf', -1, 1, 1,
      'Ein Dorfbewohner, den der Seher für einen Werwolf hält.',
      'Der Lykanthrop gehört zum Dorf und hat keine Fähigkeit. Doch auf ihm liegt ein Fluch: Der Seher sieht ihn als Werwolf. Er muss das Dorf also überzeugen, dass er unschuldig ist.'),
    R('verfluchter', 'Verfluchter', 'dorf', 'dorf', -3, 1, 1,
      'Wird zum Werwolf, wenn die Werwölfe ihn angreifen.',
      'Der Verfluchte beginnt als Dorfbewohner. Wählen die Werwölfe ihn als Opfer, stirbt er nicht, sondern wird selbst zum Werwolf und spielt ab dann für die Wölfe. Er erfährt es in seinem nächsten Zug.'),

    // ---------- werwolf ----------
    R('wolfsjunges', 'Wolfsjunges', 'werwolf', 'werwolf', -8, 1, 1,
      'Ein Werwolf – stirbt es, töten die Wölfe in der nächsten Nacht zwei Opfer.',
      'Das Wolfsjunge ist ein Werwolf und stimmt nachts mit ab. Stirbt es, sind die anderen Werwölfe so wütend, dass sie in der folgenden Nacht zwei Opfer töten.'),
    R('urwolf', 'Urwolf', 'werwolf', 'werwolf', -9, 1, 1,
      'Ein Werwolf, der einmal im Spiel das Opfer infizieren kann.',
      'Der Urwolf ist ein Werwolf. Einmal pro Spiel kann er entscheiden, das Opfer der Werwölfe nicht zu töten, sondern zu infizieren: Es überlebt und wird heimlich zum Werwolf. Die Entscheidung gilt für das endgültige Opfer der Nacht.'),
    R('grosserwolf', 'Großer böser Wolf', 'werwolf', 'werwolf', -9, 1, 1,
      'Tötet ein zusätzliches Opfer, solange kein Wolf gestorben ist.',
      'Der Große böse Wolf ist ein Werwolf. Solange noch kein Werwolf gestorben ist, darf er jede Nacht zusätzlich zum gemeinsamen Opfer ein eigenes Opfer töten.'),
    R('wolfshund', 'Wolfshund', 'dorf', 'werwolf', -3, 1, 1,
      'Entscheidet in der ersten Nacht, ob er zum Dorf oder zu den Wölfen gehört.',
      'Der Wolfshund entscheidet in der ersten Nacht, auf welcher Seite er steht: Dorf oder Werwölfe. Wählt er die Werwölfe, jagt er ab sofort mit ihnen. Wählt er das Dorf, ist er ein einfacher Dorfbewohner.'),
    R('wildeskind', 'Wildes Kind', 'dorf', 'werwolf', -1, 1, 1,
      'Wählt ein Vorbild – stirbt es, wird das Kind zum Werwolf.',
      'Das Wilde Kind wählt in der ersten Nacht einen anderen Spieler als Vorbild. Solange das Vorbild lebt, gehört das Kind zum Dorf. Stirbt das Vorbild, wird das Kind zum Werwolf und jagt ab dann mit den Wölfen.'),

    // ---------- solo ----------
    R('weisserwolf', 'Weißer Werwolf', 'solo', 'solo', -6, 1, 1,
      'Jagt mit den Werwölfen, will aber als Einziger übrig bleiben.',
      'Der Weiße Werwolf gilt für die Werwölfe als einer von ihnen und stimmt nachts mit ab. Jede zweite Nacht darf er zusätzlich heimlich einen Werwolf töten. Er gewinnt nur, wenn er als Einziger übrig bleibt.'),
    R('pyromane', 'Pyromane', 'solo', 'solo', -5, 1, 1,
      'Übergießt Spieler mit Öl und zündet sie alle auf einmal an.',
      'Der Pyromane übergießt jede Nacht einen Spieler mit Öl – oder er zündet alle bisher Übergossenen auf einmal an, die dann sterben. Er spielt allein und gewinnt, wenn er als Letzter übrig bleibt.'),
    R('rattenfaenger', 'Rattenfänger', 'solo', 'solo', -4, 1, 1,
      'Verzaubert jede Nacht zwei Spieler mit seiner Flöte.',
      'Der Rattenfänger verzaubert jede Nacht zwei Spieler. Die Verzauberten erfahren es und wissen, wer alles verzaubert ist. Er gewinnt sofort allein, sobald alle anderen lebenden Spieler verzaubert sind.'),
    R('serienmoerder', 'Serienmörder', 'solo', 'solo', -6, 1, 1,
      'Tötet jede Nacht einen Spieler und spielt gegen alle.',
      'Der Serienmörder tötet jede Nacht einen Spieler seiner Wahl. Doktor und Leibwächter können sein Opfer beschützen. Er gewinnt, wenn er als Letzter übrig bleibt oder nur noch ein weiterer Spieler lebt.'),
    R('engel', 'Engel', 'solo', 'solo', -2, 1, 1,
      'Gewinnt, wenn er in der ersten Nacht oder bei der ersten Abstimmung stirbt.',
      'Der Engel will so schnell wie möglich in den Himmel. Stirbt er in der ersten Nacht oder wird er bei der ersten Abstimmung hingerichtet, gewinnt er sofort allein. Überlebt er beides, wird er zu einem normalen Dorfbewohner und spielt für das Dorf.'),
    R('gerber', 'Gerber', 'solo', 'solo', -2, 1, 1,
      'Gewinnt, wenn er vom Dorf hingerichtet wird.',
      'Der Gerber ist seines Lebens überdrüssig. Wird er vom Dorf hingerichtet, gewinnt er sofort allein. Stirbt er anders oder überlebt er das Spiel, hat er verloren – er zählt auch nicht zum Dorf.')
  ];

  var BY = {};
  for (var i = 0; i < ROLES.length; i++) BY[ROLES[i].id] = ROLES[i];

  root.WW.ROLES = ROLES;
  root.WW.ROLE_BY_ID = BY;
  if (typeof module !== 'undefined') module.exports = { ROLES: ROLES, ROLE_BY_ID: BY };
})();
