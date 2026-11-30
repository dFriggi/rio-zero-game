// Banco de sons pré-renderizados: tiros e vozes de zumbi montados uma vez na carga (OfflineAudioContext), com
// mais camadas do que dá para montar a cada disparo, e tocados como buffer (barato e sempre igual de forte).
//   Tiro: estalo (ruído de 3 ms), estampido (ruído filtrado e saturado), baque grave (seno que cai), mecânica
//         (clique do ferrolho) e o eco dos prédios (cópias atrasadas e abafadas: rua estreita).
//   Zumbi: garganta (dente-de-serra com altura tremida) picotada por um "ronco" de 20 a 45 Hz (o chocalhar),
//          três formantes, saturação forte e chiado de ar molhado. Cada evento tem o seu desenho de envelope.
// Três variações de cada; quem toca escolhe uma e ainda varia um pouco a velocidade.
const SR = 44100;
const rnd = (a, b) => a + Math.random() * (b - a);

// timbre de cada arma: corpo (Hz), grave (Hz), estalo (s), cauda (s), eco (0..1), drive (saturação)
const ARMAS = {
  pistola: { corpo: 1500, grave: 140, estalo: 0.07, cauda: 0.55, eco: 0.5, drive: 5 },
  revolver: { corpo: 1000, grave: 105, estalo: 0.11, cauda: 0.9, eco: 0.6, drive: 7 },
  submetralhadora: { corpo: 1800, grave: 160, estalo: 0.05, cauda: 0.4, eco: 0.4, drive: 5 },
  escopeta: { corpo: 650, grave: 70, estalo: 0.16, cauda: 1.2, eco: 0.7, drive: 9 },
  fuzil: { corpo: 1300, grave: 115, estalo: 0.07, cauda: 0.8, eco: 0.6, drive: 7 },
  rifle: { corpo: 2200, grave: 85, estalo: 0.12, cauda: 1.6, eco: 0.8, drive: 8 },
};

// voz de cada zumbi: f0 (Hz), formantes [f1, f2, f3], ronco (Hz do chocalhar), rasgo (0..1)
const VOZES = {
  caminhante: { f0: 92, form: [520, 900, 2400], ronco: 28, rasgo: 0.6 },
  foliao: { f0: 150, form: [760, 1250, 2700], ronco: 38, rasgo: 0.5 },
  cuspidor: { f0: 80, form: [380, 760, 2200], ronco: 22, rasgo: 0.7 },
  torcedor: { f0: 70, form: [480, 820, 2300], ronco: 24, rasgo: 0.8 },
  explosivo: { f0: 110, form: [360, 700, 2100], ronco: 30, rasgo: 0.5 },
  alfa: { f0: 125, form: [780, 1300, 2800], ronco: 34, rasgo: 0.95 },
  matriarca: { f0: 72, form: [400, 720, 2200], ronco: 20, rasgo: 0.75 },
  inchado: { f0: 56, form: [340, 640, 1900], ronco: 18, rasgo: 0.6 },
  mestreSala: { f0: 104, form: [720, 1180, 2600], ronco: 30, rasgo: 0.7 },
  capitao: { f0: 50, form: [460, 800, 2100], ronco: 16, rasgo: 1 },
  vilela: { f0: 118, form: [480, 1900, 2800], ronco: 40, rasgo: 0.45 },
};

// eventos: dur (s), subida (fator de altura do começo ao fim), pico de altura no meio, ataque, ronco extra
const EVENTOS = {
  gemido: { dur: 1.4, de: 1, ate: 0.8, meio: 1.05, ataque: 0.35, fry: 0.6 },
  grito: { dur: 0.8, de: 1.5, ate: 1.2, meio: 1.9, ataque: 0.04, fry: 0.35 },
  rosnado: { dur: 0.55, de: 0.85, ate: 0.75, meio: 0.9, ataque: 0.03, fry: 1 },
  dor: { dur: 0.25, de: 1.4, ate: 1, meio: 1.5, ataque: 0.01, fry: 0.4 },
  morte: { dur: 1.1, de: 1.1, ate: 0.5, meio: 1, ataque: 0.02, fry: 0.8 },
};

