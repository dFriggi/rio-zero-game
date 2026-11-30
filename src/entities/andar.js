// Andar e correr com peso: o ciclo do passo segue a velocidade de verdade (o pé não escorrega), o quadril
// balança e gira, os ombros giram ao contrário, o joelho dobra na hora certa (no começo do balanço e um pouco
// ao pisar), os braços vêm atrasados, o corpo sobe e desce como um corpo e a cabeça fica firme.
// Zumbis têm um jeito próprio sorteado uma vez: corcunda, cabeça pendendo para um lado, perna ruim que arrasta
// (o corpo afunda e tomba quando pisa nela), cambaleio, espasmos de vez em quando e o jeito dos braços
// (os dois para a frente, um só, ou caídos balançando). Os rápidos correm curvados, com os braços se debatendo.
//
// O humanoide é plano (tronco, pescoço, cabeça, braços e pernas são filhos diretos do grupo), então o tronco
// inclinado e girado leva junto, por conta, os ombros, o pescoço e a cabeça (posições a partir da base).
//   animarAndar(g, t, move01)   é o animateHumanoid (Humanoid.js); move01 0..1 é a intenção (parado, andando)

const TAU = Math.PI * 2;
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const aprox = (a, b, taxa, dt) => a + (b - a) * (1 - Math.exp(-taxa * dt));

function jeitoDe(u) {
  let s = Math.floor(u.phase * 1e6) % 2147483646 + 1;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  if (!u.zumbi) return { passo: 0.95 + r() * 0.1, braco: 0.9 + r() * 0.2 };
  const b = r();
  return {
    passo: 0.92 + r() * 0.16,
    corcunda: 0.06 + r() * 0.2,
    cabecaLado: (r() - 0.5) * 0.55,
    cabecaFrente: 0.05 + r() * 0.2,
    ruim: r() < 0.5 ? 'L' : 'R',
    cambaleio: 0.4 + r() * 0.6,
    espasmoCada: 2.5 + r() * 5,
    bracos: b < 0.6 ? 'frente' : b < 0.82 ? 'um' : 'caidos',
    ladoBraco: r() < 0.5 ? 'L' : 'R',
  };
}

function novoEstado(g, t) {
  const u = g.userData;
  const pos = (o) => (o ? o.position.clone() : null);
  return {
    t, fase: u.phase, mov: 0, vel: 0, x: g.position.x, z: g.position.z,
    jeito: jeitoDe(u),
    base: {
      legL: pos(u.legL), legR: pos(u.legR), armL: pos(u.armL), armR: pos(u.armR),
      head: pos(u.head), neck: pos(u.neck), tronco: pos(u.tronco),
    },
    espasmoT: 1 + (u.phase % 3), espasmo: 0, espasmoLado: 1,
  };
}

// Depois de uma pose que mexe no tronco por cima do andar (ataque, grito: poseDaAcao), os ombros, o pescoço e a
// cabeça vão junto com a inclinação nova (senão o braço solta do corpo)
export function reassentarTopo(g) {
  const u = g.userData, a = u.anda;
  if (!a || a.troncoRx === undefined) return;
  const { x, y, z } = u.tronco.rotation;
  acompanhar(u.neck, a.base.neck, a, x, y, z, a.sobeTopo);
  acompanhar(u.armL, a.base.armL, a, x, y, z, a.sobeTopo);
  acompanhar(u.armR, a.base.armR, a, x, y, z, a.sobeTopo);
  acompanhar(u.head, a.base.head, a, x, y, z, a.sobeCabeca);
}

// leva um ponto da parte de cima (ombro, pescoço, cabeça) junto com o tronco: o tronco gira em volta da própria
// base (o quadril) com o Euler XYZ (rx, ry, rz); a conta desfaz a inclinação de repouso (rx0, a corcunda de
// sempre do zumbi) e aplica a de agora, então na pose de repouso o ponto fica exatamente onde o modelo o pôs
function acompanhar(o, base, a, rx, ry, rz, sobe) {
  if (!o || !base) return;
  const pv = a.base.tronco, rx0 = a.troncoRx;
  let x = base.x - pv.x, y = base.y - pv.y, z = base.z - pv.z;
  // desfaz a inclinação de repouso (eixo x)
  let c = Math.cos(-rx0), s = Math.sin(-rx0);
  [y, z] = [y * c - z * s, y * s + z * c];
  // Euler XYZ: v' = Rx · Ry · Rz · v (z primeiro)
  c = Math.cos(rz); s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rx); s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  o.position.set(pv.x + x, pv.y + y + sobe, pv.z + z);
}

