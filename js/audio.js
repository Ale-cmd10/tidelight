'use strict';
// TIDELIGHT — audio sintetizado en tiempo real con WebAudio (sin archivos externos)
(function () {
  var A = TL.Audio = {
    ctx: null, ready: false,
    settings: { music: true, sfx: true, muted: false },
    mood: 'menu', nextBar: 0, bar: 0, melodyRng: TL.rng(7),
    lastSfx: {},

    // notas MIDI -> Hz
    hz: function (m) { return 440 * Math.pow(2, (m - 69) / 12); },

    unlock: function () {
      if (TL.testMode) return;
      if (!this.ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try { this.build(new AC()); } catch (e) { TL.errors.push('audio: ' + e.message); return; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },

    build: function (ctx) {
      this.ctx = ctx;
      var c = ctx;
      this.master = c.createGain(); this.master.connect(c.destination);
      this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048; this.master.connect(this.analyser);
      // compresor suave para evitar saturación
      this.comp = c.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 4;
      this.comp.connect(this.master);
      this.musicBus = c.createGain(); this.sfxBus = c.createGain(); this.ambBus = c.createGain();
      this.musicBus.connect(this.comp); this.sfxBus.connect(this.comp); this.ambBus.connect(this.comp);
      // reverb generada (ruido con caída exponencial)
      this.reverb = c.createConvolver();
      var len = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, len, c.sampleRate), r = TL.rng(3);
      for (var ch = 0; ch < 2; ch++) {
        var d = ir.getChannelData(ch);
        for (var i = 0; i < len; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      this.reverb.buffer = ir;
      this.revGain = c.createGain(); this.revGain.gain.value = 0.55;
      this.reverb.connect(this.revGain); this.revGain.connect(this.comp);
      // eco para melodía
      this.delay = c.createDelay(1.5); this.delay.delayTime.value = 0.56;
      this.fb = c.createGain(); this.fb.gain.value = 0.32;
      this.delay.connect(this.fb); this.fb.connect(this.delay);
      this.delayOut = c.createGain(); this.delayOut.gain.value = 0.35;
      this.delay.connect(this.delayOut); this.delayOut.connect(this.musicBus);
      // ruido base
      var nlen = c.sampleRate * 3, nb = c.createBuffer(1, nlen, c.sampleRate), nd = nb.getChannelData(0), last = 0, rr = TL.rng(11);
      for (i = 0; i < nlen; i++) { var w = rr() * 2 - 1; last = (last + 0.02 * w) / 1.02; nd[i] = last * 3.5; }
      this.brown = nb;
      var wb = c.createBuffer(1, nlen, c.sampleRate), wd = wb.getChannelData(0);
      for (i = 0; i < nlen; i++) wd[i] = rr() * 2 - 1;
      this.white = wb;
      this.buildAmbience();
      this.nextBar = c.currentTime + 0.1;
      this.ready = true;
      this.apply();
    },

    buildAmbience: function () {
      var c = this.ctx;
      // oleaje: ruido marrón filtrado con LFO lento en volumen
      var src = c.createBufferSource(); src.buffer = this.brown; src.loop = true;
      var lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
      var g = c.createGain(); g.gain.value = 0.22;
      var lfo = c.createOscillator(); lfo.frequency.value = 0.09;
      var lfoG = c.createGain(); lfoG.gain.value = 0.16;
      lfo.connect(lfoG); lfoG.connect(g.gain);
      src.connect(lp); lp.connect(g); g.connect(this.ambBus);
      // espuma: ruido blanco por banda alta, muy bajo
      var src2 = c.createBufferSource(); src2.buffer = this.white; src2.loop = true;
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.6;
      var g2 = c.createGain(); g2.gain.value = 0.018;
      var lfo2 = c.createOscillator(); lfo2.frequency.value = 0.09;
      var lfoG2 = c.createGain(); lfoG2.gain.value = 0.014;
      lfo2.connect(lfoG2); lfoG2.connect(g2.gain);
      src2.connect(bp); bp.connect(g2); g2.connect(this.ambBus);
      // viento (zona 3): ruido con filtro que se abre durante las ráfagas
      var src3 = c.createBufferSource(); src3.buffer = this.white; src3.loop = true;
      this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 500; this.windF.Q.value = 1.4;
      this.windG = c.createGain(); this.windG.gain.value = 0;
      src3.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.ambBus);
      this.waveLP = lp; this.waveG = g;
      [src, src2, src3, lfo, lfo2].forEach(function (n) { n.start(); });
    },

    apply: function () {
      if (!this.ready) return;
      var t = this.ctx.currentTime, s = this.settings;
      this.master.gain.setTargetAtTime(s.muted ? 0 : 0.85, t, 0.05);
      this.musicBus.gain.setTargetAtTime(s.music ? 0.55 : 0, t, 0.1);
      this.ambBus.gain.setTargetAtTime(s.music ? 0.9 : 0, t, 0.1);
      this.sfxBus.gain.setTargetAtTime(s.sfx ? 0.75 : 0, t, 0.05);
    },
    level: function () { // nivel RMS real de la salida (para verificación)
      if (!this.ready || !this.analyser) return 0;
      var d = new Float32Array(this.analyser.fftSize); this.analyser.getFloatTimeDomainData(d);
      var s = 0; for (var i = 0; i < d.length; i++) s += d[i] * d[i];
      return Math.sqrt(s / d.length);
    },
    toggleMute: function () { this.settings.muted = !this.settings.muted; this.apply(); return this.settings.muted; },

    setMood: function (m) {
      if (this.mood === m) return;
      this.mood = m; this.bar = 0;
      if (!this.ready) return;
      var t = this.ctx.currentTime;
      var cut = { menu: 520, z0: 560, z1: 340, z2: 700, boss: 800, victory: 450, intro: 420 }[m] || 500;
      this.waveLP.frequency.setTargetAtTime(cut, t, 1.5);
      this.waveG.gain.setTargetAtTime(m === 'z1' ? 0.1 : 0.22, t, 1.5);
    },
    setWind: function (amount) {
      if (!this.ready) return;
      var t = this.ctx.currentTime;
      this.windG.gain.setTargetAtTime(amount * 0.12, t, 0.25);
      this.windF.frequency.setTargetAtTime(400 + amount * 900, t, 0.3);
    },

    // ----------- música generativa -----------
    songs: {
      menu: { bpm: 66, chords: [[50, 57, 60, 64], [46, 53, 57, 62], [41, 48, 57, 60], [48, 55, 59, 64]], scale: [62, 64, 65, 67, 69, 72, 74, 76], melody: 0.35 },
      intro: { bpm: 60, chords: [[50, 57, 62, 65], [46, 53, 58, 62], [43, 50, 58, 62], [45, 52, 57, 61]], scale: [62, 65, 67, 69, 72, 74], melody: 0.25 },
      z0: { bpm: 72, chords: [[50, 57, 60, 64], [46, 53, 57, 62], [41, 48, 57, 60], [48, 55, 59, 64]], scale: [62, 64, 65, 67, 69, 72, 74, 76, 77], melody: 0.5 },
      z1: { bpm: 58, chords: [[45, 52, 55, 60], [41, 48, 52, 57], [38, 45, 53, 57], [40, 47, 52, 56]], scale: [57, 60, 62, 64, 67, 69, 72], melody: 0.3 },
      z2: { bpm: 78, chords: [[40, 47, 55, 59], [36, 43, 52, 55], [43, 50, 55, 59], [38, 45, 54, 57]], scale: [64, 66, 67, 69, 71, 74, 76, 78], melody: 0.45 },
      boss: { bpm: 112, chords: [[38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52], [33, 45, 49, 52]], scale: [62, 65, 67, 69, 70, 72, 74], melody: 0.55, drums: true },
      victory: { bpm: 70, chords: [[50, 57, 62, 66], [43, 55, 59, 62], [47, 54, 59, 62], [45, 52, 57, 61]], scale: [66, 69, 71, 73, 74, 76, 78, 81], melody: 0.6 }
    },
    update: function () {
      if (!this.ready) return;
      var c = this.ctx;
      var song = this.songs[this.mood] || this.songs.menu;
      var beat = 60 / song.bpm, barLen = beat * 4;
      if (this.nextBar < c.currentTime) this.nextBar = c.currentTime + 0.05;
      while (this.nextBar < c.currentTime + 0.6) {
        this.scheduleBar(song, this.nextBar, beat);
        this.nextBar += barLen;
        this.bar++;
      }
    },
    scheduleBar: function (song, t0, beat) {
      var ch = song.chords[this.bar % song.chords.length];
      var barLen = beat * 4;
      for (var i = 0; i < ch.length; i++) this.pad(this.hz(ch[i] + (i === 0 ? 0 : 12)), t0, barLen * 1.05, i === 0 ? 0.05 : 0.035);
      this.pad(this.hz(ch[0] - 12), t0, barLen, 0.06, 'sine');
      var r = this.melodyRng;
      for (var b = 0; b < 8; b++) {
        if (r() < song.melody * (b % 2 === 0 ? 1 : 0.45)) {
          var n = song.scale[Math.floor(r() * song.scale.length)];
          this.pluck(this.hz(n), t0 + b * beat / 2, 0.08 + r() * 0.04);
        }
      }
      if (song.drums) {
        for (b = 0; b < 4; b++) {
          this.drum(t0 + b * beat, b % 2 === 0 ? 0.5 : 0.28);
          this.tick(t0 + b * beat + beat / 2, 0.04);
        }
      }
    },
    pad: function (f, t, dur, vol, type) {
      var c = this.ctx;
      var g = c.createGain(), lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1100;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(1.2, dur * 0.35));
      g.gain.setValueAtTime(vol, t + dur * 0.7);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.8);
      var o1 = c.createOscillator(), o2 = c.createOscillator();
      o1.type = type || 'triangle'; o2.type = type || 'triangle';
      o1.frequency.value = f; o2.frequency.value = f * 1.004;
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.musicBus); g.connect(this.reverb);
      o1.start(t); o2.start(t); o1.stop(t + dur + 1); o2.stop(t + dur + 1);
    },
    pluck: function (f, t, vol) {
      var c = this.ctx;
      var g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator();
      o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.01;
      var g2 = c.createGain(); g2.gain.value = 0.25;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
      o.connect(g); o2.connect(g2); g2.connect(g);
      g.connect(this.musicBus); g.connect(this.delay); g.connect(this.reverb);
      o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
    },
    drum: function (t, vol) {
      var c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.25);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.4);
    },
    tick: function (t, vol) {
      var c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.white; f.type = 'highpass'; f.frequency.value = 6000;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random()); s.stop(t + 0.08);
    },

    // ----------- efectos -----------
    noise: function (t, dur, type, freq, q, vol, sweepTo) {
      var c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.white; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
      if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.sfxBus);
      s.start(t, Math.random() * 2); s.stop(t + dur + 0.05);
      return g;
    },
    tone: function (t, f0, f1, dur, type, vol, toRev) {
      var c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t);
      if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.sfxBus); if (toRev) g.connect(this.reverb);
      o.start(t); o.stop(t + dur + 0.05);
    },
    bell: function (t, f, vol, dur) {
      var parts = [1, 2.0, 2.76, 4.07, 5.4];
      for (var i = 0; i < parts.length; i++) this.tone(t, f * parts[i], f * parts[i], dur / (1 + i * 0.6), 'sine', vol / (1 + i), true);
    },
    play: function (name, opt) {
      if (!this.ready || !this.settings.sfx || this.settings.muted) return;
      var c = this.ctx, t = c.currentTime;
      // evita apilar el mismo sonido en el mismo instante
      if (this.lastSfx[name] && t - this.lastSfx[name] < 0.03) return;
      this.lastSfx[name] = t;
      opt = opt || {};
      switch (name) {
        case 'jump': this.noise(t, 0.12, 'bandpass', 900, 1, 0.12, 2200); this.tone(t, 300, 520, 0.1, 'sine', 0.05); break;
        case 'djump': this.noise(t, 0.18, 'bandpass', 1400, 2, 0.12, 3400); this.tone(t, 520, 880, 0.15, 'sine', 0.06, true); break;
        case 'land': this.noise(t, 0.08, 'lowpass', 600, 0.7, 0.12); break;
        case 'dash': this.noise(t, 0.22, 'bandpass', 2400, 1.5, 0.2, 600); break;
        case 'slash': this.noise(t, 0.13, 'bandpass', 1800 + (opt.step || 0) * 500, 2.5, 0.2, 700); break;
        case 'slash3': this.noise(t, 0.2, 'bandpass', 2600, 2, 0.26, 500); this.tone(t, 220, 110, 0.15, 'triangle', 0.08); break;
        case 'twirl': this.noise(t, 0.28, 'bandpass', 900, 3, 0.18, 3200); this.noise(t + 0.12, 0.16, 'bandpass', 2600, 3, 0.12, 900); break;
        case 'thrust': this.noise(t + 0.08, 0.12, 'highpass', 2400, 1, 0.22, 5200); this.tone(t + 0.08, 520, 260, 0.12, 'triangle', 0.06); break;
        case 'sweep': this.noise(t, 0.34, 'lowpass', 1800, 1, 0.24, 400); this.noise(t, 0.2, 'bandpass', 3000, 2, 0.08, 1200); break;
        case 'flip': this.noise(t, 0.4, 'bandpass', 700, 2, 0.16, 2400); this.tone(t, 300, 700, 0.35, 'sine', 0.04, true); break;
        case 'plunge': this.noise(t, 0.25, 'bandpass', 600, 1, 0.25, 2000); break;
        case 'charge': this.tone(t, 300, 600, 0.5, 'sine', 0.04, true); break;
        case 'charged': this.tone(t, 900, 900, 0.3, 'sine', 0.06, true); this.tone(t, 1350, 1350, 0.3, 'sine', 0.04, true); break;
        case 'wave': this.noise(t, 0.6, 'lowpass', 3000, 0.5, 0.35, 300); this.tone(t, 180, 90, 0.4, 'sine', 0.15); break;
        case 'hit': this.noise(t, 0.08, 'highpass', 1500, 1, 0.25); this.tone(t, 180, 80, 0.1, 'square', 0.06); break;
        case 'clink': this.tone(t, 2200, 2100, 0.15, 'triangle', 0.1); this.tone(t, 3300, 3200, 0.1, 'sine', 0.06); break;
        case 'hurt': this.tone(t, 420, 140, 0.28, 'sawtooth', 0.09); this.noise(t, 0.2, 'lowpass', 900, 1, 0.2); break;
        case 'edie': this.noise(t, 0.35, 'bandpass', 900, 1, 0.22, 200); this.tone(t, 500, 120, 0.3, 'triangle', 0.08); break;
        case 'splash': this.noise(t, 0.45, 'lowpass', 2400, 0.7, 0.3, 300); break;
        case 'pickup': [0, 0.07, 0.14].forEach(function (d, i) { A.tone(t + d, 880 * [1, 1.25, 1.5][i], 0, 0.4, 'sine', 0.08, true); }); break;
        case 'heal': this.tone(t, 440, 880, 0.6, 'sine', 0.08, true); this.tone(t + 0.1, 660, 1320, 0.5, 'sine', 0.05, true); break;
        case 'checkpoint': this.bell(t, 392, 0.12, 3); this.bell(t + 0.35, 587, 0.08, 3); break;
        case 'fragment': [0, 0.15, 0.3, 0.45].forEach(function (d, i) { A.bell(t + d, [523, 659, 784, 1046][i], 0.07, 2.4); }); break;
        case 'shoot': this.tone(t, 600, 250, 0.15, 'triangle', 0.08); this.noise(t, 0.1, 'bandpass', 1200, 3, 0.08); break;
        case 'tele': this.tone(t, 700, 1400, 0.25, 'sine', 0.05); break;
        case 'screech': this.tone(t, 1300, 700, 0.3, 'sawtooth', 0.04); break;
        case 'crumble': this.noise(t, 0.4, 'lowpass', 500, 1, 0.2, 120); break;
        case 'break': this.noise(t, 0.6, 'lowpass', 1500, 0.6, 0.4, 100); this.tone(t, 140, 50, 0.5, 'triangle', 0.15); break;
        case 'toll': this.bell(t, 98, 0.3, 4); this.tone(t, 49, 45, 2, 'sine', 0.25); break;
        case 'slam': this.tone(t, 90, 35, 0.5, 'sine', 0.4); this.noise(t, 0.5, 'lowpass', 700, 0.7, 0.4, 80); break;
        case 'bubble': this.tone(t, 300, 900, 0.12, 'sine', 0.08); break;
        case 'roar': this.noise(t, 1.2, 'bandpass', 220, 1.5, 0.35, 120); this.tone(t, 70, 55, 1.2, 'sawtooth', 0.08); break;
        case 'menu': this.tone(t, 660, 660, 0.08, 'sine', 0.05); break;
        case 'select': this.tone(t, 660, 990, 0.18, 'sine', 0.07, true); break;
        case 'thunder': this.noise(t + 0.25, 2.6, 'lowpass', 260, 0.6, 0.45, 50); this.noise(t + 0.2, 0.4, 'lowpass', 1400, 0.5, 0.18, 200); break;
        case 'gust': this.noise(t, 1.4, 'bandpass', 400, 1, 0.12, 1400); break;
        case 'die': this.tone(t, 440, 110, 1.2, 'triangle', 0.12, true); this.noise(t, 1, 'lowpass', 800, 0.7, 0.25, 100); break;
        case 'victory': this.bell(t, 392, 0.12, 4); this.bell(t + 0.4, 494, 0.1, 4); this.bell(t + 0.8, 587, 0.1, 4); this.bell(t + 1.2, 784, 0.1, 5); break;
      }
    },

    // Prueba objetiva: renderiza 3 s de audio en un OfflineAudioContext y mide nivel
    renderTest: function () {
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) return Promise.resolve({ ok: false, reason: 'sin OfflineAudioContext' });
      var saved = { ctx: this.ctx, ready: this.ready, s: this.settings, mood: this.mood, nb: this.nextBar, bar: this.bar, lastSfx: this.lastSfx };
      var off = new OAC(2, 44100 * 3, 44100);
      this.settings = { music: true, sfx: true, muted: false };
      this.lastSfx = {};
      this.build(off);
      this.mood = 'z0'; this.update();
      var self = this;
      ['slash', 'jump', 'hit', 'pickup', 'checkpoint', 'toll'].forEach(function (n) { self.lastSfx = {}; self.play(n); });
      var restore = function () { self.ctx = saved.ctx; self.ready = saved.ready; self.settings = saved.s; self.mood = saved.mood; self.nextBar = saved.nb; self.bar = saved.bar; self.lastSfx = saved.lastSfx; };
      return off.startRendering().then(function (buf) {
        restore();
        var d = buf.getChannelData(0), peak = 0, sum = 0, nan = 0;
        for (var i = 0; i < d.length; i++) { var v = d[i]; if (v !== v) nan++; var a = Math.abs(v); if (a > peak) peak = a; sum += v * v; }
        return { ok: nan === 0 && peak > 0.01 && peak <= 1.0, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), nan: nan };
      }, function (e) { restore(); return { ok: false, reason: String(e) }; });
    }
  };
})();
