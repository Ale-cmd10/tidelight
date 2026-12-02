'use strict';
// TIDELIGHT — física, protagonista, enemigos, proyectiles y partículas
(function () {
  var TS = TL.TS, T = TL.T, A = TL.Audio, I = TL.Input;
  var clamp = TL.clamp, approach = TL.approach;

  // ------------------------------------------------------------------
  // FÍSICA DE TILES
  // ------------------------------------------------------------------
  var Phys = TL.Phys = {
    tile: function (L, tx, ty) {
      if (tx < 0 || tx >= L.w) return T.SOLID;
      if (ty < 0 || ty >= L.h) return T.EMPTY;
      return L.g[ty * L.w + tx];
    },
    solid: function (L, tx, ty) {
      var t = this.tile(L, tx, ty);
      if (t === T.SOLID || t === T.BREAK) return true;
      if (t === T.CRUMBLE) { var c = L.crumbles[ty * L.w + tx]; return !c || c.state !== 'gone'; }
      return false;
    },
    rectSolid: function (L, x, y, w, h) {
      for (var i = 0; i < L.solids.length; i++) { var s = L.solids[i]; if (s.active && TL.overlap({ x: x, y: y, w: w, h: h }, s)) return s; }
      return null;
    },
    moveX: function (L, e, dx) {
      e.x += dx;
      var hit = false;
      var top = Math.floor(e.y / TS), bot = Math.floor((e.y + e.h - 0.01) / TS), tx, ty;
      if (dx > 0) {
        tx = Math.floor((e.x + e.w - 0.01) / TS);
        for (ty = top; ty <= bot; ty++) if (this.solid(L, tx, ty)) { e.x = tx * TS - e.w; hit = true; break; }
      } else if (dx < 0) {
        tx = Math.floor(e.x / TS);
        for (ty = top; ty <= bot; ty++) if (this.solid(L, tx, ty)) { e.x = (tx + 1) * TS; hit = true; break; }
      }
      var s = this.rectSolid(L, e.x, e.y, e.w, e.h);
      if (s) { if (dx > 0) e.x = s.x - e.w; else e.x = s.x + s.w; hit = true; }
      return hit;
    },
    // devuelve 'land', 'ceil' o null; respeta plataformas de un sentido
    moveY: function (L, e, dy, oneway) {
      var prevBottom = e.y + e.h;
      e.y += dy;
      var left = Math.floor(e.x / TS), right = Math.floor((e.x + e.w - 0.01) / TS), tx, ty;
      e.groundTile = -1;
      if (dy > 0) {
        ty = Math.floor((e.y + e.h - 0.01) / TS);
        for (tx = left; tx <= right; tx++) {
          var t = this.tile(L, tx, ty);
          if (this.solid(L, tx, ty) || (oneway && t === T.ONEWAY && prevBottom <= ty * TS + 0.5)) {
            e.y = ty * TS - e.h; e.groundTile = t; e.groundTx = tx; e.groundTy = ty;
            // registrar losas que se hunden
            for (var k = left; k <= right; k++) if (this.tile(L, k, ty) === T.CRUMBLE) L.touchCrumble(k, ty);
            return 'land';
          }
        }
      } else if (dy < 0) {
        ty = Math.floor(e.y / TS);
        for (tx = left; tx <= right; tx++) if (this.solid(L, tx, ty)) { e.y = (ty + 1) * TS; return 'ceil'; }
      }
      var s = this.rectSolid(L, e.x, e.y, e.w, e.h);
      if (s) { if (dy > 0) { e.y = s.y - e.h; return 'land'; } e.y = s.y + s.h; return 'ceil'; }
      return null;
    },
    hazardAt: function (L, e) { // pinchos o agua bajo el rectángulo
      var left = Math.floor((e.x + 4) / TS), right = Math.floor((e.x + e.w - 4) / TS);
      var top = Math.floor((e.y + 6) / TS), bot = Math.floor((e.y + e.h - 1) / TS);
      for (var ty = top; ty <= bot; ty++) for (var tx = left; tx <= right; tx++) {
        var t = this.tile(L, tx, ty);
        if (t === T.SPIKE && e.y + e.h > ty * TS + 14) return 'spike';
        if (t === T.WATER && e.y + e.h > ty * TS + 12) return 'water';
      }
      if (e.y > L.h * TS + 40) return 'water';
      return null;
    },
    spikeBelow: function (L, x, y, w, h) {
      var left = Math.floor(x / TS), right = Math.floor((x + w) / TS), top = Math.floor(y / TS), bot = Math.floor((y + h) / TS);
      for (var ty = top; ty <= bot; ty++) for (var tx = left; tx <= right; tx++) if (this.tile(L, tx, ty) === T.SPIKE) return true;
      return false;
    }
  };

  // ------------------------------------------------------------------
  // PARTÍCULAS Y EFECTOS
  // ------------------------------------------------------------------
  var FX = TL.FX = {
    spawn: function (L, o) {
      var max = TL.settings.reducedFx ? 140 : 420;
      if (L.particles.length >= max) return;
      o.life = o.life || 0.5; o.max = o.life; o.vx = o.vx || 0; o.vy = o.vy || 0; o.grav = o.grav || 0; o.size = o.size || 2;
      L.particles.push(o);
    },
    burst: function (L, x, y, n, color, speed, opts) {
      if (TL.settings.reducedFx) n = Math.ceil(n / 3);
      opts = opts || {};
      for (var i = 0; i < n; i++) {
        var a = opts.angle != null ? opts.angle + (Math.random() - 0.5) * (opts.spread || 1) : Math.random() * Math.PI * 2;
        var s = speed * (0.4 + Math.random() * 0.8);
        this.spawn(L, { x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: (opts.life || 0.5) * (0.6 + Math.random() * 0.6), size: opts.size || 2.5, color: color, grav: opts.grav || 0, type: opts.type || 'dot' });
      }
    },
    dust: function (L, x, y, n, dir) {
      this.burst(L, x, y, n || 5, 'rgba(230,220,200,0.8)', 80, { angle: dir != null ? (dir > 0 ? Math.PI : 0) : -Math.PI / 2, spread: 1.6, life: 0.4, size: 3, grav: -40, type: 'puff' });
    },
    update: function (L, dt) {
      var ps = L.particles;
      for (var i = ps.length - 1; i >= 0; i--) {
        var p = ps[i];
        p.life -= dt;
        if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
        p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.type === 'puff') { p.vx *= 0.92; p.vy *= 0.92; }
      }
      var ef = L.effects;
      for (i = ef.length - 1; i >= 0; i--) { ef[i].t += dt; if (ef[i].t >= ef[i].dur) ef.splice(i, 1); }
    },
    draw: function (ctx, L) {
      var ps = L.particles;
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i], k = p.life / p.max;
        ctx.globalAlpha = Math.min(1, k * 1.5);
        ctx.fillStyle = p.color;
        if (p.type === 'line') { ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.stroke(); }
        else if (p.type === 'puff') { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - k * 0.6), 0, 7); ctx.fill(); }
        else if (p.type === 'mote') { ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.6 + k * 0.6), 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        else if (p.type === 'ring') { ctx.strokeStyle = p.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 + (1 - k) * 4), 0, 7); ctx.stroke(); }
        else ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      // efectos de ataque (arcos)
      var ef = L.effects;
      for (i = 0; i < ef.length; i++) {
        var e = ef[i], k2 = e.t / e.dur;
        ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.facing, 1);
        if (e.type === 'arc') {
          ctx.globalAlpha = (1 - k2) * 0.9;
          var a0 = e.a0, a1 = TL.lerp(e.a0, e.a1, Math.min(1, k2 * 2.5));
          ctx.beginPath(); ctx.arc(0, 0, e.r, a0, a1, e.a1 < e.a0); ctx.arc(0, 0, e.r * 0.62, a1, a0, e.a1 >= e.a0); ctx.closePath();
          ctx.fillStyle = e.color; ctx.fill();
          ctx.strokeStyle = 'rgba(255,252,240,0.9)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, e.r, a0, a1, e.a1 < e.a0); ctx.stroke();
        } else if (e.type === 'wave') {
          ctx.globalAlpha = (1 - k2);
          var rr = 30 + k2 * 70;
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(90,200,190,0.28)';
          ctx.beginPath(); ctx.ellipse(10 + k2 * 40, 0, rr * 0.6, rr * 0.8, 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
          ctx.strokeStyle = 'rgba(220,255,248,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.globalCompositeOperation = 'source-over';
        } else if (e.type === 'plunge') {
          ctx.globalAlpha = (1 - k2) * 0.8; ctx.fillStyle = 'rgba(200,250,245,0.8)';
          ctx.beginPath(); ctx.moveTo(-10, -30); ctx.lineTo(10, -30); ctx.lineTo(0, 20); ctx.fill();
        } else if (e.type === 'text') { // texto flotante de recogida (sube y se desvanece)
          ctx.globalAlpha = Math.min(1, (1 - k2) * 2);
          TL.Art.textS(ctx, e.text, 0, -k2 * 26, 13, e.color || '#e6dcc6', 'center', '', 1);
        } else if (e.type === 'flashring') {
          ctx.globalAlpha = 1 - k2; ctx.strokeStyle = e.color || '#fff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, e.r * (0.3 + k2), 0, 7); ctx.stroke();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  };

  // ------------------------------------------------------------------
  // PROTAGONISTA
  // ------------------------------------------------------------------
  var PC = {
    RUN: 250, ACC: 2600, DEC: 3000, AIRACC: 1800, AIRDEC: 1300, GRAV: 2100, FALLMAX: 820,
    JUMPV: 700, DJUMPV: 610, CUT: 0.45, COYOTE: 0.1, BUFFER: 0.13,
    DASHV: 640, DASHT: 0.17, DASHCD: 0.42
  };
  TL.PC = PC;

  function Player(x, y) {
    this.x = x; this.y = y; this.w = 20; this.h = 44;
    this.vx = 0; this.vy = 0; this.facing = 1;
    this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.jumpsUsed = 0; this.airDashes = 1;
    this.dashing = false; this.dashT = 0; this.dashCD = 0;
    this.invuln = 0; this.hurtT = 0; this.dead = false; this.deathT = 0;
    this.attack = null; this.comboStep = 0; this.comboWindow = 0; this.chargeT = 0; this.chargeHeld = false; this.chargeNeed = 0.55; this.chargedSfx = false;
    this.healing = false; this.healT = 0;
    this.animT = 0; this.pose = {}; this.windVX = 0; this.dropT = 0; this.cutDone = false;
    this.scarf = []; for (var i = 0; i < 5; i++) this.scarf.push({ x: x, y: y });
    this.safe = { x: x, y: y }; this.safeT = 0; this.onMover = null; this.landT = 0;
    this.ghosts = [];
  }
  TL.Player = Player;
  Player.prototype = {
    get cx() { return this.x + this.w / 2; },
    get cy() { return this.y + this.h / 2; },

    update: function (dt, L, G) {
      var S = G.state;
      this.animT += dt;
      if (this.dead) { this.deathT += dt; this.vy += PC.GRAV * dt * 0.3; return; }
      this.invuln = Math.max(0, this.invuln - dt);
      this.hurtT = Math.max(0, this.hurtT - dt);
      this.dashCD = Math.max(0, this.dashCD - dt);
      this.comboWindow = Math.max(0, this.comboWindow - dt);
      this.dropT = Math.max(0, this.dropT - dt);
      this.coyote = Math.max(0, this.coyote - dt);
      this.jumpBuf = Math.max(0, this.jumpBuf - dt);
      this.landT = Math.max(0, this.landT - dt);

      this.prevFacing = this.facing;
      this.sinceDash = (this.sinceDash == null ? 9 : this.sinceDash) + dt;
      var locked = this.hurtT > 0 || G.cinematic;
      var dir = locked ? 0 : (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
      if (!locked && I.pressed('jump')) this.jumpBuf = PC.BUFFER;

      // ---- curación ----
      if (!locked && I.pressed('heal') && !this.healing && this.onGround && !this.attack && !this.dashing) {
        if (S.flasks > 0 && S.hp < S.maxHp) { this.healing = true; this.healT = 0; A.play('charge'); }
        else G.toast(S.flasks <= 0 ? 'No quedan frascos de rocío' : 'Ya tienes la vida completa', 1.2);
      }
      if (this.healing) {
        var HC = TL.CFG.heal, h0 = this.healT;
        this.healT += dt; dir = 0;
        if (this.healT < HC.raise && this.gemW && Math.random() < 0.7) { // la luz converge en la gema alzada
          var ang = Math.random() * 6.28, rr = 26 + Math.random() * 14;
          FX.spawn(L, { x: this.gemW.x + Math.cos(ang) * rr, y: this.gemW.y + Math.sin(ang) * rr, vx: -Math.cos(ang) * rr * 2.4, vy: -Math.sin(ang) * rr * 2.4, life: 0.4, size: 1.6, color: 'rgba(170,255,240,0.9)', type: 'mote' });
        }
        if (h0 < HC.slam && this.healT >= HC.slam) { // impacto: la lanza se clava y cura
          S.flasks--; S.hp = Math.min(S.maxHp, S.hp + 2); G.stats.heals++;
          var px = this.gemW ? this.gemW.x : this.cx, gy = this.y + this.h;
          A.play('heal'); A.play('land'); G.shake(4, 0.2);
          FX.spawn(L, { x: px, y: gy, life: 0.45, size: 10, color: 'rgba(170,255,240,0.9)', type: 'ring' });
          FX.burst(L, px, gy, 18, 'rgba(160,255,235,0.9)', 220, { angle: -Math.PI / 2, spread: 2.2, life: 0.7, grav: 200 });
          FX.dust(L, px, gy, 8);
        }
        if (this.healT > HC.slam && Math.random() < 0.5) FX.spawn(L, { x: this.cx + (Math.random() - 0.5) * 30, y: this.y + this.h, vy: -50 - Math.random() * 50, life: 0.7, size: 1.6, color: 'rgba(150,250,230,0.85)', type: 'mote' });
        if (this.healT >= HC.end) this.healing = false;
      }

      // ---- impulso ----
      if (!locked && I.pressed('dash') && this.dashCD <= 0 && !this.healing && (this.onGround || this.airDashes > 0)) {
        if (dir !== 0) this.facing = dir;
        this.dashing = true; this.dashT = PC.DASHT; this.dashCD = PC.DASHCD; this.dashAir = !this.onGround;
        if (!this.onGround) this.airDashes--;
        this.invuln = Math.max(this.invuln, PC.DASHT + 0.03);
        this.attack = null; this.chargeT = 0; this.chargeHeld = false;
        A.play('dash'); FX.dust(L, this.cx, this.y + this.h, 6, this.facing);
        FX.burst(L, this.cx, this.cy, 12, 'rgba(150,235,220,0.8)', 240, { angle: this.facing > 0 ? Math.PI : 0, spread: 0.7, life: 0.32, type: 'line', size: 1.4 });
        FX.spawn(L, { x: this.cx, y: this.cy, life: 0.25, size: 7, color: 'rgba(190,250,240,0.7)', type: 'ring' });
        G.stats.dashes++;
      }
      var mult = this.chargeHeld && this.chargeT > 0.2 ? 0.55 : 1;
      if (this.dashing) {
        this.dashT -= dt; this.vx = this.facing * PC.DASHV; this.vy = 0;
        this.dashGhostT = (this.dashGhostT || 0) - dt;
        if (this.dashGhostT <= 0 && this.rig) { this.dashGhostT = TL.settings.reducedFx ? 0.08 : 0.035; this.ghosts.push({ x: this.x, y: this.y, facing: this.facing, rig: this.rig, life: 0.22 }); }
        if (this.dashAir && this.tipW && Math.random() < 0.9) FX.spawn(L, { x: this.tipW.x, y: this.tipW.y, vx: -this.facing * (120 + Math.random() * 120), vy: 40 + Math.random() * 80, life: 0.45, size: 2, color: 'rgba(190,245,240,0.85)', grav: 500 });
        if (Math.random() < 0.7) FX.spawn(L, { x: this.cx - this.facing * 8, y: this.y + 8 + Math.random() * 30, vx: -this.facing * 120, vy: (Math.random() - 0.5) * 20, life: 0.25, size: 1.2, color: 'rgba(170,240,230,0.7)', type: 'line' });
        if (this.dashT <= 0) { this.dashing = false; this.sinceDash = 0; this.vx = this.facing * PC.RUN * 0.8; }
      } else if (this.hurtT > 0) {
        this.vx = approach(this.vx, 0, 900 * dt);
      } else {
        var rootA = this.attack && TL.CFG.attacks[this.attack.type] && TL.CFG.attacks[this.attack.type].root;
        var target = rootA ? 0 : dir * PC.RUN * mult;
        var acc = rootA ? TL.CFG.rootDecel : this.onGround ? (dir !== 0 ? PC.ACC : PC.DEC) : (dir !== 0 ? PC.AIRACC : PC.AIRDEC);
        if (dir !== 0 && Math.sign(this.vx) !== dir && this.vx !== 0) acc *= 1.4; // giro rápido
        this.vx = approach(this.vx, target, acc * dt);
        var canTurn = !this.attack || this.attack.type === 'plunge' || this.attack.type === 'airslash';
        if (dir !== 0 && canTurn) this.facing = dir;
      }

      // ---- salto ----
      if (!locked && !this.healing && this.jumpBuf > 0 && !this.dashing) {
        if (I.down('down') && this.onGround && this.groundTile === T.ONEWAY) {
          this.dropT = 0.25; this.y += 3; this.onGround = false; this.jumpBuf = 0;
        } else if (this.onGround || this.coyote > 0) {
          this.vy = -PC.JUMPV; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.cutDone = false; this.onMover = null;
          A.play('jump'); FX.dust(L, this.cx, this.y + this.h, 5);
          G.stats.jumps++;
        } else if (S.frags[0] && this.jumpsUsed < 1) {
          this.vy = -PC.DJUMPV; this.jumpsUsed++; this.jumpBuf = 0; this.cutDone = false;
          if (this.attack && this.attack.type === 'plunge') this.attack = null;
          A.play('djump');
          FX.spawn(L, { x: this.cx, y: this.y + this.h, life: 0.35, size: 6, color: 'rgba(200,255,245,0.9)', type: 'ring' });
          FX.burst(L, this.cx, this.y + this.h, 8, 'rgba(220,255,250,0.9)', 90, { angle: Math.PI / 2, spread: 2.4, life: 0.35 });
          G.stats.jumps++;
        }
      }
      if (I.released('jump') && this.vy < 0 && !this.cutDone) { this.vy *= PC.CUT; this.cutDone = true; }

      // ---- ataques ----
      this.updateAttack(dt, L, G, locked);

      // ---- gravedad y viento ----
      if (!this.dashing) {
        if (this.attack && this.attack.type === 'plunge') this.vy = 860;
        else this.vy = Math.min(PC.FALLMAX, this.vy + PC.GRAV * dt);
      }
      var wind = L.windForce || 0;
      this.windVX = approach(this.windVX, wind * (this.onGround ? 0.55 : 1), 600 * dt);
      if (this.dashing) this.windVX = 0;

      // ---- movimiento ----
      var wasGround = this.onGround;
      if (this.onMover) { var m = this.onMover; this.x += m.dx; this.y = m.y - this.h; }
      Phys.moveX(L, this, (this.vx + this.windVX) * dt);
      var prevBottom = this.y + this.h;
      var res = Phys.moveY(L, this, this.vy * dt, this.dropT <= 0);
      this.onMover = null;
      if (res !== 'land' && this.vy >= 0) {
        for (var i = 0; i < L.movers.length; i++) {
          m = L.movers[i];
          if (this.x + this.w > m.x + 2 && this.x < m.x + m.w - 2 && prevBottom <= m.y + 6 && this.y + this.h >= m.y) {
            this.y = m.y - this.h; res = 'land'; this.onMover = m; this.groundTile = -2; break;
          }
        }
      }
      if (res === 'land') {
        if (this.attack && this.attack.type === 'plunge') {
          this.attack = null; A.play('land'); FX.dust(L, this.cx, this.y + this.h, 10); G.shake(3, 0.12);
        }
        this.vy = 0; this.onGround = true; this.jumpsUsed = 0; this.airDashes = 1; this.coyote = PC.COYOTE; this.flipUsed = false;
        if (this.attack && this.attack.type === 'flip') this.attack = null;
        if (!wasGround) { this.landT = 0.12; if (prevBottom - this.y > -999) { A.play('land'); FX.dust(L, this.cx, this.y + this.h, 4); } }
      } else {
        if (res === 'ceil') this.vy = Math.max(0, this.vy);
        if (wasGround && this.vy >= 0) this.coyote = PC.COYOTE;
        this.onGround = false;
      }
      if (this.onGround && this.coyote < PC.COYOTE) this.coyote = PC.COYOTE;

      // ---- posición segura para riesgos ----
      if (this.onGround && !this.onMover && (this.groundTile === T.SOLID || this.groundTile === T.ONEWAY)) {
        var l = Math.floor((this.x - 6) / TS), r = Math.floor((this.x + this.w + 6) / TS), gy = Math.floor((this.y + this.h + 2) / TS), ok = true;
        for (var tx = l; tx <= r; tx++) { var tt = Phys.tile(L, tx, gy); if (tt !== T.SOLID && tt !== T.ONEWAY) ok = false; }
        if (ok && !Phys.hazardAt(L, { x: this.x - 34, y: this.y, w: this.w + 68, h: this.h + 4 })) { this.safeT += dt; if (this.safeT > 0.15) this.safe = { x: this.x, y: this.y }; }
        else this.safeT = 0;
      }

      // ---- peligros ----
      var hz = Phys.hazardAt(L, this);
      if (hz === 'spike' && this.attack && this.attack.type === 'plunge') {
        this.pogo(L, G);
      } else if (hz) G.hazard(hz);

      // ---- bufanda y animación ----
      this.updatePose(dt);
      var ax = this.cx - this.facing * 4, ay = this.y + 12;
      for (i = 0; i < this.scarf.length; i++) {
        var s = this.scarf[i], tx2 = ax - this.facing * 6 - this.vx * 0.012 + Math.sin(this.animT * 7 + i) * 1.5 + (L.windForce || 0) * 0.03 * (i + 1),
          ty2 = ay + 2 + i * 1.2 - this.vy * 0.006;
        var px0 = ax, py0 = ay;
        s.x += (tx2 - s.x) * Math.min(1, dt * 22); s.y += (ty2 - s.y) * Math.min(1, dt * 22);
        // restricción de longitud: la bufanda nunca se estira (p. ej. tras reaparecer)
        var ddx = s.x - px0, ddy = s.y - py0, dd = Math.sqrt(ddx * ddx + ddy * ddy);
        if (dd > 7) { s.x = px0 + ddx / dd * 7; s.y = py0 + ddy / dd * 7; }
        ax = s.x; ay = s.y;
      }
      // aura del arma: motas de luz que se desprenden de la gema (más cuantas más agujas)
      if (this.gemW && !this.dead) {
        var na = (G.state.frags.filter(Boolean).length + 1) * 0.12 * (TL.settings.reducedFx ? 0.4 : 1) + (this.chargeT > 0.3 ? 0.4 : 0);
        if (Math.random() < na) FX.spawn(L, { x: this.gemW.x + (Math.random() - 0.5) * 8, y: this.gemW.y + (Math.random() - 0.5) * 8, vx: (Math.random() - 0.5) * 14 - this.vx * 0.05, vy: -14 - Math.random() * 18, life: 0.8 + Math.random() * 0.6, size: 1.4 + Math.random(), color: 'rgba(150,250,230,0.85)', type: 'mote' });
      }
      for (i = this.ghosts.length - 1; i >= 0; i--) { this.ghosts[i].life -= dt; if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1); }
    },

    pogo: function (L, G) {
      this.vy = -640; this.attack = null; this.jumpsUsed = 0; this.airDashes = 1; this.cutDone = true; this.flipUsed = false;
      A.play('hit'); FX.burst(L, this.cx, this.y + this.h, 10, '#d8e8e0', 160, { angle: -Math.PI / 2, spread: 2 });
      G.hitstop(0.04);
    },

    attackBox: function () {
      var a = this.attack; if (!a) return null;
      var f = a.dir || this.facing, c = TL.CFG.attacks[a.type], b = c.box;
      if (b.up) return { x: this.x - 18, y: this.y - 54, w: this.w + 36, h: 60 };
      if (b.down) return { x: this.x - 8, y: this.y + this.h - 10, w: this.w + 16, h: 30 };
      if (b.c) return { x: this.cx - b.w / 2, y: this.cy - b.h / 2, w: b.w, h: b.h };
      var side = b.back ? -f : f;
      return { x: side > 0 ? this.x + this.w + b.fx : this.x - b.fx - b.w, y: this.y + b.y, w: b.w, h: b.h };
    },
    activeNow: function () {
      var a = this.attack; if (!a) return false;
      if (a.type === 'plunge') return true;
      var w = TL.CFG.attacks[a.type].active;
      return a.t >= w[0] && a.t <= w[1];
    },
    // elige el ataque según el estado: impulso, aire, dirección contraria, carrera o combo
    pickAttack: function (dir) {
      var CF = TL.CFG;
      if (this.dashing || this.sinceDash < CF.dashAttackWindow) return 'dashthrust';
      if (!this.onGround) {
        if (I.down('down')) return 'plunge';
        if (I.down('up')) return 'up';
        if (!this.flipUsed) return 'flip';
        return 'airslash';
      }
      if (I.down('up')) return 'up';
      if (dir !== 0 && dir !== this.prevFacing) return 'reverse';
      var chain = this.comboWindow > 0 || (this.attack && (this.attack.type === 'slash' || this.attack.type === 'twirl'));
      if (!chain && Math.abs(this.vx) > CF.sweepSpeed) return 'sweep';
      this.comboStep = chain ? (this.comboStep % 3) + 1 : 1;
      return ['slash', 'twirl', 'thrust'][this.comboStep - 1];
    },
    startAttack: function (type, L, G) {
      var c = TL.CFG.attacks[type];
      if (this.dashing) { this.dashing = false; }
      this.attack = { type: type, t: 0, dur: c.dur, hits: [], dir: type === 'reverse' ? this.prevFacing : this.facing, pushed: false };
      if (type === 'reverse') this.facing = this.prevFacing;
      if (type === 'slash' || type === 'twirl' || type === 'thrust') this.attack.step = this.comboStep;
      if (type === 'flip') { this.flipUsed = true; this.vy = Math.min(this.vy, c.hover); this.cutDone = true; }
      if (type === 'plunge') { A.play('plunge'); L.effects.push({ type: 'plunge', x: this.cx, y: this.y + this.h, facing: 1, t: 0, dur: 0.25 }); }
      else A.play(c.sfx || 'slash', { step: this.comboStep });
      if (c.invuln) this.invuln = Math.max(this.invuln, c.invuln);
      if (type === 'dashthrust') { FX.burst(L, this.cx - this.facing * 10, this.cy, 10, 'rgba(160,240,225,0.8)', 260, { angle: this.facing > 0 ? Math.PI : 0, spread: 0.5, life: 0.3, type: 'line', size: 1.5 }); }
      if (type === 'sweep') FX.dust(L, this.cx, this.y + this.h, 8, this.facing);
      G.stats.attacks++;
    },

    updateAttack: function (dt, L, G, locked) {
      var S = G.state, CF = TL.CFG;
      var dir = locked ? 0 : (I.down('right') ? 1 : 0) - (I.down('left') ? 1 : 0);
      if (!locked && I.pressed('attack')) this.atkBuf = CF.attackBuffer;
      this.atkBuf = Math.max(0, (this.atkBuf || 0) - dt);
      var cur = this.attack, cc = cur && CF.attacks[cur.type];
      var free = !cur || (cc.cancelAt != null && cur.t >= cc.cancelAt);
      if (this.atkBuf > 0 && !locked && !this.healing && free) {
        var fresh = I.pressed('attack');
        this.atkBuf = 0;
        this.startAttack(this.pickAttack(dir), L, G);
        if (fresh) { this.chargeHeld = true; this.chargeT = 0; this.chargedSfx = false; }
      }
      if (this.chargeHeld) {
        if (I.down('attack') && !locked && !this.dashing) {
          this.chargeT += dt;
          if (this.chargeT >= this.chargeNeed && !this.chargedSfx) { this.chargedSfx = true; A.play('charged'); FX.spawn(L, { x: this.cx, y: this.cy, life: 0.3, size: 8, color: '#bff', type: 'ring' }); }
        } else {
          if (this.chargeT >= this.chargeNeed && !locked && !this.dashing && (!this.attack || this.attack.type !== 'plunge')) {
            this.attack = { type: 'wave', t: 0, dur: CF.attacks.wave.dur, hits: [], dir: this.facing };
            A.play('wave'); G.shake(4, 0.15);
            L.effects.push({ type: 'wave', x: this.cx, y: this.cy, facing: this.facing, t: 0, dur: 0.35 });
            FX.burst(L, this.cx + this.facing * 30, this.cy, 16, 'rgba(180,250,240,0.9)', 220, { angle: this.facing > 0 ? 0 : Math.PI, spread: 1.2, life: 0.4 });
            if (S.frags[1]) L.projectiles.push(new Proj('pwave', this.cx + this.facing * 20, this.y + 4, this.facing * 560, 0, { w: 34, h: 40, life: 1.1, dmg: 2, owner: 'player', facing: this.facing }));
            G.stats.waves++;
          }
          this.chargeHeld = false; this.chargeT = 0;
        }
      }
      var a = this.attack;
      if (!a) return;
      var c = CF.attacks[a.type];
      a.t += dt;
      // impulso propio (la anticipación ocurre antes de pushAt)
      if (c.push && !a.pushed && a.t >= (c.pushAt || 0) && (this.onGround || a.type === 'dashthrust')) {
        a.pushed = true; this.vx = (a.dir || this.facing) * Math.max(c.push, Math.abs(this.vx) * (a.type === 'sweep' ? 1 : 0));
        if (a.type === 'thrust') FX.dust(L, this.cx, this.y + this.h, 5, this.facing);
      }
      if (a.type === 'dashthrust' && a.t < 0.2) this.vy = Math.min(this.vy, 40);
      if (a.type === 'sweep' && a.t < 0.1 && Math.random() < 0.9) FX.spawn(L, { x: this.cx + this.facing * 8, y: this.y + this.h - 1, vx: this.facing * (60 + Math.random() * 80), vy: -20 - Math.random() * 30, life: 0.3, size: 3, color: 'rgba(230,220,200,0.7)', type: 'puff' });
      if (this.activeNow()) {
        var box = this.attackBox(), f = a.dir || this.facing, kdir = c.box.back ? -f : f;
        var targets = L.enemies.concat(L.boss && L.boss.active ? [L.boss] : []);
        for (var i = 0; i < targets.length; i++) {
          var e = targets[i];
          if (e.dead || a.hits.indexOf(e) >= 0 || !TL.overlap(box, e.hitbox ? e.hitbox() : e)) continue;
          a.hits.push(e);
          var hdir = c.box.c ? (e.cx >= this.cx ? 1 : -1) : kdir;
          var hit = e.hurt(c.dmg, hdir, a.type, c.kb, L, G);
          var hx = clamp(this.cx + hdir * 30, e.x, e.x + e.w), hy = clamp(this.cy, e.y, e.y + e.h);
          if (hit) {
            if (a.hits.length === 1) G.hitstop(c.hitstop || 0.05); // una congelación por golpe, no por enemigo
            FX.burst(L, hx, hy, 8, '#f4e6c8', 200, { life: 0.25, type: 'line', size: 2 });
            FX.spawn(L, { x: hx, y: hy, life: 0.18, size: 5, color: 'rgba(200,255,245,0.8)', type: 'ring' });
            if ((a.type === 'slash' || a.type === 'twirl') && this.onGround) this.vx -= f * 90;
          } else {
            FX.burst(L, hx, hy, 6, '#ffe9a0', 160, { life: 0.2, type: 'line', size: 1.5 });
          }
          if (a.type === 'plunge') { this.pogo(L, G); return; }
        }
        if (a.type === 'plunge' && Phys.spikeBelow(L, box.x, box.y, box.w, box.h - 12)) { this.pogo(L, G); return; }
      }
      if (a.type !== 'plunge' && a.t >= a.dur) {
        if (a.type === 'slash' || a.type === 'twirl') this.comboWindow = CF.comboWindow;
        if (c.turn) this.facing = -this.facing; // tras el revés queda mirando hacia el golpe
        this.attack = null;
      }
      if (a.type === 'plunge' && a.t > 1.2) this.attack = null;
    },

    hurt: function (dmg, srcX, G, L) {
      if (this.dead || this.invuln > 0) return false;
      var S = G.state;
      S.hp -= dmg;
      this.invuln = 1.0; this.hurtT = 0.28; this.healing = false; this.attack = null; this.chargeHeld = false; this.chargeT = 0; this.dashing = false;
      var dir = this.cx < srcX ? -1 : 1;
      this.vx = dir * 320; this.vy = -380; this.onGround = false; this.onMover = null;
      A.play('hurt'); G.shake(7, 0.25); G.hitstop(0.09); G.flash('rgba(255,240,230,0.35)', 0.15);
      FX.burst(L, this.cx, this.cy, 12, '#e9d2b4', 220, { life: 0.35, type: 'line' });
      G.stats.damageTaken += dmg;
      if (S.hp <= 0) { S.hp = 0; G.playerDie(); }
      return true;
    },

    updatePose: function (dt) {
      var p = this.pose = {}, t = this.animT;
      var speed = Math.abs(this.vx);
      if (this.dead) { p.lean = -1.2 * Math.min(1, this.deathT * 2); p.arm = 1.4; p.oar = 0.8; p.squash = 1; return; }
      if (this.onGround) {
        if (speed > 20) {
          var ph = t * 15;
          p.legA = Math.sin(ph) * 0.75; p.legB = -Math.sin(ph) * 0.75; p.bob = -Math.abs(Math.cos(ph)) * 2.2;
          p.lean = 0.12; p.coat = Math.sin(ph) * 2; p.arm = 0.4 + Math.sin(ph) * 0.3;
        } else {
          p.bob = Math.sin(t * 2.4) * 0.8; p.legA = 0.05; p.legB = -0.05; p.arm = 0.35; p.oar = 0.1;
        }
        if (this.landT > 0) p.squash = 0.88;
      } else {
        if (this.vy < 0) { p.legA = -0.7; p.legB = 0.3; p.arm = -0.3; p.squash = 1.06; }
        else { p.legA = 0.4; p.legB = -0.4; p.arm = -0.6; p.coat = 3; }
      }
      if (this.dashing) { p.lean = 0.45; p.legA = -0.9; p.legB = 0.7; p.arm = 1.4; p.oar = 0.3; p.coat = 5; p.squash = 0.92; }
      if (this.hurtT > 0) { p.lean = -0.35; p.arm = -0.8; }
      if (this.healing) { p.arm = -2.4; p.flask = true; p.legA = 0.5; p.legB = -0.3; p.bob = 3; }
      if (this.chargeHeld && this.chargeT > 0.2 && !this.attack) { p.arm = -2.2 + Math.sin(t * 40) * 0.04; p.oar = -0.4; p.lean = -0.08; }
      var a = this.attack;
      if (a) {
        var k = Math.min(1, a.t / (a.dur || 0.3));
        if (a.type === 'slash') {
          if (a.step === 2) { p.arm = TL.lerp(1.8, -2.0, TL.easeOut(Math.min(1, k * 2.2))); }
          else { p.arm = TL.lerp(-2.4, 1.9, TL.easeOut(Math.min(1, k * 2.2))); }
          p.lean = 0.18; p.oar = 0;
        } else if (a.type === 'up') { p.arm = TL.lerp(1.2, -3.4, TL.easeOut(Math.min(1, k * 2.4))); p.lean = -0.1; }
        else if (a.type === 'plunge') { p.arm = 0; p.oar = 0; p.legA = -0.9; p.legB = -0.6; p.lean = 0; }
        else if (a.type === 'wave') { p.arm = TL.lerp(-2.6, 1.6, TL.easeOut(Math.min(1, k * 3))); p.lean = 0.3; p.squash = 0.95; }
      }
    }
  };

  // ------------------------------------------------------------------
  // PROYECTILES
  // ------------------------------------------------------------------
  function Proj(kind, x, y, vx, vy, o) {
    this.kind = kind; this.w = o.w || 12; this.h = o.h || 12; this.x = x - this.w / 2; this.y = y - this.h / 2;
    this.vx = vx; this.vy = vy; this.grav = o.grav || 0; this.life = o.life || 3; this.dmg = o.dmg || 1;
    this.owner = o.owner || 'enemy'; this.dead = false; this.t = 0; this.hits = []; this.facing = o.facing || 1;
    this.floor = o.floor; this.solidStop = o.solidStop !== false;
  }
  TL.Proj = Proj;
  Proj.prototype.update = function (dt, L, G) {
    this.t += dt; this.life -= dt;
    if (this.life <= 0) { this.dead = true; return; }
    this.vy += this.grav * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
    var cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    if (this.kind === 'pwave') {
      // rompe coral
      var tx = Math.floor((this.facing > 0 ? this.x + this.w : this.x) / TS);
      for (var ty = Math.floor(this.y / TS); ty <= Math.floor((this.y + this.h) / TS); ty++) {
        if (Phys.tile(L, tx, ty) === T.BREAK) { L.breakGroup(tx, ty); this.dead = true; return; }
        if (Phys.solid(L, tx, ty)) { this.dead = true; FX.burst(L, cx, cy, 10, 'rgba(180,250,240,0.9)', 140); return; }
      }
      var targets = L.enemies.concat(L.boss && L.boss.active ? [L.boss] : []);
      for (var i = 0; i < targets.length; i++) {
        var e = targets[i];
        if (e.dead || this.hits.indexOf(e) >= 0 || !TL.overlap(this, e.hitbox ? e.hitbox() : e)) continue;
        this.hits.push(e);
        if (e.hurt(this.dmg, this.facing, 'pwave', 260, L, G)) { G.hitstop(0.04); FX.burst(L, cx, cy, 8, '#fff', 180, { type: 'line', life: 0.2 }); }
      }
      if (Math.random() < 0.6) FX.spawn(L, { x: cx - this.facing * 10, y: cy + (Math.random() - 0.5) * 30, vx: -this.facing * 40, vy: -20, life: 0.4, size: 3, color: 'rgba(200,255,250,0.8)', type: 'puff' });
      return;
    }
    // proyectiles enemigos
    if (this.kind === 'shock') {
      if (Math.random() < 0.5) FX.spawn(L, { x: cx, y: this.y + this.h, vy: -80 - Math.random() * 60, vx: (Math.random() - 0.5) * 40, life: 0.4, size: 3, color: 'rgba(200,240,235,0.8)', grav: 300 });
      if (this.x < L.arenaMin - 40 || this.x > L.arenaMax + 40) this.dead = true;
    } else if (this.solidStop && Phys.solid(L, Math.floor(cx / TS), Math.floor(cy / TS))) {
      this.dead = true; FX.burst(L, cx, cy, 6, this.kind === 'bubble' ? 'rgba(180,240,250,0.9)' : '#d8cfc0', 90, { life: 0.3 }); A.play('bubble');
      return;
    }
    if (this.floor != null && this.y + this.h >= this.floor) {
      this.dead = true; FX.burst(L, cx, this.floor, 8, this.kind === 'rock' ? '#a59a8a' : 'rgba(180,240,250,0.9)', 120, { angle: -Math.PI / 2, spread: 2, grav: 400, life: 0.4 });
      if (this.kind === 'rock') { A.play('land'); G.shake(2, 0.1); }
      return;
    }
    var P = L.player;
    if (!P.dead && TL.overlap(this, P)) { if (P.hurt(this.dmg, cx, G, L)) { if (this.kind !== 'shock') this.dead = true; } }
  };
  Proj.prototype.draw = function (ctx, t) {
    var A = TL.Art, cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    ctx.save();
    if (this.kind === 'pellet') { // escupitajo calcáreo
      ctx.globalCompositeOperation = 'lighter'; A.glow(ctx, cx, cy, 12, '#ffb870', 0.4); ctx.globalCompositeOperation = 'source-over';
      A.paint(ctx, function () { ctx.arc(cx, cy, 4.5, 0, 7); }, '#c9bfa8', cx - 4, cy - 4, cx + 4, cy + 4, { hi: 0.4 });
      ctx.fillStyle = 'rgba(255,190,120,0.8)'; ctx.beginPath(); ctx.arc(cx + 1, cy + 1, 1.6, 0, 7); ctx.fill();
    } else if (this.kind === 'bubble') { // burbuja con reflejo
      var r = this.w / 2 + Math.sin(this.t * 12) * 1.2;
      var g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r);
      g.addColorStop(0, 'rgba(230,250,255,0.15)'); g.addColorStop(0.8, 'rgba(150,210,230,0.18)'); g.addColorStop(1, 'rgba(210,245,255,0.6)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(230,250,255,0.7)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, r * 0.7, -2.6, -1.8); ctx.stroke();
    } else if (this.kind === 'shock') { // oleada que recorre el suelo
      var by = this.y + this.h, k = Math.sin(this.t * 20) * 3;
      var sg = ctx.createLinearGradient(0, this.y - 8, 0, by);
      sg.addColorStop(0, 'rgba(220,250,250,0.85)'); sg.addColorStop(0.4, 'rgba(110,190,200,0.6)'); sg.addColorStop(1, 'rgba(40,90,110,0.5)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(this.x - 6, by);
      ctx.quadraticCurveTo(this.x + this.w * 0.2, this.y - 4 + k, cx, this.y - 8 + k); ctx.quadraticCurveTo(this.x + this.w * 0.85, this.y + 2, this.x + this.w + 6, by); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(245,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(this.x + 2, this.y + 4 + k); ctx.quadraticCurveTo(cx, this.y - 10 + k, this.x + this.w - 2, this.y + 6); ctx.stroke();
    } else if (this.kind === 'rock') {
      ctx.translate(cx, cy); ctx.rotate(this.t * 4);
      A.paint(ctx, function () { ctx.moveTo(-10, 0); ctx.lineTo(-5, -9); ctx.lineTo(7, -7); ctx.lineTo(10, 4); ctx.lineTo(-2, 10); ctx.closePath(); }, '#6f6865', -8, -8, 8, 8, { hi: 0.35, lo: 0.55 });
    } else if (this.kind === 'pwave') { // media luna de marea con espuma
      ctx.translate(cx, cy); ctx.scale(this.facing, 1);
      var a = Math.min(1, this.life * 2);
      ctx.globalAlpha = a;
      var wg = ctx.createLinearGradient(-14, 0, 16, 0);
      wg.addColorStop(0, 'rgba(60,150,150,0)'); wg.addColorStop(0.6, 'rgba(110,210,200,0.6)'); wg.addColorStop(1, 'rgba(230,255,250,0.9)');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(22, -12, 16, 0); ctx.quadraticCurveTo(22, 12, 0, 24); ctx.quadraticCurveTo(8, 0, 0, -24); ctx.fill();
      ctx.strokeStyle = 'rgba(250,255,255,0.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(22, -12, 16, 0); ctx.quadraticCurveTo(22, 12, 0, 24); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (var i = 0; i < 6; i++) { var yy = -20 + i * 8; ctx.beginPath(); ctx.arc(14 + Math.sin(this.t * 20 + i) * 2, yy, 1.3, 0, 7); ctx.fill(); }
    }
    ctx.restore();
  };
  function Art_shape(ctx, f, fn, lw) { TL.Art.shape(ctx, f, fn, lw); }

  // ------------------------------------------------------------------
  // ENEMIGOS
  // ------------------------------------------------------------------
  function Enemy(type, x, y) {
    var d = Types[type];
    this.type = type; this.w = d.w; this.h = d.h; this.hp = d.hp; this.maxHp = d.hp;
    this.x = x - d.w / 2; this.y = y - d.h;
    this.vx = 0; this.vy = 0; this.facing = -1; this.state = 'idle'; this.t = 0; this.anim = Math.random() * 10;
    this.flash = 0; this.stun = 0; this.dead = false; this.contact = d.contact; this.home = { x: this.x, y: this.y };
    this.seed = Math.random() * 10; this.open = 0; this.onGround = false;
    if (d.init) d.init(this);
  }
  TL.Enemy = Enemy;
  Enemy.prototype = {
    get cx() { return this.x + this.w / 2; },
    get cy() { return this.y + this.h / 2; },
    hurt: function (dmg, dir, kind, kb, L, G) {
      var d = Types[this.type];
      if (d.armored && d.armored(this)) { A.play('clink'); return false; }
      this.hp -= dmg; this.flash = 0.1;
      A.play('hit');
      if (d.onHurt) d.onHurt(this, dir, kind, kb);
      else { this.vx = dir * kb; this.stun = 0.25; }
      if (this.hp <= 0) this.die(L, G);
      return true;
    },
    die: function (L, G) {
      this.dead = true; A.play('edie');
      var col = { crab: '#8a5a48', jelly: 'rgba(200,190,240,0.8)', gull: '#c4cccd', barnacle: '#b3aa98', sentinel: '#8a948f' }[this.type];
      FX.burst(L, this.cx, this.cy, 16, col, 180, { life: 0.6, grav: 300, size: 3.5 });
      FX.spawn(L, { x: this.cx, y: this.cy, life: 0.4, size: 10, color: 'rgba(255,255,255,0.8)', type: 'ring' });
      G.stats.kills++;
      // a veces sueltan rocío
      if (Math.random() < (this.type === 'sentinel' ? 1 : 0.18)) L.objects.push(makeObj('heal', this.cx, this.y + this.h - 2, { drop: true }));
    },
    update: function (dt, L, G) {
      this.t += dt; this.anim += dt; this.flash = Math.max(0, this.flash - dt);
      var d = Types[this.type], P = L.player;
      if (this.stun > 0) {
        this.stun -= dt;
        this.vx = approach(this.vx, 0, 900 * dt);
        if (d.gravity) { this.vy = Math.min(800, this.vy + 2100 * dt); Phys.moveX(L, this, this.vx * dt); if (Phys.moveY(L, this, this.vy * dt, true) === 'land') this.vy = 0; }
        else { this.x += this.vx * dt; this.y += this.vy * dt; this.vy *= 0.9; }
      } else d.update(this, dt, L, G, P);
      if (this.contact && !P.dead && TL.overlap(this, P)) P.hurt(this.dmgNow || 1, this.cx, G, L);
      if (this.y > L.h * TS + 100) this.dead = true;
    },
    draw: function (ctx, t) { Types[this.type].draw(ctx, this, t); }
  };
  // utilidad: ¿hay suelo delante?
  function groundAhead(L, e, dir) {
    var fx = dir > 0 ? e.x + e.w + 2 : e.x - 2;
    var ty = Math.floor((e.y + e.h + 4) / TS), tx = Math.floor(fx / TS);
    var t = Phys.tile(L, tx, ty);
    return (Phys.solid(L, tx, ty) || t === T.ONEWAY) && !Phys.solid(L, tx, Math.floor((e.y + e.h - 6) / TS));
  }
  function walker(e, dt, L, speed) {
    e.vy = Math.min(800, e.vy + 2100 * dt);
    if (e.onGround && !groundAhead(L, e, Math.sign(e.vx) || e.facing)) { e.facing *= -1; e.vx = e.facing * Math.abs(e.vx); }
    if (Phys.moveX(L, e, e.vx * dt)) { e.facing *= -1; e.vx = -e.vx; }
    var r = Phys.moveY(L, e, e.vy * dt, true);
    e.onGround = r === 'land'; if (e.onGround) e.vy = 0;
  }

  var Types = TL.EnemyTypes = {
    // Cangrejo de sal: patrulla y embiste tras levantar las pinzas
    crab: {
      w: 32, h: 22, hp: 3, contact: true, gravity: true,
      init: function (e) { e.state = 'walk'; e.facing = -1; },
      update: function (e, dt, L, G, P) {
        var dx = P.cx - e.cx, dy = Math.abs(P.cy - e.cy);
        if (e.state === 'walk') {
          e.vx = e.facing * 55; e.dmgNow = 1;
          if (Math.abs(dx) < 190 && dy < 50 && e.t > 0.8 && !P.dead) { e.state = 'tele'; e.t = 0; e.facing = Math.sign(dx) || 1; A.play('tele'); }
        } else if (e.state === 'tele') {
          e.vx = 0;
          if (e.t > 0.45) { e.state = 'rush'; e.t = 0; }
        } else if (e.state === 'rush') {
          e.vx = e.facing * 230;
          if (e.t > 0.65) { e.state = 'walk'; e.t = 0; }
        }
        var f = e.facing;
        walker(e, dt, L);
        if (e.state === 'rush' && f !== e.facing) { e.state = 'walk'; e.t = 0; }
      },
      onHurt: function (e, dir, kind, kb) { e.vx = dir * kb * 1.1; e.vy = -180; e.stun = 0.35; e.state = 'walk'; e.t = 0; },
      draw: function (ctx, e, t) { TL.Art.drawCrab(ctx, e, t); }
    },
    // Medusa farol: flota, persigue despacio y emite pulsos
    jelly: {
      w: 28, h: 30, hp: 2, contact: true, gravity: false,
      init: function (e) { e.state = 'drift'; e.pulseT = 2 + Math.random() * 2; },
      update: function (e, dt, L, G, P) {
        var dx = P.cx - e.cx, dy = P.cy - e.cy, d = Math.hypot(dx, dy);
        e.pulseT -= dt;
        if (e.state === 'drift') {
          var sp = d < 320 ? 45 : 0;
          var tx = d < 320 ? dx / d * sp : (e.home.x - e.x) * 0.5, ty = d < 320 ? dy / d * sp : (e.home.y - e.y) * 0.5;
          e.vx = approach(e.vx, tx, 60 * dt); e.vy = approach(e.vy, ty + Math.sin(e.t * 2 + e.seed) * 25, 80 * dt);
          if (e.pulseT <= 0 && d < 220) { e.state = 'tele'; e.t = 0; }
        } else if (e.state === 'tele') {
          e.vx *= 0.9; e.vy *= 0.9;
          if (e.t > 0.55) { e.state = 'pulse'; e.t = 0; A.play('bubble'); FX.spawn(L, { x: e.cx, y: e.cy, life: 0.35, size: 9, color: 'rgba(255,240,180,0.9)', type: 'ring' }); }
        } else if (e.state === 'pulse') {
          if (e.t > 0.35) { e.state = 'drift'; e.t = 0; e.pulseT = 2.6 + Math.random(); }
          var big = { x: e.x - 14, y: e.y - 14, w: e.w + 28, h: e.h + 28 };
          if (!P.dead && TL.overlap(big, P)) P.hurt(1, e.cx, G, L);
        }
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.x = clamp(e.x, e.home.x - 260, e.home.x + 260); e.y = clamp(e.y, e.home.y - 120, e.home.y + 120);
      },
      onHurt: function (e, dir, kind, kb) { e.vx = dir * kb * 1.4; e.vy = -60; e.stun = 0.4; e.state = 'drift'; e.pulseT = 1.5; },
      draw: function (ctx, e, t) { TL.Art.drawJelly(ctx, e, t); }
    },
    // Gaviota de bruma: planea y cae en picado tras un graznido
    gull: {
      w: 34, h: 20, hp: 2, contact: true, gravity: false,
      init: function (e) { e.state = 'hover'; },
      update: function (e, dt, L, G, P) {
        var dx = P.cx - e.cx, dy = P.cy - e.cy;
        if (e.state === 'hover') {
          var tx = e.home.x + Math.sin(e.t * 0.8 + e.seed) * 90;
          e.vx = approach(e.vx, (tx - e.x) * 2, 300 * dt); e.vy = approach(e.vy, (e.home.y - e.y) * 2 + Math.sin(e.t * 3) * 20, 300 * dt);
          e.facing = e.vx >= 0 ? 1 : -1;
          if (Math.abs(dx) < 240 && dy > 30 && dy < 320 && e.t > 1.2 && !P.dead) { e.state = 'tele'; e.t = 0; e.facing = Math.sign(dx) || 1; A.play('screech'); }
        } else if (e.state === 'tele') {
          e.vx *= 0.85; e.vy = -30;
          if (e.t > 0.55) { e.state = 'dive'; e.t = 0; var d = Math.hypot(dx, dy) || 1; e.vx = dx / d * 520; e.vy = dy / d * 520; e.facing = Math.sign(e.vx) || 1; }
        } else if (e.state === 'dive') {
          if (e.t > 0.7 || Phys.solid(L, Math.floor(e.cx / TS), Math.floor((e.y + e.h) / TS))) { e.state = 'rise'; e.t = 0; }
        } else if (e.state === 'rise') {
          e.vx = approach(e.vx, 0, 600 * dt); e.vy = approach(e.vy, (e.home.y - e.y) * 1.5, 900 * dt);
          if (e.t > 1.2) { e.state = 'hover'; e.t = 0; }
        }
        e.x += e.vx * dt; e.y += e.vy * dt;
      },
      onHurt: function (e, dir, kind, kb) { e.vx = dir * kb; e.vy = -220; e.stun = 0.45; e.state = 'rise'; e.t = 0; },
      draw: function (ctx, e, t) { TL.Art.drawGull(ctx, e, t); }
    },
    // Percebe escupidor: torreta; cerrado es invulnerable
    barnacle: {
      w: 30, h: 26, hp: 4, contact: true, gravity: false,
      init: function (e) { e.state = 'closed'; e.t = Math.random(); },
      armored: function (e) { return e.open < 0.5; },
      update: function (e, dt, L, G, P) {
        var dx = P.cx - e.cx, near = Math.abs(dx) < 420 && Math.abs(P.cy - e.cy) < 260;
        if (e.state === 'closed') { e.open = approach(e.open, 0, dt * 4); if (e.t > 1.3 && near) { e.state = 'open'; e.t = 0; } }
        else if (e.state === 'open') { e.open = approach(e.open, 1, dt * 4); if (e.t > 1.0) { e.state = 'tele'; e.t = 0; A.play('tele'); } }
        else if (e.state === 'tele') {
          if (e.t > 0.5) {
            A.play('shoot');
            var n = e.hp <= 2 ? 2 : 1;
            for (var i = 0; i < n; i++) {
              var time = 0.9 + i * 0.18, vx = clamp(dx / time, -330, 330), vy = -520 - i * 60;
              L.projectiles.push(new Proj('pellet', e.cx, e.y + 2, vx, vy, { grav: 1000, w: 12, h: 12, life: 3 }));
            }
            e.state = 'after'; e.t = 0;
          }
        } else if (e.state === 'after') { if (e.t > 0.9) { e.state = 'closed'; e.t = 0; } }
      },
      onHurt: function (e) { e.state = 'after'; e.t = 0.4; },
      draw: function (ctx, e, t) { TL.Art.drawBarnacle(ctx, e, t); }
    },
    // Centinela de coral: lento y pesado; prepara un golpe enorme
    sentinel: {
      w: 38, h: 60, hp: 10, contact: true, gravity: true,
      init: function (e) { e.state = 'walk'; },
      update: function (e, dt, L, G, P) {
        var dx = P.cx - e.cx, dy = Math.abs(P.cy - e.cy);
        e.dmgNow = 1;
        if (e.state === 'walk') {
          e.facing = Math.abs(dx) < 400 ? (Math.sign(dx) || 1) : e.facing;
          e.vx = Math.abs(dx) < 400 ? e.facing * 42 : 0;
          if (Math.abs(dx) < 110 && dy < 70 && e.t > 0.6) { e.state = 'tele'; e.t = 0; e.vx = 0; A.play('tele'); }
        } else if (e.state === 'tele') {
          e.vx = 0;
          if (e.t > 0.75) { e.state = 'slam'; e.t = 0; e.vx = e.facing * 260; A.play('slam'); G.shake(5, 0.2); }
        } else if (e.state === 'slam') {
          e.vx = approach(e.vx, 0, 900 * dt);
          var box = { x: e.facing > 0 ? e.x + e.w - 4 : e.x - 56, y: e.y + 10, w: 60, h: e.h - 10 };
          if (e.t < 0.2 && !P.dead && TL.overlap(box, P)) P.hurt(2, e.cx, G, L);
          if (e.t < 0.05) FX.dust(L, e.cx + e.facing * 40, e.y + e.h, 10);
          if (e.t > 0.25) { e.state = 'recover'; e.t = 0; }
        } else if (e.state === 'recover') {
          e.vx = 0;
          if (e.t > 0.85) { e.state = 'walk'; e.t = 0; }
        }
        walkerNoTurn(e, dt, L);
      },
      onHurt: function (e, dir, kind, kb) { // con "aplomo": solo retrocede con golpes fuertes
        if (kind === 'wave' || kind === 'plunge' || kb >= 300) { e.vx = dir * 160; e.stun = 0.2; }
      },
      draw: function (ctx, e, t) { TL.Art.drawSentinel(ctx, e, t); }
    }
  };
  function walkerNoTurn(e, dt, L) {
    e.vy = Math.min(800, e.vy + 2100 * dt);
    if (e.onGround && !groundAhead(L, e, e.facing) && Math.sign(e.vx) === e.facing) e.vx = 0;
    Phys.moveX(L, e, e.vx * dt);
    var r = Phys.moveY(L, e, e.vy * dt, true);
    e.onGround = r === 'land'; if (e.onGround) e.vy = 0;
  }

  // ------------------------------------------------------------------
  // OBJETOS (faros, fragmentos, rocío, carteles, salida)
  // ------------------------------------------------------------------
  function makeObj(type, px, pyBottom, o) {
    var sz = { faro: [30, 100], fragment: [26, 30], heal: [18, 20], sign: [32, 32], exit: [40, 64] }[type] || [32, 32];
    var ob = { type: type, w: sz[0], h: sz[1], x: px - sz[0] / 2, y: pyBottom - sz[1], taken: false, lit: false, near: false };
    for (var k in o) ob[k] = o[k];
    return ob;
  }
  TL.makeObj = makeObj;
})();
