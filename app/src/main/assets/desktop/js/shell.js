/* AuroraDesk shell: menu bar, Dock, desktop icons, Mission Control, Spotlight,
   notifications, Control Center, keyboard shortcuts and Android lifecycle hooks. */
(function (global) {
  'use strict';
  var A = global.A;
  var $ = function (id) { return document.getElementById(id); };
  var ui = {
    spotlightOpen: false, spotlightIndex: 0, results: [],
    missionOpen: false, notificationOpen: false, controlOpen: false,
    locked: false, menuOpen: false, nativeRunning: null, lastBackAt: 0
  };
  var notesKey = 'notifications_v1';

  /* ------------------------------------------------------------------ */
  /* App registration                                                    */
  /* ------------------------------------------------------------------ */
  A.apps.register({ id: 'finder', name: 'Finder', icon: 'finder', native: true, nativeId: 'finder', category: 'System', about: 'Browse folders and files that you approve on your Android device.' });
  A.apps.register({ id: 'safari', name: 'Safari', icon: 'safari', native: true, nativeId: 'safari', category: 'Internet', about: 'A real Android WebView browser with tabs, bookmarks and history.' });
  A.apps.register({ id: 'photos', name: 'Photos', icon: 'photos', native: true, nativeId: 'photos', category: 'Media', about: 'View the photos and videos that you choose from Android.' });
  A.apps.register({ id: 'music', name: 'Music', icon: 'music', native: true, nativeId: 'music', category: 'Media', about: 'Play local audio files that you choose from Android.' });

  A.apps.register({
    id: 'preview', name: 'Preview', icon: 'filetext', internal: true, width: 640, height: 500, minWidth: 320, minHeight: 260,
    category: 'System',
    about: 'View files from the AuroraDesk home folder.',
    mount: function (root, win, opts) {
      root.innerHTML = '';
      var app = A.util.el('div', 'app');
      var bar = A.util.el('div', 'app-toolbar');
      var back = A.util.el('button', 'au-iconbtn');
      back.innerHTML = A.icons.get('back');
      back.title = 'Back';
      var pathLabel = A.util.el('div', 'app-toolbar-title mono');
      var spacer = A.util.el('div', 'spacer');
      var editBtn = A.util.el('button', 'au-btn small');
      editBtn.textContent = 'Edit';
      var saveBtn = A.util.el('button', 'au-btn small primary');
      saveBtn.textContent = 'Save';
      saveBtn.style.display = 'none';
      bar.appendChild(back); bar.appendChild(pathLabel); bar.appendChild(spacer); bar.appendChild(editBtn); bar.appendChild(saveBtn);
      var content = A.util.el('div', 'app-scroll');
      content.style.padding = '0';
      app.appendChild(bar); app.appendChild(content);
      root.appendChild(app);

      var current = opts.path || A.fs.HOME + '/Desktop/Welcome.txt';
      var stack = [];
      var editing = false;
      var editor = null;

      function setEditVisible(visible) {
        editBtn.style.display = visible ? '' : 'none';
        saveBtn.style.display = visible && editing ? '' : 'none';
      }

      function openPath(path) {
        current = path;
        editing = false;
        pathLabel.textContent = path;
        var node = A.fs.get(path);
        if (!node) {
          content.innerHTML = '';
          content.appendChild(A.shell.emptyState('warning', 'File not found', 'The item "' + A.util.esc(path) + '" no longer exists.'));
          editBtn.style.display = 'none';
          return;
        }
        if (node.t === 'd') {
          setEditVisible(false);
          var list = A.fs.list(path) || [];
          content.innerHTML = '';
          var wrap = A.util.el('div', 'au-list');
          list.sort(function (a, b) { return (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'dir' ? -1 : 1); });
          if (!list.length) wrap.appendChild(A.shell.emptyState('folder', 'This folder is empty', 'Use the Terminal to create files here.'));
          list.forEach(function (item) {
            var row = A.util.el('button', 'au-row');
            row.innerHTML = '<span class="ar-icon">' + (item.type === 'dir' ? A.icons.get('folder') : A.icons.get('filetext')) + '</span>' +
              '<span class="ar-main"><span class="ar-title"></span><span class="ar-sub"></span></span>';
            row.querySelector('.ar-title').textContent = item.name;
            row.querySelector('.ar-sub').textContent = item.type === 'dir' ? 'Folder' : A.util.bytes(item.size);
            row.addEventListener('click', function () {
              if (item.type === 'dir') { stack.push(current); openPath(item.path); }
              else A.shell.openPreview(item.path);
            });
            wrap.appendChild(row);
          });
          content.appendChild(wrap);
          return;
        }
        content.innerHTML = '';
        var text = node.c;
        var isImage = /^data:image\//.test(text);
        var pre = A.util.el('pre');
        pre.className = 'selectable';
        pre.style.cssText = 'white-space:pre-wrap; word-break:break-word; padding:18px 20px; margin:0; font-family:var(--mono); font-size:12.5px; line-height:1.55; color:var(--text);';
        if (isImage) {
          pre.innerHTML = '';
          var img = document.createElement('img');
          img.src = text; img.style.maxWidth = '100%'; img.style.borderRadius = '8px';
          pre.appendChild(img);
          setEditVisible(false);
        } else {
          pre.textContent = text || '(This file is empty)';
          editBtn.style.display = '';
          editor = text;
        }
        content.appendChild(pre);

        editBtn.onclick = function () {
          if (editing) return;
          editing = true;
          var ta = document.createElement('textarea');
          ta.className = 'au-textarea selectable';
          ta.style.cssText = 'width:100%; height:100%; min-height:280px; border:0; border-radius:0; padding:16px 20px; background:var(--content-bg); font-family:var(--mono); font-size:12.5px;';
          ta.value = editor;
          content.innerHTML = '';
          content.appendChild(ta);
          ta.focus();
          editor = ta;
          editBtn.style.display = 'none';
          saveBtn.style.display = '';
          saveBtn.onclick = function () {
            try {
              A.fs.write(current, ta.value);
              A.toast('Saved ' + A.fs.baseName(current));
              editing = false;
              A.shell.renderDesktop();
              openPath(current);
            } catch (e) { A.toast('Could not save: ' + e.message); }
          };
        };
        setEditVisible(true);
        if (editing) saveBtn.style.display = '';
      }

      back.onclick = function () {
        if (stack.length) openPath(stack.pop());
        else { A.wm.close(win.id); }
      };
      openPath(current);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Helpers                                                             */
  /* ------------------------------------------------------------------ */
  function appBy(id) { return A.apps.get(id); }
  function appName(id) { var a = appBy(id); return a ? a.name : id; }
  function appIcon(id) { var a = appBy(id); return A.icons.app(a ? a.icon || a.id : 'file'); }
  function isTyping(e) {
    var t = e.target;
    return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }
  function closeAllPanels(except) {
    if (except !== 'menus') A.menus.close();
    if (except !== 'spotlight' && ui.spotlightOpen) closeSpotlight();
    if (except !== 'mission' && ui.missionOpen) closeMission();
    if (except !== 'notifications' && ui.notificationOpen) toggleNotificationCenter(false);
    if (except !== 'control' && ui.controlOpen) toggleControlCenter(false);
  }
  function nativeInfo() { return A.native.info(); }

  function attachLongPress(node, handler, ms) {
    var timer = null, startX = 0, startY = 0, moved = false, fired = false;
    function clear() { clearTimeout(timer); timer = null; }
    node.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      startX = e.clientX; startY = e.clientY; moved = false; fired = false;
      clear();
      timer = setTimeout(function () {
        if (!moved) { fired = true; handler(e); }
      }, ms || 550);
    });
    node.addEventListener('pointermove', function (e) {
      if (Math.abs(e.clientX - startX) > 9 || Math.abs(e.clientY - startY) > 9) { moved = true; clear(); }
    });
    ['pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach(function (evt) {
      node.addEventListener(evt, clear, true);
    });
    node.addEventListener('contextmenu', function (e) {
      if (fired) return;
      e.preventDefault();
      handler(e);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Menu bar                                                            */
  /* ------------------------------------------------------------------ */
  var SETTINGS_SECTIONS = [
    { id: 'appearance', name: 'Appearance', icon: 'sun' },
    { id: 'wallpaper', name: 'Wallpaper', icon: 'fileimg' },
    { id: 'time', name: 'Date & Time', icon: 'clock' },
    { id: 'display', name: 'Display', icon: 'desktop' },
    { id: 'sound', name: 'Sound', icon: 'volume' },
    { id: 'notifications', name: 'Notifications', icon: 'bell' },
    { id: 'keyboard', name: 'Keyboard', icon: 'grid' },
    { id: 'accessibility', name: 'Accessibility', icon: 'user' },
    { id: 'privacy', name: 'Privacy & Security', icon: 'lock' },
    { id: 'storage', name: 'Storage', icon: 'layers' },
    { id: 'dock', name: 'Dock & Desktop', icon: 'desktop' },
    { id: 'about', name: 'About This Device', icon: 'info' }
  ];

  function buildMenubar() {
    var left = $('menubar-left'), right = $('menubar-right');
    left.innerHTML = '';
    var logo = A.util.el('button', 'mb-item mb-icon');
    logo.setAttribute('aria-label', 'Aurora menu');
    logo.innerHTML = '<span class="mb-logo">' + A.icons.get('aurora') + '</span>';
    logo.addEventListener('click', function (e) {
      e.stopPropagation();
      toggleMenu(logo, systemMenuItems());
    });
    left.appendChild(logo);

    var active = A.wm.active();
    var app = active ? appBy(active.appId) : null;
    var appBtn = A.util.el('button', 'mb-item bold');
    appBtn.textContent = app ? app.name : 'Aurora';
    appBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var items = active ? A.wm.menuFor(active) : null;
      toggleMenu(appBtn, [
        { label: 'About ' + (app ? app.name : 'AuroraDesk'), action: function () { showAbout(); } },
        { sep: true },
        { label: 'System Settings…', action: function () { openSettings('appearance'); } },
        { sep: true },
        { label: active ? 'Close ' + app.name : 'Close Window', disabled: !active, shortcut: 'Ctrl+W', action: function () { if (active) A.wm.close(active.id); } },
        { label: 'Quit ' + (app ? app.name : 'AuroraDesk'), disabled: !active, action: function () { if (active) A.wm.closeApp(active.appId); } }
      ]);
    });
    left.appendChild(appBtn);

    var menus = active ? A.wm.menuFor(active) : desktopMenus();
    ['File', 'Edit', 'View', 'Go', 'Window', 'Help'].forEach(function (name) {
      if (!menus[name]) return;
      var btn = A.util.el('button', 'mb-item' + (name === 'Help' || name === 'Go' || name === 'Edit' ? ' mb-hide-sm' : ''));
      btn.textContent = name;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleMenu(btn, menus[name]);
      });
      left.appendChild(btn);
    });

    right.innerHTML = '';
    var info = nativeInfo();

    var batteryWrap = A.util.el('button', 'mb-item mb-hide-xs');
    batteryWrap.title = 'Battery';
    var pct = info.battery;
    batteryWrap.innerHTML = (pct === null || pct === undefined ? '' : '<span class="small" style="font-variant-numeric:tabular-nums">' + pct + '%</span>') +
      '<span class="mb-battery' + (pct !== null && pct <= 20 ? ' low' : '') + (info.charging ? ' charging' : '') + '"><span style="width:' + (pct === null ? 70 : Math.max(6, pct)) + '%"></span></span>';
    batteryWrap.addEventListener('click', function (e) { e.stopPropagation(); showBattery(); });
    right.appendChild(batteryWrap);

    var wifi = A.util.el('button', 'mb-item mb-icon');
    wifi.setAttribute('aria-label', 'Wi-Fi status');
    wifi.innerHTML = A.icons.get('wifi');
    wifi.title = 'Wi-Fi status';
    wifi.addEventListener('click', function (e) { e.stopPropagation(); showNetwork(); });
    right.appendChild(wifi);

    var cc = A.util.el('button', 'mb-item mb-icon');
    cc.setAttribute('aria-label', 'Control Center');
    cc.innerHTML = A.icons.get('control');
    cc.title = 'Control Center';
    cc.addEventListener('click', function (e) { e.stopPropagation(); toggleControlCenter(); });
    right.appendChild(cc);

    var search = A.util.el('button', 'mb-item mb-icon');
    search.setAttribute('aria-label', 'Search');
    search.innerHTML = A.icons.get('search');
    search.title = 'Spotlight (Alt+Space)';
    search.addEventListener('click', function (e) { e.stopPropagation(); openSpotlight(''); });
    right.appendChild(search);

    var clock = A.util.el('button', 'mb-item mb-clock');
    clock.id = 'menubar-clock';
    clock.addEventListener('click', function (e) {
      e.stopPropagation();
      var now = new Date();
      A.menus.open(e.clientX - 90, e.clientY + 14, [
        { header: A.fmt.dateLong(now) },
        { label: 'Open Calendar', action: function () { A.wm.open('calendar'); } },
        { label: 'Open Clock', action: function () { A.wm.open('clock'); } },
        { sep: true },
        { label: A.settings.clock.format === '24h' ? 'Use 12-hour time' : 'Use 24-hour time', action: function () {
          A.saveSettings({ clock: { format: A.settings.clock.format === '24h' ? '12h' : '24h' } });
          updateClock();
        } },
        { label: 'Show Seconds', checked: !!A.settings.clock.seconds, action: function () {
          A.saveSettings({ clock: { seconds: !A.settings.clock.seconds } });
          updateClock();
        } }
      ]);
    });
    right.appendChild(clock);

    var bell = A.util.el('button', 'mb-item mb-icon');
    bell.id = 'menubar-bell';
    bell.setAttribute('aria-label', 'Notifications');
    bell.innerHTML = A.icons.get('bell') + '<span class="mb-badge" style="display:none">0</span>';
    bell.title = 'Notifications';
    bell.addEventListener('click', function (e) { e.stopPropagation(); toggleNotificationCenter(); });
    right.appendChild(bell);

    updateClock();
    updateNotificationBadge();
  }

  function systemMenuItems() {
    var info = nativeInfo();
    return [
      { header: 'AuroraDesk 1.0.1' },
      { label: 'About This Device', action: showAbout },
      { label: 'System Settings…', action: function () { openSettings('appearance'); } },
      { sep: true },
      { label: 'Sleep / Lock Screen', action: lockScreen },
      { label: 'Restart Desktop', action: function () {
        A.dialog.confirm('Restart desktop?', 'Open windows close. Your notes, events, settings and files stay saved.', { confirmText: 'Restart' })
          .then(function (ok) { if (ok) { A.wm.save(); location.reload(); } });
      } },
      { sep: true },
      { label: 'Open Android Settings', disabled: !A.native.available, action: function () { A.native.openSystemSettings(''); } },
      { label: 'Close AuroraDesk', disabled: !A.native.available, action: function () {
        A.wm.save();
        A.native.call('closeDesktop');
      } },
      { sep: true },
      { label: info.native ? info.device : 'Web preview', disabled: true },
      { label: 'Android ' + (info.native ? info.android : '—') + ' · AuroraDesk ' + info.version, disabled: true }
    ];
  }

  function desktopMenus() {
    return {
      File: [
        { label: 'New Folder', shortcut: 'Ctrl+Shift+N', action: newDesktopFolder },
        { label: 'Open Home Folder', action: function () { openPreview(A.fs.HOME, { folder: true }); } },
        { sep: true },
        { label: 'Change Wallpaper…', action: function () { openSettings('wallpaper'); } }
      ],
      View: [
        { label: 'Show Mission Control', shortcut: 'Ctrl+Alt+M', action: openMission },
        { label: 'Show Desktop', action: function () { A.wm.showDesktop(); } },
        { sep: true },
        { label: 'Show Desktop Icons', checked: !!A.settings.desktop.showIcons, action: function () {
          A.saveSettings({ desktop: { showIcons: !A.settings.desktop.showIcons } });
          renderDesktop();
        } }
      ],
      Window: [
        { label: 'Mission Control', action: openMission },
        { label: 'Show Desktop', action: function () { A.wm.showDesktop(); } },
        { sep: true },
        { header: 'Desktops' }
      ].concat(A.wm.spaces.map(function (sp, i) {
        return { label: sp.name, checked: i === A.wm.currentSpace, action: function () { A.wm.switchSpace(i); } };
      })),
      Help: [
        { label: 'Keyboard Shortcuts', action: showShortcuts },
        { label: 'AuroraDesk Guide', action: function () { openPreview(A.fs.HOME + '/Documents/AuroraDesk Guide.txt'); } },
        { label: 'About AuroraDesk', action: showAbout }
      ]
    };
  }

  function toggleMenu(button, items) {
    var open = button.classList.contains('open');
    A.menus.close();
    if (open) return;
    closeAllPanels('menus');
    document.querySelectorAll('.mb-item.open').forEach(function (b) { b.classList.remove('open'); });
    button.classList.add('open');
    ui.menuOpen = true;
    var r = button.getBoundingClientRect();
    A.menus.open(r.left, r.bottom + 4, items);
    A.bus.once && A.bus.once('menu-closed', function () {
      button.classList.remove('open');
      ui.menuOpen = false;
    });
  }

  A.bus.on('menu-closed', function () {
    ui.menuOpen = false;
    document.querySelectorAll('.mb-item.open').forEach(function (b) { b.classList.remove('open'); });
  });

  function updateClock() {
    var el = $('menubar-clock');
    if (!el) return;
    var now = new Date();
    var day = now.toLocaleDateString(undefined, { weekday: 'short' }) + ' ' + now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    el.textContent = day + '  ' + A.fmt.time(now, A.settings.clock.seconds);
    var lockTime = $('lock-time');
    if (lockTime && ui.locked) lockTime.textContent = A.fmt.time(now, false);
  }

  function showAbout() {
    var info = nativeInfo();
    A.dialog.alert(
      'AuroraDesk 1.0.1',
      'A macOS-inspired desktop environment built as a real Android application. It is not macOS and it is not made by Apple.\n\n' +
      'Device: ' + (info.device || 'unknown') + '\nAndroid: ' + (info.android || '—') + ' (SDK ' + (info.sdk || '—') + ')\n' +
      'Screen: ' + info.screenW + ' × ' + info.screenH + '\nEngine: Android WebView\nVersion: ' + info.version + ' (build ' + info.build + ')' +
      (info.native ? '' : '\n\nYou are using the browser preview. Native Android features need the APK.') +
      '\n\n© 2026 AuroraDesk. All rights reserved.'
    );
  }

  function showBattery() {
    var info = nativeInfo();
    if (info.battery === null || info.battery === undefined) {
      A.dialog.alert('Battery', 'The browser preview cannot read the battery. The Android app shows the real level.');
      return;
    }
    A.dialog.alert('Battery', 'Charge: ' + info.battery + '%\n' + (info.charging ? 'Charging' : 'On battery') + '\nNetwork: ' + info.network);
  }

  function showNetwork() {
    var info = nativeInfo();
    var label = info.network === 'wifi' ? 'Wi-Fi connected' : info.network === 'cellular' ? 'Mobile data' : info.network === 'ethernet' ? 'Ethernet' : info.network === 'unknown' ? 'Web preview (Android shows the real state)' : 'Offline';
    A.dialog.confirm('Network', label + '\n\nAndroid controls Wi-Fi and mobile data. AuroraDesk shows the real state and can open the Android network panel.', {
      confirmText: 'Open Android Wi-Fi', cancelText: 'Close'
    }).then(function (ok) { if (ok) A.native.openSystemSettings('wifi'); });
  }

  function showShortcuts() {
    var rows = [
      ['Alt + Space', 'Open Spotlight search'],
      ['Ctrl + W', 'Close the active window'],
      ['Ctrl + M', 'Minimize the active window'],
      ['Ctrl + N', 'New window (apps that support it)'],
      ['Ctrl + Alt + T', 'Open Terminal'],
      ['Ctrl + Alt + M', 'Mission Control'],
      ['Ctrl + Alt + D', 'Show the desktop'],
      ['Ctrl + Alt + L', 'Lock screen'],
      ['Ctrl + Alt + S', 'Settings'],
      ['Ctrl + Alt + F', 'Finder'],
      ['Ctrl + Alt + B', 'Safari'],
      ['Ctrl + Alt + ← / →', 'Switch desktop'],
      ['F3', 'Mission Control'],
      ['Esc', 'Close menus and overlays']
    ];
    var box = A.util.el('div', 'dialog');
    box.innerHTML = '<h3>AuroraDesk keyboard shortcuts</h3><p>These work with a physical keyboard. Touch controls do the same actions.</p>';
    var wrap = A.util.el('div', 'au-group');
    wrap.style.cssText = 'margin:0 0 14px; max-height:46vh; overflow:auto;';
    rows.forEach(function (r) {
      var row = A.util.el('div', 'au-setting');
      row.style.minHeight = '36px';
      row.innerHTML = '<div class="as-main"><div class="as-title"></div></div><div class="as-control"></div>';
      row.querySelector('.as-title').textContent = r[1];
      var kbd = A.util.el('span', 'au-kbd', r[0]);
      row.querySelector('.as-control').appendChild(kbd);
      wrap.appendChild(row);
    });
    box.appendChild(wrap);
    var actions = A.util.el('div', 'dlg-actions');
    var ok = A.util.el('button', 'btn primary', 'Done');
    actions.appendChild(ok);
    box.appendChild(actions);
    var d = A.dialog.custom(box);
    ok.onclick = function () { d.close(); };
    box._esc = function () { d.close(); };
  }

  /* ------------------------------------------------------------------ */
  /* Dock                                                                */
  /* ------------------------------------------------------------------ */
  var DOCK_ORDER = ['finder', 'safari', '|', 'notes', 'calendar', 'photos', 'music', '|', 'terminal', 'calculator', 'clock', '|', 'appstore', 'settings'];

  function buildDock() {
    var dock = $('dock');
    if (!dock) return;
    dock.innerHTML = '';
    var hidden = A.settings.dock.hidden || [];
    DOCK_ORDER.forEach(function (id) {
      if (id === '|') { dock.appendChild(A.util.el('div', 'dock-sep')); return; }
      if (hidden.indexOf(id) !== -1) return;
      var app = appBy(id);
      if (!app) return;
      var btn = A.util.el('button', 'dock-item');
      btn.dataset.app = id;
      btn.setAttribute('aria-label', app.name);
      btn.innerHTML = appIcon(id) + '<span class="dock-label">' + A.util.esc(app.name) + '</span>';
      var running = A.wm.isRunning(id) || ui.nativeRunning === id;
      if (running) btn.classList.add('running');
      btn.addEventListener('click', function () {
        if (Date.now() < dockGesture.suppressClickUntil) return;
        launchApp(id);
      });
      attachLongPress(btn, function (e) { dockMenu(e, id, btn); });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); dockMenu(e, id, btn); });
      dock.appendChild(btn);
    });
    $('dock-wrap').classList.toggle('autohide', !!A.settings.dock.autohide);
    fitDock();
    resetMagnify();
    setupDockMagnify();
  }

  function dockMenu(e, id, btn) {
    var app = appBy(id);
    var running = A.wm.isRunning(id);
    var rect = btn.getBoundingClientRect();
    A.menus.open(rect.left - 40, Math.max(8, rect.top - 150), [
      { header: app.name },
      { label: 'Open', action: function () { launchApp(id); } },
      { label: 'New Window', disabled: app.native || !running, action: function () { A.wm.openEditor(id, { forceNew: true }); } },
      { label: 'Show All Windows', disabled: app.native || !running, action: function () { A.wm.restoreApp(id); } },
      { sep: true },
      { label: 'Close', disabled: !running || app.native, action: function () { A.wm.closeApp(id); } },
      { sep: true },
      { label: 'Remove from Dock', action: function () {
        var hidden = (A.settings.dock.hidden || []).slice();
        if (hidden.indexOf(id) === -1) hidden.push(id);
        A.saveSettings({ dock: { hidden: hidden } });
        buildDock();
        A.toast(app.name + ' removed from the Dock. You can add it again in Settings › Dock.');
      } }
    ]);
  }

  function launchApp(id) {
    var app = appBy(id);
    if (!app) { A.toast('This app is not installed.'); return; }
    if (app.native) {
      var ok = A.native.openApp(app.nativeId || id);
      if (ok) {
        ui.nativeRunning = id;
        A.wm.nativeRunning = id;
        refreshRunning();
      }
      return;
    }
    var dockBtn = document.querySelector('.dock-item[data-app="' + id + '"]');
    if (dockBtn) {
      dockBtn.classList.remove('bounce');
      void dockBtn.offsetWidth;
      dockBtn.classList.add('bounce');
      setTimeout(function () { dockBtn.classList.remove('bounce'); }, 650);
    }
    if (A.wm.isRunning(id)) {
      var list = A.wm.windows().filter(function (w) { return w.appId === id; });
      var minimized = list.filter(function (w) { return w.state === 'min'; });
      if (minimized.length === list.length && list.length) A.wm.restoreApp(id);
      else { var top = list[list.length - 1]; A.wm.focus(top.id); }
      return;
    }
    A.wm.open(id);
  }

  function refreshRunning() {
    document.querySelectorAll('.dock-item').forEach(function (btn) {
      var id = btn.dataset.app;
      btn.classList.toggle('running', A.wm.isRunning(id) || ui.nativeRunning === id);
    });
  }

  A.bus.on('windows-changed', function () { refreshRunning(); });
  A.bus.on('window-closed', function () { refreshRunning(); });

  /* Dock size, fit and magnification.
     Icons grow with the pointer (mouse) or a finger drag (touch). The bar
     keeps its height and the icons lift above it, like the macOS Dock. */
  var dockGesture = { dragging: false, startX: 0, moved: false, suppressClickUntil: 0 };

  function dockPrefSize() {
    var s = (A.settings && A.settings.dock && A.settings.dock.size) || 56;
    return Math.max(32, Math.min(72, s));
  }

  function dockBaseSize() {
    var dock = $('dock');
    var pref = dockPrefSize();
    if (!dock) return pref;
    var count = dock.querySelectorAll('.dock-item').length;
    var seps = dock.querySelectorAll('.dock-sep').length;
    if (!count) return pref;
    var vw = window.innerWidth;
    if (vw < 700) return Math.min(pref, vw < 420 ? 40 : 44);
    var gap = parseFloat(getComputedStyle(dock).gap) || 7;
    var room = vw - 24 - 16 - (seps * 3) - ((count + seps - 1) * gap);
    return Math.max(30, Math.min(pref, Math.floor(room / count)));
  }

  function fitDock() {
    document.documentElement.style.setProperty('--dock-icon', dockBaseSize() + 'px');
  }

  function resetMagnify() {
    var dock = $('dock');
    if (!dock) return;
    dock.querySelectorAll('.dock-item').forEach(function (item) {
      item.style.width = '';
      item.style.height = '';
      item.style.transform = '';
      item.style.zIndex = '';
      item.classList.remove('magnifying');
    });
  }

  function magnifyAt(clientX) {
    var dock = $('dock');
    if (!dock) return;
    if (!A.settings.dock.magnify) { resetMagnify(); return; }
    var cssSize = parseFloat(getComputedStyle(dock).getPropertyValue('--dock-icon'));
    var base = cssSize > 0 ? cssSize : dockBaseSize();
    var items = Array.prototype.slice.call(dock.querySelectorAll('.dock-item'));
    items.forEach(function (item) {
      var r = item.getBoundingClientRect();
      var center = r.left + r.width / 2;
      var dist = Math.abs(clientX - center);
      var scale = 1 + 0.6 * Math.exp(-Math.pow(dist / 74, 2));
      if (scale < 1.02) {
        item.style.width = '';
        item.style.height = '';
        item.style.transform = '';
        item.style.zIndex = '';
        item.classList.remove('magnifying');
        return;
      }
      item.style.width = (base * scale).toFixed(1) + 'px';
      item.style.height = (base * scale).toFixed(1) + 'px';
      item.style.transform = 'translateY(' + (-3.5 * (scale - 1) / 0.6).toFixed(2) + 'px)';
      item.style.zIndex = '3';
      item.classList.add('magnifying');
    });
  }

  function setupDockMagnify() {
    var dock = $('dock');
    if (!dock || dock._magnifyBound) return;
    dock._magnifyBound = true;
    dock.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      dockGesture.dragging = true;
      dockGesture.moved = false;
      dockGesture.startX = e.clientX;
    });
    dock.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse') { magnifyAt(e.clientX); return; }
      if (!dockGesture.dragging) return;
      if (Math.abs(e.clientX - dockGesture.startX) > 5) dockGesture.moved = true;
      if (dockGesture.moved) magnifyAt(e.clientX);
    });
    ['pointerup', 'pointercancel'].forEach(function (name) {
      dock.addEventListener(name, function () {
        if (dockGesture.moved) dockGesture.suppressClickUntil = Date.now() + 350;
        dockGesture.dragging = false;
        setTimeout(function () { if (!dockGesture.dragging) resetMagnify(); }, 140);
      });
    });
    dock.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'mouse') resetMagnify();
    });
    window.addEventListener('resize', A.util.debounce(function () { fitDock(); resetMagnify(); }, 180));
  }

  function dockAutoHide() {
    var wrap = $('dock-wrap');
    if (!wrap) return;
    if (!A.settings.dock.autohide) { wrap.classList.remove('peek'); return; }
    document.addEventListener('mousemove', function (e) {
      if (!A.settings.dock.autohide) return;
      if (e.clientY > window.innerHeight - 54) wrap.classList.add('peek');
      else if (!wrap.matches(':hover')) wrap.classList.remove('peek');
    });
    document.addEventListener('pointerdown', function (e) {
      if (!A.settings.dock.autohide) return;
      if (wrap.contains(e.target)) return;
      if (e.clientY > window.innerHeight - 54) wrap.classList.add('peek');
      else wrap.classList.remove('peek');
    });
  }

  /* ------------------------------------------------------------------ */
  /* Desktop icons                                                       */
  /* ------------------------------------------------------------------ */
  function desktopPath() { return A.fs.HOME + '/Desktop'; }

  function sortItems(items) {
    var mode = A.settings.desktop.sort;
    return items.slice().sort(function (a, b) {
      if (mode === 'kind') {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      }
      if (mode === 'date') return (b.mtime || 0) - (a.mtime || 0);
      return a.name.localeCompare(b.name, undefined, { numeric: true });
    });
  }

  function renderDesktop() {
    var wrap = $('desktop-icons');
    if (!wrap) return;
    wrap.style.display = A.settings.desktop.showIcons ? '' : 'none';
    wrap.innerHTML = '';
    var items = sortItems(A.fs.list(desktopPath()) || []);
    items.forEach(function (item) {
      var el = A.util.el('button', 'desk-item');
      el.setAttribute('role', 'listitem');
      el.dataset.path = item.path;
      el.innerHTML = '<span class="di-icon">' + (item.type === 'dir' ? A.icons.get('folder') : A.icons.get('filetext')) + '</span><span class="di-label"></span>';
      el.querySelector('.di-label').textContent = item.name;
      var open = function () {
        document.querySelectorAll('.desk-item.selected').forEach(function (x) { x.classList.remove('selected'); });
        el.classList.add('selected');
        if (item.type === 'dir') openPreview(item.path, { folder: true });
        else openPreview(item.path);
      };
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        if (e.pointerType === 'touch' || e.detail === 1 && A.util.isTouch()) { open(); }
        else {
          document.querySelectorAll('.desk-item.selected').forEach(function (x) { x.classList.remove('selected'); });
          el.classList.add('selected');
        }
      });
      el.addEventListener('dblclick', function (e) { e.stopPropagation(); open(); });
      attachLongPress(el, function (e) {
        desktopItemMenu(e, item);
      });
      el.addEventListener('contextmenu', function (e) {
        e.preventDefault(); e.stopPropagation();
        desktopItemMenu(e, item);
      });
      wrap.appendChild(el);
    });
  }

  function desktopItemMenu(e, item) {
    A.menus.open(e.clientX, e.clientY, [
      { header: item.name },
      { label: 'Open', action: function () {
        if (item.type === 'dir') openPreview(item.path, { folder: true });
        else openPreview(item.path);
      } },
      { label: 'Rename…', action: function () {
        A.dialog.prompt('Rename', 'Enter a new name for "' + item.name + '".', item.name).then(function (name) {
          if (!name || name === item.name) return;
          try { A.fs.rename(item.path, name); renderDesktop(); A.toast('Renamed.'); }
          catch (err) { A.toast('Could not rename: ' + err.message); }
        });
      } },
      { label: 'Duplicate', disabled: item.type === 'dir', action: function () {
        try {
          var base = item.name.replace(/(\.[^.]+)?$/, '');
          var ext = item.name.slice(base.length);
          var target = desktopPath() + '/' + base + ' copy' + ext;
          A.fs.copy(item.path, target);
          renderDesktop();
          A.toast('Created ' + A.fs.baseName(target));
        } catch (err) { A.toast('Could not duplicate: ' + err.message); }
      } },
      { sep: true },
      { label: 'Move to Trash', action: function () {
        try { A.fs.trash(item.path); renderDesktop(); A.toast('Moved to Trash.'); }
        catch (err) { A.toast('Could not move to Trash: ' + err.message); }
      } },
      { sep: true },
      { label: 'Get Info', action: function () {
        var st = A.fs.stat(item.path);
        A.dialog.alert(item.name, (st.type === 'dir' ? 'Folder' : 'Text file') + '\nPath: ' + st.path + '\nSize: ' + (st.type === 'dir' ? st.size + ' items' : A.util.bytes(st.size)) + '\nModified: ' + new Date(st.mtime).toLocaleString());
      } }
    ]);
  }

  function newDesktopFolder() {
    A.dialog.prompt('New Folder', 'Create a folder on the desktop.', 'Untitled Folder').then(function (name) {
      if (!name) return;
      try {
        A.fs.mkdir(desktopPath() + '/' + name);
        renderDesktop();
        A.toast('Folder created.');
      } catch (e) { A.toast('Could not create the folder: ' + e.message); }
    });
  }

  function desktopContextMenu(x, y) {
    closeAllPanels('menus');
    var items = [
      { label: 'New Folder', shortcut: 'Ctrl+Shift+N', action: newDesktopFolder },
      { label: 'Create Text File', action: function () {
        A.dialog.prompt('New Text File', 'Create a text file on the desktop.', 'Untitled.txt').then(function (name) {
          if (!name) return;
          try { A.fs.write(desktopPath() + '/' + name, ''); renderDesktop(); openPreview(desktopPath() + '/' + name); }
          catch (e) { A.toast('Could not create the file: ' + e.message); }
        });
      } },
      { sep: true },
      { label: 'Change Wallpaper…', action: function () { openSettings('wallpaper'); } },
      { header: 'Sort Desktop By' },
      { label: 'Name', checked: A.settings.desktop.sort === 'name', action: function () { A.saveSettings({ desktop: { sort: 'name' } }); renderDesktop(); } },
      { label: 'Kind', checked: A.settings.desktop.sort === 'kind', action: function () { A.saveSettings({ desktop: { sort: 'kind' } }); renderDesktop(); } },
      { label: 'Date Modified', checked: A.settings.desktop.sort === 'date', action: function () { A.saveSettings({ desktop: { sort: 'date' } }); renderDesktop(); } },
      { label: 'Clean Up', action: function () { renderDesktop(); A.toast('Desktop items sorted.'); } },
      { sep: true },
      { label: 'Show Mission Control', action: openMission },
      { label: 'Refresh Desktop', action: function () { renderDesktop(); A.toast('Desktop refreshed.'); } },
      { label: 'Open System Settings…', action: function () { openSettings('appearance'); } },
      { sep: true },
      { label: 'Toggle Light / Dark', action: toggleAppearance },
      { label: 'Lock Screen', action: lockScreen }
    ];
    A.menus.open(x, y, items);
  }

  /* ------------------------------------------------------------------ */
  /* Spotlight                                                           */
  /* ------------------------------------------------------------------ */
  function openSpotlight(prefill) {
    closeAllPanels('spotlight');
    ui.spotlightOpen = true;
    $('spotlight-layer').hidden = false;
    var input = $('spotlight-input');
    input.value = prefill || '';
    setTimeout(function () { input.focus(); }, 30);
    runSearch(input.value);
  }

  function closeSpotlight() {
    ui.spotlightOpen = false;
    $('spotlight-layer').hidden = true;
    $('spotlight-input').blur();
  }

  function settingResult(pane) {
    var section = SETTINGS_SECTIONS.filter(function (s) { return s.id === pane; })[0] || SETTINGS_SECTIONS[0];
    return {
      title: section.name, sub: 'System Settings', svg: A.icons.get(section.icon),
      run: function () { openSettings(section.id); }
    };
  }

  function runSearch(q) {
    q = String(q || '').trim();
    var results = [];
    if (!q) {
      results.push({ title: 'Mission Control', sub: 'Show every open window', svg: A.icons.get('layers'), run: openMission });
      results.push({ title: 'System Settings', sub: 'Change appearance, wallpaper and more', svg: A.icons.get('settings'), run: function () { openSettings('appearance'); } });
      results.push({ title: 'Show Desktop', sub: 'Minimize all windows', svg: A.icons.get('desktop'), run: function () { A.wm.showDesktop(); } });
      results.push({ title: 'Toggle Light / Dark', sub: 'Switch the desktop appearance', svg: A.icons.get(A.theme === 'dark' ? 'sun' : 'moon'), run: toggleAppearance });
      results.push({ title: 'Lock Screen', sub: 'Hide the desktop', svg: A.icons.get('lock'), run: lockScreen });
      A.apps.all().slice(0, 8).forEach(function (app) {
        results.push({ title: app.name, sub: 'Application', svg: appIcon(app.id), run: function () { launchApp(app.id); } });
      });
      renderSpotlight(results);
      return;
    }
    var lower = q.toLowerCase();
    A.apps.all().forEach(function (app) {
      if (app.name.toLowerCase().indexOf(lower) !== -1) {
        results.push({ title: app.name, sub: 'Application', score: app.name.toLowerCase().indexOf(lower) === 0 ? 100 : 70, svg: appIcon(app.id), run: function () { launchApp(app.id); } });
      }
    });
    SETTINGS_SECTIONS.forEach(function (s) {
      if (s.name.toLowerCase().indexOf(lower) !== -1) {
        results.push({ title: s.name, sub: 'System Settings', score: 60, svg: A.icons.get(s.icon), run: function () { openSettings(s.id); } });
      }
    });
    try {
      var notes = A.store.get('notes_v1', []);
      (Array.isArray(notes) ? notes : []).forEach(function (n) {
        if ((n.title || '').toLowerCase().indexOf(lower) !== -1 || (n.body || '').toLowerCase().indexOf(lower) !== -1) {
          results.push({ title: n.title || 'Untitled note', sub: 'Notes', score: 40, svg: appIcon('notes'), run: function () {
            if (A.notesApp && A.notesApp.open) A.notesApp.open(n.id); else A.wm.open('notes');
          } });
        }
      });
    } catch (e) { /* ignore bad note data */ }
    try {
      var events = A.store.get('calendar_v1', []);
      (Array.isArray(events) ? events : []).forEach(function (ev) {
        if ((ev.title || '').toLowerCase().indexOf(lower) !== -1) {
          results.push({ title: ev.title, sub: 'Calendar · ' + (ev.date || ''), score: 35, svg: appIcon('calendar'), run: function () {
            if (A.calendarApp && A.calendarApp.open) A.calendarApp.open(ev.id); else A.wm.open('calendar');
          } });
        }
      });
    } catch (e) { /* ignore */ }
    try {
      A.fs.search(q, A.fs.HOME).slice(0, 8).forEach(function (f) {
        results.push({ title: f.name, sub: f.path, score: 30, svg: A.icons.get(f.type === 'dir' ? 'folder' : 'filetext'), run: function () { openPreview(f.path, { folder: f.type === 'dir' }); } });
      });
    } catch (e) { /* ignore */ }
    [
      { keys: ['mission', 'control', 'windows', 'expose'], title: 'Mission Control', sub: 'Action', run: openMission, svg: A.icons.get('layers') },
      { keys: ['dark', 'light', 'appearance', 'theme'], title: 'Toggle Light / Dark', sub: 'Action', run: toggleAppearance, svg: A.icons.get(A.theme === 'dark' ? 'sun' : 'moon') },
      { keys: ['lock', 'sleep', 'screen'], title: 'Lock Screen', sub: 'Action', run: lockScreen, svg: A.icons.get('lock') },
      { keys: ['desktop', 'minimize', 'hide'], title: 'Show Desktop', sub: 'Action', run: function () { A.wm.showDesktop(); }, svg: A.icons.get('desktop') },
      { keys: ['settings', 'preferences'], title: 'System Settings', sub: 'Action', run: function () { openSettings('appearance'); }, svg: A.icons.get('settings') }
    ].forEach(function (a) {
      if (a.keys.some(function (k) { return k.indexOf(lower) !== -1; })) {
        results.push({ title: a.title, sub: a.sub, score: 20, svg: a.svg, run: a.run });
      }
    });
    results.sort(function (a, b) {
      var sa = a.score || 0, sb = b.score || 0;
      if (sa !== sb) return sb - sa;
      return a.title.localeCompare(b.title);
    });
    renderSpotlight(results.slice(0, 14), q);
  }

  function renderSpotlight(results, q) {
    ui.results = results;
    ui.spotlightIndex = 0;
    var wrap = $('spotlight-results');
    wrap.innerHTML = '';
    if (!results.length) {
      wrap.innerHTML = '<div class="spot-empty">No results for "' + A.util.esc(q) + '".</div>';
      $('spotlight-foot').textContent = 'Search apps, files, notes, events and settings';
      return;
    }
    results.forEach(function (r, i) {
      var row = A.util.el('div', 'spot-result' + (i === 0 ? ' active' : ''));
      row.setAttribute('role', 'option');
      row.innerHTML = '<span class="sr-icon">' + r.svg + '</span><span class="sr-text"><span class="sr-title"></span><span class="sr-sub"></span></span>';
      row.querySelector('.sr-title').textContent = r.title;
      row.querySelector('.sr-sub').textContent = r.sub || '';
      row.addEventListener('click', function () { closeSpotlight(); r.run(); });
      row.addEventListener('mousemove', function () { selectSpotlight(i); });
      wrap.appendChild(row);
    });
    $('spotlight-foot').textContent = results.length + ' result' + (results.length === 1 ? '' : 's') + ' · Enter to open · Esc to close';
  }

  function selectSpotlight(index) {
    ui.spotlightIndex = (index + ui.results.length) % ui.results.length;
    var rows = $('spotlight-results').querySelectorAll('.spot-result');
    rows.forEach(function (row, i) { row.classList.toggle('active', i === ui.spotlightIndex); });
    if (rows[ui.spotlightIndex] && rows[ui.spotlightIndex].scrollIntoView) {
      rows[ui.spotlightIndex].scrollIntoView({ block: 'nearest' });
    }
  }

  function runSpotlight() {
    var r = ui.results[ui.spotlightIndex];
    if (!r) return;
    closeSpotlight();
    r.run();
  }

  /* ------------------------------------------------------------------ */
  /* Notifications                                                       */
  /* ------------------------------------------------------------------ */
  function getNotifications() {
    var list = A.store.get(notesKey, []);
    return Array.isArray(list) ? list : [];
  }
  function saveNotifications(list) {
    A.store.set(notesKey, list.slice(0, 60));
    updateNotificationBadge();
  }

  A.notify = function (appId, title, body, opts) {
    opts = opts || {};
    if (!A.settings.notifications.enabled) return false;
    var perApp = (A.settings.notifications.apps || {})[appId];
    if (perApp === false) return false;
    var item = { id: A.util.uid('n'), appId: appId, title: title, body: body, ts: Date.now(), read: false };
    var list = getNotifications();
    list.unshift(item);
    saveNotifications(list);
    if (!A.settings.notifications.dnd) showBanner(item);
    if (A.settings.notifications.system && A.native.available) A.native.notify(title, body);
    if (ui.notificationOpen) renderNotificationCenter();
    return true;
  };

  function showBanner(item) {
    var wrap = $('banners');
    if (!wrap) return;
    var banner = A.util.el('div', 'banner');
    banner.innerHTML = '<span class="bn-icon">' + appIcon(item.appId) + '</span>' +
      '<span class="bn-main"><span class="bn-app"></span><span class="bn-title"></span><span class="bn-body"></span></span>' +
      '<button class="bn-close" aria-label="Dismiss">✕</button>';
    banner.querySelector('.bn-app').textContent = appName(item.appId);
    banner.querySelector('.bn-title').textContent = item.title;
    banner.querySelector('.bn-body').textContent = item.body || '';
    var timer = setTimeout(dismiss, 6500);
    function dismiss() {
      clearTimeout(timer);
      banner.classList.add('out');
      setTimeout(function () { banner.remove(); }, 230);
    }
    banner.querySelector('.bn-close').addEventListener('click', function (e) {
      e.stopPropagation(); dismiss();
    });
    banner.addEventListener('click', function () {
      dismiss();
      openApp(item.appId);
    });
    wrap.appendChild(banner);
    while (wrap.children.length > 3) wrap.firstElementChild.remove();
  }

  function openApp(appId) {
    var app = appBy(appId);
    if (!app) { A.toast('The app that sent this alert is not installed.'); return; }
    launchApp(appId);
  }

  function updateNotificationBadge() {
    var badge = document.querySelector('#menubar-bell .mb-badge');
    if (!badge) return;
    var unread = getNotifications().filter(function (n) { return !n.read; }).length;
    badge.style.display = unread ? '' : 'none';
    badge.textContent = unread > 9 ? '9+' : String(unread);
  }

  function toggleNotificationCenter(force) {
    var open = typeof force === 'boolean' ? force : !ui.notificationOpen;
    ui.notificationOpen = open;
    $('notification-center').hidden = !open;
    if (open) {
      closeAllPanels('notifications');
      ui.notificationOpen = true;
      $('notification-center').hidden = false;
      renderNotificationCenter();
    }
  }

  function renderNotificationCenter() {
    var panel = $('notification-center');
    if (!panel) return;
    var list = getNotifications();
    panel.innerHTML = '';
    var head = A.util.el('div', 'nc-head');
    head.innerHTML = '<span>Notifications</span>';
    var tools = A.util.el('div', 'row');
    var dnd = A.util.el('button', 'nc-btn', A.settings.notifications.dnd ? 'DND on' : 'Do Not Disturb');
    dnd.onclick = function (e) {
      e.stopPropagation();
      A.saveSettings({ notifications: { dnd: !A.settings.notifications.dnd } });
      renderNotificationCenter();
      if (ui.controlOpen) renderControlCenter();
    };
    var clear = A.util.el('button', 'nc-btn', 'Clear All');
    clear.onclick = function (e) {
      e.stopPropagation();
      saveNotifications([]);
      renderNotificationCenter();
    };
    tools.appendChild(dnd); tools.appendChild(clear);
    head.appendChild(tools);
    panel.appendChild(head);
    var wrap = A.util.el('div', 'nc-list');
    if (!list.length) {
      wrap.appendChild(A.util.el('div', 'nc-empty', 'No notifications.\nAlerts from AuroraDesk apps appear here.'));
    }
    list.forEach(function (item) {
      var row = A.util.el('div', 'nc-item');
      row.innerHTML = '<span class="nc-icon">' + appIcon(item.appId) + '</span>' +
        '<span class="nc-text"><span class="nc-title"></span><span class="nc-body"></span><span class="nc-time"></span></span>' +
        '<button class="nc-x" aria-label="Dismiss">✕</button>';
      row.querySelector('.nc-title').textContent = item.title;
      row.querySelector('.nc-body').textContent = item.body || '';
      row.querySelector('.nc-time').textContent = A.util.relative(item.ts);
      row.querySelector('.nc-x').onclick = function (e) {
        e.stopPropagation();
        var next = getNotifications().filter(function (n) { return n.id !== item.id; });
        saveNotifications(next);
        renderNotificationCenter();
      };
      row.onclick = function () {
        var next = getNotifications().map(function (n) { return n.id === item.id ? Object.assign({}, n, { read: true }) : n; });
        saveNotifications(next);
        toggleNotificationCenter(false);
        openApp(item.appId);
      };
      wrap.appendChild(row);
    });
    panel.appendChild(wrap);
    updateNotificationBadge();
  }

  /* ------------------------------------------------------------------ */
  /* Control Center                                                      */
  /* ------------------------------------------------------------------ */
  function toggleControlCenter(force) {
    var open = typeof force === 'boolean' ? force : !ui.controlOpen;
    ui.controlOpen = open;
    $('control-center-layer').hidden = !open;
    if (open) {
      closeAllPanels('control');
      ui.controlOpen = true;
      $('control-center-layer').hidden = false;
      renderControlCenter();
    }
  }

  function renderControlCenter() {
    var layer = $('control-center-layer');
    if (!layer) return;
    var info = nativeInfo();
    var dnd = !!A.settings.notifications.dnd;
    var brightness = A.settings.ui.brightness === undefined ? 1 : A.settings.ui.brightness;
    var volume = A.settings.sound.volume === undefined ? 60 : A.settings.sound.volume;
    layer.innerHTML = '';
    var panel = A.util.el('div', 'cc-panel');
    panel.innerHTML =
      '<div class="cc-grid">' +
        '<button class="cc-tile" data-t="wifi"><span class="cc-top"><span class="cc-dot">' + A.icons.get('wifi') + '</span><span><span class="cc-label">Wi-Fi</span><br><span class="cc-sub"></span></span></span></button>' +
        '<button class="cc-tile" data-t="bt"><span class="cc-top"><span class="cc-dot">' + A.icons.get('bluetooth') + '</span><span><span class="cc-label">Bluetooth</span><br><span class="cc-sub">Android</span></span></span></button>' +
        '<button class="cc-tile' + (dnd ? ' on' : '') + '" data-t="dnd"><span class="cc-top"><span class="cc-dot">' + A.icons.get(dnd ? 'bell' : 'moon') + '</span><span><span class="cc-label">Do Not Disturb</span><br><span class="cc-sub">' + (dnd ? 'On' : 'Off') + '</span></span></span></button>' +
        '<button class="cc-tile" data-t="theme"><span class="cc-top"><span class="cc-dot">' + A.icons.get(A.theme === 'dark' ? 'sun' : 'moon') + '</span><span><span class="cc-label">Appearance</span><br><span class="cc-sub">' + (A.theme === 'dark' ? 'Dark' : 'Light') + '</span></span></span></button>' +
      '</div>' +
      '<div class="cc-slider-row"><div class="cc-sl-top"><span>Display brightness</span><span data-v="brightness">' + Math.round(brightness * 100) + '%</span></div><input class="cc-range" type="range" min="10" max="100" value="' + Math.round(brightness * 100) + '" data-r="brightness"></div>' +
      '<div class="cc-slider-row"><div class="cc-sl-top"><span>Media volume</span><span data-v="volume">' + (A.native.available ? volume + '%' : 'Android only') + '</span></div><input class="cc-range" type="range" min="0" max="100" value="' + volume + '" data-r="volume"' + (A.native.available ? '' : ' disabled') + '></div>' +
      '<div class="cc-foot">Wi-Fi and Bluetooth are Android controls. AuroraDesk shows their real status and opens the Android panel. ' +
      '<span class="cc-link" data-open="android">Open Android settings</span></div>';

    var wifiSub = panel.querySelector('[data-t="wifi"] .cc-sub');
    wifiSub.textContent = info.network === 'wifi' ? 'Connected' : info.network === 'cellular' ? 'Mobile data' : info.network === 'ethernet' ? 'Ethernet' : info.network === 'unknown' ? 'Web preview' : 'Offline';
    if (info.network === 'wifi') panel.querySelector('[data-t="wifi"]').classList.add('on');

    panel.querySelector('[data-t="wifi"]').onclick = function () { A.native.openSystemSettings('wifi'); toggleControlCenter(false); };
    panel.querySelector('[data-t="bt"]').onclick = function () { A.native.openSystemSettings('bluetooth'); toggleControlCenter(false); };
    panel.querySelector('[data-t="dnd"]').onclick = function () {
      A.saveSettings({ notifications: { dnd: !A.settings.notifications.dnd } });
      renderControlCenter();
    };
    panel.querySelector('[data-t="theme"]').onclick = function () { toggleAppearance(); renderControlCenter(); };
    panel.querySelector('[data-open="android"]').onclick = function () { A.native.openSystemSettings(''); };

    var bRange = panel.querySelector('[data-r="brightness"]');
    bRange.addEventListener('input', function () {
      var v = Number(bRange.value) / 100;
      A.settings.ui.brightness = v;
      A.store.set('settings', A.settings);
      panel.querySelector('[data-v="brightness"]').textContent = Math.round(v * 100) + '%';
      A.native.setBrightness(v);
    });
    var vRange = panel.querySelector('[data-r="volume"]');
    vRange.addEventListener('input', function () {
      var v = Number(vRange.value);
      panel.querySelector('[data-v="volume"]').textContent = v + '%';
      A.settings.sound.volume = v;
      A.store.set('settings', A.settings);
      A.native.setVolume(v);
    });

    layer.appendChild(panel);
    setTimeout(function () {
      document.addEventListener('pointerdown', function outside(e) {
        if (!ui.controlOpen) return;
        if (panel.contains(e.target) || e.target.closest('#menubar-right')) return;
        document.removeEventListener('pointerdown', outside);
        toggleControlCenter(false);
      });
    }, 30);
  }

  function toggleAppearance() {
    var next = A.theme === 'dark' ? 'light' : 'dark';
    A.saveSettings({ appearance: next });
    A.toast('Appearance: ' + next);
    if (ui.controlOpen) renderControlCenter();
  }

  /* ------------------------------------------------------------------ */
  /* Mission Control                                                     */
  /* ------------------------------------------------------------------ */
  function openMission() {
    closeAllPanels('mission');
    ui.missionOpen = true;
    $('mission-layer').hidden = false;
    renderMission();
  }

  function closeMission() {
    ui.missionOpen = false;
    $('mission-layer').hidden = true;
  }

  function renderMission() {
    var spacesWrap = $('mission-spaces');
    var body = $('mission-body');
    spacesWrap.innerHTML = '';
    body.innerHTML = '';
    var wpCss = A.wallpapers.cssFor(A.settings.wallpaper);

    A.wm.spaces.forEach(function (sp, i) {
      var thumb = A.util.el('button', 'space-thumb' + (i === A.wm.currentSpace ? ' active' : ''));
      thumb.style.backgroundImage = wpCss;
      thumb.innerHTML = '<span class="st-name"></span>' + (A.wm.spaces.length > 1 ? '<span class="st-x" role="button" aria-label="Remove desktop">✕</span>' : '');
      thumb.querySelector('.st-name').textContent = sp.name;
      thumb.onclick = function (e) {
        if (e.target.classList.contains('st-x')) {
          e.stopPropagation();
          if (A.wm.removeSpace(i)) renderMission();
          return;
        }
        A.wm.switchSpace(i);
        closeMission();
      };
      spacesWrap.appendChild(thumb);
    });
    var add = A.util.el('button', 'space-add', '+');
    add.title = 'Add a desktop';
    add.onclick = function () { if (A.wm.addSpace()) renderMission(); };
    spacesWrap.appendChild(add);

    var wins = A.wm.windows();
    if (!wins.length) {
      var empty = A.util.el('div', 'mission-empty');
      empty.textContent = 'No windows are open. Open an app from the Dock.';
      body.appendChild(empty);
      return;
    }
    wins.forEach(function (win) {
      var card = A.util.el('div', 'mission-window' + (win.id === A.wm.activeId ? ' active' : ''));
      var head = A.util.el('div', 'mission-winhead');
      head.innerHTML = '<i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span class="t"></span>';
      head.querySelector('.t').textContent = win.title + ' · ' + A.wm.spaceName(win.space);
      var close = A.util.el('button', 'mission-close', '✕');
      close.title = 'Close window';
      close.onclick = function (e) {
        e.stopPropagation();
        A.wm.close(win.id);
        renderMission();
      };
      var bodyEl = A.util.el('div', 'mission-winbody');
      card.appendChild(head);
      card.appendChild(close);
      card.appendChild(bodyEl);
      card.onclick = function () {
        closeMission();
        A.wm.focus(win.id);
      };
      body.appendChild(card);

      requestAnimationFrame(function () {
        try {
          var clone = win.body.cloneNode(true);
          clone.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
          clone.classList.add('mission-preview');
          clone.style.width = win.w + 'px';
          clone.style.height = win.h + 'px';
          clone.style.pointerEvents = 'none';
          var scale = Math.min(bodyEl.clientWidth / Math.max(1, win.w), bodyEl.clientHeight / Math.max(1, win.h));
          clone.style.transform = 'scale(' + scale + ')';
          bodyEl.appendChild(clone);
        } catch (e) { /* a preview is optional */ }
      });
    });
  }

  function showDesktop() {
    closeAllPanels();
    A.wm.showDesktop();
    A.toast('All windows are minimized.');
  }

  /* ------------------------------------------------------------------ */
  /* Lock screen                                                         */
  /* ------------------------------------------------------------------ */
  function lockScreen() {
    ui.locked = true;
    closeAllPanels();
    $('lock-layer').hidden = false;
    $('lock-layer').style.backgroundImage = A.wallpapers.cssFor(A.settings.wallpaper);
    var now = new Date();
    $('lock-time').textContent = A.fmt.time(now, false);
    $('lock-date').textContent = A.fmt.dateLong(now);
  }
  function unlockScreen() {
    ui.locked = false;
    $('lock-layer').hidden = true;
  }

  /* ------------------------------------------------------------------ */
  /* Dialogs / settings / preview                                        */
  /* ------------------------------------------------------------------ */
  function openSettings(section) {
    A.wm.open('settings', { section: section || 'appearance' });
    setTimeout(function () { A.bus.emit('settings-open', section || 'appearance'); }, 60);
  }

  function openPreview(path, opts) {
    A.wm.open('preview', Object.assign({ path: path }, opts || {}));
  }

  A.shell = {
    emptyState: function (icon, title, message) {
      var box = A.util.el('div', 'au-empty');
      box.innerHTML = '<span class="ae-glyph">' + A.icons.get(icon || 'info') + '</span><span class="ae-title"></span><span class="ae-sub"></span>';
      box.querySelector('.ae-title').textContent = title;
      box.querySelector('.ae-sub').textContent = message || '';
      return box;
    },
    openMission: openMission,
    closeMission: closeMission,
    openSpotlight: openSpotlight,
    closeSpotlight: closeSpotlight,
    openSettings: openSettings,
    openPreview: openPreview,
    showDesktop: showDesktop,
    lock: lockScreen,
    unlock: unlockScreen,
    refreshDock: buildDock,
    refreshRunning: refreshRunning,
    renderDesktop: renderDesktop,
    notify: A.notify,
    activeWindow: function () { return A.wm.active(); },
    launch: launchApp,
    showAbout: showAbout,
    showShortcuts: showShortcuts,
    wallpaperChanged: function () {
      A.wallpapers.apply();
      if (ui.missionOpen) renderMission();
      if (ui.locked) $('lock-layer').style.backgroundImage = A.wallpapers.cssFor(A.settings.wallpaper);
    },
    newDesktopFolder: newDesktopFolder,
    refreshMenubar: buildMenubar,
    state: ui
  };

  /* ------------------------------------------------------------------ */
  /* Global events                                                       */
  /* ------------------------------------------------------------------ */
  function bindDesktopMenus() {
    var desktopEl = $('desktop');
    desktopEl.addEventListener('contextmenu', function (e) {
      if (e.target.closest('.window,.dock-wrap,.menubar,.menu,.spotlight,.mission-layer,.notification-center,.control-center-layer,.desk-item,.dialog,.sheet')) return;
      e.preventDefault();
      desktopContextMenu(e.clientX, e.clientY);
    });
    var timer = null, sx = 0, sy = 0;
    desktopEl.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.window,.dock-wrap,.menubar,.menu,.desk-item,.dialog,.sheet,.spotlight,.mission-layer,.notification-center,.control-center-layer')) return;
      sx = e.clientX; sy = e.clientY;
      clearTimeout(timer);
      timer = setTimeout(function () {
        A.menus.open(sx, sy, [
          { label: 'New Folder', action: newDesktopFolder },
          { label: 'Change Wallpaper…', action: function () { openSettings('wallpaper'); } },
          { label: 'Show Mission Control', action: openMission },
          { label: 'Refresh Desktop', action: function () { renderDesktop(); } },
          { label: 'System Settings…', action: function () { openSettings('appearance'); } }
        ]);
      }, 560);
    });
    ['pointerup', 'pointermove', 'pointercancel'].forEach(function (evt) {
      desktopEl.addEventListener(evt, function (e) {
        if (evt === 'pointermove' && Math.abs(e.clientX - sx) < 9 && Math.abs(e.clientY - sy) < 9) return;
        clearTimeout(timer);
      });
    });
    desktopEl.addEventListener('click', function (e) {
      if (e.target === desktopEl || e.target.id === 'wallpaper' || e.target.id === 'desktop-icons') {
        document.querySelectorAll('.desk-item.selected').forEach(function (x) { x.classList.remove('selected'); });
        A.menus.close();
      }
    });
  }

  function bindSpotlight() {
    var input = $('spotlight-input');
    input.addEventListener('input', A.util.debounce(function () { runSearch(input.value); }, 70));
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); selectSpotlight(ui.spotlightIndex + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); selectSpotlight(ui.spotlightIndex - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); runSpotlight(); }
      else if (e.key === 'Escape') { e.preventDefault(); closeSpotlight(); }
    });
    $('spotlight-close').onclick = closeSpotlight;
    $('spotlight-layer').addEventListener('pointerdown', function (e) {
      if (e.target === $('spotlight-layer')) closeSpotlight();
    });
  }

  function bindMission() {
    $('mission-close').onclick = closeMission;
    $('mission-desktop').onclick = function () { closeMission(); showDesktop(); };
    $('mission-layer').addEventListener('pointerdown', function (e) {
      if (e.target === $('mission-layer') || e.target.classList.contains('mission-body')) closeMission();
    });
  }

  function bindNotifications() {
    $('notification-center').addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    $('notification-center').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  }

  function bindKeyboard() {
    document.addEventListener('keydown', function (e) {
      var typing = isTyping(e);
      if (e.key === 'Escape') {
        if (A.dialog.visible()) {
          var dialogLayer = $('dialog-layer');
          var box = dialogLayer.querySelector('.dialog');
          if (box && box._esc) box._esc(); else A.dialog._close();
          return;
        }
        if (ui.menuOpen) { A.menus.close(); return; }
        if (ui.spotlightOpen) { closeSpotlight(); return; }
        if (ui.missionOpen) { closeMission(); return; }
        if (ui.notificationOpen) { toggleNotificationCenter(false); return; }
        if (ui.controlOpen) { toggleControlCenter(false); return; }
      }
      var mod = e.ctrlKey || e.metaKey;
      if (A.settings.keyboard && A.settings.keyboard.shortcuts === false) return;
      if (e.altKey && (e.code === 'Space' || e.key === ' ')) { e.preventDefault(); openSpotlight(''); return; }
      if (e.key === 'F3') { e.preventDefault(); ui.missionOpen ? closeMission() : openMission(); return; }
      if (mod && e.altKey && (e.key === 't' || e.key === 'T')) { e.preventDefault(); launchApp('terminal'); return; }
      if (mod && e.altKey && (e.key === 'm' || e.key === 'M')) { e.preventDefault(); ui.missionOpen ? closeMission() : openMission(); return; }
      if (mod && e.altKey && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); showDesktop(); return; }
      if (mod && e.altKey && (e.key === 'l' || e.key === 'L')) { e.preventDefault(); lockScreen(); return; }
      if (mod && e.altKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); openSettings('appearance'); return; }
      if (mod && e.altKey && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); launchApp('finder'); return; }
      if (mod && e.altKey && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); launchApp('safari'); return; }
      if (mod && e.altKey && e.key === 'ArrowRight') { e.preventDefault(); A.wm.switchSpace(A.wm.currentSpace + 1); A.toast(A.wm.spaceName(A.wm.spaces[A.wm.currentSpace].id)); return; }
      if (mod && e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); A.wm.switchSpace(A.wm.currentSpace - 1); A.toast(A.wm.spaceName(A.wm.spaces[A.wm.currentSpace].id)); return; }
      if (typing) return;
      var win = A.wm.active();
      if (mod && !e.shiftKey && (e.key === 'w' || e.key === 'W')) { if (win) { e.preventDefault(); A.wm.close(win.id); } return; }
      if (mod && !e.shiftKey && (e.key === 'm' || e.key === 'M')) { if (win) { e.preventDefault(); A.wm.minimize(win.id); } return; }
      if (mod && !e.shiftKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        if (win) A.wm.openEditor(win.appId, { forceNew: true }); else newDesktopFolder();
        return;
      }
      if (mod && e.shiftKey && (e.key === 'N' || e.key === 'n')) { e.preventDefault(); newDesktopFolder(); return; }
      if (e.key === 'Tab' && mod) { e.preventDefault(); A.wm.cycle(); return; }
    });
  }

  function bindShell() {
    bindDesktopMenus();
    bindSpotlight();
    bindMission();
    bindNotifications();
    bindKeyboard();
    $('lock-unlock').onclick = unlockScreen;
    $('lock-layer').addEventListener('click', function (e) { if (e.target === $('lock-layer')) unlockScreen(); });
    $('control-center-layer').addEventListener('pointerdown', function (e) {
      if (e.target === $('control-center-layer')) toggleControlCenter(false);
    });
    $('notification-center').addEventListener('click', function (e) {
      if (e.target === $('notification-center')) toggleNotificationCenter(false);
    });
    document.addEventListener('pointerdown', function (e) {
      if (ui.notificationOpen && !e.target.closest('#notification-center, #menubar-bell')) toggleNotificationCenter(false);
      if (ui.missionOpen && !e.target.closest('#mission-layer')) closeMission();
    });
    A.ticker.onSecond(function () { updateClock(); });
    A.bus.on('menubar-update', function () { buildMenubar(); });
    A.bus.on('window-opened', function () { refreshRunning(); });
    A.bus.on('window-state', function () { refreshRunning(); });
    A.bus.on('settings-open', function () { });
    A.bus.on('spaces-changed', function () { if (ui.missionOpen) renderMission(); });
    A.bus.on('fs-changed', function () { renderDesktop(); });
    A.bus.on('settings', function () {
      buildDock();
      renderDesktop();
      if (ui.controlOpen) renderControlCenter();
    });
    window.addEventListener('resize', A.util.debounce(function () {
      if (ui.missionOpen) renderMission();
    }, 220));
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { A.native.info(true); buildMenubar(); }
    });
  }

  /* ------------------------------------------------------------------ */
  /* Android lifecycle hooks                                             */
  /* ------------------------------------------------------------------ */
  global.AuroraShell = {
    setInsets: function (top, bottom) {
      var changed = document.documentElement.style.getPropertyValue('--inset-top') !== (top + 'px');
      document.documentElement.style.setProperty('--inset-top', (top || 0) + 'px');
      document.documentElement.style.setProperty('--inset-bottom', (bottom || 0) + 'px');
      if (changed && A.wm) setTimeout(function () { A.wm.clampAll(); }, 60);
    },
    onBack: function () {
      if (A.dialog.visible()) {
        var box = $('dialog-layer').querySelector('.dialog');
        if (box && box._esc) box._esc(); else A.dialog._close();
        return true;
      }
      if (ui.menuOpen) { A.menus.close(); return true; }
      if (ui.spotlightOpen) { closeSpotlight(); return true; }
      if (ui.missionOpen) { closeMission(); return true; }
      if (ui.notificationOpen) { toggleNotificationCenter(false); return true; }
      if (ui.controlOpen) { toggleControlCenter(false); return true; }
      if (ui.locked) { unlockScreen(); return true; }
      var win = A.wm.active();
      if (win) { A.wm.minimize(win.id); return true; }
      return false;
    },
    onPause: function () {
      A.wm.save();
    },
    onResume: function () {
      A.native.info(true);
      if (ui.nativeRunning) {
        ui.nativeRunning = null;
        A.wm.nativeRunning = null;
        refreshRunning();
      }
      buildMenubar();
      A.native.syncTheme();
    },
    onShutdown: function () {
      A.wm.save();
    },
    booted: false
  };

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  function boot() {
    try {
      A.fs.load();
      A.applySettings(true);
      A.native.syncTheme();

      if (A.util.isTouch()) document.body.classList.add('is-touch');

      A.wm.spaces = [{ id: 'space-1', name: 'Desktop 1' }];
      /* Build the shell before restoring windows so the work area is correct. */
      buildMenubar();
      buildDock();
      renderDesktop();
      dockAutoHide();
      bindShell();
      A.wm.restoreLayout();
      refreshRunning();

      $('lock-time').textContent = A.fmt.time(new Date(), false);
      $('lock-date').textContent = A.fmt.dateLong(new Date());

      setTimeout(function () {
        var cover = $('boot-cover');
        if (cover) cover.classList.add('gone');
        global.AuroraShell.booted = true;
      }, 420);

      if (!A.native.available) {
        setTimeout(function () {
          A.toast('Browser preview: native Android apps need the installed APK.', 3800);
        }, 1100);
      }
    } catch (err) {
      console.error('AuroraDesk boot failed', err);
      var cover = $('boot-cover');
      if (cover) cover.innerHTML = '<div style="color:#fff;padding:20px;font:13px sans-serif;text-align:center">AuroraDesk could not start.<br>' + A.util.esc(err.message) + '</div>';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