function ruido(c, seg, tipo = 'branco') {
  const n = Math.floor(SR * seg), b = c.createBuffer(1, n, SR), d = b.getChannelData(0);
  let u = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (tipo === 'marrom') { u = (u + 0.02 * w) / 1.02; d[i] = u * 3.5; } else d[i] = w;
  }
  return b;
}

function saturar(c, drive) {
  const ws = c.createWaveShaper(), n = 1024, cur = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; cur[i] = Math.tanh(x * drive) / Math.tanh(drive); }
  ws.curve = cur;
  ws.oversample = '2x';
  return ws;
}

// fonte de ruído → filtro → envelope exponencial (cai com a constante "tau")
function rajada(c, destino, t, { buf, filtro = 'bandpass', freq = 1000, freqFim = null, q = 1, pico = 1, tau = 0.05, dur = 0.5 }) {
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = filtro; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
  if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(pico, t); g.gain.setTargetAtTime(0, t, tau);
  s.connect(f).connect(g).connect(destino);
  s.start(t, Math.random() * 0.5); s.stop(t + dur);
}

async function renderTiro(cfg) {
  const dur = cfg.cauda + 0.9;
  const c = new OfflineAudioContext(1, Math.ceil(SR * dur), SR);
  const branco = ruido(c, 2), marrom = ruido(c, 3, 'marrom');
  const k = rnd(0.9, 1.1);
  const seco = c.createGain();                 // o tiro em si (passa pela saturação)
  const sat = saturar(c, cfg.drive);
  const final = c.createGain(); final.gain.value = 0.9;
  seco.connect(sat).connect(final).connect(c.destination);
  // eco dos prédios: três reflexões abafadas
  const eco = c.createGain(); eco.gain.value = cfg.eco;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  sat.connect(eco).connect(lp);
  [[0.045, 0.55], [0.11, 0.35], [0.21, 0.22], [0.34, 0.12]].forEach(([d, g]) => {
    const dl = c.createDelay(1); dl.delayTime.value = d * rnd(0.85, 1.15);
    const gg = c.createGain(); gg.gain.value = g;
    lp.connect(dl).connect(gg).connect(final);
  });
  const t = 0.005;
  rajada(c, seco, t, { buf: branco, filtro: 'highpass', freq: 2500, pico: 1.4, tau: 0.0025, dur: 0.03 });            // estalo
  rajada(c, seco, t, { buf: branco, freq: cfg.corpo * k, q: 0.6, pico: 1.6, tau: cfg.estalo * 0.3, dur: cfg.estalo * 2.5 });   // estampido
  rajada(c, seco, t + 0.002, { buf: branco, filtro: 'lowpass', freq: 5000, freqFim: 900, pico: 0.8, tau: cfg.estalo * 0.5, dur: cfg.estalo * 3 });
  const o = c.createOscillator();                                                              // baque grave
  o.frequency.setValueAtTime(cfg.grave * 3 * k, t); o.frequency.exponentialRampToValueAtTime(cfg.grave * 0.55, t + 0.09);
  const og = c.createGain(); og.gain.setValueAtTime(1.6, t); og.gain.setTargetAtTime(0, t + 0.02, 0.06);
  o.connect(og).connect(seco); o.start(t); o.stop(t + 0.5);
  // ronco que fica no ar (fora da saturação)
  rajada(c, final, t + 0.015, { buf: marrom, filtro: 'lowpass', freq: 900, freqFim: 140, pico: 0.5, tau: cfg.cauda * 0.35, dur: cfg.cauda + 0.5 });
  // ferrolho / mecânica
  rajada(c, final, t + 0.06, { buf: branco, freq: 3200, q: 6, pico: 0.12, tau: 0.008, dur: 0.05 });
  return normalizar(await c.startRendering(), 0.98);
}

