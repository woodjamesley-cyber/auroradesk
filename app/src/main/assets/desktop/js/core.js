/* AuroraDesk core: storage, settings, formatting, dialogs, system helpers. */
(function (global) {
  'use strict';
  var A = global.A = global.A || {};
  var PREFIX = 'auroradesk.v1.';
  var memory = {};

  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  var storageOk = (function () {
    try {
      var k = PREFIX + 'probe';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) { return false; }
  })();

  A.store = {
    available: storageOk,
    get: function (key, fallback) {
      try {
        var raw = storageOk ? localStorage.getItem(PREFIX + key) : memory[key];
        if (raw === null || raw === undefined) return clone(fallback);
        return JSON.parse(raw);
      } catch (e) {
        return clone(fallback);
      }
    },
    set: function (key, value) {
      var raw = JSON.stringify(value);
      try {
        if (storageOk) localStorage.setItem(PREFIX + key, raw); else memory[key] = raw;
        return true;
      } catch (e) {
        if (A.bus) A.bus.emit('storage-error', e);
        return false;
      }
    },
    del: function (key) {
      try { if (storageOk) localStorage.removeItem(PREFIX + key); else delete memory[key]; return true; }
      catch (e) { return false; }
    },
    keys: function () {
      var out = [];
      try {
        if (!storageOk) return Object.keys(memory).map(function (k) { return k.replace(PREFIX, ''); });
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(PREFIX) === 0) out.push(k.slice(PREFIX.length));
        }
      } catch (e) { /* storage can be blocked */ }
      return out;
    },
    usage: function () {
      var bytes = 0;
      try {
        if (storageOk) {
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && k.indexOf(PREFIX) === 0) bytes += (localStorage.getItem(k) || '').length * 2;
          }
        } else {
          Object.keys(memory).forEach(function (k) { bytes += memory[k].length * 2; });
        }
      } catch (e) { /* ignore */ }
      return { bytes: bytes, keys: A.store.keys().length, persistent: storageOk };
    },
    clearAll: function () {
      A.store.keys().forEach(function (k) { A.store.del(k); });
    }
  };

  A.bus = (function () {
    var handlers = {};
    return {
      on: function (name, fn) {
        (handlers[name] = handlers[name] || []).push(fn);
        return function () { A.bus.off(name, fn); };
      },
      off: function (name, fn) {
        if (!handlers[name]) return;
        handlers[name] = handlers[name].filter(function (h) { return h !== fn; });
      },
      emit: function (name, data) {
        (handlers[name] || []).slice().forEach(function (fn) {
          try { fn(data); } catch (e) { console.error('bus handler failed', name, e); }
        });
      }
    };
  })();

  A.util = {
    clone: clone,
    uid: function (prefix) { return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); },
    el: function (tag, cls, text) {
      var node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined && text !== null) node.textContent = String(text);
      return node;
    },
    esc: function (s) {
      return String(s === undefined || s === null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    clamp: function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); },
    debounce: function (fn, ms) {
      var t;
      return function () {
        var self = this, args = arguments;
        clearTimeout(t);
        t = setTimeout(function () { fn.apply(self, args); }, ms || 150);
      };
    },
    throttle: function (fn, ms) {
      var last = 0, timer;
      return function () {
        var now = Date.now(), self = this, args = arguments;
        if (now - last >= ms) { last = now; fn.apply(self, args); }
        else {
          clearTimeout(timer);
          timer = setTimeout(function () { last = Date.now(); fn.apply(self, args); }, ms - (now - last));
        }
      };
    },
    isTouch: function () { return ('ontouchstart' in window) || navigator.maxTouchPoints > 0; },
    isPhone: function () { return window.matchMedia('(max-width: 760px)').matches; },
    bytes: function (n) {
      if (n === null || n === undefined || isNaN(n)) return '—';
      var units = ['B', 'KB', 'MB', 'GB', 'TB'];
      var i = 0, v = Number(n);
      while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
      return (i === 0 ? Math.round(v) : v.toFixed(v >= 100 ? 0 : 1)) + ' ' + units[i];
    },
    pad: function (n, len) { return String(n).padStart(len || 2, '0'); },
    dateKey: function (d) {
      d = d || new Date();
      return d.getFullYear() + '-' + A.util.pad(d.getMonth() + 1) + '-' + A.util.pad(d.getDate());
    },
    parseDateKey: function (key) {
      var parts = String(key).split('-').map(Number);
      return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    },
    relative: function (ts) {
      var diff = Date.now() - ts;
      if (diff < 60000) return 'now';
      if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
      if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
      if (diff < 604800000) return Math.floor(diff / 86400000) + 'd ago';
      return A.fmt.dateShort(new Date(ts));
    },
    download: function (name, text, mime) {
      var blob = new Blob([text], { type: mime || 'text/plain' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
    },
    copyText: function (text) {
      return new Promise(function (resolve, reject) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(resolve, reject);
        } else {
          var ta = document.createElement('textarea');
          ta.value = text; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); resolve(); } catch (e) { reject(e); }
          ta.remove();
        }
      });
    },
    icon: function (name, size) {
      var svg = (A.icons && A.icons.get) ? A.icons.get(name) : '';
      if (!svg) return '';
      if (size) return svg.replace('<svg ', '<svg width="' + size + '" height="' + size + '" ');
      return svg;
    }
  };

  A.fmt = {
    time: function (d, withSeconds) {
      d = d || new Date();
      var h = d.getHours(), m = A.util.pad(d.getMinutes());
      if (A.settings && A.settings.clock.format === '12h') {
        var suffix = h >= 12 ? 'PM' : 'AM';
        h = h % 12; if (h === 0) h = 12;
        return h + ':' + m + (withSeconds || A.settings.clock.seconds ? ':' + A.util.pad(d.getSeconds()) : '') + ' ' + suffix;
      }
      return A.util.pad(h) + ':' + m + (withSeconds || (A.settings && A.settings.clock.seconds) ? ':' + A.util.pad(d.getSeconds()) : '');
    },
    dateLong: function (d) {
      return (d || new Date()).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    },
    dateShort: function (d) {
      return (d || new Date()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    },
    dateTime: function (d) {
      d = d || new Date();
      return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ' ' + A.fmt.time(d, true);
    },
    weekday: function (d) { return (d || new Date()).toLocaleDateString(undefined, { weekday: 'long' }); },
    monthYear: function (d) { return (d || new Date()).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); }
  };

  A.DEFAULT_SETTINGS = {
    version: 1,
    appearance: 'auto',
    accent: '#0A84FF',
    wallpaper: { kind: 'preset', id: 'sonoma', fit: 'cover', dim: 0.05, data: null },
    dock: { size: 56, magnify: true, autohide: false, hidden: [] },
    desktop: { showIcons: true, sort: 'name', iconSize: 46 },
    ui: { reduceMotion: false, textScale: 1, highContrast: false, phoneFullscreen: true },
    sound: { volume: 60, alerts: true },
    notifications: { enabled: true, dnd: false, apps: {} },
    clock: { format: '24h', seconds: false },
    keyboard: { shortcuts: true }
  };

  function merge(base, patch) {
    var out = clone(base) || {};
    Object.keys(patch || {}).forEach(function (k) {
      if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]) &&
          out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = merge(out[k], patch[k]);
      } else {
        out[k] = clone(patch[k]);
      }
    });
    return out;
  }
  A.merge = merge;

  A.settings = (function () {
    var stored = A.store.get('settings', null);
    return stored ? merge(A.DEFAULT_SETTINGS, stored) : clone(A.DEFAULT_SETTINGS);
  })();

  A.WALLPAPERS = [
    {
      id: 'sonoma', name: 'Sonoma', dark: true,
      css: 'url("wallpapers/sonoma.svg")'
    },
    {
      id: 'sequoia', name: 'Sequoia', dark: false,
      css: 'url("wallpapers/sequoia.svg")'
    },
    {
      id: 'aurora', name: 'Aurora', dark: true,
      css: 'radial-gradient(90% 80% at 18% 8%, #1d4fa8 0%, rgba(29,79,168,0) 58%), radial-gradient(80% 75% at 82% 18%, #7a3fd0 0%, rgba(122,63,208,0) 62%), radial-gradient(120% 100% at 55% 105%, #0a2340 0%, #071426 58%, #050a14 100%), linear-gradient(135deg, #0a1430 0%, #123a6b 48%, #0a1e3a 100%)'
    },
    {
      id: 'solstice', name: 'Solstice', dark: true,
      css: 'radial-gradient(90% 80% at 78% 10%, #ff9d5c 0%, rgba(255,157,92,0) 55%), radial-gradient(80% 90% at 16% 22%, #ff5d8f 0%, rgba(255,93,143,0) 60%), radial-gradient(110% 100% at 50% 110%, #2a1038 0%, #150a24 60%, #0a0612 100%), linear-gradient(160deg, #3a1020 0%, #1b0a2a 60%, #0b0614 100%)'
    },
    {
      id: 'coast', name: 'Coast', dark: true,
      css: 'radial-gradient(100% 80% at 20% 0%, #2dd4bf 0%, rgba(45,212,191,0) 55%), radial-gradient(90% 80% at 85% 15%, #2563eb 0%, rgba(37,99,235,0) 58%), linear-gradient(160deg, #062c3a 0%, #07203a 55%, #04121f 100%)'
    },
    {
      id: 'graphite', name: 'Graphite', dark: true,
      css: 'radial-gradient(100% 80% at 25% 10%, #4c5668 0%, rgba(76,86,104,0) 60%), radial-gradient(90% 80% at 80% 20%, #2a3140 0%, rgba(42,49,64,0) 60%), linear-gradient(150deg, #1b2028 0%, #11151b 55%, #080b10 100%)'
    },
    {
      id: 'blossom', name: 'Blossom', dark: false,
      css: 'radial-gradient(90% 80% at 15% 10%, #ffd1e8 0%, rgba(255,209,232,0) 60%), radial-gradient(90% 80% at 85% 20%, #c7b6ff 0%, rgba(199,182,255,0) 60%), linear-gradient(160deg, #fdf4fb 0%, #eef0ff 55%, #e4ecff 100%)'
    },
    {
      id: 'meadow', name: 'Meadow', dark: false,
      css: 'radial-gradient(90% 80% at 20% 10%, #d9f7c9 0%, rgba(217,247,201,0) 62%), radial-gradient(90% 80% at 82% 20%, #a9e6e0 0%, rgba(169,230,224,0) 62%), linear-gradient(160deg, #f4fbef 0%, #e8f7f3 55%, #dceff2 100%)'
    },
    {
      id: 'paper', name: 'Paper', dark: false,
      css: 'radial-gradient(90% 80% at 18% 12%, #ffe9c9 0%, rgba(255,233,201,0) 60%), radial-gradient(90% 80% at 84% 16%, #e6d9ff 0%, rgba(230,217,255,0) 62%), linear-gradient(160deg, #fbf7f1 0%, #f4f1fb 55%, #eef2fa 100%)'
    },
    {
      id: 'midnight', name: 'Midnight', dark: true,
      css: 'radial-gradient(1.2px 1.2px at 22% 18%, rgba(255,255,255,.85) 50%, transparent 51%), radial-gradient(1px 1px at 68% 30%, rgba(255,255,255,.65) 50%, transparent 51%), radial-gradient(1.4px 1.4px at 48% 62%, rgba(255,255,255,.5) 50%, transparent 51%), radial-gradient(1px 1px at 84% 74%, rgba(255,255,255,.55) 50%, transparent 51%), radial-gradient(90% 70% at 60% 110%, #16244a 0%, rgba(22,36,74,0) 60%), linear-gradient(170deg, #050914 0%, #081226 55%, #04070f 100%)'
    }
  ];

  A.wallpapers = {
    byId: function (id) {
      for (var i = 0; i < A.WALLPAPERS.length; i++) if (A.WALLPAPERS[i].id === id) return A.WALLPAPERS[i];
      return A.WALLPAPERS[0];
    },
    cssFor: function (wp) {
      wp = wp || A.settings.wallpaper;
      if (wp.kind === 'custom' && wp.data) return 'url("' + wp.data + '")';
      return A.wallpapers.byId(wp.id).css;
    },
    apply: function () {
      var el = document.getElementById('wallpaper');
      if (!el) return;
      var wp = A.settings.wallpaper;
      var layer = document.getElementById('brightness-layer');
      el.style.backgroundImage = A.wallpapers.cssFor(wp);
      el.style.backgroundRepeat = wp.fit === 'tile' ? 'repeat' : 'no-repeat';
      el.style.backgroundPosition = wp.fit === 'center' ? 'center' : (wp.fit === 'tile' ? 'top left' : 'center');
      el.style.backgroundSize = wp.fit === 'fill' ? '100% 100%' :
        wp.fit === 'fit' ? 'contain' : (wp.fit === 'tile' ? 'auto' : 'cover');
      el.style.filter = wp.dim ? 'brightness(' + (1 - wp.dim).toFixed(2) + ')' : 'none';
      if (layer) layer.style.background = 'rgba(0,0,0,0)';
      var meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
      meta.content = wp.dark === false ? '#e9edf5' : '#0b1020';
    },
    setPreset: function (id) {
      A.settings.wallpaper.kind = 'preset';
      A.settings.wallpaper.id = id;
      A.settings.wallpaper.data = null;
      A.settings.wallpaper.dark = A.wallpapers.byId(id).dark;
      A.saveSettings({ wallpaper: A.settings.wallpaper });
      A.wallpapers.apply();
    },
    setCustom: function (file, cb) {
      if (!file) return;
      if (!/^image\//.test(file.type)) { A.toast('That file is not an image.'); cb && cb(new Error('not an image')); return; }
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 2000;
          var scale = Math.min(1, max / Math.max(img.width, img.height));
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          var data = canvas.toDataURL('image/jpeg', 0.86);
          A.settings.wallpaper = {
            kind: 'custom', id: 'custom', fit: A.settings.wallpaper.fit || 'cover',
            dim: A.settings.wallpaper.dim || 0.05, data: data, dark: true
          };
          var saved = A.saveSettings({ wallpaper: A.settings.wallpaper });
          A.wallpapers.apply();
          if (!saved) A.toast('The image is too large to save. Try a smaller picture.');
          cb && cb(null, data);
        };
        img.onerror = function () { A.toast('Android could not read that image.'); cb && cb(new Error('decode failed')); };
        img.src = reader.result;
      };
      reader.onerror = function () { A.toast('Android could not read that file.'); cb && cb(new Error('read failed')); };
      reader.readAsDataURL(file);
    }
  };

  A.theme = 'dark';

  A.resolveTheme = function () {
    var pref = A.settings.appearance;
    if (pref === 'light' || pref === 'dark') return pref;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  };

  A.applySettings = function (silent) {
    var s = A.settings;
    A.theme = A.resolveTheme();
    document.documentElement.setAttribute('data-theme', A.theme);
    document.documentElement.setAttribute('data-reduce-motion', s.ui.reduceMotion ? 'true' : 'false');
    document.documentElement.setAttribute('data-contrast', s.ui.highContrast ? 'true' : 'false');
    document.documentElement.style.setProperty('--accent', s.accent);
    document.documentElement.style.setProperty('--accent-soft', A.hexA(s.accent, 0.22));
    document.documentElement.style.setProperty('--text-scale', s.ui.textScale);
    document.documentElement.style.setProperty('--dock-icon', (s.dock.size || 56) + 'px');
    A.wallpapers.apply();
    if (A.native && A.native.available) {
      A.native.call('setTheme', A.theme);
      A.native.call('setAccent', s.accent);
    }
    if (!silent) A.bus.emit('settings', s);
  };

  // Follow the device theme while appearance is set to Auto.
  if (window.matchMedia) {
    var darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    var onScheme = function () {
      if (A.settings && A.settings.appearance === 'auto') {
        A.applySettings();
        A.bus.emit('settings', A.settings);
      }
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onScheme);
    else if (darkQuery.addListener) darkQuery.addListener(onScheme);
  }

  A.saveSettings = function (patch, silent) {
    A.settings = merge(A.settings, patch || {});
    var ok = A.store.set('settings', A.settings);
    A.applySettings(silent);
    if (!ok) A.toast('This device blocked storage. Changes may not survive a restart.');
    return ok;
  };

  A.hexA = function (hex, alpha) {
    try {
      var h = String(hex).replace('#', '');
      if (h.length === 3) h = h.split('').map(function (c) { return c + c; }).join('');
      var n = parseInt(h, 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
    } catch (e) { return 'rgba(47,123,255,' + alpha + ')'; }
  };

  A.toast = function (text, ms) {
    var layer = document.getElementById('toast-layer');
    if (!layer) return;
    var node = A.util.el('div', 'toast', text);
    layer.appendChild(node);
    setTimeout(function () {
      node.style.opacity = '0';
      node.style.transition = 'opacity .2s';
      setTimeout(function () { node.remove(); }, 240);
    }, ms || 2200);
  };

  A.dialog = {
    _open: function (node) {
      var layer = document.getElementById('dialog-layer');
      layer.hidden = false;
      layer.innerHTML = '';
      layer.appendChild(node);
      return layer;
    },
    _close: function () {
      var layer = document.getElementById('dialog-layer');
      layer.hidden = true;
      layer.innerHTML = '';
    },
    confirm: function (title, message, opts) {
      opts = opts || {};
      return new Promise(function (resolve) {
        var box = A.util.el('div', 'dialog');
        box.innerHTML = '<h3></h3><p></p><div class="dlg-actions">' +
          '<button class="btn" data-act="cancel">' + A.util.esc(opts.cancelText || 'Cancel') + '</button>' +
          '<button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-act="ok">' +
          A.util.esc(opts.confirmText || 'OK') + '</button></div>';
        box.querySelector('h3').textContent = title;
        box.querySelector('p').textContent = message || '';
        var layer = A.dialog._open(box);
        function done(v) { A.dialog._close(); resolve(v); }
        box.querySelector('[data-act="ok"]').onclick = function () { done(true); };
        box.querySelector('[data-act="cancel"]').onclick = function () { done(false); };
        layer.onclick = function (e) { if (e.target === layer) done(false); };
        box.querySelector('[data-act="ok"]').focus();
        box._esc = function () { done(false); };
      });
    },
    prompt: function (title, message, value, opts) {
      opts = opts || {};
      return new Promise(function (resolve) {
        var box = A.util.el('div', 'dialog');
        box.innerHTML = '<h3></h3><p></p><input class="dlg-field" type="text" autocomplete="off"><div class="dlg-actions">' +
          '<button class="btn" data-act="cancel">Cancel</button>' +
          '<button class="btn primary" data-act="ok">' + A.util.esc(opts.confirmText || 'Save') + '</button></div>';
        box.querySelector('h3').textContent = title;
        box.querySelector('p').textContent = message || '';
        var input = box.querySelector('input');
        input.value = value || '';
        input.placeholder = opts.placeholder || '';
        if (opts.numeric) input.inputMode = 'numeric';
        var layer = A.dialog._open(box);
        function done(v) { A.dialog._close(); resolve(v); }
        function submit() {
          var v = input.value.trim();
          if (!v) { input.focus(); return; }
          done(v);
        }
        box.querySelector('[data-act="ok"]').onclick = submit;
        box.querySelector('[data-act="cancel"]').onclick = function () { done(null); };
        layer.onclick = function (e) { if (e.target === layer) done(null); };
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          if (e.key === 'Escape') { e.preventDefault(); done(null); }
        });
        setTimeout(function () { input.focus(); input.select(); }, 30);
        box._esc = function () { done(null); };
      });
    },
    alert: function (title, message) {
      return new Promise(function (resolve) {
        var box = A.util.el('div', 'dialog');
        box.innerHTML = '<h3></h3><p></p><div class="dlg-actions"><button class="btn primary" data-act="ok">OK</button></div>';
        box.querySelector('h3').textContent = title;
        box.querySelector('p').textContent = message || '';
        var layer = A.dialog._open(box);
        function done() { A.dialog._close(); resolve(true); }
        box.querySelector('[data-act="ok"]').onclick = done;
        layer.onclick = function (e) { if (e.target === layer) done(); };
        box._esc = done;
      });
    },
    custom: function (node, opts) {
      opts = opts || {};
      var layer = A.dialog._open(node);
      return {
        close: function () { A.dialog._close(); if (opts.onClose) opts.onClose(); },
        layer: layer
      };
    },
    visible: function () { return !document.getElementById('dialog-layer').hidden; }
  };

  A.menus = {
    layer: function () { return document.getElementById('menus-layer'); },
    close: function () {
      var layer = A.menus.layer();
      if (layer) layer.innerHTML = '';
      A.bus.emit('menu-closed');
    },
    open: function (x, y, items, opts) {
      opts = opts || {};
      var layer = A.menus.layer();
      A.menus.close();
      var menu = A.util.el('div', 'menu');
      var anchorRight = false;
      items.forEach(function (item) {
        if (!item) return;
        if (item.sep) { menu.appendChild(A.util.el('div', 'menu-sep')); return; }
        if (item.header) {
          menu.appendChild(A.util.el('div', 'menu-header', item.header));
          return;
        }
        var row = A.util.el('div', 'menu-item');
        if (item.checked) row.classList.add('checked');
        if (item.disabled) row.classList.add('disabled');
        row.innerHTML = '<span class="mi-label"></span>' + (item.shortcut ? '<span class="mi-shortcut"></span>' : '');
        row.querySelector('.mi-label').textContent = item.label;
        if (item.shortcut) row.querySelector('.mi-shortcut').textContent = item.shortcut;
        row.addEventListener('click', function (e) {
          e.stopPropagation();
          if (item.disabled) return;
          A.menus.close();
          try { item.action && item.action(); } catch (err) { A.toast('Action failed: ' + err.message); }
        });
        menu.appendChild(row);
      });
      layer.appendChild(menu);
      var rect = { width: menu.offsetWidth, height: menu.offsetHeight };
      var vw = window.innerWidth, vh = window.innerHeight;
      if (x + rect.width > vw - 6) { x = Math.max(6, vw - rect.width - 6); anchorRight = true; }
      if (y + rect.height > vh - 8) y = Math.max(6, vh - rect.height - 8);
      menu.style.left = x + 'px';
      menu.style.top = y + 'px';
      menu.style.transformOrigin = anchorRight ? 'top right' : 'top left';
      setTimeout(function () {
        document.addEventListener('pointerdown', A.menus._outside, { once: true });
      }, 0);
      return menu;
    },
    _outside: function (e) {
      var layer = A.menus.layer();
      if (!layer) return;
      if (e.target.closest && e.target.closest('.mb-item')) return;
      if (!layer.contains(e.target)) A.menus.close();
    }
  };

  A.context = {
    open: function (x, y, items) {
      return A.menus.open(x, y, items);
    }
  };

  A.ticker = (function () {
    var every1s = [], everyMinute = [], lastMinute = -1;
    setInterval(function () {
      var now = new Date();
      every1s.forEach(function (fn) { try { fn(now); } catch (e) { console.error(e); } });
      if (now.getMinutes() !== lastMinute) {
        lastMinute = now.getMinutes();
        everyMinute.forEach(function (fn) { try { fn(now); } catch (e) { console.error(e); } });
      }
    }, 1000);
    return {
      onSecond: function (fn) { every1s.push(fn); fn(new Date()); },
      onMinute: function (fn) { everyMinute.push(fn); fn(new Date()); }
    };
  })();

})(typeof window !== 'undefined' ? window : globalThis);