export function animarAndar(g, t, move01) {
  const u = g.userData;
  const a = (u.anda ??= novoEstado(g, t));
  const j = a.jeito;
  const passou = t - a.t;   // longe da câmera a pose é refeita só a cada poucos quadros: mede no tempo real
  const dt = lim(passou, 0, 0.1);
  a.t = t;

  // velocidade medida pelo deslocamento do grupo (sem deslocamento, a de quem anda no lugar); escala maior,
  // perna maior: a cadência cai
  const esc = g.scale.x || 1;
  const dx = g.position.x - a.x, dz = g.position.z - a.z;
  a.x = g.position.x; a.z = g.position.z;
  const passo = Math.hypot(dx, dz);
  const medida = passou > 0 && passou < 0.5 && passo < 1.5 ? passo / passou / esc : 0;
  const intencao = lim(move01, 0, 1);
  const vAlvo = intencao > 0.01 ? (medida > 0.15 ? Math.min(medida, 8) : (u.zumbi ? 2.2 : 1.4) * intencao) : 0;
  a.vel = aprox(a.vel, vAlvo, 6, dt);
  a.mov = aprox(a.mov, intencao, intencao > a.mov ? 7 : 4, dt);
  const mov = a.mov, vel = Math.max(a.vel, 0.6);
  const corre = lim((vel - (u.zumbi ? 3.6 : 2.4)) / 1.8, 0, 1);

  // ciclo: avança pela cadência (passos por segundo crescem com a velocidade); a fase acumula, então mudar de
  // ritmo não dá tranco
  const cps = 0.5 + 0.24 * vel;
  if (mov > 0.01) a.fase += TAU * cps * dt;
  const φ = a.fase;
  // amplitude da coxa pela passada que cobre a distância (com folga para o pé não patinar)
  const D = vel / cps, apoio = 0.5 - 0.05 * corre;
  const A = lim(Math.asin(lim((apoio * D) / 1.9, 0, 0.95)), 0.12, 0.85) * j.passo * mov;

  // perna ruim (zumbi): passo mais curto e rápido nela, joelho duro, a perna fica para trás (arrasta)
  const m = u.zumbi ? u.manco : 0;
  const ruimL = j.ruim === 'L', ruimR = j.ruim === 'R';
  const fase = (lado) => {
    const p = lado === 'L' ? φ : φ + Math.PI;
    const ruim = (lado === 'L' && ruimL) || (lado === 'R' && ruimR);
    return ruim ? p + m * 0.35 * Math.sin(p) : p;
  };
  const perna = (leg, lado) => {
    const p = fase(lado);
    const ruim = (lado === 'L' && ruimL) || (lado === 'R' && ruimR);
    const amp = A * (ruim ? 1 - m * 0.25 : 1);
    const coxa = -amp * Math.sin(p) - 0.1 * corre * mov + (ruim ? m * 0.12 * mov : 0);
    const balanco = Math.pow(Math.max(0, Math.cos(p + 0.35)), 1.5) * (0.95 + 0.75 * corre);
    const pisada = Math.max(0, Math.sin(p) * -Math.cos(p)) * 0.3;
    const joelho = mov * ((balanco + pisada) * (ruim ? 1 - m * 0.65 : 1) + 0.25 * corre);
    leg.rotation.x = coxa;
    leg.userData.joelho.rotation.x = joelho;
    // altura do quadril que deixa o pé desta perna encostado no chão (coxa 0,45 m, canela até a sola 0,5 m)
    return 0.45 * Math.cos(coxa) + 0.5 * Math.cos(coxa + joelho);
  };
  const cai = 0.012 * mov * Math.cos(φ);   // o quadril cai do lado da perna que está no ar
  const alturaL = perna(u.legL, 'L') + cai, alturaR = perna(u.legR, 'R') - cai;

  // corpo: apoiado no pé que está no chão (a perna mais comprida na vertical): desce na passada aberta, sobe
  // com as pernas cruzando, fica mais baixo correndo (joelho dobrado) e afunda quando pisa na perna ruim. Correndo,
  // tem um instante no ar no meio da passada
  const pR = fase(j.ruim ?? 'L');
  const pisaRuim = u.zumbi ? Math.max(0, -Math.cos(pR)) : 0;
  const respira = Math.sin(t * 1.6 + u.phase) * 0.006;
  const voo = 0.035 * corre * mov * Math.max(0, Math.cos(2 * φ));
  const sobe = Math.max(alturaL, alturaR) - 0.95 + voo;

  // quadril gira com a perna que vai à frente e cai do lado que está no ar
  const ψq = 0.12 * mov * (1 + 0.3 * corre) * Math.sin(φ);
  [[u.legL, a.base.legL, -cai], [u.legR, a.base.legR, cai]].forEach(([leg, b, dy]) => {
    leg.position.set(b.x * Math.cos(ψq), b.y + sobe + dy, b.z - b.x * Math.sin(ψq));
    leg.rotation.y = ψq;
  });

  // tronco: ombros giram ao contrário do quadril, inclina com a velocidade; o zumbi curvado tomba para os lados
  // (cambaleio lento) e para o lado da perna ruim quando pisa nela; espasmo de vez em quando
  const ψt = -(0.08 + 0.1 * corre) * mov * Math.sin(φ - 0.2);
  let λ = 0.03 * mov + 0.16 * corre * mov;
  let ζ = 0.025 * mov * Math.sin(φ);
  if (u.zumbi) {
    λ += j.corcunda * (0.5 + 0.5 * mov) + 0.12 * corre * mov;
    ζ += j.cambaleio * (0.05 * Math.sin(t * 0.9 + u.phase) + 0.03 * Math.sin(t * 2.3 + u.phase * 2));
    ζ += (ruimL ? 1 : -1) * pisaRuim * m * 0.1 * mov;
    a.espasmoT -= dt;
    if (a.espasmoT <= 0) { a.espasmoT = j.espasmoCada * (0.6 + 0.8 * ((u.phase * 7 + t) % 1)); a.espasmo = 0.2; a.espasmoLado = Math.sin(t * 13) > 0 ? 1 : -1; }
    a.espasmo = Math.max(0, a.espasmo - dt);
  }
  const tranco = a.espasmo > 0 ? Math.sin((1 - a.espasmo / 0.2) * Math.PI) : 0;
  const bt = a.base.tronco;
  u.tronco.position.set(bt.x, bt.y + sobe + respira, bt.z);
  u.tronco.rotation.y = ψt;
  u.tronco.rotation.z = ζ;
  u.tronco.rotation.x = (a.troncoRx ??= u.tronco.rotation.x) + λ;
  const rx = u.tronco.rotation.x;
  acompanhar(u.neck, a.base.neck, a, rx, ψt, ζ, sobe + respira);
  acompanhar(u.armL, a.base.armL, a, rx, ψt, ζ, sobe + respira);
  acompanhar(u.armR, a.base.armR, a, rx, ψt, ζ, sobe + respira);
  // cabeça: vai com o tronco mas segura o olhar (desfaz parte da inclinação e do giro); o zumbi pende
  acompanhar(u.head, a.base.head, a, rx, ψt, ζ, sobe * 0.85 + respira);
  a.sobeTopo = sobe + respira; a.sobeCabeca = sobe * 0.85 + respira;
  u.head.rotation.y = ψt * 0.3;
  if (u.zumbi) {
    u.head.rotation.x = (a.cabecaRx ??= u.head.rotation.x) + j.cabecaFrente - λ * 0.4 + Math.sin(φ * 2) * 0.04 * mov;
    u.head.rotation.z = j.cabecaLado + ζ * 0.6 + Math.sin(t * 1.1 + u.phase) * 0.06 + tranco * 0.55 * a.espasmoLado;
  } else {
    u.head.rotation.x = (a.cabecaRx ??= u.head.rotation.x) - λ * 0.6;
    u.head.rotation.z = -ζ * 0.5;
  }

  // braços
  if (u.armsForward) {
    const lag = φ - 0.6;
    const bate = Math.sin(2 * φ - 0.5) * 0.07 * mov;   // sacode a cada passo
    const frente = (lado, x0, c0) => ({
      x: x0 + bate + Math.sin(t * 1.3 + u.phase + (lado === 'L' ? 0 : 1.7)) * 0.06 + (corre > 0 ? Math.sin(lag + (lado === 'L' ? 0 : Math.PI)) * 0.55 * corre * mov : 0),
      c: c0 + Math.sin(t * 1.7 + u.phase) * 0.08 - Math.abs(bate) * 0.6,
    });
    const caido = (lado) => ({
      x: 0.12 + Math.sin(lag + (lado === 'L' ? Math.PI : 0)) * 0.3 * mov + Math.sin(t * 1.1 + u.phase) * 0.05,
      c: -0.12 - Math.max(0, Math.sin(lag)) * 0.15 * mov,
    });
    const bL = j.bracos === 'caidos' || (j.bracos === 'um' && j.ladoBraco === 'L') ? caido('L') : frente('L', -1.2, -0.45);
    const bR = j.bracos === 'caidos' || (j.bracos === 'um' && j.ladoBraco === 'R') ? caido('R') : frente('R', -0.85, -0.7);
    u.armL.rotation.x = bL.x;
    u.armR.rotation.x = bR.x;
    u.armL.userData.cotovelo.rotation.x = bL.c;
    u.armR.userData.cotovelo.rotation.x = bR.c;
    u.armL.rotation.z = -0.12 - 0.05 * Math.abs(ζ);
    u.armR.rotation.z = 0.18 + 0.05 * Math.abs(ζ);
    u.armL.rotation.y = u.armR.rotation.y = ψt;
    if (tranco > 0) (a.espasmoLado > 0 ? u.armR : u.armL).rotation.x -= tranco * 0.5;
  } else if (!u.aiming) {
    // pessoa: braço oposto à perna, atrasado, mais solto andando e dobrado correndo
    const Aa = mov * (0.12 + 0.55 * A + 0.35 * corre) * j.braco;
    const lag = φ - 0.25;
    const xL = Aa * Math.sin(lag), xR = -Aa * Math.sin(lag);
    u.armL.rotation.x = xL;
    u.armR.rotation.x = xR;
    const dobra = 0.15 + 0.15 * mov + 1.1 * corre * mov;
    u.armL.userData.cotovelo.rotation.x = -dobra - Math.max(0, -xL) * 0.45;
    u.armR.userData.cotovelo.rotation.x = -dobra - Math.max(0, -xR) * 0.45;
    u.armL.rotation.z = -0.05 * mov;
    u.armR.rotation.z = 0.05 * mov;
    u.armL.rotation.y = u.armR.rotation.y = ψt * 0.5;
  }
}
