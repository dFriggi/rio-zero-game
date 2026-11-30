// Atuação dos personagens nas cutscenes: emoção lida do texto da fala, gestos de quem fala, reações de quem
// escuta (vira para quem fala, concorda, muda o peso), a pose de cada um (sentado, encostado, braços cruzados,
// mão na cintura, mão no bolso: encenacao.js; e, escolhidas no palco, o Caramelo no colo e as mãos juntas), piscar e sobrancelhas, e um passo à frente nas falas fortes. Tudo por cima da pose de repouso do humanoide (animateHumanoid com move01 = 0).
//   const e = emocaoDaFala('Eu não errei!')   → 'forte'
//   atuar(p, estado, t, dt)                    a cada quadro, para cada personagem

// forte (!), pergunta (?), triste/hesitante (...), calmo (resto)
export function emocaoDaFala(texto = '') {
  const s = texto.trim();
  if (/[.…]{2,}|…/.test(s) && !/!/.test(s)) return 'triste';
  if (/!/.test(s)) return 'forte';
  if (/\?$/.test(s) || /\?["”]?$/.test(s)) return 'pergunta';
  return 'calmo';
}

// gestos possíveis por emoção (quem fala); um é sorteado a cada fala
const GESTOS = {
  forte: ['punho', 'apontar', 'abrir'],
  pergunta: ['ombros', 'palma', 'explicar'],
  triste: ['cabecaBaixa', 'maoNoPeito'],
  calmo: ['explicar', 'palma', 'maoNoPeito', 'explicar'],
};
export const sortearGesto = (emocao) => { const l = GESTOS[emocao] ?? GESTOS.calmo; return l[Math.floor(Math.random() * l.length)]; };

// braços que fecham na frente do corpo: o braço vai para a frente (x), gira para dentro no próprio eixo (y) e o
// cotovelo dobra (c), então o antebraço cruza na frente da barriga sem entrar na jaqueta
// colo: segurando o Caramelo, antebraços quase retos na altura do peito; maosJuntas: mãos juntas na frente
const COLO = { aR: { x: -0.85, z: 0, c: -1.3, y: -1.2 }, aL: { x: -0.85, z: 0, c: -1.3, y: 1.2 } };
const MAOS_JUNTAS = { aR: { x: -0.8, z: 0, c: -1.2, y: -1.35 }, aL: { x: -0.8, z: 0, c: -1.2, y: 1.35 } };

const suave = (atual, alvo, k) => atual + (alvo - atual) * k;

// Molas: cada parte vai até o alvo como um corpo, passa um pouco e assenta (amortecimento abaixo de 1). O ombro
// é o mais rápido, o cotovelo vem logo atrás (o antebraço chega depois do braço), a cabeça e o tronco são mais
// lentos. [frequência (rad/s), amortecimento]
const MOLA = { ombro: [11, 0.55], cotovelo: [9, 0.5], cabeca: [8, 0.65], tronco: [7, 0.7], olhar: [6, 0.8], passo: [6, 0.72], sobr: [14, 0.6] };
function mola(e, nome, tipo, atual, alvo, dt) {
  const m = ((e.molas ??= {})[nome] ??= { v: 0 });
  const [w, z] = MOLA[tipo];
  let x = atual;
  const a = m.ant && e.agora < m.ant.ate ? m.ant.alvo : alvo;   // na antecipação, vai primeiro para trás
  const n = Math.max(1, Math.ceil(dt * 120));   // passos pequenos: a mola não estoura com quadro lento
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    m.v += (w * w * (a - x) - 2 * z * w * m.v) * h;
    x += m.v * h;
  }
  return x;
}
// antecipação: quando o gesto muda, a parte recua um pouco no sentido contrário (uma fração do caminho que vai
// fazer) por um instante e só então vai; recuo 0 só segura a parte parada (o antebraço sai depois do braço)
function antecipar(e, nome, atual, alvo, recuo, janela) {
  const d = alvo - atual;
  if (recuo > 0 && Math.abs(d) < 0.15) return;
  ((e.molas ??= {})[nome] ??= { v: 0 }).ant = { alvo: atual - recuo * d, ate: e.agora + janela };
}
const giro = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

// estado: { fala, emocao, gesto, olharPara (Vector3|null), base (posição de origem), passo (0..1), t0, piscarT, ouvindo }
export function atuar(p, e, t, dt, digitando) {
  const u = p.userData;
  const k = 1 - Math.exp(-6 * dt);
  const kl = 1 - Math.exp(-2.5 * dt);
  const ft = t - (e.t0 ?? 0);   // tempo desde o começo da fala atual
  e.agora = t;

  // pose: sentado e encostado ficam presos ao apoio (só a cabeça vira); de pé, o corpo vira inteiro
  const pose = e.pose ?? 'pe';
  const preso = pose === 'sentado' || pose === 'encostado';
  let olharCabeca = 0;
  if (e.olharPara) {
    const alvo = Math.atan2(e.olharPara.x - p.position.x, e.olharPara.z - p.position.z);
    if (preso) olharCabeca = Math.max(-0.9, Math.min(0.9, giro(p.rotation.y, alvo)));
    else p.rotation.y += giro(p.rotation.y, alvo) * kl;
  }
  u.head.rotation.y = mola(e, 'cy', 'olhar', u.head.rotation.y, olharCabeca, dt);
  // passo à frente nas falas fortes (e volta quando termina); quem está apoiado não sai do lugar
  const passoAlvo = !preso && e.fala && e.emocao === 'forte' && ft < 2.2 ? 1 : 0;
  e.passo = mola(e, 'passo', 'passo', e.passo ?? 0, passoAlvo, dt);
  if (e.base) {
    const fx = Math.sin(p.rotation.y), fz = Math.cos(p.rotation.y);
    p.position.x = e.base.x + fx * 0.28 * e.passo;
    p.position.z = e.base.z + fz * 0.28 * e.passo;
  }
  // pernas e corpo conforme a pose
  const peso = Math.sin(t * 0.7 + (e.fase ?? 0));
  if (pose === 'sentado') {
    // coxas para a frente, canelas para baixo, quadril na altura do assento
    p.position.y = -0.45;
    u.legL.rotation.x = -1.5 + Math.sin(t * 0.9 + (e.fase ?? 0)) * 0.03; u.legR.rotation.x = -1.42;
    u.legL.userData.joelho.rotation.x = 1.5; u.legR.userData.joelho.rotation.x = 1.3;
    u.legL.rotation.z = 0.08; u.legR.rotation.z = -0.12;
    u.tronco.rotation.z = 0;
  } else {
    p.position.y = 0;
    u.legL.userData.joelho.rotation.x = 0; u.legR.userData.joelho.rotation.x = pose === 'encostado' ? 0.25 : 0;
    u.legL.rotation.x = 0; u.legR.rotation.x = pose === 'encostado' ? -0.12 : 0;
    u.tronco.rotation.z = peso * 0.025;
    u.legL.rotation.z = pose === 'encostado' ? 0.05 : Math.max(0, peso) * 0.04;
    u.legR.rotation.z = pose === 'encostado' ? -0.18 : Math.min(0, peso) * 0.04;   // encostado: perna cruzada
  }
  p.rotation.x = suave(p.rotation.x, pose === 'encostado' ? -0.09 : 0, kl);   // encostado: inclina para trás

  // a batida das sílabas entra direto (é rápida demais para a mola); o resto do gesto vai pelas molas
  const ritmo = digitando ? Math.sin(t * 7.5) : 0;
  const base = alvos(e, pose, t, ft, 0), comBatida = ritmo ? alvos(e, pose, t, ft, ritmo) : base;
  const { aR, aL, cabeca } = base;
  let tronco = base.tronco;

  // gesto novo (ou começou/acabou de falar, ou mudou a pose): antecipa
  const chave = `${e.fala ? e.gesto : 'quieto'}|${pose}`;
  if (e.chave !== undefined && e.chave !== chave) {
    // braço recua 20% do caminho por 0,12 s, passa uns 13% do alvo e assenta em ~0,65 s (hoje: chega devagar, sem
    // passar); o antebraço espera 0,06 s; o tronco recua junto, mais lento
    antecipar(e, 'rx', u.armR.rotation.x, aR.x, 0.2, 0.12); antecipar(e, 'lx', u.armL.rotation.x, aL.x, 0.2, 0.12);
    antecipar(e, 'rz', u.armR.rotation.z, aR.z, 0.15, 0.12); antecipar(e, 'lz', u.armL.rotation.z, aL.z, 0.15, 0.12);
    antecipar(e, 'rc', u.armR.userData.cotovelo.rotation.x, aR.c, 0, 0.06); antecipar(e, 'lc', u.armL.userData.cotovelo.rotation.x, aL.c, 0, 0.06);
    antecipar(e, 'tr', u.tronco.rotation.x, tronco, 0.3, 0.16);
  }
  e.chave = chave;
  // o corpo reage ao braço: braço subindo rápido joga o tronco um pouco para trás
  const vBracos = (e.molas?.rx?.v ?? 0) + (e.molas?.lx?.v ?? 0);
  tronco += Math.max(-0.05, Math.min(0.05, vBracos * 0.006));

  const b = (o, nome) => comBatida[o][nome] - base[o][nome];
  u.armR.rotation.x = mola(e, 'rx', 'ombro', u.armR.rotation.x - (e.bR ?? 0), aR.x, dt) + (e.bR = b('aR', 'x'));
  u.armL.rotation.x = mola(e, 'lx', 'ombro', u.armL.rotation.x - (e.bL ?? 0), aL.x, dt) + (e.bL = b('aL', 'x'));
  u.armR.rotation.z = mola(e, 'rz', 'ombro', u.armR.rotation.z - (e.bRz ?? 0), aR.z, dt) + (e.bRz = b('aR', 'z'));
  u.armL.rotation.z = mola(e, 'lz', 'ombro', u.armL.rotation.z - (e.bLz ?? 0), aL.z, dt) + (e.bLz = b('aL', 'z'));
  u.armR.rotation.y = mola(e, 'ry', 'ombro', u.armR.rotation.y, aR.y ?? 0, dt);
  u.armL.rotation.y = mola(e, 'ly', 'ombro', u.armL.rotation.y, aL.y ?? 0, dt);
  // cotovelo: a mola pode passar um pouco, mas o braço nunca dobra para trás
  const cR = mola(e, 'rc', 'cotovelo', u.armR.userData.cotovelo.rotation.x - (e.bRc ?? 0), aR.c, dt);
  const cL = mola(e, 'lc', 'cotovelo', u.armL.userData.cotovelo.rotation.x - (e.bLc ?? 0), aL.c, dt);
  u.armR.userData.cotovelo.rotation.x = Math.min(0.02, cR + (e.bRc = b('aR', 'c')));
  u.armL.userData.cotovelo.rotation.x = Math.min(0.02, cL + (e.bLc = b('aL', 'c')));
  u.head.rotation.x = mola(e, 'cx', 'cabeca', u.head.rotation.x - (e.bCx ?? 0), cabeca.x, dt) + (e.bCx = b('cabeca', 'x'));
  u.head.rotation.z = mola(e, 'cz', 'cabeca', u.head.rotation.z, cabeca.z, dt);
  u.tronco.rotation.x = mola(e, 'tr', 'tronco', u.tronco.rotation.x, tronco, dt);

  // piscar a cada 2,5 a 5 s; sobrancelhas sobem na pergunta e franzem na fala forte
  e.piscarT = (e.piscarT ?? Math.random() * 3) - dt;
  if (e.piscarT <= 0) e.piscarT = 2.5 + Math.random() * 2.5;
  const fechado = e.piscarT < 0.12 ? 0.12 : 1;
  (u.olhos ?? []).forEach((o) => { o.scale.y = fechado; });
  const emo = e.fala ? e.emocao : e.emocaoDoOutro === 'forte' ? 'pergunta' : 'calmo';
  (u.sobrancelhas ?? []).forEach((s) => {
    const lado = Math.sign(s.position.x);
    const y = emo === 'pergunta' ? 0.025 : emo === 'forte' ? -0.012 : 0;
    const rz = emo === 'forte' ? -lado * 0.3 : emo === 'triste' ? lado * 0.25 : 0;
    s.position.y = suave(s.position.y, s.userData.y0 + y, k);
    s.rotation.z = suave(s.rotation.z, s.userData.rz0 + rz, k);
  });
}

// alvos do gesto (braços, cabeça, tronco) para a fala, a emoção e a pose; ritmo é a batida das sílabas
function alvos(e, pose, t, ft, ritmo) {
  let aL = { x: Math.sin(t * 1.5) * 0.04, z: 0.06, c: -0.15 }, aR = { x: -Math.sin(t * 1.5) * 0.04, z: -0.06, c: -0.15 };
  let cabeca = { x: 0, z: 0 }, tronco = 0;

  if (e.fala) {
    // com o Caramelo no colo os braços não gesticulam: continuam segurando
    const g = pose === 'colo' ? 'colo' : e.gesto;
    const forca = e.emocao === 'forte' ? 1.3 : e.emocao === 'triste' ? 0.5 : 1;
    if (g === 'explicar') {
      aR = { x: -0.75 + Math.sin(t * 3.2) * 0.25 * forca, z: -0.15, c: -0.9 + ritmo * 0.15 };
      aL = { x: -0.55 + Math.sin(t * 2.6 + 1.3) * 0.22 * forca, z: 0.15, c: -0.8 };
    } else if (g === 'palma') {
      aR = { x: -0.95 + ritmo * 0.08, z: -0.35, c: -0.6 };
      aL = { x: -0.2, z: 0.08, c: -0.3 };
    } else if (g === 'apontar') {
      aR = { x: -1.45 + ritmo * 0.06, z: -0.05, c: -0.05 };
      tronco = 0.08;
    } else if (g === 'punho') {
      const bate = Math.max(0, ritmo) * 0.35;
      aR = { x: -0.85 + bate, z: -0.2, c: -1.5 };
      aL = { x: -0.3, z: 0.12, c: -0.6 };
      tronco = 0.1;
    } else if (g === 'abrir') {
      aR = { x: -0.7, z: -0.75 - ritmo * 0.08, c: -0.4 };
      aL = { x: -0.7, z: 0.75 + ritmo * 0.08, c: -0.4 };
    } else if (g === 'ombros') {
      const s = Math.min(1, ft * 3) * (ft < 1.6 ? 1 : 0.4);
      aR = { x: -0.45 * s, z: -0.55 * s, c: -1.3 * s };
      aL = { x: -0.45 * s, z: 0.55 * s, c: -1.3 * s };
      cabeca.z = 0.18 * s;
    } else if (g === 'maoNoPeito') {
      aR = { x: -1.1, z: 0.5, c: -1.9 };
      aL = { x: -0.15, z: 0.05, c: -0.3 };
    } else if (g === 'cabecaBaixa') {
      aR = { x: 0.05, z: -0.02, c: -0.2 };
      aL = { x: 0.05, z: 0.02, c: -0.2 };
      tronco = 0.14;
    } else if (g === 'colo') {
      aR = { ...COLO.aR };
      aL = { ...COLO.aL };
    }
    // cabeça acompanha a fala: concorda no ritmo, inclina na pergunta, baixa na tristeza
    cabeca.x += ritmo * 0.045 * forca + (e.emocao === 'triste' ? 0.32 : e.emocao === 'forte' ? -0.06 : 0);
    if (e.emocao === 'pergunta') cabeca.z += 0.14;
  } else {
    // parado ou escutando: os braços ficam na pose dele
    if (pose === 'bracosCruzados' || pose === 'encostado') { aR = { x: -0.9, z: 0.7, c: -1.7 }; aL = { x: -0.85, z: -0.7, c: -1.7 }; }
    else if (pose === 'maosNaCintura') { aR = { x: -0.15, z: -0.55, c: -1.6 }; aL = { x: -0.15, z: 0.55, c: -1.6 }; }
    else if (pose === 'maosNoBolso') { aR = { x: 0.12, z: -0.12, c: -0.35 }; aL = { x: 0.12, z: 0.12, c: -0.35 }; }
    else if (pose === 'sentado') { aR = { x: -0.75, z: -0.05, c: -0.75 }; aL = { x: -0.75, z: 0.05, c: -0.75 }; }   // mãos nos joelhos
    else if (pose === 'colo') { aR = { ...COLO.aR }; aL = { ...COLO.aL }; }
    else if (pose === 'maosJuntas') { aR = { ...MAOS_JUNTAS.aR }; aL = { ...MAOS_JUNTAS.aL }; }
    if (e.ouvindo) {
      const concorda = Math.sin(t * 2.1 + (e.fase ?? 0)) > 0.92 ? Math.sin(t * 9) * 0.06 : 0;
      cabeca.x = concorda + (e.emocaoDoOutro === 'triste' ? 0.12 : 0);
      if (e.emocaoDoOutro === 'forte') tronco = -0.05;   // recua um pouco
    }
  }
  if (pose === 'sentado') tronco += 0.1;   // sentado fica um pouco para a frente
  if (pose === 'maosJuntas' && !e.fala) cabeca.x += 0.16;   // de mãos juntas, cabeça baixa (homenagem)

  return { aR, aL, cabeca, tronco };
}
