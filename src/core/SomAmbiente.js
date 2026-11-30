// Ambiente de cada lugar, gerado em código: vento (sempre), mar, grilos, sirene ao longe, um surdo perdido
// na Lapa, o eco do estádio vazio, o gerador e o zumbido dos cristais no Corcovado, e o crepitar de cada
// barril de fogo (com posição: chega perto e ouve mais).
//   som.iniciarAmbiente('lapa', world)  ...  som.pararAmbiente()
import { db } from './Som.js';

const rnd = (a, b) => a + Math.random() * (b - a);

const LUGARES = {
  menu: { vento: -8 },
  base: { vento: -12, grilos: true },
  cutscene: { vento: -10 },
  copacabana: { vento: -8, mar: -6, sirene: true },
  lapa: { vento: -10, sirene: true, surdo: true },
  santaTeresa: { vento: -7, grilos: true },
  maracana: { vento: -6, eco: true, sirene: true },
  paoDeAcucar: { vento: -3, mar: -12, grilos: true },
  corcovado: { vento: -2, gerador: true, cristais: true },
};

export class Ambiente {
  constructor(som) {
    this.s = som;
    this.c = som.ctx;
    this.nos = [];
    this.timers = [];
    this.nome = null;
  }

  iniciar(nome, mundo = null) {
    if (nome === this.nome && !mundo) return;
    this.parar();
    this.nome = nome;
    const cfg = LUGARES[nome] ?? LUGARES.menu;
    this.saida = this.c.createGain();
    this.saida.gain.value = 0.0001;
    this.saida.gain.setTargetAtTime(1, this.c.currentTime, 0.8);
    this.saida.connect(this.s.bus.ambiente);
    if (cfg.vento != null) this._vento(cfg.vento);
    if (cfg.mar != null) this._mar(cfg.mar);
    if (cfg.grilos) this._repetir(() => this._grilo(), 0.4, 1.6);
    if (cfg.sirene) this._repetir(() => this._sirene(), 22, 48, 6);
    if (cfg.surdo) this._repetir(() => this._surdoLonge(), 9, 20, 3);
    if (cfg.eco) this._repetir(() => this._estalo(), 6, 14, 2);
    if (cfg.gerador) this._gerador({ x: -6, z: 3 });
    if (cfg.cristais) this._cristais();
    (mundo?.fogos ?? []).slice(0, 6).forEach((f) => this._fogo(f.luz.position));
  }

  parar() {
    if (!this.saida) return;
    const s = this.saida, t = this.c.currentTime;
    s.gain.setTargetAtTime(0.0001, t, 0.3);
    const nos = this.nos;
    setTimeout(() => { nos.forEach((n) => { try { n.stop?.(); } catch { /* já parou */ } n.disconnect(); }); s.disconnect(); }, 1500);
    this.timers.forEach(clearTimeout);
    this.nos = [];
    this.timers = [];
    this.saida = null;
    this.nome = null;
  }

  _repetir(fn, min, max, primeiro = 0.5) {
    const agendar = (d) => { this.timers.push(setTimeout(() => { if (!this.saida) return; fn(); agendar(rnd(min, max)); }, d * 1000)); };
    agendar(primeiro + Math.random() * primeiro);
  }

  _loopRuido(tipo) {
    const src = this.c.createBufferSource();
    src.buffer = this.s.ruidos[tipo];
    src.loop = true;
    src.start(0, Math.random());
    this.nos.push(src);
    return src;
  }

  _lfo(param, freq, prof, centro) {
    const o = this.c.createOscillator(); o.frequency.value = freq;
    const g = this.c.createGain(); g.gain.value = prof;
    param.value = centro;
    o.connect(g).connect(param); o.start();
    this.nos.push(o, g);
  }

  _vento(v) {
    const c = this.c, src = this._loopRuido('marrom');
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.6;
    this._lfo(f.frequency, 0.06, 220, 420);
    const g = c.createGain();
    this._lfo(g.gain, 0.09, db(v) * 0.4, db(v));
    src.connect(f).connect(g).connect(this.saida);
    this.nos.push(f, g);
  }

  _mar(v) {
    const c = this.c, src = this._loopRuido('rosa');
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650;
    const g = c.createGain();
    this._lfo(g.gain, 0.11, db(v) * 0.7, db(v));
    src.connect(f).connect(g).connect(this.saida);
    this.nos.push(f, g);
  }

