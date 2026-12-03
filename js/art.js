'use strict';
// TIDELIGHT — arte generado por código (v2): sombreado por degradados, personajes articulados
// con cinemática inversa, terreno texturizado con ruido, fondos con perspectiva atmosférica.
(function () {
  var TS = TL.TS, W = TL.W, H = TL.H, clamp = TL.clamp;
  var INK = '#2b2530';
  var FONT = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
  var UIC = '#e6dcc6', GOLD = '#cfae6a';
  var Art = TL.Art = { INK: INK, FONT: FONT, UIC: UIC, GOLD: GOLD, DARK: '#2a2420' };

  // ------------------------------------------------------------------
  // utilidades de color y dibujo
  // ------------------------------------------------------------------
  var cache = {};
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hex(c) { return '#' + c.map(function (v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function shade(h, a) { // a<0 oscurece, a>0 aclara (devuelve hex)
    var k = h + a; if (cache[k]) return cache[k];
    var c = rgb(h), t = a < 0 ? 0 : 255, p = Math.abs(a);
    return (cache[k] = hex([c[0] + (t - c[0]) * p, c[1] + (t - c[1]) * p, c[2] + (t - c[2]) * p]));
  }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]); }
  function rgba(h, a) { var c = rgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  Art.shade = shade; Art.mix = mix; Art.rgba = rgba;
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  Art.mk = mk;

  // relleno con luz de arriba-delante a sombra de abajo-detrás, contorno del mismo tono
  function paint(ctx, fn, col, x0, y0, x1, y1, o) {
    o = o || {};
    ctx.beginPath(); fn();
    var g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, shade(col, o.hi == null ? 0.2 : o.hi)); g.addColorStop(0.5, col); g.addColorStop(1, shade(col, -(o.lo == null ? 0.38 : o.lo)));
    ctx.fillStyle = g; ctx.fill();
    if (o.line !== false) { ctx.lineWidth = o.lw || 0.9; ctx.strokeStyle = o.stroke || shade(col, -0.6); ctx.stroke(); }
  }
  Art.paint = paint;
  // compatibilidad: forma con relleno plano y contorno oscuro fino
  Art.shape = function (ctx, fill, fn, lw) {
    ctx.beginPath(); fn(); ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = Math.min(lw || 1, 1.4); ctx.strokeStyle = fill[0] === '#' ? shade(fill, -0.6) : 'rgba(30,24,34,0.8)'; ctx.stroke();
  };
  // tubo sombreado (extremidades, astas, patas)
  function tube(ctx, x0, y0, x1, y1, w, col, hl) {
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
    ctx.strokeStyle = shade(col, -0.6); ctx.lineWidth = w + 1.4; ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    if (hl !== false && w > 1.6) {
      var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, ox = dy / l * w * 0.2, oy = -dx / l * w * 0.2;
      ctx.beginPath(); ctx.moveTo(x0 + ox, y0 + oy); ctx.lineTo(x1 + ox, y1 + oy);
      ctx.strokeStyle = shade(col, 0.25); ctx.lineWidth = w * 0.3; ctx.stroke();
    }
  }
  Art.tube = tube;
  // cinemática inversa de dos segmentos; bend = ±1 elige hacia dónde se dobla la articulación
  function ik(ax, ay, bx, by, l1, l2, bend) {
    var dx = bx - ax, dy = by - ay, d = Math.sqrt(dx * dx + dy * dy);
    d = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
    var a = Math.atan2(dy, dx), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), ang = a + bend * Math.acos(c);
    return { jx: ax + Math.cos(ang) * l1, jy: ay + Math.sin(ang) * l1, ex: ax + Math.cos(a) * d, ey: ay + Math.sin(a) * d };
  }
  Art.ik = ik;
  function glow(ctx, x, y, r, col, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
  }
  Art.glow = glow;
  Art.blob = function (ctx, x, y, rx, ry, color, alpha, r) {
    for (var l = 0; l < 3; l++) {
      ctx.beginPath();
      var n = 16;
      for (var i = 0; i <= n; i++) {
        var a = i / n * Math.PI * 2, k = 0.82 + r() * 0.26;
        var px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.globalAlpha = alpha * (l === 0 ? 1 : 0.45); ctx.fillStyle = color; ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
  Art.hatch = function (ctx, x, y, w, h, gap, ang, color, alpha, lw) {
    ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = lw || 0.6; ctx.beginPath();
    var d = w + h, dx = Math.cos(ang), dy = Math.sin(ang);
    for (var s = -d; s < d; s += gap) { var cx = x + w / 2 + s * -dy, cy = y + h / 2 + s * dx; ctx.moveTo(cx - dx * d, cy - dy * d); ctx.lineTo(cx + dx * d, cy + dy * d); }
    ctx.stroke(); ctx.restore();
  };

  // ------------------------------------------------------------------
  // paletas (más apagadas y naturalistas)
  // ------------------------------------------------------------------
  Art.pal = {
    flats: {
      sky: ['#c9cfc8', '#dfd8c6', '#e9d9b8'], haze: '#d8d6c8', sea: '#5f8c88', seaDark: '#3e6463', far: '#8fa3a0', mid: '#6f7d79', near: '#4c5552',
      stone: '#9a9282', stoneDark: '#5d574d', top: '#c4b58f', deco: '#4f6b48', ink: '#2c2b2a', water: '#3f716f', waterTop: '#cfe3dc',
      wood: '#6b5644', glow: '#ffd9a0', ambient: [238, 232, 222], grade: '#e9c995', gradeA: 0.18, fog: '#e4e2d6'
    },
    cistern: {
      sky: ['#0b1619', '#10252a', '#173539'], haze: '#1c3c40', sea: '#173d40', seaDark: '#0c2427', far: '#1a3438', mid: '#14292d', near: '#0b1a1d',
      stone: '#4c5f5b', stoneDark: '#22302f', top: '#5f7a6c', deco: '#6fd8bd', ink: '#0a1214', water: '#1c5559', waterTop: '#8fe3d6',
      wood: '#4e4234', glow: '#9ff0dc', ambient: [74, 98, 106], grade: '#2d7a7a', gradeA: 0.25, fog: '#2c5a5c'
    },
    cliff: {
      sky: ['#2a2b44', '#6b5266', '#c58a6c'], haze: '#8a6f7a', sea: '#3c4b62', seaDark: '#252f42', far: '#5d5466', mid: '#3f3a4a', near: '#262330',
      stone: '#6c6668', stoneDark: '#37323a', top: '#6f7d5e', deco: '#55684a', ink: '#1d1a22', water: '#2d4559', waterTop: '#b7c6d6',
      wood: '#5a4a3c', glow: '#ffc98a', ambient: [178, 156, 168], grade: '#b06a6a', gradeA: 0.16, fog: '#a08a98'
    }
  };

  // ------------------------------------------------------------------
  // grano y viñeta
  // ------------------------------------------------------------------
  Art.initOverlays = function () {
    var g = mk(160, 160), c = g.getContext('2d'), r = TL.rng(99), img = c.createImageData(160, 160);
    for (var i = 0; i < img.data.length; i += 4) { var v = r() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    c.putImageData(img, 0, 0); Art.grain = g;
    var v = mk(W, H), vc = v.getContext('2d');
    var gr = vc.createRadialGradient(W / 2, H * 0.48, H * 0.3, W / 2, H / 2, H * 1.0);
    gr.addColorStop(0, 'rgba(10,8,14,0)'); gr.addColorStop(0.7, 'rgba(10,8,14,0.18)'); gr.addColorStop(1, 'rgba(10,8,14,0.62)');
    vc.fillStyle = gr; vc.fillRect(0, 0, W, H); Art.vignette = v;
  };
  Art.drawOverlay = function (ctx, reduced) {
    if (!Art.grainPat) Art.grainPat = ctx.createPattern(Art.grain, 'repeat');
    ctx.save();
    if (!reduced && TL.gfx() === 2) { // grano: solo en calidad alta (mezcla «overlay» a pantalla completa)
      ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.07;
      ctx.translate(Math.floor(Math.random() * 160), Math.floor(Math.random() * 160));
      ctx.fillStyle = Art.grainPat; ctx.fillRect(-160, -160, W + 160, H + 160);
    }
    ctx.restore();
    ctx.drawImage(Art.vignette, 0, 0);
  };

  // ------------------------------------------------------------------
  // ruido de valor (texturas de piedra)
  // ------------------------------------------------------------------
  function noiseTex(size, period, seed, octaves) {
    var r = TL.rng(seed), out = new Float32Array(size * size);
    var amp = 1, tot = 0;
    for (var o = 0; o < octaves; o++) {
      var P = period << o, grid = new Float32Array(P * P);
      for (var i = 0; i < grid.length; i++) grid[i] = r();
      var cell = size / P;
      for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
        var gx = x / cell, gy = y / cell, x0 = Math.floor(gx), y0 = Math.floor(gy), fx = gx - x0, fy = gy - y0;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        var a = grid[(y0 % P) * P + x0 % P], b = grid[(y0 % P) * P + (x0 + 1) % P], c = grid[((y0 + 1) % P) * P + x0 % P], d = grid[((y0 + 1) % P) * P + (x0 + 1) % P];
        out[y * size + x] += amp * (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy);
      }
      tot += amp; amp *= 0.5;
    }
    for (i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }
  function stoneTexture(P, key) {
    var S = 256, n = noiseTex(S, 4, key.length * 13 + 1, 5), n2 = noiseTex(S, 16, key.length * 7 + 9, 2);
    var c = mk(S, S), x = c.getContext('2d'), img = x.createImageData(S, S);
    var a = rgb(P.stoneDark), b = rgb(P.stone), r = TL.rng(5);
    for (var i = 0; i < S * S; i++) {
      var v = n[i], strata = key === 'cliff' ? Math.sin((Math.floor(i / S) + n[i] * 30) * 0.35) * 0.08 : 0;
      var t = clamp((v - 0.3) * 1.7 + (n2[i] - 0.5) * 0.25 + strata, 0, 1);
      var sp = r() < 0.02 ? (r() - 0.5) * 50 : 0;
      img.data[i * 4] = a[0] + (b[0] - a[0]) * t + sp; img.data[i * 4 + 1] = a[1] + (b[1] - a[1]) * t + sp; img.data[i * 4 + 2] = a[2] + (b[2] - a[2]) * t + sp; img.data[i * 4 + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }

  // ------------------------------------------------------------------
  // FONDOS: capas con perspectiva atmosférica y piezas únicas
  // ------------------------------------------------------------------
  Art.buildBackground = function (key) {
    var P = Art.pal[key], r = TL.rng(key.length * 77 + 5), layers = [], BW = W * 2;
    var sky = mk(W, H), c = sky.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, P.sky[0]); g.addColorStop(0.6, P.sky[1]); g.addColorStop(1, P.sky[2]);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.filter = 'blur(14px)';
    if (key === 'flats') {
      glow(c, 700, 150, 260, '#fff1d0', 0.55);
      for (var i = 0; i < 12; i++) Art.blob(c, r() * W, 30 + r() * 200, 90 + r() * 140, 10 + r() * 18, i % 3 ? '#f3efe4' : '#b9bdb6', 0.32, r);
    } else if (key === 'cliff') {
      glow(c, 250, 340, 300, '#ffb886', 0.5);
      for (i = 0; i < 14; i++) { var cy = 40 + r() * 260; Art.blob(c, r() * W, cy, 120 + r() * 150, 12 + r() * 22, cy > 200 ? '#c98774' : '#4a4060', 0.4, r); }
    } else {
      for (i = 0; i < 8; i++) glow(c, r() * W, r() * H * 0.6, 160, '#2c6a6a', 0.25);
    }
    c.filter = 'none';
    layers.push({ c: sky, f: 0, fixed: true });

    function band(f, depth, draw, opts) {
      var cv = mk(BW, H), cc = cv.getContext('2d');
      draw(cc);
      // perspectiva atmosférica: mezcla hacia el color de la bruma
      if (depth > 0) { cc.globalCompositeOperation = 'source-atop'; cc.fillStyle = rgba(P.haze, depth); cc.fillRect(0, 0, BW, H); cc.globalCompositeOperation = 'source-over'; }
      if (opts && opts.blur) { var b = mk(BW, H), bc = b.getContext('2d'); bc.filter = 'blur(' + opts.blur + 'px)'; bc.drawImage(cv, 0, 0); cv = b; }
      var L = { c: cv, f: f }; if (opts && opts.once) { L.once = true; L.x0 = opts.x0; }
      layers.push(L);
    }
    function masonry(cc, x, y, w, h, col, a) {
      cc.save(); cc.beginPath(); cc.rect(x, y, w, h); cc.clip();
      cc.strokeStyle = rgba(col, a); cc.lineWidth = 1;
      for (var yy = y; yy < y + h; yy += 9) {
        cc.beginPath(); cc.moveTo(x, yy); cc.lineTo(x + w, yy); cc.stroke();
        for (var xx = x + ((yy / 9) % 2) * 8; xx < x + w; xx += 16) { cc.beginPath(); cc.moveTo(xx, yy); cc.lineTo(xx, yy + 9); cc.stroke(); }
      }
      cc.restore();
    }

    if (key === 'flats') {
      band(0.05, 0.45, function (cc) { // horizonte, islas y el faro lejano
        cc.fillStyle = P.sea; cc.fillRect(0, 318, BW, H);
        var sg = cc.createLinearGradient(0, 318, 0, H); sg.addColorStop(0, rgba('#e8efe6', 0.5)); sg.addColorStop(0.2, rgba('#e8efe6', 0)); cc.fillStyle = sg; cc.fillRect(0, 318, BW, H - 318);
        for (var i = 0; i < 7; i++) {
          var x = i * BW / 7 + r() * 90, w = 120 + r() * 220, h = 18 + r() * 40;
          cc.fillStyle = P.far; cc.beginPath(); cc.moveTo(x - w / 2, 320);
          for (var k = 0; k <= 12; k++) cc.lineTo(x - w / 2 + w * k / 12, 320 - Math.sin(k / 12 * Math.PI) * h * (0.7 + r() * 0.4));
          cc.lineTo(x + w / 2, 320); cc.fill();
          if (i === 3) { cc.fillStyle = shade(P.far, -0.15); cc.fillRect(x - 2, 320 - h - 26, 5, 26); cc.fillRect(x - 3.5, 320 - h - 30, 8, 5); }
        }
        cc.strokeStyle = 'rgba(240,248,240,0.35)'; cc.lineWidth = 1;
        for (i = 0; i < 140; i++) { var sx = r() * BW, sy = 324 + Math.pow(r(), 1.6) * 210; cc.beginPath(); cc.moveTo(sx, sy); cc.lineTo(sx + 6 + r() * (sy - 300) * 0.25, sy); cc.stroke(); }
      }, { blur: 1 });
      band(0.18, 0.35, function (cc) { // acueducto en ruinas y farallones
        for (var i = 0; i < 3; i++) {
          var x = 140 + i * BW / 3 + r() * 120, top = 230 + r() * 30, n = 4 + Math.floor(r() * 3);
          cc.fillStyle = P.mid;
          cc.fillRect(x, top, n * 70, 22);
          for (var k = 0; k <= n; k++) { if (r() < 0.25 && k > 0 && k < n) continue; cc.fillRect(x + k * 70 - 8, top, 16, 420 - top); }
          masonry(cc, x - 8, top, n * 70 + 16, 420 - top, shade(P.mid, -0.4), 0.35);
          cc.globalCompositeOperation = 'destination-out';
          for (k = 0; k < n; k++) { cc.beginPath(); cc.arc(x + k * 70 + 35, top + 30, 27, Math.PI, 0); cc.lineTo(x + k * 70 + 62, 430); cc.lineTo(x + k * 70 + 8, 430); cc.fill(); }
          cc.globalCompositeOperation = 'source-over';
          // grieta y parte caída
          cc.clearRect(x + n * 70 - 40 + r() * 20, top - 5, 30, 30);
        }
        for (i = 0; i < 4; i++) { // farallones
          var fx = r() * BW, fw = 50 + r() * 60, fh = 120 + r() * 90;
          cc.fillStyle = shade(P.mid, -0.08); cc.beginPath(); cc.moveTo(fx, 430); cc.lineTo(fx + 8, 430 - fh); cc.lineTo(fx + fw * 0.6, 430 - fh - 12); cc.lineTo(fx + fw, 430 - fh * 0.7); cc.lineTo(fx + fw + 10, 430); cc.fill();
        }
        cc.fillStyle = shade(P.sea, -0.1); cc.fillRect(0, 425, BW, H);
      });
      band(0.4, 0.15, function (cc) { // esqueleto de ballena y pecio
        var bx = BW * 0.3;
        cc.strokeStyle = '#cfc6b2'; cc.lineCap = 'round';
        for (var k = 0; k < 9; k++) {
          var x = bx + k * 26, hgt = 120 - Math.abs(k - 3) * 9;
          cc.lineWidth = 7; cc.strokeStyle = '#8d8676'; cc.beginPath(); cc.moveTo(x, 470); cc.quadraticCurveTo(x + 30, 470 - hgt, x + 70, 470 - hgt * 0.75); cc.stroke();
          cc.lineWidth = 4; cc.strokeStyle = '#bdb4a0'; cc.stroke();
        }
        cc.lineWidth = 9; cc.strokeStyle = '#8d8676'; cc.beginPath(); cc.moveTo(bx - 20, 472); cc.lineTo(bx + 280, 466); cc.stroke();
        var wx = BW * 0.78; // pecio
        cc.fillStyle = '#4b4239'; cc.beginPath(); cc.moveTo(wx, 480); cc.quadraticCurveTo(wx + 20, 400, wx + 160, 380); cc.lineTo(wx + 175, 395); cc.quadraticCurveTo(wx + 60, 420, wx + 40, 480); cc.fill();
        cc.strokeStyle = '#2e2924'; cc.lineWidth = 2;
        for (k = 0; k < 7; k++) { cc.beginPath(); cc.moveTo(wx + 20 + k * 20, 470 - k * 6); cc.lineTo(wx + 30 + k * 20, 400 - k * 4); cc.stroke(); }
        cc.fillStyle = '#4b4239'; cc.fillRect(wx + 90, 300, 4, 90);
        for (k = 0; k < 14; k++) { cc.fillStyle = '#5c5444'; cc.fillRect(r() * BW, 455 + r() * 20, 4, 40 + r() * 40); } // pilotes
      });
    } else if (key === 'cistern') {
      band(0.1, 0.5, function (cc) { // columnata lejana en dos niveles
        for (var row = 0; row < 2; row++) {
          var top = row ? 60 : 150, cw = row ? 36 : 26, sp = row ? 150 : 110, col = row ? P.far : shade(P.far, 0.05);
          for (var x = 0; x < BW; x += sp) {
            cc.fillStyle = col; cc.fillRect(x, top, cw, H);
            cc.fillRect(x - 6, top, cw + 12, 10); cc.fillRect(x - 6, top + 230, cw + 12, 8);
            cc.strokeStyle = col; cc.lineWidth = 12; cc.beginPath(); cc.arc(x + cw + (sp - cw) / 2, top + 6, (sp - cw) / 2, Math.PI, 0); cc.stroke();
          }
        }
      }, { blur: 2 });
      band(0.22, 0.3, function (cc) { // estatua hundida y columnas rotas
        var sx = BW * 0.35;
        cc.fillStyle = P.mid;
        cc.beginPath(); cc.moveTo(sx - 90, H); cc.lineTo(sx - 80, 280); cc.quadraticCurveTo(sx - 70, 170, sx, 160); cc.quadraticCurveTo(sx + 75, 170, sx + 82, 280); cc.lineTo(sx + 95, H); cc.fill();
        cc.fillStyle = shade(P.mid, -0.35); cc.beginPath(); cc.ellipse(sx + 5, 250, 38, 48, 0, 0, 7); cc.fill(); // capucha (rostro en sombra)
        cc.fillStyle = shade(P.mid, 0.15); cc.beginPath(); cc.ellipse(sx + 8, 262, 16, 24, 0, 0, 7); cc.fill();
        cc.strokeStyle = shade(P.mid, -0.4); cc.lineWidth = 2; cc.beginPath(); cc.moveTo(sx + 20, 170); cc.lineTo(sx + 6, 230); cc.lineTo(sx + 26, 300); cc.stroke();
        for (var i = 0; i < 8; i++) {
          var x = r() * BW, hh = 60 + r() * 160;
          cc.fillStyle = P.mid; cc.fillRect(x, H - hh, 30, hh);
          cc.beginPath(); cc.moveTo(x, H - hh); cc.lineTo(x + 10, H - hh - 12); cc.lineTo(x + 22, H - hh - 4); cc.lineTo(x + 30, H - hh - 14); cc.lineTo(x + 30, H - hh); cc.fill();
        }
        cc.strokeStyle = shade(P.mid, -0.2); cc.lineWidth = 2; // cadenas
        for (i = 0; i < 10; i++) { var cx = r() * BW, len = 80 + r() * 160; for (var k = 0; k < len; k += 7) { cc.beginPath(); cc.ellipse(cx + Math.sin(k * 0.02) * 3, 40 + k, 2.5, 4, 0, 0, 7); cc.stroke(); } }
      });
      band(0.45, 0.08, function (cc) { // arcos cercanos y raíces
        for (var i = 0; i < 4; i++) {
          var x = i * BW / 4 + r() * 100;
          cc.fillStyle = P.near; cc.fillRect(x, 0, 60, H); cc.fillRect(x + 300, 0, 60, H);
          cc.beginPath(); cc.moveTo(x, 0); cc.lineTo(x + 360, 0); cc.lineTo(x + 360, 120); cc.arc(x + 210, 120, 150, 0, Math.PI, true); cc.lineTo(x, 0); cc.fill();
          masonry(cc, x, 0, 360, H, '#000000', 0.25);
        }
        cc.strokeStyle = '#1f3a33'; cc.lineWidth = 2;
        for (i = 0; i < 30; i++) { var rx = r() * BW, rl = 60 + r() * 140; cc.beginPath(); cc.moveTo(rx, 50); cc.bezierCurveTo(rx + 12, 50 + rl * 0.3, rx - 12, 50 + rl * 0.7, rx + 5, 50 + rl); cc.stroke(); }
      });
    } else {
      band(0.04, 0.35, function (cc) { // mar del ocaso con barcos y cortinas de lluvia
        cc.fillStyle = P.sea; cc.fillRect(0, 330, BW, H);
        var sg = cc.createLinearGradient(0, 330, 0, 420); sg.addColorStop(0, 'rgba(255,190,140,0.35)'); sg.addColorStop(1, 'rgba(255,190,140,0)'); cc.fillStyle = sg; cc.fillRect(0, 330, BW, 90);
        cc.strokeStyle = 'rgba(255,200,160,0.35)'; cc.lineWidth = 1;
        for (var i = 0; i < 100; i++) { var sx = r() * BW, sy = 334 + Math.pow(r(), 1.5) * 190; cc.beginPath(); cc.moveTo(sx, sy); cc.lineTo(sx + 5 + r() * 20, sy); cc.stroke(); }
        for (i = 0; i < 6; i++) {
          var bx = r() * BW, by = 336 + r() * 30, s = 0.6 + (by - 336) / 60;
          cc.fillStyle = '#2a2838'; cc.beginPath(); cc.moveTo(bx - 14 * s, by); cc.lineTo(bx + 14 * s, by); cc.lineTo(bx + 9 * s, by + 4 * s); cc.lineTo(bx - 9 * s, by + 4 * s); cc.fill();
          cc.fillRect(bx - 0.7, by - 22 * s, 1.4, 22 * s);
          cc.beginPath(); cc.moveTo(bx + 1, by - 20 * s); cc.lineTo(bx + 11 * s, by - 5 * s); cc.lineTo(bx + 1, by - 5 * s); cc.fill();
        }
        for (i = 0; i < 5; i++) { var rx = r() * BW, gg = cc.createLinearGradient(0, 120, 0, 340); gg.addColorStop(0, 'rgba(60,50,80,0)'); gg.addColorStop(1, 'rgba(60,50,80,0.35)'); cc.fillStyle = gg; cc.fillRect(rx, 120, 60 + r() * 120, 220); }
      }, { blur: 1 });
      band(0.16, 0.3, function (cc) { // acantilados estratificados
        for (var i = 0; i < 5; i++) {
          var x = i * BW / 5 + r() * 80, w = 220 + r() * 120, top = 170 + r() * 90;
          cc.fillStyle = P.mid; cc.beginPath(); cc.moveTo(x, H);
          for (var k = 0; k <= 10; k++) cc.lineTo(x + w * k / 10, top + Math.abs(Math.sin(k * 1.3 + i)) * 40 + (k === 0 || k === 10 ? 80 : 0));
          cc.lineTo(x + w, H); cc.fill();
          cc.save(); cc.clip(); cc.strokeStyle = 'rgba(0,0,0,0.25)'; cc.lineWidth = 1;
          for (var s = top; s < H; s += 7 + r() * 6) { cc.beginPath(); cc.moveTo(x, s); for (k = 0; k <= 10; k++) cc.lineTo(x + w * k / 10, s + Math.sin(k + s) * 3); cc.stroke(); }
          cc.restore();
        }
      });
      // el faro de Velaluz: pieza única que se acerca a medida que se avanza
      band(0.12, 0.2, function (cc) {
        var x = 300, base = 300;
        cc.fillStyle = P.near; cc.beginPath(); cc.moveTo(x - 160, H); cc.lineTo(x - 120, base + 40); cc.lineTo(x - 40, base); cc.lineTo(x + 60, base + 8); cc.lineTo(x + 170, base + 60); cc.lineTo(x + 200, H); cc.fill();
        var tg = cc.createLinearGradient(x - 18, 0, x + 18, 0); tg.addColorStop(0, '#8e8790'); tg.addColorStop(0.4, '#a79fa2'); tg.addColorStop(1, '#4e4855');
        cc.fillStyle = tg; cc.beginPath(); cc.moveTo(x - 20, base + 4); cc.lineTo(x - 13, base - 150); cc.lineTo(x + 13, base - 150); cc.lineTo(x + 20, base + 4); cc.fill();
        cc.fillStyle = '#3b3640'; cc.fillRect(x - 18, base - 156, 36, 6); cc.fillRect(x - 10, base - 182, 20, 26);
        cc.beginPath(); cc.moveTo(x - 13, base - 182); cc.lineTo(x, base - 196); cc.lineTo(x + 13, base - 182); cc.fill();
        cc.fillStyle = '#56505a'; cc.fillRect(x - 7, base - 178, 14, 18);
      }, { once: true, x0: 1150 });
    }
    return layers;
  };
  Art.drawBackground = function (ctx, layers, camX, camY, levelH) {
    for (var i = 0; i < layers.length; i++) {
      var L = layers[i];
      if (L.fixed) { ctx.drawImage(L.c, 0, 0); continue; }
      var oy = Math.round(-(camY - Math.max(0, levelH - H)) * L.f * 0.5);
      if (L.once) { ctx.drawImage(L.c, Math.round(L.x0 - camX * L.f), oy); continue; }
      var bw = L.c.width, ox = -((camX * L.f) % bw); if (ox > 0) ox -= bw;
      ctx.drawImage(L.c, Math.floor(ox), oy); ctx.drawImage(L.c, Math.floor(ox + bw), oy);
    }
  };

  // ------------------------------------------------------------------
  // TERRENO pre-renderizado + atrezo
  // ------------------------------------------------------------------
  Art.buildTerrain = function (lvl) {
    var key = lvl.zone.palette, P = Art.pal[key], T = TL.T, w = lvl.w, h = lvl.h, g = lvl.g;
    var cv = mk(w * TS, h * TS), c = cv.getContext('2d'), r = TL.rng(lvl.zone.id * 31 + 3);
    var at = function (x, y) { if (x < 0 || x >= w) return T.SOLID; if (y < 0 || y >= h) return 0; return g[y * w + x]; };
    var solid = function (x, y) { return at(x, y) === T.SOLID; };
    var open = function (x, y) { var t = at(x, y); return t !== T.SOLID && t !== T.BREAK; };
    var tex = c.createPattern(stoneTexture(P, key), 'repeat');
    // 1) silueta con esquinas erosionadas
    c.beginPath();
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      var px = x * TS, py = y * TS, k = 5 + r() * 7;
      var tl = open(x - 1, y) && open(x, y - 1), tr = open(x + 1, y) && open(x, y - 1), bl = open(x - 1, y) && open(x, y + 1) && y + 1 < h, br = open(x + 1, y) && open(x, y + 1) && y + 1 < h;
      c.moveTo(px + (tl ? k : 0), py); c.lineTo(px + TS - (tr ? k : 0) + 0.5, py);
      if (tr) c.lineTo(px + TS + 0.5, py + k);
      c.lineTo(px + TS + 0.5, py + TS - (br ? k : 0) + 0.5);
      if (br) c.lineTo(px + TS - k, py + TS + 0.5);
      c.lineTo(px + (bl ? k : 0), py + TS + 0.5);
      if (bl) c.lineTo(px, py + TS - k);
      c.lineTo(px, py + (tl ? k : 0)); c.closePath();
    }
    c.fillStyle = tex; c.fill();
    c.save(); c.clip();
    // 2) sillares tallados (luz arriba-izquierda, sombra abajo-derecha)
    if (key !== 'cliff') {
      for (y = 0; y < h; y++) {
        var bx = -(r() * 40);
        while (bx < w * TS) {
          var bw = 26 + r() * 40, bh = TS / (key === 'cistern' ? 1 : 2);
          for (var sub = 0; sub < TS / bh; sub++) {
            var yy = y * TS + sub * bh, xx = bx + (sub % 2) * 13;
            var tx = Math.floor((xx + bw / 2) / TS);
            if (!solid(clamp(tx, 0, w - 1), y)) continue;
            c.fillStyle = 'rgba(255,245,225,0.10)'; c.fillRect(xx + 1, yy + 1, bw - 2, 1.2); c.fillRect(xx + 1, yy + 1, 1.2, bh - 2);
            c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(xx, yy + bh - 1.2, bw, 1.2); c.fillRect(xx + bw - 1.2, yy, 1.2, bh);
            if (r() < 0.12) { c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(xx + r() * bw, yy); c.lineTo(xx + r() * bw, yy + bh * 0.6); c.lineTo(xx + r() * bw, yy + bh); c.stroke(); }
          }
          bx += bw;
        }
      }
    } else {
      for (y = 0; y < h * TS; y += 5 + r() * 9) { c.strokeStyle = 'rgba(0,0,0,' + (0.12 + r() * 0.12) + ')'; c.lineWidth = 0.8 + r(); c.beginPath(); c.moveTo(0, y); for (x = 0; x < w * TS; x += 40) c.lineTo(x, y + Math.sin(x * 0.01 + y) * 4); c.stroke(); }
      for (var i = 0; i < w * h / 4; i++) { var fx = r() * w * TS, fy = r() * h * TS; c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + (r() - 0.5) * 10, fy + 6 + r() * 14); c.stroke(); }
    }
    Art.hatch(c, 0, 0, w * TS, h * TS, 4, 0.85, '#000', 0.05, 0.6);
    // 3) oclusión ambiental: oscurece con la profundidad y en las caras laterales
    for (x = 0; x < w; x++) {
      for (y = 0; y < h; y++) {
        if (!solid(x, y) || solid(x, y - 1)) continue;
        var y2 = y; while (y2 < h && solid(x, y2)) y2++;
        var gg = c.createLinearGradient(0, y * TS, 0, Math.min(y2, y + 7) * TS);
        gg.addColorStop(0, 'rgba(0,0,0,0)'); gg.addColorStop(0.15, 'rgba(0,0,0,0.05)'); gg.addColorStop(1, 'rgba(8,6,12,0.55)');
        c.fillStyle = gg; c.fillRect(x * TS, y * TS, TS + 0.5, (y2 - y) * TS);
        if (y2 - y > 7) { c.fillStyle = 'rgba(8,6,12,0.55)'; c.fillRect(x * TS, (y + 7) * TS, TS + 0.5, (y2 - y - 7) * TS); }
      }
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      if (open(x - 1, y)) { var lg = c.createLinearGradient(x * TS, 0, x * TS + 12, 0); lg.addColorStop(0, 'rgba(0,0,0,0.3)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = lg; c.fillRect(x * TS, y * TS, 12, TS); }
      if (open(x + 1, y)) { var rg = c.createLinearGradient(x * TS + TS, 0, x * TS + TS - 12, 0); rg.addColorStop(0, 'rgba(0,0,0,0.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = rg; c.fillRect(x * TS + TS - 12, y * TS, 12, TS); }
      // humedad junto al agua
      if (at(x - 1, y) === T.WATER || at(x + 1, y) === T.WATER || at(x, y - 1) === T.WATER) { c.fillStyle = 'rgba(10,20,25,0.25)'; c.fillRect(x * TS, y * TS, TS, TS); }
    }
    c.restore();
    // 4) bordes: canto iluminado arriba, contorno fino del tono oscuro, detalles de superficie
    c.lineCap = 'round';
    var edge = shade(P.stoneDark, -0.45);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      px = x * TS; py = y * TS;
      if (open(x, y - 1)) {
        var tg = c.createLinearGradient(0, py, 0, py + 9); tg.addColorStop(0, rgba(P.top, 0.95)); tg.addColorStop(1, rgba(P.top, 0));
        c.fillStyle = tg; c.fillRect(px + (open(x - 1, y) ? 4 : 0), py, TS - (open(x - 1, y) ? 4 : 0) - (open(x + 1, y) ? 4 : 0), 9);
        c.strokeStyle = shade(P.top, 0.3); c.lineWidth = 1; c.globalAlpha = 0.7; c.beginPath(); c.moveTo(px + 3, py + 0.8); c.lineTo(px + TS - 3, py + 0.8); c.stroke(); c.globalAlpha = 1;
        c.strokeStyle = edge; c.lineWidth = 1; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(px, py); c.lineTo(px + TS, py); c.stroke(); c.globalAlpha = 1;
        surfaceDetail(c, key, P, px, py, r, open(x - 1, y), open(x + 1, y));
      }
      c.strokeStyle = edge; c.lineWidth = 1; c.globalAlpha = 0.55; c.beginPath();
      if (open(x - 1, y)) { c.moveTo(px, py); c.lineTo(px, py + TS); }
      if (open(x + 1, y)) { c.moveTo(px + TS, py); c.lineTo(px + TS, py + TS); }
      if (open(x, y + 1) && y + 1 < h) { c.moveTo(px, py + TS); c.lineTo(px + TS, py + TS); }
      c.stroke(); c.globalAlpha = 1;
      // colgantes: algas, raíces o goteo bajo voladizos y en las caras
      if (open(x, y + 1) && y + 1 < h && r() < 0.5) hanging(c, key, P, px + 4 + r() * 24, py + TS, 10 + r() * 30, r);
      if (open(x + 1, y) && open(x + 1, y - 1) && r() < 0.25) hanging(c, key, P, px + TS - 1, py + 2, 12 + r() * 24, r);
    }
    // 5) plataformas de madera con pilotes hasta el suelo
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (g[y * w + x] !== T.ONEWAY) continue;
      px = x * TS; py = y * TS;
      var postL = at(x - 1, y) !== T.ONEWAY, postR = at(x + 1, y) !== T.ONEWAY;
      if (postL || postR || x % 3 === 0) {
        var ppx = px + (postR ? TS - 9 : postL ? 3 : 13), depth = 0;
        while (depth < 4 && !solid(x, y + 1 + depth) && at(x, y + 1 + depth) !== T.WATER && y + 1 + depth < h) depth++;
        var grounded = depth < 4 && (solid(x, y + 1 + depth) || at(x, y + 1 + depth) === T.WATER);
        var ph = grounded ? (depth + 0.6) * TS : 16;
        if (!grounded) { c.strokeStyle = shade(P.wood, -0.3); c.lineWidth = 2; c.beginPath(); c.moveTo(ppx + 3, py + 20); c.lineTo(ppx + (postR ? -10 : 14), py + 7); c.stroke(); }
        paint(c, function () { c.rect(ppx, py + 6, 6, ph); }, P.wood, ppx, 0, ppx + 6, 0, { hi: 0.15, lo: 0.5 });
        c.strokeStyle = 'rgba(160,140,100,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ppx - 1, py + 12); c.lineTo(ppx + 7, py + 16); c.moveTo(ppx - 1, py + 16); c.lineTo(ppx + 7, py + 12); c.stroke();
      }
      paint(c, function () { c.rect(px, py, TS, 8); }, P.wood, 0, py, 0, py + 8, { hi: 0.25, lo: 0.45 });
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 0.8;
      for (var pl = 0; pl < 2; pl++) { var sx = px + pl * 16 + (x % 2) * 4; c.beginPath(); c.moveTo(sx, py); c.lineTo(sx, py + 8); c.stroke(); }
      c.globalAlpha = 0.25; c.beginPath(); c.moveTo(px + 2, py + 3); c.lineTo(px + TS - 2, py + 3.5); c.moveTo(px + 4, py + 5.5); c.lineTo(px + TS - 6, py + 5.5); c.stroke(); c.globalAlpha = 1;
      c.fillStyle = '#2c2622'; c.fillRect(px + 5, py + 2, 1.5, 1.5); c.fillRect(px + 21, py + 2, 1.5, 1.5);
    }
    // 6) atrezo (estático horneado + dinámico con luz)
    var props = buildProps(lvl, c, P, key, solid, at, r);
    cv.props = props;
    return cv;
  };

  function surfaceDetail(c, key, P, px, py, r, edgeL, edgeR) {
    var k = r();
    if (key === 'flats') {
      c.fillStyle = 'rgba(214,200,160,0.5)'; c.fillRect(px, py - 1, TS, 2);
      if (k < 0.45) { // hierba de duna
        c.strokeStyle = shade(P.deco, (r() - 0.5) * 0.3); c.lineWidth = 0.9;
        for (var j = 0; j < 5; j++) { var ax = px + r() * TS, hh = 5 + r() * 9; c.beginPath(); c.moveTo(ax, py + 1); c.quadraticCurveTo(ax + 1, py - hh * 0.6, ax + (r() - 0.3) * 6, py - hh); c.stroke(); }
      } else if (k < 0.55) {
        var sx = px + 6 + r() * 20; c.fillStyle = '#d8cbb6'; c.beginPath(); c.ellipse(sx, py, 3, 1.6, -0.3, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 0.6; c.stroke();
      } else if (k < 0.65) { c.fillStyle = '#7a7466'; c.beginPath(); c.ellipse(px + r() * TS, py, 4, 2.5, 0, Math.PI, 0); c.fill(); }
    } else if (key === 'cistern') {
      if (k < 0.6) { var mg = c.createLinearGradient(0, py - 3, 0, py + 5); mg.addColorStop(0, rgba('#5f8a6c', 0.9)); mg.addColorStop(1, rgba('#5f8a6c', 0)); c.fillStyle = mg; c.fillRect(px + r() * 8, py - 2, 14 + r() * 14, 6); }
      if (k < 0.25) { for (var q = 0; q < 3; q++) { c.fillStyle = rgba(P.deco, 0.6 + r() * 0.4); c.beginPath(); c.arc(px + r() * TS, py - r() * 2, 0.8 + r() * 0.8, 0, 7); c.fill(); } }
    } else {
      if (k < 0.65) {
        c.strokeStyle = shade(P.deco, (r() - 0.5) * 0.4); c.lineWidth = 1;
        for (var j2 = 0; j2 < 7; j2++) { var gx = px + r() * TS, gh = 4 + r() * 8; c.beginPath(); c.moveTo(gx, py + 1); c.lineTo(gx - 2 - r() * 3, py - gh); c.stroke(); }
      }
      if (k > 0.85) { c.fillStyle = '#8f8e74'; c.globalAlpha = 0.6; c.beginPath(); c.ellipse(px + r() * TS, py + 4, 5, 2.5, 0, 0, 7); c.fill(); c.globalAlpha = 1; }
    }
  }
  function hanging(c, key, P, x, y, len, r) {
    if (key === 'flats') { // algas colgantes
      c.strokeStyle = rgba('#3f5a3a', 0.85); c.lineWidth = 2;
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 3, y + len * 0.3, x - 3, y + len * 0.7, x + 1, y + len); c.stroke();
    } else if (key === 'cistern') { // raíces y goteo
      c.strokeStyle = rgba('#2e3b30', 0.9); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 4, y + len * 0.4, x - 4, y + len * 0.6, x + 2, y + len); c.stroke();
      if (r() < 0.3) { c.fillStyle = rgba(P.deco, 0.7); c.beginPath(); c.arc(x + 2, y + len + 2, 1.2, 0, 7); c.fill(); }
    } else { // líquenes y regueros de lluvia
      var gg = c.createLinearGradient(0, y, 0, y + len * 1.5); gg.addColorStop(0, 'rgba(10,10,20,0.3)'); gg.addColorStop(1, 'rgba(10,10,20,0)');
      c.fillStyle = gg; c.fillRect(x - 3, y, 4, len * 1.5);
    }
  }

  // atrezo: piezas fijas horneadas en el terreno y piezas animadas (faroles, cadenas, braseros)
  function buildProps(lvl, c, P, key, solid, at, r) {
    var T = TL.T, w = lvl.w, h = lvl.h, props = [], lastX = -10;
    var objX = lvl.ents.map(function (e) { return e.tx; });
    var nearObj = function (x) { for (var i = 0; i < objX.length; i++) if (Math.abs(objX[i] - x) < 2) return true; return false; };
    for (var x = 2; x < w - 2; x++) {
      for (var y = 1; y < h; y++) {
        if (!solid(x, y) || solid(x, y - 1) || at(x, y - 1) === T.WATER) continue;
        if (!solid(x - 1, y) || !solid(x + 1, y) || x - lastX < 3 || nearObj(x) || r() > 0.32) continue;
        var px = x * TS + 16, py = y * TS, k = r();
        lastX = x;
        if (key === 'flats') {
          if (k < 0.25) drawColumnStump(c, px, py, P, r);
          else if (k < 0.45) drawDriftwood(c, px, py, P, r);
          else if (k < 0.6) drawAnchor(c, px, py, P);
          else if (k < 0.75) props.push({ type: 'lanternpost', x: px, y: py, seed: r() * 10 });
          else drawNetPost(c, px, py, P, r);
        } else if (key === 'cistern') {
          if (k < 0.3) drawColumnStump(c, px, py, P, r);
          else if (k < 0.55) props.push({ type: 'brazier', x: px, y: py, seed: r() * 10 });
          else if (k < 0.75) drawStatueSmall(c, px, py, P);
          else drawRubble(c, px, py, P, r);
        } else {
          if (k < 0.3) drawDeadTree(c, px, py, P, r);
          else if (k < 0.55) drawMemorial(c, px, py, P, r);
          else if (k < 0.75) props.push({ type: 'lanternpost', x: px, y: py, seed: r() * 10 });
          else drawRubble(c, px, py, P, r);
        }
        break;
      }
    }
    // cadenas colgando del techo de la cisterna
    if (key === 'cistern') for (x = 3; x < w - 3; x += 5 + Math.floor(r() * 6)) {
      if (solid(x, 1) && !solid(x, 2)) props.push({ type: 'chain', x: x * TS + 16, y: 2 * TS, len: 50 + r() * 110, seed: r() * 10 });
    }
    return props;
  }
  function drawColumnStump(c, x, y, P, r) {
    var hgt = 26 + r() * 40, wd = 18;
    paint(c, function () { c.rect(x - wd / 2, y - hgt, wd, hgt); }, P.stone, x - wd / 2, 0, x + wd / 2, 0, { hi: 0.3, lo: 0.5 });
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.8;
    for (var f = -6; f <= 6; f += 4) { c.beginPath(); c.moveTo(x + f, y - hgt + 2); c.lineTo(x + f, y); c.stroke(); }
    paint(c, function () { c.moveTo(x - wd / 2 - 3, y - hgt); c.lineTo(x - wd / 2 + 2, y - hgt - 6); c.lineTo(x + 2, y - hgt - 2); c.lineTo(x + 6, y - hgt - 9); c.lineTo(x + wd / 2 + 3, y - hgt); c.closePath(); }, P.stone, x - 10, 0, x + 10, 0, { hi: 0.35 });
    paint(c, function () { c.rect(x - wd / 2 - 4, y - 5, wd + 8, 5); }, P.stone, 0, y - 5, 0, y, { hi: 0.3 });
  }
  function drawDriftwood(c, x, y, P, r) {
    var len = 34 + r() * 20, a = (r() - 0.5) * 0.2;
    c.save(); c.translate(x, y - 4); c.rotate(a);
    paint(c, function () { c.ellipse(0, 0, len / 2, 4.5, 0, 0, 7); }, '#8a7c68', 0, -5, 0, 5, { hi: 0.25, lo: 0.5 });
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-len / 2 + 4, -1); c.lineTo(len / 2 - 4, 0); c.stroke();
    tube(c, len * 0.2, -2, len * 0.35, -12, 2, '#8a7c68');
    c.restore();
  }
  function drawAnchor(c, x, y, P) {
    c.save(); c.translate(x, y + 2); c.rotate(0.35);
    var col = '#4c4a4c';
    tube(c, 0, 0, 0, -34, 3.2, col);
    tube(c, -8, -28, 8, -28, 2.4, col);
    c.strokeStyle = shade(col, -0.5); c.lineWidth = 4.4; c.beginPath(); c.arc(0, -8, 12, 0.3, Math.PI - 0.3); c.stroke();
    c.strokeStyle = col; c.lineWidth = 3; c.stroke();
    c.strokeStyle = 'rgba(150,90,60,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -8, 12, 0.6, 1.4); c.stroke();
    c.strokeStyle = shade(col, -0.3); c.lineWidth = 1.6; c.beginPath(); c.arc(0, -38, 3.5, 0, 7); c.stroke();
    c.restore();
  }
  function drawNetPost(c, x, y, P, r) {
    tube(c, x - 10, y, x - 12, y - 48, 3, '#5d4c3d'); tube(c, x + 14, y, x + 15, y - 40, 3, '#5d4c3d');
    c.strokeStyle = 'rgba(70,60,50,0.55)'; c.lineWidth = 0.7;
    for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(x - 11, y - 44 + i * 6); c.quadraticCurveTo(x + 2, y - 36 + i * 6, x + 15, y - 38 + i * 6); c.stroke(); }
    for (i = 0; i < 5; i++) { c.beginPath(); c.moveTo(x - 8 + i * 5, y - 44); c.quadraticCurveTo(x - 6 + i * 5, y - 20, x - 8 + i * 5, y - 10); c.stroke(); }
  }
  function drawStatueSmall(c, x, y, P) {
    var col = shade(P.stone, 0.05);
    paint(c, function () { c.rect(x - 11, y - 8, 22, 8); }, col, 0, y - 8, 0, y, {});
    paint(c, function () { c.moveTo(x - 9, y - 8); c.quadraticCurveTo(x - 10, y - 40, x - 5, y - 52); c.quadraticCurveTo(x + 1, y - 60, x + 6, y - 52); c.quadraticCurveTo(x + 10, y - 40, x + 9, y - 8); c.closePath(); }, col, x - 10, y - 60, x + 10, y, { hi: 0.3, lo: 0.55 });
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.beginPath(); c.ellipse(x + 2, y - 49, 3.5, 5, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - 4, y - 40); c.quadraticCurveTo(x - 2, y - 24, x - 5, y - 10); c.moveTo(x + 3, y - 38); c.quadraticCurveTo(x + 5, y - 22, x + 3, y - 10); c.stroke();
    c.strokeStyle = rgba(P.deco, 0.5); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 8, y - 20); c.quadraticCurveTo(x - 3, y - 26, x + 6, y - 18); c.stroke();
  }
  function drawRubble(c, x, y, P, r) {
    for (var i = 0; i < 4; i++) {
      var rx = x - 12 + r() * 24, s = 3 + r() * 6;
      paint(c, function () { c.moveTo(rx - s, y); c.lineTo(rx - s * 0.6, y - s); c.lineTo(rx + s * 0.5, y - s * 1.1); c.lineTo(rx + s, y); c.closePath(); }, P.stone, rx - s, y - s, rx + s, y, { hi: 0.3 });
    }
  }
  function drawDeadTree(c, x, y, P, r) {
    var col = '#3e3634';
    function br(x0, y0, a, len, wd, d) {
      var x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
      tube(c, x0, y0, x1, y1, wd, col, wd > 2);
      if (d > 0) { br(x1, y1, a - 0.5 - r() * 0.3, len * 0.7, wd * 0.65, d - 1); br(x1, y1, a + 0.35 + r() * 0.3, len * 0.65, wd * 0.6, d - 1); }
    }
    br(x, y, -Math.PI / 2 - 0.35, 26, 4, 3);
  }
  function drawMemorial(c, x, y, P, r) { // piedras por los marineros perdidos
    var col = '#77706f';
    paint(c, function () { c.moveTo(x - 7, y); c.lineTo(x - 7, y - 20); c.quadraticCurveTo(x, y - 28, x + 7, y - 20); c.lineTo(x + 7, y); c.closePath(); }, col, x - 7, y - 28, x + 7, y, { hi: 0.3, lo: 0.55 });
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 0.7;
    for (var i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - 4, y - 18 + i * 4); c.lineTo(x + 4, y - 18 + i * 4); c.stroke(); }
    c.strokeStyle = 'rgba(150,170,120,0.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 7, y - 4); c.quadraticCurveTo(x, y - 8, x + 7, y - 3); c.stroke();
    if (r() < 0.5) { paint(c, function () { c.ellipse(x + 13, y - 3, 5, 3, 0, 0, 7); }, col, x + 8, y - 6, x + 18, y, {}); }
  }
  // atrezo animado
  Art.drawProp = function (ctx, p, t, P) {
    if (p.type === 'lanternpost') {
      tube(ctx, p.x, p.y, p.x, p.y - 46, 2.6, '#4a3d33');
      tube(ctx, p.x, p.y - 44, p.x + 10, p.y - 44, 1.8, '#4a3d33');
      var sw = Math.sin(t * 1.6 + p.seed) * 0.12;
      ctx.save(); ctx.translate(p.x + 9, p.y - 44); ctx.rotate(sw);
      ctx.strokeStyle = '#2a2420'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 5); ctx.stroke();
      paint(ctx, function () { ctx.rect(-3.5, 5, 7, 9); }, '#3a332c', -4, 0, 4, 0, { hi: 0.2 });
      var fl = 0.8 + Math.sin(t * 13 + p.seed) * 0.1 + Math.sin(t * 7.3) * 0.08;
      ctx.fillStyle = rgba('#ffd28a', fl); ctx.fillRect(-2.2, 6.5, 4.4, 6);
      ctx.restore();
    } else if (p.type === 'brazier') {
      paint(ctx, function () { ctx.moveTo(p.x - 9, p.y - 20); ctx.lineTo(p.x + 9, p.y - 20); ctx.lineTo(p.x + 5, p.y - 12); ctx.lineTo(p.x - 5, p.y - 12); ctx.closePath(); }, '#3d4644', p.x - 9, 0, p.x + 9, 0, {});
      tube(ctx, p.x, p.y - 12, p.x, p.y, 2.5, '#3d4644'); tube(ctx, p.x - 6, p.y, p.x + 6, p.y, 2, '#3d4644');
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 4; i++) {
        var fh = 8 + Math.sin(t * 9 + i * 1.7 + p.seed) * 3;
        ctx.fillStyle = rgba(i % 2 ? '#6ff0d0' : '#c8fff0', 0.55);
        ctx.beginPath(); ctx.moveTo(p.x - 6 + i * 4, p.y - 20); ctx.quadraticCurveTo(p.x - 7 + i * 4, p.y - 20 - fh * 0.6, p.x - 4 + i * 4 + Math.sin(t * 6 + i) * 1.5, p.y - 20 - fh); ctx.quadraticCurveTo(p.x - 2 + i * 4, p.y - 22, p.x - 3 + i * 4, p.y - 20); ctx.fill();
      }
      ctx.restore();
    } else if (p.type === 'chain') {
      var sw2 = Math.sin(t * 0.8 + p.seed) * 4;
      ctx.strokeStyle = '#2c3536'; ctx.lineWidth = 1.4;
      for (var k = 0; k < p.len; k += 6) { var cx = p.x + sw2 * (k / p.len); ctx.beginPath(); ctx.ellipse(cx, p.y + k, k % 12 ? 1.2 : 2.4, 3.2, 0, 0, 7); ctx.stroke(); }
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x + sw2, p.y + p.len + 4, 5, -0.5, Math.PI + 0.5); ctx.stroke();
    }
  };
  Art.propLight = function (p) {
    if (p.type === 'lanternpost') return { x: p.x + 9, y: p.y - 34, r: 110, c: [255, 190, 120], i: 0.9, flick: true };
    if (p.type === 'brazier') return { x: p.x, y: p.y - 26, r: 150, c: [110, 240, 210], i: 1, flick: true };
    return null;
  };

  // ------------------------------------------------------------------
  // tiles dinámicos
  // ------------------------------------------------------------------
  Art.drawSpikes = function (ctx, x, y, t) { // erizos de mar
    var seeds = [[8, 0.9], [20, 1.1], [29, 0.7]];
    for (var i = 0; i < seeds.length; i++) {
      var cx = x + seeds[i][0], s = seeds[i][1], cy = y + TS - 5 * s, R = 7 * s;
      ctx.strokeStyle = '#1e1426'; ctx.lineWidth = 0.9; ctx.beginPath();
      for (var k = 0; k < 22; k++) {
        var a = Math.PI + k / 21 * Math.PI + Math.sin(k * 7.1 + i) * 0.05, L = R + 7 * s + ((k * 37) % 5);
        ctx.moveTo(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8); ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
      }
      ctx.stroke();
      var g = ctx.createRadialGradient(cx - 2 * s, cy - 3 * s, 1, cx, cy, R);
      g.addColorStop(0, '#6a4c7a'); g.addColorStop(1, '#1e1426');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 0); ctx.closePath(); ctx.fill();
    }
  };
  Art.drawCrumble = function (ctx, x, y, st, P) {
    if (st && st.state === 'gone') {
      ctx.globalAlpha = 0.18; ctx.strokeStyle = P.deco; ctx.setLineDash([3, 4]); ctx.strokeRect(x + 2, y + 2, TS - 4, TS - 12); ctx.setLineDash([]); ctx.globalAlpha = 1;
      return;
    }
    var sh = st && st.state === 'shake' ? (Math.random() - 0.5) * 3 : 0;
    x += sh;
    paint(ctx, function () { ctx.moveTo(x + 1, y); ctx.lineTo(x + TS - 1, y); ctx.lineTo(x + TS - 3, y + TS - 8); ctx.lineTo(x + 3, y + TS - 6); ctx.closePath(); }, P.stone, x, y, x, y + TS, { hi: 0.25, lo: 0.5 });
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 7, y); ctx.lineTo(x + 13, y + 10); ctx.lineTo(x + 10, y + 22); ctx.moveTo(x + 13, y + 10); ctx.lineTo(x + 25, y + 7); ctx.stroke();
    ctx.fillStyle = rgba(P.top, 0.7); ctx.fillRect(x + 1, y, TS - 2, 2);
  };
  Art.drawBreakable = function (ctx, x, y, t) { // muro de coral
    var g = ctx.createLinearGradient(x, 0, x + TS, 0); g.addColorStop(0, '#8b5850'); g.addColorStop(0.5, '#a66d62'); g.addColorStop(1, '#6a4038');
    ctx.fillStyle = g; ctx.fillRect(x, y, TS, TS);
    var r = TL.rng((x * 7 + y * 13) | 0);
    for (var i = 0; i < 6; i++) {
      var cx = x + r() * TS, cy = y + r() * TS, s = 2 + r() * 3;
      ctx.fillStyle = '#c99183'; ctx.beginPath(); ctx.arc(cx, cy, s, 0, 7); ctx.fill();
      ctx.fillStyle = '#5a352f'; ctx.beginPath(); ctx.arc(cx, cy, s * 0.4, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,20,20,0.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + r() * 10, y); ctx.bezierCurveTo(x + 20, y + 10, x + 5, y + 20, x + 18, y + TS); ctx.stroke();
    ctx.globalAlpha = 0.15 + 0.12 * Math.sin(t * 2.5 + y * 0.1); ctx.fillStyle = '#ffd7c8'; ctx.fillRect(x + TS / 2 - 1, y, 2, TS); ctx.globalAlpha = 1;
  };
  Art.drawWaterSpan = function (ctx, x, y, w, depth, t, P) {
    var top = y + 6;
    var g = ctx.createLinearGradient(0, top, 0, top + Math.min(depth, 220));
    g.addColorStop(0, rgba(P.water, 0.55)); g.addColorStop(0.35, rgba(P.water, 0.82)); g.addColorStop(1, rgba(shade(P.water, -0.6), 0.96));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x, top + 4);
    for (var i = 0; i <= w; i += 8) ctx.lineTo(x + i, top + Math.sin(t * 2 + (x + i) * 0.045) * 1.8 + Math.sin(t * 3.1 + (x + i) * 0.11) * 0.8);
    ctx.lineTo(x + w, top + depth); ctx.lineTo(x, top + depth); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(P.waterTop, 0.75); ctx.lineWidth = 1.2; ctx.beginPath();
    for (i = 0; i <= w; i += 8) { var yy = top + Math.sin(t * 2 + (x + i) * 0.045) * 1.8 + Math.sin(t * 3.1 + (x + i) * 0.11) * 0.8; if (i === 0) ctx.moveTo(x + i, yy); else ctx.lineTo(x + i, yy); }
    ctx.stroke();
    // destellos y espuma en los bordes
    ctx.fillStyle = rgba(P.waterTop, 0.5);
    for (i = 6; i < w; i += 23) { var ox = (i * 13 + t * 12) % w; ctx.fillRect(x + ox, top + 4 + (i % 5) * 3, 6 + (i % 3) * 3, 1); }
    ctx.fillStyle = 'rgba(240,250,250,0.6)';
    ctx.beginPath(); ctx.ellipse(x + 3, top + 1, 4, 1.5, 0, 0, 7); ctx.ellipse(x + w - 3, top + 1, 4, 1.5, 0, 0, 7); ctx.fill();
  };
  Art.drawMover = function (ctx, m, P, t) { // balsa de troncos atados con farol
    for (var i = 0; i < m.w / 11; i++) {
      var lx = m.x + i * 11;
      paint(ctx, function () { ctx.rect(lx, m.y, 11, 10); }, i % 2 ? P.wood : shade(P.wood, -0.1), 0, m.y, 0, m.y + 10, { hi: 0.25, lo: 0.5 });
    }
    ctx.strokeStyle = '#9b8a66'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(m.x + 6, m.y); ctx.lineTo(m.x + 6, m.y + 10); ctx.moveTo(m.x + m.w - 6, m.y); ctx.lineTo(m.x + m.w - 6, m.y + 10); ctx.stroke();
    tube(ctx, m.x + m.w / 2, m.y, m.x + m.w / 2, m.y - 18, 1.6, '#4a3d33');
    paint(ctx, function () { ctx.rect(m.x + m.w / 2 - 3, m.y - 25, 6, 8); }, '#3a332c', 0, 0, 1, 0, {});
    ctx.fillStyle = rgba(P.glow, 0.85 + Math.sin((t || 0) * 11) * 0.1); ctx.fillRect(m.x + m.w / 2 - 1.8, m.y - 23.5, 3.6, 5);
  };

  // ------------------------------------------------------------------
  // PROTAGONISTA: Nerea, cartógrafa de mareas — rig articulado v3
  // Carrera con cadencia real (apoyo + vuelo), muelles secundarios (faldones,
  // coleta, farol), parpadeo, luz de contorno y el arma «Aguja de Marea».
  // ------------------------------------------------------------------
  var C = {
    coat: '#2f4447', coatDk: '#1f2d2e', coatIn: '#6a3a2a', trou: '#33323a', boot: '#2c211b', glove: '#3d2c22',
    scarf: '#a8772f', scarfDk: '#704b1f', skin: '#cfa98f', hair: '#3a231d', leather: '#5a3f2c', brass: '#c49b55',
    wood: '#3b2b23', paper: '#d6c8aa', gem: '#7ff2dc'
  };
  var PS = 1.22; // escala visual (el hitbox no cambia)
  Art.PLAYER_SCALE = PS;
  function frac(x) { return x - Math.floor(x); }
  // trayectoria de un pie en el ciclo: 42 % apoyo (se desliza hacia atrás) y 58 % vuelo en arco con talón alto
  function footCycle(u, S, Lh, K) {
    var stc = 0.42;
    if (u < stc) { var v = u / stc; return { x: S - 2 * S * v, y: 0 }; }
    var w = (u - stc) / (1 - stc), e = w * w * (3 - 2 * w);
    return { x: -S + 2 * S * e, y: -Math.sin(Math.PI * w) * Lh - (w < 0.5 ? Math.sin(Math.PI * w * 2) * K : 0) };
  }
  function spring(st, key, target, k, damp, dt) {
    var v = key + 'V';
    var cur = st[v] || 0;
    st[v] = cur + ((target - st[key]) * k - cur * damp) * dt;
    st[key] += st[v] * dt;
  }
  Art.rigPlayer = function (p, t) {
    var st = p.rigS || (p.rigS = { phase: 0, last: t, coat: 0, coat2: 0, hair: 0, hair2: 0, lant: 0, staff: -1.45, blink: 3, lastVx: 0, idle: 0 });
    var dt = clamp(t - st.last, 0, 0.05); st.last = t;
    var vx = p.vx || 0, vy = p.vy || 0, sp = Math.abs(vx), a = p.attack, ground = !!p.onGround, f = p.facing || 1;
    var acc = dt > 0 ? (vx - st.lastVx) / dt : 0; st.lastVx = vx;
    var R = { hipX: 0, hipY: -23.6, lean: 0, footF: { x: 3, y: 0 }, footB: { x: -3, y: 0 }, arm: 1.15, armB: 1.7, staffMode: 'rest', flask: false, dead: false, head: 0, blink: false };
    var k = clamp(sp / 250, 0, 1);
    if (ground && sp > 12 && !p.dashing) {
      st.phase += dt * Math.PI * 2 * (0.9 + 1.6 * k);
      var u = frac(st.phase / (Math.PI * 2)), S = 3 + 8.5 * k, Lh = 3 + 5.5 * k, K = 5 * k;
      R.footF = footCycle(u, S, Lh, K); R.footB = footCycle(frac(u + 0.5), S, Lh, K);
      R.footF.x += 1.5; R.footB.x -= 0.5;
      R.hipY = -23.6 + 0.7 * k + Math.cos(st.phase * 2) * 1.0 * k;
      R.lean = 0.06 + 0.16 * k;
      R.armB = 1.55 - Math.sin(st.phase) * 0.9 * k;
      R.arm = 0.95 + Math.sin(st.phase * 2) * 0.08 * k;
      R.head = -0.08 * k;
      R.staffMode = k > 0.45 ? 'carry' : 'rest'; R.twoHand = k > 0.45; R.carryA = -0.62 + Math.sin(st.phase * 2) * 0.05;
      if (R.twoHand) R.armB = 1.2;
      st.idle = 0;
    } else if (ground) {
      st.idle += dt;
      var br = Math.sin(t * 2.1);
      R.hipY = -23.4 + br * 0.35; R.hipX = Math.sin(t * 0.7) * 0.6;
      R.footF = { x: 3.5, y: 0 }; R.footB = { x: -3.5, y: 0 };
      R.armB = 1.65 + br * 0.04; R.arm = 1.2;
      // en reposo largo levanta la vista hacia el horizonte
      R.head = Math.sin(t * 0.5) * 0.04 - (st.idle > 4 ? Math.max(0, Math.sin(t * 0.55)) * 0.16 : 0);
    } else {
      if (vy < 0) { R.footF = { x: 7, y: -12 }; R.footB = { x: -6, y: -3 }; R.arm = 0.95; R.armB = 2.2; R.lean = 0.12; }
      else { R.footF = { x: 5, y: -2 }; R.footB = { x: -4, y: -6 }; R.arm = 0.75; R.armB = 2.5; R.lean = 0.04; R.head = 0.06; }
      R.staffMode = 'carry'; R.carryA = -1.0;
    }
    if (p.landT > 0) { R.hipY += 3.2; R.footF.x += 2; R.footB.x -= 2; R.lean += 0.1; }
    R.lean += clamp(acc * f * 0.00004, -0.1, 0.1);
    if (p.dashing && p.dashAir) { // remada aérea: palada con el remo-arpón de delante hacia atrás
      var rq = 1 - clamp((p.dashT || 0) / 0.17, 0, 1), re = TL.easeInOut(rq);
      R.arm = TL.lerp(-0.7, 2.55, re); R.staffOff = TL.lerp(-0.2, 0.35, re); R.staffMode = 'swing'; R.twoHand = true;
      R.lean = 0.3 + 0.15 * Math.sin(rq * Math.PI); R.footF = { x: 6, y: -10 + 3 * re }; R.footB = { x: -6, y: -4 - 3 * re };
      R.armB = 2; R.head = 0.05; R.hipY = -23.6;
    } else if (p.dashing) {
      var dq = 1 - clamp((p.dashT || 0) / 0.17, 0, 1);
      var ph1 = TL.easeOut(Math.min(1, dq / 0.25)), ph3 = Math.max(0, (dq - 0.8) / 0.2);
      var pitch = (ground ? 1.0 : 1.2) * ph1 * (1 - 0.6 * ph3);
      R.spin = pitch; R.hipY = -23.6; R.lean = 0;
      R.footF = { x: 1.5, y: -1.5 - 3 * ph1 }; R.footB = { x: -3, y: -0.5 - 1 * ph1 };
      R.arm = -pitch + 0.02; R.staffOff = 0; R.staffMode = 'swing'; R.twoHand = false; R.armB = 1.4 - pitch; R.head = 0.15 * ph1;
    }
    if (p.hurtT > 0) { R.lean = -0.35; R.arm = -0.4; R.armB = -0.3; R.head = -0.2; }
    if (p.healing) {
      var HC = TL.CFG ? TL.CFG.heal : { raise: 0.5, slam: 0.6, end: 0.9 }, h = p.healT || 0;
      R.staffMode = 'swing'; R.footF = { x: 3.5, y: 0 }; R.footB = { x: -3.5, y: 0 };
      if (h < HC.raise) { // apunta al cielo mientras la gema se carga
        var e = TL.easeOut(h / HC.raise);
        R.arm = TL.lerp(1.2, -1.8, e); R.staffOff = -1.57 - R.arm; R.hipY = -23.6 - 1.2 * e; R.lean = -0.06 * e; R.head = -0.3 * e; R.healRaise = e;
        R.armB = TL.lerp(1.65, 2.4, e);
      } else if (h < HC.slam) { // golpe hacia el suelo
        var sl = (h - HC.raise) / (HC.slam - HC.raise); sl = sl * sl;
        R.arm = TL.lerp(-1.8, 1.15, sl); R.staffOff = TL.lerp(-1.57, 1.5, sl) - R.arm; R.hipY = -23.6 + 6 * sl; R.lean = 0.28 * sl; R.twoHand = sl > 0.3;
        R.footF = { x: 3.5 + 4 * sl, y: 0 }; R.footB = { x: -3.5 - 4 * sl, y: 0 }; R.healRaise = 1 - sl; R.clipGround = sl > 0.5;
      } else { // lanza clavada; se incorpora poco a poco
        var rc2 = clamp((h - HC.slam - 0.12) / (HC.end - HC.slam - 0.12), 0, 1);
        R.arm = TL.lerp(1.15, 1.05, rc2); R.staffOff = 1.5 - R.arm; R.hipY = TL.lerp(-17.6, -22.8, rc2); R.lean = TL.lerp(0.28, 0.08, rc2); R.twoHand = true;
        R.footF = { x: 7.5, y: 0 }; R.footB = { x: -7.5, y: 0 }; R.clipGround = true; R.planted = true; R.head = 0.1 * (1 - rc2);
      }
    }
    if (p.chargeHeld && p.chargeT > 0.2 && !a) { R.arm = -2.55; R.staffMode = 'raised'; R.lean = -0.05; R.footF.x += 3; R.footB.x -= 4; R.hipY += 1.5; }
    if (a) {
      var dur = a.dur || 0.3, tq = clamp(a.t / dur, 0, 1), q = TL.easeOut(Math.min(1, a.t / (dur * 0.55)));
      R.staffMode = 'swing'; R.twoHand = false;
      switch (a.type) {
        case 'slash': case 'airslash': // tajo diagonal descendente
          R.arm = TL.lerp(-2.05, 1.0, q); R.lean = 0.22; if (ground) { R.footF.x += 3; R.footB.x -= 3; R.hipY += 1; } break;
        case 'twirl': // molinete: la lanza da una vuelta completa en la mano
          R.arm = TL.lerp(0.9, -0.2, q); R.staffOff = -0.7 + TL.easeInOut(tq) * Math.PI * 2; R.lean = 0.12; R.footF.x += 2; R.footB.x -= 2; break;
        case 'thrust': // estocada: anticipación (retrae) → lanzamiento con paso largo
          if (tq < 0.25) { var aq = tq / 0.25; R.arm = TL.lerp(1.2, 2.6, aq); R.staffOff = 0.04 - R.arm; R.lean = -0.06; R.footF.x -= 1; R.twoHand = true; R.hipY += 1.5; }
          else { var lq = TL.easeOut(Math.min(1, (tq - 0.25) / 0.18)); R.arm = TL.lerp(2.6, -0.04, lq); R.staffOff = 0.02 - R.arm; R.lean = 0.38 * lq; R.footF.x += 12 * lq; R.footB.x -= 9 * lq; R.hipY += 2.5 * lq; R.twoHand = lq < 0.6; }
          break;
        case 'sweep': // estocada de frenada: frena en seco, planta los pies y lanza la estocada
          var fq = TL.easeOut(Math.min(1, tq / 0.28)), rec = Math.max(0, (tq - 0.7) / 0.3);
          R.arm = TL.lerp(1.6, -0.04, fq); R.staffOff = 0.03 - R.arm; R.twoHand = fq < 0.5;
          R.lean = 0.36 * fq * (1 - 0.6 * rec) - 0.12 * (1 - fq); R.hipY = -23.6 + 3 * fq * (1 - rec);
          R.footF = { x: 4 + 9 * fq, y: 0 }; R.footB = { x: -4 - 9 * fq, y: 0 };
          break;
        case 'sweep_old':
          var sq = tq < 0.3 ? 0 : TL.easeOut(Math.min(1, (tq - 0.3) / 0.35));
          R.hipY += 3 - 2 * sq; R.lean = 0.34 - 0.2 * sq; R.footF = { x: 11, y: 0 }; R.footB = { x: -12, y: -2 };
          R.arm = TL.lerp(0.42, -1.25, sq); R.staffOff = TL.lerp(-0.04, 0, sq); R.twoHand = sq < 0.4; R.clipGround = true; R.skim = sq < 0.2; break;
        case 'reverse': // revés: golpea detrás sin girarse
          R.arm = TL.lerp(0.5, 3.35, q); R.lean = -0.22; R.head = -0.25; R.footB.x -= 5; R.footF.x += 1; break;
        case 'flip': // pirueta: gira sobre su eje con la lanza extendida
          var pe = TL.easeInOut(tq); R.spinX = Math.cos(pe * Math.PI * 2); R.spinK = Math.sin(tq * Math.PI);
          R.arm = -0.12; R.staffOff = 0.1; R.footF = { x: 4, y: -7 }; R.footB = { x: -3, y: -5 }; R.lean = 0.05; R.armB = 2.6; break;
        case 'dashthrust':
          R.lean = 0.5; R.hipY = -21; R.footF = { x: 11, y: -4 }; R.footB = { x: -15, y: -2 }; R.arm = -0.05; R.staffOff = 0.05; R.twoHand = true; break;
        case 'up': R.arm = TL.lerp(1.0, -1.7, q); R.lean = -0.08; break;
        case 'plunge': R.arm = 1.45; R.staffOff = 0.12; R.footF = { x: 3, y: -11 }; R.footB = { x: -3, y: -9 }; R.lean = 0; R.twoHand = true; break;
        case 'wave': R.arm = TL.lerp(-2.5, 0.15, q); R.lean = 0.32; R.footF.x += 5; R.footB.x -= 5; R.hipY += 2; break;
      }
    }
    if (p.dead) { R.dead = true; R.deathK = Math.min(1, (p.deathT || 0) * 1.6); }
    // parpadeo
    st.blink -= dt; if (st.blink < 0) { R.blink = true; if (st.blink < -0.12) st.blink = 2.5 + Math.random() * 3; }
    // muelles: faldón en dos tramos, coleta en dos tramos, farol del cinturón
    var tgtC = clamp(-vx * 0.022 + (ground ? 0 : vy * 0.008), -8, 8);
    spring(st, 'coat', tgtC, 190, 13, dt); spring(st, 'coat2', st.coat * 1.4, 120, 9, dt);
    var tgtH = clamp(-vx * 0.03 + vy * 0.008, -8, 8);
    spring(st, 'hair', tgtH, 150, 10, dt); spring(st, 'hair2', st.hair * 1.3, 90, 7, dt);
    spring(st, 'lant', clamp(-acc * f * 0.0005 - vx * f * 0.0012, -0.9, 0.9), 60, 4, dt);
    R.coat = st.coat; R.coat2 = st.coat2; R.hair = st.hair; R.hair2 = st.hair2; R.lant = st.lant;
    var tgtS = R.staffMode === 'carry' ? (R.carryA != null ? R.carryA : -0.24) : -1.45 + R.lean;
    if (R.staffMode === 'rest' || R.staffMode === 'carry') { var dd = tgtS - st.staff; while (dd > Math.PI) dd -= Math.PI * 2; while (dd < -Math.PI) dd += Math.PI * 2; st.staff += dd * Math.min(1, dt * (p.dashing ? 28 : 14)); }
    else st.staff = R.arm + (R.staffOff || 0);
    R.staff = st.staff;
    p.rig = R;
    return R;
  };

  // ---------- el arma: «Aguja de Marea», remo-arpón de madera de hierro, latón y vidrio marino ----------
  function drawWeapon(c, hx, hy, ang, R, p, t) {
    var ca = Math.cos(ang), sa = Math.sin(ang);
    var bx = hx - ca * 15, by = hy - sa * 15, tx = hx + ca * 31, ty = hy + sa * 31;
    // dije que cuelga del regatón
    var sw = Math.sin(t * 3 + (p.x || 0) * 0.02) * 0.5 + (R.lant || 0) * 0.6;
    c.strokeStyle = '#5a3f2c'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + 1, by + 4, bx + Math.sin(sw) * 3, by + 7); c.stroke();
    paint(c, function () { c.ellipse(bx + Math.sin(sw) * 3, by + 8, 1.6, 2.2, 0, 0, 7); }, '#d8c8b0', 0, 0, 1, 1, { lw: 0.5 });
    // asta
    tube(c, bx, by, tx - ca * 4, ty - sa * 4, 2.3, C.wood);
    // anillas de latón y alambre en espiral
    for (var i = 0; i < 5; i++) {
      var q = [0.04, 0.28, 0.52, 0.76, 0.86][i], px = bx + (tx - bx) * q, py = by + (ty - by) * q;
      c.save(); c.translate(px, py); c.rotate(ang);
      paint(c, function () { c.rect(-1.1, -1.6, 2.2, 3.2); }, C.brass, 0, -1.6, 0, 1.6, { hi: 0.4, lo: 0.5, lw: 0.4 });
      c.restore();
    }
    c.strokeStyle = 'rgba(200,160,90,0.55)'; c.lineWidth = 0.5; c.beginPath();
    for (var s = 0.3; s < 0.5; s += 0.035) { var sx0 = bx + (tx - bx) * s, sy0 = by + (ty - by) * s; c.moveTo(sx0 - sa * 1.2, sy0 + ca * 1.2); c.lineTo(sx0 + ca * 1.4 + sa * 1.2, sy0 + sa * 1.4 - ca * 1.2); }
    c.stroke();
    // cabeza: anillo-brújula con gema + hoja larga de bronce con acanaladura
    c.save(); c.translate(tx, ty); c.rotate(ang);
    paint(c, function () { c.moveTo(-1, -2.6); c.quadraticCurveTo(7, -5, 19, -0.4); c.lineTo(21, 0); c.lineTo(19, 0.4); c.quadraticCurveTo(7, 5, -1, 2.6); c.closePath(); }, '#9c7a45', 0, -4, 0, 4, { hi: 0.45, lo: 0.5, lw: 0.6 });
    c.strokeStyle = 'rgba(40,28,14,0.7)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(1, 0); c.lineTo(17, 0); c.stroke();
    c.strokeStyle = 'rgba(255,240,200,0.55)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(2, -1.7); c.quadraticCurveTo(8, -3.4, 18, -0.6); c.stroke();
    // garfio trasero (identidad de arpón)
    paint(c, function () { c.moveTo(0, 2); c.quadraticCurveTo(-3, 6, -6.5, 5.5); c.quadraticCurveTo(-3, 4.2, -1.5, 1.5); c.closePath(); }, '#8a6a3c', -6, 2, 0, 6, { lw: 0.5 });
    paint(c, function () { c.arc(-2.4, 0, 3.6, 0, 7); }, C.brass, -6, -4, 2, 4, { hi: 0.4, lw: 0.6 });
    c.fillStyle = '#123a36'; c.beginPath(); c.arc(-2.4, 0, 2.2, 0, 7); c.fill();
    var gg = c.createRadialGradient(-3, -0.8, 0.2, -2.4, 0, 2.2); gg.addColorStop(0, '#e8fff9'); gg.addColorStop(0.5, C.gem); gg.addColorStop(1, '#1f7f72');
    c.fillStyle = gg; c.beginPath(); c.arc(-2.4, 0, 1.9, 0, 7); c.fill();
    c.restore();
    R.gemL = { x: tx - ca * 2.4, y: ty - sa * 2.4 }; R.tipL = { x: tx + ca * 21, y: ty + sa * 21 }; R.baseL = { x: tx - ca * 6, y: ty - sa * 6 };
    R.bladeA = ang;
  }

  function drawBody(c, R, p, t) {
    var hipX = R.hipX, hipY = R.hipY;
    var sh = { x: hipX + Math.sin(R.lean) * 14, y: hipY - Math.cos(R.lean) * 14 };
    // tubo de mapas cruzado a la espalda (silueta reconocible)
    var tA = { x: sh.x - 7.5, y: sh.y - 5 }, tB = { x: hipX - 3, y: hipY + 1 };
    tube(c, tA.x, tA.y, tB.x, tB.y, 3.3, C.leather);
    paint(c, function () { c.ellipse(tA.x, tA.y, 2.1, 1.3, 0.9, 0, 7); }, C.brass, 0, 0, 1, 1, { lw: 0.5 });
    paint(c, function () { c.moveTo(tA.x - 1, tA.y - 0.4); c.lineTo(tA.x - 2.6, tA.y - 3.4); c.lineTo(tA.x - 0.6, tA.y - 4); c.lineTo(tA.x + 0.9, tA.y - 0.8); c.closePath(); }, C.paper, 0, 0, 1, 1, { lw: 0.5 });
    // brazo trasero (con agarre a dos manos agarra el asta por detrás de la mano delantera)
    var hF0 = { x: sh.x + Math.cos(R.arm) * 15.5, y: sh.y + Math.sin(R.arm) * 15.5 }, eF0 = ik(sh.x, sh.y, hF0.x, hF0.y, 8.3, 8, R.arm < -0.5 ? -1 : 1);
    var shB = { x: sh.x - 2.5, y: sh.y + 1 };
    var hB = R.twoHand ? { x: eF0.ex - Math.cos(R.staff) * 9, y: eF0.ey - Math.sin(R.staff) * 9 } : { x: shB.x + Math.cos(R.armB) * 15, y: shB.y + Math.sin(R.armB) * 15 }, eB = ik(shB.x, shB.y, hB.x, hB.y, 8, 8, 1);
    tube(c, shB.x, shB.y, eB.jx, eB.jy, 3.6, C.coatDk); tube(c, eB.jx, eB.jy, eB.ex, eB.ey, 3.1, C.coatDk);
    paint(c, function () { c.arc(eB.ex, eB.ey, 1.8, 0, 7); }, shade(C.glove, -0.2), 0, 0, 1, 1, { lw: 0.5 });
    // piernas: botas altas con vuelta
    function leg(foot, trouCol, bootCol) {
      var kk = ik(hipX, hipY, foot.x, foot.y, 12.6, 12.6, -1);
      tube(c, hipX, hipY, kk.jx, kk.jy, 4.2, trouCol);
      var mx = kk.jx + (kk.ex - kk.jx) * 0.35, my = kk.jy + (kk.ey - kk.jy) * 0.35;
      tube(c, kk.jx, kk.jy, mx, my, 3.9, trouCol);
      tube(c, mx, my, kk.ex, kk.ey, 3.8, bootCol);
      tube(c, mx - 0.3, my, mx + 0.3, my + 0.6, 5, shade(bootCol, 0.12), false);
      paint(c, function () { c.moveTo(kk.ex - 2.4, kk.ey - 4); c.lineTo(kk.ex + 2.4, kk.ey - 3.6); c.lineTo(kk.ex + 5.8, kk.ey - 0.8); c.lineTo(kk.ex + 5.8, kk.ey + 0.7); c.lineTo(kk.ex - 2.8, kk.ey + 0.7); c.closePath(); }, bootCol, kk.ex - 3, kk.ey - 4, kk.ex + 5, kk.ey, { hi: 0.25 });
    }
    leg(R.footB, shade(C.trou, -0.3), shade(C.boot, -0.25));
    leg(R.footF, C.trou, C.boot);
    // faldón trasero (segundo tramo del muelle, se agita más)
    var cs = R.coat, cs2 = R.coat2;
    paint(c, function () {
      c.moveTo(hipX - 6, hipY - 1); c.quadraticCurveTo(hipX - 9 + cs * 0.5, hipY + 5, hipX - 12 + cs2, hipY + 11);
      c.lineTo(hipX - 7 + cs2 * 0.7, hipY + 9.5); c.lineTo(hipX - 2, hipY + 4); c.closePath();
    }, C.coatDk, hipX - 6, hipY, hipX - 10, hipY + 14, { hi: 0.1, lo: 0.4 });
    c.strokeStyle = C.coatIn; c.lineWidth = 1.1; c.beginPath(); c.moveTo(hipX - 11.6 + cs2, hipY + 10.6); c.lineTo(hipX - 7.2 + cs2 * 0.7, hipY + 9.2); c.stroke();
    // abrigo principal
    paint(c, function () {
      c.moveTo(sh.x + 4.6, sh.y + 1); c.lineTo(sh.x - 5.6, sh.y);
      c.lineTo(hipX - 6.6, hipY - 1);
      c.quadraticCurveTo(hipX - 7.5 + cs * 0.3, hipY + 4, hipX - 6.5 + cs * 0.7, hipY + 8.5);
      c.lineTo(hipX + 0.5 + cs * 0.4, hipY + 7.8);
      c.lineTo(hipX + 5.5 + cs * 0.25, hipY + 7);
      c.quadraticCurveTo(hipX + 6.6, hipY + 3, hipX + 5.6, hipY - 1);
      c.closePath();
    }, C.coat, sh.x + 6, sh.y, hipX - 8, hipY + 12, { hi: 0.2, lo: 0.48 });
    c.strokeStyle = 'rgba(8,14,16,0.4)'; c.lineWidth = 0.7; c.beginPath();
    c.moveTo(hipX - 2, hipY + 1); c.lineTo(hipX - 3.5 + cs * 0.6, hipY + 7.8);
    c.moveTo(hipX + 2.5, hipY); c.lineTo(hipX + 2.5 + cs * 0.3, hipY + 7);
    c.moveTo(sh.x + 1, sh.y + 2); c.lineTo(hipX + 1, hipY - 2); c.stroke();
    c.fillStyle = C.brass; [[sh.x + 3.2, sh.y + 4], [sh.x + 3.6, sh.y + 8], [hipX + 4.6, hipY - 5]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 0.7, 0, 7); c.fill(); });
    // cinturón, bolsa y farol colgante
    tube(c, hipX - 6, hipY - 1.5, hipX + 5.8, hipY - 1.5, 1.9, '#2e2119', false);
    c.fillStyle = C.brass; c.fillRect(hipX + 2.3, hipY - 2.5, 2.2, 2);
    c.strokeStyle = '#2e2119'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(sh.x + 3.5, sh.y + 1); c.lineTo(hipX - 6, hipY + 1.5); c.stroke();
    paint(c, function () { c.moveTo(hipX - 10, hipY - 1); c.lineTo(hipX - 4.5, hipY - 1); c.lineTo(hipX - 5, hipY + 5); c.lineTo(hipX - 9.6, hipY + 5); c.closePath(); }, C.leather, hipX - 10, hipY, hipX - 4, hipY + 5, {});
    var la = R.lant, lx = hipX + 5, ly = hipY;
    var lbx = lx + Math.sin(la) * 5, lby = ly + Math.cos(la) * 5;
    c.strokeStyle = '#2a211a'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lbx, lby); c.stroke();
    paint(c, function () { c.rect(lbx - 2, lby, 4, 5); }, '#3a332a', lbx - 2, 0, lbx + 2, 0, { lw: 0.5 });
    c.fillStyle = '#ffd796'; c.fillRect(lbx - 1.2, lby + 0.8, 2.4, 3.2);
    R.lantL = { x: lbx, y: lby + 2.5 };
    // capucha caída sobre los hombros
    paint(c, function () { c.moveTo(sh.x - 6.5, sh.y + 1.5); c.quadraticCurveTo(sh.x - 8.5, sh.y - 4, sh.x - 3, sh.y - 4.6); c.lineTo(sh.x + 2.5, sh.y - 2); c.quadraticCurveTo(sh.x - 1, sh.y + 2, sh.x - 6.5, sh.y + 1.5); c.closePath(); }, C.coatDk, sh.x - 7, sh.y - 5, sh.x, sh.y + 2, { hi: 0.2 });
    // cabeza
    var nx = sh.x + Math.sin(R.lean) * 3, ny = sh.y - 3, hx = nx + 1.2, hy = ny - 4.6;
    tube(c, sh.x, sh.y, nx, ny, 2.6, C.skin, false);
    c.save(); c.translate(hx, hy); c.rotate(R.head || 0);
    // coleta en dos tramos
    var h1 = R.hair, h2 = R.hair2;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3.6, -1.6); c.quadraticCurveTo(-7 + h1 * 0.4, -0.5, -8 + h1, 4); c.quadraticCurveTo(-8.6 + h2 * 0.8, 7, -9 + h2, 10);
    c.strokeStyle = shade(C.hair, -0.45); c.lineWidth = 3.4; c.stroke();
    c.strokeStyle = C.hair; c.lineWidth = 2.2; c.stroke();
    c.fillStyle = C.scarfDk; c.beginPath(); c.arc(-5.2, -0.6, 1.2, 0, 7); c.fill(); // cinta
    paint(c, function () { c.ellipse(0, 0, 4.1, 4.8, 0.08, 0, 7); }, C.skin, 3, -3, -3, 4, { hi: 0.15, lo: 0.32 });
    paint(c, function () {
      c.moveTo(-4.4, 1.6); c.quadraticCurveTo(-5, -5.6, 0.5, -5.5); c.quadraticCurveTo(4.7, -5.1, 4.5, -1.4);
      c.quadraticCurveTo(2.6, -3.6, 0.4, -2.8); c.quadraticCurveTo(-1.6, -1, -2.2, 2.2); c.quadraticCurveTo(-3, 1.2, -4.4, 1.6); c.closePath();
    }, C.hair, 0, -5, 0, 2, { hi: 0.18 });
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(-2, -4.6); c.quadraticCurveTo(0, -3.6, 2.6, -4.4); c.stroke();
    if (R.blink) { c.strokeStyle = '#1f1716'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(2, -0.3); c.lineTo(3.6, -0.2); c.stroke(); }
    else { c.fillStyle = '#1f1716'; c.fillRect(2.3, -0.9, 1.2, 1.2); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(2.9, -0.9, 0.4, 0.4); }
    c.strokeStyle = shade(C.hair, -0.2); c.lineWidth = 0.6; c.beginPath(); c.moveTo(1.8, -1.9); c.lineTo(3.8, -1.6); c.stroke(); // ceja
    c.strokeStyle = shade(C.skin, -0.35); c.lineWidth = 0.6; c.beginPath(); c.moveTo(4, 0.2); c.lineTo(4.8, 1.5); c.lineTo(3.9, 1.7); c.stroke();
    c.restore();
    // bufanda alrededor del cuello
    paint(c, function () { c.ellipse(nx, ny + 0.6, 4, 2.3, 0, 0, 7); }, C.scarf, nx, ny - 2, nx, ny + 3, {});
    c.strokeStyle = C.scarfDk; c.lineWidth = 0.6; c.beginPath(); c.moveTo(nx - 3.5, ny + 0.6); c.lineTo(nx + 3.5, ny + 0.6); c.stroke();
    // brazo delantero + arma
    var hF = { x: sh.x + Math.cos(R.arm) * 15.5, y: sh.y + Math.sin(R.arm) * 15.5 }, eF = ik(sh.x, sh.y, hF.x, hF.y, 8.3, 8, R.arm < -0.5 ? -1 : 1);
    drawWeapon(c, eF.ex, eF.ey, R.staff, R, p, t);
    tube(c, sh.x, sh.y, eF.jx, eF.jy, 3.9, C.coat); tube(c, eF.jx, eF.jy, eF.ex, eF.ey, 3.3, C.coat);
    paint(c, function () { c.arc(eF.ex, eF.ey, 2, 0, 7); }, C.glove, 0, 0, 1, 1, { lw: 0.5 });
    if (R.flask) {
      var fx = sh.x + 5, fy = sh.y - 10;
      paint(c, function () { c.arc(fx, fy, 3.2, 0, 7); }, '#7fd8c8', fx - 2, fy - 2, fx + 2, fy + 2, { hi: 0.5 });
      c.fillStyle = '#8a7356'; c.fillRect(fx - 1, fy - 6, 2, 3);
      R.flaskL = { x: fx, y: fy };
    } else R.flaskL = null;
  }

  var bodyBuf = null, rimBuf = null;
  var RIM = { flats: 'rgba(255,240,212,1)', cistern: 'rgba(150,240,220,1)', cliff: 'rgba(255,200,160,1)' };
  Art.drawPlayer = function (ctx, p, t) {
    var R = p.ghost ? (p.rig || Art.rigPlayer(p, t)) : Art.rigPlayer(p, t);
    var cx = p.x + p.w / 2, by = p.y + p.h, f = p.facing || 1;
    var toW = function (l) {
      var x = l.x, y = l.y;
      if (R.spinX != null) x *= (Math.abs(R.spinX) < 0.14 ? (R.spinX < 0 ? -0.14 : 0.14) : R.spinX);
      if (R.spin) { var py = R.hipY + 4, cs = Math.cos(R.spin), sn = Math.sin(R.spin), ry = y - py, nx = x * cs - ry * sn; y = py + x * sn + ry * cs; x = nx; }
      return { x: cx + x * f * PS, y: by + y * PS };
    };
    var G = TL.G, L = G && G.L && G.L.player === p ? G.L : null;
    // sombra de contacto (proyectada sobre el suelo que hay debajo)
    if (L && !p.ghost && !R.dead) {
      var gy = null;
      for (var d = 0; d < 8; d++) { var ty = Math.floor((by + 2) / TS) + d, tt = TL.Phys.tile(L, Math.floor(cx / TS), ty); if (TL.Phys.solid(L, Math.floor(cx / TS), ty) || tt === TL.T.ONEWAY) { gy = ty * TS; break; } }
      if (gy != null) {
        var hgt = gy - by, sk = clamp(1 - hgt / 180, 0.15, 1);
        var sg = ctx.createRadialGradient(cx, gy, 0, cx, gy, 16 * sk + 4);
        sg.addColorStop(0, 'rgba(10,8,12,' + 0.45 * sk + ')'); sg.addColorStop(1, 'rgba(10,8,12,0)');
        ctx.save(); ctx.translate(cx, gy); ctx.scale(1, 0.28); ctx.translate(-cx, -gy); ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, gy, 16 * sk + 4, 0, 7); ctx.fill(); ctx.restore();
      }
    }
    // cuerpo en un búfer para poder añadir luz de contorno
    if (!bodyBuf) { bodyBuf = mk(200, 170); rimBuf = mk(200, 170); }
    var bc = bodyBuf.getContext('2d');
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.clearRect(0, 0, 200, 170);
    bc.translate(100, 140); bc.scale(f * PS, PS);
    if (R.dead) { bc.translate(-6 * R.deathK, 0); bc.rotate(-1.35 * R.deathK); bc.translate(0, 4 * R.deathK); }
    if (R.spin) { bc.translate(0, R.hipY + 4); bc.rotate(R.spin); bc.translate(0, -(R.hipY + 4)); }
    var sxk = R.spinX != null ? (Math.abs(R.spinX) < 0.14 ? (R.spinX < 0 ? -0.14 : 0.14) : R.spinX) : 1;
    if (sxk !== 1) bc.scale(sxk, 1);
    bc.save();
    if (R.clipGround) { bc.beginPath(); bc.rect(-120, -260, 240, 260.5); bc.clip(); }
    drawBody(bc, R, p, t);
    bc.restore();
    bc.setTransform(1, 0, 0, 1, 0, 0);
    var rc = rimBuf.getContext('2d');
    rc.globalCompositeOperation = 'source-over'; rc.clearRect(0, 0, 200, 170); rc.drawImage(bodyBuf, 0, 0);
    rc.globalCompositeOperation = 'destination-out'; rc.drawImage(bodyBuf, -f * 0.8, 1.6);
    rc.globalCompositeOperation = 'source-in'; rc.fillStyle = RIM[L ? L.zone.palette : 'flats'] || RIM.flats; rc.fillRect(0, 0, 200, 170);
    rc.globalCompositeOperation = 'source-over';
    var ox = Math.round(cx - 100), oy = Math.round(by - 140);
    if (p.ghost) {
      rc.globalCompositeOperation = 'source-over'; rc.clearRect(0, 0, 200, 170); rc.drawImage(bodyBuf, 0, 0);
      rc.globalCompositeOperation = 'source-in'; rc.fillStyle = 'rgb(110,220,205)'; rc.fillRect(0, 0, 200, 170); rc.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.55; ctx.drawImage(rimBuf, ox, oy); ctx.restore();
      return;
    }
    ctx.save();
    if (p.invuln > 0 && !p.dashing && Math.floor(t * 18) % 2 === 0) ctx.globalAlpha *= 0.5;
    ctx.drawImage(bodyBuf, ox, oy);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= p.ghost ? 0.3 : (L && L.zone.palette === 'flats' ? 0.3 : 0.55);
    ctx.drawImage(rimBuf, ox, oy);
    ctx.restore();
    if (p.ghost || R.dead) return;
    var frags = G && G.state ? G.state.frags.filter(Boolean).length : 0;
    p.gemW = toW(R.gemL); p.tipW = toW(R.tipL); p.baseW = toW(R.baseL); p.lantW = toW(R.lantL); p.auraK = frags;
  };
  Art.drawPlayerEmissive = function (ctx, p, t) {
    if (!p.gemW || p.dead) return;
    var frags = p.auraK || 0, gem = p.gemW, tip = p.tipW, base = p.baseW, R = p.rig || {};
    var gy = p.y + p.h;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (p.attack && p.attack.type === 'flip') { // disco de la pirueta
      var sk = R.spinK || 0; ctx.strokeStyle = 'rgba(160,250,235,' + 0.55 * sk + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + 18, 50, 9, 0, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,255,252,' + 0.5 * sk + ')'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + 18, 44, 6, 0, 0.3, 2.6); ctx.stroke();
    }
    if (p.dashing) { // remolino de agua alrededor de la punta: la marea tira de ella
      for (var vi = 0; vi < 3; vi++) { var va = t * 30 + vi * 2.1; ctx.strokeStyle = 'rgba(170,250,235,' + (0.55 - vi * 0.12) + ')'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(tip.x - (p.facing || 1) * vi * 9, tip.y, 4 + vi * 2, 9 + vi * 4, 0, va, va + 4.2); ctx.stroke(); }
      glow(ctx, tip.x, tip.y, 26, '#9ff6e4', 0.6);
    }
    if (R.healRaise) glow(ctx, gem.x, gem.y, 12 + R.healRaise * 34, '#b8fff0', 0.25 + R.healRaise * 0.5);
    if (R.planted) { var pg = 0.6 + Math.sin(t * 9) * 0.2; glow(ctx, gem.x, gy - 2, 40, '#8ff0dc', 0.45 * pg); ctx.strokeStyle = 'rgba(180,255,240,' + 0.4 * pg + ')'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(gem.x, gy, 26, 4, 0, 0, 7); ctx.stroke(); }
    ctx.restore();
    if (R.clipGround) { tip = { x: tip.x, y: Math.min(tip.y, gy) }; base = { x: base.x, y: Math.min(base.y, gy) }; if (gem.y > gy) gem = { x: gem.x, y: gy - 3 }; }
    var ck = p.chargeT > 0.15 ? Math.min(1, p.chargeT / p.chargeNeed) : 0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    var pulse = 0.5 + Math.sin(t * 3) * 0.15;
    glow(ctx, gem.x, gem.y, 9 + frags * 3 + ck * 16, '#7ff2dc', 0.35 + pulse * 0.2 + frags * 0.06 + ck * 0.4);
    ctx.strokeStyle = 'rgba(160,255,235,' + (0.18 + frags * 0.08 + ck * 0.5) + ')'; ctx.lineWidth = 1.2 + ck * 1.5;
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
    if (ck >= 1) {
      ctx.strokeStyle = 'rgba(220,255,250,0.8)'; ctx.lineWidth = 0.8; ctx.beginPath();
      for (var i = 0; i < 3; i++) { var a0 = t * 20 + i * 2.1, r0 = 8 + Math.sin(t * 40 + i) * 3; ctx.moveTo(gem.x + Math.cos(a0) * 3, gem.y + Math.sin(a0) * 3); ctx.lineTo(gem.x + Math.cos(a0 + 0.4) * r0, gem.y + Math.sin(a0 + 0.4) * r0); }
      ctx.stroke();
    }
    if (p.lantW) glow(ctx, p.lantW.x, p.lantW.y, 7, '#ffcf8a', 0.45);
    ctx.restore();
    Art.drawWeaponTrail(ctx, p, t, tip, base);
  };
  // estela del arma: cinta entre la punta y la base de la hoja en los últimos fotogramas
  Art.drawWeaponTrail = function (ctx, p, t, tip, base) {
    var tr = p.trail || (p.trail = []);
    var active = !!p.attack || p.dashing;
    if (active) tr.push({ tx: tip.x, ty: tip.y, bx: base.x, by: base.y, t: t });
    while (tr.length && (t - tr[0].t > 0.12 || !active && t - tr[0].t > 0.06)) tr.shift();
    if (tr.length < 2) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 1; i < tr.length; i++) {
      var a = tr[i - 1], b = tr[i], k = i / tr.length;
      ctx.fillStyle = 'rgba(120,230,215,' + 0.32 * k + ')';
      ctx.beginPath(); ctx.moveTo(a.tx, a.ty); ctx.lineTo(b.tx, b.ty); ctx.lineTo(b.bx, b.by); ctx.lineTo(a.bx, a.by); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(235,255,250,0.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tr[0].tx, tr[0].ty);
    for (i = 1; i < tr.length; i++) ctx.lineTo(tr[i].tx, tr[i].ty);
    ctx.stroke(); ctx.restore();
  };

  // ------------------------------------------------------------------
  // ENEMIGOS
  // ------------------------------------------------------------------
  function flashOn(ctx, e) { if (e.flash > 0) ctx.filter = 'brightness(2.4) saturate(0.4)'; }
  // Cangrejo ahogado: caparazón anguloso con costras, patas articuladas, pinza asimétrica
  Art.drawCrab = function (ctx, e, t) {
    var cx = e.x + e.w / 2, by = e.y + e.h, col = '#6e4536';
    ctx.save(); ctx.translate(cx, by); ctx.scale(e.facing, 1); flashOn(ctx, e);
    var ph = e.anim * (e.state === 'rush' ? 26 : 13), tele = e.state === 'tele';
    var legs = [-11, -5, 2, 8];
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < legs.length; i++) {
        var hx = legs[i] * 0.8, hy = -9, s = Math.sin(ph + i * 1.6 + pass * Math.PI);
        var fx = legs[i] * 1.5 + (pass ? 2 : -2) + s * 3, fy = -Math.max(0, s) * 3;
        var k = ik(hx, hy, fx, fy, 8, 9, i < 2 ? -1 : 1);
        var lc = pass ? shade(col, -0.1) : shade(col, -0.4);
        tube(ctx, hx, hy, k.jx, k.jy - 1, 2.4, lc); tube(ctx, k.jx, k.jy - 1, k.ex, k.ey, 1.7, lc);
      }
      if (pass === 0) {
        // caparazón
        paint(ctx, function () { ctx.moveTo(-16, -8); ctx.lineTo(-14, -14); ctx.lineTo(-7, -18.5); ctx.lineTo(5, -19); ctx.lineTo(13, -15); ctx.lineTo(17, -9); ctx.lineTo(11, -5.5); ctx.lineTo(-10, -5.5); ctx.closePath(); }, col, -6, -19, 8, -5, { hi: 0.3, lo: 0.5 });
        ctx.save(); ctx.clip();
        Art.hatch(ctx, -16, -20, 34, 15, 2.2, 0.75, '#000', 0.12, 0.5);
        ctx.fillStyle = 'rgba(220,210,190,0.55)'; [[-9, -14, 2], [-4, -16.5, 1.4], [8, -15, 1.8], [2, -12, 1.2]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], q[2], 0, 7); ctx.fill(); });
        ctx.restore();
        ctx.fillStyle = shade(col, -0.5); [[-12, -15.5], [-3, -19], [6, -18.8]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(q[0] - 1.5, q[1] + 0.5); ctx.lineTo(q[0], q[1] - 3); ctx.lineTo(q[0] + 1.5, q[1] + 0.5); ctx.fill(); });
      }
    }
    // pedúnculos oculares
    tube(ctx, 9, -17, 10, -22, 1.2, shade(col, -0.2), false); tube(ctx, 12, -16, 14, -21, 1.2, shade(col, -0.2), false);
    var ec = tele ? '#ffe9a6' : '#9fd8c4';
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 12, -22, tele ? 9 : 5, ec, tele ? 0.8 : 0.4); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = ec; ctx.beginPath(); ctx.arc(10, -22.5, 1.3, 0, 7); ctx.arc(14, -21.5, 1.3, 0, 7); ctx.fill();
    // pinzas
    var raise = tele ? -9 : e.state === 'rush' ? -4 : Math.sin(t * 2 + e.seed) * 1;
    tube(ctx, 13, -10, 18, -12 + raise * 0.5, 3, shade(col, -0.1));
    ctx.save(); ctx.translate(19, -13 + raise); ctx.rotate(-0.3 + (tele ? -0.4 : 0));
    paint(ctx, function () { ctx.ellipse(3, 0, 6.5, 4.6, 0, 0, 7); }, '#7b4b3b', 0, -4, 6, 4, { hi: 0.3, lo: 0.5 });
    var op = tele ? 0.5 : 0.15;
    paint(ctx, function () { ctx.moveTo(7, -2); ctx.quadraticCurveTo(13, -5 - op * 6, 15, -1 - op * 4); ctx.lineTo(9, 0); ctx.closePath(); }, '#8a5a48', 7, -5, 15, 0, {});
    paint(ctx, function () { ctx.moveTo(7, 2); ctx.quadraticCurveTo(12, 4 + op * 4, 14, 1.5 + op * 3); ctx.lineTo(9, 0.5); ctx.closePath(); }, '#8a5a48', 7, 0, 14, 4, {});
    ctx.restore();
    tube(ctx, -12, -9, -17, -11, 2, shade(col, -0.3));
    paint(ctx, function () { ctx.ellipse(-18.5, -11.5, 3.2, 2.4, 0.3, 0, 7); }, shade(col, -0.15), -21, -14, -16, -9, {});
    ctx.restore();
  };
  // Medusa farol: campana translúcida con capas, órganos luminosos y filamentos
  Art.drawJelly = function (ctx, e, t) {
    var cx = e.x + e.w / 2, cy = e.y + 12, tele = e.state === 'tele', pulse = e.state === 'pulse';
    var sc = tele ? 1 + Math.sin(t * 40) * 0.06 : pulse ? 1.3 : 1 + Math.sin(t * 3 + e.seed) * 0.04;
    ctx.save(); ctx.translate(cx, cy); flashOn(ctx, e);
    // filamentos
    ctx.lineWidth = 0.7;
    for (var i = 0; i < 7; i++) {
      ctx.strokeStyle = 'rgba(200,190,230,' + (0.35 - i * 0.02) + ')';
      ctx.beginPath(); var x0 = -10 + i * 3.4; ctx.moveTo(x0, 3);
      for (var k = 1; k <= 8; k++) ctx.lineTo(x0 + Math.sin(t * 2.6 + i * 0.8 + k * 0.7) * (1 + k * 0.5), 3 + k * 4.2);
      ctx.stroke();
    }
    // brazos orales
    for (i = 0; i < 3; i++) {
      ctx.strokeStyle = 'rgba(230,200,220,0.45)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-3 + i * 3, 2); ctx.bezierCurveTo(-5 + i * 3 + Math.sin(t * 2 + i) * 3, 10, -1 + i * 3, 16, -3 + i * 3 + Math.sin(t * 2.4 + i) * 4, 24); ctx.stroke();
    }
    ctx.scale(sc, 1 / Math.sqrt(sc));
    ctx.globalCompositeOperation = 'lighter';
    glow(ctx, 0, -3, 30, tele || pulse ? '#ffe0a0' : '#c0a8ff', tele || pulse ? 0.55 : 0.22);
    ctx.globalCompositeOperation = 'source-over';
    var bg = ctx.createRadialGradient(-3, -9, 1, 0, -4, 16);
    bg.addColorStop(0, 'rgba(235,230,255,0.55)'); bg.addColorStop(0.6, 'rgba(160,150,210,0.32)'); bg.addColorStop(1, 'rgba(110,100,170,0.18)');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-14, 3); ctx.bezierCurveTo(-15, -12, -7, -16, 0, -16); ctx.bezierCurveTo(7, -16, 15, -12, 14, 3);
    for (i = 0; i <= 8; i++) ctx.lineTo(14 - i * 3.5, 3 + (i % 2) * 2.2);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(235,240,255,0.6)'; ctx.lineWidth = 0.8; ctx.stroke();
    // órganos
    for (i = 0; i < 4; i++) { var a = i / 4 * Math.PI * 2 + t * 0.3; ctx.fillStyle = tele || pulse ? 'rgba(255,230,160,0.9)' : 'rgba(230,200,150,0.6)'; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 5, -5 + Math.sin(a) * 2.5, 2.2, 1.4, a, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-4, -9, 6, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
    ctx.restore();
  };
  // Ave de bruma: silueta afilada, alas largas con plumas desflecadas
  Art.drawGull = function (ctx, e, t) {
    var cx = e.x + e.w / 2, cy = e.y + e.h / 2, st = e.state;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(e.facing, 1); flashOn(ctx, e);
    if (st === 'dive') ctx.rotate(0.55);
    var flap = st === 'tele' ? -1.1 : st === 'dive' ? 0.9 : Math.sin(t * 7 + e.seed);
    function wing(dark, off) {
      var col = dark ? '#7f8a8e' : '#c4cccd';
      var tipX = -6 - 16 * Math.cos(flap * 0.6), tipY = -2 - flap * 16;
      paint(ctx, function () {
        ctx.moveTo(2 + off, -2); ctx.quadraticCurveTo(-4 + off, -6 - flap * 9, tipX + off, tipY);
        for (var i = 0; i < 5; i++) { var q = i / 4; ctx.lineTo(TL.lerp(tipX, 0, q) + off + 1.5, TL.lerp(tipY, 2, q) + 3.2); ctx.lineTo(TL.lerp(tipX, 0, q) + off + 3, TL.lerp(tipY, 2, q) + 1); }
        ctx.closePath();
      }, col, 0, -10, 0, 4, { hi: 0.25, lo: 0.45 });
      ctx.strokeStyle = 'rgba(30,30,40,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tipX + off, tipY); ctx.lineTo(tipX + off + 5, tipY + 3.5); ctx.stroke();
    }
    wing(true, 3);
    // cuerpo
    paint(ctx, function () { ctx.moveTo(-15, 1); ctx.lineTo(-10, -1); ctx.quadraticCurveTo(0, -5, 9, -4); ctx.quadraticCurveTo(13, -2, 10, 2); ctx.quadraticCurveTo(0, 5, -10, 2.5); ctx.lineTo(-16, 4); ctx.closePath(); }, '#d6dcda', 0, -5, 0, 5, { hi: 0.15, lo: 0.4 });
    paint(ctx, function () { ctx.ellipse(11, -4.5, 4.4, 3.6, -0.2, 0, 7); }, '#dfe3e0', 10, -8, 12, -1, {});
    ctx.fillStyle = 'rgba(40,40,50,0.55)'; ctx.beginPath(); ctx.ellipse(12, -5, 2.8, 1.6, 0, 0, 7); ctx.fill();
    paint(ctx, function () { ctx.moveTo(14.5, -5.5); ctx.lineTo(21, -3.6); ctx.lineTo(14.5, -3); ctx.closePath(); }, '#b9a27a', 14, -6, 20, -3, { lw: 0.5 });
    var ec = st === 'tele' ? '#ffe2a0' : '#bfe6e2';
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 12.5, -5.3, st === 'tele' ? 8 : 4, ec, 0.7); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = ec; ctx.fillRect(12, -5.8, 1.6, 1.2);
    wing(false, 0);
    ctx.restore();
  };
  // Percebe escupidor: racimo de conos de distintos tamaños sobre roca
  Art.drawBarnacle = function (ctx, e, t) {
    var cx = e.x + e.w / 2, by = e.y + e.h, open = e.open, tele = e.state === 'tele';
    ctx.save(); ctx.translate(cx, by); flashOn(ctx, e);
    var sw = tele ? 1 + Math.sin(t * 35) * 0.05 : 1; ctx.scale(sw, sw);
    paint(ctx, function () { ctx.moveTo(-17, 0); ctx.quadraticCurveTo(-15, -7, -6, -8); ctx.quadraticCurveTo(6, -9, 16, -5); ctx.lineTo(17, 0); ctx.closePath(); }, '#5d5a55', -10, -8, 10, 0, {});
    function cone(x, y, w, hgt, main) {
      paint(ctx, function () { ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w * 0.28, y - hgt); ctx.lineTo(x + w * 0.28, y - hgt); ctx.lineTo(x + w / 2, y); ctx.closePath(); }, '#b3aa98', x - w / 2, 0, x + w / 2, 0, { hi: 0.3, lo: 0.5 });
      ctx.strokeStyle = 'rgba(60,50,40,0.45)'; ctx.lineWidth = 0.6;
      for (var i = 1; i < 4; i++) { var yy = y - hgt * i / 4, ww = TL.lerp(w / 2, w * 0.28, i / 4); ctx.beginPath(); ctx.moveTo(x - ww, yy); ctx.lineTo(x + ww, yy); ctx.stroke(); }
      for (i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * w * 0.18, y); ctx.lineTo(x + i * w * 0.1, y - hgt); ctx.stroke(); }
      var top = y - hgt, ow = w * 0.28;
      if (main) {
        if (open > 0.05) {
          ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, top, 10 + open * 8, tele ? '#ffe0a0' : '#ffb870', 0.5 * open + (tele ? 0.3 : 0)); ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = tele ? '#ffeab8' : '#c87a4a'; ctx.beginPath(); ctx.ellipse(x, top, ow * open, 1.8, 0, 0, 7); ctx.fill();
        }
        [-1, 1].forEach(function (s) {
          ctx.save(); ctx.translate(x + s * ow, top); ctx.rotate(s * open * 0.9);
          paint(ctx, function () { ctx.moveTo(0, 0); ctx.lineTo(-s * ow, -2.5); ctx.lineTo(-s * ow, 0.5); ctx.closePath(); }, '#cfc6b3', 0, -3, 0, 1, { lw: 0.6 });
          ctx.restore();
        });
      } else { ctx.fillStyle = '#3a3530'; ctx.beginPath(); ctx.ellipse(x, top, ow, 1.2, 0, 0, 7); ctx.fill(); }
    }
    cone(-11, -4, 9, 8, false); cone(12, -3, 8, 7, false); cone(7, -6, 7, 6, false);
    cone(0, -6, 20, 18, true);
    ctx.restore();
  };
  // Centinela de coral: guardián de piedra encapuchado, con ancla de piedra como arma
  Art.drawSentinel = function (ctx, e, t) {
    var cx = e.x + e.w / 2, by = e.y + e.h, st = e.state, col = '#7a8580';
    ctx.save(); ctx.translate(cx, by); ctx.scale(e.facing, 1); flashOn(ctx, e);
    var step = st === 'walk' ? Math.sin(e.anim * 5) : 0, bob = Math.abs(step) * 1.5;
    ctx.translate(0, -bob);
    var tele = st === 'tele';
    var arm = tele ? -2.3 + Math.sin(t * 30) * 0.04 : st === 'slam' ? 1.0 : st === 'recover' ? 1.25 : 0.6 + step * 0.1;
    // ancla (detrás si está en reposo)
    function weapon() {
      var shX = 9, shY = -44, hx = shX + Math.cos(arm) * 18, hy = shY + Math.sin(arm) * 18;
      var k = ik(shX, shY, hx, hy, 10, 10, 1);
      tube(ctx, shX, shY, k.jx, k.jy, 6, col); tube(ctx, k.jx, k.jy, k.ex, k.ey, 5, col);
      var wa = arm + 0.15, wx = k.ex + Math.cos(wa) * 24, wy = k.ey + Math.sin(wa) * 24;
      tube(ctx, k.ex - Math.cos(wa) * 6, k.ey - Math.sin(wa) * 6, wx, wy, 3.2, '#5d6461');
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(wa - Math.PI / 2);
      paint(ctx, function () { ctx.moveTo(-12, -2); ctx.quadraticCurveTo(0, 12, 12, -2); ctx.lineTo(9, -5); ctx.quadraticCurveTo(0, 6, -9, -5); ctx.closePath(); }, '#6b7470', -12, -5, 12, 8, { hi: 0.3, lo: 0.55 });
      ctx.fillStyle = 'rgba(190,120,105,0.8)'; ctx.beginPath(); ctx.arc(-6, 2, 2.2, 0, 7); ctx.arc(5, 3, 1.6, 0, 7); ctx.fill();
      if (tele) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 2, 22, '#ffe2a0', 0.55); ctx.globalCompositeOperation = 'source-over'; }
      ctx.restore();
    }
    if (arm > 0.3) weapon();
    // túnica de piedra
    var sway = step * 2;
    paint(ctx, function () { ctx.moveTo(-10, -48); ctx.lineTo(10, -49); ctx.lineTo(15 + sway, 0); ctx.lineTo(-15 + sway * 0.5, 0); ctx.closePath(); }, col, -12, -50, 14, 0, { hi: 0.22, lo: 0.55 });
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(20,25,25,0.4)'; ctx.lineWidth = 1;
    for (var f = -9; f <= 9; f += 4.5) { ctx.beginPath(); ctx.moveTo(f * 0.6, -46); ctx.quadraticCurveTo(f, -24, f * 1.3 + sway * 0.6, 0); ctx.stroke(); }
    Art.hatch(ctx, -16, -50, 32, 50, 3, 0.9, '#000', 0.08, 0.5);
    ctx.fillStyle = 'rgba(40,70,60,0.35)'; ctx.fillRect(-16, -8, 32, 8);
    ctx.restore();
    // hombreras de losa
    paint(ctx, function () { ctx.moveTo(-14, -47); ctx.lineTo(14, -48); ctx.lineTo(16, -41); ctx.lineTo(-15, -40); ctx.closePath(); }, shade(col, 0.08), 0, -49, 0, -40, {});
    // capucha
    paint(ctx, function () { ctx.moveTo(-9, -46); ctx.quadraticCurveTo(-11, -60, -1, -64); ctx.quadraticCurveTo(10, -63, 9, -46); ctx.closePath(); }, shade(col, 0.05), 6, -64, -8, -46, { hi: 0.25, lo: 0.5 });
    ctx.fillStyle = '#121616'; ctx.beginPath(); ctx.ellipse(3, -53, 5, 6, 0, 0, 7); ctx.fill();
    var ec = tele ? '#ffe9b0' : '#7ff0d6';
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 4, -54, tele ? 16 : 9, ec, tele ? 0.85 : 0.55); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = ec; ctx.fillRect(1.5, -54.5, 5, 1.3);
    // coral creciendo en el hombro
    ctx.strokeStyle = '#a8685e'; ctx.lineCap = 'round';
    [[-12, -47, -17, -58], [-14, -52, -10, -60], [8, -48, 12, -56]].forEach(function (q, i) { ctx.lineWidth = 2.6 - i * 0.5; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.quadraticCurveTo(q[0] - 2, (q[1] + q[3]) / 2, q[2], q[3]); ctx.stroke(); });
    ctx.fillStyle = '#c98a7e'; [[-17, -58], [-10, -60], [12, -56]].forEach(function (q) { ctx.beginPath(); ctx.arc(q[0], q[1], 1.6, 0, 7); ctx.fill(); });
    if (arm <= 0.3) weapon();
    ctx.restore();
  };

  // ------------------------------------------------------------------
  // OBJETOS
  // ------------------------------------------------------------------
  Art.drawFaro = function (ctx, f, t) {
    var x = f.x + f.w / 2, by = f.y + f.h;
    ctx.save(); ctx.translate(x, by);
    paint(ctx, function () { ctx.moveTo(-20, 0); ctx.quadraticCurveTo(-16, -8, -6, -9); ctx.lineTo(8, -9); ctx.quadraticCurveTo(18, -7, 21, 0); ctx.closePath(); }, '#5e5a54', -10, -9, 10, 0, {});
    paint(ctx, function () { ctx.moveTo(-14, -6); ctx.lineTo(-9, -78); ctx.lineTo(9, -78); ctx.lineTo(14, -6); ctx.closePath(); }, '#cfc8ba', -14, 0, 14, 0, { hi: 0.15, lo: 0.5 });
    ctx.save(); ctx.beginPath(); ctx.moveTo(-14, -6); ctx.lineTo(-9, -78); ctx.lineTo(9, -78); ctx.lineTo(14, -6); ctx.clip();
    ctx.fillStyle = 'rgba(70,90,92,0.85)'; ctx.fillRect(-15, -44, 30, 12); ctx.fillRect(-15, -24, 30, 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 0.7;
    for (var yy = -10; yy > -78; yy -= 6) { ctx.beginPath(); ctx.moveTo(-15, yy); ctx.lineTo(15, yy); ctx.stroke(); }
    var sgrad = ctx.createLinearGradient(-14, 0, 14, 0); sgrad.addColorStop(0, 'rgba(0,0,0,0)'); sgrad.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = sgrad; ctx.fillRect(-15, -80, 30, 80);
    ctx.restore();
    paint(ctx, function () { ctx.moveTo(-3.5, -6); ctx.lineTo(-3.5, -15); ctx.quadraticCurveTo(0, -18, 3.5, -15); ctx.lineTo(3.5, -6); ctx.closePath(); }, '#3a2f26', 0, 0, 1, 0, {});
    ctx.fillStyle = f.lit ? 'rgba(255,220,150,0.8)' : '#2c2a28'; ctx.fillRect(-1.5, -58, 3, 5);
    // galería y linterna
    paint(ctx, function () { ctx.rect(-13, -82, 26, 4); }, '#3b3f42', 0, -82, 0, -78, {});
    ctx.strokeStyle = '#2c3033'; ctx.lineWidth = 0.8; for (var rx = -12; rx <= 12; rx += 4) { ctx.beginPath(); ctx.moveTo(rx, -82); ctx.lineTo(rx, -87); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-13, -87); ctx.lineTo(13, -87); ctx.stroke();
    var lit = f.lit;
    ctx.fillStyle = lit ? '#ffe2a6' : '#4a5254'; ctx.fillRect(-7, -97, 14, 15);
    ctx.strokeStyle = '#2c3033'; ctx.lineWidth = 1; ctx.strokeRect(-7, -97, 14, 15); ctx.beginPath(); ctx.moveTo(0, -97); ctx.lineTo(0, -82); ctx.stroke();
    paint(ctx, function () { ctx.moveTo(-9, -97); ctx.lineTo(0, -106); ctx.lineTo(9, -97); ctx.closePath(); }, '#3b3f42', -9, -106, 9, -97, {});
    if (lit) {
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, 0, -90, 50, '#ffd890', 0.6);
      var a = t * 1.1, d = Math.cos(a);
      var bg = ctx.createLinearGradient(0, -90, d * 300, -90);
      bg.addColorStop(0, 'rgba(255,230,170,0.28)'); bg.addColorStop(1, 'rgba(255,230,170,0)');
      ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(0, -90); ctx.lineTo(d * 300, -90 - 26 * Math.abs(d) - 4); ctx.lineTo(d * 300, -90 + 26 * Math.abs(d) + 4); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    } else if (f.near) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -90, 14, '#ffe6b0', 0.3 + Math.sin(t * 4) * 0.15); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
  };
  Art.drawFragment = function (ctx, f, t) {
    var cx = f.x + f.w / 2, cy = f.y + f.h / 2 + Math.sin(t * 2.2) * 3.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 0, 44, '#9ff0e0', 0.45); ctx.globalCompositeOperation = 'source-over';
    // rosa de los vientos tenue detrás
    ctx.save(); ctx.rotate(t * 0.25); ctx.strokeStyle = 'rgba(220,240,230,0.35)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.stroke();
    for (var i = 0; i < 16; i++) { var a = i / 16 * Math.PI * 2, l = i % 4 ? 16 : 24; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); ctx.stroke(); }
    ctx.restore();
    ctx.rotate(Math.sin(t * 1.3) * 0.25 + f.idx * 2.1);
    paint(ctx, function () { ctx.moveTo(0, -17); ctx.lineTo(5, 3); ctx.lineTo(0, 9); ctx.lineTo(-5, 3); ctx.closePath(); }, '#c9a45a', -5, -17, 5, 9, { hi: 0.45, lo: 0.4 });
    ctx.fillStyle = 'rgba(255,250,220,0.5)'; ctx.beginPath(); ctx.moveTo(0, -17); ctx.lineTo(0, 9); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(80,60,30,0.6)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 4); ctx.stroke();
    ctx.restore();
  };
  Art.drawHeal = function (ctx, f, t) {
    var cx = f.x + f.w / 2, cy = f.y + f.h / 2 + Math.sin(t * 3) * 2.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, 2, 20, '#8ff0dc', 0.35); ctx.globalCompositeOperation = 'source-over';
    paint(ctx, function () { ctx.moveTo(-2, -6); ctx.lineTo(2, -6); ctx.lineTo(2, -3); ctx.quadraticCurveTo(6, -1, 6, 3); ctx.quadraticCurveTo(6, 8, 0, 8); ctx.quadraticCurveTo(-6, 8, -6, 3); ctx.quadraticCurveTo(-6, -1, -2, -3); ctx.closePath(); }, '#6fc8b8', -5, -5, 5, 8, { hi: 0.5 });
    ctx.fillStyle = '#7a6046'; ctx.fillRect(-2.2, -9, 4.4, 3.5);
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(-3.5, 0, 1.2, 4);
    ctx.restore();
  };
  Art.drawSign = function (ctx, s, t) {
    var x = s.x + 16, by = s.y + 32;
    ctx.save(); ctx.translate(x, by);
    tube(ctx, 0, 0, 0, -30, 2.8, '#57463a');
    paint(ctx, function () { ctx.moveTo(-11, -35); ctx.lineTo(10, -36); ctx.lineTo(11, -21); ctx.lineTo(4, -20); ctx.lineTo(2, -22); ctx.lineTo(-10, -20); ctx.closePath(); }, '#cdbf9f', -10, -36, 10, -20, { hi: 0.15, lo: 0.3 });
    ctx.strokeStyle = 'rgba(60,45,35,0.55)'; ctx.lineWidth = 0.6;
    ctx.beginPath(); ctx.moveTo(-7, -31); ctx.quadraticCurveTo(-2, -33, 6, -30); ctx.moveTo(-7, -27); ctx.lineTo(3, -27); ctx.moveTo(-6, -24); ctx.lineTo(6, -24.5); ctx.stroke();
    ctx.fillStyle = '#3a2e24'; ctx.fillRect(-0.8, -34.5, 1.6, 1.6);
    if (s.near) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -44 + Math.sin(t * 4) * 1.5, 7, '#ffe0a0', 0.8); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore();
  };
  Art.drawExit = function (ctx, e, t) {
    var x = e.x + e.w / 2, by = e.y + e.h;
    ctx.save(); ctx.translate(x, by);
    tube(ctx, 0, 0, 0, -62, 3, '#57463a');
    var wv = Math.sin(t * 3) * 3;
    paint(ctx, function () { ctx.moveTo(1, -60); ctx.quadraticCurveTo(12, -58 + wv * 0.5, 26 + wv, -55); ctx.quadraticCurveTo(14, -52 - wv * 0.3, 1, -48); ctx.closePath(); }, '#7a5f45', 1, -60, 26, -48, { hi: 0.2 });
    ctx.strokeStyle = '#b8955a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, -40); ctx.lineTo(6, -40); ctx.stroke();
    ctx.restore();
  };
  Art.drawGate = function (ctx, g) {
    if (g.h <= 1) return;
    paint(ctx, function () { ctx.rect(g.x - 3, g.y - 6, g.w + 6, 8); }, '#5c5658', 0, g.y - 6, 0, g.y + 2, {});
    ctx.strokeStyle = '#2a2a2e'; ctx.lineCap = 'butt';
    for (var x = g.x + 4; x < g.x + g.w; x += 8) tube(ctx, x, g.y, x, g.y + g.h, 2.4, '#3f3d42');
    for (var y = g.y + 14; y < g.y + g.h; y += 26) tube(ctx, g.x, y, g.x + g.w, y, 2, '#3f3d42');
    for (x = g.x + 4; x < g.x + g.w; x += 8) { ctx.fillStyle = '#2a2a2e'; ctx.beginPath(); ctx.moveTo(x - 2.5, g.y + g.h - 1); ctx.lineTo(x, g.y + g.h + 5); ctx.lineTo(x + 2.5, g.y + g.h - 1); ctx.fill(); }
    ctx.strokeStyle = 'rgba(80,110,80,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g.x + 5, g.y); ctx.quadraticCurveTo(g.x + 14, g.y + g.h * 0.4, g.x + 8, g.y + g.h * 0.8); ctx.stroke();
  };

  // ------------------------------------------------------------------
  // INTERFAZ (sobria: paneles oscuros translúcidos con filete dorado)
  // ------------------------------------------------------------------
  Art.panel = function (ctx, x, y, w, h, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.92 : Math.max(alpha, 0.75);
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(22,24,30,0.92)'); g.addColorStop(1, 'rgba(12,13,18,0.94)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(207,174,106,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
    ctx.strokeStyle = 'rgba(207,174,106,0.18)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = GOLD;
    [[x + 4.5, y + 4.5], [x + w - 4.5, y + 4.5], [x + 4.5, y + h - 4.5], [x + w - 4.5, y + h - 4.5]].forEach(function (q) { ctx.beginPath(); ctx.moveTo(q[0], q[1] - 3); ctx.lineTo(q[0] + 3, q[1]); ctx.lineTo(q[0], q[1] + 3); ctx.lineTo(q[0] - 3, q[1]); ctx.fill(); });
    ctx.restore();
  };
  // papel de carta náutica (mapa de transición)
  Art.parchment = function (ctx, x, y, w, h) {
    var g = ctx.createRadialGradient(x + w / 2, y + h / 2, 50, x + w / 2, y + h / 2, w * 0.7);
    g.addColorStop(0, '#d9ccad'); g.addColorStop(1, '#a8977a');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(60,45,30,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x + 10.5, y + 10.5, w - 21, h - 21);
    ctx.strokeStyle = 'rgba(60,45,30,0.25)'; ctx.strokeRect(x + 14.5, y + 14.5, w - 29, h - 29);
    Art.hatch(ctx, x, y, w, h, 3, 0.7, '#5a4630', 0.04);
  };
  Art.text = function (ctx, s, x, y, size, color, align, weight, spacing) {
    if (!color || color === INK) color = UIC; else if (color === '#1d3f3c') color = GOLD;
    ctx.font = (weight || '') + ' ' + size + 'px ' + FONT;
    ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = (spacing || 0) + 'px';
    ctx.fillStyle = color; ctx.fillText(s, x, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  };
  Art.textS = function (ctx, s, x, y, size, color, align, weight, spacing) {
    ctx.save(); ctx.shadowColor = 'rgba(5,4,8,0.9)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 1;
    Art.text(ctx, s, x, y, size, color, align, weight, spacing); ctx.restore();
  };
  Art.wrap = function (ctx, s, maxW, size) {
    ctx.font = size + 'px ' + FONT;
    var words = s.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) { var tst = cur ? cur + ' ' + words[i] : words[i]; if (ctx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = tst; }
    if (cur) lines.push(cur);
    return lines;
  };
  Art.shell = function (ctx, x, y, full) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(-8, -1); ctx.quadraticCurveTo(-8, -9, 0, -9); ctx.quadraticCurveTo(8, -9, 8, -1); ctx.closePath();
    if (full) {
      var g = ctx.createLinearGradient(-8, -9, 8, 7); g.addColorStop(0, '#f2dccb'); g.addColorStop(0.6, '#c99a82'); g.addColorStop(1, '#7c5644');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(40,25,20,0.9)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = 'rgba(80,50,40,0.5)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (var i = -2; i <= 2; i++) { ctx.moveTo(0, 6); ctx.lineTo(i * 3.2, -7.5); } ctx.stroke();
    } else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(207,174,106,0.45)'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  };
  Art.flask = function (ctx, x, y, full) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(-1.6, -5); ctx.lineTo(1.6, -5); ctx.lineTo(1.6, -2.5); ctx.quadraticCurveTo(5, -1, 5, 2.5); ctx.quadraticCurveTo(5, 6.5, 0, 6.5); ctx.quadraticCurveTo(-5, 6.5, -5, 2.5); ctx.quadraticCurveTo(-5, -1, -1.6, -2.5); ctx.closePath();
    if (full) { var g = ctx.createLinearGradient(-5, -2, 5, 6); g.addColorStop(0, '#bff5ea'); g.addColorStop(1, '#3f8f84'); ctx.fillStyle = g; ctx.fill(); }
    else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); }
    ctx.strokeStyle = full ? 'rgba(20,40,40,0.9)' : 'rgba(207,174,106,0.45)'; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = '#7a6046'; ctx.fillRect(-1.8, -7.5, 3.6, 2.6);
    ctx.restore();
  };
  Art.compassPiece = function (ctx, x, y, i, have) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(i * 2.094);
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(4, 2); ctx.lineTo(0, 6); ctx.lineTo(-4, 2); ctx.closePath();
    if (have) { var g = ctx.createLinearGradient(-4, -10, 4, 6); g.addColorStop(0, '#f2dc9e'); g.addColorStop(1, '#8a6a30'); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(40,30,15,0.9)'; }
    else { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.strokeStyle = 'rgba(207,174,106,0.45)'; }
    ctx.lineWidth = 0.9; ctx.stroke();
    ctx.restore();
  };
})();
