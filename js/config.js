'use strict';
// TIDELIGHT — parámetros de combate y feel, separados del código (tiempos en segundos, distancias en px).
// Cambia un valor cada vez y anota el antes y el después.
//   dur     duración total del ataque
//   active  ventana [inicio, fin] en la que el golpe hace daño
//   cancelAt a partir de cuándo se puede encadenar el siguiente golpe del combo
//   dmg/kb  daño y retroceso al enemigo
//   box     caja de golpe: fx = desplazamiento desde el borde delantero, y = desde la cabeza,
//           back = detrás de ella, c = centrada (giro completo), up/down = vertical
//   push/pushAt  impulso propio hacia delante y en qué instante se aplica (la anticipación va antes)
var TL = window.TL = window.TL || {};
TL.CFG = {
  attackBuffer: 0.15,      // una pulsación de ataque se recuerda este tiempo
  comboWindow: 0.32,       // tras acabar un golpe del combo, tiempo para seguir con el siguiente
  dashAttackWindow: 0.12,  // tras el impulso, el ataque sale como «Estocada de ola»
  sweepSpeed: 200,         // a partir de esta velocidad, atacar en el suelo es la «Estocada de frenada»
  rootDecel: 5200,         // frenada en seco de los ataques con root (px/s²)
  heal: { raise: 0.5, slam: 0.6, end: 0.9 },  // curación: alza la lanza → la clava (aquí cura) → se recupera
  attacks: {
    slash:      { name: 'Tajo',                 dur: 0.26, active: [0.04, 0.15], cancelAt: 0.15, dmg: 1, kb: 170, box: { fx: -6, y: -8, w: 60, h: 52 }, push: 60, hitstop: 0.045, sfx: 'slash' },
    twirl:      { name: 'Molinete',             dur: 0.32, active: [0.05, 0.22], cancelAt: 0.2,  dmg: 1, kb: 200, box: { fx: -16, y: -16, w: 66, h: 66 }, push: 40, hitstop: 0.045, sfx: 'twirl' },
    thrust:     { name: 'Estocada',             dur: 0.38, active: [0.1, 0.21], dmg: 2, kb: 340, box: { fx: -4, y: 6, w: 88, h: 24 }, push: 260, pushAt: 0.09, hitstop: 0.08, sfx: 'thrust' },
    sweep:      { name: 'Estocada de frenada',  dur: 0.34, active: [0.06, 0.18], dmg: 2, kb: 320, box: { fx: -4, y: 4, w: 92, h: 26 }, root: true, hitstop: 0.07, sfx: 'thrust' },
    reverse:    { name: 'Revés',                dur: 0.3,  active: [0.06, 0.17], dmg: 1, kb: 260, box: { back: true, fx: -6, y: -6, w: 62, h: 50 }, hitstop: 0.05, sfx: 'slash3', turn: true },
    flip:       { name: 'Pirueta',              dur: 0.42, active: [0.06, 0.36], dmg: 1, kb: 180, box: { c: true, w: 92, h: 50 }, hover: -150, hitstop: 0.04, sfx: 'flip' },
    airslash:   { name: 'Tajo aéreo',           dur: 0.26, active: [0.04, 0.15], cancelAt: 0.2,  dmg: 1, kb: 170, box: { fx: -6, y: -10, w: 58, h: 56 }, hitstop: 0.045, sfx: 'slash' },
    dashthrust: { name: 'Estocada de ola',      dur: 0.32, active: [0.0, 0.2],  dmg: 2, kb: 320, box: { fx: -4, y: 4, w: 94, h: 28 }, push: 520, hitstop: 0.07, sfx: 'thrust', invuln: 0.1 },
    up:         { name: 'Corte ascendente',     dur: 0.3,  active: [0.03, 0.15], dmg: 1, kb: 140, box: { up: true }, hitstop: 0.045, sfx: 'slash' },
    plunge:     { name: 'Estocada descendente', dmg: 2, kb: 140, box: { down: true }, hitstop: 0.075 },
    wave:       { name: 'Ola de marea',         dur: 0.42, active: [0.06, 0.24], dmg: 3, kb: 380, box: { fx: -6, y: -26, w: 96, h: 80 }, hitstop: 0.075 }
  }
};
