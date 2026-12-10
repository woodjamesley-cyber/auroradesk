/* App Store: an honest library for the apps that are bundled with AuroraDesk.
   It never downloads, installs or updates software from the internet. */
(function (global) {
  'use strict';
  var A = global.A;
  if (!A) return;

  var rerender = null;

  var CATEGORIES = ['All', 'System', 'Productivity', 'Utilities', 'Media', 'Internet'];
  var CATEGORY_ICONS = {
    All: 'grid', System: 'settings', Productivity: 'notes',
    Utilities: 'terminal', Media: 'photos', Internet: 'safari'
  };
  var ORDER = ['finder', 'safari', 'notes', 'calendar', 'photos', 'music', 'terminal', 'calculator', 'clock', 'appstore', 'settings'];

  var SHORT = {
    finder: 'Browse the Android folders that you approve.',
    safari: 'A real web browser with tabs, bookmarks and history.',
    notes: 'Write, search and keep notes on this device.',
    calendar: 'Month, week and day views with local events.',
    photos: 'View the photos and videos that you choose.',
    music: 'Play local audio files with a playlist.',
    terminal: 'Run real commands in the AuroraDesk sandbox.',
    calculator: 'Standard and scientific maths with history.',
    clock: 'World clocks, alarms, stopwatch and timer.',
    appstore: 'Manage the apps included with AuroraDesk.',
    settings: 'Change how the whole desktop looks and works.'
  };

  var DETAILS = {
    finder: {
      text: 'Finder is a native Android file manager built on the Storage Access Framework. It browses one folder tree that you choose, so it never scans your whole device.',
      points: [
        'Browse folders and open files with the Android app for that file type',
        'Create, rename, delete, copy and move files and folders',
        'Sort by name, date or size, and search inside the current folder',
        'Your folder choice is remembered between sessions'
      ],
      note: 'It works only inside the folder you approve. Copy, move and delete depend on what the folder provider allows.'
    },
    safari: {
      text: 'Safari is a native WebView browser. It renders real web pages and keeps bookmarks and history in a local SQLite database.',
      points: [
        'Up to eight tabs, each with its own back and forward history',
        'Bookmarks, history, find in page and desktop site mode',
        'DuckDuckGo search when the address is not a URL',
        'Downloads use the Android download manager'
      ],
      note: 'Pages that ask for the camera or microphone are refused, because AuroraDesk does not request those permissions. A small number of sites block embedded browsers.'
    },
    notes: {
      text: 'Notes saves your writing on this device. Nothing is sent to a server.',
      points: [
        'Create, rename, edit and delete notes',
        'Search the title and the body text',
        'Keep several notes and find them again quickly',
        'Changes stay after you close the app or restart Android'
      ],
      note: 'Notes live in AuroraDesk storage. Use Settings › Storage to see how much space they use.'
    },
    calendar: {
      text: 'Calendar keeps your events on this device and shows them in month, week and day views.',
      points: [
        'Create, edit and delete events with a title, time and notes',
        'Switch between month, week and day views',
        'Add an event to the Android calendar when you choose to',
        'Events stay saved between sessions'
      ],
      note: 'Android calendar integration opens the system insert screen. You confirm the event in the Android calendar app.'
    },
    photos: {
      text: 'Photos shows the pictures and videos that you pick with the Android document picker. It does not scan your gallery.',
      points: [
        'Add images and videos from Android storage',
        'Grid thumbnails, collections and sorting',
        'Full-screen viewer with pinch zoom',
        'Share a file or open it with another Android app'
      ],
      note: 'Removing an item from AuroraDesk does not delete the file from the device. It only removes the saved link.'
    },
    music: {
      text: 'Music plays audio files that you choose from Android storage.',
      points: [
        'Add several audio files as a playlist',
        'Play, pause, skip, seek and change the media volume',
        'Reads the title, artist and artwork from the file',
        'Remembers your playlist and last position'
      ],
      note: 'Music plays while the screen is open. AuroraDesk has no background playback service, so Android may stop playback after you leave the app.'
    },
    terminal: {
      text: 'Terminal works on AuroraDesk\'s own sandbox file system with real commands. It does not run Android or Linux shell commands.',
      points: [
        'ls, cd, pwd, mkdir, touch, cat, echo, rm, mv, cp and tree',
        'find, grep, du, date and storage information',
        'Open apps, send a test notification or change the theme',
        'Tab completes file names and the history keeps your commands'
      ],
      note: 'The sandbox is separate from Android storage. Use Finder for real Android folders.'
    },
    calculator: {
      text: 'Calculator uses a real expression engine, so operator precedence and brackets are correct.',
      points: [
        'Standard and scientific keypad',
        'Percent, powers, roots, trigonometry and logarithms',
        'Saved history and memory buttons',
        'Type on a physical keyboard when one is connected'
      ],
      note: 'Trigonometry can use degrees or radians. The mode is shown next to the keypad.'
    },
    clock: {
      text: 'Clock gives you world time, alarms, a stopwatch and a timer.',
      points: [
        'Add cities and see their current times',
        'Set daily alarms through Android AlarmManager',
        'Stopwatch with laps and a countdown timer with an alert',
        'Timer alerts also appear in Notification Center'
      ],
      note: 'Alarms need the Android notification permission. Exact alarms need the exact-alarm permission on Android 12 and newer.'
    },
    appstore: {
      text: 'This is the App Store you are reading. It manages the apps that are already inside the AuroraDesk APK.',
      points: [
        'See every bundled app and open it',
        'Add an app back to the Dock or remove it from the Dock',
        'Read what each app really does and what it cannot do',
        'See the real version of this build'
      ],
      note: 'It cannot install apps from the internet. AuroraDesk is one APK; a newer APK updates all bundled apps together.'
    },
    settings: {
      text: 'System Settings controls the whole desktop. Every switch, slider and menu changes a real stored setting.',
      points: [
        'Light, dark and automatic appearance with accent colours',
        'Wallpapers, Dock size, desktop icons and text size',
        'Sound, notifications, date and time',
        'Privacy, storage and a full data reset'
      ],
      note: 'Android system settings such as Wi-Fi and Bluetooth stay under Android control. Settings shows their real state and opens the Android panel.'
    }
  };

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function icon(id, cls) {
    var span = el('span', cls || '');
    span.innerHTML = A.icons.app(id);
    return span;
  }

  function appList() {
    var list = A.apps.all().filter(function (def) { return def.id !== 'preview'; });
    list.sort(function (a, b) {
      var ai = ORDER.indexOf(a.id);
      var bi = ORDER.indexOf(b.id);
      if (ai === -1) ai = 99;
      if (bi === -1) bi = 99;
      if (ai !== bi) return ai - bi;
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function categoryOf(def) {
    if (def.category) return def.category;
    return 'System';
  }

  function hiddenIds() {
    return A.settings.dock.hidden || [];
  }

  function isHidden(id) {
    return hiddenIds().indexOf(id) !== -1;
  }

  function isRunning(id) {
    return A.wm.isRunning(id) || A.wm.nativeRunning === id;
  }

  function versionLabel() {
    var info = A.native.info();
    return (info.version || '1.0.0') + ' (build ' + (info.build || 1) + ')';
  }

  function setDockHidden(id, hidden) {
    var next = hiddenIds().slice();
    if (hidden) {
      if (next.indexOf(id) === -1) next.push(id);
    } else {
      next = next.filter(function (x) { return x !== id; });
    }
    A.saveSettings({ dock: { hidden: next } });
    if (A.shell && A.shell.refreshDock) A.shell.refreshDock();
  }

  function removeFromDock(def) {
    var message = 'Remove ' + def.name + ' from the Dock?\n\nThe app is not deleted. It stays in this store and can be added back at any time.';
    if (def.id === 'appstore') {
      message = 'Remove App Store from the Dock?\n\nThis window stays open. You can open the store again from Spotlight or Settings › Dock & Desktop.';
    }
    if (def.id === 'settings') {
      message = 'Remove System Settings from the Dock?\n\nThe Aurora menu and this store can still open it.';
    }
    A.dialog.confirm('Remove from the Dock?', message, { confirmText: 'Remove' }).then(function (ok) {
      if (!ok) return;
      setDockHidden(def.id, true);
      A.toast(def.name + ' was removed from the Dock.');
    });
  }

  function addToDock(def) {
    setDockHidden(def.id, false);
    A.toast(def.name + ' is back in the Dock.');
  }

  function openApp(def) {
    if (!A.apps.get(def.id)) {
      A.toast('That app is not part of this build.');
      return;
    }
    A.shell.launch(def.id);
    setTimeout(function () { if (rerender) rerender(); }, 260);
  }

  function actionButtons(def, large) {
    var row = el('div', 'as-actions');
    var openBtn = el('button', 'au-btn ' + (large ? '' : 'small') + ' primary', 'Open');
    openBtn.setAttribute('aria-label', 'Open ' + def.name);
    openBtn.onclick = function (e) { e.stopPropagation(); openApp(def); };
    row.appendChild(openBtn);

    if (isHidden(def.id)) {
      var addBtn = el('button', 'au-btn ' + (large ? '' : 'small'), 'Install to Dock');
      addBtn.title = 'Add this bundled app back to the Dock';
      addBtn.onclick = function (e) { e.stopPropagation(); addToDock(def); };
      row.appendChild(addBtn);
    } else {
      var rmBtn = el('button', 'au-btn ' + (large ? '' : 'small'), 'Remove');
      rmBtn.title = 'Remove this app from the Dock. It is not deleted.';
      rmBtn.onclick = function (e) { e.stopPropagation(); removeFromDock(def); };
      row.appendChild(rmBtn);
    }
    return row;
  }

  function chip(text, kind) {
    return el('span', 'as-chip' + (kind ? ' ' + kind : ''), text);
  }

  function checkUpdates() {
    var info = A.native.info(true) || A.native.info();
    var apps = appList();
    A.dialog.alert(
      'Check for updates',
      'AuroraDesk is a single Android APK. All bundled apps update together with the app.\n\n' +
      'Installed version: ' + (info.version || '1.0.0') + ' (build ' + (info.build || 1) + ')\n' +
      'Bundled apps: ' + apps.length + '\n\n' +
      'This app does not contact an update server and it did not start a download. To update, install a newer AuroraDesk APK.'
    );
  }

  function mount(root, win) {
    var state = { category: 'All', query: '', selectedId: 'notes' };
    var offs = [];
    var timer = null;
    var resizeObserver = null;

    var appRoot = el('div', 'app as-root');
    appRoot.innerHTML =
      '<div class="app-toolbar as-toolbar">' +
        '<span class="app-toolbar-title as-title">App Store</span>' +
        '<span class="spacer"></span>' +
        '<div class="au-search as-search">' + A.icons.get('search') +
          '<input class="au-input as-search-input" type="text" placeholder="Search apps" aria-label="Search bundled apps" autocomplete="off" spellcheck="false">' +
        '</div>' +
        '<button class="au-btn small as-check" type="button">Check for Updates</button>' +
      '</div>' +
      '<div class="as-note">This store manages the apps included with AuroraDesk. It cannot install apps from the internet.</div>' +
      '<div class="as-layout">' +
        '<aside class="as-side"><div class="as-side-label">Categories</div><div class="as-navs"></div>' +
          '<div class="as-side-foot"><div class="as-total"></div><div class="as-hidden-count"></div></div>' +
        '</aside>' +
        '<div class="as-browse"><div class="as-featured"></div><div class="as-list-head"></div><div class="as-list"></div></div>' +
        '<aside class="as-detail"></aside>' +
      '</div>' +
      '<style>' +
        '.as-root{background:var(--content-bg);color:var(--text)}' +
        '.as-toolbar{flex-wrap:nowrap}.as-search{max-width:230px;min-width:130px}' +
        '.as-search-input{width:100%;padding-left:27px;min-height:28px}' +
        '.as-note{padding:7px 14px;font-size:10.5px;line-height:1.4;color:var(--text-dim);background:var(--field-bg);border-bottom:1px solid var(--line)}' +
        '.as-layout{display:grid;grid-template-columns:176px minmax(0,1fr) 302px;flex:1;min-height:0}' +
        '.as-side{background:var(--sidebar-bg);border-right:1px solid var(--line);padding:8px 7px;overflow:auto;display:flex;flex-direction:column}' +
        '.as-side-label{font-size:10px;text-transform:uppercase;letter-spacing:.07em;font-weight:700;color:var(--text-faint);padding:9px 9px 4px}' +
        '.as-navs{display:flex;flex-direction:column;gap:2px}' +
        '.as-nav{display:flex;align-items:center;gap:8px;width:100%;text-align:left;min-height:31px;padding:6px 9px;border-radius:7px;font-size:12.5px;font-weight:500;color:var(--text-dim);border:0;background:none}' +
        '.as-nav:hover{background:var(--hover);color:var(--text)}' +
        '.as-nav.active{background:var(--accent);color:#fff}' +
        '.as-nav svg{width:15px;height:15px;flex:0 0 15px;opacity:.9}' +
        '.as-nav .as-count{margin-left:auto;font-size:10px;opacity:.7;font-variant-numeric:tabular-nums}' +
        '.as-side-foot{margin-top:auto;padding:12px 9px 4px;font-size:10.5px;line-height:1.5;color:var(--text-dim)}' +
        '.as-browse{overflow:auto;min-width:0;padding:15px 16px 26px}' +
        '.as-featured{display:flex;gap:13px;align-items:center;padding:16px;border-radius:12px;border:1px solid var(--field-border);background:linear-gradient(135deg,var(--accent-soft),rgba(139,92,246,.16));margin-bottom:14px}' +
        '.as-featured.hidden{display:none}' +
        '.as-feat-icon{display:block;width:52px;height:52px;flex:0 0 52px;filter:drop-shadow(0 5px 12px rgba(0,0,0,.25))}' +
        '.as-feat-icon svg{width:52px;height:52px}' +
        '.as-feat-title{display:block;font-size:15px;font-weight:750;letter-spacing:-.01em}' +
        '.as-feat-sub{display:block;font-size:11.5px;color:var(--text-dim);line-height:1.45;margin-top:3px}' +
        '.as-list-head{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11px;color:var(--text-dim);padding:0 2px 7px}' +
        '.as-list-head b{font-size:12.5px;color:var(--text);font-weight:650}' +
        '.as-list{display:flex;flex-direction:column;gap:7px}' +
        '.as-card{display:flex;align-items:center;gap:11px;padding:10px 11px;border-radius:10px;border:1px solid var(--field-border);background:var(--field-bg);width:100%;text-align:left;min-height:64px}' +
        '.as-card:hover{background:var(--hover)}' +
        '.as-card.selected{border-color:var(--accent);background:var(--accent-soft)}' +
        '.as-card:focus-visible{outline:2px solid var(--accent);outline-offset:1px}' +
        '.as-card-icon{width:42px;height:42px;flex:0 0 42px}' +
        '.as-card-icon svg{width:42px;height:42px}' +
        '.as-card-info{flex:1;min-width:0}' +
        '.as-card-name{font-size:12.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.as-card-sub{font-size:10.5px;color:var(--text-dim);margin-top:1px;line-height:1.35;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}' +
        '.as-flags{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}' +
        '.as-chip{display:inline-flex;align-items:center;font-size:9.5px;font-weight:650;padding:1px 6px;border-radius:20px;border:1px solid var(--field-border);color:var(--text-dim);background:var(--field-bg);white-space:nowrap}' +
        '.as-chip.ok{color:var(--text);border-color:transparent;background:var(--accent-soft)}' +
        '.as-chip.run{color:#1f9d45;border-color:transparent;background:rgba(48,209,88,.16)}' +
        'html[data-theme="dark"] .as-chip.run{color:#6ee7a0}' +
        '.as-actions{display:flex;gap:5px;flex:0 0 auto;align-items:center;flex-wrap:wrap;justify-content:flex-end}' +
        '.as-root .as-card .au-btn{min-height:30px}' +
        '.as-root .as-detail .au-btn{min-height:36px}' +
        '.as-root .as-check{min-height:32px}' +
        '.as-detail{border-left:1px solid var(--line);background:var(--sidebar-bg);overflow:auto;padding:16px 15px}' +
        '.as-detail-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;gap:8px;color:var(--text-dim);text-align:center;font-size:12px;padding:20px}' +
        '.as-detail-icon{display:block;width:64px;height:64px;margin-bottom:9px}' +
        '.as-detail-icon svg{width:64px;height:64px}' +
        '.as-detail-name{font-size:18px;font-weight:750;letter-spacing:-.01em;line-height:1.2}' +
        '.as-detail-cat{font-size:10.5px;color:var(--text-dim);margin-top:2px}' +
        '.as-detail-chips{display:flex;gap:4px;flex-wrap:wrap;margin:9px 0 11px}' +
        '.as-detail-text{font-size:11.5px;line-height:1.55;color:var(--text-dim);margin:0 0 12px}' +
        '.as-detail-sub{font-size:10px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;color:var(--text-faint);margin:14px 0 5px}' +
        '.as-points{margin:0;padding:0 0 0 15px;font-size:11px;line-height:1.55;color:var(--text)}' +
        '.as-points li{margin-bottom:3px}' +
        '.as-limit{font-size:10.5px;line-height:1.5;color:var(--text-dim);border-left:2px solid var(--accent);padding:5px 0 5px 9px;margin:11px 0}' +
        '.as-detail-actions{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 14px}' +
        '.as-info{display:flex;flex-direction:column;gap:6px;font-size:10.5px;border-top:1px solid var(--line);padding-top:10px}' +
        '.as-info-row{display:flex;justify-content:space-between;gap:10px}' +
        '.as-info-row span:first-child{color:var(--text-faint)}' +
        '.as-info-row span:last-child{text-align:right;color:var(--text-dim);word-break:break-word}' +
        '.as-empty{padding:32px 16px;text-align:center;color:var(--text-dim);font-size:12px;line-height:1.5}' +
        '.as-root.compact .as-layout{display:block;overflow:auto;flex:1}' +
        '.as-root.compact .as-side{position:sticky;top:0;z-index:3;flex-direction:row;overflow-x:auto;border-right:0;border-bottom:1px solid var(--line);padding:6px;gap:4px}' +
        '.as-root.compact .as-side-label,.as-root.compact .as-side-foot{display:none}' +
        '.as-root.compact .as-navs{flex-direction:row;gap:4px}' +
        '.as-root.compact .as-nav{width:auto;flex:0 0 auto;min-height:33px;padding:5px 10px;border:1px solid var(--field-border);background:var(--field-bg);white-space:nowrap}' +
        '.as-root.compact .as-card .au-btn{min-height:36px}' +
        '.as-root.compact .as-detail .au-btn{min-height:40px}' +
        '.as-root.compact .as-nav.active{border-color:transparent}' +
        '.as-root.compact .as-nav .as-count{display:none}' +
        '.as-root.compact .as-browse{overflow:visible;padding:12px 11px 18px}' +
        '.as-root.compact .as-detail{border-left:0;border-top:1px solid var(--line);overflow:visible;padding:15px 13px 22px}' +
        '.as-root.compact .as-featured{padding:12px}' +
        '.as-root.compact .as-feat-icon{width:42px;height:42px;flex-basis:42px}' +
        '.as-root.compact .as-feat-icon svg{width:42px;height:42px}' +
        '@media (max-width:560px){.as-title{display:none}.as-search{max-width:none;flex:1}.as-check{font-size:10px;padding:3px 7px}.as-card{flex-wrap:wrap}.as-actions{width:100%;justify-content:flex-start;padding-left:53px}.as-card{min-height:0}}' +
      '</style>';

    root.appendChild(appRoot);

    var navs = appRoot.querySelector('.as-navs');
    var totalEl = appRoot.querySelector('.as-total');
    var hiddenEl = appRoot.querySelector('.as-hidden-count');
    var featured = appRoot.querySelector('.as-featured');
    var listHead = appRoot.querySelector('.as-list-head');
    var listEl = appRoot.querySelector('.as-list');
    var detail = appRoot.querySelector('.as-detail');
    var search = appRoot.querySelector('.as-search-input');
    var checkBtn = appRoot.querySelector('.as-check');

    function applyCompact() {
      appRoot.classList.toggle('compact', appRoot.clientWidth < 660);
    }

    function renderNav() {
      navs.innerHTML = '';
      var apps = appList();
      CATEGORIES.forEach(function (cat) {
        var count = cat === 'All' ? apps.length : apps.filter(function (d) { return categoryOf(d) === cat; }).length;
        if (cat !== 'All' && count === 0) return;
        var b = el('button', 'as-nav' + (state.category === cat ? ' active' : ''));
        b.type = 'button';
        b.innerHTML = A.icons.get(CATEGORY_ICONS[cat] || 'grid');
        b.appendChild(el('span', 'as-nav-name', cat));
        b.appendChild(el('span', 'as-count', String(count)));
        b.onclick = function () {
          state.category = cat;
          renderNav();
          renderList();
          renderDetail();
        };
        navs.appendChild(b);
      });
      var hidden = apps.filter(function (d) { return isHidden(d.id); }).length;
      totalEl.textContent = apps.length + ' apps included';
      hiddenEl.textContent = hidden === 0 ? 'All apps are in the Dock.' : hidden + ' not in the Dock';
    }

    function filteredApps() {
      var q = state.query.trim().toLowerCase();
      return appList().filter(function (def) {
        if (state.category !== 'All' && categoryOf(def) !== state.category) return false;
        if (!q) return true;
        var info = DETAILS[def.id] || {};
        var hay = (def.name + ' ' + categoryOf(def) + ' ' + (SHORT[def.id] || '') + ' ' + (info.text || '') + ' ' + def.id).toLowerCase();
        return hay.indexOf(q) !== -1;
      });
    }

    function renderList() {
      var apps = filteredApps();
      featured.classList.toggle('hidden', state.category !== 'All' || !!state.query.trim());
      if (!featured.innerHTML) {
        featured.innerHTML = '<span class="as-feat-icon">' + A.icons.app('appstore') + '</span>' +
          '<span><span class="as-feat-title">Apps included with AuroraDesk</span>' +
          '<span class="as-feat-sub">Every app is already inside this APK. Install adds an app back to the Dock. There is no download, no payment and no account.</span></span>';
      }
      listHead.innerHTML = '';
      var left = el('b', '', state.category === 'All' ? 'All apps' : state.category);
      var right = el('span', '', apps.length + ' app' + (apps.length === 1 ? '' : 's') +
        (state.query.trim() ? ' for "' + state.query.trim() + '"' : ''));
      listHead.appendChild(left);
      listHead.appendChild(right);

      listEl.innerHTML = '';
      if (!apps.length) {
        listEl.appendChild(el('div', 'as-empty', 'No bundled app matches this search or category.\nThis store lists only the apps inside AuroraDesk.'));
        return;
      }

      apps.forEach(function (def) {
        var selected = def.id === state.selectedId;
        var running = isRunning(def.id);
        var hidden = isHidden(def.id);
        var card = el('div', 'as-card' + (selected ? ' selected' : ''));
        card.setAttribute('role', 'button');
        card.setAttribute('tabindex', '0');
        card.setAttribute('aria-label', def.name + ' details');
        card.dataset.app = def.id;

        card.appendChild(icon(def.icon || def.id, 'as-card-icon'));
        var info = el('div', 'as-card-info');
        info.appendChild(el('div', 'as-card-name', def.name));
        info.appendChild(el('div', 'as-card-sub', SHORT[def.id] || 'Included with AuroraDesk.'));
        var flags = el('div', 'as-flags');
        flags.appendChild(chip('Included', 'ok'));
        if (def.native) flags.appendChild(chip('Native Android'));
        if (hidden) flags.appendChild(chip('Not in Dock'));
        if (running) flags.appendChild(chip('Running', 'run'));
        info.appendChild(flags);
        card.appendChild(info);
        card.appendChild(actionButtons(def, false));

        card.addEventListener('click', function (e) {
          if (e.target.closest('button')) return;
          state.selectedId = def.id;
          renderList();
          renderDetail();
        });
        card.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            state.selectedId = def.id;
            renderList();
            renderDetail();
          }
        });
        listEl.appendChild(card);
      });
    }

    function renderDetail() {
      detail.innerHTML = '';
      var def = A.apps.get(state.selectedId);
      if (!def) {
        var empty = el('div', 'as-detail-empty');
        empty.appendChild(icon('appstore', 'as-detail-icon'));
        empty.appendChild(el('div', '', 'Choose an app to see what it does.'));
        detail.appendChild(empty);
        return;
      }
      var info = DETAILS[def.id] || { text: def.about || 'Included with AuroraDesk.', points: [], note: '' };
      var running = isRunning(def.id);
      var hidden = isHidden(def.id);

      detail.appendChild(icon(def.icon || def.id, 'as-detail-icon'));
      detail.appendChild(el('div', 'as-detail-name', def.name));
      detail.appendChild(el('div', 'as-detail-cat', categoryOf(def) + (def.native ? ' · Native Android screen' : ' · Desktop app')));

      var chips = el('div', 'as-detail-chips');
      chips.appendChild(chip('Included with AuroraDesk', 'ok'));
      if (hidden) chips.appendChild(chip('Not in Dock'));
      if (running) chips.appendChild(chip('Running', 'run'));
      detail.appendChild(chips);

      detail.appendChild(el('p', 'as-detail-text', info.text));

      if (info.points && info.points.length) {
        detail.appendChild(el('div', 'as-detail-sub', 'What it does'));
        var ul = el('ul', 'as-points');
        info.points.forEach(function (p) { ul.appendChild(el('li', '', p)); });
        detail.appendChild(ul);
      }
      if (info.note) detail.appendChild(el('div', 'as-limit', info.note));

      detail.appendChild(actionButtons(def, true));

      var infoBox = el('div', 'as-info');
      [
        ['Type', def.native ? 'Native Android screen' : 'Desktop window'],
        ['Category', categoryOf(def)],
        ['Bundle', 'Part of this AuroraDesk APK'],
        ['Version', versionLabel()],
        ['State', hidden ? 'Not in the Dock' : 'In the Dock']
      ].forEach(function (row) {
        var r = el('div', 'as-info-row');
        r.appendChild(el('span', '', row[0]));
        r.appendChild(el('span', '', row[1]));
        infoBox.appendChild(r);
      });
      detail.appendChild(infoBox);
      detail.appendChild(el('div', 'as-detail-text', 'This store has no prices, ratings or downloads. All apps are already installed with AuroraDesk.'));
    }

    function renderAll() {
      renderNav();
      renderList();
      renderDetail();
    }

    function scheduleRender() {
      clearTimeout(timer);
      timer = setTimeout(function () { renderAll(); }, 70);
    }

    search.addEventListener('input', function () {
      state.query = search.value;
      renderList();
    });

    checkBtn.addEventListener('click', checkUpdates);

    offs.push(A.bus.on('settings', scheduleRender));
    offs.push(A.bus.on('windows-changed', scheduleRender));
    offs.push(A.bus.on('window-opened', scheduleRender));
    offs.push(A.bus.on('window-closed', scheduleRender));

    var shortcut = function (e) {
      var active = A.wm.active();
      if (!active || active.id !== win.id) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        renderAll();
      }
    };
    document.addEventListener('keydown', shortcut);

    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(function () { applyCompact(); });
      resizeObserver.observe(appRoot);
    } else {
      window.addEventListener('resize', applyCompact);
    }

    rerender = renderAll;
    applyCompact();
    renderAll();
    A.wm.setTitle(win, 'App Store');

    win.cleanup = function () {
      offs.forEach(function (off) { if (typeof off === 'function') off(); });
      offs = [];
      document.removeEventListener('keydown', shortcut);
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', applyCompact);
    };
    return win.cleanup;
  }

  A.apps.register({
    id: 'appstore',
    name: 'App Store',
    icon: 'appstore',
    category: 'System',
    width: 880,
    height: 580,
    minWidth: 420,
    minHeight: 340,
    single: true,
    about: 'Manage the apps included with AuroraDesk. This store cannot install apps from the internet.',
    mount: mount,
    unmount: function (root, win) {
      if (win && win.cleanup) { try { win.cleanup(); } catch (e) { /* ignore */ } }
      rerender = null;
      root.innerHTML = '';
    },
    menus: function () {
      return {
        View: [
          { label: 'Refresh Store', shortcut: 'Ctrl+R', action: function () { if (rerender) rerender(); } },
          { label: 'Check for Updates…', action: checkUpdates }
        ],
        Help: [
          { label: 'About the App Store', action: function () {
            A.dialog.alert('App Store', 'This store manages the apps that are already part of AuroraDesk.\n\nIt cannot download or install software from the internet. A newer AuroraDesk APK updates all bundled apps together.\n\nVersion: ' + versionLabel());
          } }
        ]
      };
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
