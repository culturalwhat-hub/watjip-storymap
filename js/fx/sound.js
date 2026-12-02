// 소리 (Web Audio 합성만, 외부 음원 없음). 기본 꺼짐.
export class Sound {
  constructor() { this.on = false; this.ctx = null; this.wave = null; }
  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.6; this.master.connect(c.destination);
    // 흰 잡음 버퍼
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = b; return c;
  }
  setOn(v) {
    this.on = v;
    if (v) { const c = this.ensure(); if (!c) return; c.resume(); this.startWaves(); }
    else this.stopWaves();
  }
  startWaves() {
    if (this.wave || !this.ctx) return;
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.4;
    const g = c.createGain(); g.gain.value = 0.0;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 0.09; lfo.connect(lg); lg.connect(g.gain);
    const base = c.createConstantSource ? c.createConstantSource() : null; if (base) { base.offset.value = 0.11; base.connect(g.gain); base.start(); }
    src.connect(lp); lp.connect(g); g.connect(this.master); src.start(); lfo.start();
    this.wave = { src, lfo, base, g, lp };
  }
  stopWaves() { if (!this.wave) return; try { this.wave.src.stop(); this.wave.lfo.stop(); this.wave.base && this.wave.base.stop(); } catch (e) { } this.wave = null; }
  setSea(near) { if (this.wave) this.wave.lp.frequency.setTargetAtTime(near ? 900 : 420, this.ctx.currentTime, 0.6); }
  step(kind) {
    if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter();
    f.type = kind === 'sand' ? 'lowpass' : 'bandpass'; f.frequency.value = kind === 'sand' ? 900 : 1800 + Math.random() * 600; f.Q.value = kind === 'sand' ? 0.5 : 2.5;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(kind === 'sand' ? 0.22 : 0.14, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'sand' ? 0.12 : 0.05));
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.15);
  }
  tone(f0, f1, dur, type = 'sine', vol = 0.35, when = 0) {
    if (!this.on || !this.ctx) return; const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  pop() { this.tone(980, 260, 0.11, 'sine', 0.45); this.tone(1960, 900, 0.05, 'triangle', 0.12); } // 채집 '뽁'
  blip() { this.tone(660, 990, 0.08, 'triangle', 0.18); }
  boing() { this.tone(300, 720, 0.18, 'sine', 0.25); }
  chime() { [0, 0.09, 0.18, 0.3].forEach((w, i) => this.tone([784, 988, 1175, 1568][i], [784, 988, 1175, 1568][i] * 0.99, 0.35, 'triangle', 0.18, w)); }
  crunch() { if (!this.on || !this.ctx) return; for (let i = 0; i < 4; i++) setTimeout(() => this.step('road'), i * 140); }
  vibrate(ms = 30) { if (this.on && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } }
}
