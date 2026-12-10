/* Bridge to the Android shell. In a plain browser every call reports that a native feature is needed. */
(function (global) {
  'use strict';
  var A = global.A = global.A || {};
  var bridge = global.AuroraNative || null;
  var cached = null;

  function unavailable(feature) {
    return { ok: false, error: (feature || 'This feature') + ' needs the AuroraDesk Android app.', data: null };
  }

  A.native = {
    available: !!bridge,

    call: function (name) {
      if (!bridge || typeof bridge[name] !== 'function') return unavailable(name);
      var args = Array.prototype.slice.call(arguments, 1);
      try {
        var raw = bridge[name].apply(bridge, args);
        if (raw === undefined || raw === null) return { ok: true };
        if (typeof raw === 'string') {
          try { return JSON.parse(raw); } catch (e) { return { ok: true, data: raw }; }
        }
        return raw;
      } catch (e) {
        return { ok: false, error: 'Android call failed: ' + e.message };
      }
    },

    info: function (force) {
      if (cached && !force) return cached;
      if (bridge) {
        var res = A.native.call('info');
        if (res && res.ok) {
          cached = res;
          cached.native = true;
          return cached;
        }
      }
      var ua = navigator.userAgent || '';
      cached = {
        ok: true, native: false,
        device: 'Web preview',
        android: 'not Android',
        sdk: 0,
        battery: null,
        charging: false,
        network: 'unknown',
        volume: null,
        maxVolume: null,
        notifications: false,
        theme: A.settings ? A.settings.appearance : 'auto',
        version: '1.0.0',
        build: 1,
        screenW: global.screen ? screen.width : 0,
        screenH: global.screen ? screen.height : 0,
        density: global.devicePixelRatio || 1,
        appStorage: 0,
        exactAlarms: false,
        ua: ua
      };
      return cached;
    },

    openApp: function (id) {
      if (!bridge) {
        A.toast('Native apps open only in the Android app.');
        return false;
      }
      var res = A.native.call('openApp', id);
      if (!res.ok) A.toast(res.error || 'Could not open the app.');
      return !!res.ok;
    },

    notify: function (title, body) {
      if (!bridge) return { ok: false, error: 'System notifications need the Android app.' };
      return A.native.call('notify', title, body);
    },

    requestNotifications: function () {
      if (!bridge) return { ok: false, error: 'System notifications need the Android app.' };
      return A.native.call('requestNotifications');
    },

    setVolume: function (percent) {
      if (!bridge) {
        A.toast('Device volume can only be changed in the Android app.');
        return false;
      }
      var res = A.native.call('setVolume', Math.round(percent));
      if (!res.ok) A.toast(res.error || 'Volume change failed.');
      return !!res.ok;
    },

    setBrightness: function (value) {
      if (bridge) {
        var res = A.native.call('setBrightness', value);
        if (!res.ok) A.toast(res.error || 'Brightness change failed.');
        return !!res.ok;
      }
      var layer = document.getElementById('brightness-layer');
      if (layer) layer.style.background = 'rgba(0,0,0,' + (1 - value).toFixed(3) + ')';
      return true;
    },

    openSystemSettings: function (section) {
      if (!bridge) {
        A.toast('Android settings open only in the Android app.');
        return false;
      }
      var res = A.native.call('openSystemSettings', section);
      if (!res.ok) A.toast(res.error || 'Android settings are not available.');
      return !!res.ok;
    },

    setTheme: function (theme) {
      if (bridge) A.native.call('setTheme', theme);
    },

    setAccent: function (color) {
      if (bridge) A.native.call('setAccent', color);
    },

    addCalendarEvent: function (title, start, end, notes) {
      if (!bridge) {
        A.toast('Android calendar integration needs the Android app.');
        return false;
      }
      var res = A.native.call('addCalendarEvent', title, start, end, notes || '');
      if (!res.ok) A.toast(res.error || 'Could not open the Android calendar.');
      else A.toast('Android calendar opened. Confirm the event there.');
      return !!res.ok;
    },

    setAlarm: function (hour, minute, label) {
      if (!bridge) return { ok: false, error: 'Android alarms need the AuroraDesk Android app.' };
      return A.native.call('setAlarm', hour, minute, label);
    },

    listAlarms: function () {
      if (!bridge) return { ok: true, alarms: [], native: false };
      var res = A.native.call('listAlarms');
      return res && res.ok ? res : { ok: false, alarms: [], error: res && res.error };
    },

    cancelAlarm: function (id) {
      if (!bridge) return false;
      var res = A.native.call('cancelAlarm', id);
      return !!res.ok;
    },

    storageInfo: function () {
      if (!bridge) return { ok: false };
      return A.native.call('storageInfo');
    },

    shareText: function (text) {
      if (bridge) {
        var res = A.native.call('shareText', text);
        if (!res.ok) A.toast(res.error || 'Share failed.');
        return !!res.ok;
      }
      if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return true; }
      A.toast('Sharing is not available here.');
      return false;
    },

    vibrate: function (ms) {
      if (bridge) A.native.call('vibrate', ms || 30);
      else if (navigator.vibrate) navigator.vibrate(ms || 30);
    },

    toast: function (message) {
      if (bridge) A.native.call('toast', message);
      else A.toast(message);
    },

    syncTheme: function () {
      if (!bridge) return;
      A.native.call('setTheme', A.theme);
      A.native.call('setAccent', A.settings.accent);
    }
  };

  if (A.bus) {
    A.bus.on('settings', function () { A.native.syncTheme(); });
    A.bus.on('storage-error', function () {
      A.native.toast('Storage is full. AuroraDesk could not save the latest change.');
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
