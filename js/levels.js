'use strict';
// TIDELIGHT — definición de las tres zonas mediante un constructor de mapas
(function () {
  var T = TL.T = { EMPTY: 0, SOLID: 1, ONEWAY: 2, SPIKE: 3, WATER: 4, CRUMBLE: 5, BREAK: 6 };

  function Builder(w, h) {
    this.w = w; this.h = h; this.g = new Uint8Array(w * h);
    this.ents = []; this.movers = []; this.signs = [];
  }
  Builder.prototype = {
    set: function (x, y, v) { if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.g[y * this.w + x] = v; },
    fill: function (x0, y0, x1, y1, v) { for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) this.set(x, y, v); },
    ground: function (x0, x1, s) { this.fill(x0, s, x1, this.h - 1, T.SOLID); },
    block: function (x0, y0, x1, y1) { this.fill(x0, y0, x1, y1, T.SOLID); },
    plat: function (x0, x1, y) { this.fill(x0, y, x1, y, T.ONEWAY); },
    spikes: function (x0, x1, y) { this.fill(x0, y, x1, y, T.SPIKE); },
    water: function (x0, x1, s) { this.fill(x0, s, x1, this.h - 1, T.WATER); },
    crumble: function (x0, x1, y) { this.fill(x0, y, x1, y, T.CRUMBLE); },
    breakable: function (x0, y0, x1, y1) { this.fill(x0, y0, x1, y1, T.BREAK); },
    e: function (type, x, y, o) { var d = { type: type, tx: x, ty: y }; for (var k in o) d[k] = o[k]; this.ents.push(d); },
    mover: function (x, y, len, axis, range, speed) { this.movers.push({ tx: x, ty: y, len: len, axis: axis, range: range, speed: speed || 70 }); },
    sign: function (x, y, text) { this.signs.push({ tx: x, ty: y, text: text }); }
  };

  TL.Zones = [];

  // ------------------------------------------------------------------
  // ZONA 1 — Bajamar de las Conchas (llanuras de marea al amanecer)
  // ------------------------------------------------------------------
  TL.Zones.push({
    id: 0, name: 'Bajamar de las Conchas', sub: 'La marea se ha retirado más que nunca',
    palette: 'flats', music: 'z0', w: 182, h: 18,
    build: function (b) {
      b.ground(0, 24, 14);
      b.water(25, 27, 15);
      b.ground(28, 45, 14);
      b.block(34, 12, 36, 13);
      b.water(46, 50, 15);
      b.plat(47, 49, 12);
      b.ground(51, 70, 14);
      b.spikes(52, 53, 13);
      b.plat(55, 59, 11); b.plat(62, 66, 8);
      b.water(71, 74, 15);
      b.ground(75, 95, 13);
      b.ground(96, 135, 14);
      b.spikes(111, 116, 13);
      b.plat(113, 114, 11);
      b.block(120, 11, 125, 13); b.block(126, 9, 131, 13);
      b.ground(132, 181, 14);
      b.block(162, 11, 163, 13);
      b.block(164, 6, 167, 13);

      b.e('start', 2, 13);
      b.sign(6, 13, 'Muévete con A/D o ←/→. Salta con ESPACIO (o Z): mantén pulsado para saltar más alto.');
      b.sign(15, 13, 'Ataca con J (o X). Pulsa varias veces para un combo de tres golpes. ↑+J golpea hacia arriba.');
      b.sign(30, 13, 'Impulso: K, C o SHIFT. Durante el impulso eres intangible un instante. También funciona en el aire.');
      b.sign(78, 12, 'Mantén J para cargar la Ola de marea y suéltalo. En el aire, ↓+J lanza una estocada que rebota en enemigos y erizos.');
      b.sign(98, 13, 'Los faros son puntos de control: restauran tu vida, rellenan los frascos (F/H para curarte) y guardan la partida.');
      b.e('crab', 40, 13); b.e('crab', 60, 13); b.e('crab', 68, 13);
      b.e('heal', 64, 7);
      b.e('gull', 85, 8);
      b.e('barnacle', 92, 12);
      b.e('jelly', 88, 9);
      b.e('faro', 103, 13, { idx: 0 });
      b.e('jelly', 118, 10);
      b.e('crab', 128, 8);
      b.e('crab', 136, 13);
      b.e('gull', 141, 7);
      b.e('sentinel', 147, 13);
      b.e('fragment', 154, 12, { idx: 0 });
      b.sign(158, 13, 'Con la Aguja del Norte puedes saltar de nuevo en el aire. Pulsa SALTO otra vez para elevarte.');
      b.e('exit', 180, 13);
    }
  });

  // ------------------------------------------------------------------
  // ZONA 2 — Cisterna Sumergida (ruinas interiores bioluminiscentes)
  // ------------------------------------------------------------------
  TL.Zones.push({
    id: 1, name: 'Cisterna Sumergida', sub: 'Bajo el archipiélago, el agua recuerda',
    palette: 'cistern', music: 'z1', w: 192, h: 18,
    build: function (b) {
      b.block(0, 0, 191, 1);
      b.ground(0, 20, 14);
      b.water(21, 40, 15);
      b.block(30, 12, 31, 17);
      b.mover(21, 12, 3, 'x', 5, 60);
      b.mover(32, 12, 3, 'x', 6, 75);
      b.ground(41, 60, 14);
      b.block(48, 9, 52, 13);
      b.ground(61, 80, 16); b.spikes(61, 80, 15);
      b.crumble(62, 63, 13); b.crumble(66, 67, 13); b.crumble(70, 71, 13); b.crumble(74, 75, 13); b.crumble(78, 79, 13);
      b.ground(81, 100, 14);
      b.ground(101, 124, 16); b.spikes(101, 124, 15);
      b.mover(101, 13, 3, 'y', -5, 55);
      b.block(106, 7, 124, 8);
      b.ground(125, 191, 14);
      b.block(144, 12, 146, 13);
      b.breakable(165, 2, 166, 13);

      b.e('start', 2, 13);
      b.sign(6, 13, 'Las plataformas de madera flotante se mueven solas. Espera el momento y salta.');
      b.e('jelly', 44, 10);
      b.e('barnacle', 50, 8);
      b.e('heal', 52, 8);
      b.e('crab', 56, 13);
      b.sign(58, 13, 'Las losas agrietadas se hunden poco después de pisarlas. ¡No te detengas!');
      b.e('faro', 90, 13, { idx: 1 });
      b.e('jelly', 112, 4); b.e('jelly', 121, 5);
      b.e('crab', 116, 6);
      b.e('sentinel', 135, 13);
      b.e('barnacle', 145, 11);
      b.e('crab', 140, 13);
      b.e('fragment', 155, 12, { idx: 1 });
      b.sign(159, 13, 'Con la Aguja del Este, la Ola de marea cargada (mantén J) viaja lejos y rompe el coral.');
      b.e('crab', 172, 13);
      b.e('jelly', 178, 9);
      b.e('exit', 189, 13);
    }
  });

  // ------------------------------------------------------------------
  // ZONA 3 — Acantilado del Faro (ascenso al atardecer, viento y lluvia)
  // ------------------------------------------------------------------
  TL.Zones.push({
    id: 2, name: 'Acantilado del Faro', sub: 'Arriba, la luz espera',
    palette: 'cliff', music: 'z2', w: 156, h: 36, windUntil: 117,
    build: function (b) {
      b.ground(0, 18, 33);
      b.water(19, 22, 34);
      b.ground(23, 35, 31);
      b.water(36, 45, 34);
      b.plat(36, 39, 28); b.plat(41, 44, 25);
      b.ground(46, 52, 23);
      b.water(53, 58, 34);
      b.plat(54, 57, 20);
      b.ground(59, 75, 19);
      b.water(76, 80, 34);
      b.plat(77, 79, 17);
      b.ground(81, 95, 16);
      b.ground(96, 100, 14);
      b.ground(101, 149, 17);
      b.block(150, 0, 155, 35);

      b.e('start', 2, 32);
      b.sign(6, 32, 'El viento del acantilado sopla en ráfagas. Cuando veas las líneas blancas, agárrate al suelo o usa el impulso.');
      b.e('gull', 30, 25);
      b.e('barnacle', 50, 22);
      b.e('gull', 56, 14);
      b.e('crab', 64, 18);
      b.e('sentinel', 72, 18);
      b.e('jelly', 87, 12);
      b.e('crab', 91, 15);
      b.e('heal', 98, 13);
      b.e('gull', 99, 7);
      b.e('fragment', 104, 15, { idx: 2 });
      b.e('faro', 110, 16, { idx: 2 });
      b.sign(115, 16, 'Más allá, la Campana Ahogada vela la cima. Observa sus señales: brillo, sombra y temblor anuncian cada ataque.');
      b.e('bossgate', 118, 16);
      b.e('boss', 140, 16);
    },
    arena: { x0: 118, x1: 150, floor: 17 }
  });

  TL.buildLevel = function (zi) {
    var z = TL.Zones[zi], b = new Builder(z.w, z.h);
    z.build(b);
    return { zone: z, w: z.w, h: z.h, g: b.g, ents: b.ents, movers: b.movers, signs: b.signs };
  };
})();
