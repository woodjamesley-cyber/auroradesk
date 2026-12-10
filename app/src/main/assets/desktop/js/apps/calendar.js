/* Calendar: month, week and day views with persistent local events. */
(function () {
  'use strict';
  var A = window.A;
  var KEY = 'calendar_v1';
  var VIEW_KEY = 'calendar_view_v1';
  var DAY_MS = 86400000;
  var HOUR_H = 40;
  var COLORS = ['#0A84FF', '#30D158', '#FF9F0A', '#FF453A', '#BF5AF2', '#8E8E93'];
  var WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var mounted = null;
  var pendingEventId = null;
  var styleDone = false;

  function pad(n) { return String(n).padStart(2, '0'); }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dateOf(key) {
    var m = String(key || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return new Date();
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function addDays(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }
  function startOfWeek(d) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -x.getDay()); }
  function sameMonth(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth(); }
  function sameDay(a, b) { return keyOf(a) === keyOf(b); }
  function timeToMin(t) {
    var m = String(t || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return 0;
    return Math.min(1439, Math.max(0, Number(m[1]) * 60 + Number(m[2])));
  }
  function minToTime(min) {
    min = Math.max(0, Math.min(1439, Math.round(min)));
    return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  }
  function fmtTime(t) {
    var m = timeToMin(t);
    var d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
    return A.fmt.time(d, false);
  }
  function hourLabel(h) {
    var d = new Date(2000, 0, 1, h, 0);
    return A.fmt.time(d, false);
  }
  function eventMs(ev) {
    var d = dateOf(ev.date);
    var smin = ev.allDay ? 0 : timeToMin(ev.start);
    var emin = ev.allDay ? 1439 : timeToMin(ev.end);
    var start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(smin / 60), smin % 60).getTime();
    var end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(emin / 60), emin % 60).getTime();
    if (!(end > start)) end = start + 3600000;
    return { start: start, end: end };
  }
  function validTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || '')); }
  function normalize(ev) {
    return {
      id: ev && ev.id ? String(ev.id) : A.util.uid('ev'),
      title: String((ev && ev.title) || 'Untitled event'),
      date: (ev && /^\d{4}-\d{2}-\d{2}$/.test(ev.date || '')) ? ev.date : keyOf(new Date()),
      start: validTime(ev && ev.start) ? ev.start : '09:00',
      end: validTime(ev && ev.end) ? ev.end : '10:00',
      allDay: !!(ev && ev.allDay),
      notes: String((ev && ev.notes) || ''),
      color: (ev && /^#[0-9a-fA-F]{6}$/.test(ev.color || '')) ? ev.color : COLORS[0]
    };
  }
  function loadEvents() {
    var raw = A.store.get(KEY, []);
    if (!Array.isArray(raw)) return [];
    return raw.filter(function (e) { return e && typeof e === 'object'; }).map(normalize);
  }
  function sortEvents(list) {
    return list.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return a.start.localeCompare(b.start);
    });
  }
  function saveEvents(list) {
    var ok = A.store.set(KEY, sortEvents(list));
    if (!ok) A.toast('Storage is blocked. The event change may not survive a restart.');
    return ok;
  }
  function eventLabel(ev) {
    if (ev.allDay) return 'All day · ' + ev.title;
    return fmtTime(ev.start) + ' · ' + ev.title;
  }

  function injectStyles() {
    if (styleDone) return;
    styleDone = true;
    var css = document.createElement('style');
    css.id = 'calendar-styles';
    css.textContent = [
      '.cal-app{display:flex;flex-direction:column;flex:1;min-height:0;height:100%;background:var(--content-bg)}',
      '.cal-toolbar{flex-wrap:wrap;row-gap:6px}',
      '.cal-toolbar .cal-title{font-size:15px;font-weight:750;letter-spacing:-.01em;padding:0 4px;min-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cal-nav{display:flex;gap:3px;align-items:center}',
      '.cal-nav button{width:28px;height:28px;border-radius:7px;color:var(--text-dim);display:flex;align-items:center;justify-content:center;font-size:16px}',
      '.cal-nav button:hover{background:var(--hover);color:var(--text)}',
      '.cal-search{max-width:220px;min-width:110px;flex:1 1 130px}',
      '.cal-search input{min-height:28px;height:28px;font-size:11.5px}',
      '.cal-seg button{min-height:24px;padding:3px 8px}',
      '.cal-sub{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 12px;border-bottom:1px solid var(--line);min-height:30px;flex:0 0 auto}',
      '.cal-count{font-size:10.5px;color:var(--text-dim);font-weight:600;white-space:nowrap}',
      '.cal-hint{font-size:10px;color:var(--text-faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cal-match{display:inline-flex;align-items:center;gap:4px;font-size:10px;padding:2px 7px;border-radius:10px;background:var(--field-bg);border:1px solid var(--field-border);max-width:190px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cal-match i{width:6px;height:6px;border-radius:50%;display:block;flex:0 0 6px}',
      '.cal-view{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;overflow:auto}',
      '.cal-week.cal-multi{min-width:660px}',
      '.cal-month{display:flex;flex-direction:column;flex:1;min-height:0;padding:0 8px 8px;position:relative}',
      '.cal-weekdays{display:grid;grid-template-columns:repeat(7,1fr);padding:3px 0 5px;font-size:10px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;color:var(--text-faint);text-align:center}',
      '.cal-grid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(7,1fr);grid-template-rows:repeat(6,minmax(0,1fr));border-top:1px solid var(--line);border-left:1px solid var(--line)}',
      '.cal-day{position:relative;min-height:0;min-width:0;overflow:hidden;text-align:left;padding:2px 3px 3px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);background:transparent;display:flex;flex-direction:column;gap:2px;color:var(--text);border-radius:0}',
      '.cal-day:hover{background:var(--hover)}',
      '.cal-day.out{opacity:.42}',
      '.cal-day.sel{box-shadow:inset 0 0 0 2px var(--accent)}',
      '.cal-daynum{font-size:10.5px;font-weight:650;line-height:1.5;min-width:18px;height:18px;text-align:center;border-radius:9px;align-self:flex-start;padding:0 3px;color:var(--text-dim)}',
      '.cal-day.today .cal-daynum{background:var(--accent);color:#fff;font-weight:750}',
      '.cal-chip{display:flex;align-items:center;gap:3px;width:100%;text-align:left;font-size:9px;line-height:1.35;padding:1px 4px;border-radius:4px;color:#fff;background:#0a84ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 0 auto;font-weight:600}',
      '.cal-chip .ct{opacity:.86;font-weight:500;flex:0 0 auto}',
      '.cal-chip .cn{overflow:hidden;text-overflow:ellipsis}',
      '.cal-more{font-size:8.5px;color:var(--text-faint);padding:0 3px;font-weight:600;flex:0 0 auto}',
      '.cal-empty-month{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;color:var(--text-faint);font-size:11px}',
      '.cal-week{display:flex;flex-direction:column;flex:1;min-height:0;position:relative}',
      '.cal-allrow{display:grid;grid-template-columns:46px repeat(var(--days),1fr);border-bottom:1px solid var(--line);min-height:24px;flex:0 0 auto;max-height:78px;overflow:auto}',
      '.cal-allrow .cal-gut{font-size:8.5px;color:var(--text-faint);padding:4px 3px;text-align:right;text-transform:uppercase;letter-spacing:.03em}',
      '.cal-allcell{padding:2px 3px;border-left:1px solid var(--line);display:flex;flex-direction:column;gap:2px;min-height:22px}',
      '.cal-headrow{display:grid;grid-template-columns:46px repeat(var(--days),1fr);flex:0 0 auto;border-bottom:1px solid var(--line)}',
      '.cal-headcell{padding:4px 3px;text-align:center;border-left:1px solid var(--line);min-width:0}',
      '.cal-headcell .hd{font-size:9px;text-transform:uppercase;letter-spacing:.04em;color:var(--text-faint);font-weight:700}',
      '.cal-headcell .hn{font-size:14px;font-weight:700;line-height:1.3}',
      '.cal-headcell.today .hn{color:var(--accent)}',
      '.cal-headcell.sel{background:var(--accent-soft)}',
      '.cal-scroll{flex:1;min-height:0;overflow:auto;position:relative}',
      '.cal-inner{display:grid;grid-template-columns:46px 1fr;min-height:' + (24 * HOUR_H) + 'px}',
      '.cal-times{position:relative;height:' + (24 * HOUR_H) + 'px}',
      '.cal-tlabel{position:absolute;right:4px;transform:translateY(-6px);font-size:8.5px;color:var(--text-faint);white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.cal-cols{display:grid;grid-template-columns:repeat(var(--days),minmax(0,1fr));position:relative;height:' + (24 * HOUR_H) + 'px}',
      '.cal-col{position:relative;height:' + (24 * HOUR_H) + 'px;border-left:1px solid var(--line);min-width:0;background-image:linear-gradient(to bottom,var(--line) 1px,transparent 1px);background-size:100% ' + HOUR_H + 'px}',
      '.cal-col.selcol{background-color:var(--accent-soft)}',
      '.cal-evt{position:absolute;padding:2px 4px;border-radius:4px;color:#fff;font-size:9px;line-height:1.3;overflow:hidden;border-left:2px solid rgba(255,255,255,.55);box-shadow:0 1px 3px rgba(0,0,0,.18);min-height:16px;text-align:left}',
      '.cal-evt .et{font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cal-evt .en{font-size:8px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.cal-now{position:absolute;left:0;right:0;height:1.5px;background:#ff453a;z-index:3;pointer-events:none}',
      '.cal-now::before{content:"";position:absolute;left:-3px;top:-2px;width:6px;height:6px;border-radius:50%;background:#ff453a}',
      '.cal-empty-day{position:absolute;top:104px;left:52px;right:10px;z-index:4;text-align:center;color:var(--text-dim);font-size:11px;background:var(--content-bg);border:1px solid var(--line);border-radius:8px;padding:10px 12px;box-shadow:0 4px 14px rgba(0,0,0,.12);pointer-events:none}',
      '.cal-week .cal-scroll{overscroll-behavior:contain}',
      '.cal-editor{width:min(470px,100%);max-height:min(88vh,620px);overflow:auto}',
      '.cal-editor h3{margin-bottom:10px}',
      '.cal-field{display:flex;flex-direction:column;gap:4px;margin-bottom:9px;min-width:0;flex:1}',
      '.cal-field>span{font-size:10px;text-transform:uppercase;letter-spacing:.04em;font-weight:700;color:var(--text-faint)}',
      '.cal-field .dlg-field{margin-bottom:0;width:100%;min-height:34px;font-size:13px}',
      '.cal-field textarea.dlg-field{min-height:64px;resize:vertical;line-height:1.4}',
      '.cal-row2{display:flex;gap:9px;flex-wrap:wrap}',
      '.cal-row2 .cal-field{min-width:120px}',
      '.cal-editor input[type="date"],.cal-editor input[type="time"]{color-scheme:dark light;min-height:34px;padding:6px 8px;border-radius:8px;border:1px solid var(--field-border);background:var(--field-bg);color:var(--text);font-family:inherit;font-size:12.5px;width:100%}',
      '.cal-allday{display:flex;align-items:center;gap:7px;margin:0 0 9px;font-size:12px;color:var(--text)}',
      '.cal-allday input{width:16px;height:16px;accent-color:var(--accent)}',
      '.cal-swatches{display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 4px}',
      '.cal-swatch{width:22px;height:22px;border-radius:50%;border:2px solid transparent}',
      '.cal-swatch.on{border-color:var(--text);box-shadow:0 0 0 2px var(--panel-solid) inset}',
      '.cal-editor-note{font-size:10px;color:var(--text-faint);line-height:1.4;margin:9px 0 2px}',
      '.cal-err{font-size:11px;color:#ff5f57;min-height:15px;margin:4px 0}',
      '.cal-editor .dlg-actions{flex-wrap:wrap;gap:7px;margin-top:4px}',
      '.cal-editor .dlg-actions .left{margin-right:auto;display:flex;gap:6px;flex-wrap:wrap}',
      '@media (max-width:620px){' +
        '.cal-hint{display:none}' +
        '.cal-toolbar{padding:6px 8px;gap:5px}' +
        '.cal-toolbar .cal-title{font-size:13px}' +
        '.cal-search{order:5;flex:1 1 120px;max-width:none}' +
        '.cal-seg{order:6}' +
        '.cal-chip{font-size:8px;padding:0 3px}' +
        '.cal-chip .ct{display:none}' +
        '.cal-daynum{font-size:10px;height:16px;min-width:16px}' +
        '.cal-month{padding:0 4px 5px}' +
        '.cal-weekdays{font-size:9px}' +
        '.cal-allrow,.cal-headrow{grid-template-columns:38px repeat(var(--days),minmax(0,1fr))}' +
        '.cal-inner{grid-template-columns:38px 1fr}' +
        '.cal-tlabel{font-size:8px}' +
        '.cal-evt{font-size:8px;padding:1px 2px}' +
      '}' +
      '@media (max-width:420px){.cal-grid{grid-template-rows:repeat(6,minmax(30px,1fr))}.cal-more{display:none}}'
    ].join('\n');
    document.head.appendChild(css);
  }

  function buildEditor(ev, presetDate, presetStart, presetEnd, onDone) {
    var draft = ev ? Object.assign({}, ev) : {
      id: null, title: '', date: presetDate || keyOf(new Date()),
      start: presetStart || '09:00', end: presetEnd || '10:00',
      allDay: false, notes: '', color: COLORS[0]
    };
    var box = document.createElement('div');
    box.className = 'dialog cal-editor';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', ev ? 'Edit event' : 'New event');
    box.innerHTML =
      '<h3>' + (ev ? 'Edit Event' : 'New Event') + '</h3>' +
      '<label class="cal-field"><span>Title</span><input class="dlg-field" data-f="title" type="text" placeholder="Event title" autocomplete="off"></label>' +
      '<div class="cal-row2">' +
        '<label class="cal-field"><span>Date</span><input data-f="date" type="date"></label>' +
        '<label class="cal-field cal-field-time"><span>Starts</span><input data-f="start" type="time" step="300"></label>' +
        '<label class="cal-field cal-field-time"><span>Ends</span><input data-f="end" type="time" step="300"></label>' +
      '</div>' +
      '<label class="cal-allday"><input data-f="allDay" type="checkbox"> All day event</label>' +
      '<label class="cal-field"><span>Notes</span><textarea class="dlg-field" data-f="notes" rows="3" placeholder="Optional notes"></textarea></label>' +
      '<div class="cal-field"><span>Colour</span><div class="cal-swatches"></div></div>' +
      '<div class="cal-err" role="alert"></div>' +
      '<div class="cal-editor-note">This event is saved on this device. To write it into an Android calendar, use “Add to Android Calendar” and confirm there.</div>' +
      '<div class="dlg-actions">' +
        '<div class="left">' + (ev ? '<button class="btn danger" data-act="del">Delete</button>' : '') +
        '<button class="btn" data-act="android">Add to Android Calendar</button></div>' +
        '<button class="btn" data-act="cancel">Cancel</button>' +
        '<button class="btn primary" data-act="save">Save</button>' +
      '</div>';

    var title = box.querySelector('[data-f="title"]');
    var date = box.querySelector('[data-f="date"]');
    var start = box.querySelector('[data-f="start"]');
    var end = box.querySelector('[data-f="end"]');
    var allDay = box.querySelector('[data-f="allDay"]');
    var notes = box.querySelector('[data-f="notes"]');
    var err = box.querySelector('.cal-err');
    var swatches = box.querySelector('.cal-swatches');
    var timeFields = box.querySelectorAll('.cal-field-time');

    title.value = draft.title; date.value = draft.date; start.value = draft.start;
    end.value = draft.end; allDay.checked = !!draft.allDay; notes.value = draft.notes;
    box.style.colorScheme = A.theme;

    function paintSwatches() {
      swatches.innerHTML = '';
      COLORS.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'cal-swatch' + (draft.color === c ? ' on' : '');
        b.style.background = c;
        b.title = c;
        b.setAttribute('aria-label', 'Colour ' + c);
        b.onclick = function () { draft.color = c; paintSwatches(); };
        swatches.appendChild(b);
      });
    }
    paintSwatches();

    function syncAllDay() {
      timeFields.forEach(function (f) { f.style.opacity = allDay.checked ? '.4' : '1'; });
      start.disabled = allDay.checked;
      end.disabled = allDay.checked;
    }
    allDay.addEventListener('change', syncAllDay);
    syncAllDay();

    var handle = A.dialog.custom(box);
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      handle.close();
      onDone && onDone(false);
    }
    box._esc = close;
    handle.layer.onclick = function (e) { if (e.target === handle.layer) close(); };

    function showError(msg) { err.textContent = msg; }

    function readForm() {
      draft.title = title.value.trim();
      draft.date = date.value;
      draft.start = start.value || '09:00';
      draft.end = end.value || '10:00';
      draft.allDay = allDay.checked;
      draft.notes = notes.value;
      return draft;
    }

    function validate() {
      if (!draft.title) { showError('Add a title for the event.'); title.focus(); return false; }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || isNaN(dateOf(draft.date).getTime())) {
        showError('Choose a valid date.'); date.focus(); return false;
      }
      if (!draft.allDay) {
        if (!validTime(draft.start) || !validTime(draft.end)) { showError('Use a valid start and end time.'); return false; }
        if (timeToMin(draft.end) <= timeToMin(draft.start)) { showError('The end time must be later than the start time.'); end.focus(); return false; }
      }
      return true;
    }

    var deleteArmed = false;
    var deleteTimer = null;
    var del = box.querySelector('[data-act="del"]');
    if (del) {
      del.onclick = function () {
        if (!deleteArmed) {
          deleteArmed = true;
          del.textContent = 'Tap again to delete';
          clearTimeout(deleteTimer);
          deleteTimer = setTimeout(function () { deleteArmed = false; del.textContent = 'Delete'; }, 3500);
          return;
        }
        clearTimeout(deleteTimer);
        onDone && onDone(true, 'delete', ev);
        closed = true;
        handle.close();
      };
    }

    box.querySelector('[data-act="cancel"]').onclick = close;
    box.querySelector('[data-act="save"]').onclick = function () {
      readForm();
      if (!validate()) return;
      onDone && onDone(false, 'save', draft);
      closed = true;
      handle.close();
    };
    box.querySelector('[data-act="android"]').onclick = function () {
      readForm();
      if (!validate()) return;
      var ms = eventMs(draft);
      A.native.addCalendarEvent(draft.title, ms.start, ms.end, draft.notes);
    };

    setTimeout(function () { title.focus(); title.select(); }, 40);
    return box;
  }

  function mount(root, win) {
    injectStyles();
    root.innerHTML = '';
    var events = loadEvents();
    var view = (A.store.get(VIEW_KEY, 'month') === 'week' || A.store.get(VIEW_KEY, 'month') === 'day')
      ? A.store.get(VIEW_KEY, 'month') : 'month';
    var cursor = new Date();
    var selected = new Date();
    var query = '';
    var scrollMemo = { week: null, day: null };

    var app = document.createElement('div');
    app.className = 'app cal-app';
    app.innerHTML =
      '<div class="app-toolbar cal-toolbar">' +
        '<div class="cal-nav">' +
          '<button data-nav="prev" aria-label="Previous" title="Previous">‹</button>' +
          '<button data-nav="today" style="width:auto;padding:0 8px;font-size:11px;font-weight:650">Today</button>' +
          '<button data-nav="next" aria-label="Next" title="Next">›</button>' +
        '</div>' +
        '<div class="cal-title" aria-live="polite"></div>' +
        '<div class="spacer"></div>' +
        '<div class="au-search cal-search">' + A.icons.get('search') + '<input class="au-input" type="search" placeholder="Search events" aria-label="Search events"></div>' +
        '<div class="au-seg cal-seg" role="tablist" aria-label="Calendar view">' +
          '<button data-view="month" role="tab">Month</button>' +
          '<button data-view="week" role="tab">Week</button>' +
          '<button data-view="day" role="tab">Day</button>' +
        '</div>' +
        '<button class="au-btn primary" data-act="new">+ New Event</button>' +
      '</div>' +
      '<div class="cal-sub"></div>' +
      '<div class="cal-view" role="tabpanel"></div>';
    root.appendChild(app);

    var titleEl = app.querySelector('.cal-title');
    var subEl = app.querySelector('.cal-sub');
    var viewEl = app.querySelector('.cal-view');
    var searchInput = app.querySelector('.cal-search input');
    var segButtons = app.querySelectorAll('.cal-seg button');

    function filtered() {
      if (!query) return events;
      var q = query.toLowerCase();
      return events.filter(function (e) {
        return (e.title || '').toLowerCase().indexOf(q) !== -1 || (e.notes || '').toLowerCase().indexOf(q) !== -1;
      });
    }
    function eventsOn(key) { return filtered().filter(function (e) { return e.date === key; }); }
    function rangeEvents(start, end) {
      var a = keyOf(start), b = keyOf(end);
      return filtered().filter(function (e) { return e.date >= a && e.date <= b; }).sort(function (x, y) {
        if (x.date !== y.date) return x.date < y.date ? -1 : 1;
        if (x.allDay !== y.allDay) return x.allDay ? -1 : 1;
        return x.start.localeCompare(y.start);
      });
    }
    function rangeLabel(start, end) {
      var sameYear = start.getFullYear() === end.getFullYear();
      var optsA = { month: 'short', day: 'numeric' };
      var optsB = { month: 'short', day: 'numeric' };
      if (!sameYear) { optsA.year = 'numeric'; optsB.year = 'numeric'; }
      return start.toLocaleDateString(undefined, optsA) + ' – ' + end.toLocaleDateString(undefined, optsB);
    }

    function setView(v) {
      view = v;
      A.store.set(VIEW_KEY, v);
      render();
    }

    function nav(dir) {
      if (view === 'month') cursor = new Date(cursor.getFullYear(), cursor.getMonth() + dir, 1);
      else if (view === 'week') cursor = addDays(cursor, dir * 7);
      else cursor = addDays(cursor, dir);
      selected = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      render();
    }

    function goToday() {
      cursor = new Date();
      selected = new Date();
      render();
    }

    function setCursorDate(d) {
      cursor = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      selected = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
    }

    function renderSub(count, extra) {
      subEl.innerHTML = '';
      var c = document.createElement('span');
      c.className = 'cal-count';
      c.textContent = query ? (count + ' match' + (count === 1 ? '' : 'es') + ' for “' + query + '”') : (count + ' event' + (count === 1 ? '' : 's'));
      subEl.appendChild(c);
      var hint = document.createElement('span');
      hint.className = 'cal-hint';
      hint.textContent = extra || (view === 'month' ? 'Click any day to open it.' : 'Click an empty time slot to add an event.');
      subEl.appendChild(hint);
      if (query) {
        filtered().slice(0, 6).forEach(function (e) {
          var m = document.createElement('button');
          m.className = 'cal-match';
          m.innerHTML = '<i style="background:' + e.color + '"></i><span></span>';
          m.querySelector('span').textContent = A.fmt.dateShort(dateOf(e.date)) + ' · ' + e.title;
          m.onclick = function () { openEventEditor(e); };
          subEl.appendChild(m);
        });
      }
    }

    function renderMonth() {
      var first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      var gridStart = startOfWeek(first);
      var todayKey = keyOf(new Date());
      var selKey = keyOf(selected);
      var html = '<div class="cal-month"><div class="cal-weekdays">' +
        WEEKDAYS.map(function (d) { return '<span>' + d + '</span>'; }).join('') +
        '</div><div class="cal-grid">';
      var count = 0;
      for (var i = 0; i < 42; i++) {
        var d = addDays(gridStart, i);
        var k = keyOf(d);
        var list = eventsOn(k);
        if (sameMonth(d, cursor)) count += list.length;
        var cls = 'cal-day' + (sameMonth(d, cursor) ? '' : ' out') + (k === todayKey ? ' today' : '') + (k === selKey ? ' sel' : '');
        html += '<div class="' + cls + '" data-date="' + k + '" role="button" tabindex="0" aria-label="' + A.util.esc(d.toDateString() + ', ' + list.length + ' events') + '">' +
          '<span class="cal-daynum">' + d.getDate() + '</span>';
        list.slice(0, 3).forEach(function (e) {
          html += '<button class="cal-chip" data-ev="' + A.util.esc(e.id) + '" style="background:' + e.color + '" title="' + A.util.esc(eventLabel(e)) + '">' +
            (e.allDay ? '' : '<span class="ct">' + A.util.esc(fmtTime(e.start)) + '</span>') +
            '<span class="cn">' + A.util.esc(e.title) + '</span></button>';
        });
        if (list.length > 3) html += '<span class="cal-more">+' + (list.length - 3) + ' more</span>';
        html += '</div>';
      }
      html += '</div>';
      if (!count) html += '<div class="cal-empty-month">No events this month. Use “New Event” to add one.</div>';
      html += '</div>';
      viewEl.innerHTML = html;
      var monthEl = viewEl.querySelector('.cal-month');
      monthEl.querySelectorAll('.cal-day').forEach(function (cell) {
        cell.addEventListener('click', function (e) {
          if (e.target.closest('.cal-chip')) return;
          setCursorDate(dateOf(cell.dataset.date));
          setView('day');
        });
        cell.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cell.click(); }
        });
      });
      viewEl.querySelectorAll('.cal-chip').forEach(function (chip) {
        chip.addEventListener('click', function (e) {
          e.stopPropagation();
          var ev = events.filter(function (x) { return x.id === chip.dataset.ev; })[0];
          if (ev) openEventEditor(ev);
        });
      });
      titleEl.textContent = A.fmt.monthYear(cursor);
      renderSub(count);
    }

    function layoutDay(list) {
      var timed = list.filter(function (e) { return !e.allDay; }).map(function (e) {
        return { ev: e, s: timeToMin(e.start), e: Math.max(timeToMin(e.start) + 20, timeToMin(e.end)) };
      }).sort(function (a, b) { return a.s - b.s; });
      var out = [];
      var cluster = [];
      var clusterEnd = -1;
      function flush() {
        if (!cluster.length) return;
        var lanes = [];
        cluster.forEach(function (item) {
          var lane = 0;
          while (lanes[lane] !== undefined && lanes[lane] > item.s) lane++;
          lanes[lane] = item.e;
          item.lane = lane;
        });
        var total = lanes.length;
        cluster.forEach(function (item) { item.lanes = total; out.push(item); });
        cluster = [];
        clusterEnd = -1;
      }
      timed.forEach(function (item) {
        if (item.s >= clusterEnd) flush();
        cluster.push(item);
        clusterEnd = Math.max(clusterEnd, item.e);
      });
      flush();
      return out;
    }

    function renderTimeGrid(days, labelMode) {
      var start = days[0];
      var end = days[days.length - 1];
      var todayKey = keyOf(new Date());
      var html = '<div class="cal-week' + (days.length > 1 ? ' cal-multi' : '') + '" style="--days:' + days.length + '">';
      html += '<div class="cal-allrow" style="grid-template-columns:46px repeat(' + days.length + ',1fr)"><div class="cal-gut">all day</div>';
      days.forEach(function (d) {
        var list = eventsOn(keyOf(d)).filter(function (e) { return e.allDay; });
        html += '<div class="cal-allcell" data-date="' + keyOf(d) + '">';
        list.forEach(function (e) {
          html += '<button class="cal-chip" data-ev="' + A.util.esc(e.id) + '" style="background:' + e.color + '" title="' + A.util.esc(e.title) + '">' +
            '<span class="cn">' + A.util.esc(e.title) + '</span></button>';
        });
        html += '</div>';
      });
      html += '</div>';
      html += '<div class="cal-headrow" style="grid-template-columns:46px repeat(' + days.length + ',1fr)"><div class="cal-gut"></div>';
      days.forEach(function (d) {
        var k = keyOf(d);
        html += '<div class="cal-headcell' + (k === todayKey ? ' today' : '') + (k === keyOf(selected) ? ' sel' : '') + '" data-head="' + k + '">' +
          '<div class="hd">' + WEEKDAYS[d.getDay()] + '</div><div class="hn">' + d.getDate() + '</div></div>';
      });
      html += '</div>';
      html += '<div class="cal-scroll"><div class="cal-inner">';
      html += '<div class="cal-times">';
      for (var h = 1; h < 24; h++) {
        html += '<div class="cal-tlabel" style="top:' + (h * HOUR_H) + 'px">' + A.util.esc(hourLabel(h)) + '</div>';
      }
      html += '</div><div class="cal-cols" style="grid-template-columns:repeat(' + days.length + ',minmax(0,1fr))">';
      days.forEach(function (d) {
        var k = keyOf(d);
        var list = layoutDay(eventsOn(k));
        html += '<div class="cal-col' + (k === keyOf(selected) ? ' selcol' : '') + '" data-col="' + k + '">';
        list.forEach(function (item) {
          var top = item.s * HOUR_H / 60;
          var height = Math.max(17, (item.e - item.s) * HOUR_H / 60);
          var width = 100 / item.lanes;
          var left = item.lane * width;
          html += '<button class="cal-evt" data-ev="' + A.util.esc(item.ev.id) + '" style="top:' + top.toFixed(1) + 'px;height:' + height.toFixed(1) + 'px;left:calc(' + left.toFixed(2) + '% + 1px);width:calc(' + width.toFixed(2) + '% - 3px);background:' + item.ev.color + '" title="' + A.util.esc(eventLabel(item.ev)) + '">' +
            '<div class="et">' + A.util.esc(item.ev.title) + '</div><div class="en">' + A.util.esc(fmtTime(item.ev.start) + '–' + fmtTime(item.ev.end)) + '</div></button>';
        });
        if (k === todayKey) {
          var now = new Date();
          var nowTop = (now.getHours() * 60 + now.getMinutes()) * HOUR_H / 60;
          html += '<div class="cal-now" style="top:' + nowTop.toFixed(1) + 'px" aria-hidden="true"></div>';
        }
        html += '</div>';
      });
      html += '</div></div>';
      if (!rangeEvents(start, end).length) {
        html += '<div class="cal-empty-day">' + (query ? 'No events match your search.' : 'No events in this ' + (days.length === 1 ? 'day' : 'week') + '. Click an empty time slot to add one.') + '</div>';
      }
      html += '</div>';
      viewEl.innerHTML = html;

      var scroll = viewEl.querySelector('.cal-scroll');
      var memo = scrollMemo[labelMode];
      if (memo !== null && memo !== undefined) scroll.scrollTop = memo;
      else { scroll.scrollTop = 7 * HOUR_H; scrollMemo[labelMode] = 7 * HOUR_H; }
      scroll.addEventListener('scroll', function () { scrollMemo[labelMode] = scroll.scrollTop; }, { passive: true });

      viewEl.querySelectorAll('.cal-col').forEach(function (col) {
        col.addEventListener('click', function (e) {
          if (e.target.closest('.cal-evt')) return;
          var rect = col.getBoundingClientRect();
          var y = e.clientY - rect.top;
          var hour = A.util.clamp(Math.floor(y / HOUR_H), 0, 23);
          openEventEditor(null, col.dataset.col, hour);
        });
      });
      viewEl.querySelectorAll('.cal-evt, .cal-chip').forEach(function (node) {
        node.addEventListener('click', function (e) {
          e.stopPropagation();
          var ev = events.filter(function (x) { return x.id === node.dataset.ev; })[0];
          if (ev) openEventEditor(ev);
        });
      });
      viewEl.querySelectorAll('[data-head]').forEach(function (head) {
        head.addEventListener('click', function () {
          setCursorDate(dateOf(head.dataset.head));
          setView('day');
        });
      });
      return { start: start, end: end };
    }

    function renderWeek() {
      var start = startOfWeek(cursor);
      var days = [];
      for (var i = 0; i < 7; i++) days.push(addDays(start, i));
      renderTimeGrid(days, 'week');
      titleEl.textContent = rangeLabel(start, days[6]);
      renderSub(rangeEvents(start, days[6]).length);
    }

    function renderDay() {
      var d = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate());
      renderTimeGrid([d], 'day');
      titleEl.textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
      renderSub(eventsOn(keyOf(d)).length, 'All times are in the Android device time zone.');
    }

    function render() {
      segButtons.forEach(function (b) {
        var on = b.dataset.view === view;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (view === 'month') renderMonth();
      else if (view === 'week') renderWeek();
      else renderDay();
      A.wm.setTitle(win, 'Calendar');
    }

    function openEventEditor(ev, presetDate, presetHour) {
      var presetStart = (presetHour === undefined || presetHour === null) ? '09:00' : pad(Math.min(23, presetHour)) + ':00';
      var presetEnd = (presetHour === undefined || presetHour === null) ? '10:00' : (presetHour >= 23 ? '23:59' : pad(presetHour + 1) + ':00');
      buildEditor(ev || null, presetDate || keyOf(selected), presetStart, presetEnd, function (deleted, action, result) {
        if (deleted && action === 'delete') {
          events = loadEvents().filter(function (x) { return x.id !== result.id; });
          var removed = saveEvents(events);
          render();
          A.toast(removed ? 'Event deleted.' : 'Event removed for this session only. Storage is blocked.');
          return;
        }
        if (action === 'save') {
          var clean = normalize(result);
          // Merge into the latest stored list so a second calendar window cannot lose changes.
          var latest = loadEvents();
          if (result.id) {
            var idx = latest.findIndex(function (x) { return x.id === result.id; });
            if (idx === -1) latest.push(clean); else latest[idx] = clean;
          } else {
            clean.id = A.util.uid('ev');
            latest.push(clean);
          }
          events = latest;
          var saved = saveEvents(latest);
          setCursorDate(dateOf(clean.date));
          render();
          A.toast(saved ? (result.id ? 'Event updated.' : 'Event saved.') : 'Event changed for this session only. Storage is blocked.');
        }
      });
    }

    function newEvent() {
      openEventEditor(null, keyOf(selected), null);
    }

    function goTodayPublic() {
      goToday();
    }

    function openEventById(id) {
      var ev = loadEvents().filter(function (x) { return x.id === id; })[0];
      if (!ev) { A.toast('That event no longer exists.'); return false; }
      events = loadEvents();
      setCursorDate(dateOf(ev.date));
      render();
      openEventEditor(ev);
      return true;
    }

    app.querySelector('[data-nav="prev"]').onclick = function () { nav(-1); };
    app.querySelector('[data-nav="next"]').onclick = function () { nav(1); };
    app.querySelector('[data-nav="today"]').onclick = goToday;
    app.querySelector('[data-act="new"]').onclick = newEvent;
    segButtons.forEach(function (b) { b.onclick = function () { setView(b.dataset.view); }; });
    searchInput.addEventListener('input', function () {
      query = searchInput.value.trim();
      render();
    });

    mounted = {
      win: win,
      openEvent: openEventById,
      newEvent: newEvent,
      setView: setView,
      goToday: goTodayPublic,
      render: render
    };

    function onKey(e) {
      if (!A.wm.active() || A.wm.active().id !== win.id) return;
      var typing = /INPUT|TEXTAREA|SELECT/.test((document.activeElement && document.activeElement.tagName) || '') ||
        (document.activeElement && document.activeElement.isContentEditable);
      var open = A.dialog.visible();
      if (e.key === 'Escape' && open) {
        var box = document.querySelector('#dialog-layer .cal-editor');
        if (box) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (box._esc) box._esc();
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 'n' || e.key === 'N')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!open) newEvent();
        return;
      }
      if (typing || open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); nav(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); nav(1); }
      else if (e.key === 't' || e.key === 'T') { e.preventDefault(); goToday(); }
      else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); setView('month'); }
      else if (e.key === 'w' || e.key === 'W') { e.preventDefault(); setView('week'); }
      else if (e.key === 'd' || e.key === 'D') { e.preventDefault(); setView('day'); }
    }
    document.addEventListener('keydown', onKey, true);
    win.__calendarCleanup = function () {
      document.removeEventListener('keydown', onKey, true);
      var dlg = document.querySelector('#dialog-layer .cal-editor');
      if (dlg && A.dialog.visible()) A.dialog._close();
      if (mounted && mounted.win === win) mounted = null;
    };

    render();
    if (pendingEventId) {
      var id = pendingEventId;
      pendingEventId = null;
      setTimeout(function () { openEventById(id); }, 80);
    }
  }

  function unmount(root, win) {
    if (win && win.__calendarCleanup) { try { win.__calendarCleanup(); } catch (e) { /* ignore */ } }
  }

  A.apps.register({
    id: 'calendar',
    name: 'Calendar',
    icon: 'calendar',
    category: 'Productivity',
    width: 880,
    height: 590,
    minWidth: 400,
    minHeight: 320,
    single: true,
    about: 'Month, week and day views with events saved on this device and optional Android calendar hand-off.',
    mount: mount,
    unmount: unmount,
    menus: function (win) {
      return {
        File: [
          { label: 'New Event', shortcut: 'Ctrl+N', action: function () { if (mounted) mounted.newEvent(); } }
        ],
        View: [
          { label: 'Month', checked: viewIs('month'), action: function () { if (mounted) mounted.setView('month'); } },
          { label: 'Week', checked: viewIs('week'), action: function () { if (mounted) mounted.setView('week'); } },
          { label: 'Day', checked: viewIs('day'), action: function () { if (mounted) mounted.setView('day'); } },
          { sep: true },
          { label: 'Go to Today', action: function () { if (mounted) mounted.goToday(); } }
        ]
      };
    }
  });

  function viewIs(v) { return A.store.get(VIEW_KEY, 'month') === v; }

  A.calendarApp = {
    open: function (id) {
      pendingEventId = id;
      var win = A.wm.open('calendar');
      if (!win) return;
      if (mounted && mounted.win && mounted.win.id === win.id) {
        var take = pendingEventId;
        pendingEventId = null;
        setTimeout(function () { mounted && mounted.openEvent(take); }, 40);
      } else {
        setTimeout(function () {
          if (!pendingEventId) return;
          var take = pendingEventId;
          pendingEventId = null;
          if (mounted) mounted.openEvent(take);
        }, 220);
      }
    }
  };
})();
