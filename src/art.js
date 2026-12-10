/* Werwolf – Grafiken (WW.ART). Alle Zeichnungen sind eigene, handgeschriebene SVGs. */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  root.WW = root.WW || {};

  var NS = 'xmlns="http://www.w3.org/2000/svg"';

  /* ------------------------------------------------------------------ */
  /* Helfer                                                             */
  /* ------------------------------------------------------------------ */
  function p(d, extra) { return '<path d="' + d + '"' + (extra ? ' ' + extra : '') + '/>'; }
  function c(x, y, r, extra) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '"' + (extra ? ' ' + extra : '') + '/>'; }
  function dot(x, y, r) { return c(x, y, r || 2.5, 'fill="currentColor" stroke="none"'); }
  function e(x, y, rx, ry, extra) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"' + (extra ? ' ' + extra : '') + '/>'; }
  function g(attrs, body) { return '<g ' + attrs + '>' + body + '</g>'; }
  function r1(n) { return Math.round(n * 10) / 10; }

  function lineSvg(body) {
    return '<svg ' + NS + ' viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }

  // Spirale (für das Seher-Auge)
  function spiral(cx, cy, rMax, turns) {
    var steps = Math.round(turns * 24), d = '';
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, a = t * turns * Math.PI * 2, rr = 1 + t * (rMax - 1);
      d += (i ? ' L' : 'M') + r1(cx + Math.cos(a) * rr) + ' ' + r1(cy + Math.sin(a) * rr);
    }
    return d;
  }

  // Wolfskopf im Profil (Blick nach links) – wird mehrfach verwendet
  var WOLF_PROFILE =
    p('M12 48 L32 38 L42 28 L46 10 L58 24 L70 12 L72 32 Q86 44 84 64 L90 90') +   // Stirn, Ohren, Nacken
    p('M12 48 Q11 55 18 56 L30 56') +                                              // Schnauze oben
    p('M18 56 L20 62 Q30 64 38 62 Q46 72 58 76 L54 90') +                          // Unterkiefer, Hals
    p('M26 56 L28 61 L31 56') +                                                    // Reißzahn
    p('M30 56 Q36 54 40 58') +                                                     // Maulwinkel
    p('M41 38 L52 35 L48 42 Z') +                                                  // Auge
    p('M50 18 L54 28 M62 24 L66 18') +                                             // Ohr innen
    p('M72 56 L80 60 M66 66 L76 72 M42 64 L46 70 L50 66') +                        // Fell
    dot(12.5, 47.5, 2.8);

  /* ------------------------------------------------------------------ */
  /* Rollen-Icons                                                       */
  /* ------------------------------------------------------------------ */
  function bust(cx, cy, r, sw) { // Kopf + Schultern
    return c(cx, cy, r) + p('M' + (cx - sw) + ' 94 Q' + (cx - sw) + ' ' + (cy + r + 6) + ' ' + cx + ' ' + (cy + r + 4) +
      ' Q' + (cx + sw) + ' ' + (cy + r + 6) + ' ' + (cx + sw) + ' 94');
  }
  function face(cx, cy, s) { // zwei Augen + Lächeln
    s = s || 1;
    return dot(cx - 5 * s, cy, 2 * s) + dot(cx + 5 * s, cy, 2 * s) +
      p('M' + (cx - 4 * s) + ' ' + (cy + 6 * s) + ' Q' + cx + ' ' + (cy + 9 * s) + ' ' + (cx + 4 * s) + ' ' + (cy + 6 * s));
  }
  function female(cx, top, s) { // weibliche Silhouette mit langem Haar
    var hy = top + 14 * s, r = 11 * s;
    return c(cx, hy, r) +
      p('M' + r1(cx - 13 * s) + ' ' + r1(hy + 2 * s) + ' Q' + r1(cx - 15 * s) + ' ' + r1(hy - 16 * s) + ' ' + cx + ' ' + r1(hy - 15 * s) +
        ' Q' + r1(cx + 15 * s) + ' ' + r1(hy - 16 * s) + ' ' + r1(cx + 13 * s) + ' ' + r1(hy + 2 * s) +
        ' L' + r1(cx + 15 * s) + ' ' + r1(hy + 22 * s)) +
      p('M' + r1(cx - 13 * s) + ' ' + r1(hy + 2 * s) + ' L' + r1(cx - 15 * s) + ' ' + r1(hy + 22 * s)) +
      p('M' + r1(cx - 20 * s) + ' 94 Q' + r1(cx - 20 * s) + ' ' + r1(hy + 18 * s) + ' ' + cx + ' ' + r1(hy + 16 * s) +
        ' Q' + r1(cx + 20 * s) + ' ' + r1(hy + 18 * s) + ' ' + r1(cx + 20 * s) + ' 94') +
      p('M' + r1(cx - 6 * s) + ' ' + r1(hy + 17 * s) + ' Q' + cx + ' ' + r1(hy + 24 * s) + ' ' + r1(cx + 6 * s) + ' ' + r1(hy + 17 * s));
  }
  function male(cx, top, s) { // männliche Silhouette mit kurzem Haar
    var hy = top + 13 * s, r = 11 * s;
    return c(cx, hy, r) +
      p('M' + r1(cx - 11 * s) + ' ' + r1(hy - 1 * s) + ' Q' + r1(cx - 10 * s) + ' ' + r1(hy - 13 * s) + ' ' + cx + ' ' + r1(hy - 12 * s) +
        ' Q' + r1(cx + 11 * s) + ' ' + r1(hy - 13 * s) + ' ' + r1(cx + 11 * s) + ' ' + r1(hy - 1 * s) +
        ' Q' + cx + ' ' + r1(hy - 6 * s) + ' ' + r1(cx - 11 * s) + ' ' + r1(hy - 1 * s)) +
      p('M' + r1(cx - 17 * s) + ' 94 Q' + r1(cx - 17 * s) + ' ' + r1(hy + 16 * s) + ' ' + cx + ' ' + r1(hy + 15 * s) +
        ' Q' + r1(cx + 17 * s) + ' ' + r1(hy + 16 * s) + ' ' + r1(cx + 17 * s) + ' 94') +
      p('M' + r1(cx - 5 * s) + ' ' + r1(hy + 15 * s) + ' L' + cx + ' ' + r1(hy + 21 * s) + ' L' + r1(cx + 5 * s) + ' ' + r1(hy + 15 * s));
  }

  var ROLE = {
    unbekannt:
      c(50, 50, 42) +
      p('M36 38 Q36 20 50 20 Q66 20 66 35 Q66 46 52 52 Q50 54 50 60 L50 64') +
      dot(50, 76, 4),

    dorfbewohner:
      c(40, 44, 13) +
      p('M20 36 Q40 28 60 36') +                                   // Hutkrempe
      p('M28 34 Q30 18 40 18 Q50 18 52 34') +                      // Hutkrone
      p('M30 28 Q40 25 50 28') +                                   // Hutband
      face(40, 44, 0.8) +
      p('M14 94 Q14 66 40 64 Q66 66 66 94') +                      // Schultern
      p('M30 66 L32 94 M50 66 L48 94 M32 80 L48 80') +             // Latzhose
      p('M80 94 L80 30') +                                         // Gabelstiel
      p('M70 12 L70 24 Q70 30 80 30 Q90 30 90 24 L90 12 M80 12 L80 30') + // Zinken
      p('M66 74 Q74 70 80 72'),                                    // Hand am Stiel

    werwolf: WOLF_PROFILE,

    seher:
      p('M8 50 Q50 8 92 50 Q50 92 8 50 Z') +
      c(50, 50, 18) +
      p(spiral(50, 50, 14, 2.6), 'stroke-width="2.5"') +
      p('M50 21 L50 11 M32 25 L27 17 M68 25 L73 17 M17 34 L11 28 M83 34 L89 28') +
      p('M84 74 L84 86 M78 80 L90 80 M14 72 L14 80 M10 76 L18 76', 'stroke-width="2.5"'),

    hexe:
      e(50, 76, 40, 10) +
      p('M28 72 Q36 56 40 38 Q44 18 60 12 Q70 9 76 18 Q66 18 62 28 Q60 50 72 72') +
      p('M31 64 Q50 70 69 64') +
      '<rect x="44" y="60" width="12" height="11" rx="1.5"/>' +
      p('M16 26 L18 32 L24 34 L18 36 L16 42 L14 36 L8 34 L14 32 Z', 'stroke-width="2.5"') +
      p('M84 38 L85 42 L89 43 L85 44 L84 48 L83 44 L79 43 L83 42 Z', 'stroke-width="2"'),

    doktor:
      c(50, 52, 16) +
      p('M32 42 L34 18 L66 18 L68 42 Q50 36 32 42 Z') +
      p('M50 22 L50 34 M44 28 L56 28', 'stroke-width="3.5"') +
      face(50, 53, 0.9) +
      p('M18 94 Q18 74 50 72 Q82 74 82 94') +
      p('M40 73 L50 84 L60 73') +
      p('M36 74 Q30 88 42 90 Q50 90 50 84') + c(62, 86, 4),

    jaeger:
      p('M12 56 Q50 44 88 56 Q50 64 12 56 Z') +
      p('M28 52 Q28 30 50 28 Q72 30 72 52') +
      p('M42 30 L50 37 L58 30') +
      p('M29 46 Q50 40 71 46') +
      p('M68 44 Q84 30 90 12 Q78 22 70 38') +
      p('M10 78 L60 78 M10 74 L10 78 M50 74 L50 78') +             // Lauf
      p('M58 73 L58 83 L72 84 L92 94 L94 84 L72 73 Z') +           // Schaft
      p('M62 83 Q64 90 70 85'),

    amor:
      p('M50 80 C20 60 16 36 32 30 C42 26 50 34 50 42 C50 34 58 26 68 30 C84 36 80 60 50 80 Z') +
      p('M10 88 L86 16') +
      p('M86 16 L74 17 M86 16 L85 28') +
      p('M10 88 L8 78 M10 88 L20 90 M16 82 L14 72 M16 82 L26 84'),

    raecher:
      c(50, 50, 43) +
      c(50, 50, 37, 'stroke-width="2"') +
      p('M30 62 Q30 32 50 32 Q70 32 70 62') +
      p('M27 62 L73 62') +
      p('M50 32 L50 62') +
      p('M50 62 L50 74') +
      p('M32 48 Q18 46 18 26 Q24 38 33 40') +
      p('M68 48 Q82 46 82 26 Q76 38 67 40') +
      dot(38, 57, 2) + dot(62, 57, 2) + dot(50, 10, 2) + dot(50, 90, 2) + dot(10, 50, 2) + dot(90, 50, 2),

    seherlehrling:
      p('M26 30 Q50 6 74 30 Q50 54 26 30 Z') +
      c(50, 30, 9) + dot(50, 30, 3.5) +
      p('M50 84 Q32 76 12 82 L12 58 Q32 52 50 60 Z') +
      p('M50 84 Q68 76 88 82 L88 58 Q68 52 50 60 Z') +
      p('M20 64 Q30 61 42 64 M20 72 Q30 69 42 72 M58 64 Q70 61 80 64 M58 72 Q70 69 80 72', 'stroke-width="2"'),

    pazifist:
      c(50, 50, 38) +
      p('M50 12 L50 88 M50 50 L23 77 M50 50 L77 77'),

    priester:
      bust(38, 36, 13, 26) +
      '<rect x="34" y="53" width="8" height="6" rx="1"/>' +
      p('M38 66 L38 86 M31 73 L45 73') +
      p('M30 26 Q38 20 46 26') +
      p('M78 46 L78 38 L86 38 L86 46 Q94 52 94 62 Q94 72 82 72 Q70 72 70 62 Q70 52 78 46 Z') +
      p('M76 38 L88 38') +
      p('M82 52 L82 64 M77 58 L87 58', 'stroke-width="2.5"') +
      p('M82 14 Q77 22 82 26 Q87 22 82 14 Z', 'stroke-width="2.5"'),

    dorfmaedchen:
      p('M62 8 L62 92') +
      p('M70 8 Q66 30 70 50 Q74 70 70 92 M80 8 Q76 30 80 50 Q84 70 80 92 M90 8 Q86 30 90 50 Q94 70 90 92', 'stroke-width="2.5"') +
      p('M62 28 A22 22 0 0 0 62 72') +
      p('M62 24 Q36 20 36 48') +
      p('M40 54 Q30 62 36 70 Q42 76 34 84 Q30 88 34 92') +
      p('M37 62 L42 64 M36 74 L41 76') +
      dot(52, 46, 3) + p('M47 40 Q52 37 57 40') +
      p('M58 58 Q55 62 60 62') +
      p('M64 60 Q70 60 70 64 Q70 68 64 68 M64 68 Q70 68 70 72 Q70 76 64 76'),

    dorfdepp:
      p('M24 64 Q50 72 76 64 L76 56 Q50 64 24 56 Z') +
      p('M24 56 Q20 34 8 28 Q28 26 40 52') +
      p('M40 52 Q44 26 50 10 Q56 26 60 52') +
      p('M60 52 Q72 26 92 28 Q80 34 76 56') +
      c(8, 32, 4) + c(50, 8, 4) + c(92, 32, 4) +
      p('M32 70 Q50 100 68 70') +
      dot(42, 78, 2) + dot(58, 78, 2) + p('M43 86 Q50 91 57 86'),

    alte:
      c(42, 24, 11) + c(31, 17, 5) +
      p('M53 22 L57 27 L53 28') +                                  // Nase
      p('M46 22 L50 22', 'stroke-width="2"') +
      p('M36 35 Q22 46 24 66') +                                   // krummer Rücken
      p('M48 35 Q52 44 50 56') +
      p('M24 66 L18 92 L60 92 L50 56') +                           // Rock
      p('M46 42 Q56 50 66 50') +                                   // Arm
      p('M68 46 L68 92 M68 46 Q68 38 74 38 Q80 38 80 44') +        // Stock
      p('M30 76 L52 76', 'stroke-width="2"'),

    suendenbock:
      p('M36 40 Q36 30 50 30 Q64 30 64 40 L60 64 Q56 76 50 76 Q44 76 40 64 Z') +
      p('M42 32 Q34 12 18 12 Q30 18 36 34') +
      p('M58 32 Q66 12 82 12 Q70 18 64 34') +
      p('M36 42 Q22 40 12 48 Q24 54 38 50') +
      p('M64 42 Q78 40 88 48 Q76 54 62 50') +
      p('M40 46 L46 47 M54 47 L60 46') +
      dot(46, 68, 1.8) + dot(54, 68, 1.8) +
      p('M44 76 Q46 88 50 94 Q54 88 56 76'),

    leibwaechter:
      p('M50 8 L86 20 Q86 66 50 92 Q14 66 14 20 Z') +
      p('M50 16 L78 26 Q78 62 50 83 Q22 62 22 26 Z', 'stroke-width="2"') +
      c(50, 40, 8) +
      p('M35 66 Q35 52 50 52 Q65 52 65 66'),

    baerenfuehrer:
      c(27, 30, 10) + c(73, 30, 10) + c(27, 30, 4) + c(73, 30, 4) +
      p('M32 22 Q50 14 68 22 Q82 34 80 54 Q78 80 50 82 Q22 80 20 54 Q18 34 32 22') +
      e(50, 62, 14, 11) +
      p('M45 56 Q50 53 55 56 Q53 61 50 61 Q47 61 45 56 Z', 'fill="currentColor"') +
      p('M50 61 L50 66 M44 68 Q50 72 56 68') +
      dot(38, 46, 3) + dot(62, 46, 3) +
      p('M28 86 Q50 96 72 86') + c(50, 92, 3),

    ritter:
      p('M18 80 L18 36 Q18 14 40 14 Q62 14 62 36 L62 80 Z') +
      p('M24 40 L56 40 M24 47 L56 47') +
      p('M40 52 L40 76') +
      dot(30, 60, 1.8) + dot(30, 68, 1.8) + dot(50, 60, 1.8) + dot(50, 68, 1.8) +
      p('M40 14 Q46 4 58 6') +
      p('M77 18 L80 8 L83 18') +
      p('M77 18 L77 68 M83 18 L83 30 L81 34 L83 38 L83 50 L81 54 L83 58 L83 68') +
      p('M70 68 L90 68 M80 68 L80 84') + c(80, 89, 4) +
      dot(79, 44, 1.5) + dot(80, 28, 1.3),

    fuchs:
      p('M50 84 L32 64 L14 56 L22 44 L20 12 L40 32 L60 32 L80 12 L78 44 L86 56 L68 64 Z') +
      p('M26 22 L30 38 M74 22 L70 38', 'stroke-width="2.5"') +
      p('M32 64 Q42 56 50 66 Q58 56 68 64') +
      p('M32 46 L42 49 M68 46 L58 49') +
      dot(50, 81, 3) +
      p('M22 44 L30 50 M78 44 L70 50', 'stroke-width="2"'),

    schwestern: female(28, 22, 1) + female(72, 22, 1),

    brueder: male(20, 34, 0.78) + male(80, 34, 0.78) + male(50, 20, 0.95),

    magd:
      p('M30 52 Q26 22 50 22 Q74 22 70 52') +
      p('M30 52 Q26 48 28 44 Q24 40 28 36 Q26 30 32 28 Q32 22 38 22 Q42 16 50 18 Q58 16 62 22 Q68 22 68 28 Q74 30 72 36 Q76 40 72 44 Q74 48 70 52') +
      c(50, 50, 14) +
      face(50, 50, 0.8) +
      p('M38 60 Q50 68 62 60') +
      p('M50 64 L44 70 L44 64 M50 64 L56 70 L56 64') +
      p('M16 94 Q16 74 50 72 Q84 74 84 94') +
      p('M38 76 L38 94 M62 76 L62 94 M38 82 L62 82'),

    prinz:
      p('M18 70 L12 30 L34 48 L50 18 L66 48 L88 30 L82 70 Z') +
      p('M18 70 L82 70 L82 84 L18 84 Z') +
      c(12, 26, 4) + c(50, 14, 4) + c(88, 26, 4) +
      p('M50 72 L55 77 L50 82 L45 77 Z') + dot(32, 77, 2.5) + dot(68, 77, 2.5),

    richter:
      g('transform="rotate(-35 44 34)"',
        '<rect x="22" y="22" width="44" height="22" rx="4"/>' +
        p('M30 22 L30 44 M58 22 L58 44') +
        p('M44 44 L44 86')) +
      p('M24 88 L76 88 L72 78 L28 78 Z') +
      p('M70 50 L78 44 M74 58 L84 56 M66 42 L68 34', 'stroke-width="2.5"'),

    lykanthrop:
      g('stroke-dasharray="5 6" stroke-width="2.5"',
        p('M58 40 L62 10 L72 24 L82 12 L84 32 L97 42 Q98 50 90 51 L80 53 Q76 66 88 94') +
        p('M58 40 Q54 52 60 62') + p('M70 34 L78 32 L75 37 Z')) +
      bust(36, 46, 14, 26) +
      face(36, 46, 0.9),

    verfluchter:
      bust(46, 46, 16, 28) +
      dot(40, 48, 2) + dot(52, 48, 2) +
      p('M40 58 Q46 54 52 58') +
      p('M43 33 A5 5 0 1 0 50 38 A4 4 0 0 1 43 33 Z', 'stroke-width="2"') +
      p('M78 10 A14 14 0 1 0 92 30 A11 11 0 0 1 78 10 Z') +
      p('M24 30 Q18 24 22 18 M70 46 Q78 48 80 56', 'stroke-width="2"'),

    wolfsjunges:
      p('M24 58 Q24 32 50 32 Q76 32 76 58 Q76 82 50 84 Q24 82 24 58 Z') +
      p('M30 40 L22 14 L44 32 M70 40 L78 14 L56 32') +
      p('M28 24 L34 34 M72 24 L66 34', 'stroke-width="2"') +
      c(39, 52, 5) + c(61, 52, 5) + dot(40, 53, 2.5) + dot(62, 53, 2.5) +
      p('M42 66 Q50 60 58 66 Q56 74 50 74 Q44 74 42 66') +
      dot(50, 65, 2.5) +
      p('M24 60 L14 64 L24 68 M76 60 L86 64 L76 68'),

    urwolf:
      g('transform="translate(-2 4) scale(0.92)"', WOLF_PROFILE) +
      p('M40 26 L48 42 M44 24 L52 40', 'stroke-width="2"') +    // Narben
      p('M26 70 Q20 80 26 84 Q32 80 26 70 Z') +                // Tropfen
      p('M14 82 Q12 88 14 90 Q16 88 14 82 Z', 'stroke-width="2"'),

    grosserwolf:
      p('M30 62 Q20 56 16 44 L14 30 L22 6 L40 22 L60 22 L78 6 L86 30 L84 44 Q80 56 70 62') +
      p('M30 62 L70 62') +
      p('M34 62 L38 72 L42 62 M58 62 L62 72 L66 62') +
      p('M30 62 Q34 92 50 92 Q66 92 70 62') +
      p('M40 86 L42 78 L45 87 M55 87 L58 78 L60 86', 'stroke-width="2.5"') +
      p('M28 34 L42 40 L36 44 Z M72 34 L58 40 L64 44 Z') +
      p('M45 50 Q50 47 55 50 Q53 55 50 55 Q47 55 45 50 Z', 'fill="currentColor"') +
      p('M22 14 L30 24 M78 14 L70 24', 'stroke-width="2"'),

    wolfshund:
      p('M30 30 L24 8 L42 22') +                                  // spitzes Ohr
      p('M60 22 Q80 16 84 26 Q86 40 76 50') +                     // Schlappohr
      p('M30 30 Q20 44 26 60 Q32 72 50 74 Q68 72 72 58 Q74 44 70 32 Q60 20 42 22') +
      p('M40 58 Q50 52 60 58 Q58 66 50 66 Q42 66 40 58') +
      dot(50, 57, 3) +
      dot(39, 44, 3) + dot(61, 44, 3) +
      p('M26 74 Q50 88 74 74 L74 82 Q50 96 26 82 Z') +
      c(50, 92, 4) +
      p('M34 80 L34 82 M66 80 L66 82', 'stroke-width="2.5"'),

    wildeskind:
      c(50, 56, 20) +
      p('M32 48 Q36 40 42 44 Q46 36 52 42 Q58 36 62 44 Q66 40 68 48', 'stroke-width="2.5"') +
      face(50, 58, 0.9) +
      dot(40, 64, 1.2) + dot(60, 64, 1.2) +
      p('M28 96 Q28 80 50 78') + p('M72 96 Q72 80 50 78') +
      // Blätterkrone
      p('M30 36 Q20 28 22 16 Q32 22 30 36 Z') +
      p('M40 32 Q34 20 40 10 Q46 20 40 32 Z') +
      p('M60 32 Q54 20 60 10 Q66 20 60 32 Z') +
      p('M70 36 Q68 22 78 16 Q80 28 70 36 Z') +
      p('M50 30 Q46 20 50 12 Q54 20 50 30 Z') +
      p('M26 40 Q50 28 74 40'),

    weisserwolf:
      e(58, 10, 16, 4.5) +
      g('transform="translate(4 12) scale(0.86)"', WOLF_PROFILE) +
      p('M60 46 L62 51 L67 52 L63 55 L64 60 L60 57 L56 60 L57 55 L53 52 L58 51 Z', 'stroke-width="2"'),

    pyromane:
      p('M50 6 Q72 22 66 38 Q62 46 50 46 Q38 46 34 38 Q30 26 42 16 Q42 28 48 30 Q46 18 50 6 Z') +
      p('M50 44 Q42 40 46 32 Q50 36 52 30 Q58 38 50 44', 'stroke-width="2.5"') +
      p('M34 46 L66 46 L60 58 L40 58 Z') +
      p('M42 58 L46 94 L54 94 L58 58') +
      p('M44 68 L56 74 M45 78 L55 84', 'stroke-width="2.5"') +
      dot(24, 22, 1.8) + dot(78, 14, 1.8) + dot(80, 30, 1.4),

    rattenfaenger:
      g('transform="rotate(-28 42 30)"',
        '<rect x="6" y="24" width="72" height="11" rx="5.5"/>' +
        dot(34, 29.5, 2.2) + dot(44, 29.5, 2.2) + dot(54, 29.5, 2.2) + dot(64, 29.5, 2.2) +
        p('M16 24 L16 35')) +
      p('M80 12 L80 30 M80 12 L90 15', 'stroke-width="2.5"') + dot(77, 30, 3.5) +
      p('M34 84 Q36 64 56 64 Q72 64 78 76 L90 80 L78 84 Q64 90 46 88 Q36 88 34 84 Z') +
      c(64, 62, 5) +
      dot(76, 74, 2) +
      p('M34 84 Q16 88 14 76 Q12 66 22 66') +
      p('M84 80 L94 76 M84 80 L94 84', 'stroke-width="2"') +
      p('M48 88 L46 94 M62 88 L62 94', 'stroke-width="2.5"'),

    serienmoerder:
      p('M18 22 Q50 6 82 22 Q84 46 66 52 Q58 54 50 46 Q42 54 34 52 Q16 46 18 22 Z') +
      p('M28 28 L42 32 L38 40 Q30 40 28 28 Z M72 28 L58 32 L62 40 Q70 40 72 28 Z') +
      p('M50 16 L50 38', 'stroke-width="2"') +
      p('M12 74 L56 66 L56 82 Q34 82 12 74 Z') +
      p('M56 62 L56 86') +
      p('M56 70 L86 70 Q92 74 86 78 L56 78') +
      dot(66, 74, 1.6) + dot(76, 74, 1.6) +
      p('M30 82 Q26 90 30 92 Q34 90 30 82 Z', 'fill="currentColor"'),

    engel:
      e(50, 12, 14, 4.5) +
      c(50, 30, 9) +
      p('M40 44 L30 92 L70 92 L60 44 Q50 40 40 44 Z') +
      p('M40 48 Q20 26 6 34 Q14 44 10 54 Q20 56 18 66 Q30 62 38 58') +
      p('M60 48 Q80 26 94 34 Q86 44 90 54 Q80 56 82 66 Q70 62 62 58') +
      p('M16 42 Q26 44 34 50 M20 56 Q28 56 36 56 M84 42 Q74 44 66 50 M80 56 Q72 56 64 56', 'stroke-width="2"'),

    gerber:
      // Narr: Narrenstab mit Schellenkappen-Kopf
      p('M50 52 L50 94') + p('M42 94 L58 94') +
      c(50, 42, 11) +
      p('M44 40 Q46 38 48 40 M52 40 Q54 38 56 40') + p('M45 46 Q50 50 55 46') +
      p('M39 36 Q30 18 14 20 Q26 26 32 36') +
      p('M43 32 Q50 10 50 6 Q54 18 57 32') +
      p('M61 36 Q70 18 86 20 Q74 26 68 36') +
      c(14, 20, 4) + c(50, 6, 4) + c(86, 20, 4) +
      p('M38 56 Q50 62 62 56 L58 64 Q50 68 42 64 Z'),

    kopfgeld:
      // Kopfgeldjäger: Steckbrief mit Fadenkreuz
      p('M22 10 L78 10 L78 90 L22 90 Z') +
      p('M30 20 L70 20', 'stroke-width="2"') +
      c(50, 52, 20) + c(50, 52, 8) +
      p('M50 26 L50 38 M50 66 L50 78 M24 52 L36 52 M64 52 L76 52') +
      p('M32 84 L68 84', 'stroke-width="2"') +
      dot(28, 14, 2) + dot(72, 14, 2)
  };

  function role(id) {
    return lineSvg(ROLE.hasOwnProperty(id) ? ROLE[id] : ROLE.unbekannt);
  }

  /* ------------------------------------------------------------------ */
  /* Avatare                                                            */
  /* ------------------------------------------------------------------ */
  var SKIN = ['#f7d7c0', '#f1c39e', '#e0a878', '#c68a5c', '#9a6440', '#6e4428'];
  var HAIR = { black: '#2b2230', brown: '#6b3f22', blond: '#f0c35a', red: '#c4512a', grey: '#b9b9c4',
    pink: '#ef7fb0', blue: '#4a6fd8', auburn: '#8e3b2c', white: '#ececf2', purple: '#7a4fc0' };

  // Avatar-Definitionen: [bg, skin, hairStyle, hairColor, shirt, accessories]
  var AV = [
    ['#7fc8f8', 2, 'short', 'brown', '#e9527e', ''],
    ['#ffc857', 0, 'long', 'red', '#3f51b5', 'earrings'],
    ['#b39ddb', 4, 'afro', 'black', '#ffb74d', ''],
    ['#a5d6a7', 1, 'bun', 'blond', '#5c6bc0', 'glasses'],
    ['#f48fb1', 3, 'bald', 'black', '#26a69a', 'beard'],
    ['#80deea', 5, 'twobuns', 'black', '#ef5350', 'earrings'],
    ['#ffab91', 0, 'spiky', 'blond', '#42a5f5', ''],
    ['#ce93d8', 2, 'bob', 'purple', '#ffd54f', 'glasses'],
    ['#9fa8da', 1, 'short', 'grey', '#8d6e63', 'beard glasses'],
    ['#fff59d', 3, 'pony', 'auburn', '#7e57c2', ''],
    ['#81c784', 4, 'beanie', 'black', '#ff7043', 'mustache'],
    ['#f8bbd0', 0, 'long', 'blond', '#26c6da', 'flower'],
    ['#90caf9', 5, 'mohawk', 'pink', '#66bb6a', 'earrings'],
    ['#ffcc80', 1, 'curly', 'brown', '#ab47bc', ''],
    ['#b2dfdb', 2, 'cap', 'black', '#ec407a', ''],
    ['#e1bee7', 0, 'bun', 'white', '#5d4037', 'glasses earrings'],
    ['#ffe082', 3, 'short', 'black', '#1e88e5', 'beard'],
    ['#c5e1a5', 4, 'long', 'black', '#f06292', 'headband'],
    ['#ef9a9a', 1, 'bob', 'blond', '#3949ab', ''],
    ['#80cbc4', 5, 'bald', 'grey', '#fdd835', 'glasses mustache'],
    ['#ffd180', 0, 'curly', 'red', '#00897b', 'glasses'],
    ['#9fa8da', 2, 'pony', 'blue', '#ff8a65', 'earrings'],
    ['#a5d6a7', 3, 'spiky', 'brown', '#7986cb', 'beard'],
    ['#f48fb1', 4, 'twobuns', 'pink', '#4db6ac', 'glasses'],
    ['#b39ddb', 1, 'hat', 'brown', '#8bc34a', 'mustache']
  ];

  function shade(hex, amt) { // amt -1..1 (dunkler/heller)
    var n = parseInt(hex.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255];
    for (var i = 0; i < 3; i++) {
      rgb[i] = Math.round(amt < 0 ? rgb[i] * (1 + amt) : rgb[i] + (255 - rgb[i]) * amt);
    }
    return '#' + ((1 << 24) + (rgb[0] << 16) + (rgb[1] << 8) + rgb[2]).toString(16).slice(1);
  }

  function buildAvatar(def) {
    var bg = def[0], skin = SKIN[def[1]], style = def[2], hair = HAIR[def[3]], shirt = def[4],
      acc = ' ' + def[5] + ' ', ink = '#2a2238', skinDark = shade(skin, -0.15), hairDark = shade(hair, -0.2);
    var back = '', front = '', extra = '';
    function f(d, fill) { return '<path d="' + d + '" fill="' + fill + '"/>'; }
    function fc(x, y, r, fill) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>'; }

    // Haare hinter dem Kopf
    if (style === 'long') back = f('M30 42 Q28 17 50 17 Q72 17 70 42 L73 76 Q62 80 50 76 Q38 80 27 76 Z', hair);
    if (style === 'bob') back = f('M29 46 Q27 17 50 17 Q73 17 71 46 L72 60 Q66 62 60 58 L40 58 Q34 62 28 60 Z', hair);
    if (style === 'afro') back = fc(50, 36, 27, hair) + fc(28, 46, 10, hair) + fc(72, 46, 10, hair);
    if (style === 'curly') back = fc(34, 30, 9, hair) + fc(66, 30, 9, hair) + fc(31, 42, 7, hair) + fc(69, 42, 7, hair);
    if (style === 'bun') back = fc(50, 14, 9, hair) + fc(50, 14, 4, hairDark);
    if (style === 'twobuns') back = fc(31, 22, 9, hair) + fc(69, 22, 9, hair);
    if (style === 'pony') back = f('M66 30 Q84 34 80 56 Q78 66 72 70 Q76 54 66 42 Z', hair);

    // Haare vorne
    var cap = 'M32 40 Q31 21 50 20 Q69 21 68 40 Q64 30 50 30 Q38 30 32 40 Z';
    if (style === 'short' || style === 'pony' || style === 'bun' || style === 'twobuns') front = f(cap, hair);
    if (style === 'long') front = f('M32 44 Q32 21 50 21 Q68 21 68 44 Q64 30 52 30 Q44 34 32 44 Z', hair);
    if (style === 'bob') front = f('M32 40 Q32 21 50 21 Q68 21 68 40 L68 36 Q50 34 32 36 Z', hair);
    if (style === 'curly') front = fc(38, 26, 8, hair) + fc(50, 22, 9, hair) + fc(62, 26, 8, hair) + fc(44, 30, 5, hair) + fc(57, 30, 5, hair);
    if (style === 'afro') front = f('M33 38 Q38 26 50 27 Q62 26 67 38 Q60 32 50 33 Q40 32 33 38 Z', hairDark);
    if (style === 'spiky') front = f('M32 40 L30 26 L37 30 L38 18 L45 26 L50 14 L55 26 L62 18 L63 30 L70 26 L68 40 Q60 31 50 31 Q40 31 32 40 Z', hair);
    if (style === 'mohawk') front = f('M44 32 L42 12 Q50 4 58 12 L56 32 Q50 30 44 32 Z', hair) + f('M34 38 Q36 30 44 31 M56 31 Q64 30 66 38', 'none');
    if (style === 'bald') front = f('M33 46 Q32 38 35 36 L36 46 Z M67 46 Q68 38 65 36 L64 46 Z', hair);
    if (style === 'beanie') front = f('M31 38 Q31 16 50 16 Q69 16 69 38 Z', shade(shirt, -0.25)) +
      '<rect x="29" y="34" width="42" height="8" rx="4" fill="' + shade(shirt, -0.4) + '"/>' + fc(50, 15, 5, '#ffffff');
    if (style === 'cap') front = f(cap, hair) + f('M32 36 Q32 18 50 18 Q68 18 68 36 Z', '#3f51b5') +
      f('M50 34 L80 36 Q82 40 76 40 L50 38 Z', '#303f9f') + fc(50, 19, 2, '#ffffff');
    if (style === 'hat') front = f(cap, hair) + '<ellipse cx="50" cy="32" rx="28" ry="5" fill="#5d4037"/>' +
      f('M36 32 L38 14 Q50 10 62 14 L64 32 Z', '#795548') + '<rect x="37" y="25" width="26" height="4" fill="#e9527e"/>';

    // Accessoires
    if (acc.indexOf(' beard ') >= 0) extra += f('M33 44 Q34 66 50 68 Q66 66 67 44 Q64 54 58 54 Q50 50 42 54 Q36 54 33 44 Z', hair === HAIR.grey ? HAIR.grey : hairDark);
    if (acc.indexOf(' mustache ') >= 0) extra += f('M41 53 Q46 49 50 51 Q54 49 59 53 Q54 55 50 53 Q46 55 41 53 Z', hairDark);
    if (acc.indexOf(' glasses ') >= 0) extra += '<g fill="none" stroke="' + ink + '" stroke-width="1.8"><circle cx="42.5" cy="43" r="6"/><circle cx="57.5" cy="43" r="6"/><path d="M48.5 43 L51.5 43 M36.5 42 L33 41 M63.5 42 L67 41"/></g>';
    if (acc.indexOf(' earrings ') >= 0) extra += fc(32.5, 51, 2.3, '#ffd54f') + fc(67.5, 51, 2.3, '#ffd54f');
    if (acc.indexOf(' flower ') >= 0) extra += fc(64, 24, 3.2, '#ff80ab') + fc(69, 26, 3.2, '#ff80ab') + fc(67, 21, 3.2, '#ff80ab') + fc(66.5, 24, 2, '#ffeb3b');
    if (acc.indexOf(' headband ') >= 0) extra += f('M32 34 Q50 24 68 34 L68 38 Q50 28 32 38 Z', '#ffeb3b');

    var smile = acc.indexOf(' mustache ') >= 0 ? 'M45 56 Q50 59 55 56' : 'M44 52 Q50 57.5 56 52';
    return '<svg ' + NS + ' viewBox="0 0 100 100">' +
      '<circle cx="50" cy="50" r="50" fill="' + bg + '"/>' +
      '<circle cx="50" cy="50" r="50" fill="#ffffff" opacity="0.12" transform="translate(-14 -14)"/>' +
      back +
      // Körper
      '<path d="M12 82.5 Q15 68 50 66 Q85 68 88 82.5 A50 50 0 0 1 12 82.5 Z" fill="' + shirt + '"/>' +
      '<path d="M66 67 Q85 69 88 82.5 A50 50 0 0 1 74 94 Q76 78 66 67 Z" fill="' + shade(shirt, -0.15) + '"/>' +
      '<rect x="43" y="54" width="14" height="14" fill="' + skinDark + '"/>' +
      '<path d="M42 66 Q50 74 58 66 Z" fill="' + skinDark + '"/>' +
      '<path d="M40 67 L50 76 L60 67" fill="none" stroke="' + shade(shirt, 0.35) + '" stroke-width="2.5" stroke-linejoin="round"/>' +
      // Kopf
      fc(32.5, 45, 4.5, skinDark) + fc(67.5, 45, 4.5, skinDark) +
      '<ellipse cx="50" cy="42" rx="17.5" ry="19.5" fill="' + skin + '"/>' +
      fc(41, 50, 3.5, '#ff8a80" opacity="0.35') + fc(59, 50, 3.5, '#ff8a80" opacity="0.35') +
      fc(43, 44, 2.2, ink) + fc(57, 44, 2.2, ink) + fc(43.7, 43.2, 0.7, '#ffffff') + fc(57.7, 43.2, 0.7, '#ffffff') +
      '<path d="' + smile + '" fill="none" stroke="' + ink + '" stroke-width="2" stroke-linecap="round"/>' +
      front + extra +
      '</svg>';
  }

  var AVATARS = AV.map(buildAvatar);
  function avatar(i) {
    i = Math.floor(Number(i) || 0);
    var n = AVATARS.length;
    return AVATARS[((i % n) + n) % n];
  }

  /* ------------------------------------------------------------------ */
  /* Szenen                                                             */
  /* ------------------------------------------------------------------ */
  function rng(seed) {
    var s = seed;
    return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  }

  // Bergkette: Gipfel [x, y], Basis-y; liefert dunkle Fläche + helle Licht-Flanken
  function range(peaks, base, dark, light, snow) {
    var d = 'M-20 ' + base, i, out;
    for (i = 0; i < peaks.length; i++) d += ' L' + peaks[i][0] + ' ' + peaks[i][1];
    d += ' L420 ' + base + ' L420 700 L-20 700 Z';
    out = '<path d="' + d + '" fill="' + dark + '"/>';
    for (i = 0; i < peaks.length; i++) {
      var pk = peaks[i], prev = peaks[i - 1] || [-20, base], h = base - pk[1];
      if (h < 25) continue;
      // Lichtflanke links des Gipfels mit Grat zur Mitte
      var lx = prev[0] + (pk[0] - prev[0]) * 0.15, ly = prev[1] + (pk[1] - prev[1]) * 0.15;
      out += '<path d="M' + pk[0] + ' ' + pk[1] + ' L' + r1(lx) + ' ' + r1(Math.max(ly, pk[1] + h * 0.85)) +
        ' L' + (pk[0] - h * 0.12) + ' ' + r1(pk[1] + h * 0.55) + ' L' + (pk[0] + 2) + ' ' + r1(pk[1] + h * 0.35) + ' Z" fill="' + light + '"/>';
      if (snow && h > 70) {
        out += '<path d="M' + pk[0] + ' ' + pk[1] + ' L' + r1(pk[0] - h * 0.22) + ' ' + r1(pk[1] + h * 0.24) +
          ' L' + r1(pk[0] - h * 0.08) + ' ' + r1(pk[1] + h * 0.2) + ' L' + pk[0] + ' ' + r1(pk[1] + h * 0.27) +
          ' L' + r1(pk[0] + h * 0.08) + ' ' + r1(pk[1] + h * 0.19) + ' L' + r1(pk[0] + h * 0.2) + ' ' + r1(pk[1] + h * 0.22) + ' Z" fill="' + snow + '"/>';
      }
    }
    return out;
  }
  function tree(x, y, h, fill) {
    var w = h * 0.36;
    return '<path d="M' + x + ' ' + (y - h) + ' L' + r1(x + w) + ' ' + y + ' L' + r1(x - w) + ' ' + y + ' Z" fill="' + fill + '"/>' +
      '<path d="M' + x + ' ' + r1(y - h * 1.15) + ' L' + r1(x + w * 0.75) + ' ' + r1(y - h * 0.45) + ' L' + r1(x - w * 0.75) + ' ' + r1(y - h * 0.45) + ' Z" fill="' + fill + '"/>';
  }
  function landscape(col) {
    var s = '';
    s += range([[20, 520], [70, 470], [120, 505], [175, 455], [235, 500], [290, 462], [350, 498], [400, 470]], 560, col.m1, col.m1l, col.snow);
    s += range([[-10, 540], [40, 505], [100, 545], [150, 512], [210, 552], [265, 520], [320, 548], [370, 515], [420, 540]], 590, col.m2, col.m2l, null);
    s += '<path d="M-20 600 Q60 560 140 585 Q220 610 300 575 Q360 555 420 580 L420 700 L-20 700 Z" fill="' + col.h1 + '"/>';
    s += '<path d="M-20 600 Q60 560 140 585 Q100 580 60 588 Q20 596 -20 610 Z" fill="' + col.h1l + '"/>';
    s += '<path d="M220 600 Q300 575 360 555 Q330 575 300 585 Q260 598 220 600 Z" fill="' + col.h1l + '"/>';
    s += tree(40, 590, 26, col.tree) + tree(62, 596, 20, col.tree) + tree(330, 576, 24, col.tree) + tree(352, 572, 30, col.tree) + tree(376, 578, 22, col.tree);
    s += '<path d="M-20 640 Q80 605 190 630 Q290 652 420 615 L420 700 L-20 700 Z" fill="' + col.h2 + '"/>';
    s += '<path d="M-20 640 Q80 605 190 630 Q120 622 70 628 Q20 634 -20 652 Z" fill="' + col.h2l + '"/>';
    s += tree(250, 640, 28, col.tree2) + tree(274, 644, 20, col.tree2) + tree(150, 628, 18, col.tree2);
    s += '<path d="M-20 680 Q120 645 260 670 Q340 682 420 660 L420 700 L-20 700 Z" fill="' + col.h3 + '"/>';
    return s;
  }

  function sceneNight() {
    var R = rng(7), stars = '', i, x, y, rr;
    for (i = 0; i < 70; i++) {
      x = r1(R() * 400); y = r1(R() * 470);
      if (y > 240 && R() < 0.65) continue; // Mitte ruhig halten
      rr = r1(0.6 + R() * 1.4);
      stars += '<circle cx="' + x + '" cy="' + y + '" r="' + rr + '" fill="#ffffff" opacity="' + r1(0.35 + R() * 0.6) + '"/>';
    }
    var sparkle = [[60, 80, 6], [140, 170, 4.5], [215, 60, 5], [365, 220, 4], [30, 220, 3.5], [250, 150, 3.5]];
    for (i = 0; i < sparkle.length; i++) {
      var sx = sparkle[i][0], sy = sparkle[i][1], k = sparkle[i][2];
      stars += '<path d="M' + sx + ' ' + (sy - k) + ' Q' + sx + ' ' + sy + ' ' + (sx + k) + ' ' + sy + ' Q' + sx + ' ' + sy + ' ' + sx + ' ' + (sy + k) +
        ' Q' + sx + ' ' + sy + ' ' + (sx - k) + ' ' + sy + ' Q' + sx + ' ' + sy + ' ' + sx + ' ' + (sy - k) + ' Z" fill="#fff8d8"/>';
    }
    var moon =
      '<circle cx="300" cy="110" r="78" fill="url(#wwNightGlow)"/>' +
      '<circle cx="300" cy="110" r="42" fill="#f4efd4"/>' +
      '<path d="M300 68 A42 42 0 0 1 300 152 A48 48 0 0 0 300 68 Z" fill="#ded6b2"/>' +
      '<circle cx="284" cy="96" r="9" fill="#e2dab8"/><circle cx="284" cy="96" r="9" fill="none" stroke="#cfc6a0" stroke-width="1.5"/>' +
      '<circle cx="312" cy="126" r="12" fill="#e2dab8"/><circle cx="312" cy="126" r="12" fill="none" stroke="#cfc6a0" stroke-width="1.5"/>' +
      '<circle cx="318" cy="88" r="5" fill="#e2dab8"/><circle cx="286" cy="128" r="4" fill="#e2dab8"/><circle cx="300" cy="104" r="3" fill="#e2dab8"/>';
    var col = { m1: '#33426f', m1l: '#4a5a8c', m2: '#26345c', m2l: '#344573', snow: '#8a98c4',
      h1: '#1c3a35', h1l: '#24493f', h2: '#142c28', h2l: '#1b3a33', h3: '#0c1d1b', tree: '#11292a', tree2: '#0d211f' };
    return '<svg ' + NS + ' viewBox="0 0 400 700" preserveAspectRatio="xMidYMax slice" width="100%" height="100%">' +
      '<defs><linearGradient id="wwNightSky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#0a1238"/><stop offset="0.55" stop-color="#1c2a63"/><stop offset="1" stop-color="#3a4a88"/></linearGradient>' +
      '<radialGradient id="wwNightGlow"><stop offset="0.5" stop-color="#fff6d0" stop-opacity="0.25"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="-200" y="-200" width="800" height="1100" fill="url(#wwNightSky)"/>' +
      stars + moon + landscape(col) + '</svg>';
  }

  function cloud(x, y, s, fill, shadow) {
    function cc(cx, cy, r, f) { return '<circle cx="' + r1(x + cx * s) + '" cy="' + r1(y + cy * s) + '" r="' + r1(r * s) + '" fill="' + f + '"/>'; }
    return '<rect x="' + r1(x - 40 * s) + '" y="' + r1(y) + '" width="' + r1(88 * s) + '" height="' + r1(18 * s) + '" rx="' + r1(9 * s) + '" fill="' + shadow + '"/>' +
      cc(-22, 4, 16, fill) + cc(4, -6, 22, fill) + cc(28, 4, 15, fill) +
      '<rect x="' + r1(x - 40 * s) + '" y="' + r1(y) + '" width="' + r1(84 * s) + '" height="' + r1(14 * s) + '" rx="' + r1(7 * s) + '" fill="' + fill + '"/>';
  }

  function sceneDay() {
    var rays = '', i;
    for (i = 0; i < 12; i++) {
      rays += '<path d="M-7 -58 L0 -80 L7 -58 Z" fill="#ffe27a" transform="rotate(' + (i * 30) + ')"/>';
    }
    var sun = '<g transform="translate(305 115)">' +
      '<circle r="90" fill="url(#wwDayGlow)"/>' + rays +
      '<circle r="46" fill="#ffd23f"/>' +
      '<path d="M-46 0 A46 46 0 0 0 46 0 A46 38 0 0 1 -46 0 Z" fill="#f7bd2a"/>' +
      '<circle cx="-15" cy="-16" r="10" fill="#ffe98f"/></g>';
    var clouds = cloud(80, 120, 1.0, '#ffffff', '#dfe6f7') + cloud(200, 210, 0.75, '#ffffff', '#dfe6f7') + cloud(350, 245, 0.6, '#ffffff', '#dfe6f7') + cloud(40, 235, 0.5, '#ffffff', '#dfe6f7');
    var col = { m1: '#8d9fd3', m1l: '#aab9e6', m2: '#7186c4', m2l: '#8e9fd6', snow: '#ffffff',
      h1: '#6dbb5a', h1l: '#86cc6f', h2: '#4fa44a', h2l: '#63b75a', h3: '#3b8a3d', tree: '#3d8b45', tree2: '#2f7437' };
    return '<svg ' + NS + ' viewBox="0 0 400 700" preserveAspectRatio="xMidYMax slice" width="100%" height="100%">' +
      '<defs><linearGradient id="wwDaySky" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#5aa8e6"/><stop offset="0.55" stop-color="#9cc3f0"/><stop offset="1" stop-color="#d4c8f0"/></linearGradient>' +
      '<radialGradient id="wwDayGlow"><stop offset="0.45" stop-color="#fff4b0" stop-opacity="0.55"/><stop offset="1" stop-color="#fff4b0" stop-opacity="0"/></radialGradient></defs>' +
      '<rect x="-200" y="-200" width="800" height="1100" fill="url(#wwDaySky)"/>' +
      sun + clouds + landscape(col) + '</svg>';
  }

  function scene(kind) { return kind === 'day' ? sceneDay() : sceneNight(); }

  /* ------------------------------------------------------------------ */
  /* UI-Icons 24x24                                                     */
  /* ------------------------------------------------------------------ */
  function ui(body) {
    return '<svg ' + NS + ' viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }
  function gear() {
    var d = '', n = 8, i, a, pts = [];
    for (i = 0; i < n; i++) {
      a = (i / n) * Math.PI * 2;
      var w = Math.PI / n * 0.45;
      pts.push([a - w * 1.6, 7], [a - w, 9.6], [a + w, 9.6], [a + w * 1.6, 7]);
    }
    for (i = 0; i < pts.length; i++) {
      d += (i ? ' L' : 'M') + r1(12 + Math.cos(pts[i][0]) * pts[i][1]) + ' ' + r1(12 + Math.sin(pts[i][0]) * pts[i][1]);
    }
    return '<path d="' + d + ' Z"/><circle cx="12" cy="12" r="3"/>';
  }
  var F = 'fill="currentColor" stroke="none"';
  var ICON = {
    back: p('M15 5 L8 12 L15 19'),
    close: p('M6 6 L18 18 M18 6 L6 18'),
    plus: p('M12 5 L12 19 M5 12 L19 12'),
    minus: p('M5 12 L19 12'),
    group: c(9, 8, 3.2) + p('M3 20 Q3 14 9 14 Q15 14 15 20') + c(16.5, 9, 2.6) + p('M16 14 Q21 14 21 19'),
    book: p('M3 5 Q8 3.5 12 6 Q16 3.5 21 5 L21 19 Q16 17.5 12 20 Q8 17.5 3 19 Z M12 6 L12 20'),
    timer: c(12, 13.5, 7.5) + p('M12 13.5 L12 9.5 M9.5 3 L14.5 3 M12 3 L12 6 M18 7 L19.5 5.5'),
    settings: gear(),
    speaker: p('M4 9.5 L8 9.5 L13 5 L13 19 L8 14.5 L4 14.5 Z') + p('M16 9 Q18 12 16 15 M18.5 6.5 Q22.5 12 18.5 17.5'),
    speakerOff: p('M4 9.5 L8 9.5 L13 5 L13 19 L8 14.5 L4 14.5 Z') + p('M16.5 9.5 L21.5 14.5 M21.5 9.5 L16.5 14.5'),
    crown: p('M3.5 18 L2.5 7.5 L8 11.5 L12 4.5 L16 11.5 L21.5 7.5 L20.5 18 Z') + p('M3.5 20.5 L20.5 20.5'),
    heal: '<path d="M12 21 C5 16 2 12.5 2 8.5 C2 5.5 4.3 3.5 7 3.5 C9.2 3.5 11 5 12 6.8 C13 5 14.8 3.5 17 3.5 C19.7 3.5 22 5.5 22 8.5 C22 12.5 19 16 12 21 Z" fill="#e8344e" stroke="none"/>' +
      '<path d="M12 21 C19 16 22 12.5 22 8.5 C22 5.5 19.7 3.5 17 3.5 C14.8 3.5 13 5 12 6.8 Z" fill="#c21f3a" stroke="none"/>' +
      '<path d="M5.5 8 Q6 5.8 8.2 5.5" stroke="#ffb3be" stroke-width="1.6"/>',
    poison: '<path d="M12 2.5 C6.5 2.5 3.5 6 3.5 10.5 C3.5 13.5 5 15.3 7 16 L7 19.5 Q7 21 8.5 21 L15.5 21 Q17 21 17 19.5 L17 16 C19 15.3 20.5 13.5 20.5 10.5 C20.5 6 17.5 2.5 12 2.5 Z" fill="#ffffff" stroke="#2a2238" stroke-width="1.2"/>' +
      '<ellipse cx="8.6" cy="11" rx="2.4" ry="2.7" fill="#2a2238" stroke="none"/><ellipse cx="15.4" cy="11" rx="2.4" ry="2.7" fill="#2a2238" stroke="none"/>' +
      '<path d="M12 13.6 L11 16 L13 16 Z" fill="#2a2238" stroke="none"/>' +
      '<path d="M10 21 L10 18.5 M12 21 L12 18.5 M14 21 L14 18.5" stroke="#2a2238" stroke-width="1.2"/>',
    check: p('M5 12.5 L10 17.5 L19 7'),
    dice: '<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/>' +
      c(8.3, 8.3, 1.5, F) + c(15.7, 8.3, 1.5, F) + c(12, 12, 1.5, F) + c(8.3, 15.7, 1.5, F) + c(15.7, 15.7, 1.5, F),
    play: p('M7 4.5 L19 12 L7 19.5 Z', F),
    pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" ' + F + '/><rect x="14" y="4.5" width="4" height="15" rx="1.2" ' + F + '/>',
    reset: p('M4.6 9.4 A8 8 0 1 1 5.2 16.2') + p('M4 3.8 L4.6 9.4 L10 8.4'),
    skull: p('M12 3 C6.8 3 4 6.3 4 10.5 C4 13.3 5.4 15 7.2 15.7 L7.2 19 Q7.2 20.5 8.7 20.5 L15.3 20.5 Q16.8 20.5 16.8 19 L16.8 15.7 C18.6 15 20 13.3 20 10.5 C20 6.3 17.2 3 12 3 Z') +
      c(9, 11, 2, F) + c(15, 11, 2, F) + p('M10.5 20.5 L10.5 18 M13.5 20.5 L13.5 18'),
    oil: p('M12 3 Q5.5 11 5.5 14.5 A6.5 6.5 0 0 0 18.5 14.5 Q18.5 11 12 3 Z') + p('M9 15 Q9 17.5 11.5 18', 'stroke-width="1.6"'),
    fire: p('M12 2.5 Q19 8 18.5 14 Q18 20.5 12 21.5 Q6 20.5 5.5 14.5 Q5.3 10.5 8.5 8 Q8.5 11.5 10.5 12.5 Q10 7 12 2.5 Z') +
      p('M12 21.5 Q9 20.5 9.5 17.5 Q10 15.5 12 14 Q14.5 16 14.5 18.5 Q14.3 20.8 12 21.5', 'stroke-width="1.6"'),
    flute: g('transform="rotate(-40 12 12)"', '<rect x="1.5" y="10" width="21" height="4.4" rx="2.2"/>' +
      c(10, 12.2, 0.9, F) + c(13.5, 12.2, 0.9, F) + c(17, 12.2, 0.9, F) + p('M5 10 L5 14.4', 'stroke-width="1.5"')),
    eye: p('M2 12 Q12 2.5 22 12 Q12 21.5 2 12 Z') + c(12, 12, 3.5) + c(12, 12, 1.4, F)
  };
  function icon(name) {
    return ICON.hasOwnProperty(name) ? ui(ICON[name]) : '';
  }

  var ART = {
    role: role,
    avatarCount: AVATARS.length,
    avatar: avatar,
    scene: scene,
    icon: icon,
    roleIds: Object.keys(ROLE),
    iconNames: Object.keys(ICON)
  };

  root.WW.ART = ART;
  if (typeof module !== 'undefined') module.exports = ART;
})();