async function renderBesta() {
  const c = new OfflineAudioContext(1, Math.ceil(SR * 0.9), SR);
  const branco = ruido(c, 1);
  const saida = c.createGain(); saida.connect(c.destination);
  const t = 0.005;
  // corda soltando: dois tons que caem rápido (twang) e o baque da trava
  [[190, 1.1], [285, 0.5]].forEach(([f, g]) => {
    const o = c.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(f * rnd(0.95, 1.05), t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.25);
    const gg = c.createGain(); gg.gain.setValueAtTime(g, t); gg.gain.setTargetAtTime(0, t, 0.06);
    o.connect(gg).connect(saida); o.start(t); o.stop(t + 0.6);
  });
  rajada(c, saida, t, { buf: branco, freq: 1800, q: 1.2, pico: 1.2, tau: 0.008, dur: 0.06 });          // trava
  rajada(c, saida, t, { buf: branco, filtro: 'lowpass', freq: 300, pico: 1, tau: 0.03, dur: 0.15 });   // tranco na coronha
  rajada(c, saida, t + 0.03, { buf: branco, freq: 900, freqFim: 3500, q: 2, pico: 0.35, tau: 0.12, dur: 0.4 });   // virote cortando o ar
  return normalizar(await c.startRendering(), 0.9);
}

async function renderVoz(v, ev) {
  const e = EVENTOS[ev];
  const dur = e.dur * rnd(0.85, 1.2);
  const c = new OfflineAudioContext(1, Math.ceil(SR * (dur + 0.3)), SR);
  const t = 0.01;
  const f0 = v.f0 * rnd(0.9, 1.12);
  // garganta: dente-de-serra com a altura tremendo (passo aleatório) seguindo o desenho do evento
  const o = c.createOscillator(); o.type = 'sawtooth';
  const passos = 24;
  for (let i = 0; i <= passos; i++) {
    const u = i / passos;
    const forma = u < 0.4 ? e.de + (e.meio - e.de) * (u / 0.4) : e.meio + (e.ate - e.meio) * ((u - 0.4) / 0.6);
    o.frequency.linearRampToValueAtTime(f0 * forma * rnd(0.93, 1.07), t + u * dur);
  }
  // ronco: o volume é picotado por uma onda quadrada lenta (o chocalhar de quem não respira direito)
  const am = c.createGain(); am.gain.value = 1 - e.fry * 0.5;
  const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = v.ronco * rnd(0.8, 1.25);
  const lfoG = c.createGain(); lfoG.gain.value = e.fry * 0.5;
  lfo.connect(lfoG).connect(am.gain);
  const sat = saturar(c, 2 + v.rasgo * 8);
  o.connect(am).connect(sat);
  // ar molhado: ruído que também passa pelos formantes
  const ar = c.createBufferSource(); ar.buffer = ruido(c, dur + 0.3);
  const arG = c.createGain(); arG.gain.value = 0.25 + v.rasgo * 0.35;
  ar.connect(arG).connect(sat);
  // formantes da boca aberta
  const boca = c.createGain();
  v.form.forEach((f, i) => {
    const bp = c.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(f * rnd(0.9, 1.1), t);
    bp.frequency.linearRampToValueAtTime(f * (ev === 'grito' ? 1.25 : 0.9), t + dur);
    bp.Q.value = [5, 7, 9][i];
    const g = c.createGain(); g.gain.value = [1.4, 0.9, 0.35][i];
    sat.connect(bp).connect(g).connect(boca);
  });
  // envelope
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(1, t + e.ataque);
  env.gain.setValueAtTime(1, t + dur * 0.55);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  boca.connect(env).connect(c.destination);
  o.start(t); lfo.start(t); ar.start(t);
  o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1); ar.stop(t + dur + 0.1);
  return normalizar(await c.startRendering(), 0.9);
}

function normalizar(buf, alvo) {
  const d = buf.getChannelData(0);
  let pico = 0;
  for (let i = 0; i < d.length; i++) pico = Math.max(pico, Math.abs(d[i]));
  if (pico > 0) { const k = alvo / pico; for (let i = 0; i < d.length; i++) d[i] *= k; }
  return buf;
}

// Monta o banco em segundo plano. banco.tiros[id] e banco.vozes[tipo][evento] são listas de 3 buffers.
export async function montarBanco() {
  const banco = { tiros: {}, vozes: {} };
  const tres = (f) => Promise.all([f(), f(), f()]);
  banco.tiros.besta = await tres(renderBesta);
  for (const [id, cfg] of Object.entries(ARMAS)) banco.tiros[id] = await tres(() => renderTiro(cfg));
  for (const [tipo, v] of Object.entries(VOZES)) {
    banco.vozes[tipo] = {};
    for (const ev of Object.keys(EVENTOS)) banco.vozes[tipo][ev] = await tres(() => renderVoz(v, ev));
  }
  return banco;
}