  _panner(pos, ref = 2, alcance = 30) {
    const p = this.c.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = alcance; p.rolloffFactor = 1.4;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y ?? 1, pos.z);
    return p;
  }

  _tom(t, { freq, freqFim, dur, pico, tipo = 'sine', destino = this.saida }) {
    const c = this.c;
    const o = c.createOscillator(); o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    if (freqFim) o.frequency.linearRampToValueAtTime(freqFim, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pico, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(destino); o.start(t); o.stop(t + dur + 0.05);
  }

  // grilo: três pulsos agudos, de um lado aleatório
  _grilo() {
    const c = this.c, t = c.currentTime;
    const pan = c.createStereoPanner(); pan.pan.value = rnd(-0.9, 0.9);
    const g = c.createGain(); g.gain.value = db(rnd(-30, -22));
    pan.connect(g).connect(this.saida);
    const f = rnd(4200, 4900);
    for (let i = 0; i < 3; i++) this._tom(t + i * 0.035, { freq: f, dur: 0.025, pico: 0.6, destino: pan });
    setTimeout(() => { pan.disconnect(); g.disconnect(); }, 600);
  }

  // sirene bem longe (abafada, no eco)
  _sirene() {
    const c = this.c, t = c.currentTime;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    const g = c.createGain(); g.gain.value = db(-26);
    f.connect(g).connect(this.saida);
    const envio = c.createGain(); envio.gain.value = 0.6; g.connect(envio).connect(this.s.reverb);
    const o = c.createOscillator(); o.type = 'triangle';
    for (let k = 0; k < 4; k++) { o.frequency.setValueAtTime(620, t + k * 1.2); o.frequency.linearRampToValueAtTime(880, t + k * 1.2 + 0.6); o.frequency.linearRampToValueAtTime(620, t + k * 1.2 + 1.2); }
    const env = c.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(1, t + 1.2); env.gain.setValueAtTime(1, t + 3.6); env.gain.exponentialRampToValueAtTime(0.0001, t + 4.8);
    o.connect(env).connect(f); o.start(t); o.stop(t + 5);
    setTimeout(() => { f.disconnect(); g.disconnect(); envio.disconnect(); }, 6000);
  }

  // um surdo sozinho tocando longe na Lapa (alguém ainda toca? ou é o vento)
  _surdoLonge() {
    const c = this.c, t = c.currentTime;
    const g = c.createGain(); g.gain.value = db(-20);
    const pan = c.createStereoPanner(); pan.pan.value = rnd(-0.7, 0.7);
    g.connect(pan).connect(this.saida);
    const envio = c.createGain(); envio.gain.value = 0.8; g.connect(envio).connect(this.s.reverb);
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this._tom(t + i * 0.65, { freq: 62, freqFim: 48, dur: 0.5, pico: 0.8, destino: g });
    setTimeout(() => { g.disconnect(); pan.disconnect(); envio.disconnect(); }, 5000);
  }

  // estalo metálico ecoando no estádio vazio
  _estalo() {
    const c = this.c, t = c.currentTime;
    const g = c.createGain(); g.gain.value = db(-24);
    g.connect(this.saida);
    const envio = c.createGain(); envio.gain.value = 1.2; g.connect(envio).connect(this.s.reverb);
    [300, 760, 1310].forEach((f) => this._tom(t, { freq: f * rnd(0.9, 1.1), dur: 0.6, pico: 0.3, destino: g }));
    setTimeout(() => { g.disconnect(); envio.disconnect(); }, 3000);
  }

  _gerador(pos) {
    const c = this.c;
    const p = this._panner(pos, 2, 25);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
    const g = c.createGain(); g.gain.value = db(-6);
    [55, 110.5].forEach((fr) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.connect(f); o.start(); this.nos.push(o); });
    f.connect(g).connect(p).connect(this.saida);
    this.nos.push(f, g, p);
  }

  _cristais() {
    const c = this.c;
    const g = c.createGain(); g.gain.value = db(-30);
    g.connect(this.saida);
    [220, 223.5, 330].forEach((fr) => { const o = c.createOscillator(); o.frequency.value = fr; o.connect(g); o.start(); this.nos.push(o); });
    this.nos.push(g);
  }

  // fogo: estalos esparsos num laço, com posição no barril
  _fogo(pos) {
    const c = this.c, sr = c.sampleRate, n = sr * 3;
    if (!this.bufFogo) {
      const b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
      let ronco = 0;
      for (let i = 0; i < n; i++) {
        ronco = (ronco + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = ronco * 1.5;
        if (Math.random() < 0.0009) { const k = Math.floor(rnd(30, 260)); for (let j = 0; j < k && i + j < n; j++) d[i + j] += (Math.random() * 2 - 1) * (1 - j / k) * 0.8; }
      }
      this.bufFogo = b;
    }
    const src = c.createBufferSource(); src.buffer = this.bufFogo; src.loop = true; src.start(0, Math.random() * 3);
    const p = this._panner({ x: pos.x, y: 1, z: pos.z }, 1.2, 14);
    const g = c.createGain(); g.gain.value = db(-2);
    src.connect(g).connect(p).connect(this.saida);
    this.nos.push(src, g, p);
  }
}
