/* System Settings. Every control changes a real setting and is stored on the device. */
(function () {
  'use strict';
  var A = window.A;

  function h(tag, cls, text) { return A.util.el(tag, cls, text); }
  function app() { return A.apps.get('settings'); }

  var PANES = [
    { id: 'appearance', name: 'Appearance', icon: 'sun' },
    { id: 'wallpaper', name: 'Wallpaper', icon: 'fileimg' },
    { id: 'time', name: 'Date & Time', icon: 'clock' },
    { id: 'display', name: 'Display', icon: 'desktop' },
    { id: 'sound', name: 'Sound', icon: 'volume' },
    { id: 'notifications', name: 'Notifications', icon: 'bell' },
    { id: 'dock', name: 'Dock & Desktop', icon: 'layers' },
    { id: 'keyboard', name: 'Keyboard', icon: 'grid' },
    { id: 'accessibility', name: 'Accessibility', icon: 'user' },
    { id: 'privacy', name: 'Privacy & Security', icon: 'lock' },
    { id: 'storage', name: 'Storage', icon: 'layers' },
    { id: 'about', name: 'About', icon: 'info' }
  ];

  var ACCENTS = ['#2F7BFF', '#34C759', '#FF9F0A', '#FF453A', '#BF5AF2', '#FF2D55', '#5AC8FA', '#8E8E93'];

  function buildInfo(win) {
    var body = win.body;
    body.innerHTML = '';
    var wrap = h('div', 'app');
    var head = h('div', 'app-toolbar');
    head.innerHTML = '<div class="app-toolbar-title" style="font-size:14px">System Settings</div><div class="spacer"></div>';
    var searchWrap = h('div', 'au-search');
    searchWrap.innerHTML = A.icons.get('search');
    var search = h('input', 'au-input');
    search.placeholder = 'Search settings';
    search.setAttribute('aria-label', 'Search settings');
    searchWrap.appendChild(search);
    head.appendChild(searchWrap);
    wrap.appendChild(head);
    var main = h('div', 'app-main');
    var side = h('div', 'app-sidebar');
    var content = h('div', 'app-scroll');
    content.style.flex = '1';
    content.style.background = 'var(--content-bg)';
    main.appendChild(side); main.appendChild(content);
    wrap.appendChild(main);
    body.appendChild(wrap);

    var current = 'appearance';

    function renderSidebar() {
      side.innerHTML = '';
      var header = h('div', 'sb-header', 'Settings');
      side.appendChild(header);
      PANES.forEach(function (p) {
        var btn = h('button', 'sb-row' + (p.id === current ? ' active' : ''));
        btn.innerHTML = '<span class="sb-glyph">' + A.icons.get(p.icon) + '</span><span></span>';
        btn.querySelector('span:last-child').textContent = p.name;
        btn.onclick = function () { show(p.id); };
        side.appendChild(btn);
      });
    }

    function setting(title, sub, control) {
      var row = h('div', 'au-setting');
      var mainEl = h('div', 'as-main');
      mainEl.appendChild(h('div', 'as-title', title));
      if (sub) mainEl.appendChild(h('div', 'as-sub', sub));
      row.appendChild(mainEl);
      if (control) {
        var c = h('div', 'as-control');
        if (typeof control === 'string') {
          var t = h('span', 'muted small', control);
          c.appendChild(t);
        } else c.appendChild(control);
        row.appendChild(c);
      }
      return row;
    }

    function group(rows) {
      var g = h('div', 'au-group');
      rows.forEach(function (r) { if (r) g.appendChild(r); });
      return g;
    }

    function section(title) { return h('div', 'au-section-title', title); }

    function toggle(value, onChange) {
      var b = h('button', 'au-switch' + (value ? ' on' : ''));
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', value ? 'true' : 'false');
      b.onclick = function () {
        value = !value;
        b.classList.toggle('on', value);
        b.setAttribute('aria-checked', value ? 'true' : 'false');
        onChange(value);
      };
      return b;
    }

    function slider(min, max, step, value, onInput, format) {
      var wrap = h('div', 'col');
      wrap.style.minWidth = '150px';
      var input = h('input', 'au-range');
      input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
      var label = h('div', 'small muted', (format ? format(value) : value));
      label.style.textAlign = 'right';
      input.oninput = function () {
        label.textContent = format ? format(Number(input.value)) : input.value;
        onInput(Number(input.value));
      };
      wrap.appendChild(input); wrap.appendChild(label);
      return wrap;
    }

    function select(options, value, onChange) {
      var sel = h('select', 'au-select');
      options.forEach(function (o) {
        var opt = document.createElement('option');
        opt.value = o.value; opt.textContent = o.label;
        if (String(o.value) === String(value)) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.onchange = function () { onChange(sel.value); };
      return sel;
    }

    function segmented(items, value, onChange) {
      var seg = h('div', 'au-seg');
      items.forEach(function (it) {
        var b = h('button', it.value === value ? 'active' : '', it.label);
        b.onclick = function () {
          seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          onChange(it.value);
        };
        seg.appendChild(b);
      });
      return seg;
    }

    function show(pane) {
      if (!PANES.some(function (p) { return p.id === pane; })) pane = 'appearance';
      current = pane;
      renderSidebar();
      content.innerHTML = '';
      content.scrollTop = 0;
      var paneTitle = h('div', '', PANES.filter(function (p) { return p.id === pane; })[0].name);
      paneTitle.style.cssText = 'font-size:19px; font-weight:750; padding:18px 16px 2px; letter-spacing:-.01em;';
      content.appendChild(paneTitle);
      var s = A.settings;
      var info = A.native.info();

      if (pane === 'appearance') {
        content.appendChild(section('Appearance'));
        content.appendChild(group([
          setting('Theme', 'Light, dark, or follow the device.', segmented([
            { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Auto' }
          ], s.appearance, function (v) {
            A.saveSettings({ appearance: v });
            A.toast('Theme set to ' + v);
            show('appearance');
          })),
          setting('Accent colour', 'Used for selections, buttons and highlights.', (function () {
            var wrap = h('div', 'row wrap');
            ACCENTS.forEach(function (c) {
              var dot = h('button');
              dot.style.cssText = 'width:22px;height:22px;border-radius:50%;background:' + c + ';border:2px solid ' + (s.accent === c ? '#fff' : 'transparent') + ';box-shadow:0 0 0 1px rgba(0,0,0,.18)';
              dot.title = c;
              dot.onclick = function () { A.saveSettings({ accent: c }); show('appearance'); };
              wrap.appendChild(dot);
            });
            return wrap;
          })()),
          setting('Text size', 'Scales the desktop and all app text.', slider(0.9, 1.3, 0.05, s.ui.textScale, function (v) {
            A.saveSettings({ ui: { textScale: v } }, true);
          }, function (v) { return Math.round(v * 100) + '%'; })),
          setting('Reduce motion', 'Turns off most window and menu animations.', toggle(!!s.ui.reduceMotion, function (v) {
            A.saveSettings({ ui: { reduceMotion: v } });
          })),
          setting('Increase contrast', 'Stronger borders for easier reading.', toggle(!!s.ui.highContrast, function (v) {
            A.saveSettings({ ui: { highContrast: v } });
          }))
        ]));
        var reset = h('div', 'au-group');
        var b = h('button', 'au-btn', 'Reset appearance');
        b.style.margin = '12px 16px';
        b.onclick = function () {
          A.saveSettings({ appearance: 'auto', accent: '#2F7BFF', ui: { textScale: 1, reduceMotion: false, highContrast: false } });
          A.toast('Appearance reset.');
          show('appearance');
        };
        reset.appendChild(b);
        content.appendChild(reset);
      }

      if (pane === 'wallpaper') {
        content.appendChild(section('Current wallpaper'));
        var preview = h('div');
        preview.style.cssText = 'height:170px;margin:0 16px 8px;border-radius:12px;border:1px solid var(--field-border);background-size:cover;background-position:center;background-image:' + A.wallpapers.cssFor(s.wallpaper);
        content.appendChild(preview);
        var pick = h('button', 'au-btn', 'Choose an image from this device…');
        pick.style.margin = '8px 16px 4px';
        var fileInput = document.createElement('input');
        fileInput.type = 'file'; fileInput.accept = 'image/*'; fileInput.style.display = 'none';
        fileInput.onchange = function () {
          var f = fileInput.files && fileInput.files[0];
          if (!f) return;
          pick.textContent = 'Reading image…';
          A.wallpapers.setCustom(f, function (err) {
            pick.textContent = 'Choose an image from this device…';
            if (!err) { A.toast('Wallpaper saved.'); show('wallpaper'); }
          });
        };
        pick.onclick = function () { fileInput.click(); };
        content.appendChild(pick);
        content.appendChild(fileInput);
        content.appendChild(section('Built-in wallpapers'));
        var grid = h('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;padding:0 16px 14px;';
        A.WALLPAPERS.forEach(function (wp) {
          var card = h('button', 'au-card');
          card.style.padding = '0';
          card.style.overflow = 'hidden';
          card.style.border = s.wallpaper.kind === 'preset' && s.wallpaper.id === wp.id ? '2px solid var(--accent)' : '1px solid var(--field-border)';
          var thumb = h('div');
          thumb.style.cssText = 'height:74px;background-image:' + wp.css + ';background-size:cover;background-position:center;';
          var label = h('div', 'small', wp.name);
          label.style.cssText = 'padding:7px 9px;text-align:left;font-weight:600';
          card.appendChild(thumb); card.appendChild(label);
          card.onclick = function () { A.wallpapers.setPreset(wp.id); show('wallpaper'); A.bus.emit('wallpaper-changed'); };
          grid.appendChild(card);
        });
        content.appendChild(grid);
        content.appendChild(section('Display options'));
        content.appendChild(group([
          setting('Fit', 'How the picture fills the screen.', select([
            { value: 'cover', label: 'Fill screen' },
            { value: 'fit', label: 'Fit' },
            { value: 'fill', label: 'Stretch' },
            { value: 'center', label: 'Centre' },
            { value: 'tile', label: 'Tile' }
          ], s.wallpaper.fit, function (v) {
            A.settings.wallpaper.fit = v;
            A.saveSettings({ wallpaper: A.settings.wallpaper });
            A.wallpapers.apply();
            A.bus.emit('wallpaper-changed');
          })),
          setting('Darken', 'Adds a dark layer for better icon contrast.', slider(0, 0.6, 0.02, s.wallpaper.dim || 0, function (v) {
            A.settings.wallpaper.dim = v;
            A.saveSettings({ wallpaper: A.settings.wallpaper }, true);
            A.wallpapers.apply();
          }, function (v) { return Math.round(v * 100) + '%'; }))
        ]));
      }

      if (pane === 'time') {
        content.appendChild(section('Clock'));
        content.appendChild(group([
          setting('24-hour time', 'Show the menu bar clock in 24-hour form.', toggle(s.clock.format === '24h', function (v) {
            A.saveSettings({ clock: { format: v ? '24h' : '12h' } });
          })),
          setting('Show seconds', 'Adds seconds to the menu bar clock.', toggle(!!s.clock.seconds, function (v) {
            A.saveSettings({ clock: { seconds: v } });
          })),
          setting('Time zone', 'The clock follows the Android device time zone.', new Date().toLocaleTimeString(undefined, { timeZoneName: 'short' }).split(' ').pop())
        ]));
        var d = h('div', 'au-group');
        var b = h('button', 'au-btn', 'Open Android date and time settings');
        b.style.margin = '12px 16px';
        b.onclick = function () { A.native.openSystemSettings(''); };
        d.appendChild(b);
        content.appendChild(d);
      }

      if (pane === 'display') {
        content.appendChild(section('Screen'));
        content.appendChild(group([
          setting('Device screen', info.native ? info.screenW + ' × ' + info.screenH + ' px' : window.screen.width + ' × ' + window.screen.height + ' px', ''),
          setting('Android version', info.native ? info.android + ' (SDK ' + info.sdk + ')' : 'Browser preview', ''),
          setting('Phone full screen', 'Open new windows maximized on small screens.', toggle(s.ui.phoneFullscreen !== false, function (v) {
            A.saveSettings({ ui: { phoneFullscreen: v } });
          })),
          setting('Reduce motion', 'Use fewer animations.', toggle(!!s.ui.reduceMotion, function (v) {
            A.saveSettings({ ui: { reduceMotion: v } });
          }))
        ]));
        var a = h('div', 'au-group');
        var ab = h('button', 'au-btn', 'Open Android display settings');
        ab.style.margin = '12px 16px';
        ab.onclick = function () { A.native.openSystemSettings('display'); };
        a.appendChild(ab);
        content.appendChild(a);
      }

      if (pane === 'sound') {
        content.appendChild(section('Output'));
        content.appendChild(group([
          setting('Media volume', 'Changes the real Android media volume.', slider(0, 100, 1, s.sound.volume === undefined ? 60 : s.sound.volume, function (v) {
            A.settings.sound.volume = v;
            A.store.set('settings', A.settings);
            A.native.setVolume(v);
          }, function (v) { return v + '%'; })),
          setting('Alert sounds', 'Play a short sound for AuroraDesk alerts.', toggle(s.sound.alerts !== false, function (v) {
            A.saveSettings({ sound: { alerts: v } });
          })),
          setting('Test alert', 'Send a notification to check your settings.', (function () {
            var b = h('button', 'au-btn small', 'Send');
            b.onclick = function () { A.notify('settings', 'Test alert', 'Notifications work. This alert was created by System Settings.'); };
            return b;
          })())
        ]));
        var g = h('div', 'au-group');
        var b = h('button', 'au-btn', 'Open Android sound settings');
        b.style.margin = '12px 16px';
        b.onclick = function () { A.native.openSystemSettings('sound'); };
        g.appendChild(b);
        content.appendChild(g);
      }

      if (pane === 'notifications') {
        content.appendChild(section('AuroraDesk alerts'));
        content.appendChild(group([
          setting('Allow notifications', 'Show banners and keep alerts in Notification Center.', toggle(s.notifications.enabled, function (v) {
            A.saveSettings({ notifications: { enabled: v } });
          })),
          setting('Android notification bar', 'Also send alerts to the Android notification bar.', A.native.available ? toggle(!!s.notifications.system, function (v) {
            A.saveSettings({ notifications: { system: v } });
            if (v) A.native.requestNotifications();
          }) : h('span', 'muted small', 'Android app only')),
          setting('Do Not Disturb', 'Stop banners. Alerts still go to Notification Center.', toggle(!!s.notifications.dnd, function (v) {
            A.saveSettings({ notifications: { dnd: v } });
            if (A.shell && A.shell.state.controlOpen) A.bus.emit('settings');
          })),
          setting('Android permission', 'Android controls the notification permission.', (function () {
            var b = h('button', 'au-btn small', 'Request');
            b.disabled = !A.native.available;
            b.onclick = function () {
              var r = A.native.requestNotifications();
              if (r.ok && r.granted) A.toast('Notifications are allowed.');
              else A.toast('Android will show a permission prompt.');
            };
            return b;
          })())
        ]));
        content.appendChild(section('Per app'));
        var appsGroup = h('div', 'au-group');
        ['finder', 'safari', 'photos', 'music', 'notes', 'calendar', 'clock', 'terminal', 'calculator', 'appstore', 'settings'].forEach(function (id) {
          var def = A.apps.get(id);
          if (!def) return;
          var allowed = (s.notifications.apps || {})[id] !== false;
          appsGroup.appendChild(setting(def.name, def.native ? 'Native app alerts' : 'Desktop app alerts', toggle(allowed, function (v) {
            var map = Object.assign({}, s.notifications.apps || {});
            map[id] = v;
            A.saveSettings({ notifications: { apps: map } });
          })));
        });
        content.appendChild(appsGroup);
        var clearG = h('div', 'au-group');
        var cb = h('button', 'au-btn', 'Clear all notifications');
        cb.style.margin = '12px 16px';
        cb.onclick = function () {
          A.store.set('notifications_v1', []);
          if (A.shell) A.shell.refreshMenubar();
          A.toast('Notification Center cleared.');
        };
        clearG.appendChild(cb);
        content.appendChild(clearG);
      }

      if (pane === 'dock') {
        content.appendChild(section('Dock'));
        content.appendChild(group([
          setting('Icon size', 'Changes the Dock on every screen.', slider(40, 72, 2, s.dock.size || 52, function (v) {
            A.saveSettings({ dock: { size: v } }, true);
            document.documentElement.style.setProperty('--dock-icon', v + 'px');
          }, function (v) { return v + ' px'; })),
          setting('Magnification', 'Enlarge icons near the mouse pointer.', toggle(!!s.dock.magnify, function (v) {
            A.saveSettings({ dock: { magnify: v } });
          })),
          setting('Automatically hide the Dock', 'Reveal it by moving to the bottom edge.', toggle(!!s.dock.autohide, function (v) {
            A.saveSettings({ dock: { autohide: v } });
            A.shell.refreshDock();
          }))
        ]));
        content.appendChild(section('Hidden apps'));
        var hidden = s.dock.hidden || [];
        var hg = h('div', 'au-group');
        A.apps.all().forEach(function (def) {
          if (def.id === 'preview') return;
          var isHidden = hidden.indexOf(def.id) !== -1;
          hg.appendChild(setting(def.name, isHidden ? 'Not in the Dock' : 'In the Dock', toggle(!isHidden, function (v) {
            var next = (A.settings.dock.hidden || []).slice();
            if (v) next = next.filter(function (x) { return x !== def.id; });
            else if (next.indexOf(def.id) === -1) next.push(def.id);
            A.saveSettings({ dock: { hidden: next } });
            A.shell.refreshDock();
          })));
        });
        content.appendChild(hg);
        content.appendChild(section('Desktop'));
        content.appendChild(group([
          setting('Show desktop icons', 'Show files from your home Desktop folder.', toggle(!!s.desktop.showIcons, function (v) {
            A.saveSettings({ desktop: { showIcons: v } });
          })),
          setting('Sort desktop by', 'Applies immediately.', select([
            { value: 'name', label: 'Name' }, { value: 'kind', label: 'Kind' }, { value: 'date', label: 'Date modified' }
          ], s.desktop.sort, function (v) {
            A.saveSettings({ desktop: { sort: v } });
          }))
        ]));
      }

      if (pane === 'keyboard') {
        content.appendChild(section('Shortcuts'));
        content.appendChild(group([
          setting('Keyboard shortcuts', 'Use a physical keyboard with AuroraDesk.', toggle(!!(s.keyboard && s.keyboard.shortcuts !== false), function (v) {
            A.saveSettings({ keyboard: { shortcuts: v } });
          }))
        ]));
        var kbdGroup = h('div', 'au-group');
        [
          ['Alt + Space', 'Spotlight'],
          ['Ctrl + W', 'Close window'],
          ['Ctrl + M', 'Minimize window'],
          ['Ctrl + Alt + T', 'Terminal'],
          ['Ctrl + Alt + M', 'Mission Control'],
          ['Ctrl + Alt + D', 'Show desktop'],
          ['Ctrl + Alt + L', 'Lock screen'],
          ['Ctrl + Alt + ← / →', 'Switch desktop']
        ].forEach(function (r) {
          var row = h('div', 'au-setting');
          row.innerHTML = '<div class="as-main"><div class="as-title"></div></div><div class="as-control"></div>';
          row.querySelector('.as-title').textContent = r[1];
          var k = h('span', 'au-kbd', r[0]);
          row.querySelector('.as-control').appendChild(k);
          kbdGroup.appendChild(row);
        });
        content.appendChild(kbdGroup);
        var g = h('div', 'au-group');
        var b = h('button', 'au-btn', 'Open Android keyboard settings');
        b.style.margin = '12px 16px';
        b.onclick = function () { A.native.openSystemSettings('keyboard'); };
        g.appendChild(b);
        content.appendChild(g);
      }

      if (pane === 'accessibility') {
        content.appendChild(section('Vision'));
        content.appendChild(group([
          setting('Larger text', 'Scale text across the desktop.', slider(0.9, 1.3, 0.05, s.ui.textScale, function (v) {
            A.saveSettings({ ui: { textScale: v } }, true);
          }, function (v) { return Math.round(v * 100) + '%'; })),
          setting('Increase contrast', 'Stronger borders and clearer controls.', toggle(!!s.ui.highContrast, function (v) {
            A.saveSettings({ ui: { highContrast: v } });
          })),
          setting('Reduce motion', 'Stop window and menu animations.', toggle(!!s.ui.reduceMotion, function (v) {
            A.saveSettings({ ui: { reduceMotion: v } });
          }))
        ]));
        content.appendChild(section('Touch'));
        content.appendChild(group([
          setting('Comfortable touch targets', 'Buttons are at least 40 px tall in the Dock, menus and apps.', 'Always on'),
          setting('Android accessibility', 'TalkBack, font size and other system tools live in Android.', (function () {
            var b = h('button', 'au-btn small', 'Open');
            b.onclick = function () { A.native.openSystemSettings('accessibility'); };
            return b;
          })())
        ]));
      }

      if (pane === 'privacy') {
        content.appendChild(section('What AuroraDesk can access'));
        var expl = h('div', 'au-group');
        [
          ['Notifications', 'Optional. You can deny the Android permission; in-app alerts still work.'],
          ['Exact alarms', 'Optional. Used only for alarms you create in Clock.'],
          ['Storage', 'Finder, Photos and Music open only the files and folders that you pick with the Android picker.'],
          ['Network', 'Safari uses the internet when you open a page. No other app sends data anywhere.'],
          ['Location, contacts, microphone, camera', 'Not requested and not used.']
        ].forEach(function (r) {
          expl.appendChild(setting(r[0], r[1], ''));
        });
        content.appendChild(expl);
        var g = h('div', 'au-group');
        var ob = h('button', 'au-btn', 'Open Android app settings');
        ob.style.margin = '12px 16px';
        ob.onclick = function () { A.native.openSystemSettings('apps'); };
        g.appendChild(ob);
        content.appendChild(g);
        content.appendChild(section('Your data'));
        var dg = h('div', 'au-group');
        var row = h('div', 'au-setting');
        row.innerHTML = '<div class="as-main"><div class="as-title">Delete all AuroraDesk data</div><div class="as-sub">Notes, events, files, settings and browser data on this device are removed. This cannot be undone.</div></div>';
        var del = h('button', 'au-btn small danger', 'Delete…');
        del.onclick = function () {
          A.dialog.confirm('Delete all data?', 'This removes notes, events, desktop files, settings and saved browser data from AuroraDesk on this device. Android files that you picked in Finder are not deleted.', { danger: true, confirmText: 'Delete everything' })
            .then(function (ok) {
              if (!ok) return;
              A.store.clearAll();
              try { localStorage.clear(); } catch (e) { /* ignore */ }
              A.toast('Data cleared. Reloading…');
              setTimeout(function () { location.reload(); }, 700);
            });
        };
        row.querySelector('.as-main').appendChild(del);
        dg.appendChild(row);
        content.appendChild(dg);
      }

      if (pane === 'storage') {
        var usage = A.store.usage();
        content.appendChild(section('AuroraDesk storage'));
        content.appendChild(group([
          setting('Desktop data', A.util.bytes(usage.bytes) + ' in ' + usage.keys + ' saved items', usage.persistent ? 'Saved on device' : 'Memory only'),
          setting('Browser data', 'Bookmarks and history are stored by the native Safari app.', 'Android app'),
          setting('Photos and music', 'Files you picked stay in Android storage. AuroraDesk keeps only their addresses.', '')
        ]));
        var bar = h('div');
        bar.style.cssText = 'height:8px;border-radius:4px;background:var(--field-bg);margin:4px 16px 16px;overflow:hidden;';
        var fill = h('div');
        var pct = Math.min(100, (usage.bytes / (5 * 1024 * 1024)) * 100);
        fill.style.cssText = 'height:100%;width:' + pct.toFixed(1) + '%;background:var(--accent);border-radius:4px;';
        bar.appendChild(fill);
        content.appendChild(bar);
        content.appendChild(section('Android storage'));
        var infoG = h('div', 'au-group');
        var nativeRow = setting('Device storage', 'Tap refresh to read the real free space.', (function () {
          var b = h('button', 'au-btn small', 'Refresh');
          b.onclick = function () {
            var r = A.native.storageInfo();
            if (r.ok) A.dialog.alert('Storage', 'Free: ' + A.util.bytes(r.free) + '\nTotal: ' + A.util.bytes(r.total) + '\nAuroraDesk app data: ' + A.util.bytes(r.appUsed));
            else A.toast('Storage information is available in the Android app only.');
          };
          return b;
        })());
        infoG.appendChild(nativeRow);
        content.appendChild(infoG);
        content.appendChild(section('Clean up'));
        var cg = h('div', 'au-group');
        var trashBtn = h('button', 'au-btn');
        trashBtn.textContent = 'Empty Trash';
        trashBtn.style.margin = '12px 16px';
        trashBtn.onclick = function () {
          A.dialog.confirm('Empty Trash?', 'Files in /Users/aurora/.Trash are deleted permanently.', { danger: true, confirmText: 'Empty Trash' })
            .then(function (ok) {
              if (!ok) return;
              try {
                var list = A.fs.list(A.fs.HOME + '/.Trash') || [];
                list.forEach(function (item) { A.fs.rm(item.path, true); });
                A.toast('Trash emptied.');
                A.shell.renderDesktop();
              } catch (e) { A.toast('Could not empty the Trash: ' + e.message); }
            });
        };
        cg.appendChild(trashBtn);
        content.appendChild(cg);
        content.appendChild(section('Reset'));
        var rg = h('div', 'au-group');
        var resetFs = h('button', 'au-btn danger');
        resetFs.textContent = 'Reset desktop files';
        resetFs.style.margin = '12px 16px';
        resetFs.onclick = function () {
          A.dialog.confirm('Reset desktop files?', 'The virtual home folder returns to its first-run state. Other settings and notes stay.', { danger: true, confirmText: 'Reset files' })
            .then(function (ok) {
              if (!ok) return;
              A.fs.reset();
              A.shell.renderDesktop();
              A.toast('Desktop files reset.');
              show('storage');
            });
        };
        rg.appendChild(resetFs);
        content.appendChild(rg);
      }

      if (pane === 'about') {
        content.appendChild(section('AuroraDesk'));
        var card = h('div', 'au-card');
        card.style.margin = '0 16px 14px';
        card.innerHTML = '<div style="display:flex;gap:13px;align-items:center">' +
          '<span style="width:56px;height:56px;border-radius:14px;background:linear-gradient(145deg,#66b8ff,#2f6bff 60%,#123a9e);display:flex;align-items:center;justify-content:center;font-size:25px;font-weight:800;color:#fff">A</span>' +
          '<span><span style="font-size:16px;font-weight:700">AuroraDesk</span><br><span class="muted small">Version ' + A.util.esc(info.version) + ' · build ' + A.util.esc(info.build) + '</span></span></div>' +
          '<p class="small muted" style="margin:13px 0 0;line-height:1.5">A macOS-inspired desktop environment that runs as a real Android application. It is an original project and is not macOS, not a macOS installer, and not affiliated with Apple.</p>';
        content.appendChild(card);
        content.appendChild(group([
          setting('Device', info.native ? info.device : 'Web browser preview', ''),
          setting('Android', info.native ? info.android + ' (SDK ' + info.sdk + ')' : '—', ''),
          setting('Screen', info.native ? info.screenW + ' × ' + info.screenH + ' px' : window.innerWidth + ' × ' + window.innerHeight + ' px', ''),
          setting('Web engine', navigator.userAgent, ''),
          setting('Native bridge', A.native.available ? 'Connected' : 'Not available (browser preview)', ''),
          setting('Storage', A.store.available ? 'Persistent local storage' : 'This session only', '')
        ]));
        var links = h('div', 'au-group');
        var gh = h('button', 'au-btn');
        gh.textContent = 'Open the GitHub repository';
        gh.style.margin = '12px 16px';
        gh.onclick = function () {
          var url = 'https://github.com/woodjamesley-cyber/auroradesk';
          if (A.native.available) A.native.openUrl(url);
          else window.open(url, '_blank');
        };
        links.appendChild(gh);
        content.appendChild(links);
        var note = h('div', 'small faint');
        note.style.cssText = 'padding:0 18px 20px;line-height:1.5';
        note.textContent = 'AuroraDesk draws its own icons and uses a web desktop inside an Android WebView. Finder, Safari, Photos and Music are native Kotlin screens. No Apple assets are included.';
        content.appendChild(note);
      }
    }

    search.oninput = function () {
      var q = search.value.trim().toLowerCase();
      if (!q) { show(current); return; }
      var hits = PANES.filter(function (p) { return p.name.toLowerCase().indexOf(q) !== -1; });
      if (hits.length === 1) show(hits[0].id);
    };

    A.bus.on('settings-open', function (pane) { show(pane || 'appearance'); });
    show((win.opts && win.opts.section) || 'appearance');
  }

  A.apps.register({
    id: 'settings',
    name: 'System Settings',
    icon: 'settings',
    category: 'System',
    width: 780,
    height: 560,
    minWidth: 480,
    minHeight: 380,
    single: true,
    about: 'Change appearance, wallpaper, sound, notifications and privacy.',
    mount: function (root, win) { buildInfo(win); }
  });
})();
