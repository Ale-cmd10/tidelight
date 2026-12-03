'use strict';
// TIDELIGHT — núcleo del juego: estados, niveles, cámara, interfaz, guardado
(function () {
  var TS = TL.TS, W = TL.W, H = TL.H, T = TL.T, Art = TL.Art, A = TL.Audio, I = TL.Input, FX = TL.FX, Phys = TL.Phys;
  var SAVE_KEY = 'tidelight_save_v1', SET_KEY = 'tidelight_settings_v1';

  // ---------------- almacenamiento local (tolerante a fallos) ----------------
  var Store = TL.Store = {
    get: function (k) { try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
  };
  TL.settings = Object.assign({ music: true, sfx: true, reducedFx: false, quality: 'auto', autosave: true, showFps: false, best: null, completed: 0 }, Store.get(SET_KEY) || {});
  // Calidad gráfica: 2 = alta, 1 = media, 0 = baja. En «auto» el juego empieza en alta y
  // baja de nivel solo si mide menos de 50 FPS durante la partida (ver TL.start).
  var QUALITIES = ['auto', 'alta', 'media', 'baja'], QNAMES = { auto: 'Automática', alta: 'Alta', media: 'Media', baja: 'Baja' };
  TL.gfxAuto = 2;
  TL.gfx = function () { var q = TL.settings.quality; return q === 'alta' ? 2 : q === 'media' ? 1 : q === 'baja' ? 0 : TL.gfxAuto; };
  function saveSettings() { Store.set(SET_KEY, TL.settings); A.settings.music = TL.settings.music; A.settings.sfx = TL.settings.sfx; A.apply(); }

  var FRAG_INFO = [
    { name: 'Aguja del Norte', desc: 'Doble salto: pulsa SALTO otra vez en el aire para elevarte.' },
    { name: 'Aguja del Este', desc: 'Ola viajera: la Ola de marea cargada (mantén J y suelta) recorre una gran distancia y rompe paredes de coral.' },
    { name: 'Rosa de los Vientos', desc: 'Corazón de marea: +2 conchas de vida máxima y +1 frasco de rocío.' }
  ];
  var INTRO = [
    'Durante siglos, el Faro de Velaluz guió a los barcos entre las islas del archipiélago de Marenca.',
    'Una noche, su brújula de luz se quebró en tres agujas. La marea se retiró como nunca antes y dejó al descubierto ruinas olvidadas.',
    'Desde entonces, los barcos vagan perdidos en la bruma, buscando una luz que ya no existe.',
    'Nerea, cartógrafa de mareas, parte con su remo y un mapa a medio dibujar. Si reúne las tres agujas, el faro volverá a brillar.'
  ];
  var CONTROLS = [
    ['Moverse', 'A / D  o  ← / →'],
    ['Saltar (mantener = más alto)', 'ESPACIO  o  Z'],
    ['Atacar (combo x3)', 'J  o  X'],
    ['Golpe hacia arriba', '↑ + J'],
    ['Estocada descendente (aire)', '↓ + J'],
    ['Ola de marea (cargada)', 'Mantener J y soltar'],
    ['Impulso / esquiva', 'K, C  o  SHIFT'],
    ['Curarse (frasco de rocío)', 'F  o  H'],
    ['Descansar en un faro', '↑ junto al faro'],
    ['Bajar de plataformas de madera', '↓ + SALTO'],
    ['Pausa', 'ESC  o  P'],
    ['Silenciar', 'M'],
    ['Mando', 'A saltar · X atacar · B impulso · Y curar']
  ];

  var G = TL.G = {
    mode: 'title', modeT: 0, menuIdx: 0, t: 0,
    L: null, state: null, stats: null, cam: { x: 0, y: 0 },
    shakeA: 0, shakeT: 0, hitstopT: 0, flashC: null, flashT: 0, flashMax: 0, fade: 0,
    toastMsg: '', toastT: 0, cinematic: false, hazardT: 0, bossBanner: 0, terrainCache: {}, bgCache: {},
    prevMode: null, subReturn: null,

    init: function (canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      Art.initOverlays(); TL.Render.init();
      A.settings.music = TL.settings.music; A.settings.sfx = TL.settings.sfx;
      this.setMode('title');
    },
    hasSave: function () { var s = Store.get(SAVE_KEY); return !!(s && s.state); },

    newRunState: function () {
      return { zone: 0, hp: 6, maxHp: 6, flasks: 3, maxFlasks: 3, frags: [false, false, false], faros: [false, false, false], checkpoint: null, time: 0, deaths: 0 };
    },
    newStats: function () { return { jumps: 0, attacks: 0, dashes: 0, kills: 0, heals: 0, waves: 0, damageTaken: 0, bossDamage: 0 }; },

    save: function (force) {
      if (!TL.settings.autosave && !force) return false;
      return Store.set(SAVE_KEY, { v: 1, state: this.state, stats: this.stats, date: Date.now() });
    },
    resetProgress: function () { Store.del(SAVE_KEY); },

    newGame: function () {
      this.state = this.newRunState(); this.stats = this.newStats();
      this.setMode('intro');
    },
    continueGame: function () {
      var s = Store.get(SAVE_KEY);
      if (!s || !s.state) return false;
      this.state = Object.assign(this.newRunState(), s.state);
      this.stats = Object.assign(this.newStats(), s.stats || {});
      this.state.hp = this.state.maxHp; this.state.flasks = this.state.maxFlasks;
      this.loadZone(this.state.zone, true);
      this.setMode('play');
      this.toast('Partida cargada', 1.5);
      return true;
    },

    setMode: function (m) {
      this.prevMode = this.mode; this.mode = m; this.modeT = 0; this.menuIdx = 0; this.menuRects = null;
      if (m === 'title') A.setMood('menu');
      if (m === 'intro') { A.setMood('intro'); this.introIdx = 0; }
      if (m === 'victory' || m === 'ending') A.setMood('victory');
      if ((m === 'play' || m === 'zonecard') && this.L) A.setMood(this.L.boss && this.L.boss.active ? 'boss' : this.L.zone.music);
    },

    // ---------------- carga de zona ----------------
    loadZone: function (zi, atCheckpoint) {
      var lv = TL.buildLevel(zi), z = lv.zone;
      var L = this.L = {
        zone: z, w: lv.w, h: lv.h, g: lv.g, ents: lv.ents, crumbles: {}, movers: [], solids: [], enemies: [], projectiles: [],
        objects: [], particles: [], effects: [], boss: null, windForce: 0, wind: { phase: 'calm', t: 0 }
      };
      var self = this;
      L.touchCrumble = function (tx, ty) {
        var k = ty * L.w + tx, c = L.crumbles[k];
        if (!c) c = L.crumbles[k] = { state: 'solid', t: 0, tx: tx, ty: ty };
        if (c.state === 'solid') { c.state = 'shake'; c.t = 0.5; A.play('crumble'); }
      };
      L.breakGroup = function (tx, ty) {
        var stack = [[tx, ty]], n = 0;
        while (stack.length) {
          var p = stack.pop(), x = p[0], y = p[1];
          if (Phys.tile(L, x, y) !== T.BREAK) continue;
          L.g[y * L.w + x] = T.EMPTY; n++;
          FX.burst(L, x * TS + 16, y * TS + 16, 4, Math.random() < 0.5 ? '#d98f86' : '#f2c2b0', 220, { grav: 600, life: 0.8, size: 4 });
          stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
        if (n) { A.play('break'); self.shake(8, 0.4); self.toast('¡La pared de coral se derrumba!', 1.8); }
      };
      if (!this.terrainCache[zi]) this.terrainCache[zi] = Art.buildTerrain(L);
      L.terrain = this.terrainCache[zi]; L.props = L.terrain.props || [];
      if (!this.bgCache[z.palette]) this.bgCache[z.palette] = Art.buildBackground(z.palette);
      L.bg = this.bgCache[z.palette];
      L.P = Art.pal[z.palette];
      // listas de tiles dinámicos
      L.spikes = []; L.crumbleTiles = []; L.breakTiles = []; L.waterSpans = [];
      for (var y = 0; y < L.h; y++) {
        var run = null;
        for (var x = 0; x < L.w; x++) {
          var t = L.g[y * L.w + x];
          if (t === T.SPIKE) L.spikes.push([x, y]);
          if (t === T.CRUMBLE) L.crumbleTiles.push([x, y]);
          if (t === T.BREAK) L.breakTiles.push([x, y]);
          var surf = t === T.WATER && (y === 0 || L.g[(y - 1) * L.w + x] !== T.WATER);
          if (surf) { if (!run) run = { x: x, y: y, n: 0 }; run.n++; }
          else if (run) { L.waterSpans.push(run); run = null; }
        }
        if (run) L.waterSpans.push(run);
      }
      // plataformas móviles
      lv.movers.forEach(function (m) {
        L.movers.push({ x: m.tx * TS, y: m.ty * TS, w: m.len * TS, h: 12, x0: m.tx * TS, y0: m.ty * TS, axis: m.axis, range: m.range * TS, speed: m.speed, p: 0, dir: 1, dx: 0, dy: 0 });
      });
      // objetos y entidades
      var start = null, S = this.state;
      lv.signs.forEach(function (s) { L.objects.push({ type: 'sign', x: s.tx * TS, y: s.ty * TS, w: 32, h: 32, text: s.text }); });
      lv.ents.forEach(function (e) {
        var px = e.tx * TS + TS / 2, pb = (e.ty + 1) * TS;
        if (e.type === 'start') start = { x: px - 10, y: pb - 44 };
        else if (e.type === 'faro') L.objects.push(TL.makeObj('faro', px, pb, { idx: e.idx, lit: S.faros[e.idx] }));
        else if (e.type === 'fragment') { if (!S.frags[e.idx]) L.objects.push(TL.makeObj('fragment', px, pb - 8, { idx: e.idx })); }
        else if (e.type === 'heal') L.objects.push(TL.makeObj('heal', px, pb - 4, {}));
        else if (e.type === 'exit') L.objects.push(TL.makeObj('exit', px, pb, {}));
        else if (e.type === 'bossgate') { L.gate = { x: e.tx * TS, y: (e.ty - 6) * TS, w: TS, h: 7 * TS, active: false, k: 0 }; L.solids.push(L.gate); }
        else if (e.type === 'boss') { L.bossSpawn = { x: px, floor: pb }; }
      });
      if (z.arena) {
        L.arenaMin = (z.arena.x0 + 1) * TS; L.arenaMax = z.arena.x1 * TS;
        L.boss = new TL.Boss(L, L.bossSpawn.x, z.arena.floor * TS);
      }
      this.spawnEnemies();
      L.start = start;
      var cp = S.checkpoint;
      var pos = (atCheckpoint && cp && cp.zone === zi) ? { x: cp.x, y: cp.y } : start;
      L.player = new TL.Player(pos.x, pos.y);
      if (!(atCheckpoint && cp && cp.zone === zi)) S.checkpoint = { zone: zi, x: start.x, y: start.y, kind: 'shore' };
      S.zone = zi;
      this.snapCamera();
      if (this.mode === 'play' || this.mode === 'transition') A.setMood(z.music);
      return L;
    },
    spawnEnemies: function () {
      var L = this.L;
      L.enemies = [];
      L.ents.forEach(function (e) {
        if (['crab', 'jelly', 'gull', 'barnacle', 'sentinel'].indexOf(e.type) >= 0) {
          var en = new TL.Enemy(e.type, e.tx * TS + TS / 2, (e.ty + 1) * TS);
          L.enemies.push(en);
        }
      });
    },

    // ---------------- efectos de pantalla ----------------
    shake: function (a, t) { if (TL.settings.reducedFx) a *= 0.3; if (a > this.shakeA || this.shakeT <= 0) { this.shakeA = a; this.shakeT = t; this.shakeMax = t; } },
    hitstop: function (t) { this.hitstopT = Math.max(this.hitstopT, t); },
    flash: function (c, t) { if (TL.settings.reducedFx) return; this.flashC = c; this.flashT = t; this.flashMax = t; },
    toast: function (m, t) { this.toastMsg = m; this.toastT = t || 2; },

    // ---------------- eventos de juego ----------------
    hazard: function (kind) {
      if (this.hazardT > 0) return;
      var P = this.L.player, S = this.state;
      A.play(kind === 'water' ? 'splash' : 'hurt');
      FX.burst(this.L, P.cx, P.y + P.h, 14, kind === 'water' ? 'rgba(210,250,245,0.9)' : '#ffffff', 220, { angle: -Math.PI / 2, spread: 1.6, grav: 600, life: 0.5 });
      S.hp -= 1; this.stats.damageTaken++;
      this.shake(5, 0.2);
      if (S.hp <= 0) { S.hp = 0; this.playerDie(); return; }
      this.hazardT = 0.5; P.vx = 0; P.vy = 0; P.attack = null; P.dashing = false;
    },
    playerDie: function () {
      var P = this.L.player;
      if (P.dead) return;
      P.dead = true; P.deathT = 0; P.attack = null; P.healing = false;
      this.state.deaths++;
      A.play('die'); this.shake(8, 0.5);
      FX.burst(this.L, P.cx, P.cy, 24, 'rgba(160,255,235,0.9)', 160, { life: 1.2, grav: -60 });
    },
    respawn: function () {
      var S = this.state;
      S.hp = S.maxHp; S.flasks = S.maxFlasks;
      var zi = S.checkpoint ? S.checkpoint.zone : S.zone;
      this.loadZone(zi, true);
      A.setMood(this.L.zone.music);
      this.L.player.invuln = 1.2;
      this.fade = 1;
      this.toast(S.checkpoint && S.checkpoint.kind === 'faro' ? 'Despiertas junto al faro' : 'Despiertas en la orilla', 1.8);
    },
    bossDefeated: function () {
      this.cinematic = true;
      this.L.enemies.forEach(function (e) { e.dead = true; });
      this.endT = 0;
      this.stats.finalTime = this.state.time;
      TL.settings.completed = (TL.settings.completed || 0) + 1;
      if (!TL.settings.best || this.state.time < TL.settings.best) TL.settings.best = this.state.time;
      saveSettings();
      this.resetProgress(); // la partida terminó: el progreso guardado se borra
      var self = this;
      setTimeoutSafe(function () { self.cinematic = false; self.setMode('ending'); }, 1.6);
    },
    startTransition: function (next) {
      this.transFrom = this.state.zone; this.transTo = next;
      this.setMode('transition');
      A.play('select');
    },

    // ---------------- actualización ----------------
    step: function (dt) {
      this.t += dt; this.modeT += dt;
      if (this.timers.length) runTimers(this, dt);
      if (I.pressed('mute')) { var m = A.toggleMute(); this.toast(m ? 'Sonido silenciado (M)' : 'Sonido activado (M)', 1.2); }
      A.update();
      this.toastT = Math.max(0, this.toastT - dt);
      this.flashT = Math.max(0, this.flashT - dt);
      this.shakeT = Math.max(0, this.shakeT - dt);
      var fn = this['update_' + this.mode];
      if (fn) fn.call(this, dt);
      I.mouse.clicked = false;
    },
    timers: [],

    menuNav: function (n) {
      if (I.pressed('down')) { this.menuIdx = (this.menuIdx + 1) % n; A.play('menu'); }
      if (I.pressed('up')) { this.menuIdx = (this.menuIdx + n - 1) % n; A.play('menu'); }
      var chosen = I.pressed('confirm');
      if (this.menuRects) {
        for (var i = 0; i < this.menuRects.length; i++) {
          var r = this.menuRects[i];
          var inside = I.mouse.x > r.x && I.mouse.x < r.x + r.w && I.mouse.y > r.y && I.mouse.y < r.y + r.h;
          if (inside && I.mouse.moved && this.menuIdx !== i) { this.menuIdx = i; }
          if (inside && I.mouse.clicked) { this.menuIdx = i; chosen = true; }
        }
        I.mouse.moved = false;
      }
      if (chosen) A.play('select');
      return chosen;
    },
    titleItems: function () {
      var it = [];
      if (this.hasSave()) it.push(['Continuar', 'continue']);
      it.push(['Nueva partida', 'new'], ['Controles', 'controls'], ['Opciones', 'options']);
      if (this.hasSave()) it.push(['Borrar progreso guardado', 'reset']);
      return it;
    },
    update_title: function () {
      var items = this.titleItems();
      if (this.menuNav(items.length)) {
        var a = items[this.menuIdx][1];
        if (a === 'continue') this.continueGame();
        else if (a === 'new') this.newGame();
        else if (a === 'controls') { this.subReturn = 'title'; this.setMode('controls'); }
        else if (a === 'options') { this.subReturn = 'title'; this.setMode('options'); }
        else if (a === 'reset') { this.setMode('confirm'); this.menuIdx = 1; }
      }
    },
    update_confirm: function () {
      if (this.menuNav(2)) {
        if (this.menuIdx === 0) { this.resetProgress(); this.setMode('title'); this.toast('Progreso borrado', 1.6); }
        else { this.setMode('title'); }
      }
      if (I.pressed('back')) this.setMode('title');
    },
    update_controls: function () {
      if (I.pressed('back') || I.pressed('confirm') || I.mouse.clicked) { A.play('menu'); var r = this.subReturn || 'title'; this.setMode(r); if (r === 'pause') this.menuIdx = 1; }
    },
    optionItems: function () {
      var s = TL.settings, yn = function (v) { return v ? 'Sí' : 'No'; };
      return [
        ['Música y ambiente: ' + yn(s.music), 'music'],
        ['Efectos de sonido: ' + yn(s.sfx), 'sfx'],
        ['Calidad gráfica: ' + QNAMES[s.quality] + (s.quality === 'auto' ? ' (' + ['baja', 'media', 'alta'][TL.gfxAuto] + ')' : ''), 'quality'],
        ['Efectos visuales reducidos: ' + yn(s.reducedFx), 'reducedFx'],
        ['Guardado automático: ' + yn(s.autosave), 'autosave'],
        ['Mostrar FPS: ' + yn(s.showFps), 'showFps'],
        ['Pantalla completa', 'fullscreen'],
        ['Volver', 'back']
      ];
    },
    update_options: function () {
      var items = this.optionItems();
      var chosen = this.menuNav(items.length);
      var key = items[this.menuIdx][1];
      if ((chosen || I.pressed('left') || I.pressed('right')) && key === 'quality') {
        var qi = QUALITIES.indexOf(TL.settings.quality), d = I.pressed('left') ? -1 : 1;
        TL.settings.quality = QUALITIES[(qi + d + QUALITIES.length) % QUALITIES.length];
        if (TL.settings.quality === 'auto') TL.gfxAuto = 2;
        saveSettings(); A.play('menu');
      } else if ((chosen || I.pressed('left') || I.pressed('right')) && key !== 'back' && key !== 'fullscreen') {
        TL.settings[key] = !TL.settings[key]; saveSettings(); A.play('menu');
      } else if (chosen && key === 'fullscreen') {
        try { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); } catch (e) { }
      } else if ((chosen && key === 'back') || I.pressed('back')) {
        var r = this.subReturn || 'title'; this.setMode(r); if (r === 'pause') this.menuIdx = 2;
      }
    },
    update_intro: function () {
      if (I.pressed('back')) { this.startPlayFromIntro(); return; }
      if (I.pressed('confirm') || I.pressed('attack') || I.mouse.clicked || this.modeT > 7.5) {
        this.introIdx++; this.modeT = 0; A.play('menu');
        if (this.introIdx >= INTRO.length) this.startPlayFromIntro();
      }
    },
    startPlayFromIntro: function () {
      this.loadZone(0, false);
      this.setMode('zonecard');
      this.save();
    },
    update_zonecard: function () { // rótulo de la zona al entrar
      this.update_play(1 / 60);
      if (this.mode === 'zonecard' && this.modeT > 2.6) { this.mode = 'play'; }
    },
    update_transition: function () {
      if (this.modeT > 3.6 || (this.modeT > 1.0 && (I.pressed('confirm') || I.mouse.clicked))) {
        this.loadZone(this.transTo, false);
        this.save();
        this.setMode('zonecard');
        A.setMood(this.L.zone.music);
      }
    },
    update_fragment: function () {
      if (this.modeT > 0.8 && (I.pressed('confirm') || I.pressed('attack') || I.mouse.clicked)) { this.mode = 'play'; I.clear(); }
    },
    pauseItems: function () { return [['Continuar', 'resume'], ['Controles', 'controls'], ['Opciones', 'options'], ['Volver al último punto de control', 'retry'], ['Salir al menú principal', 'quit']]; },
    update_pause: function () {
      if (I.pressed('pause') && this.modeT > 0.05) { this.mode = 'play'; return; }
      var items = this.pauseItems();
      if (this.menuNav(items.length)) {
        var a = items[this.menuIdx][1];
        if (a === 'resume') this.mode = 'play';
        else if (a === 'controls') { this.subReturn = 'pause'; this.mode = 'controls'; this.modeT = 0; }
        else if (a === 'options') { this.subReturn = 'pause'; this.mode = 'options'; this.modeT = 0; this.menuIdx = 0; }
        else if (a === 'retry') { this.respawn(); this.mode = 'play'; }
        else if (a === 'quit') { this.save(); this.setMode('title'); }
      }
    },
    update_ending: function () {
      if (this.modeT > 9 || (this.modeT > 2 && (I.pressed('confirm') || I.mouse.clicked))) { this.setMode('victory'); }
    },
    update_victory: function () {
      if (this.menuNav(2)) {
        if (this.menuIdx === 0) this.newGame(); else this.setMode('title');
      }
    },

    update_play: function (dt, card) {
      var L = this.L, P = L.player, S = this.state;
      if (!card && I.pressed('pause')) { this.setMode('pause'); this.mode = 'pause'; A.play('menu'); return; }
      this.fade = Math.max(0, this.fade - dt * 1.8);
      if (this.hitstopT > 0) { this.hitstopT -= dt; return; }
      S.time += dt;
      // plataformas móviles
      for (var i = 0; i < L.movers.length; i++) {
        var m = L.movers[i], ox = m.x, oy = m.y;
        m.p += m.dir * m.speed * dt;
        var R = Math.abs(m.range);
        if (m.p >= R) { m.p = R; m.dir = -1; } if (m.p <= 0) { m.p = 0; m.dir = 1; }
        var sgn = m.range < 0 ? -1 : 1;
        if (m.axis === 'x') m.x = m.x0 + m.p * sgn; else m.y = m.y0 + m.p * sgn;
        m.dx = m.x - ox; m.dy = m.y - oy;
      }
      // losas que se hunden
      for (var k in L.crumbles) {
        var c = L.crumbles[k];
        if (c.state === 'shake') { c.t -= dt; if (c.t <= 0) { c.state = 'gone'; c.t = 2.8; FX.burst(L, c.tx * TS + 16, c.ty * TS + 12, 6, L.P.stone, 120, { grav: 700, life: 0.7, size: 5 }); } }
        else if (c.state === 'gone') { c.t -= dt; if (c.t <= 0 && !TL.overlap(P, { x: c.tx * TS, y: c.ty * TS, w: TS, h: TS })) c.state = 'solid'; }
      }
      // viento en el acantilado
      this.updateWind(dt);
      // compuerta del jefe
      if (L.gate) { L.gate.k = TL.approach(L.gate.k, L.gate.active ? 1 : 0, dt * 3); }
      // protagonista
      if (this.hazardT > 0) {
        this.hazardT -= dt;
        if (this.hazardT <= 0.25 && !this.hazardMoved) { P.x = P.safe.x; P.y = P.safe.y; P.vx = P.vy = 0; P.invuln = 1.0; this.hazardMoved = true; }
        if (this.hazardT <= 0) this.hazardMoved = false;
      } else if (!card) P.update(dt, L, this);
      if (P.dead && P.deathT > 1.8) { this.respawn(); return; }
      // enemigos
      for (i = L.enemies.length - 1; i >= 0; i--) {
        var e = L.enemies[i];
        if (Math.abs(e.cx - P.cx) < W * 1.2 && Math.abs(e.cy - P.cy) < H * 1.4) e.update(dt, L, this);
        if (e.dead) L.enemies.splice(i, 1);
      }
      // jefe
      if (L.boss) {
        var B = L.boss;
        if (B.state === 'dormant' && !P.dead && P.x > L.arenaMin + 120) { L.gate.active = true; B.wake(this); A.play('slam'); }
        if (B.state !== 'dormant' || B.active) B.update(dt, L, this);
      }
      // proyectiles
      for (i = L.projectiles.length - 1; i >= 0; i--) { var p = L.projectiles[i]; p.update(dt, L, this); if (p.dead) L.projectiles.splice(i, 1); }
      // objetos
      this.updateObjects(dt);
      FX.update(L, dt);
      this.ambient(dt);
      this.updateCamera(dt);
      if (this.bossBanner > 0) this.bossBanner -= dt;
    },
    updateWind: function (dt) {
      var L = this.L, P = L.player, z = L.zone;
      if (!z.windUntil || P.x > z.windUntil * TS) { L.windForce = TL.approach(L.windForce, 0, 400 * dt); A.setWind(0); L.wind.phase = 'calm'; return; }
      var w = L.wind; w.t += dt;
      if (w.phase === 'calm' && w.t > 4.2) { w.phase = 'warn'; w.t = 0; }
      else if (w.phase === 'warn' && w.t > 1.1) { w.phase = 'gust'; w.t = 0; A.play('gust'); }
      else if (w.phase === 'gust' && w.t > 2.0) { w.phase = 'calm'; w.t = 0; }
      var target = w.phase === 'gust' ? -150 : 0;
      L.windForce = TL.approach(L.windForce, target, 500 * dt);
      A.setWind(w.phase === 'gust' ? 1 : w.phase === 'warn' ? 0.35 : 0.08);
    },
    updateObjects: function (dt) {
      var L = this.L, P = L.player, S = this.state;
      for (var i = L.objects.length - 1; i >= 0; i--) {
        var o = L.objects[i];
        var near = !P.dead && TL.overlap(P, { x: o.x - 10, y: o.y - 10, w: o.w + 20, h: o.h + 20 });
        o.near = near;
        if (!near) continue;
        if (o.type === 'faro') {
          var fresh = !o.lit;
          if (fresh || I.pressed('up')) {
            o.lit = true; S.faros[o.idx] = true;
            S.checkpoint = { zone: S.zone, x: o.x + o.w / 2 - 10, y: o.y + o.h - 44, kind: 'faro' };
            S.hp = S.maxHp; S.flasks = S.maxFlasks;
            A.play('checkpoint');
            FX.burst(L, o.x + o.w / 2, o.y + 10, 24, 'rgba(255,235,170,0.9)', 160, { life: 0.9, grav: -30 });
            var saved = this.save();
            this.toast((fresh ? 'Faro encendido' : 'Descansas junto al faro') + (saved ? ' · Partida guardada' : ' · (guardado desactivado)'), 2.4);
          } else if (S.checkpoint.kind !== 'faro' || S.checkpoint.zone !== S.zone || Math.abs(S.checkpoint.x - o.x) > 40) {
            S.checkpoint = { zone: S.zone, x: o.x + o.w / 2 - 10, y: o.y + o.h - 44, kind: 'faro' };
          }
        } else if (o.type === 'fragment') {
          S.frags[o.idx] = true;
          if (o.idx === 2) { S.maxHp += 2; S.maxFlasks += 1; }
          S.hp = S.maxHp; S.flasks = S.maxFlasks;
          L.objects.splice(i, 1);
          A.play('fragment'); this.shake(4, 0.4); this.flash('rgba(220,255,245,0.6)', 0.4);
          FX.burst(L, o.x + o.w / 2, o.y + o.h / 2, 30, '#e9c46a', 220, { life: 1 });
          this.fragShown = o.idx;
          this.save();
          this.setMode('fragment'); this.mode = 'fragment';
          P.vx = 0; P.attack = null; P.chargeHeld = false;
          return;
        } else if (o.type === 'heal') {
          var ftxt;
          if (S.flasks < S.maxFlasks) { S.flasks++; ftxt = '+1 frasco de rocío'; }
          else if (S.hp < S.maxHp) { S.hp++; ftxt = '+1 concha de vida'; }
          if (ftxt) L.effects.push({ type: 'text', text: ftxt, x: o.x + o.w / 2, y: o.y - 6, facing: 1, t: 0, dur: 0.9, color: '#bfeee2' });
          else continue;
          A.play('pickup'); FX.burst(L, o.x + o.w / 2, o.y + o.h / 2, 12, 'rgba(160,250,230,0.9)', 120, { life: 0.5 });
          L.objects.splice(i, 1);
        } else if (o.type === 'exit') {
          if (S.zone < TL.Zones.length - 1) { this.startTransition(S.zone + 1); return; }
        }
      }
    },
    ambient: function (dt) {
      var L = this.L, r = TL.settings.reducedFx ? 0.3 : 1, cam = this.cam;
      var pal = L.zone.palette;
      if (pal === 'flats' && Math.random() < 0.25 * r) FX.spawn(L, { x: cam.x + Math.random() * W, y: cam.y + Math.random() * H, vx: 10 + Math.random() * 10, vy: -8, life: 3, size: 2, color: 'rgba(255,250,230,0.6)' });
      if (pal === 'cistern' && Math.random() < 0.3 * r) FX.spawn(L, { x: cam.x + Math.random() * W, y: cam.y + H, vx: (Math.random() - 0.5) * 10, vy: -20 - Math.random() * 20, life: 6, size: 2, color: 'rgba(140,255,225,0.7)' });
      if (pal === 'cliff') {
        var gust = L.wind.phase === 'gust', warn = L.wind.phase === 'warn';
        if (Math.random() < (gust ? 1.4 : warn ? 0.7 : 0.15) * r) FX.spawn(L, { x: cam.x + W + 20, y: cam.y + Math.random() * H, vx: gust ? -900 : -500, vy: 40, life: 1.5, size: 1.2, color: 'rgba(255,255,255,0.55)', type: 'line' });
      }
    },
    snapCamera: function () { this.updateCamera(1, true); },
    updateCamera: function (dt, snap) {
      var L = this.L, P = L.player, c = this.cam;
      var tx = P.cx - W / 2 + P.facing * 70, ty = P.cy - H * 0.56;
      var minX = 0, maxX = L.w * TS - W, minY = 0, maxY = L.h * TS - H;
      if (L.boss && L.boss.active && !L.boss.dead) {
        minX = L.arenaMin - TS - 16; maxX = Math.max(minX, L.arenaMax - W + 16);
        ty = L.boss.floor + 70 - H;
      }
      tx = TL.clamp(tx, minX, Math.max(minX, maxX)); ty = TL.clamp(ty, minY, Math.max(minY, maxY));
      if (snap) { c.x = tx; c.y = ty; return; }
      this.lookX = tx;
      var k = 1 - Math.exp(-dt * 7);
      c.x += (tx - c.x) * k; c.y += (ty - c.y) * (1 - Math.exp(-dt * 5));
    },

    // ---------------- dibujo ----------------
    render: function () {
      var ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
      var m = this.mode;
      if (m === 'title' || m === 'confirm' || ((m === 'controls' || m === 'options') && this.subReturn !== 'pause')) this.drawTitle(ctx);
      else if (m === 'intro') this.drawIntro(ctx);
      else if (m === 'transition') this.drawTransition(ctx);
      else if (m === 'ending') this.drawEnding(ctx);
      else if (m === 'victory') this.drawVictory(ctx);
      else this.drawPlay(ctx);
      if (m === 'controls') this.drawControls(ctx);
      if (m === 'options') this.drawOptions(ctx);
      if (m === 'confirm') this.drawConfirm(ctx);
      if (this.toastT > 0 && m !== 'play' && m !== 'pause') this.drawToast(ctx);
    },
    drawWorld: function (ctx) {
      var L = this.L, c = this.cam, t = this.t, P = L.player, R = TL.Render;
      var sx = 0, sy = 0;
      if (this.shakeT > 0) { // temblor = trauma² con senos superpuestos (suave, sin «estática»)
        var tk = this.shakeT / (this.shakeMax || 1), amp = this.shakeA * tk * tk * 1.6, tt = this.t * 30;
        sx = amp * (Math.sin(tt * 1.7) * 0.6 + Math.sin(tt * 2.9) * 0.4); sy = amp * (Math.sin(tt * 2.3) * 0.6 + Math.sin(tt * 3.7) * 0.4);
      }
      var cx = Math.round(c.x), cy = Math.round(c.y);
      Art.drawBackground(ctx, L.bg, cx, cy, L.h * TS);
      // niebla lejana entre el fondo y el terreno
      ctx.save(); ctx.globalAlpha = 0.25; var fog = R.fog(L.zone.palette), fx = -((cx * 0.35 + t * 5) % fog.width);
      ctx.drawImage(fog, fx, H * 0.45); ctx.drawImage(fog, fx + fog.width, H * 0.45); ctx.restore();
      ctx.save();
      ctx.translate(-cx + sx, -cy + sy);
      var sw = Math.min(W + 4, L.terrain.width - cx), shh = Math.min(H + 4, L.terrain.height - cy);
      if (sw > 0 && shh > 0) ctx.drawImage(L.terrain, Math.max(0, cx), Math.max(0, cy), sw, shh, Math.max(0, cx), Math.max(0, cy), sw, shh);
      var vis = function (x, y) { return x * TS > cx - TS && x * TS < cx + W + TS && y * TS > cy - TS && y * TS < cy + H + TS; };
      var i, s;
      for (i = 0; i < L.props.length; i++) { var pr = L.props[i]; if (pr.x > cx - 60 && pr.x < cx + W + 60) Art.drawProp(ctx, pr, t, L.P); }
      for (i = 0; i < L.spikes.length; i++) { s = L.spikes[i]; if (vis(s[0], s[1])) Art.drawSpikes(ctx, s[0] * TS, s[1] * TS, t); }
      for (i = 0; i < L.crumbleTiles.length; i++) { s = L.crumbleTiles[i]; if (vis(s[0], s[1])) Art.drawCrumble(ctx, s[0] * TS, s[1] * TS, L.crumbles[s[1] * L.w + s[0]], L.P); }
      for (i = 0; i < L.breakTiles.length; i++) { s = L.breakTiles[i]; if (L.g[s[1] * L.w + s[0]] === T.BREAK && vis(s[0], s[1])) Art.drawBreakable(ctx, s[0] * TS, s[1] * TS, t); }
      for (i = 0; i < L.objects.length; i++) {
        var o = L.objects[i];
        if (o.x > cx + W + 100 || o.x + o.w < cx - 100) continue;
        if (o.type === 'faro') Art.drawFaro(ctx, o, t);
        else if (o.type === 'fragment') Art.drawFragment(ctx, o, t);
        else if (o.type === 'heal') Art.drawHeal(ctx, o, t);
        else if (o.type === 'sign') Art.drawSign(ctx, o, t);
        else if (o.type === 'exit') Art.drawExit(ctx, o, t);
      }
      if (L.gate) Art.drawGate(ctx, { x: L.gate.x, y: L.gate.y, w: L.gate.w, h: L.gate.h * L.gate.k });
      for (i = 0; i < L.movers.length; i++) Art.drawMover(ctx, L.movers[i], L.P, t);
      if (L.boss) L.boss.draw(ctx, t, L);
      for (i = 0; i < L.enemies.length; i++) {
        var e = L.enemies[i]; if (e.x > cx + W + 60 || e.x + e.w < cx - 60) continue;
        if (e.onGround) { ctx.fillStyle = 'rgba(10,8,12,0.35)'; ctx.beginPath(); ctx.ellipse(e.cx, e.y + e.h, e.w * 0.6, 3, 0, 0, 7); ctx.fill(); }
        e.draw(ctx, t);
      }
      for (i = 0; i < P.ghosts.length; i++) {
        var gh = P.ghosts[i];
        ctx.globalAlpha = gh.life * 1.6;
        Art.drawPlayer(ctx, { x: gh.x, y: gh.y, w: P.w, h: P.h, facing: gh.facing, rig: gh.rig, ghost: true, invuln: 0, chargeT: 0 }, t);
      }
      ctx.globalAlpha = 1;
      if (!(this.hazardT > 0.1 && this.hazardT < 0.4)) Art.drawPlayer(ctx, P, t);
      for (i = 0; i < L.projectiles.length; i++) L.projectiles[i].draw(ctx, t);
      ctx.restore();
      // agua con reflejo real de la escena
      for (i = 0; i < L.waterSpans.length; i++) {
        var w = L.waterSpans[i];
        if (w.x * TS > cx + W || (w.x + w.n) * TS < cx) continue;
        var wsx = w.x * TS - cx + sx, wsy = w.y * TS + 6 - cy + sy;
        R.reflect(ctx, wsx, wsy, w.n * TS, (L.h - w.y) * TS, t);
        ctx.save(); ctx.translate(-cx + sx, -cy + sy);
        Art.drawWaterSpan(ctx, w.x * TS, w.y * TS, w.n * TS, (L.h - w.y) * TS, t, L.P);
        ctx.restore();
      }
      R.weather(ctx, L, c, t, this.mode === 'play' ? 1 / 60 : 0);
      R.applyLighting(ctx, L, { x: cx - sx, y: cy - sy }, t);
      // partículas y efectos emisivos después de la luz (no se oscurecen)
      ctx.save(); ctx.translate(-cx + sx, -cy + sy);
      FX.draw(ctx, L);
      Art.drawPlayerEmissive(ctx, P, t);
      ctx.restore();
      R.foreground(ctx, L, c);
    },
    drawPlay: function (ctx) {
      this.drawWorld(ctx);
      TL.Render.post(ctx, this.L.zone.palette, TL.settings.reducedFx);
      this.drawHUD(ctx);
      var L = this.L;
      // rótulo de zona
      if (this.mode === 'zonecard' || (this.mode === 'play' && this.modeT < 3.2 && this.prevMode === 'zonecard')) {
        var a = this.mode === 'zonecard' ? Math.min(1, this.modeT * 2) : 1;
        ctx.globalAlpha = a;
        Art.textS(ctx, L.zone.name.toUpperCase(), W / 2, H * 0.36, 32, '#efe6d2', 'center', '', 10);
        ctx.globalAlpha = a * 0.9;
        Art.textS(ctx, '— ' + L.zone.sub + ' —', W / 2, H * 0.36 + 38, 16, Art.GOLD, 'center', 'italic', 2);
        ctx.globalAlpha = 1;
      }
      if (this.flashT > 0 && this.flashC) { ctx.globalAlpha = this.flashT / this.flashMax; ctx.fillStyle = this.flashC; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      var P = L.player;
      var fadeA = this.fade;
      if (P.dead) fadeA = Math.max(fadeA, Math.min(1, (P.deathT - 0.6) / 1.0));
      if (this.hazardT > 0) fadeA = Math.max(fadeA, 1 - Math.abs(this.hazardT - 0.25) / 0.25);
      if (fadeA > 0) { ctx.globalAlpha = fadeA; ctx.fillStyle = '#1a1620'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      if (P.dead && P.deathT > 0.8) { ctx.globalAlpha = Math.min(1, (P.deathT - 0.8) * 2); Art.textS(ctx, 'La marea te arrastra…', W / 2, H / 2, 28, '#efe4c8', 'center', 'italic'); ctx.globalAlpha = 1; }
      if (this.mode === 'pause') this.drawPause(ctx);
      if (this.mode === 'fragment') this.drawFragmentPopup(ctx);
      if (this.subReturn === 'pause' && (this.mode === 'controls' || this.mode === 'options')) { ctx.fillStyle = 'rgba(20,16,26,0.55)'; ctx.fillRect(0, 0, W, H); }
      if (this.toastT > 0) this.drawToast(ctx);
    },
    drawHUD: function (ctx) {
      var S = this.state, L = this.L, P = L.player;
      // franja superior izquierda: vida y frascos
      var hw = 34 + S.maxHp * 21;
      var hg = ctx.createLinearGradient(0, 0, hw + 40, 0); hg.addColorStop(0, 'rgba(10,11,15,0.72)'); hg.addColorStop(1, 'rgba(10,11,15,0)');
      ctx.fillStyle = hg; ctx.fillRect(0, 8, hw + 40, 58);
      ctx.strokeStyle = 'rgba(207,174,106,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(14, 43.5); ctx.lineTo(hw, 43.5); ctx.stroke();
      // las conchas laten al cambiar la vida (respuesta visible en < 100 ms)
      if (this.hudHp !== S.hp) { this.hudPop = 0.22; this.hudHp = S.hp; }
      this.hudPop = Math.max(0, (this.hudPop || 0) - 1 / 60);
      var pop = 1 + Math.sin((this.hudPop / 0.22) * Math.PI) * 0.22;
      for (var i = 0; i < S.maxHp; i++) { ctx.save(); ctx.translate(28 + i * 21, 27); ctx.scale(pop, pop); Art.shell(ctx, 0, 0, i < S.hp); ctx.restore(); }
      for (i = 0; i < S.maxFlasks; i++) Art.flask(ctx, 26 + i * 17, 56, i < S.flasks);
      // franja superior derecha: agujas y zona
      var rg = ctx.createLinearGradient(W, 0, W - 220, 0); rg.addColorStop(0, 'rgba(10,11,15,0.72)'); rg.addColorStop(1, 'rgba(10,11,15,0)');
      ctx.fillStyle = rg; ctx.fillRect(W - 220, 8, 220, 62);
      for (i = 0; i < 3; i++) Art.compassPiece(ctx, W - 92 + i * 28, 28, i, S.frags[i]);
      ctx.strokeStyle = 'rgba(207,174,106,0.45)'; ctx.beginPath(); ctx.moveTo(W - 150, 46.5); ctx.lineTo(W - 14, 46.5); ctx.stroke();
      Art.textS(ctx, L.zone.name.toUpperCase(), W - 14, 58, 11, Art.UIC, 'right', '', 2);
      if (A.settings.muted) Art.textS(ctx, 'Sonido silenciado (M)', W - 14, 76, 12, Art.UIC, 'right', 'italic');
      if (P.chargeHeld && P.chargeT > 0.2) {
        var k = Math.min(1, P.chargeT / P.chargeNeed);
        ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(16, 70, 86, 3);
        ctx.fillStyle = k >= 1 ? '#c8fff0' : '#6fc8b8'; ctx.fillRect(16, 70, 86 * k, 3);
      }
      for (i = 0; i < L.objects.length; i++) {
        var o = L.objects[i];
        if (o.type === 'sign' && o.near) this.drawTextBox(ctx, o.text);
        if (o.type === 'faro' && o.near && o.lit) Art.textS(ctx, '↑  Descansar', o.x + o.w / 2 - this.cam.x, o.y - 24 - this.cam.y, 13, Art.UIC, 'center', '', 1);
      }
      var B = L.boss;
      if (B && B.active && !B.dead) {
        var bw = 440, bx = (W - bw) / 2, by = 46;
        Art.textS(ctx, B.name + (B.phase > 1 ? '   ' + ['I', 'II', 'III'][B.phase - 1] : ''), W / 2, by - 16, 13, Art.UIC, 'center', '', 4);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(bx, by - 2, bw, 8);
        var bgr = ctx.createLinearGradient(0, by - 2, 0, by + 6); bgr.addColorStop(0, '#d8b56a'); bgr.addColorStop(1, '#7a5a2c');
        // rastro de daño: la barra pálida baja con retraso, la dorada al instante
        var hk = B.hp / B.maxHp; this.bossGhost = Math.max(hk, Math.min(this.bossGhost == null ? 1 : this.bossGhost, 1) - (this.bossGhost > hk ? 0.4 / 60 : 0));
        ctx.fillStyle = 'rgba(240,220,190,0.55)'; ctx.fillRect(bx, by - 2, bw * this.bossGhost, 8);
        ctx.fillStyle = bgr; ctx.fillRect(bx, by - 2, bw * hk, 8);
        ctx.strokeStyle = 'rgba(207,174,106,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(bx - 0.5, by - 2.5, bw + 1, 9);
        ctx.beginPath(); ctx.moveTo(bx + bw / 3, by - 4); ctx.lineTo(bx + bw / 3, by + 8); ctx.moveTo(bx + bw * 2 / 3, by - 4); ctx.lineTo(bx + bw * 2 / 3, by + 8); ctx.stroke();
      }
      if (this.bossBanner > 0 && B) {
        ctx.globalAlpha = Math.min(1, this.bossBanner);
        Art.textS(ctx, B.name, W / 2, H * 0.3, 34, Art.UIC, 'center', '', 8);
        Art.textS(ctx, 'guardiana de la marea hueca', W / 2, H * 0.3 + 36, 16, Art.GOLD, 'center', 'italic', 2);
        ctx.globalAlpha = 1;
      }
    },
    drawTextBox: function (ctx, text) {
      var lines = Art.wrap(ctx, text, 640, 17), h = 30 + lines.length * 24;
      Art.panel(ctx, (W - 700) / 2, H - h - 20, 700, h);
      for (var i = 0; i < lines.length; i++) Art.text(ctx, lines[i], W / 2, H - h - 20 + 27 + i * 24, 17, Art.INK, 'center');
    },
    drawToast: function (ctx) {
      ctx.globalAlpha = Math.min(1, this.toastT * 3);
      ctx.font = 'italic 18px ' + Art.FONT;
      var w = ctx.measureText(this.toastMsg).width + 50;
      var ty = this.L && this.L.boss && this.L.boss.active && this.mode !== 'title' ? 100 : 84;
      Art.panel(ctx, (W - w) / 2, ty, w, 40, 0.9);
      Art.text(ctx, this.toastMsg, W / 2, ty + 20, 18, Art.INK, 'center', 'italic');
      ctx.globalAlpha = 1;
    },
    drawMenu: function (ctx, items, x, y, w) {
      this.menuRects = [];
      for (var i = 0; i < items.length; i++) {
        var yy = y + i * 40, sel = i === this.menuIdx;
        this.menuRects.push({ x: x - w / 2, y: yy - 18, w: w, h: 36 });
        if (sel) {
          var g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
          g.addColorStop(0, 'rgba(207,174,106,0)'); g.addColorStop(0.5, 'rgba(207,174,106,0.16)'); g.addColorStop(1, 'rgba(207,174,106,0)');
          ctx.fillStyle = g; ctx.fillRect(x - w / 2, yy - 15, w, 30);
          ctx.strokeStyle = 'rgba(207,174,106,0.6)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x - w * 0.3, yy + 14.5); ctx.lineTo(x + w * 0.3, yy + 14.5); ctx.stroke();
          ctx.fillStyle = Art.GOLD; ctx.beginPath(); ctx.moveTo(x - w * 0.42, yy - 3.5); ctx.lineTo(x - w * 0.42 + 3.5, yy); ctx.lineTo(x - w * 0.42, yy + 3.5); ctx.lineTo(x - w * 0.42 - 3.5, yy); ctx.fill();
        }
        Art.text(ctx, items[i][0], x, yy, sel ? 19 : 18, sel ? Art.GOLD : 'rgba(230,220,198,0.78)', 'center', '', 1);
      }
    },
    drawSeaScene: function (ctx, t, lit) {
      var r = TL.rng(5);
      var g = ctx.createLinearGradient(0, 0, 0, H);
      if (lit) { g.addColorStop(0, '#0d1222'); g.addColorStop(0.55, '#26324c'); g.addColorStop(1, '#3a4a62'); }
      else { g.addColorStop(0, '#1d1e30'); g.addColorStop(0.55, '#5a4458'); g.addColorStop(1, '#b07a62'); }
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      if (!lit) { ctx.globalCompositeOperation = 'lighter'; Art.glow(ctx, 230, 330, 320, '#ff9a6a', 0.3); ctx.globalCompositeOperation = 'source-over'; }
      else { for (var st = 0; st < 60; st++) { ctx.fillStyle = 'rgba(230,235,255,' + (0.2 + r() * 0.5) + ')'; ctx.fillRect(r() * W, r() * 280, 1, 1); } }
      ctx.save(); if (TL.gfx() === 2) ctx.filter = 'blur(10px)';
      for (var i = 0; i < 9; i++) { var bx = r() * W; Art.blob(ctx, (bx + t * 5) % (W + 300) - 150, 50 + r() * 200, 120 + r() * 120, 14 + r() * 10, lit ? '#3a4766' : (i % 2 ? '#c4846e' : '#3c3550'), 0.4, r); }
      ctx.restore();
      // mar
      var sg = ctx.createLinearGradient(0, 330, 0, H); sg.addColorStop(0, lit ? '#1f2c44' : '#4c4f66'); sg.addColorStop(1, lit ? '#0c121e' : '#1c1d2c');
      ctx.fillStyle = sg; ctx.fillRect(0, 330, W, H - 330);
      ctx.strokeStyle = lit ? 'rgba(200,215,255,0.3)' : 'rgba(255,200,160,0.35)'; ctx.lineWidth = 1;
      for (i = 0; i < 90; i++) { var sy = 334 + Math.pow(r(), 1.7) * 200, sx = (r() * W + t * (6 + (sy - 330) * 0.08)) % W; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 6 + (sy - 330) * 0.15, sy); ctx.stroke(); }
      // acantilado y faro
      ctx.fillStyle = '#121019';
      ctx.beginPath(); ctx.moveTo(620, H); ctx.lineTo(668, 320); ctx.lineTo(710, 290); ctx.lineTo(760, 252); ctx.lineTo(840, 258); ctx.lineTo(900, 246); ctx.lineTo(960, 250); ctx.lineTo(960, H); ctx.fill();
      ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,0.05)'; for (var y = 260; y < H; y += 6) { ctx.beginPath(); ctx.moveTo(620, y); ctx.lineTo(960, y + Math.sin(y) * 4); ctx.stroke(); } ctx.restore();
      var tg = ctx.createLinearGradient(792, 0, 832, 0); tg.addColorStop(0, lit ? '#9a96a6' : '#8a7f86'); tg.addColorStop(1, '#2a2632');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(792, 258); ctx.lineTo(801, 150); ctx.lineTo(823, 150); ctx.lineTo(832, 258); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(40,60,64,0.8)'; ctx.fillRect(797, 190, 31, 12);
      ctx.fillStyle = '#25232b'; ctx.fillRect(796, 145, 32, 5); ctx.fillRect(803, 126, 18, 19);
      ctx.beginPath(); ctx.moveTo(800, 126); ctx.lineTo(812, 113); ctx.lineTo(824, 126); ctx.fill();
      ctx.fillStyle = lit ? '#ffe6a8' : '#3a3a40'; ctx.fillRect(806, 129, 12, 13);
      if (lit) {
        ctx.globalCompositeOperation = 'lighter';
        var a = Math.PI + Math.sin(t * 0.5) * 0.8;
        var bg = ctx.createLinearGradient(812, 136, 812 + Math.cos(a) * 800, 136 + Math.sin(a) * 800);
        bg.addColorStop(0, 'rgba(255,230,170,0.4)'); bg.addColorStop(1, 'rgba(255,230,170,0)');
        ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(812, 136); ctx.lineTo(812 + Math.cos(a - 0.07) * 900, 136 + Math.sin(a - 0.07) * 900); ctx.lineTo(812 + Math.cos(a + 0.07) * 900, 136 + Math.sin(a + 0.07) * 900); ctx.fill();
        Art.glow(ctx, 812, 136, 90, '#ffe0a0', 0.6);
        ctx.globalCompositeOperation = 'source-over';
      }
      // barcos con farolillos
      for (i = 0; i < 4; i++) {
        var bx2 = lit ? 120 + i * 130 + Math.min(1, t / 8) * 30 * (i + 1) : 90 + i * 150, by2 = 345 + i * 18, s = 0.8 + i * 0.15;
        ctx.fillStyle = '#0e0d14'; ctx.beginPath(); ctx.moveTo(bx2 - 16 * s, by2); ctx.lineTo(bx2 + 16 * s, by2); ctx.lineTo(bx2 + 10 * s, by2 + 5 * s); ctx.lineTo(bx2 - 10 * s, by2 + 5 * s); ctx.fill();
        ctx.fillRect(bx2 - 0.8, by2 - 26 * s, 1.6, 26 * s); ctx.beginPath(); ctx.moveTo(bx2 + 1, by2 - 24 * s); ctx.lineTo(bx2 + 14 * s, by2 - 5 * s); ctx.lineTo(bx2 + 1, by2 - 5 * s); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; Art.glow(ctx, bx2 - 7 * s, by2 - 4, 8, '#ffcf80', 0.8); ctx.globalCompositeOperation = 'source-over';
      }
      // bruma baja
      var fog = TL.Render.fog(lit ? 'cistern' : 'cliff');
      ctx.save(); ctx.globalAlpha = 0.25; ctx.drawImage(fog, -((t * 10) % fog.width), H - 200); ctx.drawImage(fog, -((t * 10) % fog.width) + fog.width, H - 200); ctx.restore();
    },
    drawTitle: function (ctx) {
      var t = this.t;
      this.drawSeaScene(ctx, t, false);
      TL.Render.post(ctx, 'cliff', TL.settings.reducedFx);
      var tx = W * 0.36;
      Art.textS(ctx, 'TIDELIGHT', tx, 112, 64, '#efe6d2', 'center', '', 14);
      ctx.strokeStyle = 'rgba(207,174,106,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tx - 200, 158.5); ctx.lineTo(tx - 20, 158.5); ctx.moveTo(tx + 20, 158.5); ctx.lineTo(tx + 200, 158.5); ctx.stroke();
      ctx.fillStyle = Art.GOLD; ctx.beginPath(); ctx.moveTo(tx, 153); ctx.lineTo(tx + 5, 158.5); ctx.lineTo(tx, 164); ctx.lineTo(tx - 5, 158.5); ctx.fill();
      Art.textS(ctx, 'La cartógrafa de la marea', tx, 184, 18, Art.GOLD, 'center', 'italic', 3);
      if (this.mode !== 'title') return;
      var items = this.titleItems();
      this.drawMenu(ctx, items, tx, 252, 320);
      Art.textS(ctx, '↑/↓ elegir  ·  ENTER confirmar  ·  ratón  ·  M silenciar', tx, 252 + items.length * 40 + 14, 12, 'rgba(230,220,198,0.6)', 'center', 'italic', 1);
      if (TL.settings.best) Art.textS(ctx, 'Mejor tiempo: ' + fmtTime(TL.settings.best), W - 16, H - 16, 12, 'rgba(230,220,198,0.7)', 'right', 'italic');
      Art.textS(ctx, 'v2.0 · prototipo de investigación', 16, H - 16, 11, 'rgba(230,220,198,0.5)', 'left', 'italic', 1);
    },
    drawControls: function (ctx) {
      ctx.fillStyle = 'rgba(20,16,26,0.5)'; ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, 140, 34, 680, 472);
      Art.text(ctx, 'Controles', W / 2, 66, 28, Art.INK, 'center', 'bold');
      for (var i = 0; i < CONTROLS.length; i++) {
        Art.text(ctx, CONTROLS[i][0], 180, 106 + i * 28, 16, Art.INK, 'left');
        Art.text(ctx, CONTROLS[i][1], 780, 106 + i * 28, 16, '#1d3f3c', 'right', 'bold');
      }
      Art.text(ctx, 'ENTER / ESC para volver', W / 2, 482, 14, Art.INK, 'center', 'italic');
    },
    drawOptions: function (ctx) {
      ctx.fillStyle = 'rgba(20,16,26,0.5)'; ctx.fillRect(0, 0, W, H);
      var items = this.optionItems();
      Art.panel(ctx, W / 2 - 250, 90, 500, 90 + items.length * 40);
      Art.text(ctx, 'Opciones', W / 2, 122, 28, Art.INK, 'center', 'bold');
      this.drawMenu(ctx, items, W / 2, 168, 440);
      Art.text(ctx, 'ENTER o ←/→ para cambiar', W / 2, 150 + items.length * 40 + 26, 13, Art.INK, 'center', 'italic');
    },
    drawConfirm: function (ctx) {
      ctx.fillStyle = 'rgba(20,16,26,0.55)'; ctx.fillRect(0, 0, W, H);
      Art.panel(ctx, W / 2 - 240, 170, 480, 200);
      Art.text(ctx, '¿Borrar el progreso guardado?', W / 2, 210, 22, Art.INK, 'center', 'bold');
      Art.text(ctx, 'Esta acción no se puede deshacer.', W / 2, 240, 15, Art.INK, 'center', 'italic');
      this.drawMenu(ctx, [['Sí, borrar', 'y'], ['No, volver', 'n']], W / 2, 290, 300);
    },
    drawPause: function (ctx) {
      ctx.fillStyle = 'rgba(20,16,26,0.55)'; ctx.fillRect(0, 0, W, H);
      var items = this.pauseItems();
      Art.panel(ctx, W / 2 - 230, 110, 460, 110 + items.length * 40);
      Art.text(ctx, 'Pausa', W / 2, 146, 30, Art.INK, 'center', 'bold');
      var S = this.state;
      Art.text(ctx, 'Tiempo ' + fmtTime(S.time) + ' · Caídas ' + S.deaths + ' · Agujas ' + S.frags.filter(Boolean).length + '/3', W / 2, 176, 14, Art.INK, 'center', 'italic');
      this.drawMenu(ctx, items, W / 2, 214, 420);
    },
    drawFragmentPopup: function (ctx) {
      var k = Math.min(1, this.modeT * 2), f = FRAG_INFO[this.fragShown];
      ctx.fillStyle = 'rgba(20,16,26,' + 0.6 * k + ')'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = k;
      Art.panel(ctx, W / 2 - 280, 140, 560, 250);
      Art.drawFragment(ctx, { x: W / 2 - 13, y: 165, w: 26, h: 30, idx: this.fragShown }, this.t);
      Art.text(ctx, 'Has encontrado: ' + f.name, W / 2, 235, 24, Art.INK, 'center', 'bold');
      var lines = Art.wrap(ctx, f.desc, 460, 17);
      for (var i = 0; i < lines.length; i++) Art.text(ctx, lines[i], W / 2, 275 + i * 24, 17, Art.INK, 'center');
      Art.text(ctx, 'Agujas de la brújula: ' + this.state.frags.filter(Boolean).length + ' / 3', W / 2, 345, 15, '#1d3f3c', 'center', 'italic');
      if (this.modeT > 0.8) Art.text(ctx, 'ENTER para continuar', W / 2, 372, 13, Art.INK, 'center', 'italic');
      ctx.globalAlpha = 1;
    },
    drawIntro: function (ctx) {
      var t = this.t, idx = Math.min(this.introIdx, INTRO.length - 1);
      this.drawSeaScene(ctx, t, false);
      ctx.fillStyle = 'rgba(20,16,26,0.35)'; ctx.fillRect(0, 0, W, H);
      // viñeta ilustrada por diapositiva
      ctx.save(); ctx.translate(W / 2, 170);
      if (idx === 0 || idx === 3) { // mapa
        Art.parchment(ctx, -150, -90, 300, 170);
        ctx.strokeStyle = Art.INK; ctx.lineWidth = 1.5;
        var r = TL.rng(8);
        [[-80, -20, 40], [0, 20, 30], [80, -30, 34]].forEach(function (q) { Art.blob(ctx, q[0], q[1], q[2], q[2] * 0.6, '#8f9478', 0.5, r); });
        ctx.setLineDash([5, 5]); ctx.beginPath(); ctx.moveTo(-80, -20); ctx.quadraticCurveTo(-40, 40, 0, 20); ctx.quadraticCurveTo(40, 0, 80, -30); ctx.stroke(); ctx.setLineDash([]);
        if (idx === 3) Art.drawPlayer(ctx, { x: -10 - 90, y: -44 + 20, w: 20, h: 44, facing: 1, onGround: true, vx: 0, invuln: 0, chargeT: 0 }, t);
      } else if (idx === 1) { // brújula rota
        for (var i = 0; i < 3; i++) Art.compassPiece(ctx, Math.cos(i * 2.1 + t * 0.3) * 50, Math.sin(i * 2.1 + t * 0.3) * 50, i, true);
        ctx.strokeStyle = 'rgba(239,228,200,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 80, 0, 7); ctx.stroke();
      } else { // barcos perdidos
        ctx.fillStyle = 'rgba(239,228,200,0.25)'; ctx.beginPath(); ctx.arc(0, 0, 90, 0, 7); ctx.fill();
      }
      ctx.restore();
      var lines = Art.wrap(ctx, INTRO[idx], 680, 22);
      Art.panel(ctx, W / 2 - 380, 320, 760, 50 + lines.length * 32, 0.92);
      var a = Math.min(1, this.modeT * 1.5);
      ctx.globalAlpha = a;
      for (i = 0; i < lines.length; i++) Art.text(ctx, lines[i], W / 2, 350 + i * 32, 22, Art.INK, 'center');
      ctx.globalAlpha = 1;
      Art.textS(ctx, (idx + 1) + ' / ' + INTRO.length + '   ·   ENTER continuar   ·   ESC saltar', W / 2, H - 24, 14, '#fbf3df', 'center', 'italic');
      Art.drawOverlay(ctx, TL.settings.reducedFx);
    },
    drawTransition: function (ctx) {
      var t = this.modeT, D = Art.DARK;
      ctx.fillStyle = '#0c0b10'; ctx.fillRect(0, 0, W, H);
      Art.parchment(ctx, 80, 50, W - 160, H - 100);
      var pts = [[230, 340], [480, 255], [730, 190]], r = TL.rng(21);
      var names = TL.Zones.map(function (z) { return z.name; });
      // líneas de rumbo de carta náutica
      ctx.strokeStyle = 'rgba(70,50,30,0.18)'; ctx.lineWidth = 0.7;
      for (var a = 0; a < 16; a++) { var an = a / 16 * Math.PI * 2; ctx.beginPath(); ctx.moveTo(480, 270); ctx.lineTo(480 + Math.cos(an) * 600, 270 + Math.sin(an) * 600); ctx.stroke(); }
      for (var i = 0; i < 3; i++) {
        Art.blob(ctx, pts[i][0], pts[i][1], 72, 40, ['#9a9070', '#6f8478', '#7d7180'][i], 0.55, r);
        ctx.strokeStyle = 'rgba(50,35,20,0.6)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.ellipse(pts[i][0], pts[i][1], 66, 36, 0, 0, 7); ctx.stroke();
        Art.text(ctx, names[i], pts[i][0], pts[i][1] + 58, 15, D, 'center', 'italic', 1);
      }
      var A0 = pts[this.transFrom], B0 = pts[this.transTo], k = Math.min(1, t / 2.4);
      var mx = (A0[0] + B0[0]) / 2, my = Math.min(A0[1], B0[1]) - 60;
      ctx.strokeStyle = 'rgba(90,30,25,0.85)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(A0[0], A0[1]);
      for (var s = 0; s <= k; s += 0.02) ctx.lineTo((1 - s) * (1 - s) * A0[0] + 2 * (1 - s) * s * mx + s * s * B0[0], (1 - s) * (1 - s) * A0[1] + 2 * (1 - s) * s * my + s * s * B0[1]);
      ctx.stroke(); ctx.setLineDash([]);
      var px = (1 - k) * (1 - k) * A0[0] + 2 * (1 - k) * k * mx + k * k * B0[0], py = (1 - k) * (1 - k) * A0[1] + 2 * (1 - k) * k * my + k * k * B0[1];
      Art.compassPiece(ctx, px, py, 0, true);
      ctx.save(); ctx.translate(175, 140); ctx.strokeStyle = 'rgba(50,35,20,0.75)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.stroke();
      for (i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, i % 4 === 3 ? -44 : i % 2 ? -26 : -34); ctx.stroke(); }
      ctx.restore();
      Art.text(ctx, 'N', 175, 86, 12, D, 'center', '');
      Art.text(ctx, 'Rumbo a ' + names[this.transTo], W / 2, 100, 24, D, 'center', '', 2);
      Art.text(ctx, 'Agujas reunidas: ' + this.state.frags.filter(Boolean).length + ' / 3', W / 2, 128, 14, '#5a3a28', 'center', 'italic', 1);
      Art.drawOverlay(ctx, TL.settings.reducedFx);
    },
    drawEnding: function (ctx) {
      var t = this.modeT;
      this.drawSeaScene(ctx, t, true);
      Art.drawOverlay(ctx, TL.settings.reducedFx);
      var lines = ['La brújula de luz vuelve a girar.', 'Desde la cima, el haz de Velaluz barre la bruma,', 'y uno a uno, los barcos perdidos encuentran el camino a casa.', 'Nerea añade la última línea a su mapa: aquí, por fin, hay luz.'];
      for (var i = 0; i < lines.length; i++) {
        ctx.globalAlpha = TL.clamp((t - 0.8 - i * 1.4) / 1, 0, 1);
        Art.textS(ctx, lines[i], 340, 120 + i * 40, 22, '#fbf3df', 'center', 'italic');
      }
      ctx.globalAlpha = 1;
      if (t < 1) { ctx.globalAlpha = 1 - t; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    },
    drawVictory: function (ctx) {
      this.drawSeaScene(ctx, this.t, true);
      Art.drawOverlay(ctx, TL.settings.reducedFx);
      Art.panel(ctx, W / 2 - 260, 70, 520, 400);
      Art.text(ctx, 'El faro brilla de nuevo', W / 2, 110, 30, Art.INK, 'center', 'bold');
      var S = this.state, st = this.stats;
      var rows = [
        ['Tiempo de partida', fmtTime(st.finalTime || S.time)],
        ['Caídas', String(S.deaths)],
        ['Criaturas calmadas', String(st.kills)],
        ['Frascos usados', String(st.heals)],
        ['Agujas de la brújula', S.frags.filter(Boolean).length + ' / 3'],
        ['Faros encendidos', S.faros.filter(Boolean).length + ' / 3']
      ];
      for (var i = 0; i < rows.length; i++) {
        Art.text(ctx, rows[i][0], W / 2 - 200, 160 + i * 30, 17, Art.INK, 'left');
        Art.text(ctx, rows[i][1], W / 2 + 200, 160 + i * 30, 17, '#1d3f3c', 'right', 'bold');
      }
      this.drawMenu(ctx, [['Nueva partida', 'new'], ['Menú principal', 'menu']], W / 2, 375, 300);
      Art.text(ctx, 'Gracias por jugar', W / 2, 452, 14, Art.INK, 'center', 'italic');
    }
  };

  function fmtTime(s) { s = Math.floor(s || 0); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  TL.fmtTime = fmtTime;
  // temporizadores deterministas (avanzan con el paso fijo del juego)
  function setTimeoutSafe(fn, sec) { G.timers.push({ fn: fn, t: sec }); }
  function runTimers(g, dt) {
    for (var i = g.timers.length - 1; i >= 0; i--) { var tm = g.timers[i]; tm.t -= dt; if (tm.t <= 0) { g.timers.splice(i, 1); tm.fn(); } }
  }

  // ---------------- bucle principal ----------------
  TL.start = function () {
    var canvas = document.getElementById('game');
    I.init(canvas);
    G.init(canvas);
    var params = new URLSearchParams(location.search);
    TL.testMode = params.has('test') || params.has('shot');
    if (params.has('test') && TL.Tests) { TL.Tests.run(); return; }
    if (params.has('shot') && TL.Tests) { TL.Tests.shot(params.get('shot')); return; }
    var last = performance.now(), acc = 0, STEP = 1 / 60;
    TL.perf = { frames: 0, worst: 0, sum: 0 };
    // calidad automática: mide los FPS reales en partida por ventanas de 2 s
    var aw = { t: 0, n: 0, skip: 1 };
    function autoQuality(dt) {
      if (TL.settings.quality !== 'auto' || TL.gfxAuto === 0 || G.mode !== 'play' || document.hidden) { aw.t = 0; aw.n = 0; aw.skip = 1; return; }
      if (aw.skip > 0) { aw.skip -= dt; return; } // ignora el primer segundo (carga, cachés)
      aw.t += dt; aw.n++;
      if (aw.t >= 2) {
        var fps = aw.n / aw.t; aw.t = 0; aw.n = 0;
        if (fps < 50) { TL.gfxAuto--; aw.skip = 1; G.toast('Calidad gráfica: ' + ['baja', 'media'][TL.gfxAuto] + ' (automática)', 1.8); }
      }
    }
    function frame(now) {
      var dt = Math.min(0.1, (now - last) / 1000); last = now;
      autoQuality(dt);
      acc += dt;
      var n = 0;
      while (acc >= STEP && n < 5) { I.update(); G.step(STEP); acc -= STEP; n++; }
      if (n === 5) acc = 0;
      var t0 = performance.now();
      G.render();
      var ft = performance.now() - t0;
      TL.perf.frames++; TL.perf.sum += ft; if (ft > TL.perf.worst) TL.perf.worst = ft;
      if (dt > 0) TL.perf.fps = TL.perf.fps ? TL.perf.fps * 0.95 + (1 / dt) * 0.05 : 1 / dt;
      if (TL.settings.showFps) {
        var c = G.ctx; c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(W / 2 - 95, H - 26, 190, 20);
        c.fillStyle = '#e8ffe8'; c.font = '12px Consolas, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(Math.round(TL.perf.fps) + ' FPS · ' + ft.toFixed(1) + ' ms · ' + ['baja', 'media', 'alta'][TL.gfx()], W / 2, H - 16);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };
})();
