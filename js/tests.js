'use strict';
// TIDELIGHT — pruebas automatizadas (?test=1) y escenas para capturas (?shot=nombre)
// Estas pruebas simulan pulsaciones de forma programática; NO sustituyen una partida humana.
(function () {
  var G = TL.G, I = TL.Input, TS = TL.TS, T = TL.T, A = TL.Audio;
  var DT = 1 / 60;
  var SAVE_KEY = 'tidelight_save_v1';

  function frames(sec, inputs) {
    var n = Math.round(sec / DT);
    for (var i = 0; i < n; i++) { I.virtual = Object.assign({}, inputs || {}); I.update(); G.step(DT); }
    I.virtual = {};
  }
  function tap(action, extra) { var o = Object.assign({}, extra || {}); o[action] = true; frames(DT, o); frames(DT, extra || {}); }
  function place(tx, tyStand) { var P = G.L.player; P.onMover = null; P.x = tx * TS + 6; P.y = (tyStand + 1) * TS - P.h; P.vx = P.vy = 0; P.onGround = false; frames(0.1); }
  function findObj(type, idx) { return G.L.objects.filter(function (o) { return o.type === type && (idx == null || o.idx === idx); })[0]; }
  function clearEnemies() { G.L.enemies = []; G.L.projectiles = []; }
  function freshPlay(zone) {
    G.state = G.newRunState(); G.stats = G.newStats();
    G.loadZone(zone, false); G.setMode('play'); G.hazardT = 0; G.hitstopT = 0; G.fade = 0;
    frames(0.2);
  }

  var results = [];
  function test(name, fn) {
    var t0 = performance.now(), r;
    try { r = fn(); if (r === undefined) r = true; }
    catch (e) { r = { ok: false, detail: 'EXCEPCIÓN: ' + e.message + ' ' + (e.stack || '').split('\n')[1] }; }
    if (typeof r === 'boolean') r = { ok: r };
    r.name = name; r.ms = Math.round(performance.now() - t0);
    results.push(r);
  }

  // ------------------------------------------------------------------
  // Bot de alcanzabilidad: búsqueda en anchura sobre "macro-acciones"
  // (caminar, saltar con distintas duraciones, impulso, doble salto)
  // usando la MISMA física del jugador. Enemigos y viento se ignoran;
  // las plataformas móviles se aproximan como plataformas fijas en su recorrido.
  // ------------------------------------------------------------------
  function reach(zi, frags, fromObj, targetFn, removeBreak) {
    var savedState = G.state, savedL = G.L;
    G.state = G.newRunState(); G.state.frags = frags.slice();
    var L = G.loadZone(zi, false);
    clearEnemies(); L.boss = null;
    if (L.gate) L.gate.active = false;
    // aproximar plataformas móviles
    L.movers.forEach(function (m) {
      var ty0 = Math.floor(m.y0 / TS), tx0 = Math.floor(m.x0 / TS), len = m.w / TS, R = Math.round(m.range / TS);
      for (var s = 0; s <= Math.abs(R); s++) {
        for (var k = 0; k < len; k++) {
          var x = m.axis === 'x' ? tx0 + s * Math.sign(R) + k : tx0 + k, y = m.axis === 'y' ? ty0 + s * Math.sign(R) : ty0;
          if (L.g[y * L.w + x] === T.EMPTY) L.g[y * L.w + x] = T.ONEWAY;
        }
      }
    });
    L.movers = [];
    if (removeBreak) for (var i = 0; i < L.g.length; i++) if (L.g[i] === T.BREAK) L.g[i] = T.EMPTY;
    var fakeG = {
      state: G.state, stats: G.newStats(), cinematic: false, hazardHit: false,
      toast: function () { }, hitstop: function () { }, shake: function () { }, flash: function () { },
      hazard: function () { this.hazardHit = true; }, playerDie: function () { }
    };
    var start = fromObj ? { x: fromObj.x + fromObj.w / 2 - 10, y: fromObj.y + fromObj.h - 44 } : L.start;
    var P = new TL.Player(start.x, start.y);
    L.player = P;
    // asentar al jugador
    I.virtual = {};
    for (i = 0; i < 30; i++) { I.update(); P.update(DT, L, fakeG); }
    var key = function (p) { return Math.round(p.x / 24) + ',' + Math.round(p.y / 16); };
    var seen = {}, queue = [{ x: P.x, y: P.y }], found = null, sims = 0;
    seen[key(P)] = true;
    var macros = [];
    [-1, 1].forEach(function (d) {
      macros.push({ d: d, walk: 0.12 });
      macros.push({ d: d, walk: 0.5 });
      [0.06, 0.15, 0.3, 0.6].forEach(function (jh) {
        macros.push({ d: d, jh: jh });
        macros.push({ d: d, jh: jh, dash: 0.3 });
        if (frags[0]) { macros.push({ d: d, jh: jh, dj: 0.35 }); macros.push({ d: d, jh: jh, dj: 0.35, dash: 0.55 }); macros.push({ d: d, jh: jh, dj: 0.2 }); }
      });
      macros.push({ d: d, jh: 0.6, run: true });
      macros.push({ d: 0, jh: 0.6 });
      if (frags[0]) macros.push({ d: 0, jh: 0.6, dj: 0.3 });
    });
    var budget = 40000;
    while (queue.length && !found && sims < budget) {
      var n = queue.shift();
      for (var m = 0; m < macros.length && !found; m++) {
        var mc = macros[m];
        sims++;
        P = new TL.Player(n.x, n.y); P.onGround = true; P.facing = mc.d || 1; L.player = P;
        if (mc.run) P.vx = mc.d * TL.PC.RUN;
        fakeG.hazardHit = false;
        var t = 0, left = false, ok = false;
        I.virtual = {}; I.update(); I.update();
        while (t < 2.6) {
          var v = {};
          if (mc.d > 0) v.right = true; else if (mc.d < 0) v.left = true;
          if (mc.walk != null) { if (t > mc.walk) v = {}; }
          if (mc.jh != null && t < mc.jh) v.jump = true;
          if (mc.dj != null && t >= mc.dj && t < mc.dj + 0.3) v.jump = true;
          if (mc.dash != null && t >= mc.dash && t < mc.dash + DT * 1.5) v.dash = true;
          I.virtual = v; I.update();
          P.update(DT, L, fakeG);
          t += DT;
          if (fakeG.hazardHit) break;
          if (!P.onGround) left = true;
          if (targetFn(P, L)) { found = { x: P.x, y: P.y }; break; }
          if (P.onGround && (left || mc.walk != null) && t > (mc.walk || 0) + 0.05 && Math.abs(P.vx) < 1) { ok = true; break; }
          if (P.onGround && left && t > 0.1) { ok = true; break; }
        }
        if (found) break;
        if (ok && !fakeG.hazardHit) {
          var k2 = key(P);
          if (!seen[k2]) { seen[k2] = true; queue.push({ x: P.x, y: P.y }); }
        }
      }
    }
    I.virtual = {};
    var maxTx = 0; Object.keys(seen).forEach(function (k) { maxTx = Math.max(maxTx, +k.split(',')[0] * 24 / TS); });
    var res = { found: !!found, nodes: Object.keys(seen).length, sims: sims, maxTile: Math.round(maxTx) };
    G.state = savedState; G.L = savedL;
    return res;
  }
  function nearObj(type, idx) {
    return function (P, L) {
      var o = L.objects.filter(function (o) { return o.type === type && (idx == null || o.idx === idx); })[0];
      return o && TL.overlap(P, { x: o.x - 8, y: o.y - 8, w: o.w + 16, h: o.h + 16 });
    };
  }

  TL.Tests = {
    run: function () {
      var out = document.getElementById('results');
      var backup = null; try { backup = localStorage.getItem(SAVE_KEY); } catch (e) { }
      var setBackup = JSON.stringify(TL.settings);
      TL.settings.autosave = true;
      var t0 = performance.now();

      test('Arranque: menú inicial sin errores', function () { G.setMode('title'); frames(0.5); G.render(); return { ok: G.mode === 'title' && TL.errors.length === 0, detail: 'modo=' + G.mode }; });
      test('Recursos locales cargados (scripts)', function () { var bad = window.__loadErrors || []; return { ok: bad.length === 0 && !!TL.Boss && !!TL.Zones, detail: bad.join(', ') || 'todos los scripts cargados' }; });
      test('Integridad de niveles (3 zonas, 3 faros, 3 fragmentos, inicio/salida, jefe)', function () {
        var faros = 0, frs = 0, exits = 0, starts = 0, boss = 0;
        TL.Zones.forEach(function (z, i) { var lv = TL.buildLevel(i); lv.ents.forEach(function (e) { if (e.type === 'faro') faros++; if (e.type === 'fragment') frs++; if (e.type === 'exit') exits++; if (e.type === 'start') starts++; if (e.type === 'boss') boss++; }); });
        return { ok: TL.Zones.length === 3 && faros === 3 && frs === 3 && exits === 2 && starts === 3 && boss === 1, detail: 'faros=' + faros + ' fragmentos=' + frs + ' salidas=' + exits + ' jefe=' + boss };
      });
      test('Nueva partida → introducción → zona 1', function () {
        G.setMode('title'); G.newGame();
        var a = G.mode === 'intro';
        for (var i = 0; i < 4; i++) { tap('confirm'); frames(0.1); }
        frames(0.2);
        return { ok: a && (G.mode === 'zonecard' || G.mode === 'play') && G.L.zone.id === 0, detail: 'modo=' + G.mode };
      });
      test('Rótulo de zona da paso al juego', function () { frames(3); return { ok: G.mode === 'play', detail: G.mode }; });

      // ---- movimiento ----
      test('Aceleración progresiva', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player, x0 = P.x;
        frames(0.05, { right: true }); var v1 = P.vx;
        frames(0.35, { right: true }); var v2 = P.vx;
        return { ok: v1 > 0 && v1 < TL.PC.RUN && Math.abs(v2 - TL.PC.RUN) < 1 && P.x > x0 + 60, detail: 'v(0.05s)=' + v1.toFixed(0) + ' v(0.4s)=' + v2.toFixed(0) };
      });
      test('Frenado al soltar', function () {
        var P = G.L.player; frames(0.05); var v1 = Math.abs(P.vx); frames(0.15);
        return { ok: v1 > 0 && P.vx === 0, detail: 'v tras 0.05s=' + v1.toFixed(0) + ', tras 0.2s=' + P.vx };
      });
      test('Salto con altura variable (toque vs. mantenido)', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player, y0 = P.y, minA = y0;
        frames(DT, { jump: true }); for (var i = 0; i < 60; i++) { frames(DT); minA = Math.min(minA, P.y); }
        frames(0.5); var y1 = P.y, minB = y1;
        for (i = 0; i < 60; i++) { frames(DT, { jump: true }); minB = Math.min(minB, P.y); }
        frames(0.6);
        var hA = y0 - minA, hB = y1 - minB;
        return { ok: hA > 20 && hB > hA + 40, detail: 'toque=' + hA.toFixed(0) + 'px, mantenido=' + hB.toFixed(0) + 'px' };
      });
      test('Impulso: desplazamiento rápido e invulnerabilidad', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player, x0 = P.x;
        frames(DT, { dash: true }); var inv = P.invuln > 0, dashing = P.dashing;
        frames(0.17);
        return { ok: inv && dashing && P.x - x0 > 90, detail: 'dx=' + (P.x - x0).toFixed(0) + 'px invuln=' + inv };
      });
      test('Impulso en el aire (una vez por salto)', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player; frames(0.3);
        frames(DT, { jump: true }); frames(0.1, { jump: true });
        frames(DT, { dash: true, jump: true }); var d1 = P.dashing; frames(0.25, { jump: true });
        var air = !P.onGround; P.dashCD = 0; // aislar la regla "un impulso por salto" del tiempo de recarga
        frames(DT, { dash: true }); var d2 = P.dashing;
        if (!air) return { ok: false, detail: 'la prueba aterrizó antes de tiempo' };
        frames(1);
        return { ok: d1 && !d2, detail: 'primer impulso=' + d1 + ', segundo=' + d2 };
      });

      // ---- combate ----
      function spawnEnemy(type, dx, dyTiles) {
        var P = G.L.player; var e = new TL.Enemy(type, P.cx + dx, P.y + P.h - (dyTiles || 0) * TS);
        G.L.enemies.push(e); return e;
      }
      test('Ataque 1: barrido (combo de 3 golpes)', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player; P.facing = 1;
        var e = spawnEnemy('sentinel', 40); e.contact = false; e.update = function () { };
        var steps = [];
        for (var i = 0; i < 3; i++) { tap('attack'); steps.push(P.attack && P.attack.step); frames(0.22); }
        return { ok: steps.join() === '1,2,3' && e.hp === 10 - 4, detail: 'pasos=' + steps.join() + ' vida centinela=' + e.hp + '/10' };
      });
      test('Ataque 2: golpe hacia arriba', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var e = spawnEnemy('jelly', 0, 1.6); e.update = function () { }; e.contact = false;
        tap('attack', { up: true }); frames(0.2);
        return { ok: e.hp < 2 || e.dead, detail: 'vida medusa=' + e.hp };
      });
      test('Ataque 3: estocada descendente con rebote', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player, e = spawnEnemy('crab', 0); e.update = function () { }; e.contact = false;
        P.y -= 110; P.onGround = false; P.vy = 0;
        tap('attack', { down: true });
        var bounced = false;
        for (var i = 0; i < 30; i++) { frames(DT); if (P.vy < -300) bounced = true; }
        return { ok: e.hp <= 1 && bounced, detail: 'vida cangrejo=' + e.hp + ' rebote=' + bounced };
      });
      test('Ataque 4: Ola de marea cargada', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player; P.facing = 1;
        var e = spawnEnemy('sentinel', 70); e.update = function () { }; e.contact = false;
        frames(0.8, { attack: true }); var hp0 = e.hp;
        frames(DT); var type = P.attack && P.attack.type; frames(0.4);
        return { ok: type === 'wave' && hp0 - e.hp >= 3, detail: 'tipo=' + type + ' daño de la ola=' + (hp0 - e.hp) };
      });
      test('Repertorio: voltereta aérea, revés, estocada tras impulso, barrido a la carrera', function () {
        var got = {};
        function dummy(dx, dyT) { var e = spawnEnemy('sentinel', dx, dyT); e.update = function () { }; e.contact = false; return e; }
        // voltereta: atacar en el aire sin dirección; golpea a un enemigo que queda detrás
        freshPlay(0); clearEnemies(); place(6, 13);
        var P = G.L.player; P.facing = 1;
        frames(DT, { jump: true }); frames(0.12, { jump: true });
        var eb = dummy(-30, 1.2);
        tap('attack'); got.flip = P.attack && P.attack.type; frames(0.4);
        got.flipHit = eb.hp < 10;
        // revés: mirando a la derecha, mantener izquierda + atacar golpea detrás
        freshPlay(0); clearEnemies(); place(6, 13); P = G.L.player; P.facing = 1; frames(0.1);
        var back = dummy(-40);
        frames(DT, { left: true, attack: true }); got.rev = P.attack && P.attack.type; frames(0.35);
        got.revHit = back.hp < 10; got.revFacing = P.facing;
        // estocada de ola: atacar durante el impulso
        freshPlay(0); clearEnemies(); place(6, 13); P = G.L.player; P.facing = 1; frames(0.1);
        var front = dummy(120);
        frames(DT, { dash: true }); frames(0.06); tap('attack'); got.dash = P.attack && P.attack.type; frames(0.35);
        got.dashHit = front.hp < 10;
        // barrido: atacar corriendo a toda velocidad
        freshPlay(0); clearEnemies(); place(6, 13); P = G.L.player; P.facing = 1;
        frames(0.4, { right: true }); var sw = dummy(70);
        tap('attack', { right: true }); got.sweep = P.attack && P.attack.type; frames(0.35);
        got.sweepHit = sw.hp < 10;
        var ok = got.flip === 'flip' && got.flipHit && got.rev === 'reverse' && got.revHit && got.revFacing === -1 && got.dash === 'dashthrust' && got.dashHit && got.sweep === 'sweep' && got.sweepHit;
        return { ok: ok, detail: JSON.stringify(got) };
      });
      test('Estocada a la carrera: frena en seco y luego se puede seguir corriendo', function () {
        freshPlay(0); clearEnemies(); place(6, 13);
        var P = G.L.player; P.facing = 1;
        frames(0.4, { right: true }); var v0 = P.vx;
        tap('attack', { right: true }); var type = P.attack && P.attack.type;
        frames(0.08, { right: true }); var vStop = Math.abs(P.vx);
        frames(0.4, { right: true }); var vAfter = P.vx;
        return { ok: type === 'sweep' && v0 > 240 && vStop < 20 && vAfter > 240, detail: 'v antes=' + v0.toFixed(0) + ' durante=' + vStop.toFixed(0) + ' después=' + vAfter.toFixed(0) };
      });
      test('Impulso aéreo distinto del de suelo (remada)', function () {
        freshPlay(0); clearEnemies(); place(6, 13);
        var P = G.L.player;
        frames(DT, { dash: true }); var g = P.dashing && !P.dashAir; frames(0.6);
        frames(DT, { jump: true }); frames(0.15, { jump: true }); frames(DT, { dash: true }); var a = P.dashing && P.dashAir;
        frames(0.6);
        return { ok: g && a, detail: 'suelo=' + g + ' aire=' + a };
      });
      test('Combo de tres golpes distintos (tajo → molinete → estocada)', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player, types = [];
        for (var i = 0; i < 3; i++) { tap('attack'); types.push(P.attack && P.attack.type); frames(0.24); }
        return { ok: types.join() === 'slash,twirl,thrust', detail: types.join(' → ') };
      });
      test('Percebe cerrado es invulnerable (reacción distinta)', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player; P.facing = 1;
        var e = spawnEnemy('barnacle', 36); e.state = 'closed'; e.open = 0; e.t = 0; e.update = function () { }; e.contact = false;
        tap('attack'); frames(0.3);
        var closedHp = e.hp; e.open = 1; tap('attack'); frames(0.3);
        return { ok: closedHp === 4 && e.hp < 4, detail: 'cerrado=' + closedHp + ' abierto=' + e.hp };
      });
      test('Daño recibido + invulnerabilidad temporal', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player, S = G.state, hp0 = S.hp;
        var e = spawnEnemy('crab', 0);
        e.x = P.x; e.y = P.y + P.h - e.h; frames(DT * 2); var hp1 = S.hp;
        e.x = P.x; e.y = P.y + P.h - e.h; frames(DT * 2); var hp2 = S.hp;
        return { ok: hp1 === hp0 - 1 && hp2 === hp1 && P.invuln > 0, detail: hp0 + '→' + hp1 + '→' + hp2 };
      });
      test('Los enemigos mueren y la cuenta sube', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var P = G.L.player; P.facing = 1;
        var e = spawnEnemy('crab', 36); e.update = function () { }; e.contact = false;
        for (var i = 0; i < 3; i++) { tap('attack'); frames(0.24); }
        frames(0.2);
        return { ok: G.L.enemies.indexOf(e) < 0 && G.stats.kills >= 1, detail: 'kills=' + G.stats.kills };
      });
      test('IA de enemigos: cada tipo cambia de estado al ver al jugador', function () {
        var seen = {};
        ['crab', 'gull', 'barnacle', 'sentinel', 'jelly'].forEach(function (type) {
          freshPlay(0); clearEnemies(); place(8, 13);
          var P = G.L.player; P.invuln = 99;
          var e = spawnEnemy(type, type === 'sentinel' ? 90 : 140, type === 'gull' ? 4 : type === 'jelly' ? 2 : 0);
          if (type === 'gull') { e.home.y = e.y; }
          var states = {};
          for (var i = 0; i < 300; i++) { frames(DT); P.invuln = 99; states[e.state] = 1; }
          seen[type] = Object.keys(states).join('/');
        });
        var ok = seen.crab.indexOf('rush') >= 0 && seen.gull.indexOf('dive') >= 0 && seen.barnacle.indexOf('tele') >= 0 && seen.sentinel.indexOf('slam') >= 0 && seen.jelly.indexOf('pulse') >= 0;
        return { ok: ok, detail: JSON.stringify(seen) };
      });

      // ---- curación, peligros ----
      test('Curación limitada con frascos', function () {
        freshPlay(0); clearEnemies(); place(4, 13);
        var S = G.state; S.hp = 3; S.flasks = 1;
        tap('heal'); frames(0.9); var a = S.hp, f = S.flasks;
        tap('heal'); frames(0.9);
        return { ok: a === 5 && f === 0 && S.hp === 5, detail: 'vida=' + a + ' frascos=' + f + ' (sin frascos no cura: vida=' + S.hp + ')' };
      });
      test('Agua: daño y vuelta a terreno seguro', function () {
        freshPlay(0); clearEnemies(); place(20, 13); frames(0.4);
        var P = G.L.player, S = G.state, hp0 = S.hp;
        P.x = 26 * TS; P.y = 13 * TS; P.vy = 0; frames(1.0);
        return { ok: S.hp === hp0 - 1 && P.x < 25 * TS && P.onGround, detail: 'vida ' + hp0 + '→' + S.hp + ', x tile=' + Math.floor(P.x / TS) };
      });
      test('Estocada sobre erizos: rebote sin daño', function () {
        freshPlay(0); clearEnemies(); place(50, 13);
        var P = G.L.player, S = G.state, hp0 = S.hp;
        P.x = 52 * TS + 4; P.y = 9 * TS; P.vy = 0; P.onGround = false;
        tap('attack', { down: true });
        var bounced = false; for (var i = 0; i < 40; i++) { frames(DT); if (P.vy < -300) bounced = true; }
        return { ok: bounced && S.hp === hp0, detail: 'rebote=' + bounced + ' vida=' + S.hp };
      });

      // ---- faros, fragmentos, guardado ----
      test('Faro: punto de control, cura y guarda', function () {
        freshPlay(0); clearEnemies();
        var f = findObj('faro', 0), S = G.state; S.hp = 2; S.flasks = 0;
        var P = G.L.player; P.x = f.x + 4; P.y = f.y + f.h - P.h; frames(0.2);
        var sv = TL.Store.get(SAVE_KEY);
        return { ok: f.lit && S.checkpoint.kind === 'faro' && S.hp === S.maxHp && S.flasks === S.maxFlasks && sv && sv.state.faros[0] === true, detail: 'checkpoint=' + JSON.stringify(S.checkpoint) };
      });
      test('Fragmento 1: ventana de mejora y doble salto', function () {
        var f = findObj('fragment', 0), P = G.L.player, S = G.state;
        P.x = f.x; P.y = f.y + f.h - P.h; frames(DT * 2);
        var m = G.mode; frames(1); tap('confirm'); frames(0.1);
        place(150, 13);
        frames(DT, { jump: true }); frames(0.3, { jump: true }); frames(0.05);
        frames(DT, { jump: true }); var dj = P.jumpsUsed === 1 && P.vy < 0;
        frames(1);
        return { ok: m === 'fragment' && S.frags[0] && G.mode === 'play' && dj, detail: 'modo=' + m + ' doble salto=' + dj };
      });
      test('Muerte y reaparición en el último faro', function () {
        var S = G.state, P = G.L.player, d0 = S.deaths;
        place(140, 13); S.hp = 1; P.invuln = 0;
        P.hurt(1, P.cx + 10, G, G.L);
        var dead = G.L.player.dead;
        frames(2.4);
        var P2 = G.L.player, f = findObj('faro', 0);
        return { ok: dead && S.deaths === d0 + 1 && !P2.dead && S.hp === S.maxHp && Math.abs(P2.x - (f.x + f.w / 2 - 10)) < 40, detail: 'muertes=' + S.deaths + ' reaparece x=' + Math.round(P2.x) + ' faro x=' + Math.round(f.x) };
      });
      test('Transición entre zonas (1 → 2)', function () {
        var ex = findObj('exit'), P = G.L.player;
        P.x = ex.x; P.y = ex.y + ex.h - P.h; frames(DT * 2);
        var m = G.mode; frames(4); frames(0.1);
        return { ok: m === 'transition' && G.L.zone.id === 1 && G.state.zone === 1, detail: 'modo inicial=' + m + ' zona=' + G.L.zone.id };
      });
      test('Plataforma móvil transporta al jugador', function () {
        frames(3); clearEnemies();
        var m = G.L.movers[0], P = G.L.player;
        P.x = m.x + 20; P.y = m.y - P.h - 2; P.vy = 0; frames(0.1);
        var on = P.onMover === m, x0 = P.x; frames(0.5);
        return { ok: on && Math.abs(P.x - x0) > 10 && P.onMover === m, detail: 'desplazado ' + (P.x - x0).toFixed(0) + 'px' };
      });
      test('Losa que se hunde', function () {
        clearEnemies();
        var P = G.L.player; P.onMover = null; P.x = 62 * TS + 4; P.y = 13 * TS - P.h - 2; P.vy = 0; P.invuln = 99;
        frames(0.1); var c = G.L.crumbles[13 * G.L.w + 62]; var s1 = c && c.state;
        frames(0.6); var s2 = c && c.state;
        return { ok: s1 === 'shake' && s2 === 'gone', detail: s1 + ' → ' + s2 };
      });
      test('Pared de coral: solo la rompe la Ola viajera', function () {
        clearEnemies(); G.state.frags[1] = false;
        var L = G.L, P = G.L.player; P.invuln = 99;
        place(162, 13); P.facing = 1;
        frames(0.8, { attack: true }); frames(0.8);
        var still = L.g[10 * L.w + 165] === T.BREAK;
        G.state.frags[1] = true;
        frames(0.8, { attack: true }); frames(1.0);
        var broken = L.g[10 * L.w + 165] === T.EMPTY && L.g[5 * L.w + 166] === T.EMPTY;
        return { ok: still && broken, detail: 'sin aguja intacta=' + still + ' con aguja rota=' + broken };
      });
      test('Guardado y carga local (Continuar)', function () {
        G.state.zone = 1; var f = findObj('faro', 1), P = G.L.player;
        P.x = f.x + 4; P.y = f.y + f.h - P.h; frames(0.2);
        G.setMode('title'); frames(0.2);
        var has = G.hasSave();
        G.state = null; G.L = null;
        var ok = G.continueGame();
        return { ok: has && ok && G.L.zone.id === 1 && G.state.frags[0] && Math.abs(G.L.player.x - (f.x + f.w / 2 - 10)) < 4, detail: 'zona=' + (G.L && G.L.zone.id) + ' x=' + Math.round(G.L.player.x) };
      });
      test('Pausa y reanudación', function () {
        frames(0.1); tap('pause'); var a = G.mode; frames(0.1); tap('pause'); frames(0.1);
        return { ok: a === 'pause' && G.mode === 'play', detail: a + ' → ' + G.mode };
      });
      test('Silenciar con M', function () {
        var m0 = A.settings.muted; tap('mute'); var m1 = A.settings.muted; tap('mute');
        return { ok: m0 === false && m1 === true && A.settings.muted === false, detail: m0 + '→' + m1 + '→' + A.settings.muted };
      });

      // ---- jefe ----
      test('Jefe: despertar, compuerta y fases', function () {
        G.state = G.newRunState(); G.state.frags = [true, true, true]; G.state.maxHp = 8; G.state.hp = 8;
        G.loadZone(2, false); G.setMode('play'); clearEnemies();
        var L = G.L, B = L.boss, P = L.player;
        P.x = L.arenaMin + 200; P.y = B.floor - P.h - 2; frames(0.2);
        var woke = B.state === 'intro' && L.gate.active;
        var states = {};
        for (var i = 0; i < 60 * 14; i++) { P.invuln = 99; frames(DT); states[B.state] = 1; }
        B.hurt(21, 1, 'slash', 0, L, G); var p2 = B.phase; frames(2.2);
        for (i = 0; i < 60 * 14; i++) { P.invuln = 99; frames(DT); states[B.state] = 1; }
        B.hurt(20, 1, 'slash', 0, L, G); var p3 = B.phase; frames(2.2);
        for (i = 0; i < 60 * 18; i++) { P.invuln = 99; frames(DT); states[B.state] = 1; }
        // la elección de ataque es aleatoria: se fuerza cada ataque para comprobar
        // que su señal (tele) desemboca en la acción y vuelve a 'idle'
        ['slam', 'charge', 'bubble', 'toll', 'rain', 'summon'].forEach(function (atk) {
          if (B.state === 'phase') frames(2);
          B.begin(atk, G);
          for (var k = 0; k < 60 * 6 && !(k > 2 && B.state === 'idle'); k++) { P.invuln = 99; frames(DT); states[B.state] = 1; }
          states['fin_' + atk + '_' + B.state] = 1;
        });
        var st = Object.keys(states).sort().join(',');
        var need = ['slamTele', 'slam', 'chargeTele', 'charge', 'stunned', 'bubbleTele', 'bubble', 'tollTele', 'toll', 'rainTele', 'summonTele',
          'fin_slam_idle', 'fin_charge_idle', 'fin_bubble_idle', 'fin_toll_idle', 'fin_rain_idle', 'fin_summon_idle'];
        var miss = need.filter(function (s) { return !states[s]; });
        return { ok: woke && p2 === 2 && p3 === 3 && miss.length === 0, detail: 'estados vistos: ' + st + (miss.length ? ' | FALTAN: ' + miss : '') };
      });
      test('Jefe: el jugador puede recibir daño del jefe', function () {
        var L = G.L, B = L.boss, P = L.player, S = G.state; S.hp = S.maxHp; P.invuln = 0;
        var hp0 = S.hp, i = 0;
        while (i++ < 60 * 20 && S.hp === hp0) { frames(DT); if (P.dead) break; }
        return { ok: S.hp < hp0, detail: 'vida ' + hp0 + '→' + S.hp + ' en ' + (i / 60).toFixed(1) + 's' };
      });
      test('Jefe: derrota → final → victoria', function () {
        var L = G.L, B = L.boss; G.state.hp = 99; L.player.invuln = 99;
        if (B.state === 'phase' || B.state === 'intro') frames(2.5);
        B.hurt(B.hp, 1, 'slash', 0, L, G);
        frames(5.5);
        var m1 = G.mode; frames(9.5); var m2 = G.mode;
        return { ok: m1 === 'ending' && m2 === 'victory' && !G.hasSave(), detail: m1 + ' → ' + m2 + ' (guardado borrado al terminar=' + !G.hasSave() + ')' };
      });
      test('Nueva partida desde la pantalla de victoria', function () {
        G.menuIdx = 0; tap('confirm'); frames(0.1);
        return { ok: G.mode === 'intro' && G.state.frags.every(function (f) { return !f; }) && G.state.deaths === 0, detail: 'modo=' + G.mode };
      });
      test('Borrar progreso guardado', function () {
        G.state = G.newRunState(); G.save(true); var a = G.hasSave(); G.resetProgress();
        return { ok: a && !G.hasSave() };
      });
      test('Dibujado de todas las pantallas (normal y efectos reducidos)', function () {
        var modes = ['title', 'controls', 'options', 'confirm', 'intro', 'transition', 'ending', 'victory'];
        [false, true].forEach(function (rf) {
          TL.settings.reducedFx = rf;
          G.state = G.newRunState(); G.stats = G.newStats(); G.transFrom = 0; G.transTo = 1;
          modes.forEach(function (m) { G.mode = m; G.modeT = 1; G.render(); });
          for (var z = 0; z < 3; z++) { G.loadZone(z, false); G.mode = 'play'; frames(0.5); G.render(); G.mode = 'pause'; G.render(); G.mode = 'fragment'; G.fragShown = z; G.render(); }
        });
        TL.settings.reducedFx = false;
        return { ok: TL.errors.length === 0, detail: TL.errors.slice(0, 3).join(' | ') || 'sin errores' };
      });

      // ---- alcanzabilidad (bot) ----
      test('Bot: zona 1, inicio → Aguja del Norte (sin mejoras)', function () { var r = reach(0, [false, false, false], null, nearObj('fragment', 0)); return { ok: r.found, detail: JSON.stringify(r) }; });
      test('Bot: zona 1 sin doble salto NO supera el muro final', function () { var r = reach(0, [false, false, false], null, nearObj('exit')); return { ok: !r.found, detail: JSON.stringify(r) }; });
      test('Bot: zona 1, Aguja → salida (con doble salto)', function () {
        var lv = TL.buildLevel(0), fe = lv.ents.filter(function (e) { return e.type === 'fragment'; })[0];
        var from = { x: fe.tx * TS, y: (fe.ty + 1) * TS - 30, w: 26, h: 30 };
        var r = reach(0, [true, false, false], from, nearObj('exit')); return { ok: r.found, detail: JSON.stringify(r) };
      });
      test('Bot: zona 2, inicio → Aguja del Este', function () { var r = reach(1, [true, false, false], null, nearObj('fragment', 1)); return { ok: r.found, detail: JSON.stringify(r) }; });
      test('Bot: zona 2, Aguja → salida (coral roto)', function () {
        var lv = TL.buildLevel(1), fe = lv.ents.filter(function (e) { return e.type === 'fragment'; })[0];
        var from = { x: fe.tx * TS, y: (fe.ty + 1) * TS - 30, w: 26, h: 30 };
        var r = reach(1, [true, true, false], from, nearObj('exit'), true); return { ok: r.found, detail: JSON.stringify(r) };
      });
      test('Bot: zona 3, inicio → arena del jefe', function () {
        var r = reach(2, [true, true, false], null, function (P, L) { return P.x > L.arenaMin + 150 && P.onGround; }); return { ok: r.found, detail: JSON.stringify(r) };
      });

      // ---- rendimiento (headless, orientativo) ----
      test('Rendimiento orientativo (headless): ms por fotograma', function () {
        var rep = [];
        for (var z = 0; z < 3; z++) {
          G.state = G.newRunState(); G.state.frags = [true, true, true];
          G.loadZone(z, false); G.mode = 'play';
          var P = G.L.player, sum = 0, worst = 0, n = 240;
          for (var i = 0; i < n; i++) {
            P.invuln = 99; var t1 = performance.now();
            I.virtual = { right: true, jump: i % 50 < 20, attack: i % 30 === 0 }; I.update(); G.step(DT); G.render();
            var d = performance.now() - t1; sum += d; if (d > worst) worst = d;
          }
          rep.push('zona ' + (z + 1) + ': media ' + (sum / n).toFixed(2) + ' ms, peor ' + worst.toFixed(1) + ' ms');
        }
        I.virtual = {};
        return { ok: true, detail: rep.join(' | ') };
      });
      // ---- calidad gráfica (iteración 7: optimización) ----
      // A diferencia de la prueba anterior, aquí se fuerza a terminar el dibujo (getImageData)
      // para medir el coste real; si no, el navegador aplaza el trabajo y el tiempo sale engañoso.
      test('Calidad gráfica: alta, media y baja dibujan sin errores (coste real por fotograma)', function () {
        var rep = [], prevQ = TL.settings.quality, ok = true;
        G.state = G.newRunState(); G.state.frags = [true, true, true];
        G.loadZone(0, false); G.mode = 'play';
        ['alta', 'media', 'baja'].forEach(function (q) {
          TL.settings.quality = q; var sum = 0, n = 30;
          for (var i = 0; i < n; i++) { var t1 = performance.now(); G.step(DT); G.render(); G.ctx.getImageData(0, 0, 1, 1); sum += performance.now() - t1; }
          var px = G.ctx.getImageData(480, 270, 1, 1).data; if (px[3] !== 255) ok = false;
          rep.push(q + ': ' + (sum / n).toFixed(1) + ' ms');
        });
        TL.settings.quality = prevQ;
        return { ok: ok && TL.errors.length === 0, detail: 'zona 1 · ' + rep.join(' | ') };
      });
      test('Sin errores de JavaScript durante toda la batería', function () { return { ok: TL.errors.length === 0, detail: TL.errors.slice(0, 5).join(' | ') || 'TL.errors vacío' }; });

      var total = performance.now() - t0;
      // restaurar
      try { if (backup) localStorage.setItem(SAVE_KEY, backup); else localStorage.removeItem(SAVE_KEY); } catch (e) { }
      TL.settings = JSON.parse(setBackup);

      finish(total);
      A.renderTest().then(function (ar) {
        results.push({ name: 'Audio: render offline de 3 s (música + efectos) sin NaN ni saturación', ok: ar.ok, detail: JSON.stringify(ar) });
        finish(total);
      }, function (e) { results.push({ name: 'Audio offline', ok: false, detail: String(e) }); finish(total); });

      function finish(total) {
        var pass = results.filter(function (r) { return r.ok; }).length;
        var txt = 'TIDELIGHT — pruebas automatizadas\n' + new Date().toISOString() + '\n' + navigator.userAgent + '\n\n';
        results.forEach(function (r) { txt += (r.ok ? '[OK]   ' : '[FALLO]') + ' ' + r.name + (r.detail ? '  — ' + r.detail : '') + '  (' + r.ms + ' ms)\n'; });
        txt += '\nResultado: ' + pass + ' / ' + results.length + ' correctas. Tiempo total: ' + (total / 1000).toFixed(1) + ' s\n';
        txt += 'Errores JS capturados: ' + TL.errors.length + '\n';
        out.textContent = txt;
        document.title = 'TESTS DONE ' + pass + '/' + results.length;
        G.ctx.setTransform(1, 0, 0, 1, 0, 0);
      }
    },

    // ------------------------------------------------------------------
    // Escenas para capturas reales (se renderiza el juego de verdad)
    // ------------------------------------------------------------------
    shot: function (name) {
      Math.random = TL.rng(1234);
      var S;
      function play(z, frags) { G.state = G.newRunState(); G.stats = G.newStats(); if (frags) G.state.frags = frags; G.loadZone(z, false); G.setMode('play'); frames(0.3); }
      function at(tx, ty) { place(tx, ty); G.snapCamera(); }
      switch (name) {
        case 'title': G.setMode('title'); frames(1.5); break;
        case 'intro': G.newGame(); frames(1.2); break;
        case 'intro4': G.newGame(); G.introIdx = 3; frames(1.5); break;
        case 'zone1':
          play(0); at(33, 13); frames(0.4, { right: true }); frames(0.25, { right: true, jump: true }); frames(0.1, { right: true }); break;
        case 'combat':
          play(0); at(55, 13); G.L.player.facing = 1; frames(0.5, { right: true }); tap('attack'); frames(0.22); tap('attack'); frames(0.06); break;
        case 'faro':
          play(0); at(98, 13); frames(0.8, { right: true }); frames(1.0); break;
        case 'zone2':
          play(1, [true, false, false]); at(18, 13); frames(0.4); break;
        case 'zone2b':
          play(1, [true, false, false]); at(84, 13); frames(0.3, { left: true }); frames(0.4); break;
        case 'zone2c':
          play(1, [true, true, false]); at(150, 13); G.L.player.facing = 1; frames(0.2); frames(0.8, { attack: true }); frames(0.15); break;
        case 'zone3':
          play(2, [true, true, false]); at(25, 30); G.L.wind.phase = 'warn'; G.L.wind.t = 0.9; frames(1.6, { right: true }); frames(0.15, { right: true, jump: true }); break;
        case 'zone3b':
          play(2, [true, true, false]); at(96, 13); frames(0.6); break;
        case 'boss1':
          play(2, [true, true, true]); G.state.maxHp = 8; G.state.hp = 7; at(120, 16);
          G.L.player.x = G.L.arenaMin + 160; frames(3.0, {}); G.L.boss.begin('slam', G); frames(0.5); break;
        case 'boss2':
          play(2, [true, true, true]); G.state.maxHp = 8; G.state.hp = 5; at(120, 16);
          G.L.player.x = G.L.arenaMin + 160; frames(3.0); G.L.boss.hurt(22, 1, 'slash', 0, G.L, G); frames(2.2); G.L.boss.begin('toll', G); frames(1.15); G.L.player.invuln = 0; break;
        case 'boss3':
          play(2, [true, true, true]); G.state.maxHp = 8; G.state.hp = 4; G.state.flasks = 1; at(120, 16);
          G.L.player.x = G.L.arenaMin + 160; frames(3.0); G.L.boss.hurt(41, 1, 'slash', 0, G.L, G); frames(4.5); G.L.boss.begin('rain', G); frames(0.9);
          G.L.player.facing = 1; tap('attack'); frames(0.06); break;
        case 'pause': play(0); at(60, 13); frames(0.3); tap('pause'); frames(0.2); break;
        case 'controls': G.setMode('title'); frames(0.5); G.subReturn = 'title'; G.setMode('controls'); frames(0.2); break;
        case 'options': G.setMode('title'); frames(0.5); G.subReturn = 'title'; G.setMode('options'); frames(0.2); break;
        case 'fragment': play(0); var f = findObj('fragment', 0); G.L.player.x = f.x; G.L.player.y = f.y + f.h - 44; frames(1.2); break;
        case 'transition': play(0); G.transFrom = 0; G.transTo = 1; G.setMode('transition'); frames(2.0); break;
        case 'ending': G.state = G.newRunState(); G.stats = G.newStats(); G.setMode('ending'); frames(7.5); break;
        case 'victory': G.state = G.newRunState(); G.state.frags = [true, true, true]; G.state.faros = [true, true, true]; G.stats = G.newStats(); G.setMode('victory'); frames(1); break; // escena montada por script: estadísticas a cero, NO es una partida real
        case 'reduced': TL.settings.reducedFx = true; play(0); at(55, 13); G.L.player.facing = 1; frames(0.5, { right: true }); tap('attack'); frames(0.06); break;
        case 'map0': case 'map1': case 'map2': return this.map(+name[3]);
        case 'runcycle': return this.sheet();
      }
      G.render();
      document.title = 'SHOT READY ' + name;
    },
    // hoja de animación: render real del juego, ampliado. Las estelas se generan reproduciendo
    // los fotogramas previos de cada pose (igual que en juego).
    sheet: function () {
      var ctx = G.ctx, Art = TL.Art, CF = TL.CFG.attacks;
      var g = ctx.createLinearGradient(0, 0, 0, TL.H); g.addColorStop(0, '#3a3f44'); g.addColorStop(1, '#1d2023');
      ctx.fillStyle = g; ctx.fillRect(0, 0, TL.W, TL.H);
      G.state = G.newRunState(); G.state.frags = [true, true, false];
      var dummy = Art.mk(TL.W, TL.H).getContext('2d');
      var P = new TL.Player(0, 0), S = 1.75, t = 10;
      P.onGround = true; P.vx = 250; P.facing = 1;
      function reset(o) { P.attack = null; P.dashing = false; P.dashAir = false; P.dashT = 0; P.chargeHeld = false; P.chargeT = 0; P.healing = false; P.vy = 0; P.onGround = true; P.vx = 0; for (var k in o) P[k] = o[k]; }
      function cell(col, row, label, setup, atk, at) {
        var cx = 60 + col * 120, by = [150, 320, 490][row];
        P.trail = [];
        // fotogramas previos (para la estela y los muelles)
        for (var h = 8; h >= 1; h--) {
          var tt = t - h * 0.016; setup();
          if (atk) P.attack = { type: atk, t: Math.max(0, at - h * 0.016), dur: CF[atk].dur, step: 1, hits: [] };
          Art.rigPlayer(P, tt); dummy.save(); dummy.translate(cx, by); dummy.scale(S, S); dummy.translate(-10, -44); P.x = 0; P.y = 0;
          Art.drawPlayer(dummy, P, tt); Art.drawPlayerEmissive(dummy, P, tt); dummy.restore();
        }
        setup(); if (atk) P.attack = { type: atk, t: at, dur: CF[atk].dur, step: 1, hits: [] };
        ctx.save(); ctx.translate(cx, by); ctx.scale(S, S); ctx.translate(-10, -44); P.x = 0; P.y = 0;
        Art.drawPlayer(ctx, P, t); Art.drawPlayerEmissive(ctx, P, t);
        ctx.restore();
        Art.text(ctx, label, cx, by + 18, 11, Art.UIC, 'center');
        t += 0.5;
      }
      for (var i = 0; i < 8; i++) (function (i) { cell(i, 0, 'carrera ' + (i + 1) + '/8', function () { reset({ vx: 250 }); }); t -= 0.5 - 1 / 20; })(i);
      cell(0, 1, 'reposo', function () { reset({}); });
      cell(1, 1, 'salto', function () { reset({ onGround: false, vy: -400 }); });
      cell(2, 1, 'impulso (suelo)', function () { reset({ dashing: true, dashT: 0.15, vx: 640 }); });
      cell(3, 1, 'impulso', function () { reset({ dashing: true, dashT: 0.07, vx: 640 }); });
      cell(4, 1, 'tajo', function () { reset({}); }, 'slash', 0.07);
      cell(5, 1, 'molinete', function () { reset({}); }, 'twirl', 0.16);
      cell(6, 1, 'estocada: carga', function () { reset({}); }, 'thrust', 0.07);
      cell(7, 1, 'estocada', function () { reset({}); }, 'thrust', 0.16);
      cell(0, 2, 'estocada de frenada', function () { reset({ vx: 120 }); }, 'sweep', 0.1);
      cell(1, 2, 'remada aérea', function () { reset({ onGround: false, dashing: true, dashAir: true, dashT: 0.08, vx: 640 }); });
      cell(2, 2, 'revés', function () { reset({}); }, 'reverse', 0.1);
      cell(3, 2, 'pirueta', function () { reset({ onGround: false }); }, 'flip', 0.1);
      cell(4, 2, 'pirueta', function () { reset({ onGround: false }); }, 'flip', 0.21);
      cell(5, 2, 'estocada de ola', function () { reset({ vx: 520 }); }, 'dashthrust', 0.08);
      cell(6, 2, 'curación: alza', function () { reset({ healing: true, healT: 0.4 }); });
      cell(7, 2, 'curación: clava', function () { reset({ healing: true, healT: 0.7 }); });
      Art.text(ctx, 'Nerea · hoja de animación (render real del juego, ampliado)', TL.W / 2, 22, 14, Art.GOLD, 'center', '', 2);
      document.title = 'SHOT READY runcycle';
    },
    // vista general de un nivel (para revisar el diseño)
    map: function (z) {
      G.state = G.newRunState(); G.loadZone(z, false);
      var L = G.L, ctx = G.ctx, s = Math.min(TL.W / (L.w * TS), TL.H / (L.h * TS));
      ctx.fillStyle = '#ddd'; ctx.fillRect(0, 0, TL.W, TL.H);
      ctx.save(); ctx.scale(s, s);
      ctx.drawImage(L.terrain, 0, 0);
      L.spikes.forEach(function (p) { ctx.fillStyle = '#a0f'; ctx.fillRect(p[0] * TS, p[1] * TS, TS, TS); });
      L.crumbleTiles.forEach(function (p) { ctx.fillStyle = '#fa0'; ctx.fillRect(p[0] * TS, p[1] * TS, TS, TS); });
      L.breakTiles.forEach(function (p) { ctx.fillStyle = '#f66'; ctx.fillRect(p[0] * TS, p[1] * TS, TS, TS); });
      L.waterSpans.forEach(function (w) { ctx.fillStyle = 'rgba(0,120,255,0.5)'; ctx.fillRect(w.x * TS, w.y * TS, w.n * TS, (L.h - w.y) * TS); });
      L.movers.forEach(function (m) { ctx.fillStyle = '#0a0'; ctx.fillRect(m.x, m.y, m.w, 12); });
      L.objects.forEach(function (o) { ctx.fillStyle = { faro: '#ff0', fragment: '#0ff', heal: '#0f0', sign: '#840', exit: '#f0f' }[o.type] || '#000'; ctx.fillRect(o.x, o.y, o.w, o.h); });
      L.enemies.forEach(function (e) { ctx.fillStyle = '#f00'; ctx.fillRect(e.x, e.y, e.w, e.h); });
      ctx.fillStyle = '#00f'; ctx.fillRect(L.player.x, L.player.y, 20, 44);
      ctx.restore();
      document.title = 'SHOT READY map' + z;
    }
  };
})();
