/* AuroraDesk sandboxed virtual file system. It is stored on the device and shared by
   Terminal, the desktop and the preview windows. It does not touch Android storage. */
(function (global) {
  'use strict';
  var A = global.A = global.A || {};
  var KEY = 'fs_v1';

  function now() { return Date.now(); }
  function dir(children) { return { t: 'd', ch: children || {}, m: now() }; }
  function file(content) { return { t: 'f', c: String(content === undefined ? '' : content), m: now() }; }

  function initial() {
    return dir({
      Users: dir({
        aurora: dir({
          Desktop: dir({
            'Welcome.txt': file('Welcome to AuroraDesk\n\nThis desktop is a macOS-inspired environment that runs inside a real Android app.\n\nTry these:\n• Open Terminal and type "help".\n• Long-press the desktop to change the wallpaper.\n• Press Alt+Space (or tap the search icon) to open Spotlight.\n• Open Settings to switch between light and dark appearance.\n• Finder, Safari, Photos and Music are native Android screens.\n\nThe files you see here live in AuroraDesk\'s own sandbox. Finder opens real Android folders that you approve.'),
            'Ideas.txt': file('Desktop ideas\n\n- Add a widget board\n- Try a new wallpaper\n- Organize files by project\n')
          }),
          Documents: dir({
            'AuroraDesk Guide.txt': file('AuroraDesk Guide\n\nWINDOWS\nDrag the title bar to move a window. Drag the bottom-right corner to resize. The red, yellow and green buttons close, minimize and zoom.\n\nSPACES\nOpen Mission Control from the menu bar. Add spaces at the top of the screen. A window stays in the space where you opened it.\n\nSHORTCUTS\nAlt+Space  Spotlight\nCtrl+Alt+T  Terminal\nCtrl+Alt+M  Mission Control\nCtrl+W  Close window\nCtrl+M  Minimize window\nCtrl+Alt+D  Show desktop\n\nDATA\nNotes, events, files, settings and bookmarks are stored on this device. Nothing is uploaded.')
          }),
          Downloads: dir({}),
          Pictures: dir({}),
          Projects: dir({
            'hello.js': file('// A small file for the Terminal\nglobalThis.hello = function (name) {\n  return "Hello, " + (name || "Aurora") + "!";\n};\n')
          }),
          '.Trash': dir({})
        })
      })
    });
  }

  function normalize(path) {
    path = String(path === undefined || path === null ? '' : path).trim();
    if (!path) return '/';
    if (path.charAt(0) !== '/') path = A.fs.HOME + '/' + path;
    var parts = path.split('/');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p || p === '.') continue;
      if (p === '..') { out.pop(); continue; }
      out.push(p);
    }
    return '/' + out.join('/');
  }

  function nodeAt(root, path) {
    var parts = normalize(path).split('/').filter(Boolean);
    var node = root;
    for (var i = 0; i < parts.length; i++) {
      if (!node || node.t !== 'd') return null;
      node = node.ch[parts[i]];
    }
    return node || null;
  }

  function parentOf(path) {
    var n = normalize(path);
    var i = n.lastIndexOf('/');
    return i <= 0 ? '/' : n.slice(0, i);
  }

  function baseName(path) { var n = normalize(path); return n.slice(n.lastIndexOf('/') + 1); }

  var fs = A.fs = {
    HOME: '/Users/aurora',
    root: null,

    load: function () {
      var stored = A.store.get(KEY, null);
      if (stored && stored.t === 'd') fs.root = stored;
      else { fs.root = initial(); fs.save(); }
      if (!fs.root.ch.Users) fs.root = initial();
      return fs.root;
    },

    save: function () {
      if (!fs.root) return false;
      return A.store.set(KEY, fs.root);
    },

    reset: function () {
      fs.root = initial();
      fs.save();
      A.bus.emit('fs-changed', '/');
      return fs.root;
    },

    normalize: normalize,
    baseName: baseName,
    parent: parentOf,

    resolve: function (cwd, p) {
      if (!p) return normalize(cwd);
      if (p.charAt(0) === '/') return normalize(p);
      if (p === '~') return fs.HOME;
      if (p.indexOf('~/') === 0) p = fs.HOME + p.slice(1);
      return normalize((cwd || fs.HOME) + '/' + p);
    },

    get: function (path) {
      if (!fs.root) fs.load();
      return nodeAt(fs.root, path);
    },

    exists: function (path) { return !!fs.get(path); },
    isDir: function (path) { var n = fs.get(path); return !!n && n.t === 'd'; },
    isFile: function (path) { var n = fs.get(path); return !!n && n.t === 'f'; },

    stat: function (path) {
      var n = fs.get(path);
      if (!n) return null;
      return {
        name: baseName(path), path: normalize(path), type: n.t === 'd' ? 'dir' : 'file',
        size: n.t === 'f' ? n.c.length : Object.keys(n.ch).length,
        mtime: n.m || now()
      };
    },

    list: function (path) {
      var n = fs.get(path || fs.HOME);
      if (!n || n.t !== 'd') return null;
      return Object.keys(n.ch).map(function (name) {
        var ch = n.ch[name];
        return {
          name: name, path: normalize((path || fs.HOME) + '/' + name),
          type: ch.t === 'd' ? 'dir' : 'file',
          size: ch.t === 'f' ? ch.c.length : Object.keys(ch.ch).length,
          mtime: ch.m || now()
        };
      });
    },

    read: function (path) {
      var n = fs.get(path);
      if (!n) throw new Error('No such file: ' + path);
      if (n.t === 'd') throw new Error('That is a folder: ' + path);
      return n.c;
    },

    write: function (path, content, append) {
      if (!fs.root) fs.load();
      var n = normalize(path);
      var parentPath = parentOf(n);
      var parent = fs.get(parentPath);
      if (!parent || parent.t !== 'd') throw new Error('The folder does not exist: ' + parentPath);
      var name = baseName(n);
      if (!name) throw new Error('The name is empty.');
      var existing = parent.ch[name];
      if (existing && existing.t === 'd') throw new Error('That is a folder: ' + n);
      parent.ch[name] = file(append && existing ? existing.c + content : content);
      fs.save();
      A.bus.emit('fs-changed', n);
      return parent.ch[name];
    },

    mkdir: function (path, parents) {
      if (!fs.root) fs.load();
      var n = normalize(path);
      if (n === '/') return fs.root;
      var parts = n.split('/').filter(Boolean);
      var current = fs.root, currentPath = '';
      for (var i = 0; i < parts.length; i++) {
        var name = parts[i];
        currentPath += '/' + name;
        var next = current.ch[name];
        if (next) {
          if (next.t !== 'd') throw new Error('A file already uses the name ' + name);
        } else {
          if (i < parts.length - 1 && !parents) throw new Error('The folder does not exist: ' + currentPath);
          next = dir();
          current.ch[name] = next;
        }
        current = next;
      }
      fs.save();
      A.bus.emit('fs-changed', n);
      return current;
    },

    rm: function (path, recursive) {
      var n = normalize(path);
      if (n === '/' || n === fs.HOME) throw new Error('You cannot delete this folder.');
      var parent = fs.get(parentOf(n));
      if (!parent) throw new Error('No such file or folder: ' + n);
      var name = baseName(n);
      var node = parent.ch[name];
      if (!node) throw new Error('No such file or folder: ' + n);
      if (node.t === 'd' && Object.keys(node.ch).length > 0 && !recursive) {
        throw new Error('The folder is not empty. Use rm -r.');
      }
      delete parent.ch[name];
      fs.save();
      A.bus.emit('fs-changed', n);
      return true;
    },

    copy: function (from, to) {
      var src = fs.get(from);
      if (!src) throw new Error('No such file: ' + from);
      var dst = normalize(to);
      var target = fs.get(dst);
      if (target && target.t === 'd') dst = normalize(dst + '/' + baseName(from));
      var parent = fs.get(parentOf(dst));
      if (!parent || parent.t !== 'd') throw new Error('The destination folder does not exist.');
      parent.ch[baseName(dst)] = JSON.parse(JSON.stringify(src));
      parent.ch[baseName(dst)].m = now();
      fs.save();
      A.bus.emit('fs-changed', dst);
      return dst;
    },

    move: function (from, to) {
      if (normalize(from) === normalize(fs.HOME)) throw new Error('You cannot move the home folder.');
      var dst = fs.copy(from, to);
      fs.rm(from, true);
      A.bus.emit('fs-changed', dst);
      return dst;
    },

    rename: function (path, newName) {
      if (!newName || /[\/]/.test(newName)) throw new Error('The name cannot contain "/".');
      var n = normalize(path);
      return fs.move(n, parentOf(n) + '/' + newName);
    },

    trash: function (path) {
      var trashDir = fs.HOME + '/.Trash';
      if (!fs.exists(trashDir)) fs.mkdir(trashDir, true);
      var name = baseName(path);
      var target = trashDir + '/' + name;
      var i = 2;
      while (fs.exists(target)) { target = trashDir + '/' + name.replace(/(\.[^.]+)?$/, '') + ' ' + i + '$1'; i++; }
      return fs.move(path, target);
    },

    size: function (path) {
      var n = fs.get(path);
      if (!n) return 0;
      if (n.t === 'f') return n.c.length;
      return Object.keys(n.ch).reduce(function (sum, k) { return sum + fs.size(normalize(path + '/' + k)); }, 0);
    },

    search: function (query, rootPath) {
      var q = String(query || '').toLowerCase();
      if (!q) return [];
      var results = [];
      function walk(path, depth) {
        if (depth > 8) return;
        var list = fs.list(path) || [];
        list.forEach(function (item) {
          if (item.name.toLowerCase().indexOf(q) !== -1) {
            results.push({ name: item.name, path: item.path, type: item.type, size: item.size });
          }
          if (item.type === 'dir' && results.length < 200) walk(item.path, depth + 1);
        });
      }
      walk(rootPath || '/', 0);
      return results;
    },

    tree: function (path) {
      var lines = [];
      function walk(p, prefix) {
        var list = fs.list(p) || [];
        list.sort(function (a, b) { return a.name.localeCompare(b.name); });
        list.forEach(function (item, i) {
          var last = i === list.length - 1;
          lines.push(prefix + (last ? '└── ' : '├── ') + item.name + (item.type === 'dir' ? '/' : ''));
          if (item.type === 'dir') walk(item.path, prefix + (last ? '    ' : '│   '));
        });
      }
      lines.push(normalize(path));
      walk(path, '');
      return lines.join('\n');
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = fs;
  if (global.addEventListener) {
    fs.load();
  }
})(typeof window !== 'undefined' ? window : globalThis);
