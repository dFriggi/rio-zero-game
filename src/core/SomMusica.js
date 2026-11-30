// Música adaptativa gerada em código: um sequenciador em ré menor (92 bpm, grade de semicolcheias) com camadas
// que tocam sempre juntas e só mudam de volume (camadas verticais):
//   fundo   – acordes longos de serra filtrada (sempre)
//   violao  – dedilhado sincopado de violão (corda pinçada Karplus-Strong), na base e no menu
//   pulso   – baixo e tambor grave quando os zumbis estão por perto (tensão, caçando)
//   samba   – surdo, caixa e tamborim no combate (o Rio em guerra)
//   chefe   – metais e coro quando há um chefe vivo
// Progressão de 8 compassos: Dm – Bb – Gm – A (dois compassos cada). O agendador olha 150 ms à frente com o
// relógio do áudio (não o do quadro), então nada atrasa quando o jogo engasga.
import { db } from './Som.js';

const BPM = 92;
const SEMI = 60 / BPM / 4;
const ACORDES = [[50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

const ESTADOS = {
  silencio: {},
  menu: { fundo: -6, violao: -7 },
  base: { fundo: -9, violao: -3 },
  cutscene: { fundo: -8 },
  arena: { fundo: -6 },
};
// o que cada intensidade da arena acende (0 calma, 1 caçando, 2 combate, 3 chefe)
const INTENSIDADE = [{}, { pulso: -4 }, { pulso: -5, samba: -3 }, { pulso: -5, samba: -4, chefe: -4 }];
const CAMADAS = ['fundo', 'violao', 'pulso', 'samba', 'chefe'];

export class Musica {
  constructor(som) {
    this.s = som;
    const c = som.ctx;
    this.c = c;
    this.camadas = {};
    this.alvo = {};
    for (const n of CAMADAS) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(som.bus.musica);
      this.camadas[n] = g;
      this.alvo[n] = -Infinity;
    }
    this.atual = 'silencio';
    this.nivel = 0;
    this.baixarEm = 0;
    this.passo = 0;
    this.proxT = c.currentTime + 0.1;
    this.cordas = new Map();
    setInterval(() => this._agendar(), 25);
  }

  estado(e) {
    if (!ESTADOS[e] || e === this.atual) return;
    if (this.atual === 'silencio') { this.proxT = this.c.currentTime + 0.1; this.passo = 0; }
    this.atual = e;
    if (e !== 'arena') this.nivel = 0;
    this._aplicar(1.5);
  }

  // sobe na hora; desce só depois de 4 s sem motivo (não fica pulando)
  intensidade(n) {
    const agora = this.c.currentTime;
    if (n > this.nivel) { this.nivel = n; this.baixarEm = agora + 4; this._aplicar(0.8); }
    else if (n < this.nivel && agora > this.baixarEm) { this.nivel = n; this.baixarEm = agora + 4; this._aplicar(2.5); }
    else if (n === this.nivel) this.baixarEm = Math.max(this.baixarEm, agora + 4);
  }

  _aplicar(fade) {
    const base = ESTADOS[this.atual];
    const extra = this.atual === 'arena' ? INTENSIDADE[this.nivel] : {};
    const t = this.c.currentTime;
    for (const n of CAMADAS) {
      const v = extra[n] ?? base[n];
      this.alvo[n] = v ?? -Infinity;
      this.camadas[n].gain.setTargetAtTime(v == null ? 0 : db(v), t, fade / 3);
    }
  }

  _agendar() {
    if (this.atual === 'silencio' || this.c.state !== 'running') return;
    while (this.proxT < this.c.currentTime + 0.15) {
      this._passo(this.passo, this.proxT);
      this.proxT += SEMI;
      this.passo = (this.passo + 1) % 128;
    }
  }

  _ativa(n) { return this.alvo[n] > -Infinity; }

  _passo(p, t) {
    const s = p % 16, compasso = Math.floor(p / 16);
    const ac = ACORDES[Math.floor(compasso / 2) % 4];
    if (this._ativa('fundo') && p % 32 === 0) this._pad(t, ac, SEMI * 32);
    if (this._ativa('violao') && [0, 3, 6, 8, 10, 13].includes(s)) {
      const nota = [ac[0], ac[2], ac[1] + 12, ac[0] + 12, ac[2], ac[1] + 12][[0, 3, 6, 8, 10, 13].indexOf(s)];
      this._corda(t, nota + 12, s === 0 ? 0.55 : 0.35);
      if (s === 0) this._corda(t, ac[0] - 12, 0.5);
    }
    if (this._ativa('pulso')) {
      if ([0, 6, 8, 14].includes(s)) this._baixo(t, ac[0] - 12, s === 0 ? 0.6 : 0.4);
      if (s === 0) this._tambor(t, 55, 0.6);
    }
    if (this._ativa('samba')) {
      // surdo: marcação forte no 2 e no 4, resposta fraca no 1 e no 3
      if (s === 4 || s === 12) this._tambor(t, 52, 0.9);
      if (s === 0 || s === 8) this._tambor(t, 68, 0.35);
      // caixa em semicolcheias com acentos
      this._caixa(t, [0, 3, 6, 8, 11, 14].includes(s) ? 0.35 : 0.1);
      // tamborim (o padrão do teleco-teco)
      if ([0, 2, 3, 5, 6, 8, 10, 11, 13, 14].includes(s) && compasso % 2 === 1) this._tamborim(t, s % 3 === 0 ? 0.45 : 0.25);
    }
    if (this._ativa('chefe')) {
      if ([0, 6, 10].includes(s)) this._metais(t, ac, s === 0 ? 0.5 : 0.35);
      if (p % 32 === 0) this._coro(t, ac, SEMI * 32);
    }
  }

  // --- instrumentos -------------------------------------------------------------------------
  _env(g, t, ataque, dur, pico, solta = 0.1) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pico, t + ataque);
    g.gain.setValueAtTime(pico, t + Math.max(ataque, dur - solta));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }

  _pad(t, ac, dur) {
    const c = this.c;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; f.Q.value = 0.7;
    const g = c.createGain();
    this._env(g, t, 1.4, dur + 1.2, 0.12, 1.6);
    f.connect(g).connect(this.camadas.fundo);
    [...ac, ac[0] - 12].forEach((m, i) => [-6, 6].forEach((det) => {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det + i;
      o.connect(f); o.start(t); o.stop(t + dur + 1.3);
    }));
  }

  // corda pinçada: Karplus-Strong pré-calculado por nota (fica em cache)
  _buffer(m) {
    if (this.cordas.has(m)) return this.cordas.get(m);
    const c = this.c, sr = c.sampleRate, n = Math.floor(sr * 1.8);
    const b = c.createBuffer(1, n, sr), d = b.getChannelData(0);
    const N = Math.max(2, Math.round(sr / hz(m)));
    const anel = new Float32Array(N);
    for (let i = 0; i < N; i++) anel[i] = Math.random() * 2 - 1;
    for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) anel[i] = (anel[i] + anel[(i + 1) % N]) * 0.5;   // ataque mais macio (nylon)
    for (let i = 0; i < n; i++) {
      const j = i % N;
      d[i] = anel[j];
      anel[j] = (anel[j] + anel[(j + 1) % N]) * 0.4985;
    }
    this.cordas.set(m, b);
    return b;
  }

  _corda(t, m, pico) {
    const c = this.c;
    const src = c.createBufferSource(); src.buffer = this._buffer(m);
    const g = c.createGain(); g.gain.value = pico * 0.5;
    src.connect(g).connect(this.camadas.violao);
    src.start(t + Math.random() * 0.012);
  }

  _baixo(t, m, pico) {
    const c = this.c;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.3);
    const g = c.createGain(); this._env(g, t, 0.01, SEMI * 2.5, pico * 0.6, 0.1);
    o.connect(f).connect(g).connect(this.camadas.pulso);
    o.start(t); o.stop(t + SEMI * 3);
  }

  _tambor(t, f0, pico) {
    const c = this.c;
    const o = c.createOscillator(); o.frequency.setValueAtTime(f0 * 1.8, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.08);
    const g = c.createGain(); this._env(g, t, 0.005, 0.45, pico, 0.35);
    const destino = this._ativa('samba') ? this.camadas.samba : this.camadas.pulso;
    o.connect(g).connect(destino);
    o.start(t); o.stop(t + 0.5);
    // couro (pele) do surdo
    const src = c.createBufferSource(); src.buffer = this.s.ruidos.marrom;
    const gn = c.createGain(); this._env(gn, t, 0.003, 0.12, pico * 0.4, 0.1);
    src.connect(gn).connect(destino); src.start(t, Math.random()); src.stop(t + 0.15);
  }

  _caixa(t, pico) {
    const c = this.c;
    const src = c.createBufferSource(); src.buffer = this.s.ruidos.branco;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 0.8;
    const g = c.createGain(); this._env(g, t, 0.002, 0.07, pico * 0.3, 0.06);
    src.connect(f).connect(g).connect(this.camadas.samba);
    src.start(t, Math.random()); src.stop(t + 0.1);
  }

  _tamborim(t, pico) {
    const c = this.c;
    const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 1150;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 3;
    const g = c.createGain(); this._env(g, t, 0.001, 0.05, pico * 0.25, 0.04);
    o.connect(f).connect(g).connect(this.camadas.samba);
    o.start(t); o.stop(t + 0.06);
  }

  _metais(t, ac, pico) {
    const c = this.c;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(380, t + 0.35);
    const g = c.createGain(); this._env(g, t, 0.01, 0.4, pico * 0.22, 0.2);
    f.connect(g).connect(this.camadas.chefe);
    [ac[0] - 12, ...ac].forEach((m) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.connect(f); o.start(t); o.stop(t + 0.45); });
  }

  _coro(t, ac, dur) {
    const c = this.c;
    const soma = c.createGain();
    this._env(soma, t, 1.2, dur + 1, 0.08, 1.4);
    soma.connect(this.camadas.chefe);
    [[800, 6], [1150, 8]].forEach(([fr, q]) => {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q;
      const gg = c.createGain(); gg.gain.value = 3;
      bp.connect(gg).connect(soma);
      ac.forEach((m) => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m + 12); o.detune.value = Math.random() * 12 - 6; o.connect(bp); o.start(t); o.stop(t + dur + 1.1); });
    });
  }

  // --- vinhetas -----------------------------------------------------------------------------
  stinger(nome) {
    const c = this.c, t = c.currentTime + 0.02;
    const saida = c.createGain(); saida.gain.value = db(-2); saida.connect(this.s.bus.musica);
    const nota = (m, tt, dur, tipo = 'triangle', pico = 0.25) => {
      const o = c.createOscillator(); o.type = tipo; o.frequency.value = hz(m);
      const g = c.createGain(); this._env(g, tt, 0.01, dur, pico, dur * 0.6);
      o.connect(g).connect(saida); o.start(tt); o.stop(tt + dur + 0.05);
    };
    const surdo = (tt, p = 0.9) => {
      const o = c.createOscillator(); o.frequency.setValueAtTime(95, tt); o.frequency.exponentialRampToValueAtTime(48, tt + 0.1);
      const g = c.createGain(); this._env(g, tt, 0.005, 0.5, p, 0.4); o.connect(g).connect(saida); o.start(tt); o.stop(tt + 0.55);
    };
    if (nome === 'onda') { [0, 0.11, 0.22, 0.33].forEach((d, i) => surdo(t + d, 0.4 + i * 0.15)); nota(38, t + 0.33, 1.2, 'sawtooth', 0.12); }
    else if (nome === 'ondaLimpa') { [50, 54, 57, 62].forEach((m, i) => { const src = c.createBufferSource(); src.buffer = this._buffer(m + 12); const g = c.createGain(); g.gain.value = 0.35; src.connect(g).connect(saida); src.start(t + i * 0.09); }); }
    else if (nome === 'vitoria') { [50, 54, 57, 62, 66, 69].forEach((m, i) => nota(m + 12, t + i * 0.12, 1.6 - i * 0.12, 'triangle', 0.2)); [38, 50].forEach((m) => nota(m, t, 2.4, 'sawtooth', 0.06)); }
    else if (nome === 'derrota') { [57, 53, 50, 45].forEach((m, i) => nota(m, t + i * 0.45, 1.1, 'sawtooth', 0.08)); surdo(t + 1.8, 0.7); }
    else if (nome === 'susto') { surdo(t, 1.2); surdo(t + 0.06, 0.8); [74, 75, 77, 80].forEach((m) => nota(m, t, 0.9, 'sawtooth', 0.07)); [38, 39].forEach((m) => nota(m, t, 1.4, 'sawtooth', 0.1)); }
    else if (nome === 'novo') { surdo(t, 0.8); [50, 51, 56].forEach((m) => nota(m, t, 1.6, 'sawtooth', 0.06)); }
    else if (nome === 'chefe') {
      surdo(t, 1); surdo(t + 0.18, 0.7);
      [38, 41, 45, 50].forEach((m) => nota(m, t, 2.4, 'sawtooth', 0.1));
      [62, 63].forEach((m) => nota(m, t + 0.2, 2, 'sawtooth', 0.04));
    }
  }
}
