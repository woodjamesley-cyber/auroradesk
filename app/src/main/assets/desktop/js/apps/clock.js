/* AuroraDesk Clock: world clocks, Android alarms, stopwatch and timer. */
(function () {
  'use strict';
  var A = window.A;

  var CITIES = [
    { city: 'London', country: 'United Kingdom', zone: 'Europe/London' },
    { city: 'Dublin', country: 'Ireland', zone: 'Europe/Dublin' },
    { city: 'Paris', country: 'France', zone: 'Europe/Paris' },
    { city: 'Berlin', country: 'Germany', zone: 'Europe/Berlin' },
    { city: 'Madrid', country: 'Spain', zone: 'Europe/Madrid' },
    { city: 'Rome', country: 'Italy', zone: 'Europe/Rome' },
    { city: 'Amsterdam', country: 'Netherlands', zone: 'Europe/Amsterdam' },
    { city: 'Stockholm', country: 'Sweden', zone: 'Europe/Stockholm' },
    { city: 'Athens', country: 'Greece', zone: 'Europe/Athens' },
    { city: 'Istanbul', country: 'Türkiye', zone: 'Europe/Istanbul' },
    { city: 'Moscow', country: 'Russia', zone: 'Europe/Moscow' },
    { city: 'Reykjavík', country: 'Iceland', zone: 'Atlantic/Reykjavik' },
    { city: 'New York', country: 'United States', zone: 'America/New_York' },
    { city: 'Toronto', country: 'Canada', zone: 'America/Toronto' },
    { city: 'Chicago', country: 'United States', zone: 'America/Chicago' },
    { city: 'Denver', country: 'United States', zone: 'America/Denver' },
    { city: 'Los Angeles', country: 'United States', zone: 'America/Los_Angeles' },
    { city: 'Vancouver', country: 'Canada', zone: 'America/Vancouver' },
    { city: 'Mexico City', country: 'Mexico', zone: 'America/Mexico_City' },
    { city: 'São Paulo', country: 'Brazil', zone: 'America/Sao_Paulo' },
    { city: 'Buenos Aires', country: 'Argentina', zone: 'America/Argentina/Buenos_Aires' },
    { city: 'Honolulu', country: 'United States', zone: 'Pacific/Honolulu' },
    { city: 'Dubai', country: 'United Arab Emirates', zone: 'Asia/Dubai' },
    { city: 'Mumbai', country: 'India', zone: 'Asia/Kolkata' },
    { city: 'Singapore', country: 'Singapore', zone: 'Asia/Singapore' },
    { city: 'Hong Kong', country: 'China', zone: 'Asia/Hong_Kong' },
    { city: 'Shanghai', country: 'China', zone: 'Asia/Shanghai' },
    { city: 'Seoul', country: 'South Korea', zone: 'Asia/Seoul' },
    { city: 'Tokyo', country: 'Japan', zone: 'Asia/Tokyo' },
    { city: 'Sydney', country: 'Australia', zone: 'Australia/Sydney' },
    { city: 'Auckland', country: 'New Zealand', zone: 'Pacific/Auckland' }
  ];

  var DEFAULT_ZONES = ['Europe/London', 'America/New_York', 'Asia/Tokyo'];
  var WORLD_KEY = 'clock_world_v1';
  var views = new Map();
  var winViews = new Map();
  var tickerStarted = false;

  function h(tag, cls, text) { return A.util.el(tag, cls, text); }
  function pad(n) { return A.util.pad(n); }
  function is12h() { return A.settings.clock && A.settings.clock.format === '12h'; }

  function localZone() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; }
    catch (e) { return 'UTC'; }
  }

  function lookZone(zone) {
    var found = CITIES.filter(function (c) { return c.zone === zone; })[0];
    if (found) return found;
    return { city: zone.replace(/_/g, ' ').split('/').pop(), country: zone, zone: zone };
  }

  function zoneDateKey(zone, date) {
    try {
      var parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(date || new Date());
      var o = {};
      parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = p.value; });
      return o.year + '-' + o.month + '-' + o.day;
    } catch (e) {
      return A.util.dateKey(date);
    }
  }

  function zoneOffsetMinutes(zone, date) {
    date = date || new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: zone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).formatToParts(date);
      var o = {};
      parts.forEach(function (p) { if (p.type !== 'literal') o[p.type] = p.value; });
      var asUTC = Date.UTC(Number(o.year), Number(o.month) - 1, Number(o.day), Number(o.hour) % 24, Number(o.minute), Number(o.second));
      var utcNow = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds());
      return Math.round((asUTC - utcNow) / 60000);
    } catch (e) {
      return -date.getTimezoneOffset();
    }
  }

  function offsetText(zone) {
    var diff = zoneOffsetMinutes(zone) - zoneOffsetMinutes(localZone());
    if (!diff) return 'Same time';
    var sign = diff > 0 ? '+' : '−';
    var mins = Math.abs(diff);
    var hh = Math.floor(mins / 60);
    var mm = mins % 60;
    return sign + hh + 'h' + (mm ? ' ' + mm + 'm' : '');
  }

  function dayText(zone, date) {
    var local = zoneDateKey(localZone(), date);
    var there = zoneDateKey(zone, date);
    var a = new Date(local + 'T12:00:00');
    var b = new Date(there + 'T12:00:00');
    var diff = Math.round((b - a) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === 1) return 'Tomorrow';
    if (diff === -1) return 'Yesterday';
    if (diff > 1) return 'In ' + diff + ' days';
    return Math.abs(diff) + ' days ago';
  }

  function clockText(zone, date) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: is12h()
      }).format(date || new Date());
    } catch (e) {
      return A.fmt.time(date, false);
    }
  }

  function hmText(hour, minute) {
    if (!is12h()) return pad(hour) + ':' + pad(minute);
    var suffix = hour >= 12 ? 'PM' : 'AM';
    var h12 = hour % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ':' + pad(minute) + ' ' + suffix;
  }

  function relativeTo(ms) {
    var diff = ms - Date.now();
    if (diff <= 0) return 'due now';
    var mins = Math.round(diff / 60000);
    if (mins < 60) return 'in ' + mins + ' min';
    var hours = Math.floor(mins / 60);
    var rem = mins % 60;
    if (hours < 24) return 'in ' + hours + 'h' + (rem ? ' ' + rem + 'm' : '');
    return 'in ' + Math.floor(hours / 24) + 'd ' + (hours % 24) + 'h';
  }

  function beep() {
    if (A.settings.sound && A.settings.sound.alerts === false) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
      setTimeout(function () { try { ctx.close(); } catch (e) { /* ignore */ } }, 900);
    } catch (e) { /* sound is optional */ }
  }

  function startTicker() {
    if (tickerStarted) return;
    tickerStarted = true;
    A.ticker.onSecond(function () {
      views.forEach(function (view) {
        try { view.tick(); } catch (e) { console.error('Clock tick failed', e); }
      });
    });
  }

  function fmtStop(ms) {
    if (!isFinite(ms) || ms < 0) ms = 0;
    var cs = Math.floor(ms / 10) % 100;
    var totalSec = Math.floor(ms / 1000);
    var s = totalSec % 60;
    var m = Math.floor(totalSec / 60) % 60;
    var hrs = Math.floor(totalSec / 3600);
    return (hrs ? hrs + ':' : '') + pad(m) + ':' + pad(s) + '.' + pad(cs);
  }

  function fmtCountdown(ms) {
    if (!isFinite(ms) || ms < 0) ms = 0;
    var total = Math.ceil(ms / 1000);
    var s = total % 60;
    var m = Math.floor(total / 60) % 60;
    var hrs = Math.floor(total / 3600);
    return (hrs ? hrs + ':' + pad(m) : pad(m)) + ':' + pad(s);
  }

  function mount(root, win, opts) {
    startTicker();
    var view = {
      tab: (opts && opts.tab) || 'world',
      zones: [],
      intervals: [],
      disposers: [],
      worldRefs: [],
      sw: { running: false, elapsed: 0, startAt: 0, laps: [], timer: null },
      tmr: { running: false, remaining: 5 * 60 * 1000, total: 5 * 60 * 1000, endAt: 0, finished: false, timer: null, label: 'Timer' }
    };

    var shell = h('div', 'app clk-app');
    shell.innerHTML =
      '<div class="app-toolbar clk-tabs" role="tablist" aria-label="Clock sections">' +
        '<button class="clk-tab" role="tab" data-tab="world" aria-selected="true">World Clock</button>' +
        '<button class="clk-tab" role="tab" data-tab="alarms" aria-selected="false">Alarms</button>' +
        '<button class="clk-tab" role="tab" data-tab="stopwatch" aria-selected="false">Stopwatch</button>' +
        '<button class="clk-tab" role="tab" data-tab="timer" aria-selected="false">Timer</button>' +
        '<div class="spacer"></div>' +
        '<span class="clk-toolbar-clock" aria-hidden="true"></span>' +
      '</div>' +
      '<div class="clk-body">' +
        '<section class="clk-panel" data-panel="world" role="tabpanel"></section>' +
        '<section class="clk-panel" data-panel="alarms" role="tabpanel" hidden></section>' +
        '<section class="clk-panel" data-panel="stopwatch" role="tabpanel" hidden></section>' +
        '<section class="clk-panel" data-panel="timer" role="tabpanel" hidden></section>' +
      '</div>' +
      '<style>' +
        '.clk-app{background:var(--content-bg)}' +
        '.clk-tabs{gap:4px;overflow-x:auto;scrollbar-width:none}.clk-tabs::-webkit-scrollbar{display:none}' +
        '.clk-tab{border-radius:7px;padding:6px 12px;font-size:12px;font-weight:600;color:var(--text-dim);white-space:nowrap;min-height:30px}' +
        '.clk-tab:hover{background:var(--hover);color:var(--text)}' +
        '.clk-tab.active{background:var(--accent);color:#fff}' +
        '.clk-toolbar-clock{font-size:12px;font-weight:600;color:var(--text-dim);font-variant-numeric:tabular-nums;padding-right:4px}' +
        '.clk-body{flex:1;min-height:0;position:relative;display:flex}' +
        '.clk-panel{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;-webkit-overflow-scrolling:touch;padding:16px}' +
        '.clk-panel[hidden]{display:none}' +
        '.clk-pane-head{display:flex;align-items:flex-start;gap:12px;justify-content:space-between;flex-wrap:wrap;margin-bottom:14px}' +
        '.clk-h{font-size:18px;font-weight:750;letter-spacing:-.01em}' +
        '.clk-sub{font-size:11.5px;color:var(--text-dim);margin-top:3px;line-height:1.4;max-width:44ch}' +
        '.clk-add{display:flex;align-items:center;gap:6px;flex:0 0 auto;max-width:100%}' +
        '.clk-add .au-select{max-width:190px;min-width:130px}' +
        '.clk-cities{display:flex;flex-direction:column;gap:7px}' +
        '.clk-city{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:11px;background:var(--field-bg);border:1px solid var(--field-border)}' +
        '.clk-citymain{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}' +
        '.clk-cityname{font-size:13.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.clk-country{font-size:10.5px;color:var(--text-faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.clk-day{font-size:10.5px;color:var(--text-dim);margin-top:1px}' +
        '.clk-time{font-size:26px;font-weight:300;letter-spacing:-.5px;font-variant-numeric:tabular-nums;white-space:nowrap}' +
        '.clk-remove{flex:0 0 26px;width:26px;height:26px;border-radius:50%;font-size:13px;color:var(--text-faint);display:flex;align-items:center;justify-content:center}' +
        '.clk-remove:hover{background:var(--hover);color:var(--text)}' +
        '.clk-badge{font-size:9px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;background:var(--accent-soft);color:var(--text);border-radius:4px;padding:1px 4px;margin-left:5px;vertical-align:2px}' +
        '.clk-note{font-size:10.5px;color:var(--text-faint);line-height:1.5;margin-top:12px;max-width:70ch}' +
        '.clk-warn{display:flex;align-items:center;gap:10px;flex-wrap:wrap;border:1px solid rgba(255,159,10,.4);background:rgba(255,159,10,.1);border-radius:10px;padding:10px 12px;margin-bottom:12px;font-size:11.5px;line-height:1.4}' +
        '.clk-warn .au-btn{margin-left:auto}' +
        '.clk-alarm-form{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:14px}' +
        '.clk-alarm-form input[type="time"]{width:112px}' +
        '.clk-alarm-form .clk-label{flex:1;min-width:130px}' +
        '.clk-alarms{display:flex;flex-direction:column;gap:7px}' +
        '.clk-alarm{display:flex;align-items:center;gap:12px;padding:12px 13px;border-radius:11px;background:var(--field-bg);border:1px solid var(--field-border)}' +
        '.clk-alarm-time{font-size:23px;font-weight:300;font-variant-numeric:tabular-nums;letter-spacing:-.3px;min-width:86px}' +
        '.clk-alarmmain{flex:1;min-width:0}.clk-alarmlabel{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
        '.clk-alarmnext{font-size:10.5px;color:var(--text-dim);margin-top:2px}' +
        '.clk-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}' +
        '.clk-bigbox{flex:1;display:flex;align-items:center;justify-content:center;min-height:120px}' +
        '.clk-big{font-family:var(--mono);font-size:clamp(38px,9vw,58px);font-weight:250;letter-spacing:-1px;font-variant-numeric:tabular-nums;text-align:center}' +
        '.clk-laps{margin-top:12px;display:flex;flex-direction:column;gap:1px;max-height:190px;overflow:auto;border-top:1px solid var(--line);padding-top:8px}' +
        '.clk-lap{display:flex;justify-content:space-between;font-size:11.5px;padding:6px 4px;border-bottom:1px solid var(--line)}' +
        '.clk-lap .l-n{color:var(--text-faint);width:38px}.clk-lap .l-split{color:var(--text-dim)}' +
        '.clk-lap .l-total{font-variant-numeric:tabular-nums;font-weight:600}' +
        '.clk-timer{display:flex;gap:22px;align-items:center;justify-content:center;flex-wrap:wrap;padding-top:4px}' +
        '.clk-ringwrap{position:relative;width:196px;height:196px;flex:0 0 auto;max-width:60vw;max-height:60vw;margin:0 auto}' +
        '.clk-ring{width:100%;height:100%;transform:rotate(-90deg)}' +
        '.clk-ring .bg{fill:none;stroke:var(--field-bg);stroke-width:9}' +
        '.clk-ring .fg{fill:none;stroke:var(--accent);stroke-width:9;stroke-linecap:round;transition:stroke-dashoffset .25s linear}' +
        '.clk-ringtime{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-family:var(--mono);font-size:30px;font-weight:300;font-variant-numeric:tabular-nums}' +
        '.clk-ringstatus{font-family:var(--font);font-size:9.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--text-dim);font-weight:700}' +
        '.clk-timerpanel{flex:1;min-width:220px;max-width:330px;display:flex;flex-direction:column;gap:9px}' +
        '.clk-timerinputs{display:flex;gap:7px;align-items:flex-end}' +
        '.clk-tfield{display:flex;flex-direction:column;gap:3px;flex:1}.clk-tfield span{font-size:9.5px;color:var(--text-faint);font-weight:700;text-transform:uppercase;letter-spacing:.05em}' +
        '.clk-tfield input{width:100%}' +
        '.clk-presets{display:flex;gap:5px;flex-wrap:wrap}' +
        '.clk-preset{flex:1;min-width:54px;padding:5px 7px;border-radius:6px;font-size:10.5px;font-weight:600;background:var(--field-bg);border:1px solid var(--field-border);color:var(--text-dim);min-height:27px}' +
        '.clk-preset:hover{background:var(--hover);color:var(--text)}' +
        '.clk-timerstatus{font-size:11px;color:var(--text-dim);min-height:16px}' +
        '.clk-empty{padding:30px 14px;text-align:center;color:var(--text-dim);font-size:12.5px;line-height:1.5}' +
        '@media (max-width:560px){.clk-panel{padding:12px}.clk-time{font-size:21px}.clk-toolbar-clock{display:none}.clk-city{padding:10px 11px;gap:8px}.clk-timer{gap:14px}.clk-ringwrap{width:168px;height:168px}.clk-alarm-time{font-size:19px;min-width:70px}.clk-alarm-form input[type="time"]{width:100px}}' +
      '</style>';
    root.appendChild(shell);

    var tabs = shell.querySelectorAll('.clk-tab');
    var panels = {
      world: shell.querySelector('[data-panel="world"]'),
      alarms: shell.querySelector('[data-panel="alarms"]'),
      stopwatch: shell.querySelector('[data-panel="stopwatch"]'),
      timer: shell.querySelector('[data-panel="timer"]')
    };
    var toolbarClock = shell.querySelector('.clk-toolbar-clock');

    function viewInterval(fn, ms) {
      var id = window.setInterval(fn, ms);
      view.intervals.push(id);
      return id;
    }
    function clearViewInterval(id) {
      if (id) window.clearInterval(id);
      view.intervals = view.intervals.filter(function (x) { return x !== id; });
    }

    function loadZones() {
      var stored = A.store.get(WORLD_KEY, null);
      var mine = localZone();
      var list = Array.isArray(stored) ? stored.filter(function (z) { return typeof z === 'string'; }) : [];
      if (!list.length) list = [mine].concat(DEFAULT_ZONES);
      list = list.filter(function (z, i) { return list.indexOf(z) === i; });
      if (list.indexOf(mine) === -1) list.unshift(mine);
      view.zones = list;
    }
    function saveZones() {
      if (!A.store.set(WORLD_KEY, view.zones)) A.toast('Clock could not save the city list.');
    }

    /* ---------------- World clock ---------------- */
    function renderWorld() {
      var panel = panels.world;
      panel.innerHTML = '';
      var head = h('div', 'clk-pane-head');
      var left = h('div');
      left.appendChild(h('div', 'clk-h', 'World Clock'));
      left.appendChild(h('div', 'clk-sub', 'Times come from the device clock and real time zones. Day and offset are compared with your local time.'));
      head.appendChild(left);

      var addWrap = h('div', 'clk-add');
      var select = h('select', 'au-select');
      select.setAttribute('aria-label', 'Add a city');
      var available = CITIES.filter(function (c) { return view.zones.indexOf(c.zone) === -1; });
      select.appendChild(new Option('Add a city…', ''));
      available.forEach(function (c) {
        select.appendChild(new Option(c.city + ' — ' + c.country, c.zone));
      });
      var add = h('button', 'au-btn primary', 'Add');
      add.disabled = !available.length;
      add.onclick = function () {
        var zone = select.value;
        if (!zone) { A.toast('Pick a city first.'); return; }
        view.zones.push(zone);
        saveZones();
        renderWorld();
      };
      addWrap.appendChild(select);
      addWrap.appendChild(add);
      head.appendChild(addWrap);
      panel.appendChild(head);

      var cities = h('div', 'clk-cities');
      view.worldRefs = [];
      var mine = localZone();
      view.zones.forEach(function (zone) {
        var info = lookZone(zone);
        var row = h('div', 'clk-city');
        var main = h('div', 'clk-citymain');
        var name = h('div', 'clk-cityname', info.city);
        if (zone === mine) {
          var badge = h('span', 'clk-badge', 'Local');
          name.appendChild(badge);
        }
        main.appendChild(name);
        main.appendChild(h('div', 'clk-country', info.country + ' · ' + zone));
        var offset = offsetText(zone);
        var day = h('div', 'clk-day', dayText(zone) + ' · ' + offset);
        main.appendChild(day);
        var time = h('div', 'clk-time', clockText(zone));
        row.appendChild(main);
        row.appendChild(time);
        if (zone !== mine) {
          var rm = h('button', 'clk-remove', '✕');
          rm.title = 'Remove ' + info.city;
          rm.setAttribute('aria-label', 'Remove ' + info.city);
          rm.onclick = function () {
            view.zones = view.zones.filter(function (z) { return z !== zone; });
            saveZones();
            renderWorld();
          };
          row.appendChild(rm);
        }
        cities.appendChild(row);
        view.worldRefs.push({ zone: zone, timeEl: time, dayEl: day, offset: offset });
      });
      panel.appendChild(cities);
      if (!view.zones.length) {
        panel.appendChild(h('div', 'clk-empty', 'No cities yet. Add one above.'));
      }
      panel.appendChild(h('div', 'clk-note', 'World clocks use the IANA time zone database built into Android. Daylight saving changes are applied automatically.'));
    }

    function tickWorld() {
      if (view.tab !== 'world') return;
      var localKey = null;
      view.worldRefs.forEach(function (ref) {
        try {
          ref.timeEl.textContent = clockText(ref.zone);
          if (!localKey) localKey = zoneDateKey(localZone());
          var there = zoneDateKey(ref.zone);
          var diff = Math.round((new Date(there + 'T12:00:00') - new Date(localKey + 'T12:00:00')) / 86400000);
          var day = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : (diff > 1 ? 'In ' + diff + ' days' : Math.abs(diff) + ' days ago');
          ref.dayEl.textContent = day + ' · ' + ref.offset;
        } catch (e) { /* keep the last good value */ }
      });
    }

    /* ---------------- Alarms ---------------- */
    function renderAlarms() {
      var panel = panels.alarms;
      panel.innerHTML = '';
      var native = !!A.native.available;
      var head = h('div', 'clk-pane-head');
      var left = h('div');
      left.appendChild(h('div', 'clk-h', 'Alarms'));
      left.appendChild(h('div', 'clk-sub', native
        ? 'Alarms use Android AlarmManager. They stay scheduled when AuroraDesk is closed. On Android 12 and newer, exact timing needs the "Alarms & reminders" permission.'
        : 'Android alarms need the installed AuroraDesk app. This browser preview cannot schedule real alarms.'));
      head.appendChild(left);
      var refresh = h('button', 'au-btn small', 'Refresh');
      refresh.disabled = !native;
      refresh.onclick = function () { renderAlarms(); };
      head.appendChild(refresh);
      panel.appendChild(head);

      var info = A.native.info(true);
      if (native && info.exactAlarms === false) {
        var warn = h('div', 'clk-warn');
        warn.appendChild(h('span', '', 'Android has not allowed exact alarms. Alarms still work, but Android may delay them.'));
        var allow = h('button', 'au-btn small', 'Allow exact alarms');
        allow.onclick = function () {
          A.native.openSystemSettings('exact_alarm');
          A.toast('Allow "Alarms & reminders", then return to AuroraDesk.');
        };
        warn.appendChild(allow);
        panel.appendChild(warn);
      }

      var form = h('div', 'clk-alarm-form');
      var timeInput = document.createElement('input');
      timeInput.type = 'time';
      timeInput.className = 'au-input';
      timeInput.setAttribute('aria-label', 'Alarm time');
      timeInput.disabled = !native;
      var labelInput = h('input', 'au-input clk-label');
      labelInput.type = 'text';
      labelInput.placeholder = 'Label (optional)';
      labelInput.maxLength = 60;
      labelInput.disabled = !native;
      var addBtn = h('button', 'au-btn primary', 'Set Alarm');
      addBtn.disabled = !native;
      addBtn.onclick = function () {
        if (!native) { A.toast('Alarms need the Android app.'); return; }
        if (!timeInput.value) { A.toast('Pick a time for the alarm.'); return; }
        var parts = timeInput.value.split(':');
        var hour = parseInt(parts[0], 10);
        var minute = parseInt(parts[1], 10);
        if (isNaN(hour) || isNaN(minute)) { A.toast('The alarm time is not valid.'); return; }
        var res = A.native.setAlarm(hour, minute, labelInput.value.trim() || 'Alarm');
        if (!res || !res.ok) {
          A.toast((res && res.error) || 'Android did not accept the alarm.');
          renderAlarms();
          return;
        }
        A.toast('Alarm set for ' + hmText(hour, minute) + '.');
        labelInput.value = '';
        timeInput.value = '';
        renderAlarms();
      };
      form.appendChild(timeInput);
      form.appendChild(labelInput);
      form.appendChild(addBtn);
      panel.appendChild(form);

      var list = h('div', 'clk-alarms');
      if (!native) {
        list.appendChild(h('div', 'clk-empty', 'No Android alarm access in this preview. Install the AuroraDesk APK and open Clock there.'));
        panel.appendChild(list);
      } else {
        var res = A.native.listAlarms();
        var alarms = (res && res.alarms) || [];
        if (!res.ok) {
          list.appendChild(h('div', 'clk-empty', (res.error || 'Android did not return the alarm list.')));
        } else if (!alarms.length) {
          list.appendChild(h('div', 'clk-empty', 'No alarms yet. Set one above. It will ring every day until you delete it.'));
        } else {
          alarms.sort(function (a, b) { return (a.hour * 60 + a.minute) - (b.hour * 60 + b.minute); });
          alarms.forEach(function (alarm) {
            var row = h('div', 'clk-alarm');
            row.appendChild(h('div', 'clk-alarm-time', hmText(alarm.hour, alarm.minute)));
            var main = h('div', 'clk-alarmmain');
            main.appendChild(h('div', 'clk-alarmlabel', alarm.label || 'Alarm'));
            var nextTxt = alarm.next && alarm.next > 0
              ? 'Next ' + A.fmt.dateShort(new Date(alarm.next)) + ' at ' + A.fmt.time(new Date(alarm.next), false) + ' · ' + relativeTo(alarm.next)
              : (alarm.enabled ? 'Scheduled' : 'Off');
            main.appendChild(h('div', 'clk-alarmnext', nextTxt));
            row.appendChild(main);
            var del = h('button', 'au-btn small danger', 'Delete');
            del.onclick = function () {
              A.dialog.confirm('Delete alarm?', 'The ' + hmText(alarm.hour, alarm.minute) + ' alarm "' + (alarm.label || 'Alarm') + '" will not ring again.', { danger: true, confirmText: 'Delete' })
                .then(function (ok) {
                  if (!ok) return;
                  var done = A.native.cancelAlarm(alarm.id);
                  if (!done) { A.toast('Android did not cancel the alarm.'); return; }
                  A.toast('Alarm deleted.');
                  renderAlarms();
                });
            };
            row.appendChild(del);
            list.appendChild(row);
          });
        }
        panel.appendChild(list);
        panel.appendChild(h('div', 'clk-note', 'Alarms repeat daily. To change an alarm, delete it and set a new one. Android shows the notification even when AuroraDesk is closed, if notifications are allowed.'));
      }
    }

    /* ---------------- Stopwatch ---------------- */
    function renderStopwatch() {
      var panel = panels.stopwatch;
      panel.innerHTML = '';
      var head = h('div', 'clk-pane-head');
      var left = h('div');
      left.appendChild(h('div', 'clk-h', 'Stopwatch'));
      left.appendChild(h('div', 'clk-sub', 'Measures with the device clock. The stopwatch is kept while this window stays open; closing the window resets it.'));
      head.appendChild(left);
      panel.appendChild(head);

      var big = h('div', 'clk-bigbox');
      var display = h('div', 'clk-big', '00:00.00');
      big.appendChild(display);
      panel.appendChild(big);

      var actions = h('div', 'clk-actions');
      var startBtn = h('button', 'au-btn primary', 'Start');
      var lapBtn = h('button', 'au-btn', 'Lap');
      var resetBtn = h('button', 'au-btn', 'Reset');
      lapBtn.disabled = true;
      resetBtn.disabled = true;
      actions.appendChild(startBtn);
      actions.appendChild(lapBtn);
      actions.appendChild(resetBtn);
      panel.appendChild(actions);

      var lapsWrap = h('div', 'clk-laps');
      panel.appendChild(lapsWrap);

      function renderLaps() {
        lapsWrap.innerHTML = '';
        if (!view.sw.laps.length) {
          var emptyLap = h('div', 'clk-lap');
          emptyLap.appendChild(h('span', 'l-split', 'No laps yet'));
          lapsWrap.appendChild(emptyLap);
          return;
        }
        view.sw.laps.slice().reverse().forEach(function (lap, i) {
          var row = h('div', 'clk-lap');
          row.appendChild(h('span', 'l-n', '#' + (view.sw.laps.length - i)));
          row.appendChild(h('span', 'l-split', fmtStop(lap.split)));
          row.appendChild(h('span', 'l-total', fmtStop(lap.total)));
          lapsWrap.appendChild(row);
        });
      }

      function updateButtons() {
        startBtn.textContent = view.sw.running ? 'Pause' : (view.sw.elapsed > 0 ? 'Resume' : 'Start');
        lapBtn.disabled = !view.sw.running;
        resetBtn.disabled = view.sw.running || view.sw.elapsed === 0;
      }

      function updateStopwatch() {
        if (!view.sw.running) return;
        var now = performance.now();
        var elapsed = view.sw.elapsed + (now - view.sw.startAt);
        display.textContent = fmtStop(elapsed);
      }

      function attachStopwatchInterval() {
        if (view.sw.timer) { clearViewInterval(view.sw.timer); view.sw.timer = null; }
        view.sw.timer = viewInterval(function () { updateStopwatch(); }, 31);
      }
      function startStopwatch() {
        if (view.sw.running) return;
        view.sw.startAt = performance.now();
        view.sw.running = true;
        attachStopwatchInterval();
        updateButtons();
      }
      function pauseStopwatch() {
        if (!view.sw.running) return;
        view.sw.elapsed += performance.now() - view.sw.startAt;
        view.sw.running = false;
        clearViewInterval(view.sw.timer);
        view.sw.timer = null;
        display.textContent = fmtStop(view.sw.elapsed);
        updateButtons();
      }
      function resetStopwatch() {
        if (view.sw.running) return;
        view.sw.elapsed = 0;
        view.sw.laps = [];
        display.textContent = '00:00.00';
        renderLaps();
        updateButtons();
      }
      startBtn.onclick = function () {
        if (view.sw.running) pauseStopwatch(); else startStopwatch();
      };
      lapBtn.onclick = function () {
        if (!view.sw.running) return;
        var total = view.sw.elapsed + (performance.now() - view.sw.startAt);
        var prev = view.sw.laps.length ? view.sw.laps[view.sw.laps.length - 1].total : 0;
        view.sw.laps.push({ total: total, split: total - prev });
        renderLaps();
      };
      resetBtn.onclick = resetStopwatch;

      renderLaps();
      display.textContent = fmtStop(view.sw.running
        ? view.sw.elapsed + (performance.now() - view.sw.startAt)
        : view.sw.elapsed);
      if (view.sw.running) attachStopwatchInterval();
      updateButtons();
    }

    /* ---------------- Timer ---------------- */
    function renderTimer() {
      var panel = panels.timer;
      panel.innerHTML = '';
      var head = h('div', 'clk-pane-head');
      var left = h('div');
      left.appendChild(h('div', 'clk-h', 'Timer'));
      left.appendChild(h('div', 'clk-sub', 'Counts down with the device clock and alerts you when it ends. The timer runs while this window is open.'));
      head.appendChild(left);
      panel.appendChild(head);

      var wrap = h('div', 'clk-timer');
      var ringWrap = h('div', 'clk-ringwrap');
      ringWrap.innerHTML =
        '<svg class="clk-ring" viewBox="0 0 120 120" aria-hidden="true">' +
          '<circle class="bg" cx="60" cy="60" r="54"></circle>' +
          '<circle class="fg" cx="60" cy="60" r="54" stroke-dasharray="339.292" stroke-dashoffset="0"></circle>' +
        '</svg>' +
        '<div class="clk-ringtime"><span class="clk-count">05:00</span><span class="clk-ringstatus">Ready</span></div>';
      wrap.appendChild(ringWrap);

      var side = h('div', 'clk-timerpanel');
      var inputs = h('div', 'clk-timerinputs');
      var minField = h('label', 'clk-tfield');
      minField.appendChild(h('span', '', 'Minutes'));
      var minInput = document.createElement('input');
      minInput.type = 'number'; minInput.min = '0'; minInput.max = '999'; minInput.value = '5'; minInput.className = 'au-input';
      minInput.setAttribute('aria-label', 'Timer minutes');
      minField.appendChild(minInput);
      var secField = h('label', 'clk-tfield');
      secField.appendChild(h('span', '', 'Seconds'));
      var secInput = document.createElement('input');
      secInput.type = 'number'; secInput.min = '0'; secInput.max = '59'; secInput.value = '0'; secInput.className = 'au-input';
      secInput.setAttribute('aria-label', 'Timer seconds');
      secField.appendChild(secInput);
      inputs.appendChild(minField);
      inputs.appendChild(secField);
      side.appendChild(inputs);

      var labelInput = h('input', 'au-input');
      labelInput.type = 'text';
      labelInput.placeholder = 'Timer label (optional)';
      labelInput.value = view.tmr.label === 'Timer' ? '' : view.tmr.label;
      labelInput.maxLength = 60;
      labelInput.setAttribute('aria-label', 'Timer label');
      side.appendChild(labelInput);

      var presets = h('div', 'clk-presets');
      [1, 5, 10, 25].forEach(function (mins) {
        var b = h('button', 'clk-preset', mins + ' min');
        b.onclick = function () {
          if (view.tmr.running) { A.toast('Pause the timer before you change it.'); return; }
          minInput.value = String(mins);
          secInput.value = '0';
          readInputs();
        };
        presets.appendChild(b);
      });
      side.appendChild(presets);

      var actions = h('div', 'clk-actions');
      actions.style.marginTop = '2px';
      var startBtn = h('button', 'au-btn primary', 'Start');
      var resetBtn = h('button', 'au-btn', 'Reset');
      actions.appendChild(startBtn);
      actions.appendChild(resetBtn);
      side.appendChild(actions);

      var status = h('div', 'clk-timerstatus', 'Ready');
      side.appendChild(status);
      wrap.appendChild(side);
      panel.appendChild(wrap);
      if (view.tmr.remaining > 0) {
        var remSecs = Math.ceil(view.tmr.remaining / 1000);
        minInput.value = String(Math.floor(remSecs / 60));
        secInput.value = String(remSecs % 60);
      }
      panel.appendChild(h('div', 'clk-note', 'The timer alert uses AuroraDesk notifications. Keep notifications enabled in System Settings. Android may stop the timer if Android closes the app completely.'));

      var countEl = ringWrap.querySelector('.clk-count');
      var statusRing = ringWrap.querySelector('.clk-ringstatus');
      var ringFg = ringWrap.querySelector('.fg');
      var CIRC = 339.292;

      function readInputs() {
        var m = parseInt(minInput.value, 10);
        var s = parseInt(secInput.value, 10);
        if (isNaN(m) || m < 0) m = 0;
        if (isNaN(s) || s < 0) s = 0;
        s = Math.min(59, s);
        var ms = (m * 60 + s) * 1000;
        if (!view.tmr.running) {
          view.tmr.remaining = ms;
          view.tmr.total = Math.max(1, ms);
          view.tmr.finished = false;
          updateTimerUI();
        }
      }
      minInput.oninput = readInputs;
      secInput.oninput = readInputs;

      function updateTimerUI() {
        var ms = Math.max(0, view.tmr.remaining);
        countEl.textContent = fmtCountdown(ms);
        var ratio = view.tmr.total > 0 ? Math.min(1, Math.max(0, ms / view.tmr.total)) : 0;
        ringFg.style.strokeDashoffset = String(CIRC * (1 - ratio));
        if (view.tmr.running) status.textContent = 'Counting down';
        else if (view.tmr.finished) status.textContent = 'Timer finished';
        else if (view.tmr.remaining > 0 && view.tmr.remaining < view.tmr.total) status.textContent = 'Paused';
        else status.textContent = 'Ready';
        statusRing.textContent = status.textContent;
        startBtn.textContent = view.tmr.running ? 'Pause' : (view.tmr.remaining > 0 && view.tmr.remaining < view.tmr.total ? 'Resume' : 'Start');
        minInput.disabled = view.tmr.running;
        secInput.disabled = view.tmr.running;
        labelInput.disabled = view.tmr.running;
        resetBtn.disabled = view.tmr.running && !view.tmr.finished;
      }

      function tickTimer() {
        if (!view.tmr.running) return;
        var left = view.tmr.endAt - Date.now();
        if (left <= 0) {
          view.tmr.remaining = 0;
          finishTimer();
          return;
        }
        view.tmr.remaining = left;
        updateTimerUI();
      }

      function startTimer() {
        if (view.tmr.running) return;
        var m = parseInt(minInput.value, 10);
        var s = parseInt(secInput.value, 10);
        if (isNaN(m)) m = 0;
        if (isNaN(s)) s = 0;
        var configured = (m * 60 + Math.min(59, Math.max(0, s))) * 1000;
        if (view.tmr.finished || view.tmr.remaining <= 0) {
          view.tmr.remaining = configured;
          view.tmr.total = Math.max(1, configured);
        }
        if (view.tmr.remaining <= 0) { A.toast('Set a time above zero.'); return; }
        view.tmr.label = labelInput.value.trim() || 'Timer';
        view.tmr.running = true;
        view.tmr.finished = false;
        view.tmr.endAt = Date.now() + view.tmr.remaining;
        if (view.tmr.timer) clearViewInterval(view.tmr.timer);
        view.tmr.timer = viewInterval(tickTimer, 200);
        updateTimerUI();
      }
      function pauseTimer() {
        if (!view.tmr.running) return;
        view.tmr.remaining = Math.max(0, view.tmr.endAt - Date.now());
        view.tmr.running = false;
        clearViewInterval(view.tmr.timer);
        view.tmr.timer = null;
        updateTimerUI();
      }
      function finishTimer() {
        if (view.tmr.timer) clearViewInterval(view.tmr.timer);
        view.tmr.timer = null;
        view.tmr.running = false;
        view.tmr.finished = true;
        view.tmr.remaining = 0;
        updateTimerUI();
        A.notify('clock', 'Timer finished', view.tmr.label || 'Your timer is done.');
        beep();
        A.native.vibrate(450);
      }
      function resetTimer() {
        if (view.tmr.timer) clearViewInterval(view.tmr.timer);
        view.tmr.timer = null;
        view.tmr.running = false;
        view.tmr.finished = false;
        var m = parseInt(minInput.value, 10); if (isNaN(m) || m < 0) m = 5;
        var s = parseInt(secInput.value, 10); if (isNaN(s) || s < 0) s = 0;
        view.tmr.remaining = (m * 60 + Math.min(59, s)) * 1000;
        view.tmr.total = Math.max(1, view.tmr.remaining);
        updateTimerUI();
      }
      startBtn.onclick = function () { if (view.tmr.running) pauseTimer(); else startTimer(); };
      resetBtn.onclick = resetTimer;

      if (view.tmr.timer) { clearViewInterval(view.tmr.timer); view.tmr.timer = null; }
      if (view.tmr.running) view.tmr.timer = viewInterval(tickTimer, 200);
      view.timerUI = updateTimerUI;
      updateTimerUI();
    }

    function switchTab(tab) {
      if (!panels[tab]) tab = 'world';
      view.tab = tab;
      tabs.forEach(function (t) {
        var on = t.dataset.tab === tab;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      Object.keys(panels).forEach(function (key) { panels[key].hidden = key !== tab; });
      if (tab !== 'stopwatch' && view.sw.timer) {
        clearViewInterval(view.sw.timer);
        view.sw.timer = null;
      }
      if (tab === 'world') renderWorld();
      if (tab === 'alarms') renderAlarms();
      if (tab === 'stopwatch') renderStopwatch();
      if (tab === 'timer') renderTimer();
      updateToolbarClock();
    }
    view.switchTab = switchTab;

    function updateToolbarClock() {
      if (toolbarClock) toolbarClock.textContent = A.fmt.time(new Date(), false);
    }

    winViews.set(win.id, view);
    views.set(win.id, view);

    view.tick = function () {
      updateToolbarClock();
      if (view.tab === 'world') tickWorld();
      if (view.tmr && view.tmr.running) {
        // The 200 ms timer interval updates the ring; this keeps the label fresh if Android throttles it.
        var left = view.tmr.endAt - Date.now();
        if (left <= 0) {
          finishTimerExternal();
        }
      }
    };

    function finishTimerExternal() {
      if (!view.tmr || !view.tmr.running) return;
      view.tmr.remaining = 0;
      if (view.tmr.timer) clearViewInterval(view.tmr.timer);
      view.tmr.timer = null;
      view.tmr.running = false;
      view.tmr.finished = true;
      if (view.timerUI) view.timerUI();
      A.notify('clock', 'Timer finished', view.tmr.label || 'Your timer is done.');
      beep();
      A.native.vibrate(450);
    }

    tabs.forEach(function (t) {
      t.onclick = function () { switchTab(t.dataset.tab); };
    });

    var onSettings = function () {
      if (view.tab === 'world') renderWorld();
      else if (view.tab === 'alarms') renderAlarms();
      updateToolbarClock();
    };
    A.bus.on('settings', onSettings);
    view.disposers.push(function () { A.bus.off('settings', onSettings); });

    var onVisible = function () {
      // Trust state (exact alarm permission) and the alarm list can change while Android settings is open.
      if (!document.hidden && view.tab === 'alarms') renderAlarms();
      updateToolbarClock();
    };
    document.addEventListener('visibilitychange', onVisible);
    view.disposers.push(function () { document.removeEventListener('visibilitychange', onVisible); });

    loadZones();
    switchTab(view.tab);
    updateToolbarClock();
  }

  function unmount(root, win) {
    var id = win && win.id;
    var view = id ? winViews.get(id) : null;
    if (!view) return;
    view.intervals.forEach(function (i) { window.clearInterval(i); });
    view.intervals = [];
    if (view.sw.timer) { window.clearInterval(view.sw.timer); view.sw.timer = null; }
    if (view.tmr.timer) { window.clearInterval(view.tmr.timer); view.tmr.timer = null; }
    (view.disposers || []).forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
    winViews.delete(id);
    views.delete(id);
    if (root) root.innerHTML = '';
  }

  A.apps.register({
    id: 'clock',
    name: 'Clock',
    icon: 'clock',
    category: 'Utilities',
    width: 800,
    height: 540,
    minWidth: 360,
    minHeight: 320,
    single: false,
    about: 'World clocks, real Android alarms, a stopwatch and a timer.',
    mount: mount,
    unmount: unmount,
    menus: function (win) {
      var view = win ? winViews.get(win.id) : null;
      function go(tab) { return function () { if (view && view.switchTab) view.switchTab(tab); }; }
      return {
        View: [
          { label: 'World Clock', action: go('world') },
          { label: 'Alarms', action: go('alarms') },
          { label: 'Stopwatch', action: go('stopwatch') },
          { label: 'Timer', action: go('timer') }
        ]
      };
    }
  });
})();
