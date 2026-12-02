'use strict';
// TIDELIGHT — utilidades, constantes y entrada
var TL = window.TL = window.TL || {};
TL.W = 960; TL.H = 540; TL.TS = 32;
TL.errors = [];
window.addEventListener('error', function (e) { TL.errors.push(String(e.message) + ' @' + (e.filename || '') + ':' + (e.lineno || '')); });
window.addEventListener('unhandledrejection', function (e) { TL.errors.push('promise: ' + e.reason); });

TL.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
TL.lerp = function (a, b, t) { return a + (b - a) * t; };
TL.approach = function (v, t, d) { return v < t ? Math.min(v + d, t) : Math.max(v - d, t); };
TL.overlap = function (a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; };
TL.dist = function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); };
TL.easeOut = function (t) { return 1 - (1 - t) * (1 - t); };
TL.easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
// generador pseudoaleatorio determinista (mulberry32)
TL.rng = function (seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
TL.rand = Math.random;
TL.rr = function (a, b) { return a + Math.random() * (b - a); };

// ---------------- ENTRADA ----------------
TL.Input = {
  map: {
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    jump: ['Space', 'KeyZ'],
    attack: ['KeyJ', 'KeyX'],
    dash: ['KeyK', 'KeyC', 'ShiftLeft', 'ShiftRight'],
    heal: ['KeyF', 'KeyH'],
    pause: ['Escape', 'KeyP'],
    confirm: ['Enter', 'Space', 'KeyJ'],
    back: ['Escape', 'Backspace'],
    mute: ['KeyM']
  },
  keys: {}, latch: {}, cur: {}, prev: {}, virtual: {}, mouse: { x: 0, y: 0, clicked: false, moved: false },
  lastDevice: 'keyboard',
  init: function (canvas) {
    var self = this;
    window.addEventListener('keydown', function (e) {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].indexOf(e.code) >= 0) e.preventDefault();
      self.keys[e.code] = true; self.latch[e.code] = true; self.lastDevice = 'keyboard';
      if (TL.Audio) TL.Audio.unlock();
    });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    window.addEventListener('blur', function () { self.keys = {}; });
    if (canvas) {
      var toLocal = function (e) {
        var r = canvas.getBoundingClientRect();
        self.mouse.x = (e.clientX - r.left) / r.width * TL.W;
        self.mouse.y = (e.clientY - r.top) / r.height * TL.H;
      };
      canvas.addEventListener('mousemove', function (e) { toLocal(e); self.mouse.moved = true; });
      canvas.addEventListener('mousedown', function (e) { toLocal(e); self.mouse.clicked = true; if (TL.Audio) TL.Audio.unlock(); });
    }
  },
  pollPad: function (st) {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var p = pads && pads[0];
    if (!p) return;
    var b = function (i) { return p.buttons[i] && p.buttons[i].pressed; };
    var ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    var any = false;
    function set(k, v) { if (v) { st[k] = true; any = true; } }
    set('left', ax < -0.4 || b(14)); set('right', ax > 0.4 || b(15));
    set('up', ay < -0.5 || b(12)); set('down', ay > 0.5 || b(13));
    set('jump', b(0)); set('attack', b(2)); set('dash', b(1) || b(5) || b(7)); set('heal', b(3));
    set('pause', b(9)); set('confirm', b(0)); set('back', b(1));
    if (any) this.lastDevice = 'pad';
  },
  update: function () {
    this.prev = this.cur;
    var st = {};
    for (var a in this.map) {
      var ks = this.map[a], v = false;
      for (var i = 0; i < ks.length; i++) if (this.keys[ks[i]] || this.latch[ks[i]]) v = true;
      if (this.virtual[a]) v = true;
      st[a] = v;
    }
    this.pollPad(st);
    this.latch = {};
    this.cur = st;
  },
  down: function (a) { return !!this.cur[a]; },
  pressed: function (a) { return !!this.cur[a] && !this.prev[a]; },
  released: function (a) { return !this.cur[a] && !!this.prev[a]; },
  clear: function () { this.keys = {}; this.latch = {}; this.virtual = {}; this.cur = {}; this.prev = {}; },
  // para pruebas automatizadas
  press: function (a) { this.virtual[a] = true; },
  release: function (a) { this.virtual[a] = false; }
};
