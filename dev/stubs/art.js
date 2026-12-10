/* DEV STUB – throwaway placeholder graphics. Real file: src/art.js (art agent). */
(function () {
  var root = typeof window !== 'undefined' ? window : globalThis;
  var WW = root.WW = root.WW || {};
  var LINE = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  var SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
  var BG = ['#7986cb', '#4db6ac', '#ffb74d', '#f06292', '#9575cd', '#4fc3f7', '#aed581', '#ff8a65'];
  var HAIR = ['#3e2723', '#212121', '#795548', '#ffca28', '#d84315', '#9e9e9e'];
  var ICON = {
    back: '<path d="M15 5l-7 7 7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>', crown: '<path d="M4 18h16l1-10-5 4-4-7-4 7-5-4z"/>',
    group: '<circle cx="9" cy="9" r="3"/><circle cx="16" cy="10" r="2.5"/><path d="M3 19c0-3 3-5 6-5s6 2 6 5M14 15c3 0 6 1.5 6 4"/>',
    book: '<path d="M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z"/>',
    timer: '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 010 6"/>', speakerOff: '<path d="M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6"/>',
    heal: '<path d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z"/>',
    poison: '<circle cx="12" cy="10" r="6"/><circle cx="10" cy="10" r="1"/><circle cx="14" cy="10" r="1"/><path d="M9 16v3h6v-3"/>',
    skull: '<circle cx="12" cy="10" r="6"/><path d="M9 16v3h6v-3"/>', dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1"/><circle cx="15" cy="15" r="1"/>',
    play: '<path d="M8 5l11 7-11 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', reset: '<path d="M4 12a8 8 0 108-8H8M8 4L5 7l3 3"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    oil: '<path d="M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z"/>', fire: '<path d="M12 3c3 4 6 6 6 11a6 6 0 01-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-5 1-8z"/>',
    flute: '<path d="M4 20L20 4M8 14l1 1M11 11l1 1M14 8l1 1"/>'
  };
  WW.ART = {
    avatarCount: 24,
    role: function (id) {
      var n = (id || '?').length;
      return '<svg viewBox="0 0 100 100" ' + LINE + '><circle cx="50" cy="38" r="16"/><path d="M22 86c0-16 12-28 28-28s28 12 28 28"/>' +
        (n % 3 === 0 ? '<path d="M30 20l8 8M70 20l-8 8"/>' : n % 3 === 1 ? '<path d="M34 22h32"/>' : '<circle cx="50" cy="38" r="5"/>') + '</svg>';
    },
    avatar: function (i) {
      i = i || 0;
      return '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="' + BG[i % BG.length] + '"/>' +
        '<path d="M20 100c0-20 14-32 30-32s30 12 30 32z" fill="' + ['#3949ab', '#00897b', '#6d4c41', '#c2185b'][i % 4] + '"/>' +
        '<circle cx="50" cy="45" r="20" fill="' + SKIN[i % SKIN.length] + '"/>' +
        '<path d="M30 42c0-14 10-20 20-20s20 6 20 20c-6-6-14-8-20-8s-14 2-20 8z" fill="' + HAIR[(i * 7) % HAIR.length] + '"/>' +
        '<circle cx="43" cy="48" r="2" fill="#333"/><circle cx="57" cy="48" r="2" fill="#333"/></svg>';
    },
    scene: function (kind) {
      var night = kind === 'night';
      return '<svg viewBox="0 0 400 700" preserveAspectRatio="xMidYMax slice"><rect width="400" height="700" fill="' + (night ? '#1f2a5c' : '#8fd3f4') + '"/>' +
        (night ? '<circle cx="300" cy="110" r="38" fill="#fff6d0"/><circle cx="60" cy="80" r="2" fill="#fff"/><circle cx="150" cy="150" r="2" fill="#fff"/><circle cx="220" cy="60" r="2" fill="#fff"/>'
          : '<circle cx="310" cy="110" r="42" fill="#ffd54f"/><ellipse cx="110" cy="150" rx="50" ry="16" fill="#fff"/>') +
        '<path d="M0 560l90-120 70 80 90-150 150 190v340H0z" fill="' + (night ? '#2f3b78' : '#7e8fb8') + '"/>' +
        '<path d="M0 620c80-50 180-50 400-10v90H0z" fill="' + (night ? '#1a2350' : '#7cc576') + '"/></svg>';
    },
    icon: function (name) {
      return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + (ICON[name] || '<circle cx="12" cy="12" r="6"/>') + '</svg>';
    }
  };
})();
