/* AuroraDesk window manager and application registry. */
(function (global) {
  'use strict';
  var A = global.A = global.A || {};
  var LAYOUT_KEY = 'windows_v1';
  var SPACES_KEY = 'spaces_v1';
  var zTop = 20;
  var windows = [];
  var seq = 1;
  var drag = null;
  var saveSoon = null;

  function layer() { return document.getElementById('windows'); }

  A.apps = {
    map: {},
    register: function (def) {
      if (!def || !def.id) throw new Error('An app needs an id');
      A.apps.map[def.id] = def;
      return def;
    },
    get: function (id) { return A.apps.map[id] || null; },
    all: function () {
      return Object.keys(A.apps.map).map(function (k) { return A.apps.map[k]; }).filter(function (d) { return !d.internal; });
    },
    byCategory: function () {
      var groups = {};
      A.apps.all().forEach(function (app) {
        var c = app.category || 'Other';
        (groups[c] = groups[c] || []).push(app);
      });
      return groups;
    }
  };

  function workArea() {
    var mb = document.getElementById('menubar');
    var top = mb ? mb.getBoundingClientRect().bottom : 0;
    var dockEl = document.getElementById('dock-wrap');
    var dockVisible = dockEl && !dockEl.classList.contains('autohide');
    var dockH = dockVisible ? dockEl.getBoundingClientRect().height : 0;
    var phone = A.util.isPhone();
    var margin = phone ? 5 : 10;
    var left = margin;
    var right = window.innerWidth - margin;
    var topEdge = top + (phone ? 5 : 9);
    var bottom = window.innerHeight - (dockVisible ? dockH + margin + 8 : margin + 4);
    if (bottom - topEdge < 220) bottom = window.innerHeight - margin;
    return {
      left: left, top: topEdge, right: right, bottom: bottom,
      width: Math.max(240, right - left),
      height: Math.max(180, bottom - topEdge)
    };
  }

  function clampRect(w, h, x, y) {
    var area = workArea();
    h = Math.min(h, area.height);
    w = Math.min(w, area.width);
    x = A.util.clamp(x, area.left, Math.max(area.left, area.right - w));
    y = A.util.clamp(y, area.top, Math.max(area.top, area.bottom - h));
    return { x: x, y: y, w: w, h: h };
  }

  function defaultSizes(def) {
    var area = workArea();
    var w = def.width || Math.min(760, area.width - 20);
    var h = def.height || Math.min(520, area.height - 20);
    if (A.util.isPhone() && A.settings.ui.phoneFullscreen !== false) {
      return { w: area.width, h: area.height, max: true };
    }
    return { w: Math.min(w, area.width), h: Math.min(h, area.height), max: false };
  }

  function scheduleSave() {
    clearTimeout(saveSoon);
    saveSoon = setTimeout(saveLayout, 240);
  }

  function serialize() {
    return windows.map(function (w) {
      return {
        appId: w.appId, x: w.x, y: w.y, w: w.w, h: w.h,
        state: w.state, space: w.space, opts: w.opts || {}
      };
    }).filter(function (o) { return A.apps.get(o.appId); });
  }

  function saveLayout() {
    A.store.set(LAYOUT_KEY, serialize());
    A.store.set(SPACES_KEY, { spaces: A.wm.spaces, current: A.wm.currentSpace });
  }

  function applyRect(win) {
    if (!win.el) return;
    win.el.style.left = Math.round(win.x) + 'px';
    win.el.style.top = Math.round(win.y) + 'px';
    win.el.style.width = Math.round(win.w) + 'px';
    win.el.style.height = Math.round(win.h) + 'px';
  }

  function focusWindow(win) {
    if (!win) return;
    windows.forEach(function (w) {
      if (w === win) return;
      if (w.el) {
        w.el.classList.add('inactive');
        w.el.style.zIndex = w.z;
      }
    });
    win.z = ++zTop;
    if (win.el) {
      win.el.style.zIndex = win.z;
      win.el.classList.remove('inactive');
    }
    A.wm.activeId = win.id;
    A.bus.emit('focus-window', win);
    A.bus.emit('windows-changed', windows);
    A.bus.emit('menubar-update');
  }

  function setState(win, state) {
    if (!win) return;
    var area = workArea();
    if (state === 'max') {
      if (win.state !== 'max') win.prevRect = { x: win.x, y: win.y, w: win.w, h: win.h };
      win.state = 'max';
      win.x = area.left; win.y = area.top; win.w = area.width; win.h = area.height;
      if (win.el) {
        win.el.style.transition = 'left .22s var(--ease), top .22s var(--ease), width .22s var(--ease), height .22s var(--ease)';
        win.el.classList.add('maxed');
        applyRect(win);
        setTimeout(function () { if (win.el) win.el.style.transition = ''; }, 260);
      }
    } else {
      win.state = 'normal';
      if (win.prevRect) {
        var c = clampRect(win.prevRect.w, win.prevRect.h, win.prevRect.x, win.prevRect.y);
        win.x = c.x; win.y = c.y; win.w = c.w; win.h = c.h;
      }
      if (win.el) {
        win.el.style.transition = 'left .22s var(--ease), top .22s var(--ease), width .22s var(--ease), height .22s var(--ease)';
        win.el.classList.remove('maxed');
        applyRect(win);
        setTimeout(function () { if (win.el) win.el.style.transition = ''; }, 260);
      }
    }
    scheduleSave();
    A.bus.emit('window-state', win);
    A.bus.emit('menubar-update');
  }

  function minimize(win) {
    if (!win || win.state === 'min') return;
    win.restoreState = win.state === 'max' ? 'max' : 'normal';
    if (win.state === 'max') {
      win.prevMaxRect = { x: win.x, y: win.y, w: win.w, h: win.h };
    }
    var dockIcon = document.querySelector('.dock-item[data-app="' + win.appId + '"]');
    if (win.el) {
      if (dockIcon) {
        var wr = win.el.getBoundingClientRect();
        var dr = dockIcon.getBoundingClientRect();
        var tx = (dr.left + dr.width / 2) - (wr.left + wr.width / 2);
        var ty = (dr.top + dr.height / 2) - (wr.top + wr.height / 2);
        win.el.style.transition = 'transform .32s var(--ease), opacity .32s var(--ease)';
        win.el.style.transformOrigin = 'center center';
        win.el.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(.06)';
        win.el.style.opacity = '0';
      }
      win.state = 'min';
      setTimeout(function () {
        if (!win.el) return;
        win.el.classList.add('minimized');
        win.el.style.transform = '';
        win.el.style.opacity = '';
        win.el.style.transition = '';
      }, 320);
    } else {
      win.state = 'min';
    }
    scheduleSave();
    A.bus.emit('windows-changed', windows);
    A.bus.emit('menubar-update');
  }

  function restore(win) {
    if (!win) return;
    var targetState = win.restoreState === 'max' ? 'max' : 'normal';
    if (win.el) {
      win.el.classList.remove('minimized');
      win.el.style.transition = 'transform .26s var(--ease), opacity .26s var(--ease)';
      win.el.style.transform = 'scale(.06)';
      win.el.style.opacity = '0';
      win.state = 'normal';
      if (targetState === 'max' && win.prevMaxRect) {
        win.x = win.prevMaxRect.x; win.y = win.prevMaxRect.y; win.w = win.prevMaxRect.w; win.h = win.prevMaxRect.h;
      }
      win.el.classList.toggle('maxed', targetState === 'max');
      applyRect(win);
      requestAnimationFrame(function () {
        if (!win.el) return;
        win.el.style.transform = 'scale(1)';
        win.el.style.opacity = '1';
        setTimeout(function () {
          if (!win.el) return;
          win.el.style.transition = '';
          win.el.style.transform = '';
          win.el.style.opacity = '';
        }, 280);
      });
    }
    win.state = targetState;
    focusWindow(win);
    scheduleSave();
    A.bus.emit('windows-changed', windows);
    A.bus.emit('menubar-update');
  }

  function closeWindow(win) {
    if (!win) return;
    if (win.closing) return;
    win.closing = true;
    var def = A.apps.get(win.appId);
    try {
      if (def && def.unmount) def.unmount(win.body, win);
    } catch (e) { console.error('unmount failed', e); }
    if (win.el) {
      win.el.classList.add('closing');
      setTimeout(function () { if (win.el && win.el.parentNode) win.el.parentNode.removeChild(win.el); }, 170);
    }
    windows = windows.filter(function (w) { return w !== win; });
    if (A.wm.activeId === win.id) {
      var next = windows.filter(function (w) { return w.state !== 'min' && w.space === A.wm.spaceId(); }).slice(-1)[0];
      A.wm.activeId = next ? next.id : null;
      if (next) {
        next.el && next.el.classList.remove('inactive');
        A.bus.emit('focus-window', next);
      }
    }
    scheduleSave();
    A.bus.emit('windows-changed', windows);
    A.bus.emit('window-closed', win);
    A.bus.emit('menubar-update');
  }

  function beginDrag(e, win) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.tl, input, textarea, select, .au-search')) return;
    focusWindow(win);
    if (win.state === 'max') {
      var area = workArea();
      var ratio = (e.clientX - win.x) / Math.max(1, win.w);
      setState(win, 'normal');
      win.w = Math.min(win.prevRect ? win.prevRect.w : area.width * 0.8, area.width);
      win.h = Math.min(win.prevRect ? win.prevRect.h : area.height * 0.8, area.height);
      win.x = A.util.clamp(e.clientX - win.w * ratio, area.left, area.right - win.w);
      win.y = A.util.clamp(win.y, area.top, area.bottom - win.h);
      applyRect(win);
    }
    drag = {
      type: 'move', win: win,
      startX: e.clientX, startY: e.clientY,
      origX: win.x, origY: win.y,
      pointerId: e.pointerId
    };
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    e.preventDefault();
    win.el.style.transition = 'none';
    document.body.style.cursor = 'grabbing';
  }

  function beginResize(e, win, dir) {
    if (e.button !== undefined && e.button !== 0) return;
    focusWindow(win);
    if (win.state === 'max') return;
    drag = {
      type: 'resize', dir: dir, win: win,
      startX: e.clientX, startY: e.clientY,
      origX: win.x, origY: win.y, origW: win.w, origH: win.h,
      pointerId: e.pointerId
    };
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    e.preventDefault();
    e.stopPropagation();
  }

  function onPointerMove(e) {
    if (!drag) return;
    var area = workArea();
    var w = drag.win;
    var dx = e.clientX - drag.startX;
    var dy = e.clientY - drag.startY;
    if (drag.type === 'move') {
      w.x = A.util.clamp(drag.origX + dx, area.left - w.w + 90, area.right - 90);
      w.y = A.util.clamp(drag.origY + dy, area.top, area.bottom - 34);
    } else {
      var dir = drag.dir;
      var minW = (A.apps.get(w.appId) && A.apps.get(w.appId).minWidth) || 280;
      var minH = (A.apps.get(w.appId) && A.apps.get(w.appId).minHeight) || 180;
      var newX = drag.origX, newY = drag.origY, newW = drag.origW, newH = drag.origH;
      if (dir.indexOf('e') !== -1) newW = A.util.clamp(drag.origW + dx, minW, area.right - w.x);
      if (dir.indexOf('s') !== -1) newH = A.util.clamp(drag.origH + dy, minH, area.bottom - w.y);
      if (dir.indexOf('w') !== -1) {
        newW = A.util.clamp(drag.origW - dx, minW, drag.origX + drag.origW - area.left);
        newX = drag.origX + drag.origW - newW;
      }
      if (dir.indexOf('n') !== -1) {
        newH = A.util.clamp(drag.origH - dy, minH, drag.origY + drag.origH - area.top);
        newY = drag.origY + drag.origH - newH;
      }
      w.x = newX; w.y = newY; w.w = newW; w.h = newH;
    }
    applyRect(w);
  }

  function endDrag() {
    if (!drag) return;
    document.body.style.cursor = '';
    if (drag.win && drag.win.el) drag.win.el.style.transition = '';
    drag = null;
    scheduleSave();
    A.bus.emit('windows-changed', windows);
  }

  function buildWindow(def, opts) {
    var id = 'win-' + (seq++);
    var size = defaultSizes(def);
    var area = workArea();
    var count = windows.length;
    var x = area.left + Math.min(48, (count % 5) * 26);
    var y = area.top + Math.min(40, (count % 5) * 22);
    var w = size.w, h = size.h;
    if (size.max) { x = area.left; y = area.top; w = area.width; h = area.height; }
    var rect = clampRect(w, h, x, y);

    var el = document.createElement('section');
    el.className = 'window' + (size.max ? ' maxed' : '') + (def.windowClass ? ' ' + def.windowClass : '');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', def.name + ' window');
    el.dataset.winId = id;
    el.style.zIndex = ++zTop;
    el.style.left = rect.x + 'px';
    el.style.top = rect.y + 'px';
    el.style.width = rect.w + 'px';
    el.style.height = rect.h + 'px';

    var traffic = '<div class="traffic">' +
      '<button class="tl close" data-tl="close" aria-label="Close window"><span class="tl symbol">×</span></button>' +
      '<button class="tl min" data-tl="min" aria-label="Minimize window"><span class="tl symbol">−</span></button>' +
      '<button class="tl max" data-tl="max" aria-label="Zoom window"><span class="tl symbol">+</span></button>' +
      '</div>';
    el.innerHTML = '<div class="titlebar">' + traffic +
      '<div class="win-title" role="heading" aria-level="2"></div>' +
      '<div class="tb-extra"></div></div>' +
      '<div class="win-body"></div>' +
      '<div class="resize-handle rz-n"></div><div class="resize-handle rz-s"></div>' +
      '<div class="resize-handle rz-e"></div><div class="resize-handle rz-w"></div>' +
      '<div class="resize-handle rz-ne"></div><div class="resize-handle rz-nw"></div>' +
      '<div class="resize-handle rz-sw"></div><div class="resize-handle rz-se"></div>';

    var win = {
      id: id, appId: def.id, title: def.name,
      x: rect.x, y: rect.y, w: rect.w, h: rect.h,
      state: size.max ? 'max' : 'normal',
      space: A.wm.spaceId(), z: zTop,
      opts: opts || {}, el: el,
      body: el.querySelector('.win-body'),
      def: def
    };
    if (size.max) win.prevRect = { x: area.left + 20, y: area.top + 20, w: Math.min(720, area.width - 40), h: Math.min(500, area.height - 40) };

    el.querySelector('.win-title').textContent = def.name;

    el.querySelector('[data-tl="close"]').addEventListener('click', function (e) { e.stopPropagation(); closeWindow(win); });
    el.querySelector('[data-tl="min"]').addEventListener('click', function (e) { e.stopPropagation(); minimize(win); });
    el.querySelector('[data-tl="max"]').addEventListener('click', function (e) { e.stopPropagation(); setState(win, win.state === 'max' ? 'normal' : 'max'); });

    var head = el.querySelector('.titlebar');
    head.addEventListener('pointerdown', function (e) { beginDrag(e, win); });
    head.addEventListener('dblclick', function (e) {
      if (e.target.closest('.tl')) return;
      setState(win, win.state === 'max' ? 'normal' : 'max');
    });

    el.querySelectorAll('.resize-handle').forEach(function (handle) {
      handle.addEventListener('pointerdown', function (e) {
        var dir = '';
        if (handle.classList.contains('rz-n')) dir = 'n';
        if (handle.classList.contains('rz-s')) dir = 's';
        if (handle.classList.contains('rz-e')) dir = 'e';
        if (handle.classList.contains('rz-w')) dir = 'w';
        if (handle.classList.contains('rz-ne')) dir = 'ne';
        if (handle.classList.contains('rz-nw')) dir = 'nw';
        if (handle.classList.contains('rz-sw')) dir = 'sw';
        if (handle.classList.contains('rz-se')) dir = 'se';
        beginResize(e, win, dir);
      });
    });

    el.addEventListener('pointerdown', function () {
      if (A.wm.activeId !== win.id) focusWindow(win);
    }, true);

    layer().appendChild(el);
    windows.push(win);
    A.wm.activeId = win.id;
    focusWindow(win);
    A.bus.emit('windows-changed', windows);

    // Mount app UI after the window exists so the app can measure itself.
    requestAnimationFrame(function () {
      try {
        if (def.mount) def.mount(win.body, win, win.opts);
        else win.body.innerHTML = '<div class="au-empty"><div class="ae-title">This app has no screen.</div></div>';
      } catch (err) {
        console.error('app mount failed', def.id, err);
        win.body.innerHTML = '<div class="app"><div class="au-empty"><div class="ae-title">' + A.util.esc(def.name) + ' could not start</div><div class="ae-sub">' + A.util.esc(String(err.message || err)) + '</div></div></div>';
      }
      if (def.onWindow) {
        try { def.onWindow(win.el, win); } catch (e) { console.error(e); }
      }
    });

    scheduleSave();
    A.bus.emit('window-opened', win);
    return win;
  }

  var wm = A.wm = {
    windows: function () { return windows.slice(); },
    spaces: [],
    currentSpace: 0,
    activeId: null,

    spaceId: function () {
      var sp = wm.spaces[wm.currentSpace] || wm.spaces[0];
      return sp ? sp.id : 'space-1';
    },
    spaceIndex: function (id) {
      for (var i = 0; i < wm.spaces.length; i++) if (wm.spaces[i].id === id) return i;
      return -1;
    },

    workArea: workArea,

    active: function () {
      for (var i = 0; i < windows.length; i++) if (windows[i].id === wm.activeId) return windows[i];
      return null;
    },

    open: function (appId, opts) {
      opts = opts || {};
      var def = A.apps.get(appId);
      if (!def) { A.toast('The app "' + appId + '" is not installed.'); return null; }
      if (def.native) {
        A.native.openApp(def.nativeId || appId);
        A.bus.emit('native-launch', appId);
        return null;
      }
      if (def.single) {
        var existing = windows.filter(function (w) { return w.appId === appId; })[0];
        if (existing) {
          var existingSpace = wm.spaceIndex(existing.space);
          if (existingSpace !== -1 && existingSpace !== wm.currentSpace) wm.switchSpace(existingSpace);
          if (existing.state === 'min') restore(existing); else focusWindow(existing);
          return existing;
        }
      }
      if (opts.forceNew) {
        // callers can open a second window of a single-window app when needed
      }
      return buildWindow(def, opts);
    },

    openEditor: function (appId, opts) {
      var def = A.apps.get(appId);
      if (!def) { A.toast('App not found.'); return null; }
      return buildWindow(def, opts);
    },

    close: function (id) { closeWindow(windows.filter(function (w) { return w.id === id; })[0]); },
    closeApp: function (appId) {
      windows.filter(function (w) { return w.appId === appId; }).forEach(closeWindow);
    },
    focus: function (id) {
      var win = windows.filter(function (w) { return w.id === id; })[0];
      if (!win) return;
      var winSpace = wm.spaceIndex(win.space);
      if (winSpace !== -1 && winSpace !== wm.currentSpace) wm.switchSpace(winSpace);
      if (win.state === 'min') restore(win); else focusWindow(win);
    },
    minimize: function (id) { minimize(windows.filter(function (w) { return w.id === id; })[0]); },
    restoreWindow: function (id) { restore(windows.filter(function (w) { return w.id === id; })[0]); },
    toggleMax: function (id) {
      var win = windows.filter(function (w) { return w.id === id; })[0];
      if (win) setState(win, win.state === 'max' ? 'normal' : 'max');
    },
    minimizeApp: function (appId) { windows.filter(function (w) { return w.appId === appId; }).forEach(minimize); },
    restoreApp: function (appId) {
      var list = windows.filter(function (w) { return w.appId === appId; });
      if (list.length) restore(list[list.length - 1]);
      else wm.open(appId);
    },
    setTitle: function (winOrId, title) {
      var win = typeof winOrId === 'string' ? windows.filter(function (w) { return w.id === winOrId; })[0] : winOrId;
      if (!win) return;
      win.title = title;
      if (win.el) win.el.querySelector('.win-title').textContent = title;
      A.bus.emit('windows-changed', windows);
      A.bus.emit('menubar-update');
    },
    setExtra: function (win, node) {
      if (!win || !win.el) return;
      var extra = win.el.querySelector('.tb-extra');
      extra.innerHTML = '';
      if (node) extra.appendChild(node);
    },
    isRunning: function (appId) {
      return windows.some(function (w) { return w.appId === appId; });
    },
    runningApps: function () {
      var set = {};
      windows.forEach(function (w) { set[w.appId] = true; });
      if (wm.nativeRunning) set[wm.nativeRunning] = true;
      return Object.keys(set);
    },
    cycle: function () {
      var list = windows.filter(function (w) { return w.space === wm.spaceId() && w.state !== 'min'; });
      if (!list.length) return;
      var idx = list.findIndex(function (w) { return w.id === wm.activeId; });
      focusWindow(list[(idx + 1) % list.length]);
    },
    showDesktop: function () {
      windows.filter(function (w) { return w.space === wm.spaceId(); }).forEach(minimize);
      A.bus.emit('desktop-shown');
    },
    restoreAll: function () { windows.forEach(function (w) { if (w.state === 'min') restore(w); }); },

    addSpace: function () {
      if (wm.spaces.length >= 6) { A.toast('You can have up to six desktops.'); return null; }
      var id = 'space-' + Date.now();
      var sp = { id: id, name: 'Desktop ' + (wm.spaces.length + 1) };
      wm.spaces.push(sp);
      wm.switchSpace(wm.spaces.length - 1);
      saveLayout();
      return sp;
    },
    removeSpace: function (index) {
      if (wm.spaces.length <= 1) { A.toast('At least one desktop must stay.'); return false; }
      var sp = wm.spaces[index];
      var occupied = windows.filter(function (w) { return w.space === sp.id; });
      if (occupied.length) { A.toast('This desktop has open windows. Close them first or move them to another desktop.'); return false; }
      wm.spaces.splice(index, 1);
      wm.spaces.forEach(function (s, i) { s.name = 'Desktop ' + (i + 1); });
      if (wm.currentSpace >= wm.spaces.length) wm.currentSpace = wm.spaces.length - 1;
      saveLayout();
      A.bus.emit('spaces-changed', wm.spaces);
      A.bus.emit('desktop-changed');
      return true;
    },
    switchSpace: function (index) {
      index = Number(index);
      if (!isFinite(index) || index < 0 || index >= wm.spaces.length) return;
      wm.currentSpace = index;
      windows.forEach(function (w) {
        if (!w.el) return;
        if (w.space === wm.spaces[index].id) {
          w.el.style.display = w.state === 'min' ? 'none' : 'flex';
          if (w.state !== 'min') w.el.classList.remove('minimized');
        } else {
          w.el.style.display = 'none';
        }
      });
      var visible = windows.filter(function (w) { return w.space === wm.spaces[index].id && w.state !== 'min'; });
      if (visible.length) focusWindow(visible[visible.length - 1]); else { wm.activeId = null; A.bus.emit('menubar-update'); }
      saveLayout();
      A.bus.emit('desktop-changed');
    },
    moveWindowToSpace: function (winId, index) {
      var win = windows.filter(function (w) { return w.id === winId; })[0];
      if (!win || !wm.spaces[index]) return;
      win.space = wm.spaces[index].id;
      if (index !== wm.currentSpace) win.el.style.display = 'none';
      saveLayout();
      A.bus.emit('windows-changed', windows);
      A.bus.emit('menubar-update');
    },
    spaceName: function (spaceId) {
      var sp = wm.spaces.filter(function (s) { return s.id === spaceId; })[0];
      return sp ? sp.name : 'Desktop';
    },
    save: saveLayout,
    menuFor: function (win) {
      var def = win && A.apps.get(win.appId);
      var custom = {};
      try { custom = def && def.menus ? def.menus(win) : {}; } catch (e) { console.error('menus failed', e); }
      var spaceItems = wm.spaces.map(function (sp, i) {
        return { label: sp.name, checked: win && win.space === sp.id, action: function () { wm.moveWindowToSpace(win.id, i); } };
      });
      var base = {
        File: [
          { label: 'New Window', shortcut: 'Ctrl+N', disabled: !win, action: function () { if (def) wm.openEditor(def.id, { forceNew: true }); } },
          { sep: true },
          { label: 'Close Window', shortcut: 'Ctrl+W', disabled: !win, action: function () { if (win) closeWindow(win); } },
          { label: 'Minimize', shortcut: 'Ctrl+M', disabled: !win, action: function () { if (win) minimize(win); } }
        ],
        Edit: [
          { label: 'Undo', shortcut: 'Ctrl+Z', disabled: true },
          { label: 'Redo', shortcut: 'Shift+Ctrl+Z', disabled: true },
          { sep: true },
          { label: 'Cut', shortcut: 'Ctrl+X', disabled: true },
          { label: 'Copy', shortcut: 'Ctrl+C', disabled: true },
          { label: 'Paste', shortcut: 'Ctrl+V', disabled: true },
          { label: 'Select All', shortcut: 'Ctrl+A', disabled: true }
        ],
        View: [
          { label: 'Zoom Window', disabled: !win, action: function () { if (win) setState(win, win.state === 'max' ? 'normal' : 'max'); } },
          { label: 'Show Mission Control', shortcut: 'Ctrl+Alt+M', action: function () { A.shell.openMission(); } }
        ],
        Go: [
          { label: 'Applications', action: function () { A.shell.openSpotlight(''); } },
          { label: 'Desktop', action: function () { A.shell.showDesktop(); } },
          { sep: true },
          { label: 'Home Folder', action: function () { A.shell.openPreview(A.fs.HOME, { folder: true }); } }
        ],
        Window: [
          { label: 'Mission Control', shortcut: 'Ctrl+Alt+M', action: function () { A.shell.openMission(); } },
          { label: 'Show Desktop', action: function () { wm.showDesktop(); } },
          { sep: true },
          { header: 'Move Window To' }
        ].concat(spaceItems).concat([
          { sep: true },
          { label: 'Bring All to Front', action: function () { windows.forEach(function (w) { if (w.space === wm.spaceId() && w.state === 'min') restore(w); else if (w.space === wm.spaceId()) focusWindow(w); }); } }
        ]),
        Help: [
          { label: 'Keyboard Shortcuts', action: function () { A.shell.showShortcuts(); } },
          { label: 'About This App', action: function () {
            A.dialog.alert((def && def.name) || 'AuroraDesk', (def && def.about) || 'Part of AuroraDesk, a macOS-inspired desktop environment for Android.');
          } }
        ]
      };
      var merged = {};
      Object.keys(base).forEach(function (key) { merged[key] = base[key]; });
      Object.keys(custom).forEach(function (key) {
        if (!custom[key] || !custom[key].length) return;
        if (merged[key]) merged[key] = custom[key].concat([{ sep: true }], merged[key]);
        else merged[key] = custom[key];
      });
      return merged;
    },
    restoreLayout: function () {
      var spaces = A.store.get(SPACES_KEY, null);
      if (spaces && spaces.spaces && spaces.spaces.length) {
        wm.spaces = spaces.spaces;
        wm.currentSpace = Math.min(Math.max(0, spaces.current || 0), wm.spaces.length - 1);
      }
      if (!wm.spaces.length) wm.spaces = [{ id: 'space-1', name: 'Desktop 1' }];
      var saved = A.store.get(LAYOUT_KEY, []);
      if (!Array.isArray(saved) || !saved.length) return;
      var area = workArea();
      saved.forEach(function (item) {
        var def = A.apps.get(item.appId);
        if (!def || def.native || def.internal) return;
        var win = buildWindow(def, item.opts || {});
        win.space = item.space && wm.spaces.some(function (s) { return s.id === item.space; }) ? item.space : wm.spaces[wm.currentSpace].id;
        var r = clampRect(item.w || def.width || 700, item.h || def.height || 500, item.x || area.left + 20, item.y || area.top + 20);
        win.x = r.x; win.y = r.y; win.w = r.w; win.h = r.h;
        win.state = item.state === 'min' ? 'min' : (item.state === 'max' ? 'max' : 'normal');
        if (win.state === 'min') {
          win.el.classList.add('minimized');
          win.el.style.display = 'none';
        }
        if (win.state === 'max') {
          win.state = 'normal';
          setState(win, 'max');
        }
        applyRect(win);
        if (win.space !== wm.spaces[wm.currentSpace].id) win.el.style.display = 'none';
      });
      if (windows.length) {
        var top = windows[windows.length - 1];
        focusWindow(top);
      }
      A.bus.emit('windows-changed', windows);
    },
    clampAll: function () {
      var area = workArea();
      windows.forEach(function (win) {
        if (win.state === 'max') {
          win.x = area.left; win.y = area.top; win.w = area.width; win.h = area.height;
        } else {
          var r = clampRect(win.w, win.h, win.x, win.y);
          win.x = r.x; win.y = r.y; win.w = r.w; win.h = r.h;
        }
        applyRect(win);
      });
      saveLayout();
    },
    nativeRunning: null
  };

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);
  window.addEventListener('resize', A.util.debounce(function () { wm.clampAll(); }, 160));
  document.addEventListener('contextmenu', function (e) {
    if (!e.target.closest('input, textarea, .selectable, .terminal-out')) e.preventDefault();
  });

  wm.spaces = [{ id: 'space-1', name: 'Desktop 1' }];
})(typeof window !== 'undefined' ? window : globalThis);
