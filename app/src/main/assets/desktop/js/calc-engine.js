/* Calculator expression engine. Also used by the Node test script. */
(function (global) {
  'use strict';

  function tokenize(input) {
    var s = String(input).replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'π');
    var tokens = [];
    var i = 0;
    while (i < s.length) {
      var c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        var num = '';
        var dots = 0;
        while (i < s.length && /[0-9.]/.test(s[i])) {
          if (s[i] === '.') { dots++; if (dots > 1) throw new Error('Invalid number'); }
          num += s[i++];
        }
        if (num === '.') throw new Error('Invalid number');
        if (i < s.length && /[eE]/.test(s[i]) && /[0-9+\-]/.test(s[i + 1] || '')) {
          num += s[i++];
          if (/[+\-]/.test(s[i])) num += s[i++];
          while (i < s.length && /[0-9]/.test(s[i])) num += s[i++];
        }
        tokens.push({ t: 'num', v: parseFloat(num) });
        continue;
      }
      if (/[a-zA-Z]/.test(c)) {
        var id = '';
        while (i < s.length && /[a-zA-Z]/.test(s[i])) id += s[i++];
        tokens.push({ t: 'id', v: id.toLowerCase() });
        continue;
      }
      if ('+-*/^%!()'.indexOf(c) !== -1) { tokens.push({ t: 'op', v: c }); i++; continue; }
      if (c === 'π') { tokens.push({ t: 'id', v: 'pi' }); i++; continue; }
      throw new Error('Unknown character: ' + c);
    }
    return tokens;
  }

  function Engine(options) {
    this.deg = !options || options.deg !== false;
  }

  Engine.prototype.evaluate = function (expression) {
    var self = this;
    var tokens = tokenize(expression);
    var pos = 0;

    function peek() { return tokens[pos]; }
    function next() { return tokens[pos++]; }
    function expectOp(v) {
      var tok = next();
      if (!tok || tok.t !== 'op' || tok.v !== v) throw new Error('Expected "' + v + '"');
      return tok;
    }

    function parseExpression() {
      var value = parseTerm();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var op = next().v;
        var rhs = parseTerm();
        value = op === '+' ? value + rhs : value - rhs;
      }
      return value;
    }

    function parseTerm() {
      var value = parseUnary();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
        var op = next().v;
        var rhs = parseUnary();
        if (op === '/') {
          if (rhs === 0) throw new Error('Cannot divide by zero');
          value = value / rhs;
        } else {
          value = value * rhs;
        }
      }
      return value;
    }

    function parseUnary() {
      if (peek() && peek().t === 'op' && (peek().v === '-' || peek().v === '+')) {
        var sign = next().v;
        var val = parseUnary();
        return sign === '-' ? -val : val;
      }
      return parsePower();
    }

    function parsePower() {
      var base = parsePostfix();
      if (peek() && peek().t === 'op' && peek().v === '^') {
        next();
        var exp = parseUnary();
        var result = Math.pow(base, exp);
        if (!isFinite(result)) throw new Error('The result is too large');
        return result;
      }
      return base;
    }

    function parsePostfix() {
      var value = parsePrimary();
      while (peek() && peek().t === 'op' && (peek().v === '%' || peek().v === '!')) {
        var op = next().v;
        if (op === '%') value = value / 100;
        else {
          if (value < 0 || Math.floor(value) !== value || value > 170) throw new Error('Factorial needs a whole number from 0 to 170');
          var f = 1;
          for (var i = 2; i <= value; i++) f *= i;
          value = f;
        }
      }
      return value;
    }

    function parsePrimary() {
      var tok = next();
      if (!tok) throw new Error('The expression is incomplete');
      if (tok.t === 'num') return tok.v;
      if (tok.t === 'id') {
        if (tok.v === 'pi') return Math.PI;
        if (tok.v === 'e') return Math.E;
        var fn = tok.v;
        var arg;
        if (peek() && peek().t === 'op' && peek().v === '(') {
          next();
          arg = parseExpression();
          expectOp(')');
        } else {
          arg = parsePrimary();
        }
        var rad = self.deg ? arg * Math.PI / 180 : arg;
        switch (fn) {
          case 'sin': return Math.sin(rad);
          case 'cos': return Math.cos(rad);
          case 'tan': {
            var t = Math.tan(rad);
            if (!isFinite(t) || Math.abs(t) > 1e15) throw new Error('tan is undefined at this angle');
            return t;
          }
          case 'asin': return self.deg ? Math.asin(arg) * 180 / Math.PI : Math.asin(arg);
          case 'acos': return self.deg ? Math.acos(arg) * 180 / Math.PI : Math.acos(arg);
          case 'atan': return self.deg ? Math.atan(arg) * 180 / Math.PI : Math.atan(arg);
          case 'sqrt': if (arg < 0) throw new Error('Square root needs a number that is not negative'); return Math.sqrt(arg);
          case 'ln': if (arg <= 0) throw new Error('ln needs a positive number'); return Math.log(arg);
          case 'log': if (arg <= 0) throw new Error('log needs a positive number'); return Math.log(arg) / Math.LN10;
          case 'abs': return Math.abs(arg);
          default: throw new Error('Unknown function: ' + fn);
        }
      }
      if (tok.t === 'op' && tok.v === '(') {
        var v = parseExpression();
        expectOp(')');
        return v;
      }
      throw new Error('Unexpected token: ' + (tok.v || tok.t));
    }

    var result = parseExpression();
    if (pos < tokens.length) throw new Error('Unexpected "' + tokens[pos].v + '"');
    if (!isFinite(result)) throw new Error('The result is not a finite number');
    return result;
  };

  function clean(n) {
    if (Object.is(n, -0)) n = 0;
    if (Math.abs(n) < 1e-12) n = 0;
    return parseFloat(n.toPrecision(12));
  }

  function format(n) {
    n = clean(n);
    if (!isFinite(n)) return 'Error';
    if (n === 0) return '0';
    var abs = Math.abs(n);
    if (abs >= 1e12 || abs < 1e-9) return n.toExponential(6).replace(/\.?0+e/, 'e');
    var str = String(n);
    if (str.indexOf('e') !== -1) return str;
    var parts = str.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.join('.');
  }

  function evaluate(expression, opts) {
    try {
      var engine = new Engine(opts);
      var value = clean(engine.evaluate(expression));
      return { ok: true, value: value, display: format(value) };
    } catch (e) {
      return { ok: false, error: e.message || 'Invalid expression' };
    }
  }

  var api = { evaluate: evaluate, format: format, clean: clean, Engine: Engine };
  if (global.A) { global.A.calc = api; }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
