/* Notes — persistent notes with folders, search, pinning, autosave and export.
   Data contract shared with Spotlight: localStorage key "notes_v1", each note
   is { id, title, body, created, updated, pinned }. */
(function () {
  'use strict';
  var A = window.A;
  var KEY = 'notes_v1';
  var SELECTED_KEY = 'notes_selected_v1';
  var activeApi = null;
  var pendingSelect = null;

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function normalize(note) {
    return {
      id: note && note.id ? String(note.id) : A.util.uid('note'),
      title: note && note.title !== undefined ? String(note.title) : '',
      body: note && note.body !== undefined ? String(note.body) : '',
      created: Number(note && note.created) || Date.now(),
      updated: Number(note && note.updated) || Number(note && note.created) || Date.now(),
      pinned: !!(note && note.pinned)
    };
  }

  function loadNotes() {
    var raw = A.store.get(KEY, []);
    if (!Array.isArray(raw)) return [];
    var seen = {};
    return raw.filter(function (n) { return n && typeof n === 'object'; }).map(normalize).filter(function (n) {
      if (seen[n.id]) return false;
      seen[n.id] = true;
      return true;
    });
  }

  function saveNotes(list) {
    return A.store.set(KEY, list);
  }

  function safeFileName(title) {
    var name = String(title || 'Untitled Note')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!name) name = 'Untitled Note';
    return name.slice(0, 80) + '.txt';
  }

  function mount(root, win, opts) {
    opts = opts || {};
    /* Notes is a single-window app. If an older layout restore or the Window menu
       opens a second copy, close it so two windows cannot overwrite each other. */
    if (activeApi) {
      var existing = A.wm.windows().filter(function (w) { return w.appId === 'notes' && w.id !== win.id && !w.closing; })[0];
      if (existing) A.wm.focus(existing.id);
      A.wm.close(win.id);
      return;
    }

    var notes = loadNotes();
    var selectedId = null;
    var lastRenderedId = null;
    var query = '';
    var folder = 'all';
    var compact = false;
    var dirty = false;
    var saveTimer = null;
    var listTimer = null;
    var warnedStorage = false;
    var unsubscribe = null;

    var storedSelection = A.store.get(SELECTED_KEY, null);
    var initial = pendingSelect || opts.noteId || storedSelection;
    pendingSelect = null;
    if (initial && notes.some(function (n) { return n.id === initial; })) selectedId = initial;
    else if (notes.length) selectedId = notes.slice().sort(function (a, b) {
      return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0);
    })[0].id;

    /* ---------------- DOM ---------------- */
    var app = el('div', 'nt-app');
    var style = el('style');
    style.textContent = ''
      + '.nt-app{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--content-bg);color:var(--text);position:relative}'
      + '.nt-bar{display:flex;align-items:center;gap:6px;padding:7px 10px;min-height:44px;flex:0 0 auto;background:var(--win-head);border-bottom:1px solid var(--line)}'
      + '.nt-bar .nt-spacer{flex:1 1 auto}'
      + '.nt-newbtn{display:inline-flex;align-items:center;gap:6px}'
      + '.nt-newbtn svg{width:14px;height:14px}'
      + '.nt-status{font-size:10.5px;color:var(--text-dim);white-space:nowrap;min-width:86px;text-align:right;font-variant-numeric:tabular-nums}'
      + '.nt-main{display:flex;flex:1 1 auto;min-height:0;position:relative}'
      + '.nt-side{width:252px;flex:0 0 252px;min-height:0;display:flex;flex-direction:column;background:var(--sidebar-bg);border-right:1px solid var(--line)}'
      + '.nt-app.nt-side-closed .nt-side{display:none}'
      + '.nt-side-top{padding:8px 8px 6px;display:flex;gap:6px;align-items:center;border-bottom:1px solid var(--line)}'
      + '.nt-side-top .au-search{max-width:none;flex:1}'
      + '.nt-side-top .au-search input{width:100%;font-size:11.5px;min-height:28px;padding:5px 8px 5px 27px}'
      + '.nt-folders{padding:6px 6px 3px;display:flex;flex-direction:column;gap:1px}'
      + '.nt-folder{display:flex;align-items:center;gap:7px;padding:6px 8px;border:0;background:none;color:var(--text-dim);font-size:12px;font-weight:600;border-radius:6px;text-align:left;min-height:30px;width:100%}'
      + '.nt-folder:hover{background:var(--hover);color:var(--text)}'
      + '.nt-folder.nt-active{background:var(--accent);color:#fff}'
      + '.nt-folder svg{width:14px;height:14px;flex:0 0 14px}'
      + '.nt-count{margin-left:auto;font-size:10px;font-weight:600;opacity:.7;font-variant-numeric:tabular-nums}'
      + '.nt-list{flex:1;overflow:auto;padding:5px 6px 10px;min-height:0}'
      + '.nt-row{display:block;width:100%;text-align:left;border:0;background:none;color:var(--text);padding:8px 9px;border-radius:7px;margin-bottom:2px;position:relative}'
      + '.nt-row:hover{background:var(--hover)}'
      + '.nt-row.nt-active{background:var(--accent);color:#fff}'
      + '.nt-row-title{display:block;font-size:12.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:14px}'
      + '.nt-row-snip{display:block;font-size:10.5px;color:var(--text-dim);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.nt-row.nt-active .nt-row-snip,.nt-row.nt-active .nt-row-date{color:rgba(255,255,255,.78)}'
      + '.nt-row-date{display:block;font-size:9.5px;color:var(--text-faint);margin-top:3px}'
      + '.nt-pin-mark{position:absolute;top:8px;right:8px;font-size:10px;opacity:.8}'
      + '.nt-list-empty{padding:18px 12px;text-align:center;font-size:11.5px;color:var(--text-dim);line-height:1.45}'
      + '.nt-editor{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}'
      + '.nt-edit{display:flex;flex-direction:column;flex:1;min-height:0}'
      + '.nt-title{border:0;outline:none;background:transparent;color:var(--text);font-size:21px;font-weight:750;letter-spacing:-.01em;padding:16px 20px 4px;font-family:var(--font)}'
      + '.nt-title::placeholder{color:var(--text-faint)}'
      + '.nt-meta{padding:0 21px 8px;font-size:10.5px;color:var(--text-faint);border-bottom:1px solid var(--line)}'
      + '.nt-body{flex:1;border:0;outline:none;resize:none;background:transparent;color:var(--text);padding:13px 21px 10px;font-size:calc(13px * var(--text-scale));line-height:1.6;font-family:var(--font);min-height:0;width:100%}'
      + '.nt-body::placeholder{color:var(--text-faint)}'
      + '.nt-foot{display:flex;justify-content:space-between;gap:10px;padding:6px 18px;border-top:1px solid var(--line);font-size:10px;color:var(--text-faint);flex:0 0 auto}'
      + '.nt-scrim{display:none}'
      + '.nt-app.compact .nt-side{position:absolute;left:0;top:0;bottom:0;width:min(280px,84%);flex-basis:auto;z-index:6;transform:translateX(-104%);transition:transform .2s var(--ease);box-shadow:18px 0 40px rgba(0,0,0,.28)}'
      + '.nt-app.compact.nt-list-open .nt-side{transform:none}'
      + '.nt-app.compact .nt-scrim.nt-show{display:block;position:absolute;inset:0;z-index:5;background:rgba(0,0,0,.28)}'
      + '.nt-app.compact .nt-newlabel{display:none}'
      + '.nt-app.compact .nt-title{font-size:18px;padding:12px 14px 4px}'
      + '.nt-app.compact .nt-meta{padding:0 15px 7px}'
      + '.nt-app.compact .nt-body{padding:11px 15px 8px}'
      + '.nt-app.compact .nt-status{min-width:0}'
      + '.nt-empty-new{margin-top:4px}'
      + '@media (max-width:520px){.nt-app .nt-newbtn{padding:5px 8px}}';

    var bar = el('div', 'nt-bar');
    var sideBtn = el('button', 'au-iconbtn');
    sideBtn.innerHTML = A.icons.get('sidebar');
    sideBtn.title = 'Show or hide the notes list';
    sideBtn.setAttribute('aria-label', 'Show or hide the notes list');

    var newBtn = el('button', 'au-btn primary nt-newbtn');
    newBtn.innerHTML = A.icons.get('plus') + '<span class="nt-newlabel">New Note</span>';
    newBtn.title = 'New note (Ctrl+N)';
    newBtn.setAttribute('aria-label', 'New note');

    var pinBtn = el('button', 'au-iconbtn');
    pinBtn.innerHTML = A.icons.get('pin');
    pinBtn.title = 'Pin note';
    pinBtn.setAttribute('aria-label', 'Pin note');

    var exportBtn = el('button', 'au-iconbtn');
    exportBtn.innerHTML = A.icons.get('download');
    exportBtn.title = 'Export note as text';
    exportBtn.setAttribute('aria-label', 'Export note as text');

    var deleteBtn = el('button', 'au-iconbtn');
    deleteBtn.innerHTML = A.icons.get('trash');
    deleteBtn.title = 'Delete note';
    deleteBtn.setAttribute('aria-label', 'Delete note');

    var statusEl = el('span', 'nt-status', 'All changes saved');

    bar.appendChild(sideBtn);
    bar.appendChild(newBtn);
    bar.appendChild(el('span', 'nt-spacer'));
    bar.appendChild(pinBtn);
    bar.appendChild(exportBtn);
    bar.appendChild(deleteBtn);
    bar.appendChild(el('span', 'nt-spacer'));
    bar.appendChild(statusEl);

    var main = el('div', 'nt-main');
    var side = el('div', 'nt-side');
    var sideTop = el('div', 'nt-side-top');
    var searchWrap = el('div', 'au-search');
    searchWrap.innerHTML = A.icons.get('search');
    var searchInput = el('input', 'au-input');
    searchInput.type = 'search';
    searchInput.placeholder = 'Search notes';
    searchInput.setAttribute('aria-label', 'Search notes');
    searchWrap.appendChild(searchInput);
    sideTop.appendChild(searchWrap);

    var folders = el('div', 'nt-folders');
    var allBtn = el('button', 'nt-folder nt-active');
    allBtn.innerHTML = A.icons.get('notes') + '<span>All Notes</span><span class="nt-count" data-count="all">0</span>';
    var pinFolder = el('button', 'nt-folder');
    pinFolder.innerHTML = A.icons.get('pin') + '<span>Pinned</span><span class="nt-count" data-count="pinned">0</span>';
    folders.appendChild(allBtn);
    folders.appendChild(pinFolder);

    var listEl = el('div', 'nt-list');
    side.appendChild(sideTop);
    side.appendChild(folders);
    side.appendChild(listEl);

    var editor = el('div', 'nt-editor');
    var empty = el('div', 'au-empty');
    empty.innerHTML = '<span class="ae-glyph">' + A.icons.get('notes') + '</span>' +
      '<span class="ae-title">No note selected</span>' +
      '<span class="ae-sub">Choose a note from the list, or start a new one. Notes save automatically on this device.</span>';
    var emptyNew = el('button', 'au-btn primary nt-empty-new');
    emptyNew.innerHTML = A.icons.get('plus') + '<span>New Note</span>';
    empty.appendChild(emptyNew);

    var editWrap = el('div', 'nt-edit');
    var titleInput = el('input', 'nt-title');
    titleInput.type = 'text';
    titleInput.placeholder = 'Title';
    titleInput.setAttribute('aria-label', 'Note title');
    var metaEl = el('div', 'nt-meta');
    var bodyInput = el('textarea', 'nt-body');
    bodyInput.placeholder = 'Write something…';
    bodyInput.setAttribute('aria-label', 'Note text');
    var foot = el('div', 'nt-foot');
    var wordsEl = el('span');
    var savedEl = el('span');
    foot.appendChild(wordsEl);
    foot.appendChild(savedEl);
    editWrap.appendChild(titleInput);
    editWrap.appendChild(metaEl);
    editWrap.appendChild(bodyInput);
    editWrap.appendChild(foot);
    editor.appendChild(empty);
    editor.appendChild(editWrap);

    var scrim = el('div', 'nt-scrim');
    main.appendChild(side);
    main.appendChild(editor);
    main.appendChild(scrim);
    app.appendChild(style);
    app.appendChild(bar);
    app.appendChild(main);
    root.appendChild(app);
    A.wm.setTitle(win, 'Notes');

    /* ---------------- Data helpers ---------------- */
    function current() {
      for (var i = 0; i < notes.length; i++) if (notes[i].id === selectedId) return notes[i];
      return null;
    }

    function sortedFiltered() {
      var q = query.trim().toLowerCase();
      var list = notes.filter(function (n) {
        if (folder === 'pinned' && !n.pinned) return false;
        if (!q) return true;
        return (n.title || '').toLowerCase().indexOf(q) !== -1 ||
          (n.body || '').toLowerCase().indexOf(q) !== -1;
      });
      return list.sort(function (a, b) {
        return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0);
      });
    }

    function snippet(note) {
      var line = String(note.body || '').replace(/\s+/g, ' ').trim();
      if (!line) return 'No additional text';
      return line.length > 90 ? line.slice(0, 90) + '…' : line;
    }

    function updateCounts() {
      var all = app.querySelector('[data-count="all"]');
      var pinned = app.querySelector('[data-count="pinned"]');
      if (all) all.textContent = String(notes.length);
      if (pinned) pinned.textContent = String(notes.filter(function (n) { return n.pinned; }).length);
    }

    function setStatus(text) {
      statusEl.textContent = text;
    }

    function updateMeta() {
      var note = current();
      if (!note) {
        metaEl.textContent = '';
        wordsEl.textContent = '';
        return;
      }
      var value = bodyInput.value;
      var words = value.trim() ? (value.trim().match(/\S+/g) || []).length : 0;
      var when = new Date(note.updated || Date.now());
      metaEl.textContent = A.fmt.dateShort(when) + ' at ' + A.fmt.time(when, false) +
        (note.pinned ? ' · Pinned' : '');
      wordsEl.textContent = words + ' word' + (words === 1 ? '' : 's') + ' · ' + value.length + ' characters';
      savedEl.textContent = 'Note saved locally';
    }

    function updatePinButton() {
      var note = current();
      pinBtn.classList.toggle('active', !!(note && note.pinned));
      pinBtn.title = note && note.pinned ? 'Unpin note' : 'Pin note';
      pinBtn.setAttribute('aria-pressed', note && note.pinned ? 'true' : 'false');
    }

    function setButtonsEnabled() {
      var has = !!current();
      pinBtn.disabled = !has;
      exportBtn.disabled = !has;
      deleteBtn.disabled = !has;
      pinBtn.style.opacity = has ? '' : '.4';
      exportBtn.style.opacity = has ? '' : '.4';
      deleteBtn.style.opacity = has ? '' : '.4';
    }

    /* ---------------- Saving ---------------- */
    function saveNow() {
      clearTimeout(saveTimer);
      saveTimer = null;
      if (!dirty) return;
      dirty = false;
      var ok = saveNotes(notes);
      if (ok) {
        setStatus('Saved ' + A.fmt.time(new Date(), false));
        savedEl.textContent = 'Saved on this device';
      } else {
        setStatus('Not saved');
        if (!warnedStorage) {
          warnedStorage = true;
          A.toast('AuroraDesk could not save the notes. Device storage may be full.');
        }
      }
    }

    function queueSave() {
      dirty = true;
      setStatus('Saving…');
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveNow, 350);
    }

    function queueListRender() {
      clearTimeout(listTimer);
      listTimer = setTimeout(renderList, 140);
    }

    /* ---------------- Rendering ---------------- */
    function renderList() {
      listEl.innerHTML = '';
      var list = sortedFiltered();
      if (!list.length) {
        var msg = query.trim() ? 'No note matches "' + query.trim() + '".' :
          (folder === 'pinned' ? 'No pinned notes yet.' : 'No notes yet. Press New Note to write one.');
        listEl.appendChild(el('div', 'nt-list-empty', msg));
        updateCounts();
        return;
      }
      list.forEach(function (note) {
        var row = el('button', 'nt-row' + (note.id === selectedId ? ' nt-active' : ''));
        row.type = 'button';
        row.setAttribute('aria-current', note.id === selectedId ? 'true' : 'false');
        var title = el('span', 'nt-row-title', note.title.trim() || 'Untitled Note');
        var snip = el('span', 'nt-row-snip', snippet(note));
        var date = el('span', 'nt-row-date', A.util.relative(note.updated || note.created));
        row.appendChild(title);
        row.appendChild(snip);
        row.appendChild(date);
        if (note.pinned) {
          var mark = el('span', 'nt-pin-mark', '●');
          mark.setAttribute('aria-label', 'Pinned');
          row.appendChild(mark);
        }
        row.addEventListener('click', function () { select(note.id); });
        listEl.appendChild(row);
      });
      updateCounts();
    }

    function renderEditor() {
      var note = current();
      if (!note) {
        empty.style.display = '';
        editWrap.style.display = 'none';
        lastRenderedId = null;
        metaEl.textContent = '';
        wordsEl.textContent = '';
        setButtonsEnabled();
        updatePinButton();
        return;
      }
      empty.style.display = 'none';
      editWrap.style.display = 'flex';
      if (lastRenderedId !== note.id) {
        titleInput.value = note.title;
        bodyInput.value = note.body;
        lastRenderedId = note.id;
      }
      setButtonsEnabled();
      updatePinButton();
      updateMeta();
    }

    function select(id) {
      if (!notes.some(function (n) { return n.id === id; })) return;
      saveNow();
      selectedId = id;
      lastRenderedId = null;
      A.store.set(SELECTED_KEY, selectedId);
      if (compact) app.classList.remove('nt-list-open');
      renderList();
      renderEditor();
      scrim.classList.remove('nt-show');
    }

    function renderFolders() {
      allBtn.classList.toggle('nt-active', folder === 'all');
      pinFolder.classList.toggle('nt-active', folder === 'pinned');
      updateCounts();
    }

    function updateEditorFromInputs() {
      var note = current();
      if (!note) return;
      note.title = titleInput.value;
      note.body = bodyInput.value;
      note.updated = Date.now();
      updateMeta();
      queueSave();
      queueListRender();
    }

    /* ---------------- Actions ---------------- */
    function createNote() {
      saveNow();
      var note = normalize({ title: '', body: '', created: Date.now(), updated: Date.now(), pinned: false });
      notes.unshift(note);
      selectedId = note.id;
      lastRenderedId = null;
      dirty = true;
      saveNow();
      folder = 'all';
      query = '';
      searchInput.value = '';
      renderFolders();
      if (compact) app.classList.remove('nt-list-open');
      renderList();
      renderEditor();
      A.store.set(SELECTED_KEY, selectedId);
      setTimeout(function () { titleInput.focus(); }, 50);
    }

    function deleteNote() {
      var note = current();
      if (!note) return;
      A.dialog.confirm(
        'Delete note?',
        '"' + (note.title.trim() || 'Untitled Note') + '" is removed from this device. This cannot be undone.',
        { danger: true, confirmText: 'Delete' }
      ).then(function (ok) {
        if (!ok) return;
        saveNow();
        notes = notes.filter(function (n) { return n.id !== note.id; });
        saveNotes(notes);
        selectedId = null;
        lastRenderedId = null;
        var remaining = sortedFiltered();
        if (remaining.length) selectedId = remaining[0].id;
        A.store.set(SELECTED_KEY, selectedId);
        renderList();
        renderEditor();
        A.toast('Note deleted.');
      });
    }

    function togglePin() {
      var note = current();
      if (!note) return;
      saveNow();
      note.pinned = !note.pinned;
      note.updated = Date.now();
      saveNotes(notes);
      renderList();
      updatePinButton();
      updateMeta();
      A.toast(note.pinned ? 'Note pinned.' : 'Note unpinned.');
    }

    function exportNote() {
      var note = current();
      if (!note) return;
      saveNow();
      var title = note.title.trim() || 'Untitled Note';
      var content = title + '\n\n' + (note.body || '') + '\n';
      var filename = safeFileName(title);
      if (A.native.available) {
        /* Android WebView cannot complete a blob download without a native download
           listener, so use the real Android share sheet instead of a silent failure. */
        var result = A.native.call('shareText', content);
        if (result && result.ok) A.toast('Choose an app to save "' + filename + '".');
        else A.toast('Export failed: ' + ((result && result.error) || 'Sharing is not available.'));
        return;
      }
      A.util.download(filename, content, 'text/plain');
      A.toast('Downloaded ' + filename);
    }

    function focusSearch() {
      searchInput.focus();
      searchInput.select();
    }

    function request(action) {
      if (action === 'new') createNote();
      else if (action === 'delete') deleteNote();
      else if (action === 'export') exportNote();
      else if (action === 'pin') togglePin();
      else if (action === 'focusSearch') focusSearch();
    }

    /* ---------------- Events ---------------- */
    newBtn.addEventListener('click', createNote);
    emptyNew.addEventListener('click', createNote);
    pinBtn.addEventListener('click', togglePin);
    exportBtn.addEventListener('click', exportNote);
    deleteBtn.addEventListener('click', deleteNote);

    titleInput.addEventListener('input', updateEditorFromInputs);
    bodyInput.addEventListener('input', updateEditorFromInputs);
    titleInput.addEventListener('blur', saveNow);
    bodyInput.addEventListener('blur', saveNow);

    searchInput.addEventListener('input', function () {
      query = searchInput.value;
      renderList();
    });

    allBtn.addEventListener('click', function () {
      folder = 'all';
      renderFolders();
      renderList();
    });
    pinFolder.addEventListener('click', function () {
      folder = 'pinned';
      renderFolders();
      renderList();
    });

    sideBtn.addEventListener('click', function () {
      if (compact) {
        app.classList.toggle('nt-list-open');
        scrim.classList.toggle('nt-show', app.classList.contains('nt-list-open'));
      } else {
        app.classList.toggle('nt-side-closed');
      }
    });
    scrim.addEventListener('click', function () {
      app.classList.remove('nt-list-open');
      scrim.classList.remove('nt-show');
    });

    var keyHandler = function (e) {
      var active = A.wm.active();
      if (!active || active.id !== win.id) return;
      var mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        e.stopPropagation();
        createNote();
        return;
      }
      if (mod && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        e.stopPropagation();
        focusSearch();
        return;
      }
      if (e.key === 'Escape') {
        if (document.activeElement === searchInput) {
          e.preventDefault();
          searchInput.value = '';
          query = '';
          renderList();
          searchInput.blur();
        } else if (compact && app.classList.contains('nt-list-open')) {
          app.classList.remove('nt-list-open');
          scrim.classList.remove('nt-show');
        }
      }
    };
    document.addEventListener('keydown', keyHandler, true);

    unsubscribe = A.bus.on('notes-select', function (id) {
      if (id && notes.some(function (n) { return n.id === id; })) select(id);
    });

    function updateCompact() {
      var width = root.clientWidth || app.clientWidth || 0;
      var next = width > 0 && width < 620;
      if (next !== compact) {
        compact = next;
        app.classList.toggle('compact', compact);
        if (!compact) {
          app.classList.remove('nt-list-open');
          app.classList.remove('nt-side-closed');
          scrim.classList.remove('nt-show');
        } else {
          app.classList.remove('nt-side-closed');
          if (selectedId) {
            app.classList.remove('nt-list-open');
            scrim.classList.remove('nt-show');
          } else {
            app.classList.add('nt-list-open');
            scrim.classList.add('nt-show');
          }
        }
      }
    }

    var observer = null;
    if (window.ResizeObserver) {
      observer = new ResizeObserver(updateCompact);
      observer.observe(root);
    }
    window.addEventListener('resize', updateCompact);
    updateCompact();
    renderFolders();
    renderList();
    renderEditor();

    activeApi = {
      select: select,
      create: createNote,
      delete: deleteNote,
      export: exportNote,
      pin: togglePin,
      focusSearch: focusSearch,
      request: request
    };

    win.notesFlush = saveNow;

    /* ---------------- Cleanup ---------------- */
    win.unmountNotes = function () {
      saveNow();
      clearTimeout(saveTimer);
      clearTimeout(listTimer);
      document.removeEventListener('keydown', keyHandler, true);
      if (observer) observer.disconnect();
      window.removeEventListener('resize', updateCompact);
      if (unsubscribe) unsubscribe();
      activeApi = null;
      win.notesFlush = null;
      win.unmountNotes = null;
      try { root.innerHTML = ''; } catch (e) { /* the window may already be gone */ }
    };
  }

  A.apps.register({
    id: 'notes',
    name: 'Notes',
    icon: 'notes',
    category: 'Productivity',
    width: 840,
    height: 560,
    minWidth: 380,
    minHeight: 300,
    single: true,
    about: 'Write, search, pin and export notes. Notes stay on this device.',
    mount: mount,
    unmount: function (root, win) {
      if (win && win.unmountNotes) win.unmountNotes();
    },
    menus: function (win) {
      return {
        File: [
          { label: 'New Note', shortcut: 'Ctrl+N', action: function () { if (window.A.notesApp) window.A.notesApp.request('new'); } },
          { label: 'Export Note…', action: function () { if (window.A.notesApp) window.A.notesApp.request('export'); } },
          { label: 'Delete Note', action: function () { if (window.A.notesApp) window.A.notesApp.request('delete'); } }
        ],
        Edit: [
          { label: 'Find in Notes', shortcut: 'Ctrl+F', action: function () { if (window.A.notesApp) window.A.notesApp.request('focusSearch'); } },
          { label: 'Pin or Unpin Note', action: function () { if (window.A.notesApp) window.A.notesApp.request('pin'); } }
        ]
      };
    }
  });

  window.A.notesApp = {
    open: function (id) {
      pendingSelect = id || null;
      var existing = A.wm.windows().filter(function (w) { return w.appId === 'notes' && !w.closing; })[0];
      if (existing) {
        A.wm.focus(existing.id);
        if (activeApi && id) {
          activeApi.select(id);
          pendingSelect = null;
        }
      } else {
        A.wm.open('notes');
      }
    },
    request: function (action) {
      if (activeApi) activeApi.request(action);
      else if (action !== 'new') A.toast('Open Notes first.');
    }
  };
})();
