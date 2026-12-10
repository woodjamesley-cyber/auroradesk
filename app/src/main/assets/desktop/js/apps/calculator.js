/* Calculator with a real expression engine, keyboard support and saved history. */
(function () {
  'use strict';
  var A = window.A;

  function mount(root, win) {
    var state = {
      expression: '',
      result: '0',
      error: '',
      historyOpen: false,
      scientific: false,
      deg: A.store.get('calc_deg', true),
      memory: A.store.get('calc_memory', 0)
    };
    var history = A.store.get('calc_history_v1', []);
    if (!Array.isArray(history)) history = [];

    var app = document.createElement('div');
    app.className = 'app calc-app';
    app.innerHTML =
      '<div class="app-toolbar">' +
        '<button class="au-btn small" data-act="hist">History</button><div class="spacer"></div>' +
        '<button class="au-btn small" data-act="sci">Scientific</button>' +
        '<button class="au-btn small" data-act="deg"></button>' +
      '</div>' +
      '<div class="calc-body">' +
        '<div class="calc-display"><div class="calc-expr selectable"></div><div class="calc-result selectable"></div><div class="calc-err"></div></div>' +
        '<div class="calc-mem"><button data-key="MC">MC</button><button data-key="MR">MR</button><button data-key="M+">M+</button><button data-key="M-">M−</button></div>' +
        '<div class="calc-keys"></div>' +
        '<div class="calc-hist"><div class="calc-hist-head"><span>History</span><button class="au-btn small danger" data-act="clearhist">Clear</button></div><div class="calc-hist-list"></div></div>' +
      '</div>' +
      '<style>' +
        '.calc-app{background:var(--content-bg)}' +
        '.calc-body{display:flex;flex-direction:column;flex:1;min-height:0;position:relative}' +
        '.calc-display{padding:14px 18px 8px;text-align:right;min-height:94px;display:flex;flex-direction:column;justify-content:flex-end}' +
        '.calc-expr{font-size:12.5px;color:var(--text-dim);min-height:18px;word-break:break-all}' +
        '.calc-result{font-size:37px;font-weight:300;letter-spacing:-1px;line-height:1.15;word-break:break-all;font-variant-numeric:tabular-nums}' +
        '.calc-err{font-size:10.5px;color:#ff5f57;min-height:14px;margin-top:2px}' +
        '.calc-mem{display:flex;gap:6px;padding:0 12px 8px}' +
        '.calc-mem button{flex:1;min-height:27px;border-radius:6px;font-size:10.5px;font-weight:600;color:var(--text-dim);background:var(--field-bg);border:1px solid var(--field-border)}' +
        '.calc-mem button:hover{background:var(--hover)}' +
        '.calc-keys{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;padding:0 12px 12px;flex:1;align-content:end}' +
        '.calc-keys button{min-height:44px;border-radius:9px;font-size:16px;font-weight:500;background:var(--field-bg);border:1px solid var(--field-border);color:var(--text);transition:background .1s,transform .06s}' +
        '.calc-keys button:active{transform:scale(.96)}' +
        '.calc-keys button.fn{background:var(--field-bg);color:var(--text-dim);font-size:13.5px}' +
        '.calc-keys button.op{background:rgba(255,159,10,.16);color:#ff9f0a;font-size:18px}' +
        '.calc-keys button.eq{background:var(--accent);color:#fff;font-size:19px;border-color:transparent}' +
        '.calc-keys button.zero{grid-column:span 2}' +
        '.calc-keys.sci{grid-template-columns:repeat(5,1fr)}' +
        '.calc-keys.sci button{font-size:12.5px;min-height:36px}' +
        '.calc-hist{position:absolute;inset:0;background:var(--content-bg);display:none;flex-direction:column;z-index:3}' +
        '.calc-hist.open{display:flex}' +
        '.calc-hist-head{display:flex;align-items:center;justify-content:space-between;padding:10px 13px;border-bottom:1px solid var(--line);font-size:13px;font-weight:700}' +
        '.calc-hist-list{overflow:auto;padding:8px 10px 14px}' +
        '.calc-hist-row{padding:9px 10px;border-radius:8px;cursor:default}' +
        '.calc-hist-row:hover{background:var(--hover)}' +
        '.calc-hist-row .h-expr{font-size:11.5px;color:var(--text-dim)}' +
        '.calc-hist-row .h-res{font-size:16px;font-weight:600;margin-top:2px}' +
        '@media (max-width:420px){.calc-result{font-size:31px}.calc-keys{padding:0 8px 8px}.calc-keys button{min-height:40px}}' +
      '</style>';
    root.appendChild(app);

    var exprEl = app.querySelector('.calc-expr');
    var resultEl = app.querySelector('.calc-result');
    var errEl = app.querySelector('.calc-err');
    var keys = app.querySelector('.calc-keys');
    var histPanel = app.querySelector('.calc-hist');
    var histList = app.querySelector('.calc-hist-list');
    var degBtn = app.querySelector('[data-act="deg"]');

    var basicKeys = [
      'AC', '±', '%', '÷',
      '7', '8', '9', '×',
      '4', '5', '6', '−',
      '1', '2', '3', '+',
      '0', '.', '⌫', '='
    ];
    var sciKeys = [
      'sin', 'cos', 'tan', '√', 'x²',
      'ln', 'log', 'π', 'e', 'xʸ',
      '(', ')', 'AC', '⌫', '='
    ];

    function renderKeys() {
      keys.innerHTML = '';
      var list = state.scientific ? sciKeys : basicKeys;
      keys.classList.toggle('sci', state.scientific);
      list.forEach(function (k) {
        var b = document.createElement('button');
        b.textContent = k;
        b.dataset.key = k;
        if ('÷×−+='.indexOf(k) !== -1) b.className = k === '=' ? 'eq' : 'op';
        else if ('AC⌫±%'.indexOf(k) !== -1) b.className = 'fn';
        else if ('sincostan√x²lnlogπexʸ()'.indexOf(k) !== -1 && k.length > 1) b.className = 'fn';
        else if ('sincostan√lnlogπex²'.indexOf(k) === 0 || 'sincostan√x²lnlogπexʸ'.indexOf(k) !== -1) b.className = 'fn';
        if (k === '0') b.classList.add('zero');
        b.onclick = function () { press(k); };
        keys.appendChild(b);
      });
    }

    function update() {
      exprEl.textContent = state.expression || '';
      resultEl.textContent = state.error ? 'Error' : state.result;
      errEl.textContent = state.error || '';
      degBtn.textContent = state.deg ? 'DEG' : 'RAD';
    }

    function commit(value) {
      if (!isFinite(value)) { state.error = 'The result is not a finite number'; return; }
      state.result = A.calc.format(value);
      if (state.expression) {
        history.unshift({ expr: state.expression, result: state.result, ts: Date.now() });
        history = history.slice(0, 60);
        A.store.set('calc_history_v1', history);
        renderHistory();
      }
    }

    function press(key) {
      if (key === '=') {
        if (!state.expression) return;
        var r = A.calc.evaluate(state.expression, { deg: state.deg });
        if (!r.ok) { state.error = r.error; update(); return; }
        state.error = '';
        commit(r.value);
        state.expression = '';
        update();
        return;
      }
      state.error = '';
      if (key === 'AC') { state.expression = ''; state.result = '0'; update(); return; }
      if (key === '⌫') { state.expression = state.expression.slice(0, -1); update(); return; }
      if (key === '±') {
        if (!state.expression) { state.expression = '-'; }
        else if (/^\(?-?[\d.]+\)?$/.test(state.expression)) {
          state.expression = state.expression.charAt(0) === '-' ? state.expression.slice(1) : '-' + state.expression;
        } else state.expression = '-(' + state.expression + ')';
        update(); return;
      }
      if (key === '%') { state.expression += '%'; update(); return; }
      if (key === 'x²') { state.expression = '(' + (state.expression || '0') + ')^2'; update(); return; }
      if (key === '√') { state.expression += 'sqrt('; update(); return; }
      if (key === 'xʸ') { state.expression += '^'; update(); return; }
      if (key === 'π') { state.expression += 'π'; update(); return; }
      if (key === 'e') { state.expression += 'e'; update(); return; }
      if (key === 'sin' || key === 'cos' || key === 'tan' || key === 'ln' || key === 'log') { state.expression += key + '('; update(); return; }
      if (key === '×') { state.expression += '×'; update(); return; }
      if (key === '÷') { state.expression += '÷'; update(); return; }
      if (key === '−') { state.expression += '-'; update(); return; }
      state.expression += key;
      update();
    }

    function renderHistory() {
      histList.innerHTML = '';
      if (!history.length) {
        histList.innerHTML = '<div class="au-empty" style="padding:26px 10px"><div class="ae-title" style="font-size:13px">No history</div><div class="ae-sub">Results are saved on this device.</div></div>';
        return;
      }
      history.forEach(function (item) {
        var row = document.createElement('div');
        row.className = 'calc-hist-row';
        row.innerHTML = '<div class="h-expr"></div><div class="h-res"></div>';
        row.querySelector('.h-expr').textContent = item.expr;
        row.querySelector('.h-res').textContent = item.result;
        row.onclick = function () {
          state.expression = item.expr;
          state.result = item.result;
          state.error = '';
          update();
          histPanel.classList.remove('open');
        };
        histList.appendChild(row);
      });
    }

    app.querySelector('[data-act="hist"]').onclick = function () {
      state.historyOpen = !state.historyOpen;
      histPanel.classList.toggle('open', state.historyOpen);
      if (state.historyOpen) renderHistory();
    };
    app.querySelector('[data-act="clearhist"]').onclick = function () {
      A.dialog.confirm('Clear history?', 'The saved calculations are removed from this device.', { confirmText: 'Clear' }).then(function (ok) {
        if (!ok) return;
        history = [];
        A.store.set('calc_history_v1', []);
        renderHistory();
      });
    };
    app.querySelector('[data-act="sci"]').onclick = function () {
      state.scientific = !state.scientific;
      app.querySelector('[data-act="sci"]').textContent = state.scientific ? 'Basic' : 'Scientific';
      renderKeys();
    };
    degBtn.onclick = function () {
      state.deg = !state.deg;
      A.store.set('calc_deg', state.deg);
      update();
    };

    // Memory buttons
    app.querySelectorAll('.calc-mem button').forEach(function (b) {
      b.onclick = function () {
        var key = b.dataset.key;
        var current = 0;
        var r = A.calc.evaluate(state.expression || state.result, { deg: state.deg });
        if (r.ok) current = r.value;
        if (key === 'MC') { state.memory = 0; A.store.set('calc_memory', 0); A.toast('Memory cleared.'); }
        if (key === 'MR') { state.expression += String(state.memory); update(); }
        if (key === 'M+') { state.memory += current; A.store.set('calc_memory', state.memory); A.toast('M+ ' + A.calc.format(state.memory)); }
        if (key === 'M-') { state.memory -= current; A.store.set('calc_memory', state.memory); A.toast('M− ' + A.calc.format(state.memory)); }
        app.querySelector('[data-key="MC"]').textContent = state.memory ? 'MC •' : 'MC';
      };
    });

    // Keyboard support while the calculator window has focus.
    var keyHandler = function (e) {
      var active = A.wm.active();
      if (!active || active.id !== win.id) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      var k = e.key;
      if (/^[0-9.]$/.test(k)) { press(k); e.preventDefault(); }
      else if (k === '+') { press('+'); e.preventDefault(); }
      else if (k === '-') { press('−'); e.preventDefault(); }
      else if (k === '*') { press('×'); e.preventDefault(); }
      else if (k === '/') { press('÷'); e.preventDefault(); }
      else if (k === 'Enter' || k === '=') { press('='); e.preventDefault(); }
      else if (k === 'Backspace') { press('⌫'); e.preventDefault(); }
      else if (k === 'Escape') { press('AC'); e.preventDefault(); }
      else if (k === '%') { press('%'); e.preventDefault(); }
      else if (k === '(' || k === ')') { press(k); e.preventDefault(); }
    };
    document.addEventListener('keydown', keyHandler);
    win.cleanup = function () { document.removeEventListener('keydown', keyHandler); };

    renderKeys();
    renderHistory();
    update();
    app.querySelector('[data-key="MC"]').textContent = state.memory ? 'MC •' : 'MC';
    A.wm.setTitle(win, 'Calculator');
  }

  A.apps.register({
    id: 'calculator',
    name: 'Calculator',
    icon: 'calculator',
    category: 'Utilities',
    width: 340,
    height: 540,
    minWidth: 280,
    minHeight: 380,
    single: true,
    about: 'Standard and scientific calculations with persistent history and memory.',
    mount: mount
  });
})();
