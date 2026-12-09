/*
 * PhoneBox kiosk browser shim.
 *
 * The panel normally runs in the Android app, where Kotlin injects window.Android. In Firefox 68
 * there is no bridge, so this file provides the same method names as window.PhoneBoxBridge and
 * aliases it to window.Android. Data and actions that the panel already performs with fetch() or
 * WebSocket (state, widgets, controls, trackpad) keep working against the agent HTTP API.
 *
 * This file is prepended to the bundle as a banner, so it must stay ES5.
 */
(function () {
  'use strict';

  // The kiosk is English-only; the build drops every other locale. Set this before i18n.js reads it.
  try { localStorage.setItem('pb-lang', 'en'); } catch (_) {}

  // Firefox 68 is just before ResizeObserver (69) and queueMicrotask (69), and lacks several
  // newer DOM/ES helpers (Object.hasOwn 92, crypto.randomUUID 95, AbortSignal.timeout 100,
  // visualViewport 91). Polyfill the missing ones here before the bundle executes.
  if (typeof Object.hasOwn !== 'function') {
    Object.hasOwn = function (obj, prop) {
      if (obj === null || obj === undefined) throw new TypeError('Cannot convert undefined or null to object');
      return Object.prototype.hasOwnProperty.call(Object(obj), prop);
    };
  }
  if (typeof window.crypto === 'object' && window.crypto && typeof window.crypto.randomUUID !== 'function') {
    window.crypto.randomUUID = function () {
      var bytes = new Uint8Array(16);
      if (typeof window.crypto.getRandomValues === 'function') {
        window.crypto.getRandomValues(bytes);
      } else {
        for (var i = 0; i < 16; i++) bytes[i] = (Math.random() * 256) | 0;
      }
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      var hex = '';
      for (var j = 0; j < 16; j++) {
        if (j === 4 || j === 6 || j === 8 || j === 10) hex += '-';
        var b = bytes[j].toString(16);
        hex += b.length < 2 ? '0' + b : b;
      }
      return hex;
    };
  }
  if (typeof window.AbortSignal === 'function' && typeof window.AbortSignal.timeout !== 'function' && typeof window.AbortController === 'function') {
    window.AbortSignal.timeout = function (ms) {
      var ctl = new AbortController();
      setTimeout(function () {
        var err;
        try { err = new DOMException('The operation timed out.', 'TimeoutError'); }
        catch (_) { err = new Error('TimeoutError'); err.name = 'TimeoutError'; }
        ctl.abort(err);
      }, ms);
      return ctl.signal;
    };
  }
  if (!window.visualViewport) {
    var vvListeners = [];
    window.visualViewport = {
      get width() { return window.innerWidth; },
      get height() { return window.innerHeight; },
      get offsetLeft() { return 0; },
      get offsetTop() { return 0; },
      get pageLeft() { return window.pageXOffset || 0; },
      get pageTop() { return window.pageYOffset || 0; },
      get scale() { return 1; },
      addEventListener: function (type, fn) {
        if (type !== 'resize' || typeof fn !== 'function') return;
        if (vvListeners.indexOf(fn) >= 0) return;
        vvListeners.push(fn);
        window.addEventListener('resize', fn, false);
      },
      removeEventListener: function (type, fn) {
        if (type !== 'resize' || typeof fn !== 'function') return;
        var idx = vvListeners.indexOf(fn);
        if (idx >= 0) vvListeners.splice(idx, 1);
        window.removeEventListener('resize', fn, false);
      },
    };
  }
  if (typeof window.queueMicrotask !== 'function') {
    window.queueMicrotask = function (fn) {
      Promise.resolve().then(fn).catch(function (error) {
        setTimeout(function () { throw error; }, 0);
      });
    };
  }
  // main.js and the pet widget animate page slides, smooth scroll and the pet unless reduced motion is on. The kiosk
  // is deliberately static (and a Galaxy Tab 2 GPU has no headroom for it), so answer that query as on.
  var nativeMatchMedia = window.matchMedia;
  if (typeof nativeMatchMedia === 'function') {
    window.matchMedia = function (query) {
      var list = nativeMatchMedia.call(window, query);
      if (String(query).indexOf('prefers-reduced-motion') >= 0) {
        try {
          Object.defineProperty(list, 'matches', { configurable: true, get: function () { return true; } });
        } catch (_) {
          return {
            matches: true, media: String(query), onchange: null,
            addListener: noop, removeListener: noop,
            addEventListener: noop, removeEventListener: noop,
            dispatchEvent: function () { return false; },
          };
        }
      }
      return list;
    };
  }
  if (typeof window.ResizeObserver !== 'function') {
    var observers = [];
    var framePending = false;
    var frame = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    var schedule = function () {
      if (framePending) return;
      framePending = true;
      frame(function () {
        framePending = false;
        var list = observers.slice();
        for (var i = 0; i < list.length; i++) list[i]._flush();
      });
    };
    var ResizeObserverShim = function (callback) {
      this._callback = callback;
      this._targets = [];
      observers.push(this);
    };
    ResizeObserverShim.prototype.observe = function (element) {
      if (!element || this._targets.indexOf(element) >= 0) return;
      this._targets.push(element);
      element.__pbRoSize = element.getBoundingClientRect();
      element.__pbRoNew = true;
      schedule();
    };
    ResizeObserverShim.prototype.unobserve = function (element) {
      var i = this._targets.indexOf(element);
      if (i >= 0) this._targets.splice(i, 1);
    };
    ResizeObserverShim.prototype.disconnect = function () {
      this._targets = [];
      var i = observers.indexOf(this);
      if (i >= 0) observers.splice(i, 1);
    };
    ResizeObserverShim.prototype._flush = function () {
      if (!this._targets.length) return;
      var entries = [];
      for (var i = 0; i < this._targets.length; i++) {
        var element = this._targets[i];
        var rect = element.getBoundingClientRect();
        var old = element.__pbRoSize || rect;
        var fresh = !!element.__pbRoNew;
        element.__pbRoNew = false;
        if (fresh || rect.width !== old.width || rect.height !== old.height) {
          element.__pbRoSize = rect;
          entries.push({
            target: element,
            contentRect: rect,
            borderBoxSize: [{ inlineSize: rect.width, blockSize: rect.height }],
            contentBoxSize: [{ inlineSize: rect.width, blockSize: rect.height }],
          });
        }
      }
      if (!entries.length) return;
      try { this._callback(entries, this); } catch (error) {
        setTimeout(function () { throw error; }, 0);
      }
    };
    window.ResizeObserver = ResizeObserverShim;
    window.addEventListener('resize', schedule, false);
    schedule();
  }

  function fail(text) {
    try {
      var box = document.getElementById('jsfail');
      if (!box) return;
      box.hidden = false;
      box.style.display = 'block';
      box.textContent = String(text);
    } catch (_) {}
  }
  window.addEventListener('error', function (event) {
    if (event && event.message) {
      fail('ERR ' + event.message + (event.filename ? ' ' + String(event.filename).split('/').pop() + ':' + event.lineno : ''));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    fail('REJECT ' + ((reason && (reason.stack || reason.message)) || String(reason)));
  });

  function noop() {}

  var batteryState = { level: -1, plugged: false, temp: 0, source: '', usb: null };

  /*
   * Sync methods the Android bridge exposes. Methods that only exist on a phone return their
   * "not available" value so widgets hide those controls instead of throwing.
   * trackpad is intentionally absent: controls.js then uses its existing WebSocket to /api/trackpad.
   */
  var methods = {
    battery: function () { return JSON.stringify(batteryState); },
    buzz: noop,
    haptic: noop,
    is24Hour: function () { return true; },
    pcs: function () { return '[]'; },
    connectionSettings: noop,
    selectPc: noop,
    forgetPc: noop,
    setBrightness: noop,
    setHomeScreen: noop,
    setOrientation: noop,
    setPinned: noop,
    setVolumeKeys: noop,
    setStandby: noop,
    setLanguage: noop,
    transport: function () { return 'wifi'; },
    sensors: function () { return '{"light":false,"proximity":false}'; },
    version: function () { return 'kiosk'; },
    canListen: function () { return false; },
    listen: function () { return 0; },
    stopListening: noop,
    cancelListening: noop,
    canWake: function () { return false; },
    wakePc: function () { return false; },
    openBridge: noop,
    phoneMedia: function () { return 'null'; },
    phoneMediaArt: function () { return ''; },
    phoneMediaControl: function () { return false; },
    phoneAudio: function () { return 'null'; },
    phoneVolume: function () { return false; },
    phoneMute: function () { return false; },
    openGitHubPullRequest: function (key, repo, number) {
      if (typeof repo !== 'string' || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !(number > 0)) return false;
      try {
        window.open('https://github.com/' + repo + '/pull/' + number, '_blank', 'noopener');
        return true;
      } catch (_) {
        return false;
      }
    },
    nextAlarm: function () { return 'null'; },
    openAlarms: function () { return false; },
    setTorch: function () { return false; },
    phoneApps: function () { return '[]'; },
    launchApp: function () { return false; },
    updateApp: noop,
  };

  // main.js calls Android[method](window.__phoneboxKey, ...args). The browser has no key; strip it
  // when present, while keeping the methods usable directly as window.PhoneBoxBridge.method(...).
  var isBridgeKey = function (value) {
    return typeof value === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
  };
  var bridge = {};
  Object.keys(methods).forEach(function (name) {
    var fn = methods[name];
    bridge[name] = function () {
      var args = Array.prototype.slice.call(arguments);
      if (args.length && isBridgeKey(args[0])) args.shift();
      return fn.apply(null, args);
    };
  });
  window.PhoneBoxBridge = bridge;
  if (typeof window.Android === 'undefined') window.Android = bridge;

  // The APK keeps a native SSE reader (AgentStream.kt). EventSource is the browser equivalent;
  // main.js still polls when it is missing or disconnected.
  function connectStream() {
    if (typeof window.EventSource !== 'function') return;
    var source;
    try {
      source = new EventSource('/agent/api/stream');
    } catch (_) {
      return;
    }
    var open = false;
    var lastEventMs = {};
    var relay = function (name) {
      source.addEventListener(name, function (event) {
        // Throttle telemetry bursts per event type so the Galaxy Tab 2's layout engine repaints at most 2 Hz per stream
        // without dropping unrelated events (such as work/quotas arriving right after state).
        if (name !== 'open' && name !== 'close' && name !== 'event') {
          var now = Date.now();
          if (now - (lastEventMs[name] || 0) < 500) return;
          lastEventMs[name] = now;
        }
        if (window.onAgentStream) window.onAgentStream(name, event.data);
      });
    };
    source.addEventListener('open', function () {
      open = true;
      if (window.onAgentStream) window.onAgentStream('open', '');
    });
    source.addEventListener('error', function () {
      if (!open) return;
      open = false;
      if (window.onAgentStream) window.onAgentStream('close', '');
    });
    relay('state');
    relay('event');
    relay('work');
    relay('spectrum');
  }
  if (document.readyState === 'complete') connectStream();
  else window.addEventListener('load', connectStream, false);

  // The APK's WebView warning is noise in Firefox, and the token must not sit in screenshots.
  var warning = document.getElementById('webviewWarn');
  if (warning && warning.parentNode) warning.parentNode.removeChild(warning);
  try {
    if (/[?&]token=/.test(location.search) && window.history && history.replaceState) {
      var kept = location.search.replace(/^\?/, '').split('&').filter(function (part) {
        return part && part.indexOf('token=') !== 0;
      });
      history.replaceState(null, document.title, location.pathname + (kept.length ? '?' + kept.join('&') : '') + location.hash);
    }
  } catch (_) {}

  // Full-screen / enlarge toggle for tablets without a hardware full-screen key.
  (function () {
    var btn = document.createElement('button');
    btn.id = 'pbFullscreen';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Enter full screen');
    btn.title = 'Enter full screen';
    btn.style.cssText = 'position:fixed;bottom:3px;right:8px;z-index:2000;width:28px;height:24px;border-radius:7px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.65);color:#fff;font:12px/1 sans-serif;cursor:pointer;opacity:.82;display:flex;align-items:center;justify-content:center;line-height:1;';
    btn.innerHTML = '<svg width="13" height="13" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 3h-3a2 2 0 0 0-2 2v3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2 2v-3"/></svg>';
    document.body.appendChild(btn);
    var full = false;
    function setFull(f) {
      full = f;
      btn.innerHTML = full
        ? '<svg width="13" height="13" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M20 6 4 18M4 6l16 12"/></svg>'
        : '<svg width="13" height="13" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 3h-3a2 2 0 0 0-2 2v3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2 2v-3"/></svg>';
      btn.setAttribute('aria-label', full ? 'Exit full screen' : 'Enter full screen');
      btn.title = btn.getAttribute('aria-label');
    }
    function requestEnter() {
      var el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen();
      else if (el.mozRequestFullScreen) el.mozRequestFullScreen();
    }
    function requestExit() {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.mozCancelFullScreen) document.mozCancelFullScreen();
    }
    btn.addEventListener('click', function () { if (full) requestExit(); else requestEnter(); }, false);
    document.addEventListener('fullscreenchange', function () { setFull(!!document.fullscreenElement); }, false);
    document.addEventListener('mozfullscreenchange', function () { setFull(!!document.mozFullScreenElement); }, false);
    document.addEventListener('webkitfullscreenchange', function () { setFull(!!document.webkitFullscreenElement); }, false);
  })();

  // Dynamic viewport height/width (--vp-h / --vp-w) + .is-fullscreen for Firefox 68 on Android 4.1.2,
  // avoiding 100vh shifts when the 56px browser toolbar toggles (471px normal, 552px fullscreen).
  (function () {
    function syncViewport() {
      var docEl = document.documentElement;
      if (!docEl) return;
      var w = window.innerWidth || docEl.clientWidth || 1024;
      var h = window.innerHeight || docEl.clientHeight || 471;
      docEl.style.setProperty('--vp-w', w + 'px');
      docEl.style.setProperty('--vp-h', h + 'px');
      var isFs = !!(document.fullscreenElement || document.mozFullScreenElement || document.webkitFullscreenElement || h >= 540);
      if (docEl.classList) {
        if (isFs) docEl.classList.add('is-fullscreen');
        else docEl.classList.remove('is-fullscreen');
      }
    }
    syncViewport();
    window.addEventListener('resize', syncViewport, false);
    document.addEventListener('fullscreenchange', syncViewport, false);
    document.addEventListener('mozfullscreenchange', syncViewport, false);
    document.addEventListener('webkitfullscreenchange', syncViewport, false);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', syncViewport, false);
    }
  })();

  // Real tablet battery via navigator.getBattery() + configurable charge-limit alarm (default 80%).
  (function () {
    var LIMIT_KEY = 'pb-charge-limit';
    var PRESETS = [80, 85, 90, 95, 100, 0];
    var alarmDismissed = false;
    var bannerEl = null;
    var flashTimer = null;
    var chimeTimer = null;
    var flashAlt = false;
    var toastEl = null;
    var toastTimer = null;

    function getChargeLimit() {
      try {
        var raw = localStorage.getItem(LIMIT_KEY);
        if (raw !== null && raw !== '') {
          var n = parseInt(raw, 10);
          if (!isNaN(n) && n >= 0 && n <= 100) return n;
        }
      } catch (_) {}
      return 80;
    }

    function setChargeLimit(val) {
      try { localStorage.setItem(LIMIT_KEY, String(val)); } catch (_) {}
    }

    function showChargeToast(text) {
      if (!document.body) return;
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.id = 'pbChargeToast';
        toastEl.style.cssText = 'position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:2600;padding:8px 14px;border-radius:10px;background:rgba(15,23,42,.95);color:#f8fafc;border:1px solid rgba(255,255,255,.25);font:600 13px/1.3 sans-serif;pointer-events:none;white-space:nowrap;';
        document.body.appendChild(toastEl);
      }
      toastEl.textContent = text;
      toastEl.style.display = 'block';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        if (toastEl) toastEl.style.display = 'none';
      }, 2400);
    }

    function playChargeChime() {
      try {
        var AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        var ctx = new AudioCtx();
        var now = ctx.currentTime;
        var freqs = [880, 1174.66];
        for (var i = 0; i < freqs.length; i++) {
          var osc = ctx.createOscillator();
          var gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freqs[i];
          var start = now + i * 0.2;
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.19);
        }
        setTimeout(function () {
          try { if (ctx && typeof ctx.close === 'function') ctx.close(); } catch (_) {}
        }, 1000);
      } catch (_) {}
    }

    function hideChargeBanner() {
      if (flashTimer) { clearInterval(flashTimer); flashTimer = null; }
      if (chimeTimer) { clearInterval(chimeTimer); chimeTimer = null; }
      if (bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
      bannerEl = null;
    }

    function showChargeBanner(level, limit) {
      if (!document.body) return;
      var msg = 'Battery at ' + level + '% (limit ' + limit + '%) — Unplug charger';
      if (!bannerEl) {
        bannerEl = document.createElement('div');
        bannerEl.id = 'pbChargeBanner';
        bannerEl.setAttribute('role', 'alert');
        bannerEl.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2500;display:flex;align-items:center;gap:12px;padding:10px 16px;border-radius:12px;border:2px solid #fff;background:#f59e0b;color:#0b0d10;font:700 14px/1.3 sans-serif;cursor:pointer;max-width:90vw;';
        var label = document.createElement('span');
        label.className = 'pb-cb-msg';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Dismiss';
        btn.style.cssText = 'padding:5px 10px;border-radius:8px;border:1px solid rgba(0,0,0,.35);background:rgba(255,255,255,.88);color:#0b0d10;font:700 12px/1 sans-serif;cursor:pointer;';
        bannerEl.appendChild(label);
        bannerEl.appendChild(btn);
        bannerEl.addEventListener('click', function () {
          alarmDismissed = true;
          hideChargeBanner();
        }, false);
        document.body.appendChild(bannerEl);
        flashAlt = false;
        flashTimer = setInterval(function () {
          if (!bannerEl) return;
          flashAlt = !flashAlt;
          bannerEl.style.background = flashAlt ? '#dc2626' : '#f59e0b';
          bannerEl.style.color = flashAlt ? '#ffffff' : '#0b0d10';
        }, 650);
        playChargeChime();
        chimeTimer = setInterval(playChargeChime, 15000);
      }
      var msgNode = bannerEl.querySelector('.pb-cb-msg');
      if (msgNode && msgNode.textContent !== msg) msgNode.textContent = msg;
    }

    function checkChargeLimit() {
      var limit = getChargeLimit();
      if (!batteryState.plugged) {
        alarmDismissed = false;
        hideChargeBanner();
        return;
      }
      if (limit <= 0 || batteryState.level < 0) {
        hideChargeBanner();
        return;
      }
      if (batteryState.level < limit - 2) {
        alarmDismissed = false;
      }
      if (batteryState.level >= limit && !alarmDismissed) {
        showChargeBanner(batteryState.level, limit);
      } else {
        hideChargeBanner();
      }
    }

    function refreshStatusBatteryText() {
      var statuses = document.querySelectorAll('.status');
      for (var i = 0; i < statuses.length; i++) {
        var spans = statuses[i].children;
        for (var j = 0; j < spans.length; j++) {
          var sp = spans[j];
          if (sp.className && /\b(qm|smini|upd|sep|dot)\b/.test(sp.className)) continue;
          if (/%\s*(⚡)?$/.test((sp.textContent || '').trim())) {
            if (batteryState.level >= 0) {
              var nextText = batteryState.level + '%' + (batteryState.plugged ? ' ⚡' : '');
              // Preserve leading icon/emoji node if present, only updating the text node.
              for (var k = sp.childNodes.length - 1; k >= 0; k--) {
                var child = sp.childNodes[k];
                if (child.nodeType === 3 && /\d+%|-1%/.test(child.nodeValue || '')) {
                  child.nodeValue = ' ' + nextText;
                  break;
                }
              }
            }
            sp.style.cursor = 'pointer';
            sp.title = 'Tap to set charge limit (' + (getChargeLimit() || 'Off') + ')';
          }
        }
      }
    }

    document.addEventListener('click', function (event) {
      var node = event.target;
      while (node && node !== document) {
        if (node.tagName === 'SPAN' && node.parentNode && /\bstatus\b/.test(node.parentNode.className || '')) {
          if (!/\b(qm|smini|upd|sep|dot)\b/.test(node.className || '') && /\d+%/.test(node.textContent || '')) {
            var cur = getChargeLimit();
            var idx = PRESETS.indexOf(cur);
            var next = PRESETS[(idx + 1) % PRESETS.length];
            setChargeLimit(next);
            alarmDismissed = false;
            showChargeToast('Charge limit: ' + (next > 0 ? next + '%' : 'Off'));
            checkChargeLimit();
            refreshStatusBatteryText();
          }
          return;
        }
        node = node.parentNode;
      }
    }, false);

    function reportBatteryToAgent() {
      if (batteryState.level < 0) return;
      var payload = JSON.stringify({
        level: batteryState.level,
        charging: !!batteryState.plugged,
        limit: getChargeLimit(),
      });
      try {
        if (typeof fetch === 'function') {
          fetch('/agent/api/kiosk-battery', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            credentials: 'same-origin',
          }).catch(noop);
        }
      } catch (_) {}
    }

    if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
      try {
        navigator.getBattery().then(function (bat) {
          if (!bat) return;
          function syncBattery() {
            var lvl = typeof bat.level === 'number' && isFinite(bat.level) ? Math.round(bat.level * 100) : -1;
            batteryState = {
              level: lvl,
              plugged: !!bat.charging,
              temp: 0,
              source: bat.charging ? 'ac' : '',
              usb: null,
            };
            checkChargeLimit();
            refreshStatusBatteryText();
            reportBatteryToAgent();
          }
          syncBattery();
          setInterval(reportBatteryToAgent, 60000);
          if (typeof bat.addEventListener === 'function') {
            bat.addEventListener('levelchange', syncBattery, false);
            bat.addEventListener('chargingchange', syncBattery, false);
          }
        }, noop);
      } catch (_) {}
    }
  })();

  // Keep Screen Awake (hidden 2x2 canvas.captureStream(1) -> <video muted loop>) + Night Dimmer toggle pill next to #pbFullscreen.
  (function () {
    var AWAKE_KEY = 'pb-keep-awake';
    var DIM_KEY = 'pb-night-dim';
    var awakeOn = true;
    var dimOn = false;
    try {
      var savedAwake = localStorage.getItem(AWAKE_KEY);
      if (savedAwake === '0' || savedAwake === 'false') awakeOn = false;
      var savedDim = localStorage.getItem(DIM_KEY);
      if (savedDim === '1' || savedDim === 'true') dimOn = true;
    } catch (_) {}

    var dimOverlay = document.createElement('div');
    dimOverlay.id = 'pbNightDim';
    dimOverlay.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:1900;background:rgba(0,0,0,0.68);pointer-events:none;display:none;';
    document.body.appendChild(dimOverlay);

    var wakeVideo = null;
    function syncWakeLock() {
      if (!awakeOn) {
        if (wakeVideo && !wakeVideo.paused) {
          try { wakeVideo.pause(); } catch (_) {}
        }
        return;
      }
      if (!wakeVideo) {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = 2;
          canvas.height = 2;
          var ctx = canvas.getContext && canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#000';
            ctx.fillRect(0, 0, 2, 2);
          }
          var stream = typeof canvas.captureStream === 'function'
            ? canvas.captureStream(1)
            : (typeof canvas.mozCaptureStream === 'function' ? canvas.mozCaptureStream(1) : null);
          if (stream) {
            wakeVideo = document.createElement('video');
            wakeVideo.muted = true;
            wakeVideo.loop = true;
            wakeVideo.setAttribute('playsinline', '');
            wakeVideo.setAttribute('muted', '');
            wakeVideo.style.cssText = 'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0.01;pointer-events:none;z-index:-1;';
            wakeVideo.srcObject = stream;
            document.body.appendChild(wakeVideo);
          }
        } catch (_) {}
      }
      if (wakeVideo) {
        try {
          var p = wakeVideo.play();
          if (p && typeof p.catch === 'function') p.catch(noop);
        } catch (_) {}
      }
    }

    var pill = document.createElement('div');
    pill.id = 'pbKioskPowerPill';
    pill.style.cssText = 'position:fixed;bottom:3px;right:42px;z-index:2000;height:24px;border-radius:7px;border:1px solid rgba(255,255,255,.35);background:rgba(0,0,0,.65);color:#fff;font:600 11px/1 sans-serif;display:flex;align-items:center;overflow:hidden;opacity:.85;';

    var awakeBtn = document.createElement('button');
    awakeBtn.type = 'button';
    awakeBtn.style.cssText = 'height:100%;padding:0 8px;border:0;background:transparent;color:#fff;font:inherit;cursor:pointer;';

    var sep = document.createElement('span');
    sep.style.cssText = 'width:1px;height:12px;background:rgba(255,255,255,.25);display:block;';

    var dimBtn = document.createElement('button');
    dimBtn.type = 'button';
    dimBtn.style.cssText = 'height:100%;padding:0 8px;border:0;background:transparent;color:#fff;font:inherit;cursor:pointer;';

    function renderPill() {
      awakeBtn.textContent = awakeOn ? 'Awake' : 'Sleep';
      awakeBtn.style.color = awakeOn ? '#34d399' : 'rgba(255,255,255,.65)';
      awakeBtn.title = awakeOn ? 'Keep screen awake: ON' : 'Keep screen awake: OFF';
      dimBtn.textContent = 'Dim';
      dimBtn.style.color = dimOn ? '#fbbf24' : 'rgba(255,255,255,.65)';
      dimBtn.title = dimOn ? 'Night dimmer: ON' : 'Night dimmer: OFF';
      dimOverlay.style.display = dimOn ? 'block' : 'none';
    }

    awakeBtn.addEventListener('click', function () {
      awakeOn = !awakeOn;
      try { localStorage.setItem(AWAKE_KEY, awakeOn ? '1' : '0'); } catch (_) {}
      renderPill();
      syncWakeLock();
    }, false);

    dimBtn.addEventListener('click', function () {
      dimOn = !dimOn;
      try { localStorage.setItem(DIM_KEY, dimOn ? '1' : '0'); } catch (_) {}
      renderPill();
    }, false);

    pill.appendChild(awakeBtn);
    pill.appendChild(sep);
    pill.appendChild(dimBtn);
    document.body.appendChild(pill);

    renderPill();
    syncWakeLock();
    document.addEventListener('click', function onceUnlock() {
      syncWakeLock();
      document.removeEventListener('click', onceUnlock, false);
    }, false);
  })();
})();
