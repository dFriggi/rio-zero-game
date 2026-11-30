// Som do jogo, todo gerado em código com a Web Audio. A única exceção são as vozes das cutscenes, que vêm de
// arquivos (SomVoz.js, assets/vozes/).
// Mixagem em canais (barramentos), nunca volume por som:
//   musica → musicaDuck ┐
//   sfx ────────────────┼→ abafar (passa-baixa: vida baixa abafa tudo) → master → limitador → saída
//   ambiente ───────────┤
//   reverb (eco da noite, recebe envio dos efeitos) ┘          ui e voz → master (não abafam)
// Volumes em dB. Os efeitos variam um pouco a cada vez (altura e volume) para não soar como metralhadora.
// Efeitos com posição usam PannerNode: o ouvinte é a câmera (som.ouvir(camera) a cada quadro).
// O contexto de áudio só pode nascer depois de um clique ou tecla: som.iniciar() é chamado sozinho no primeiro.
// M liga e desliga o som (fica guardado no navegador).
import { Musica } from './SomMusica.js';
import { Ambiente } from './SomAmbiente.js';
import { montarBanco } from './SomBanco.js';

export const db = (v) => Math.pow(10, v / 20);
const rnd = (a, b) => a + Math.random() * (b - a);
const varia = (semitons = 1) => Math.pow(2, rnd(-semitons, semitons) / 12);

// formantes das vogais (Hz) para a voz dos zumbis
const VOGAIS = { a: [800, 1200], e: [450, 1900], i: [320, 2300], o: [500, 880], u: [350, 700] };

// voz de cada tipo: frequência base, vogal, rouquidão e borbulha (cuspidores)
const VOZES = {
  caminhante: { f0: 95, vogal: 'o', rasgo: 0.4 },
  foliao: { f0: 145, vogal: 'a', rasgo: 0.35 },
  cuspidor: { f0: 85, vogal: 'u', rasgo: 0.5, borbulha: true },
  torcedor: { f0: 66, vogal: 'o', rasgo: 0.6 },
  explosivo: { f0: 110, vogal: 'u', rasgo: 0.3 },
  alfa: { f0: 125, vogal: 'a', rasgo: 0.85 },
  matriarca: { f0: 74, vogal: 'u', rasgo: 0.6, borbulha: true },
  inchado: { f0: 58, vogal: 'u', rasgo: 0.5 },
  mestreSala: { f0: 102, vogal: 'a', rasgo: 0.55 },
  capitao: { f0: 50, vogal: 'o', rasgo: 0.9 },
  vilela: { f0: 118, vogal: 'e', rasgo: 0.25 },
};

// murmúrio do elenco nas cutscenes (falam de boca fechada, "hm-mm-hm"): altura (Hz), brilho do som abafado (Hz do
// passa-baixa), ritmo (duração das sílabas), quanto a melodia varia (semitons) e volume
const MURMURIOS = {
  rafael: { f0: 120, brilho: 850, ritmo: 1, melodia: 2, volume: 1 },
  marcos: { f0: 92, brilho: 650, ritmo: 1.15, melodia: 1.5, volume: 1.1 },
  helena: { f0: 205, brilho: 1100, ritmo: 0.95, melodia: 2.5, volume: 0.9 },
  zeca: { f0: 165, brilho: 1300, ritmo: 0.8, melodia: 3.5, volume: 1 },
  cida: { f0: 188, brilho: 950, ritmo: 1.2, melodia: 3, volume: 0.9 },
  vilela: { f0: 112, brilho: 800, ritmo: 1.1, melodia: 1, volume: 0.95 },
  narradora: { f0: 175, brilho: 750, ritmo: 1.25, melodia: 1.5, volume: 0.55 },
};

// tiros: estalo (s), corpo (Hz do estampido), grave (Hz do baque), cauda (s do ronco), ganho (dB), eco
const TIROS = {
  pistola: { estalo: 0.09, corpo: 1700, grave: 150, cauda: 0.35, ganho: 0, eco: 0.35 },
  revolver: { estalo: 0.15, corpo: 1100, grave: 110, cauda: 0.65, ganho: 2, eco: 0.45 },
  submetralhadora: { estalo: 0.06, corpo: 2000, grave: 170, cauda: 0.22, ganho: -3, eco: 0.22 },
  escopeta: { estalo: 0.22, corpo: 750, grave: 75, cauda: 0.95, ganho: 1.5, eco: 0.55 },
  fuzil: { estalo: 0.08, corpo: 1450, grave: 125, cauda: 0.5, ganho: 0, eco: 0.4 },
  rifle: { estalo: 0.17, corpo: 2600, grave: 90, cauda: 1.3, ganho: 0.5, eco: 0.65 },
};

class Som {
  constructor() {
    this.ctx = null;
    this.mudo = false;
    try { this.mudo = localStorage.getItem('rz-som-mudo') === '1'; } catch { /* sem storage */ }
    this.pendente = { musica: null, ambiente: null };
    this.vozesZumbi = 0;
    this.passosDe = new WeakMap();
  }

