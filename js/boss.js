'use strict';
// TIDELIGHT — Jefe final: LA CAMPANA AHOGADA (un ermitaño gigante que habita una campana hundida)
(function () {
  var TS = TL.TS, A = TL.Audio, FX = TL.FX, INK = TL.Art.INK, Proj = TL.Proj;
  var clamp = TL.clamp, approach = TL.approach;

  function Boss(L, px, floorY) {
    this.L = L;
    this.w = 150; this.h = 104;
    this.x = px - this.w / 2; this.floor = floorY; this.y = floorY - this.h;
    this.maxHp = 60; this.hp = 60; this.phase = 1;
    this.state = 'dormant'; this.t = 0; this.facing = -1; this.active = false; this.dead = false;
    this.flash = 0; this.anim = 0; this.cool = 1.2; this.last = ''; this.vx = 0;
    this.slamX = 0; this.claw = { x: 0, y: 0, k: 0 }; this.swing = 0; this.rise = 0;
    this.shadows = []; this.water = 0; this.dyingT = 0; this.hitPulse = 0;
  }
  TL.Boss = Boss;
  Boss.prototype = {
    get cx() { return this.x + this.w / 2; },
    get cy() { return this.y + this.h / 2; },
    hitbox: function () { return { x: this.x + 10, y: this.y + 8 + (1 - this.rise) * 80, w: this.w - 20, h: this.h - 8 }; },
    name: 'LA CAMPANA AHOGADA',

    wake: function (G) {
      this.state = 'intro'; this.t = 0; this.active = true;
      A.play('roar'); A.setMood('boss'); G.shake(6, 1.2);
      G.bossBanner = 3; G.bossGhost = 1;
    },
    hurt: function (dmg, dir, kind, kb, L, G) {
      if (!this.active || this.dead || this.state === 'intro' || this.state === 'phase' || this.state === 'dying') { A.play('clink'); return false; }
      this.hp -= dmg; this.flash = 0.1; this.hitPulse = 0.12;
      A.play('hit');
      G.stats.bossDamage += dmg;
      if (this.hp <= 0) { this.hp = 0; this.state = 'dying'; this.t = 0; this.projClear(L); A.play('toll'); G.shake(10, 2.5); return true; }
      var np = this.hp <= this.maxHp / 3 ? 3 : this.hp <= this.maxHp * 2 / 3 ? 2 : 1;
      if (np > this.phase) { this.phase = np; this.state = 'phase'; this.t = 0; this.projClear(L); A.play('toll'); A.play('roar'); G.shake(8, 1); G.flash('rgba(200,255,245,0.5)', 0.3); }
      return true;
    },
    projClear: function (L) {
      for (var i = 0; i < L.projectiles.length; i++) if (L.projectiles[i].owner === 'enemy') L.projectiles[i].dead = true;
      this.shadows = [];
    },
    pick: function () {
      var pool = this.phase === 1 ? ['slam', 'charge', 'bubble'] : this.phase === 2 ? ['slam', 'charge', 'bubble', 'toll', 'toll'] : ['slam', 'charge', 'toll', 'rain', 'summon', 'bubble'];
      var L = this.L, P = L.player;
      if (this.phase === 3 && L.enemies.filter(function (e) { return !e.dead; }).length >= 2) pool = pool.filter(function (p) { return p !== 'summon'; });
      if (Math.abs(P.cx - this.cx) > 420) pool = pool.concat(['charge', 'bubble']);
      var c; do { c = pool[Math.floor(Math.random() * pool.length)]; } while (c === this.last && pool.length > 1);
      this.last = c; return c;
    },
    speedMul: function () { return this.phase === 1 ? 1 : this.phase === 2 ? 1.15 : 1.3; },

    update: function (dt, L, G) {
      var P = L.player;
      this.t += dt; this.anim += dt; this.flash = Math.max(0, this.flash - dt); this.hitPulse = Math.max(0, this.hitPulse - dt);
      var sm = this.speedMul();
      var minX = L.arenaMin + 8, maxX = L.arenaMax - this.w - 8;
      if (this.state === 'dormant') { this.rise = 0; return; }
      if (this.phase === 3) this.water = approach(this.water, 1, dt * 0.4);
      // sombras de rocas que caen
      for (var i = this.shadows.length - 1; i >= 0; i--) {
        var s = this.shadows[i]; s.t -= dt;
        if (s.t <= 0) { L.projectiles.push(new Proj('rock', s.x, this.floor - 520, 0, 700, { w: 24, h: 24, floor: this.floor, life: 3, solidStop: false })); this.shadows.splice(i, 1); }
      }
      var faceP = function (b) { b.facing = P.cx < b.cx ? -1 : 1; };
      switch (this.state) {
        case 'intro':
          this.rise = Math.min(1, this.t / 1.8);
          if (Math.random() < 0.6) FX.dust(L, this.x + Math.random() * this.w, this.floor, 2);
          if (this.t > 2.4) { this.state = 'idle'; this.t = 0; this.cool = 0.8; }
          break;
        case 'idle':
          this.rise = 1; faceP(this);
          var dx = P.cx - this.cx;
          this.vx = Math.abs(dx) > 160 ? Math.sign(dx) * 45 * sm : 0;
          this.x = clamp(this.x + this.vx * dt, minX, maxX);
          this.cool -= dt;
          if (this.cool <= 0) { this.begin(this.pick(), G); }
          break;
        case 'slamTele':
          if (this.t < 0.45) this.slamX = clamp(P.cx, L.arenaMin + 40, L.arenaMax - 40);
          if (this.t > (this.phase === 3 ? 0.6 : 0.78)) { this.state = 'slam'; this.t = 0; }
          break;
        case 'slam':
          if (this.t > 0.1 && !this.slammed) {
            this.slammed = true; A.play('slam'); G.shake(8, 0.3);
            FX.burst(L, this.slamX, this.floor, 18, '#cfc5b4', 260, { angle: -Math.PI / 2, spread: 2.2, grav: 700, life: 0.6, size: 4 });
            var box = { x: this.slamX - 52, y: this.floor - 70, w: 104, h: 70 };
            if (!P.dead && TL.overlap(box, P)) P.hurt(2, this.slamX, G, L);
            if (this.phase >= 2) {
              L.projectiles.push(new Proj('shock', this.slamX - 30, this.floor - 14, -300, 0, { w: 34, h: 28, life: 3, solidStop: false }));
              L.projectiles.push(new Proj('shock', this.slamX + 30, this.floor - 14, 300, 0, { w: 34, h: 28, life: 3, solidStop: false }));
            }
          }
          if (this.t > 0.75) { this.state = 'idle'; this.t = 0; this.cool = 0.9 / sm; this.slammed = false; }
          break;
        case 'chargeTele':
          faceP(this);
          if (Math.random() < 0.7) FX.dust(L, this.facing > 0 ? this.x : this.x + this.w, this.floor, 2, this.facing);
          if (this.t > 0.85) { this.state = 'charge'; this.t = 0; A.play('dash'); }
          break;
        case 'charge':
          this.vx = this.facing * 540 * (this.phase === 3 ? 1.1 : 1);
          this.x += this.vx * dt;
          if (Math.random() < 0.8) FX.dust(L, this.cx - this.facing * 60, this.floor, 2, this.facing);
          if (this.x <= minX || this.x >= maxX) {
            this.x = clamp(this.x, minX, maxX); this.state = 'stunned'; this.t = 0; A.play('slam'); A.play('toll'); G.shake(10, 0.5);
            FX.burst(L, this.facing > 0 ? this.x + this.w : this.x, this.cy, 20, '#d8cfc0', 260, { grav: 600, life: 0.7, size: 4 });
            if (this.phase >= 2) for (var k = 0; k < 3 + this.phase; k++) this.shadows.push({ x: L.arenaMin + 60 + Math.random() * (L.arenaMax - L.arenaMin - 120), t: 0.7 + k * 0.15 });
          }
          break;
        case 'stunned':
          this.vx = 0;
          if (this.t > 1.6) { this.state = 'idle'; this.t = 0; this.cool = 0.6; }
          break;
        case 'bubbleTele':
          faceP(this);
          if (this.t > 0.65) {
            this.state = 'bubble'; this.t = 0; this.shots = 0;
          }
          break;
        case 'bubble':
          var n = this.phase === 1 ? 3 : 5;
          if (this.t > this.shots * 0.16 && this.shots < n) {
            var mx = this.cx + this.facing * 70, my = this.y + 34;
            var tx = P.cx + (this.shots - (n - 1) / 2) * 70, time = 1.0;
            var vx = (tx - mx) / time, vy = (this.floor - my) / time - 0.5 * 700 * time;
            L.projectiles.push(new Proj('bubble', mx, my, vx, vy, { grav: 700, w: 22, h: 22, floor: this.floor, life: 3, solidStop: true }));
            A.play('bubble'); this.shots++;
          }
          if (this.t > n * 0.16 + 0.6) { this.state = 'idle'; this.t = 0; this.cool = 0.8 / sm; }
          break;
        case 'tollTele':
          this.swing = Math.sin(this.t * 10) * 0.12 * Math.min(1, this.t * 2);
          if (this.t > 0.9) { this.state = 'toll'; this.t = 0; this.waves = 0; }
          break;
        case 'toll':
          this.swing = Math.sin(this.t * 18) * 0.2 * Math.max(0, 1 - this.t);
          var count = this.phase === 3 ? 2 : 1;
          if (this.waves < count && this.t > this.waves * 0.7) {
            A.play('toll'); G.shake(5, 0.3);
            L.effects.push({ type: 'flashring', x: this.cx, y: this.y + 30, facing: 1, r: 200, t: 0, dur: 0.6, color: 'rgba(200,255,245,0.9)' });
            L.projectiles.push(new Proj('shock', this.cx - 70, this.floor - 16, -320, 0, { w: 38, h: 32, life: 4, solidStop: false }));
            L.projectiles.push(new Proj('shock', this.cx + 70, this.floor - 16, 320, 0, { w: 38, h: 32, life: 4, solidStop: false }));
            this.waves++;
          }
          if (this.t > 0.7 * count + 0.6) { this.state = 'idle'; this.t = 0; this.cool = 0.9 / sm; this.swing = 0; }
          break;
        case 'rainTele':
          if (this.t > 0.5) {
            A.play('toll');
            for (var r = 0; r < 6; r++) this.shadows.push({ x: L.arenaMin + 50 + Math.random() * (L.arenaMax - L.arenaMin - 100), t: 0.8 + r * 0.22 });
            this.shadows.push({ x: P.cx, t: 0.9 });
            this.state = 'idle'; this.t = 0; this.cool = 1.6;
          }
          break;
        case 'summonTele':
          if (this.t > 0.8) {
            A.play('bubble');
            for (var j = 0; j < 2; j++) {
              var e = new TL.Enemy('jelly', this.cx + (j ? 1 : -1) * 120, this.y - 40);
              e.home = { x: e.x, y: this.floor - 200 };
              L.enemies.push(e);
              FX.spawn(L, { x: e.cx, y: e.cy, life: 0.5, size: 12, color: 'rgba(220,200,255,0.9)', type: 'ring' });
            }
            this.state = 'idle'; this.t = 0; this.cool = 1.2;
          }
          break;
        case 'phase':
          this.swing = Math.sin(this.t * 14) * 0.15 * Math.max(0, 1 - this.t / 1.8);
          if (this.t < 0.1 && Math.abs(P.cx - this.cx) < 200) { P.vx = (P.cx < this.cx ? -1 : 1) * 380; P.vy = -300; }
          if (this.t > 1.9) { this.state = 'idle'; this.t = 0; this.cool = 0.5; G.toast(this.phase === 2 ? 'La campana se agrieta: su tañido recorre el suelo' : 'La marea sube a la cima…', 2.5); }
          break;
        case 'dying':
          this.dyingT += dt;
          if (Math.random() < 0.5) FX.burst(L, this.x + Math.random() * this.w, this.y + Math.random() * this.h, 4, Math.random() < 0.5 ? '#9ff7e4' : '#e9c46a', 160, { life: 0.8 });
          if (this.t > 3.2 && !this.dead) { this.dead = true; this.active = false; G.bossDefeated(); }
          break;
      }
      // daño por contacto
      if (this.state !== 'intro' && this.state !== 'dying' && this.state !== 'phase' && !P.dead && TL.overlap(this.hitbox(), P)) {
        P.hurt(this.state === 'charge' ? 2 : 1, this.cx, G, L);
      }
    },
    begin: function (atk, G) {
      this.t = 0;
      if (atk === 'slam') { this.state = 'slamTele'; A.play('tele'); this.slammed = false; }
      else if (atk === 'charge') { this.state = 'chargeTele'; A.play('tele'); }
      else if (atk === 'bubble') { this.state = 'bubbleTele'; A.play('bubble'); }
      else if (atk === 'toll') { this.state = 'tollTele'; A.play('tele'); }
      else if (atk === 'rain') { this.state = 'rainTele'; A.play('tele'); }
      else if (atk === 'summon') { this.state = 'summonTele'; A.play('tele'); }
    },

    // ----------------- dibujo -----------------
    draw: function (ctx, t, L) {
      var cx = this.cx, fy = this.floor, f = this.facing, st = this.state;
      // sombras de rocas (aviso)
      for (var i = 0; i < this.shadows.length; i++) {
        var s = this.shadows[i], k = 1 - Math.min(1, s.t / 0.9);
        ctx.fillStyle = 'rgba(30,20,40,' + (0.2 + k * 0.4) + ')';
        ctx.beginPath(); ctx.ellipse(s.x, fy - 2, 10 + k * 14, 4 + k * 2, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,180,' + (0.4 + k * 0.5) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      // marca del golpe de pinza
      if (st === 'slamTele') {
        var k2 = Math.min(1, this.t / 0.78);
        ctx.strokeStyle = 'rgba(255,235,160,' + (0.5 + 0.5 * Math.sin(t * 20)) + ')'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.ellipse(this.slamX, fy - 3, 52, 9, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(30,20,40,' + (0.15 + k2 * 0.35) + ')'; ctx.beginPath(); ctx.ellipse(this.slamX, fy - 3, 52 * k2, 8 * k2, 0, 0, 7); ctx.fill();
      }
      var sink = (1 - this.rise) * 80;
      var A = TL.Art, crouch = st === 'chargeTele' ? 10 : st === 'stunned' ? 14 : 0;
      var shake = (st === 'chargeTele' || st === 'dying' || st === 'phase') ? (Math.random() - 0.5) * 4 : 0;
      var base = fy + sink;
      ctx.save();
      ctx.beginPath(); ctx.rect(this.x - 400, -2000, this.w + 800, fy + 2000); ctx.clip();
      if (this.flash > 0) ctx.filter = 'brightness(1.9) saturate(0.5)';
      ctx.translate(cx + shake, base + crouch);
      if (this.hitPulse > 0) ctx.scale(1.03, 0.97);
      ctx.scale(f, 1);
      var walk = st === 'charge' ? t * 28 : (st === 'idle' && Math.abs(this.vx) > 0) ? t * 8 : 0;
      var chitin = '#3d3a46', soft = '#8f6d62';
      var self = this;
      // ---- patas (6: tres por lado, las lejanas más oscuras) ----
      function legs(far) {
        for (var l = 0; l < 3; l++) {
          var hx = -40 + l * 30 + (far ? 8 : 0), hy = -46, ph = walk + l * 2.1 + (far ? Math.PI : 0);
          var lift = Math.max(0, Math.sin(ph)) * 10, fx = hx + 26 + Math.cos(ph) * 12 - (far ? 4 : 0), fy2 = -lift;
          var kn = { x: hx + 16 + Math.cos(ph) * 4, y: hy - 24 + crouch * 0.6 };
          var k2 = A.ik(kn.x, kn.y, fx, fy2, 26, 26, -1);
          var col = far ? '#26242d' : chitin;
          A.tube(ctx, hx, hy, kn.x, kn.y, far ? 10 : 12, col);
          A.tube(ctx, kn.x, kn.y, k2.jx, k2.jy, far ? 8 : 10, col);
          A.tube(ctx, k2.jx, k2.jy, k2.ex, k2.ey, far ? 4.5 : 6, col);
          ctx.fillStyle = far ? '#1a1820' : '#56505e';
          ctx.beginPath(); ctx.moveTo(kn.x - 2, kn.y - 3); ctx.lineTo(kn.x + 1, kn.y - 10); ctx.lineTo(kn.x + 3, kn.y - 2); ctx.fill();
        }
      }
      legs(true);
      // ---- cefalotórax acorazado que sale de la boca de la campana ----
      A.paint(ctx, function () { ctx.moveTo(-10, -44); ctx.quadraticCurveTo(20, -76, 56, -66); ctx.quadraticCurveTo(70, -52, 58, -38); ctx.quadraticCurveTo(24, -30, -10, -44); ctx.closePath(); }, chitin, 30, -76, 30, -34, { hi: 0.3, lo: 0.5 });
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1;
      for (var s2 = 0; s2 < 4; s2++) { ctx.beginPath(); ctx.moveTo(8 + s2 * 12, -62 + s2 * 2); ctx.quadraticCurveTo(14 + s2 * 12, -48, 6 + s2 * 12, -36); ctx.stroke(); }
      ctx.fillStyle = 'rgba(200,180,160,0.35)'; [[30, -64], [44, -62], [18, -58]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 2.4, 0, 7); ctx.fill(); });
      A.paint(ctx, function () { ctx.ellipse(-32, -40, 22, 12, 0.2, 0, 7); }, soft, -40, -50, -20, -30, { hi: 0.2, lo: 0.5 });
      // ---- campana (concha) ----
      ctx.save();
      ctx.translate(-28, -70); ctx.rotate(-1.2 + this.swing);
      var bellPath = function () {
        ctx.moveTo(-24, -50); ctx.quadraticCurveTo(-28, -66, 0, -68); ctx.quadraticCurveTo(28, -66, 24, -50);
        ctx.quadraticCurveTo(32, 8, 58, 34); ctx.lineTo(-58, 34); ctx.quadraticCurveTo(-32, 8, -24, -50); ctx.closePath();
      };
      ctx.beginPath(); bellPath();
      var bg = ctx.createLinearGradient(-58, 0, 58, 0);
      bg.addColorStop(0, '#2c3f3a'); bg.addColorStop(0.25, '#58786a'); bg.addColorStop(0.45, '#a08452'); bg.addColorStop(0.6, '#6d7d62'); bg.addColorStop(1, '#1f2c2a');
      ctx.fillStyle = bg; ctx.fill();
      ctx.strokeStyle = '#141c1a'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.save(); ctx.beginPath(); bellPath(); ctx.clip();
      [[-2, 6], [18, 4], [26, 3]].forEach(function (b) {
        ctx.fillStyle = 'rgba(190,160,100,0.35)'; ctx.fillRect(-70, b[0], 140, b[1]);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-70, b[0] + b[1], 140, 1.2);
      });
      ctx.strokeStyle = 'rgba(40,30,20,0.55)'; ctx.lineWidth = 0.8;
      for (var g2 = -40; g2 < 40; g2 += 6) { ctx.beginPath(); ctx.moveTo(g2, 0); ctx.lineTo(g2 + 2, 3); ctx.lineTo(g2 + 4, 0); ctx.stroke(); }
      var rr = TL.rng(77);
      for (var pt = 0; pt < 14; pt++) { ctx.fillStyle = 'rgba(110,170,140,' + (0.15 + rr() * 0.2) + ')'; ctx.beginPath(); ctx.ellipse(-50 + rr() * 100, -60 + rr() * 90, 4 + rr() * 10, 3 + rr() * 6, rr() * 3, 0, 7); ctx.fill(); }
      A.hatch(ctx, -60, -70, 120, 110, 3, 0.5, '#000', 0.08, 0.5);
      if (self.phase >= 2) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(140,255,225,' + (0.55 + Math.sin(t * 6) * 0.25) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-8, -55); ctx.lineTo(4, -30); ctx.lineTo(-6, -10); ctx.lineTo(10, 14);
        if (self.phase >= 3) { ctx.moveTo(20, -40); ctx.lineTo(28, -8); ctx.lineTo(18, 22); ctx.moveTo(-20, -20); ctx.lineTo(-34, 16); }
        ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      A.paint(ctx, function () { ctx.rect(-9, -78, 18, 11); }, '#4c5f56', -9, 0, 9, 0, {});
      ctx.strokeStyle = '#2a2f2c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -82, 6, Math.PI, 0); ctx.stroke();
      [[-14, -40, 4], [-32, 10, 5], [30, 2, 4], [16, -50, 3], [-42, 26, 4], [40, 24, 3]].forEach(function (q) {
        A.paint(ctx, function () { ctx.moveTo(q[0] - q[2], q[1]); ctx.lineTo(q[0] - q[2] * 0.4, q[1] - q[2] * 1.3); ctx.lineTo(q[0] + q[2] * 0.4, q[1] - q[2] * 1.3); ctx.lineTo(q[0] + q[2], q[1]); ctx.closePath(); }, '#a39a88', q[0] - q[2], 0, q[0] + q[2], 0, { lw: 0.6 });
      });
      ctx.strokeStyle = 'rgba(50,80,55,0.9)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-52, 32); ctx.bezierCurveTo(-60 + Math.sin(t * 2) * 5, 46, -50, 56, -56 + Math.sin(t * 1.7) * 4, 72);
      ctx.moveTo(44, 32); ctx.bezierCurveTo(52 + Math.sin(t * 2.3) * 5, 44, 44, 54, 50, 66); ctx.stroke();
      ctx.strokeStyle = '#2e3332'; ctx.lineWidth = 1.6;
      for (var ch = 0; ch < 5; ch++) { ctx.beginPath(); ctx.ellipse(-6 - ch * 5, -84 + ch * 2 + Math.sin(t * 2 + ch) * 0.5, 3, 2, 0.3, 0, 7); ctx.stroke(); }
      var mouthGlow = st === 'bubbleTele' ? Math.min(1, this.t / 0.6) : st === 'bubble' ? 0.8 : st === 'summonTele' ? 0.9 : 0;
      ctx.fillStyle = '#0c1212'; ctx.beginPath(); ctx.ellipse(0, 34, 57, 8, 0, 0, 7); ctx.fill();
      if (mouthGlow > 0) {
        ctx.globalCompositeOperation = 'lighter';
        A.glow(ctx, 0, 34, 60, st === 'summonTele' ? '#c8b0ff' : '#90f0e0', mouthGlow * 0.8);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.strokeStyle = '#8a7448'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 34, 57, 8, 0, 0, 7); ctx.stroke();
      if (st === 'tollTele' || st === 'toll') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(200,255,240,' + (0.35 + Math.sin(t * 25) * 0.25) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -10, 72 + Math.sin(t * 12) * 6, 0, 7); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      legs(false);
      // ---- ojo-farol en pedúnculo ----
      var eyeX = 60, eyeY = -96 + Math.sin(t * 2) * 3 + crouch * 0.5;
      A.tube(ctx, 44, -62, 52, -80, 5, chitin); A.tube(ctx, 52, -80, eyeX, eyeY + 6, 4, chitin);
      var tele = st === 'chargeTele' || st === 'slamTele' || st === 'rainTele';
      ctx.globalCompositeOperation = 'lighter';
      A.glow(ctx, eyeX, eyeY, tele ? 30 : 22, tele ? '#fff4dc' : '#ffc870', tele ? 0.75 : 0.5);
      ctx.globalCompositeOperation = 'source-over';
      A.paint(ctx, function () { ctx.arc(eyeX, eyeY, 8, 0, 7); }, tele ? '#fff6e0' : '#ffc870', eyeX - 6, eyeY - 6, eyeX + 6, eyeY + 6, { hi: 0.5, lo: 0.2 });
      ctx.fillStyle = '#1a1210'; ctx.beginPath(); ctx.ellipse(eyeX + 2, eyeY, 1.8, tele ? 3 : 5.5, 0, 0, 7); ctx.fill();
      A.tube(ctx, 48, -42, 64, -30, 5, chitin);
      A.paint(ctx, function () { ctx.ellipse(70, -28, 8, 5, 0.4, 0, 7); }, '#5a4a4e', 64, -32, 76, -24, {});
      ctx.restore();
      this.eyeX = cx + shake + eyeX * f; this.eyeY = base + crouch + eyeY;
      this.drawClaw(ctx, t, base);
      ctx.filter = 'none';
      if (this.water > 0) {
        var wy = fy - 18 * this.water;
        var wg = ctx.createLinearGradient(0, wy, 0, fy + 4); wg.addColorStop(0, 'rgba(60,100,120,0.35)'); wg.addColorStop(1, 'rgba(30,50,70,0.6)');
        ctx.fillStyle = wg; ctx.fillRect(L.arenaMin, wy, L.arenaMax - L.arenaMin, fy - wy + 4);
        ctx.strokeStyle = 'rgba(210,230,245,0.6)'; ctx.lineWidth = 1; ctx.beginPath();
        for (var x = L.arenaMin; x <= L.arenaMax; x += 10) ctx.lineTo(x, wy + Math.sin(t * 2 + x * 0.04) * 1.6);
        ctx.stroke();
      }
    },
    drawClaw: function (ctx, t, base) {
      var A = TL.Art, f = this.facing, st = this.state;
      var sx = this.cx + f * 46, sy = base - 58;
      var tx, ty, open = 0.3;
      if (st === 'slamTele') { var k = Math.min(1, this.t / 0.5); tx = TL.lerp(sx + f * 50, this.slamX, k * 0.55); ty = sy - 110 * k; open = 0.85; }
      else if (st === 'slam') { var k2 = Math.min(1, this.t / 0.1); tx = TL.lerp(TL.lerp(sx + f * 50, this.slamX, 0.55), this.slamX, k2); ty = TL.lerp(sy - 110, this.floor - 22, k2); open = 0.1; }
      else if (st === 'stunned') { tx = sx + f * 60; ty = base - 18; open = 0.5; }
      else if (st === 'dying') { tx = sx + f * 64; ty = base - 10; open = 0.6; }
      else { tx = sx + f * 74 + Math.sin(t * 2) * 5; ty = sy + 14 + Math.sin(t * 1.5) * 4; }
      var d = Math.hypot(tx - sx, ty - sy), seg = Math.max(40, d * 0.56);
      var j = A.ik(sx, sy, tx, ty, seg, seg, f > 0 ? -1 : 1);
      var col = '#3d3a46';
      A.tube(ctx, sx, sy, j.jx, j.jy, 20, col);
      A.tube(ctx, j.jx, j.jy, j.ex, j.ey, 16, col);
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.2;
      for (var q = 0.2; q < 0.95; q += 0.25) { [[sx, sy, j.jx, j.jy, 10], [j.jx, j.jy, j.ex, j.ey, 8]].forEach(function (S) { var px = S[0] + (S[2] - S[0]) * q, py = S[1] + (S[3] - S[1]) * q, dx = S[2] - S[0], dy = S[3] - S[1], l = Math.hypot(dx, dy) || 1; ctx.beginPath(); ctx.moveTo(px - dy / l * S[4], py + dx / l * S[4]); ctx.lineTo(px + dy / l * S[4], py - dx / l * S[4]); ctx.stroke(); }); }
      ctx.fillStyle = '#56505e';
      [[sx, sy], [j.jx, j.jy]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 10, 0, 7); ctx.fill(); ctx.strokeStyle = '#18161c'; ctx.lineWidth = 1; ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(j.jx - 3, j.jy - 4); ctx.lineTo(j.jx + 2, j.jy - 16); ctx.lineTo(j.jx + 5, j.jy - 3); ctx.fill();
      var ang = Math.atan2(j.ey - j.jy, j.ex - j.jx);
      ctx.save(); ctx.translate(j.ex, j.ey); ctx.rotate(ang);
      if (this.flash > 0) ctx.filter = 'brightness(1.9) saturate(0.5)';
      A.paint(ctx, function () { ctx.ellipse(12, 0, 24, 15, 0, 0, 7); }, '#5b4048', 0, -15, 0, 15, { hi: 0.3, lo: 0.5 });
      ctx.fillStyle = 'rgba(200,180,160,0.3)'; ctx.beginPath(); ctx.arc(6, -6, 3, 0, 7); ctx.arc(16, -8, 2, 0, 7); ctx.fill();
      function jaw(sgn, o) {
        A.paint(ctx, function () {
          ctx.moveTo(28, sgn * 4); ctx.quadraticCurveTo(48, sgn * (14 + o * 18), 58, sgn * (2 + o * 10));
          for (var i = 0; i < 4; i++) ctx.lineTo(54 - i * 6, sgn * (2 + o * 7 - (i % 2) * 2.5));
          ctx.lineTo(30, sgn * 1); ctx.closePath();
        }, '#6e4f55', 30, sgn * 12, 30, 0, { hi: 0.3, lo: 0.5 });
      }
      jaw(-1, open); jaw(1, open * 0.6);
      if (st === 'slamTele') { ctx.globalCompositeOperation = 'lighter'; A.glow(ctx, 22, 0, 40, '#ffe6a8', 0.4 + Math.sin(t * 30) * 0.2); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
    }
  };
})();
