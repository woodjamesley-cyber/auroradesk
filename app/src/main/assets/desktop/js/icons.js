/* AuroraDesk icon set. All icons are original SVG drawn for this project. */
(function (global) {
  'use strict';
  var A = global.A = global.A || {};
  var defs = {};

  function svg(inner, extra) {
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" ' + (extra || '') + '>' + inner + '</svg>';
  }
  function tile(fill, inner) {
    return '<rect x="3" y="3" width="58" height="58" rx="14" fill="' + fill + '"/>' + inner;
  }

  defs.finder = svg(
    '<defs><linearGradient id="gFinder" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#63b3ff"/><stop offset="1" stop-color="#1f5fe0"/></linearGradient></defs>' +
    tile('url(#gFinder)', '<path d="M32 3h15a14 14 0 0 1 14 14v30a14 14 0 0 1-14 14H32z" fill="#0d2a5c" opacity=".3"/>' +
      '<path d="M22 24v7M42 24v7" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>' +
      '<path d="M20 40c4 3.6 8 5.2 12 5.2s8-1.6 12-5.2" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round"/>')
  );

  defs.safari = svg(
    '<defs><linearGradient id="gSaf" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7fd2ff"/><stop offset="1" stop-color="#1b6cf0"/></linearGradient></defs>' +
    tile('url(#gSaf)', '<circle cx="32" cy="32" r="21" fill="#f7fbff"/>' +
      '<circle cx="32" cy="32" r="21" fill="none" stroke="#cfe3f7" stroke-width="1.4"/>' +
      '<g stroke="#a8bdd6" stroke-width="1.3" stroke-linecap="round">' +
        '<path d="M32 12.5v3.2M32 48.3v3.2M12.5 32h3.2M48.3 32h3.2M18.2 18.2l2.3 2.3M43.5 43.5l2.3 2.3M45.8 18.2l-2.3 2.3M20.5 43.5l-2.3 2.3"/>' +
      '</g>' +
      '<path d="M42 22 27.5 27.5 22 42l14.5-5.5z" fill="#ff4d4d"/>' +
      '<path d="M36.5 36.5 42 22l-5.5 14.5z" fill="#fff" opacity=".85"/>' +
      '<circle cx="32" cy="32" r="1.8" fill="#1b6cf0"/>')
  );

  defs.notes = svg(
    tile('#ffffff', '<path d="M3 17a14 14 0 0 1 14-14h30a14 14 0 0 1 14 14z" fill="#ffd23f"/>' +
      '<rect x="3" y="14" width="58" height="4" fill="#ffd23f"/>' +
      '<g stroke="#d2d6dd" stroke-width="2.4" stroke-linecap="round"><path d="M14 27h36M14 35h36M14 43h27"/></g>' +
      '<rect x="3" y="3" width="58" height="58" rx="14" fill="none" stroke="rgba(0,0,0,.07)"/>')
  );

  defs.calendar = svg(
    tile('#ffffff', '<path d="M3 17h58v-0A14 14 0 0 0 47 3H17A14 14 0 0 0 3 17z" fill="#ff453a"/>' +
      '<text x="32" y="15.5" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="8" font-weight="700" fill="#fff" id="calMonth">DEC</text>' +
      '<text x="32" y="48" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="27" font-weight="300" fill="#1b1d22" id="calDay">10</text>' +
      '<rect x="3" y="3" width="58" height="58" rx="14" fill="none" stroke="rgba(0,0,0,.08)"/>')
  );

  defs.photos = svg(
    tile('#ffffff', (function () {
      var petals = '', colors = ['#ff5f57', '#ff9f0a', '#ffd60a', '#30d158', '#66d4cf', '#0a84ff', '#5e5ce6', '#bf5af2'];
      colors.forEach(function (c, i) {
        petals += '<ellipse cx="32" cy="20.5" rx="6.2" ry="12" fill="' + c + '" opacity=".82" transform="rotate(' + (i * 45) + ' 32 32)"/>';
      });
      return petals + '<circle cx="32" cy="32" r="6.4" fill="#fff"/>';
    })())
  );

  defs.music = svg(
    '<defs><linearGradient id="gMus" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff6482"/><stop offset="1" stop-color="#e0245e"/></linearGradient></defs>' +
    tile('url(#gMus)', '<path d="M40 17.5v20.2a6.4 6.4 0 1 1-3-5.5V24l-13 3.4v14.3a6.4 6.4 0 1 1-3-5.5V23.6l19-4.9z" fill="#fff"/>')
  );

  defs.terminal = svg(
    tile('#15181f', '<rect x="3" y="3" width="58" height="10" rx="14" fill="#2b303a"/>' +
      '<circle cx="12" cy="10" r="1.8" fill="#ff5f57"/><circle cx="18" cy="10" r="1.8" fill="#febc2e"/><circle cx="24" cy="10" r="1.8" fill="#28c840"/>' +
      '<path d="M14 27l9 7-9 7" stroke="#e8ecf3" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<path d="M28 46h13" stroke="#5ee08a" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="3" y="3" width="58" height="58" rx="14" fill="none" stroke="rgba(255,255,255,.08)"/>')
  );

  defs.calculator = svg(
    tile('#1c2029', '<rect x="12" y="11" width="40" height="12" rx="3" fill="#3a4150"/>' +
      '<g fill="#4a5263"><rect x="12" y="28" width="9" height="8" rx="2"/><rect x="24" y="28" width="9" height="8" rx="2"/><rect x="36" y="28" width="9" height="8" rx="2"/><rect x="12" y="39" width="9" height="8" rx="2"/><rect x="24" y="39" width="9" height="8" rx="2"/><rect x="48" y="39" width="9" height="8" rx="2"/></g>' +
      '<g fill="#ff9f0a"><rect x="48" y="28" width="9" height="8" rx="2"/><rect x="36" y="39" width="9" height="8" rx="2"/><rect x="12" y="50" width="28" height="6" rx="2"/><rect x="48" y="50" width="9" height="6" rx="2"/></g>')
  );

  defs.clock = svg(
    tile('#ffffff', '<circle cx="32" cy="32" r="23" fill="#f5f7fb" stroke="#d7dce5" stroke-width="1.4"/>' +
      '<g stroke="#8d95a3" stroke-width="1.2">' +
      '<path d="M32 12v4M32 48v4M12 32h4M48 32h4M18 18l2.8 2.8M42.2 42.2 45 45M46 18l-2.8 2.8M21.8 42.2 19 45"/></g>' +
      '<path d="M32 32V20" stroke="#1b1d22" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M32 32l8 5" stroke="#1b1d22" stroke-width="2.2" stroke-linecap="round"/>' +
      '<path d="M32 32l-5 9" stroke="#ff453a" stroke-width="1.5" stroke-linecap="round"/>' +
      '<circle cx="32" cy="32" r="2.2" fill="#1b1d22"/>')
  );

  defs.appstore = svg(
    '<defs><linearGradient id="gStore" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2fb5ff"/><stop offset="1" stop-color="#0b6ff0"/></linearGradient></defs>' +
    tile('url(#gStore)', '<g stroke="#fff" stroke-width="4.4" stroke-linecap="round" fill="none">' +
      '<path d="M32 15 46.5 46"/><path d="M32 15 17.5 46"/><path d="M22.5 36.5h19"/></g>')
  );

  defs.settings = (function () {
    var teeth = '';
    for (var i = 0; i < 8; i++) {
      teeth += '<rect x="28.6" y="7.5" width="6.8" height="11" rx="2.2" fill="#fff" transform="rotate(' + (i * 45) + ' 32 32)"/>';
    }
    return svg(
      '<defs><linearGradient id="gSet" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#a3a3a9"/><stop offset="1" stop-color="#5c5c63"/></linearGradient></defs>' +
      tile('url(#gSet)', teeth +
        '<circle cx="32" cy="32" r="13.6" fill="url(#gSet)"/>' +
        '<circle cx="32" cy="32" r="13.6" fill="none" stroke="#fff" stroke-width="5.6"/>' +
        '<circle cx="32" cy="32" r="4.6" fill="none" stroke="#fff" stroke-width="3.2"/>')
    );
  })();

  defs.folder = svg(
    '<defs><linearGradient id="gFold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#7cc4ff"/><stop offset="1" stop-color="#2f86f6"/></linearGradient></defs>' +
    '<path d="M6 16a4 4 0 0 1 4-4h13l5 6h22a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="url(#gFold)"/>' +
    '<path d="M6 24h52v22a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z" fill="#59a8ff"/>'
  );

  defs.trash = svg(
    '<path d="M16 18h32l-3 38a4 4 0 0 1-4 3.4H23a4 4 0 0 1-4-3.4z" fill="rgba(190,200,215,.32)" stroke="#c3cbd8" stroke-width="2"/>' +
    '<path d="M12 18h40M25 18v-5h14v5" stroke="#c3cbd8" stroke-width="2.6" stroke-linecap="round" fill="none"/>' +
    '<path d="M27 28v22M37 28v22" stroke="#c3cbd8" stroke-width="2.4" stroke-linecap="round"/>'
  );

  defs.file = svg(
    '<path d="M14 6h25l13 13v38a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="#f7f9fc" stroke="#c9d1dc" stroke-width="1.4"/>' +
    '<path d="M39 6v13h13" fill="#e6ecf5" stroke="#c9d1dc" stroke-width="1.4"/>' +
    '<path d="M22 30h22M22 38h22M22 46h14" stroke="#9aa5b5" stroke-width="2.4" stroke-linecap="round"/>'
  );

  defs.fileimg = svg(
    '<rect x="8" y="12" width="48" height="40" rx="4" fill="#eef3fa" stroke="#c9d1dc" stroke-width="1.4"/>' +
    '<circle cx="22" cy="25" r="4" fill="#ffd60a"/><path d="M12 46l13-13 8 8 8-6 11 11z" fill="#63b3ff"/>'
  );

  defs.filetext = svg(
    '<path d="M14 6h25l13 13v38a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z" fill="#ffffff" stroke="#c9d1dc" stroke-width="1.4"/>' +
    '<path d="M39 6v13h13" fill="#e6ecf5" stroke="#c9d1dc" stroke-width="1.4"/>' +
    '<g stroke="#7a869a" stroke-width="2.2" stroke-linecap="round"><path d="M22 29h20M22 37h22M22 45h15"/></g>'
  );

  defs.aurora = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M12 3.2 20 20.4M12 3.2 4 20.4M7.7 14.4h8.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';

  // Small system glyphs. 24x24, currentColor.
  function glyph(path, opts) {
    opts = opts || {};
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (opts.sw || 1.8) +
      '" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + path + '</svg>';
  }
  defs.search = glyph('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>');
  defs.wifi = glyph('<path d="M3 9.5a13.5 13.5 0 0 1 18 0M6.5 13a8.6 8.6 0 0 1 11 0M10 16.6a3.7 3.7 0 0 1 4 0"/><circle cx="12" cy="19.6" r=".9" fill="currentColor" stroke="none"/>');
  defs.bluetooth = glyph('<path d="M7 7l10 10-5 4V3l5 4L7 17"/>');
  defs.battery = glyph('<rect x="2" y="7" width="17" height="10" rx="2.4"/><path d="M21 10.5v3"/><rect x="4.5" y="9.5" width="9" height="5" rx="1" fill="currentColor" stroke="none"/>');
  defs.control = glyph('<circle cx="12" cy="12" r="8.2"/><circle cx="8.5" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="12" r="1.1" fill="currentColor" stroke="none"/>');
  defs.bell = glyph('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2.5H4.5z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>');
  defs.moon = glyph('<path d="M20 14.5A8.2 8.2 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>');
  defs.sun = glyph('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/>');
  defs.volume = glyph('<path d="M4 9.5h3.5L12 6v12L7.5 14.5H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18 6.5a8 8 0 0 1 0 11"/>');
  defs.brightness = glyph('<circle cx="12" cy="12" r="3.6"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/>');
  defs.gear = glyph('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19"/>');
  defs.chevron = glyph('<path d="M9 5l7 7-7 7"/>');
  defs.back = glyph('<path d="M15 5l-7 7 7 7"/>');
  defs.plus = glyph('<path d="M12 5v14M5 12h14"/>');
  defs.close = glyph('<path d="M6 6l12 12M18 6 6 18"/>');
  defs.play = glyph('<path d="M7 4.5l12 7.5-12 7.5z" fill="currentColor"/>');
  defs.pause = glyph('<path d="M8 5v14M16 5v14" stroke-width="3"/>');
  defs.next = glyph('<path d="M6 5l9 7-9 7zM18 5v14" fill="currentColor"/>');
  defs.prev = glyph('<path d="M18 5l-9 7 9 7zM6 5v14" fill="currentColor"/>');
  defs.trash = glyph('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>');
  defs.share = glyph('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
  defs.plusCircle = glyph('<circle cx="12" cy="12" r="8.5"/><path d="M12 8v8M8 12h8"/>');
  defs.grid = glyph('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>');
  defs.list = glyph('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4.5" cy="6" r=".9" fill="currentColor"/><circle cx="4.5" cy="12" r=".9" fill="currentColor"/><circle cx="4.5" cy="18" r=".9" fill="currentColor"/>');
  defs.home = glyph('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>');
  defs.star = glyph('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>');
  defs.history = glyph('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/><path d="M12 8v4.5l3 1.8"/>');
  defs.bookmark = glyph('<path d="M7 4h10v17l-5-3.5L7 21z"/>');
  defs.refresh = glyph('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>');
  defs.forward = glyph('<path d="M9 5l7 7-7 7"/>');
  defs.dots = glyph('<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>');
  defs.check = glyph('<path d="M4 12.5l5 5L20 6.5"/>');
  defs.edit = glyph('<path d="M4 20h4l11-11a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M14 6l4 4"/>');
  defs.info = glyph('<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".9" fill="currentColor" stroke="none"/>');
  defs.lock = glyph('<rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/>');
  defs.desktop = glyph('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>');
  defs.alarm = glyph('<circle cx="12" cy="13" r="7"/><path d="M12 10v3.4l2.2 1.4M5 4 3 6M19 4l2 2"/>');
  defs.stopwatch = glyph('<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9M9 2.5h6M12 2.5v3.6"/>');
  defs.timer = glyph('<circle cx="12" cy="13.5" r="7"/><path d="M12 13.5V9M12 4v-1.5M9.5 2.5h5"/>');
  defs.world = glyph('<circle cx="12" cy="12" r="8.6"/><path d="M3.5 12h17M12 3.4c2.6 2.4 3.9 5.4 3.9 8.6s-1.3 6.2-3.9 8.6c-2.6-2.4-3.9-5.4-3.9-8.6S9.4 5.8 12 3.4z"/>');
  defs.camera = glyph('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13.5" r="3.4"/>');
  defs.video = glyph('<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10l6-3v10l-6-3"/>');
  defs.heart = glyph('<path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.4 12 20 12 20z"/>');
  defs.pin = glyph('<path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 14v7"/>');
  defs.copy = glyph('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>');
  defs.download = glyph('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 20h16"/>');
  defs.upload = glyph('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 20h16"/>');
  defs.user = glyph('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>');
  defs.shuffle = glyph('<path d="M3 7h4l10 10h4M3 17h4L17 7h4"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>');
  defs.repeat = glyph('<path d="M4 11V9a4 4 0 0 1 4-4h12M20 13v2a4 4 0 0 1-4 4H4"/><path d="M17 2l3 3-3 3M7 16l-3 3 3 3"/>');
  defs.sidebar = glyph('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>');
  defs.layers = glyph('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>');
  defs.calSmall = glyph('<rect x="3.5" y="5" width="17" height="16" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>');

  A.icons = {
    get: function (name) {
      if (!defs[name]) return defs.file;
      return defs[name];
    },
    has: function (name) { return !!defs[name]; },
    app: function (id) { return defs[id] || defs.file; },
    calendarDay: function (day, month) {
      return (defs.calendar || '').replace('id="calDay"', '').replace('>10<', '>' + day + '<')
        .replace('id="calMonth"', '').replace('>DEC<', '>' + month + '<');
    }
  };
})(window);