  iniciar() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    const g = (v = 0) => { const n = c.createGain(); n.gain.value = db(v); return n; };
    // limitador no fim: rede de segurança, não é ele que mixa
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.005; lim.release.value = 0.3;
    lim.connect(c.destination);
    this.master = g(-7);
    this.master.connect(lim);
    this.abafar = c.createBiquadFilter();
    this.abafar.type = 'lowpass';
    this.abafar.frequency.value = 20000;
    this.abafar.connect(this.master);
    this.bus = { musica: g(-13), sfx: g(-8), ambiente: g(-14), ui: g(-13), voz: g(-3) };
    this.musicaDuck = g(0);
    this.bus.musica.connect(this.musicaDuck).connect(this.abafar);
    this.bus.sfx.connect(this.abafar);
    this.bus.ambiente.connect(this.abafar);
    this.bus.ui.connect(this.master);
    // narração das cutscenes (SomVoz.js): as falas vêm a -18 LUFS (dev/vozes.mjs); com -3 saem perto de -28 LUFS,
    // uns 6 acima da música de combate e 20 acima da música da cutscene já abaixada (medido offline com a música do jogo)
    this.bus.voz.connect(this.master);
    // eco: resposta de impulso gerada (ruído que some), estéreo
    this.reverb = c.createConvolver();
    this.reverb.buffer = this._impulso(2.4);
    this.reverbVolta = g(-6);
    this.reverb.connect(this.reverbVolta).connect(this.abafar);
    this.ruidos = { branco: this._ruido('branco'), rosa: this._ruido('rosa'), marrom: this._ruido('marrom') };
    this.master.gain.value = this.mudo ? 0 : db(-7);
    this.musica = new Musica(this);
    this.ambiente = new Ambiente(this);
    if (this.pendente.musica) this.musica.estado(this.pendente.musica);
    if (this.pendente.ambiente) this.ambiente.iniciar(...this.pendente.ambiente);
    // tiros e vozes pré-renderizados (SomBanco.js); até ficarem prontos, vale o som montado na hora
    montarBanco().then((b) => { this.banco = b; }).catch(() => {});
  }

  // toca um dos buffers do banco (variação sorteada e velocidade um pouco diferente a cada vez)
  _tocar(lista, { pos = null, bus = 'sfx', eco = 0.2, ganho = 0, taxa = 1, alcance = 40, ref = 2 } = {}) {
    const buf = lista[Math.floor(Math.random() * lista.length)];
    const s = this._saida({ pos, bus, eco, alcance, ref, dur: buf.duration + 0.2 });
    s.gain.value = db(ganho);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = taxa * varia(0.6);
    src.connect(s);
    src.start();
    return src;
  }

  get pronto() { return !!this.ctx && this.ctx.state === 'running'; }

  alternarMudo() {
    this.mudo = !this.mudo;
    try { localStorage.setItem('rz-som-mudo', this.mudo ? '1' : '0'); } catch { /* sem storage */ }
    if (this.ctx) this.master.gain.setTargetAtTime(this.mudo ? 0 : db(-7), this.ctx.currentTime, 0.05);
    return this.mudo;
  }

  // --- estado geral -------------------------------------------------------------------------
  // estados: 'menu' | 'base' | 'arena' | 'cutscene' | 'silencio'
  estadoMusica(e) { this.pendente.musica = e; this.musica?.estado(e); }
  intensidade(n) { this.musica?.intensidade(n); }
  iniciarAmbiente(nome, mundo = null) { this.pendente.ambiente = [nome, mundo]; this.ambiente?.iniciar(nome, mundo); }
  pararAmbiente() { this.pendente.ambiente = null; this.ambiente?.parar(); }
  stinger(nome) { this.musica?.stinger(nome); }

  // vida baixa: abafa a mistura e o coração bate (0..1, 1 = vida cheia)
  vida(frac) {
    if (!this.ctx) return;
    const alvo = frac < 0.3 ? 900 + frac * 6000 : 20000;
    this.abafar.frequency.setTargetAtTime(alvo, this.ctx.currentTime, 0.25);
    this.coracao = frac > 0 && frac < 0.3;
    const agora = this.ctx.currentTime;
    if (this.coracao && agora > (this.proxBatida ?? 0)) {
      this.proxBatida = agora + 0.55 + frac * 1.2;
      this._batida(agora, 0); this._batida(agora + 0.17, -4);
    }
  }

  // abaixa a música um pouco (explosão, rugido de chefe) e volta
  abaixarMusica(dbAbaixo = -9, seg = 0.8) {
    if (!this.ctx) return;
    const p = this.musicaDuck.gain, t = this.ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setTargetAtTime(db(dbAbaixo), t, 0.03);
    p.setTargetAtTime(1, t + seg, 0.35);
  }

  ouvir(camera) {
    if (!this.ctx) return;
    const l = this.ctx.listener, e = camera.matrixWorld.elements;
    const px = e[12], py = e[13], pz = e[14];
    const fx = -e[8], fy = -e[9], fz = -e[10], ux = e[4], uy = e[5], uz = e[6];
    if (l.positionX) {
      const t = this.ctx.currentTime;
      l.positionX.setValueAtTime(px, t); l.positionY.setValueAtTime(py, t); l.positionZ.setValueAtTime(pz, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(ux, t); l.upY.setValueAtTime(uy, t); l.upZ.setValueAtTime(uz, t);
    } else {
      l.setPosition(px, py, pz);
      l.setOrientation(fx, fy, fz, ux, uy, uz);
    }
  }

  // --- peças --------------------------------------------------------------------------------
  _ruido(tipo) {
    const c = this.ctx, n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, ult = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (tipo === 'branco') d[i] = w;
      else if (tipo === 'rosa') { b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056; d[i] = (b0 + b1 + b2 + w * 0.05) * 2.2; }
      else { ult = (ult + 0.02 * w) / 1.02; d[i] = ult * 3.5; }
    }
    return b;
  }

  _impulso(seg) {
    const c = this.ctx, n = Math.floor(c.sampleRate * seg), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        const k = i / n;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - k, 3.2) * (i < c.sampleRate * 0.012 ? 0.3 : 1);
      }
    }
    return b;
  }

  // saída de um som: com posição passa pelo panner (some com a distância); eco opcional
  _saida({ pos = null, bus = 'sfx', eco = 0, alcance = 40, ref = 2, dur = 2 } = {}) {
    const c = this.ctx;
    const entrada = c.createGain();
    let destino = entrada;
    if (pos) {
      const p = c.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = ref;
      p.maxDistance = alcance;
      p.rolloffFactor = 1.3;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y ?? 1.5; p.positionZ.value = pos.z; } else p.setPosition(pos.x, pos.y ?? 1.5, pos.z);
      entrada.connect(p);
      destino = p;
    }
    destino.connect(this.bus[bus]);
    let envio = null;
    if (eco > 0) { envio = c.createGain(); envio.gain.value = eco; destino.connect(envio).connect(this.reverb); }
    setTimeout(() => { entrada.disconnect(); destino.disconnect(); envio?.disconnect(); }, (dur + 3) * 1000);
    return entrada;
  }

  // fonte de ruído com filtro e envelope; devolve o nó de ganho (já conectado em saida)
  _ruidoEnv(saida, t, { tipo = 'branco', filtro = 'bandpass', freq = 1000, freqFim = null, q = 1, ataque = 0.002, dur = 0.2, pico = 1, taxa = 1 }) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.ruidos[tipo];
    src.playbackRate.value = taxa;
    const f = c.createBiquadFilter();
    f.type = filtro; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freqFim) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqFim), t + dur);
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(pico, t + ataque);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(gn).connect(saida);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return gn;
  }

  // oscilador com envelope e glide de frequência
  _tom(saida, t, { tipo = 'sine', freq = 440, freqFim = null, ataque = 0.002, dur = 0.2, pico = 1 }) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(freq, t);
    if (freqFim) o.frequency.exponentialRampToValueAtTime(Math.max(10, freqFim), t + dur);
    const gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(pico, t + ataque);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(saida);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  _batida(t, dbv) {
    const s = this._saida({ bus: 'ui', dur: 0.4 });
    s.gain.value = db(dbv - 2);
    this._tom(s, t, { freq: 62, freqFim: 40, dur: 0.16, pico: 0.9, ataque: 0.01 });
  }

  // --- armas --------------------------------------------------------------------------------
  tiro(id) {
    if (!this.pronto) return;
    const c = this.ctx, t = c.currentTime;
    if (id === 'silenciada' && this.banco) {   // pistola com silenciador: um "tuf" abafado
      this._tocar(this.banco.tiros.pistola, { eco: 0.05, ganho: -14, taxa: 1.5 });
      return;
    }
    if (this.banco?.tiros[id]) {
      const ganho = { besta: -1, pistola: 3, revolver: 5, submetralhadora: 1, escopeta: 6, fuzil: 4, rifle: 6 }[id] ?? 3;
      this._tocar(this.banco.tiros[id], { eco: id === 'besta' ? 0.1 : 0.45, ganho });
      this.abaixarMusica(id === 'besta' ? -2 : -5, 0.25);
      return;
    }
    if (id === 'besta') {
      const s = this._saida({ eco: 0.15, dur: 0.6 });
      this._tom(s, t, { tipo: 'triangle', freq: 230 * varia(1), freqFim: 170, dur: 0.18, pico: 0.6 });
      this._ruidoEnv(s, t, { freq: 3000, q: 2, dur: 0.03, pico: 0.6 });
      this._ruidoEnv(s, t + 0.02, { freq: 1200, freqFim: 400, q: 1.5, dur: 0.35, pico: 0.25, ataque: 0.03 });
      return;
    }
    if (id === 'facao') {
      const s = this._saida({ eco: 0.05, dur: 0.4 });
      this._ruidoEnv(s, t, { freq: 500 * varia(2), freqFim: 2600, q: 1.2, dur: 0.2, pico: 0.55, ataque: 0.05 });
      return;
    }
    const p = TIROS[id] ?? TIROS.pistola;
    const k = varia(0.8);
    const s = this._saida({ eco: p.eco, dur: p.cauda + 0.5 });
    s.gain.value = db(p.ganho - 3 + rnd(-1, 1));
    // estalo (estampido), baque grave e o ronco que fica no ar
    this._ruidoEnv(s, t, { freq: p.corpo * k * 0.8, q: 0.9, dur: p.estalo, pico: 0.75 });
    this._ruidoEnv(s, t, { filtro: 'highpass', freq: 3500, dur: 0.02, pico: 0.25 });
    this._tom(s, t, { freq: p.grave * 2.2 * k, freqFim: p.grave * 0.45, dur: 0.14, pico: 0.9 });
    this._ruidoEnv(s, t + 0.01, { tipo: 'marrom', filtro: 'lowpass', freq: 700, freqFim: 120, dur: p.cauda, pico: 0.55, ataque: 0.01 });
  }

  vazio() {
    if (!this.pronto) return;
    const s = this._saida({ dur: 0.2 });
    this._ruidoEnv(s, this.ctx.currentTime, { filtro: 'highpass', freq: 3000, dur: 0.02, pico: 0.5 });
  }

  sacar() {
    if (!this.pronto) return;
    const s = this._saida({ dur: 0.4 }), t = this.ctx.currentTime;
    s.gain.value = db(-8);
    this._ruidoEnv(s, t, { freq: 900, q: 0.8, dur: 0.12, pico: 0.5, ataque: 0.03 });
    this._ruidoEnv(s, t + 0.1, { freq: 2600, q: 4, dur: 0.04, pico: 0.6 });
  }

  // etapas: 'sai' (tira o pente), 'entra' (põe), 'trava' (engatilha)
  recarga(id, etapa) {
    if (!this.pronto) return;
    const s = this._saida({ dur: 0.6, eco: 0.05 }), t = this.ctx.currentTime;
    s.gain.value = db(-5);
    const clique = (tt, f, pico = 0.6) => { this._ruidoEnv(s, tt, { freq: f, q: 5, dur: 0.035, pico }); this._tom(s, tt, { freq: f * 0.5, dur: 0.03, pico: pico * 0.4 }); };
    if (id === 'besta') {
      if (etapa === 'entra') this._tom(s, t, { tipo: 'sawtooth', freq: 70, freqFim: 140, dur: 0.4, pico: 0.12, ataque: 0.1 });
      if (etapa === 'trava') clique(t, 900, 0.8);
      return;
    }
    if (id === 'revolver' && etapa === 'sai') { for (let i = 0; i < 6; i++) clique(t + i * 0.05, 3200, 0.3); return; }
    if (etapa === 'sai') { this._ruidoEnv(s, t, { freq: 2400, q: 3, dur: 0.08, pico: 0.5 }); clique(t + 0.06, 1300); }
    if (etapa === 'entra') { clique(t, 1700, 0.8); if (id === 'escopeta') clique(t + 0.25, 1500, 0.7); }
    if (etapa === 'trava') { clique(t, 2600); clique(t + 0.08, 2000, 0.8); }
  }

  // passos do jogador por tipo de chão (forca 0..1)
  passo(material = 'pedra', forca = 1) {
    if (!this.pronto) return;
    const s = this._saida({ dur: 0.3 }), t = this.ctx.currentTime;
    s.gain.value = db(-14 + forca * 4 + rnd(-2, 2));
    const k = varia(2);
    if (material === 'grama') {
      this._ruidoEnv(s, t, { filtro: 'highpass', freq: 2200 * k, dur: 0.12, pico: 0.5, ataque: 0.015 });
    } else if (material === 'madeira') {
      this._ruidoEnv(s, t, { freq: 420 * k, q: 3, dur: 0.09, pico: 0.9 });
    } else if (material === 'terra') {
      this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 900 * k, dur: 0.1, pico: 0.8 });
    } else {
      this._ruidoEnv(s, t, { freq: 1500 * k, q: 1.2, dur: 0.06, pico: 0.7 });
      this._ruidoEnv(s, t, { filtro: 'highpass', freq: 5000, dur: 0.03, pico: 0.15 });
    }
    this._tom(s, t, { freq: 90 * k, freqFim: 50, dur: 0.06, pico: 0.5 });
  }

  // chama a cada quadro: toca um passo a cada ~2 m andados no chão
  passos(dono, pos, noChao, material, dt) {
    if (!this.pronto) return;
    let e = this.passosDe.get(dono);
    if (!e) { e = { x: pos.x, z: pos.z, acum: 0 }; this.passosDe.set(dono, e); }
    const d = Math.hypot(pos.x - e.x, pos.z - e.z);
    e.x = pos.x; e.z = pos.z;
    if (!noChao || d > 2) return;
    e.acum += d;
    const vel = d / Math.max(dt, 1e-4);
    if (e.acum > 2.1 && vel > 1) { e.acum = 0; this.passo(material, Math.min(1, vel / 8)); }
  }

  pouso(forca) {
    if (!this.pronto) return;
    const s = this._saida({ dur: 0.4 }), t = this.ctx.currentTime;
    s.gain.value = db(-10 + forca * 6);
    this._tom(s, t, { freq: 110, freqFim: 45, dur: 0.12, pico: 0.9 });
    this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 1200, dur: 0.12, pico: 0.7 });
  }

  deslize() {
    if (!this.pronto) return;
    const s = this._saida({ dur: 0.8 });
    s.gain.value = db(-9);
    this._ruidoEnv(s, this.ctx.currentTime, { freq: 1800, freqFim: 600, q: 0.6, dur: 0.6, pico: 0.6, ataque: 0.04 });
  }

  // --- acerto e dano ------------------------------------------------------------------------
  // marcador de acerto (interface) + impacto no zumbi (com posição). combo sobe a altura.
  acerto({ pos, cabeca = false, morte = false, combo = 1, blindado = false }) {
    if (!this.pronto) return;
    const t = this.ctx.currentTime;
    const ui = this._saida({ bus: 'ui', dur: 0.5 });
    const sobe = Math.pow(2, Math.min(6, combo - 1) / 12);
    if (cabeca) {
      this._tom(ui, t, { freq: 2100 * sobe, dur: 0.16, pico: 0.3 });
      this._tom(ui, t, { freq: 3150 * sobe, dur: 0.1, pico: 0.12 });
    } else {
      this._tom(ui, t, { freq: 1500 * sobe, dur: 0.045, pico: 0.22 });
    }
    if (morte) this._tom(ui, t + 0.03, { tipo: 'triangle', freq: 220, freqFim: 110, dur: 0.16, pico: 0.6 });
    const s = this._saida({ pos, dur: 0.6, eco: 0.1 });
    if (blindado) {
      [520, 1340, 2210, 3120].forEach((f, i) => this._tom(s, t, { freq: f * varia(0.5), dur: 0.35 - i * 0.05, pico: 0.25 }));
    } else {
      this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 900 * varia(2), dur: 0.08, pico: 0.8 });
      this._tom(s, t, { freq: 140, freqFim: 70, dur: 0.07, pico: 0.5 });
    }
  }

  dano(forca = 1) {
    if (!this.pronto) return;
    const t = this.ctx.currentTime;
    const s = this._saida({ bus: 'ui', dur: 0.6 });
    s.gain.value = db(-4 + forca * 2);
    this._tom(s, t, { freq: 90, freqFim: 40, dur: 0.22, pico: 0.9 });
    this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 500, dur: 0.18, pico: 0.7 });
    // o Rafael geme (voz grave curta)
    this._voz(this._saida({ bus: 'ui', dur: 0.6 }), t + 0.02, { f0: 120 * varia(1), vogal: 'u', dur: 0.22, rasgo: 0.3, pico: 0.25 });
  }

  morteJogador() {
    if (!this.pronto) return;
    const t = this.ctx.currentTime;
    const s = this._saida({ bus: 'ui', dur: 3 });
    this._tom(s, t, { tipo: 'sawtooth', freq: 70, freqFim: 35, dur: 2.5, pico: 0.12, ataque: 0.3 });
    this._voz(s, t, { f0: 110, vogal: 'o', dur: 0.7, rasgo: 0.4, pico: 0.3, subida: 0.7 });
  }

  // --- vozes --------------------------------------------------------------------------------
  // dente de serra com vibrato passando por dois formantes (a vogal), um pouco de ar e rouquidão
  _voz(saida, t, { f0, vogal = 'o', dur = 1, rasgo = 0.4, pico = 0.5, subida = 1, vibrato = 0.035 }) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f0 * subida), t + dur);
    const lfo = c.createOscillator();
    lfo.frequency.value = rnd(4.5, 7.5);
    const prof = c.createGain();
    prof.gain.value = f0 * vibrato;
    lfo.connect(prof).connect(o.frequency);
    // rouquidão: distorção suave
    const dist = c.createWaveShaper();
    const curva = new Float32Array(256), k = 1 + rasgo * 7;
    for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curva[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
    dist.curve = curva;
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(pico, t + Math.min(0.12, dur * 0.3));
    env.gain.setValueAtTime(pico, t + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const [f1, f2] = VOGAIS[vogal] ?? VOGAIS.o;
    const soma = c.createGain();
    [[f1, 6, 1], [f2, 8, 0.5]].forEach(([f, q, g]) => {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = f * rnd(0.92, 1.08); bp.Q.value = q;
      const gg = c.createGain(); gg.gain.value = g * 2.2;
      dist.connect(bp).connect(gg).connect(soma);
    });
    o.connect(dist);
    soma.connect(env).connect(saida);
    // ar (respiração/chiado)
    this._ruidoEnv(saida, t, { freq: (VOGAIS[vogal] ?? VOGAIS.o)[0] * 1.5, q: 1.5, dur, pico: pico * 0.25 * (0.5 + rasgo), ataque: 0.08 });
    o.start(t); lfo.start(t);
    o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  // evento: 'gemido' (parado/andando) | 'grito' (viu o Rafael) | 'rosnado' (vai bater) | 'dor' | 'morte'
  zumbi(tipo, evento, pos, escala = 1) {
    if (!this.pronto) return;
    const v = VOZES[tipo] ?? VOZES.caminhante;
    if (this.vozesZumbi >= (evento === 'gemido' ? 4 : 7)) return;   // não deixa virar um coral
    const cfg = {
      gemido: { mult: 1, dur: rnd(0.7, 1.5), pico: 0.25, subida: rnd(0.85, 1.1), alcance: 26 },
      grito: { mult: 1.45, dur: rnd(0.5, 0.75), pico: 0.5, subida: 1.2, alcance: 45, rasgo: 0.15 },
      rosnado: { mult: 0.85, dur: 0.45, pico: 0.55, subida: 1.1, alcance: 22, rasgo: 0.35 },
      dor: { mult: 1.35, dur: 0.2, pico: 0.45, subida: 0.85, alcance: 24 },
      morte: { mult: 1.1, dur: rnd(0.8, 1.1), pico: 0.5, subida: 0.55, alcance: 30 },
    }[evento];
    if (!cfg) return;
    const t = this.ctx.currentTime;
    const banco = this.banco?.vozes[tipo]?.[evento] ?? this.banco?.vozes.caminhante[evento];
    if (banco) {
      this.vozesZumbi++;
      const src = this._tocar(banco, { pos, eco: 0.3, alcance: cfg.alcance, ref: 2 * escala, ganho: evento === 'grito' ? 3 : evento === 'gemido' ? -3 : 1, taxa: 1 / Math.sqrt(escala) });
      setTimeout(() => { this.vozesZumbi--; }, src.buffer.duration * 1000);
      if (v.borbulha && evento !== 'morte') this.borbulha(pos, cfg.dur * 0.7, null);
      return;
    }
    const s = this._saida({ pos, eco: 0.25, alcance: cfg.alcance, ref: 2 * escala, dur: cfg.dur });
    this.vozesZumbi++;
    setTimeout(() => { this.vozesZumbi--; }, cfg.dur * 1000);
    this._voz(s, t, { f0: (v.f0 / Math.sqrt(escala)) * cfg.mult * varia(2), vogal: v.vogal, dur: cfg.dur, rasgo: Math.min(1, v.rasgo + (cfg.rasgo ?? 0)), pico: cfg.pico, subida: cfg.subida });
    if (v.borbulha && evento !== 'morte') this.borbulha(pos, cfg.dur, s);
    if (evento === 'morte') this._queda(s, t + cfg.dur * 0.6, escala);
  }

  _queda(s, t, escala = 1) {
    this._tom(s, t, { freq: 80 / escala, freqFim: 35, dur: 0.2, pico: 0.7 });
    this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 600, dur: 0.25, pico: 0.6 });
  }

  // gorgolejo de ácido: ruído num filtro estreito que pula de frequência
  borbulha(pos, dur = 0.8, saida = null) {
    if (!this.pronto) return;
    const c = this.ctx, t = c.currentTime;
    const s = saida ?? this._saida({ pos, eco: 0.15, alcance: 24, dur });
    const src = c.createBufferSource(); src.buffer = this.ruidos.branco;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 12;
    for (let k = 0; k < dur; k += 0.045) f.frequency.setValueAtTime(rnd(300, 1100), t + k);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(s);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }

  // --- ataques especiais --------------------------------------------------------------------
  cuspe(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.2, alcance: 30, dur: 0.6 });
    this._ruidoEnv(s, this.ctx.currentTime, { freq: 1600, freqFim: 450, q: 1.5, dur: 0.3, pico: 0.8, ataque: 0.01 });
  }

  respingo(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.15, alcance: 24, dur: 1 }), t = this.ctx.currentTime;
    this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 2200, dur: 0.12, pico: 0.8 });
    this._ruidoEnv(s, t + 0.05, { filtro: 'highpass', freq: 4500, dur: 0.8, pico: 0.25, ataque: 0.05 });   // chiado do ácido
  }

  pisada(pos, peso = 1) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.3, alcance: 40, ref: 3, dur: 0.6 }), t = this.ctx.currentTime;
    this._tom(s, t, { freq: 70 / peso, freqFim: 32, dur: 0.25, pico: 0.9 });
    this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 350, dur: 0.2, pico: 0.8 });
  }

  batida(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.4, alcance: 45, ref: 3, dur: 1 }), t = this.ctx.currentTime;
    this._ruidoEnv(s, t, { freq: 300, q: 0.6, dur: 0.45, pico: 1 });
    this._tom(s, t, { freq: 60, freqFim: 30, dur: 0.35, pico: 0.9 });
    [380, 940, 1720].forEach((f) => this._tom(s, t, { freq: f, dur: 0.5, pico: 0.15 }));
  }

  // virote cravando na parede ou na madeira: "tunc" seco e curto
  cravar(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.2, alcance: 25, ref: 2, dur: 0.3 }), t = this.ctx.currentTime;
    this._tom(s, t, { freq: 210, freqFim: 90, dur: 0.07, pico: 0.7 });
    this._ruidoEnv(s, t, { filtro: 'lowpass', freq: 1800, dur: 0.05, pico: 0.5 });
    this._tom(s, t + 0.01, { tipo: 'triangle', freq: 900, freqFim: 820, dur: 0.12, pico: 0.06 });   // haste vibrando
  }

  // susto: pancada grave e o raspar de algo arrastado perto (para o zumbi que levanta ou surge atrás)
  susto(pos) {
    if (!this.pronto) return;
    this.musica?.stinger('susto');
    const s = this._saida({ pos, eco: 0.3, alcance: 30, ref: 3, dur: 1 }), t = this.ctx.currentTime;
    this._ruidoEnv(s, t, { freq: 400, freqFim: 140, q: 0.8, dur: 0.5, pico: 0.8 });
    this._tom(s, t, { freq: 70, freqFim: 34, dur: 0.4, pico: 0.9 });
  }

  // inchando antes de estourar (dur = pavio)
  pavio(pos, dur) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.1, alcance: 30, dur }), t = this.ctx.currentTime;
    this._ruidoEnv(s, t, { freq: 700, freqFim: 4500, q: 3, dur, pico: 0.6, ataque: dur * 0.8 });
    this._tom(s, t, { tipo: 'square', freq: 300, freqFim: 900, dur, pico: 0.06, ataque: dur * 0.7 });
  }

  explosao(pos, raio = 4) {
    if (!this.pronto) return;
    const t = this.ctx.currentTime, k = Math.min(2, raio / 4);
    const s = this._saida({ pos, eco: 0.6, alcance: 80, ref: 4 * k, dur: 2.5 });
    s.gain.value = db(2 + k * 2);
    this._ruidoEnv(s, t, { tipo: 'marrom', filtro: 'lowpass', freq: 1200, freqFim: 120, dur: 1.6 * k, pico: 1, ataque: 0.005 });
    this._ruidoEnv(s, t, { freq: 900, q: 0.5, dur: 0.25, pico: 0.9 });
    this._tom(s, t, { freq: 90, freqFim: 28, dur: 0.9 * k, pico: 1 });
    for (let i = 0; i < 14; i++) this._ruidoEnv(s, t + 0.1 + Math.random() * 0.9, { filtro: 'highpass', freq: 2500, dur: 0.02, pico: 0.3 });   // estalos
    this.abaixarMusica(-10, 0.7);
  }

  onda(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.5, alcance: 60, ref: 4, dur: 1.6 }), t = this.ctx.currentTime;
    this._tom(s, t, { freq: 75, freqFim: 25, dur: 1.1, pico: 1 });
    this._ruidoEnv(s, t, { tipo: 'marrom', filtro: 'lowpass', freq: 500, freqFim: 80, dur: 1.2, pico: 0.9 });
    this.abaixarMusica(-6, 0.5);
  }

  espinhoAviso(pos, dur) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.3, alcance: 25, dur }), t = this.ctx.currentTime;
    this._tom(s, t, { freq: 500, freqFim: 1500, dur, pico: 0.12, ataque: dur * 0.8 });
    this._tom(s, t, { freq: 507, freqFim: 1530, dur, pico: 0.1, ataque: dur * 0.8 });
  }

  espinho(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.4, alcance: 35, dur: 1 }), t = this.ctx.currentTime;
    this._ruidoEnv(s, t, { filtro: 'highpass', freq: 1800, dur: 0.15, pico: 0.8 });
    for (let i = 0; i < 7; i++) this._tom(s, t + Math.random() * 0.06, { freq: rnd(2200, 6200), dur: rnd(0.2, 0.6), pico: 0.12 });
    this._tom(s, t, { freq: 120, freqFim: 50, dur: 0.2, pico: 0.6 });
  }

  // apito de samba do Mestre-Sala: piii-pi-pi
  apito(pos) {
    if (!this.pronto) return;
    const c = this.ctx, t = c.currentTime;
    const s = this._saida({ pos, eco: 0.35, alcance: 50, ref: 4, dur: 1 });
    s.gain.value = db(6);
    [[0, 0.32], [0.4, 0.09], [0.55, 0.09]].forEach(([d, dur]) => {
      const o = this._tom(s, t + d, { freq: 2900, dur, pico: 0.4, ataque: 0.01 });
      const tr = c.createOscillator(); tr.type = 'square'; tr.frequency.value = 22;
      const pr = c.createGain(); pr.gain.value = 180;
      tr.connect(pr).connect(o.frequency);
      tr.start(t + d); tr.stop(t + d + dur + 0.05);
    });
  }

  // transformação do Vilela: zumbido subindo e brilho de cristal
  transformacao(pos) {
    if (!this.pronto) return;
    const s = this._saida({ pos, eco: 0.5, alcance: 60, dur: 3 }), t = this.ctx.currentTime;
    this._tom(s, t, { tipo: 'sawtooth', freq: 40, freqFim: 110, dur: 2.6, pico: 0.25, ataque: 1.8 });
    this._tom(s, t, { tipo: 'sawtooth', freq: 41, freqFim: 112, dur: 2.6, pico: 0.2, ataque: 1.8 });
    for (let i = 0; i < 10; i++) this._tom(s, t + 1 + Math.random() * 1.5, { freq: rnd(2000, 5000), dur: 0.4, pico: 0.08 });
    this.zumbi('vilela', 'grito', pos, 1.6);
  }

  // Uma sílaba do murmúrio de quem está falando na cutscene: onda triangular passando por um passa-baixa (o som
  // abafado da boca fechada) e um realce grave nasal (o "m"). A última sílaba é mais longa e mostra a entonação:
  // sobe na pergunta, cai na afirmação; fala forte sai mais alta.
  murmurio(quem, { fim = false, pergunta = false, forte = false } = {}) {
    const v = MURMURIOS[quem];
    if (!this.pronto || !v) return;
    const c = this.ctx, t = c.currentTime + 0.005;
    const dur = (fim ? 0.26 : 0.1) * v.ritmo * rnd(0.85, 1.2);
    const f0 = v.f0 * varia(v.melodia) * (forte ? 1.08 : 1);
    const f1 = f0 * (fim ? (pergunta ? 1.28 : 0.8) : rnd(0.96, 1.04));
    const s = this._saida({ bus: 'ui', dur: dur + 0.2 });
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const boca = c.createBiquadFilter();
    boca.type = 'lowpass'; boca.frequency.value = v.brilho; boca.Q.value = 0.7;
    const nasal = c.createBiquadFilter();
    nasal.type = 'peaking'; nasal.frequency.value = 280; nasal.gain.value = 6; nasal.Q.value = 1.2;
    const env = c.createGain();
    const pico = (forte ? 0.34 : 0.24) * v.volume;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(pico, t + Math.min(0.035, dur * 0.35));
    env.gain.setValueAtTime(pico * 0.85, t + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.06);
    o.connect(boca).connect(nasal).connect(env).connect(s);
    o.start(t);
    o.stop(t + dur + 0.1);
  }

  // --- interface ----------------------------------------------------------------------------
  ui(tipo) {
    if (!this.pronto) return;
    const s = this._saida({ bus: 'ui', dur: 0.5 }), t = this.ctx.currentTime;
    if (tipo === 'mover') this._tom(s, t, { freq: 1300, dur: 0.035, pico: 0.25 });
    else if (tipo === 'confirmar') { this._tom(s, t, { tipo: 'triangle', freq: 660, dur: 0.1, pico: 0.4 }); this._tom(s, t + 0.07, { tipo: 'triangle', freq: 990, dur: 0.16, pico: 0.4 }); }
    else if (tipo === 'voltar') { this._tom(s, t, { tipo: 'triangle', freq: 660, dur: 0.1, pico: 0.35 }); this._tom(s, t + 0.07, { tipo: 'triangle', freq: 440, dur: 0.14, pico: 0.35 }); }
    else if (tipo === 'pegar') { this._tom(s, t, { tipo: 'triangle', freq: 520, dur: 0.06, pico: 0.3 }); this._tom(s, t + 0.05, { tipo: 'triangle', freq: 780, dur: 0.09, pico: 0.3 }); }
    else if (tipo === 'habilidade') [587, 740, 880].forEach((f, i) => this._tom(s, t + i * 0.06, { tipo: 'triangle', freq: f, dur: 0.5, pico: 0.25 }));
  }
}

export const som = new Som();

// o navegador só libera o áudio depois de um gesto do jogador
if (typeof window !== 'undefined') {
  const liberar = () => som.iniciar();
  window.addEventListener('pointerdown', liberar, { capture: true });
  window.addEventListener('keydown', (e) => { liberar(); if (e.code === 'KeyM' && !e.repeat) som.alternarMudo(); }, { capture: true });
}
