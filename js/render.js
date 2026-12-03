'use strict';
// TIDELIGHT — motor de render: iluminación dinámica, reflejos en el agua, niebla,
// lluvia, relámpagos, primer plano y postproceso (gradación de color, grano, viñeta).
(function () {
  var W = TL.W, H = TL.H, TS = TL.TS, Art = TL.Art;
  var LW = W / 2, LH = H / 2;
  var R = TL.Render = {
    init: function () {
      this.light = Art.mk(LW, LH); this.lc = this.light.getContext('2d'); this.glowC = Art.mk(LW, LH); this.gc = this.glowC.getContext('2d');
      this.fogs = {}; this.fores = {};
      this.lightning = 0; this.nextBolt = 6;
    },
    // ---------- niebla (franjas difusas pre-renderizadas) ----------
    fog: function (key) {
      if (this.fogs[key]) return this.fogs[key];
      var P = Art.pal[key], c = Art.mk(W * 2, 220), x = c.getContext('2d'), r = TL.rng(key.length * 3 + 1);
      x.filter = 'blur(16px)';
      for (var i = 0; i < 26; i++) Art.blob(x, r() * W * 2, 110 + (r() - 0.5) * 80, 90 + r() * 160, 18 + r() * 26, P.fog, 0.35, r);
      x.filter = 'none';
      return (this.fogs[key] = c);
    },
    // ---------- siluetas de primer plano (paralaje > 1) ----------
    fore: function (key) {
      if (this.fores[key]) return this.fores[key];
      var c = Art.mk(W * 3, H), x = c.getContext('2d'), r = TL.rng(key.length * 11 + 2);
      var col = key === 'cistern' ? '#050b0c' : key === 'cliff' ? '#0d0b12' : '#151917';
      x.fillStyle = col; x.strokeStyle = col;
      for (var i = 0; i < 6; i++) {
        var px = 150 + i * W * 3 / 6 + r() * 200;
        if (key === 'cistern' && i % 2) { // cadenas y raíces colgando desde arriba
          x.lineWidth = 3; for (var k = 0; k < 90 + r() * 80; k += 9) { x.beginPath(); x.ellipse(px, k, 3, 5, 0, 0, 7); x.stroke(); }
          continue;
        }
        if (key === 'flats' && i % 3 === 1) { // algas altas
          x.lineWidth = 4; for (k = 0; k < 4; k++) { var bx = px + k * 8; x.beginPath(); x.moveTo(bx, H); x.bezierCurveTo(bx + 14, H - 60, bx - 12, H - 100, bx + 6, H - 140 - r() * 40); x.stroke(); }
          continue;
        }
        x.beginPath(); x.moveTo(px - 80, H); x.quadraticCurveTo(px - 50, H - 40 - r() * 30, px, H - 50 - r() * 40); x.quadraticCurveTo(px + 60, H - 40, px + 100, H); x.fill();
      }
      return (this.fores[key] = c);
    },

    // ---------- reflejo: copia invertida de la franja de pantalla sobre el agua ----------
    reflect: function (ctx, sx, sy, w, depth, t) {
      var q = TL.gfx();
      if (TL.settings.reducedFx || q === 0) return;
      var hgt = Math.min(depth, q === 2 ? 110 : 70, sy);
      if (hgt <= 4 || sx > W || sx + w < 0) return;
      var x0 = Math.max(0, Math.floor(sx)), x1 = Math.min(W, Math.ceil(sx + w)), ww = x1 - x0;
      if (ww <= 0) return;
      // OPTIMIZACIÓN: se copia la franja de pantalla UNA vez a un búfer y las tiras se leen
      // de ahí. Antes cada tira leía del propio canvas (37 lecturas por fotograma), lo que
      // obligaba al navegador a vaciar la cola de dibujo cada vez y costaba ~60 ms.
      var sh = Math.ceil(hgt) + 3, top = Math.max(0, Math.floor(sy - sh));
      if (!this.rbuf) { this.rbuf = Art.mk(W, 120); this.rbc = this.rbuf.getContext('2d'); }
      var b = this.rbc, n = Math.floor(sy) - top;
      b.clearRect(0, 0, ww, n);
      b.drawImage(ctx.canvas, x0, top, ww, n, 0, 0, ww, n);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 0.3;
      var step = q === 2 ? 3 : 6;
      for (var i = 0; i < hgt; i += step) {
        var src = n - i - step; if (src < 0) break;
        var off = Math.sin(t * 2.2 + i * 0.18) * (1 + i * 0.03);
        ctx.drawImage(this.rbuf, 0, src, ww, step, x0 + off, sy + i, ww, step);
      }
      ctx.restore();
    },

    // ---------- luces ----------
    ambient: function (L) {
      var a = Art.pal[L.zone.palette].ambient.slice();
      if (L.boss && L.boss.active) { var k = L.boss.phase === 3 ? 0.62 : L.boss.phase === 2 ? 0.75 : 0.85; a = a.map(function (v) { return v * k; }); }
      if (this.lightning > 0) a = a.map(function (v) { return Math.min(255, v + 120 * R.lightning); });
      return a;
    },
    gather: function (L, t) {
      var out = [], P = L.player, i;
      var dark = L.zone.palette !== 'flats';
      if (!P.dead) out.push({ x: P.cx, y: P.y + 12, r: dark ? 150 : 90, c: [255, 214, 170], i: dark ? 0.55 : 0.25 });
      if (P.gemW && !P.dead) out.push({ x: P.gemW.x, y: P.gemW.y, r: 70 + (P.auraK || 0) * 22, c: [120, 240, 220], i: 0.45 + (P.auraK || 0) * 0.1 });
      if (P.chargeHeld && P.chargeT > 0.2) out.push({ x: P.cx + P.facing * 22, y: P.y + 14, r: 90, c: [140, 255, 230], i: Math.min(1, P.chargeT / P.chargeNeed) });
      for (i = 0; i < L.objects.length; i++) {
        var o = L.objects[i];
        if (o.type === 'faro') out.push({ x: o.x + o.w / 2, y: o.y + 10, r: o.lit ? 260 : 60, c: o.lit ? [255, 215, 150] : [200, 210, 220], i: o.lit ? 0.9 : 0.3 });
        else if (o.type === 'fragment') out.push({ x: o.x + o.w / 2, y: o.y + o.h / 2, r: 150, c: [140, 250, 225], i: 0.9 });
        else if (o.type === 'heal') out.push({ x: o.x + o.w / 2, y: o.y + o.h / 2, r: 60, c: [140, 240, 220], i: 0.6 });
        else if (o.type === 'sign' && o.near) out.push({ x: o.x + 16, y: o.y, r: 50, c: [255, 220, 160], i: 0.5 });
      }
      for (i = 0; i < L.props.length; i++) { var pl = Art.propLight(L.props[i]); if (pl) out.push(pl); }
      for (i = 0; i < L.movers.length; i++) { var m = L.movers[i]; out.push({ x: m.x + m.w / 2, y: m.y - 21, r: 90, c: [255, 205, 140], i: 0.7, flick: true }); }
      for (i = 0; i < L.enemies.length; i++) {
        var e = L.enemies[i], tele = e.state === 'tele';
        if (e.type === 'jelly') out.push({ x: e.cx, y: e.y + 10, r: 110, c: tele || e.state === 'pulse' ? [255, 225, 160] : [190, 170, 255], i: tele || e.state === 'pulse' ? 1 : 0.55 });
        else if (e.type === 'sentinel') out.push({ x: e.cx + e.facing * 3, y: e.y + 8, r: tele ? 120 : 60, c: tele ? [255, 230, 170] : [120, 240, 215], i: 0.7 });
        else if (e.type === 'barnacle' && e.open > 0.2) out.push({ x: e.cx, y: e.y + 4, r: 70, c: [255, 180, 110], i: e.open * 0.7 });
        else if (tele) out.push({ x: e.cx, y: e.cy, r: 60, c: [255, 230, 170], i: 0.6 });
      }
      for (i = 0; i < L.projectiles.length; i++) {
        var p = L.projectiles[i];
        if (p.kind === 'pwave') out.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, r: 120, c: [140, 250, 230], i: 0.9 });
        else if (p.kind === 'bubble' || p.kind === 'shock') out.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, r: 70, c: [150, 230, 240], i: 0.5 });
        else if (p.kind === 'pellet') out.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, r: 40, c: [255, 190, 120], i: 0.5 });
      }
      var B = L.boss;
      if (B && B.state !== 'dormant') {
        var tele2 = /Tele$/.test(B.state);
        out.push({ x: B.eyeX || B.cx, y: B.eyeY || B.y, r: tele2 ? 210 : 160, c: tele2 ? [255, 240, 210] : [255, 200, 120], i: tele2 ? 0.9 : 0.7 });
        if (B.phase >= 2) out.push({ x: B.cx - B.facing * 20, y: B.y + 30, r: 200, c: [120, 240, 220], i: 0.35 * B.phase });
      }
      return out;
    },
    applyLighting: function (ctx, L, cam, t) {
      var lc = this.lc, a = this.ambient(L);
      lc.globalCompositeOperation = 'source-over';
      lc.fillStyle = 'rgb(' + (a[0] | 0) + ',' + (a[1] | 0) + ',' + (a[2] | 0) + ')'; lc.fillRect(0, 0, LW, LH);
      lc.globalCompositeOperation = 'lighter';
      var gc = this.gc; gc.globalCompositeOperation = 'source-over'; gc.clearRect(0, 0, LW, LH); gc.globalCompositeOperation = 'lighter';
      var lights = this.gather(L, t);
      for (var i = 0; i < lights.length; i++) {
        var l = lights[i], x = (l.x - cam.x) / 2, y = (l.y - cam.y) / 2, r = l.r / 2;
        if (x < -r || x > LW + r || y < -r || y > LH + r) continue;
        var it = l.i * (l.flick ? 0.88 + Math.sin(t * 13 + l.x) * 0.06 + Math.sin(t * 7.7 + l.y) * 0.06 : 1);
        var g = lc.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(' + l.c[0] + ',' + l.c[1] + ',' + l.c[2] + ',' + Math.min(1, it) + ')');
        g.addColorStop(0.45, 'rgba(' + l.c[0] + ',' + l.c[1] + ',' + l.c[2] + ',' + Math.min(1, it) * 0.35 + ')');
        g.addColorStop(1, 'rgba(' + l.c[0] + ',' + l.c[1] + ',' + l.c[2] + ',0)');
        lc.fillStyle = g; lc.fillRect(x - r, y - r, r * 2, r * 2);
        if (it > 0.5) { gc.fillStyle = g; gc.fillRect(x - r, y - r, r * 2, r * 2); }
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.light, 0, 0, W, H);
      // halo aditivo suave (bloom aproximado) de las luces intensas
      // OPTIMIZACIÓN: antes se aplicaba filter:blur(8px) a pantalla completa en cada fotograma.
      // Ahora se reduce el halo a 1/8 de resolución y se amplía con suavizado bilineal,
      // que da un desenfoque parecido por una fracción del coste.
      if (!TL.settings.reducedFx && TL.gfx() > 0) {
        if (!this.bloomC) { this.bloomC = Art.mk(LW / 4, LH / 4); this.bc = this.bloomC.getContext('2d'); }
        var bc = this.bc; bc.clearRect(0, 0, LW / 4, LH / 4); bc.imageSmoothingEnabled = true; bc.drawImage(this.glowC, 0, 0, LW / 4, LH / 4);
        ctx.imageSmoothingEnabled = true;
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = L.zone.palette === 'flats' ? 0.08 : 0.2;
        ctx.drawImage(this.bloomC, 0, 0, W, H);
      }
      ctx.restore();
      this.lights = lights.length;
    },

    // ---------- clima ----------
    weather: function (ctx, L, cam, t, dt) {
      var key = L.zone.palette, red = TL.settings.reducedFx;
      // niebla baja con paralaje
      var fog = this.fog(key);
      ctx.save(); ctx.globalAlpha = key === 'cistern' ? 0.2 : key === 'flats' ? 0.06 : 0.12;
      var fx = -((cam.x * 0.6 + t * 8) % fog.width);
      ctx.drawImage(fog, fx, H - 190); ctx.drawImage(fog, fx + fog.width, H - 190);
      ctx.globalAlpha *= 0.6; var fx2 = -((cam.x * 0.3 + t * 4) % fog.width);
      ctx.drawImage(fog, fx2, H * 0.25); ctx.drawImage(fog, fx2 + fog.width, H * 0.25);
      ctx.restore();
      if (key === 'cliff') {
        // lluvia en dos capas, inclinada por el viento
        var wind = (L.windForce || 0) * 0.06, n = red || TL.gfx() === 0 ? 30 : TL.gfx() === 1 ? 50 : 80;
        ctx.save(); ctx.lineWidth = 1;
        for (var layer = 0; layer < 2; layer++) {
          ctx.strokeStyle = layer ? 'rgba(210,220,240,0.16)' : 'rgba(190,200,230,0.09)';
          var sp = layer ? 900 : 600, len = layer ? 16 : 10;
          ctx.beginPath();
          for (var i = 0; i < n / (layer + 1); i++) {
            var rx = ((i * 97.3 + t * (sp * 0.15 - wind * 40) - cam.x * (layer ? 1 : 0.5)) % (W + 80) + W + 80) % (W + 80) - 40;
            var ry = ((i * 53.7 + t * sp - cam.y * (layer ? 1 : 0.5)) % (H + 40) + H + 40) % (H + 40) - 20;
            ctx.moveTo(rx, ry); ctx.lineTo(rx - 3 + wind * 3, ry + len);
          }
          ctx.stroke();
        }
        ctx.restore();
        // relámpagos ocasionales
        this.nextBolt -= dt;
        if (this.nextBolt <= 0) { this.nextBolt = 7 + Math.random() * 9; if (!red) { this.lightning = 1; TL.Audio.play('thunder'); } }
        this.lightning = Math.max(0, this.lightning - dt * 2.5);
      } else this.lightning = 0;
    },
    foreground: function (ctx, L, cam) {
      if (TL.settings.reducedFx || TL.gfx() === 0) return;
      var f = this.fore(L.zone.palette), ox = -((cam.x * 1.25) % f.width);
      ctx.save(); ctx.globalAlpha = 0.7;
      var oy = 70 + Math.min(40, (L.h * TS - H - cam.y) * 0.25);
      ctx.drawImage(f, ox, oy); ctx.drawImage(f, ox + f.width, oy);
      ctx.restore();
    },
    post: function (ctx, key, red) {
      var P = Art.pal[key] || Art.pal.flats;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = P.gradeA;
      ctx.fillStyle = P.grade; ctx.fillRect(0, 0, W, H);
      ctx.restore();
      if (this.lightning > 0) { ctx.save(); ctx.globalAlpha = this.lightning * 0.18; ctx.fillStyle = '#e8ecff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      Art.drawOverlay(ctx, red);
    }
  };
})();
