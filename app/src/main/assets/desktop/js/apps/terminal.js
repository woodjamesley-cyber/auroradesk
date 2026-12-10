/* Terminal. It works on the AuroraDesk sandbox file system with real commands. */
(function () {
  'use strict';
  var A = window.A;

  function template() {
    var root = document.createElement('div');
    root.className = 'app term-app';
    root.innerHTML =
      '<div class="app-toolbar">' +
        '<span class="app-toolbar-title">Terminal — aurora@auroradesk</span><div class="spacer"></div>' +
        '<button class="au-btn small" data-act="clear">Clear</button>' +
      '</div>' +
      '<div class="term-scroll app-scroll"><div class="term-out selectable"></div>' +
        '<div class="term-inputrow"><span class="term-prompt"></span><input class="term-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal command"></div>' +
      '</div>' +
      '<style>' +
        '.term-app{background:#0c0f14;color:#e7ecf3}' +
        '.term-scroll{padding:12px 14px 20px;font-family:var(--mono);font-size:12.3px;line-height:1.55;cursor:text}' +
        '.term-out{white-space:pre-wrap;word-break:break-word}' +
        '.term-line{min-height:18px}' +
        '.term-line.err{color:#ff6b6b}.term-line.ok{color:#6fe08a}.term-line.dim{color:#8b95a7}' +
        '.term-line.cmd{color:#9fd4ff}.term-line.head{color:#6fd3ff;font-weight:700}' +
        '.term-inputrow{display:flex;gap:8px;align-items:center;margin-top:3px}' +
        '.term-prompt{color:#6fe08a;white-space:nowrap}' +
        '.term-input{flex:1;background:transparent;border:0;outline:none;color:#e7ecf3;font-family:var(--mono);font-size:12.3px;caret-color:#6fd3ff;padding:0}' +
        '.term-app .app-toolbar{background:#141922;border-bottom:1px solid rgba(255,255,255,.07);color:#dfe6f0}' +
        '.term-app .au-btn{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12);color:#dfe6f0}' +
      '</style>';
    return root;
  }

  var COMMANDS = ['help', 'ls', 'cd', 'pwd', 'mkdir', 'touch', 'cat', 'echo', 'rm', 'mv', 'cp', 'tree', 'find', 'grep', 'open', 'notify', 'calc', 'date', 'whoami', 'uname', 'df', 'du', 'history', 'theme', 'wallpaper', 'mission', 'lock', 'clear', 'exit'];

  function mount(root, win) {
    var node = template();
    root.appendChild(node);
    var out = node.querySelector('.term-out');
    var input = node.querySelector('.term-input');
    var prompt = node.querySelector('.term-prompt');
    var scroll = node.querySelector('.term-scroll');
    var cwd = A.fs.HOME;
    var history = [];
    var hIndex = 0;

    node.querySelector('[data-act="clear"]').onclick = function () { out.innerHTML = ''; input.focus(); };
    scroll.onclick = function (e) { if (!e.target.closest('input')) input.focus(); };

    function line(text, cls) {
      var div = document.createElement('div');
      div.className = 'term-line' + (cls ? ' ' + cls : '');
      div.textContent = text;
      out.appendChild(div);
      return div;
    }
    function updatePrompt() {
      var short = cwd.replace(A.fs.HOME, '~');
      prompt.textContent = 'aurora@auroradesk ' + short + ' %';
    }
    function showBanner() {
      line('AuroraDesk Terminal 1.0', 'head');
      line('Sandboxed shell for the AuroraDesk home folder. No Android shell commands run here.', 'dim');
      line('Type "help" for the command list. Tab completes file names.', 'dim');
      line('');
    }

    function complete(text) {
      var parts = text.split(' ');
      var last = parts[parts.length - 1];
      var dir = last.indexOf('/') !== -1 ? last.slice(0, last.lastIndexOf('/') + 1) : '';
      var target = A.fs.resolve(cwd, dir || '.');
      var base = last.slice(last.lastIndexOf('/') + 1);
      var list = A.fs.list(target) || [];
      var matches = list.filter(function (i) { return i.name.indexOf(base) === 0; }).map(function (i) {
        return dir + i.name + (i.type === 'dir' ? '/' : '');
      });
      if (matches.length === 1) {
        parts[parts.length - 1] = matches[0];
        input.value = parts.join(' ');
      } else if (matches.length > 1) {
        line(matches.join('  '), 'dim');
      }
    }

    function run(raw) {
      var cmdline = raw.trim();
      line(prompt.textContent + ' ' + cmdline, 'cmd');
      if (!cmdline) return;
      history.push(cmdline);
      hIndex = history.length;
      // echo redirection works before tokenizing quotes.
      var redirect = null;
      var redirMatch = cmdline.match(/^(.*?)\s*(>>|>)\s*([^\s]+)\s*$/);
      if (redirMatch) { redirect = { op: redirMatch[2], file: redirMatch[3] }; cmdline = redirMatch[1]; }
      var args = [];
      var re = /"([^"]*)"|'([^']*)'|([^\s]+)/g, m;
      while ((m = re.exec(cmdline))) args.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
      var cmd = (args.shift() || '').toLowerCase();

      function fail(msg) { line(msg, 'err'); }
      function okMsg(msg) { line(msg, 'ok'); }

      try {
        if (cmd === 'help') {
          line('Available commands:', 'head');
          line('  ls [-l] [path]        list files');
          line('  cd [path]             change folder');
          line('  pwd                   print the current folder');
          line('  mkdir [-p] <path>     make a folder');
          line('  touch <file>          make an empty file');
          line('  cat <file>            print a text file');
          line('  echo <text> [> file]  print text or write it to a file');
          line('  rm [-r] <path>        remove a file or folder');
          line('  mv <from> <to>        move or rename');
          line('  cp <from> <to>        copy');
          line('  tree [path]           show the folder tree');
          line('  find <text>           find files by name');
          line('  grep <text> <file>    search inside a file');
          line('  open <app>            open an app (terminal, notes, settings…)');
          line('  notify <text>         send a test notification');
          line('  calc <expression>     calculate a result');
          line('  date | whoami | uname | df | du [path]');
          line('  theme [light|dark]    change the appearance');
          line('  wallpaper <id>        change the wallpaper (use "wallpaper list")');
          line('  mission | lock | clear | exit');
          return;
        }
        if (cmd === 'ls') {
          var long = args[0] === '-l';
          var target = A.fs.resolve(cwd, long ? (args[1] || '.') : (args[0] || '.'));
          var list = A.fs.list(target);
          if (!list) return fail('Not a folder: ' + target);
          if (!list.length) return line('(empty folder)', 'dim');
          list.sort(function (a, b) { return a.name.localeCompare(b.name); });
          list.forEach(function (item) {
            if (long) {
              line((item.type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--') + '  ' + String(item.type === 'dir' ? '—' : A.util.bytes(item.size)).padStart(8) + '  ' + new Date(item.mtime).toLocaleDateString() + '  ' + item.name + (item.type === 'dir' ? '/' : ''));
            } else {
              line(item.name + (item.type === 'dir' ? '/' : ''));
            }
          });
          return;
        }
        if (cmd === 'cd') {
          var dest = A.fs.resolve(cwd, args[0] || '~');
          if (!A.fs.isDir(dest)) return fail('No such folder: ' + dest);
          cwd = dest;
          updatePrompt();
          return;
        }
        if (cmd === 'pwd') return line(cwd);
        if (cmd === 'mkdir') {
          var parents = args[0] === '-p';
          var p = A.fs.resolve(cwd, parents ? args[1] : args[0]);
          if (!p) return fail('Usage: mkdir [-p] <folder>');
          A.fs.mkdir(p, parents);
          return;
        }
        if (cmd === 'touch') {
          if (!args[0]) return fail('Usage: touch <file>');
          var tp = A.fs.resolve(cwd, args[0]);
          if (!A.fs.exists(tp)) A.fs.write(tp, '');
          else A.fs.write(tp, A.fs.read(tp));
          return;
        }
        if (cmd === 'cat') {
          if (!args[0]) return fail('Usage: cat <file>');
          var cp = A.fs.resolve(cwd, args[0]);
          if (A.fs.isDir(cp)) return fail('That is a folder: ' + cp);
          return line(A.fs.read(cp));
        }
        if (cmd === 'echo') {
          var text = args.join(' ');
          if (redirect) {
            var rp = A.fs.resolve(cwd, redirect.file);
            A.fs.write(rp, text + '\n', redirect.op === '>>');
            return;
          }
          return line(text);
        }
        if (cmd === 'rm') {
          var rec = args[0] === '-r' || args[0] === '-rf';
          var rp = A.fs.resolve(cwd, rec ? args[1] : args[0]);
          if (!rp) return fail('Usage: rm [-r] <path>');
          A.fs.rm(rp, rec);
          return;
        }
        if (cmd === 'mv') {
          if (args.length < 2) return fail('Usage: mv <from> <to>');
          A.fs.move(A.fs.resolve(cwd, args[0]), A.fs.resolve(cwd, args[1]));
          return;
        }
        if (cmd === 'cp') {
          if (args.length < 2) return fail('Usage: cp <from> <to>');
          A.fs.copy(A.fs.resolve(cwd, args[0]), A.fs.resolve(cwd, args[1]));
          return;
        }
        if (cmd === 'tree') {
          return line(A.fs.tree(A.fs.resolve(cwd, args[0] || '.')));
        }
        if (cmd === 'find') {
          if (!args[0]) return fail('Usage: find <text>');
          var found = A.fs.search(args[0], cwd);
          if (!found.length) return line('Nothing found.', 'dim');
          found.forEach(function (f) { line(f.path + (f.type === 'dir' ? '/' : '')); });
          return;
        }
        if (cmd === 'grep') {
          if (args.length < 2) return fail('Usage: grep <text> <file>');
          var gp = A.fs.resolve(cwd, args[1]);
          var needle = args[0].toLowerCase();
          var content = A.fs.read(gp);
          var hit = content.split('\n').filter(function (l) { return l.toLowerCase().indexOf(needle) !== -1; });
          if (!hit.length) return line('No match.', 'dim');
          hit.forEach(function (l) { line(l); });
          return;
        }
        if (cmd === 'open') {
          var appId = (args[0] || '').toLowerCase();
          if (!appId) return fail('Usage: open <app>');
          if (!A.apps.get(appId)) return fail('No app named "' + appId + '". Try: notes, calendar, calculator, settings, appstore, clock.');
          A.wm.open(appId);
          return okMsg('Opening ' + A.apps.get(appId).name + '…');
        }
        if (cmd === 'notify') {
          var msg = args.join(' ') || 'Hello from Terminal';
          A.notify('terminal', 'Terminal', msg);
          return okMsg('Notification sent.');
        }
        if (cmd === 'calc') {
          var expr = args.join(' ');
          if (!expr) return fail('Usage: calc <expression>');
          var r = A.calc.evaluate(expr);
          return r.ok ? line(r.display) : fail(r.error);
        }
        if (cmd === 'date') return line(new Date().toLocaleString());
        if (cmd === 'whoami') return line('aurora');
        if (cmd === 'uname') return line('AuroraDesk 1.0 · Android ' + A.native.info().android + ' · WebView');
        if (cmd === 'df') {
          var st = A.native.storageInfo();
          if (st.ok) {
            line('Filesystem       Size      Used   Available');
            line('Android data  ' + A.util.bytes(st.total).padStart(8) + '  ' + A.util.bytes(st.total - st.free).padStart(8) + '  ' + A.util.bytes(st.free));
          } else {
            line('Android storage is available only in the app. AuroraDesk sandbox: ' + A.util.bytes(A.fs.size('/')), 'dim');
          }
          return;
        }
        if (cmd === 'du') {
          var dp = A.fs.resolve(cwd, args[0] || '.');
          return line(A.util.bytes(A.fs.size(dp)) + '  ' + dp);
        }
        if (cmd === 'history') {
          history.forEach(function (h, i) { line(String(i + 1).padStart(3) + '  ' + h); });
          return;
        }
        if (cmd === 'theme') {
          var t = (args[0] || '').toLowerCase();
          if (t !== 'light' && t !== 'dark') return fail('Usage: theme light|dark');
          A.saveSettings({ appearance: t });
          return okMsg('Theme set to ' + t + '.');
        }
        if (cmd === 'wallpaper') {
          if (!args[0] || args[0] === 'list') {
            A.WALLPAPERS.forEach(function (wp) { line(wp.id + '  ' + wp.name); });
            return;
          }
          var wp = A.WALLPAPERS.filter(function (w) { return w.id === args[0] || w.name.toLowerCase() === args[0].toLowerCase(); })[0];
          if (!wp) return fail('No wallpaper "' + args[0] + '". Use "wallpaper list".');
          A.wallpapers.setPreset(wp.id);
          A.bus.emit('wallpaper-changed');
          return okMsg('Wallpaper set to ' + wp.name + '.');
        }
        if (cmd === 'mission') { A.shell.openMission(); return; }
        if (cmd === 'lock') { A.shell.lock(); return; }
        if (cmd === 'clear') { out.innerHTML = ''; return; }
        if (cmd === 'exit') { A.wm.close(win.id); return; }
        fail('Unknown command: ' + cmd + '. Type "help".');
      } catch (e) {
        fail(e.message || String(e));
      }
    }

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        var val = input.value;
        input.value = '';
        run(val);
        scroll.scrollTop = scroll.scrollHeight;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (hIndex > 0) { hIndex--; input.value = history[hIndex] || ''; }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (hIndex < history.length - 1) { hIndex++; input.value = history[hIndex] || ''; }
        else { hIndex = history.length; input.value = ''; }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        complete(input.value);
      } else if (e.key === 'l' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        out.innerHTML = '';
      }
    });

    showBanner();
    updatePrompt();
    setTimeout(function () { input.focus(); }, 80);
  }

  A.apps.register({
    id: 'terminal',
    name: 'Terminal',
    icon: 'terminal',
    category: 'Utilities',
    width: 720,
    height: 470,
    minWidth: 340,
    minHeight: 220,
    about: 'A sandboxed terminal for the AuroraDesk home folder.',
    mount: mount,
    unmount: function (root) { root.innerHTML = ''; },
    menus: function (win) {
      return {
        File: [
          { label: 'New Terminal Window', shortcut: 'Ctrl+N', action: function () { A.wm.openEditor('terminal', { forceNew: true }); } },
          { sep: true },
          { label: 'Close Window', shortcut: 'Ctrl+W', action: function () { A.wm.close(win.id); } }
        ],
        Shell: [
          { label: 'Clear Screen', shortcut: 'Ctrl+L', action: function () {
            var out = win.body.querySelector('.term-out');
            if (out) out.innerHTML = '';
          } }
        ]
      };
    }
  });
})();
