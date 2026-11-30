// Acessórios no modelo em primeira pessoa, no mesmo jeito improvisado das armas (modelosArmas.js): silenciador
// de filtro de óleo, alça de fita no pente, laser e empunhadura de cabo de ferramenta. A mira de ponto vermelho
// e a luneta são de verdade (achadas em loja de caça e em viatura abandonada).
// encaixar(armaId, modelo, montagem) põe as peças no grupo da arma e devolve a nova boca (o silenciador a empurra).
import * as THREE from 'three';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const M = {
  preto: mat(0x16171a, { metalness: 0.5, roughness: 0.45 }), aco: mat(0x2b2d33, { metalness: 0.7, roughness: 0.35 }),
  filtro: mat(0x2a4a7a, { metalness: 0.4, roughness: 0.5 }), fita: mat(0x1a1a1a, { roughness: 0.4 }), fitaCinza: mat(0x7a7a72, { roughness: 0.6 }),
  madeira: mat(0x6b4220, { roughness: 0.8 }), vidro: new THREE.MeshBasicMaterial({ color: 0x3a6a70, transparent: true, opacity: 0.18, depthWrite: false }),   // vidro tingido: dá para ver através
  ponto: new THREE.MeshBasicMaterial({ color: 0xff3a3a, toneMapped: false }), laser: new THREE.MeshBasicMaterial({ color: 0xff3030 }),
  alca: mat(0xb02a20, { roughness: 0.7 }),
  feixe: new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }),
};
const caixa = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };
const cano = (r, comp, m, x = 0, y = 0, z = 0, seg = 14, r2 = r) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, comp, seg), m);
  c.rotation.x = Math.PI / 2; c.position.set(x, y, z); return c;
};

// onde cada coisa encaixa em cada arma: mira = em cima, trilho = embaixo do cano (a boca vem do modelo)
export const PONTOS = {
  besta: { mira: [0, 0.05, 0.08], trilho: [0, -0.045, -0.2], calibre: 0.02 },
  pistola: { mira: [0, 0.058, -0.04], trilho: [0, -0.027, -0.15], calibre: 0.012 },
  revolver: { mira: [0, 0.056, -0.09], trilho: [0, 0.008, -0.16], calibre: 0.013 },
  submetralhadora: { mira: [0, 0.048, -0.05], trilho: [0, -0.012, -0.21], calibre: 0.014 },
  escopeta: { mira: [0, 0.041, 0.0], trilho: [0, -0.045, -0.12], calibre: 0.02 },
  fuzil: { mira: [0, 0.046, -0.05], trilho: [0, -0.033, -0.3], calibre: 0.016 },
  rifle: { mira: [0, 0.1, -0.06], trilho: [0, -0.06, -0.3], calibre: 0.014 },
};

// altura do centro ótico da mira em cima do ponto de encaixe: mirando, a arma sobe ou desce até esse centro
// ficar na altura do olho (o ponto vermelho cai no meio da tela)
const ALTURA_PONTO = { reflex: 0.024, luneta: 0.042 };
export function alturaDaMira(armaId, mira) {
  const p = PONTOS[armaId];
  return p && ALTURA_PONTO[mira] !== undefined ? p.mira[1] + ALTURA_PONTO[mira] : null;
}

// mira de ponto vermelho aberta: só a base e a moldura da frente com o vidro; olhando por trás, o ponto aparece
function reflex() {
  const g = new THREE.Group();
  g.add(caixa(0.03, 0.008, 0.05, M.preto, 0, 0.004, 0));                       // base no trilho
  [-1, 1].forEach((l) => g.add(caixa(0.004, 0.03, 0.008, M.preto, l * 0.015, 0.022, -0.02)));
  g.add(caixa(0.034, 0.004, 0.008, M.preto, 0, 0.039, -0.02));
  g.add(caixa(0.03, 0.006, 0.012, M.preto, 0, 0.011, 0.018));                 // trava de trás (baixa)
  const vidro = caixa(0.026, 0.026, 0.002, M.vidro, 0, 0.024, -0.02);
  const ponto = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 8, 6), M.ponto);
  ponto.position.set(0, ALTURA_PONTO.reflex, -0.015);   // logo atrás do vidro, virado para o olho
  g.add(vidro, ponto, caixa(0.012, 0.01, 0.014, M.aco, 0.02, 0.016, 0.006));   // botão do brilho
  return g;
}

function luneta() {
  const g = new THREE.Group();
  const tubo = cano(0.018, 0.2, M.preto, 0, 0.042, 0);
  tubo.add(cano(0.026, 0.045, M.preto, 0, 0.105, 0, 14, 0.018), cano(0.024, 0.035, M.preto, 0, -0.095, 0, 14, 0.019));
  tubo.add(cano(0.022, 0.003, M.vidro, 0, 0.128, 0));
  g.add(tubo, caixa(0.012, 0.018, 0.012, M.aco, 0, 0.068, 0), caixa(0.012, 0.012, 0.018, M.aco, 0.024, 0.042, 0));   // torres
  [-0.055, 0.055].forEach((z) => g.add(caixa(0.03, 0.03, 0.014, M.aco, 0, 0.018, z)));   // anéis
  return g;
}

// filtro de óleo de carro rosqueado na boca, com fita nas pontas
function silenciador(calibre) {
  const g = new THREE.Group();
  const r = Math.max(0.022, calibre * 1.9);
  g.add(cano(calibre * 1.1, 0.02, M.aco, 0, 0, -0.01, 10));
  g.add(cano(r, 0.11, M.filtro, 0, 0, -0.075, 16));
  for (let i = 0; i < 7; i++) g.add(cano(r + 0.0015, 0.004, M.aco, 0, 0, -0.035 - i * 0.012, 16));   // gomos do filtro
  g.add(cano(r + 0.002, 0.016, M.fita, 0, 0, -0.024), cano(r * 0.7, 0.01, M.preto, 0, 0, -0.135, 16));
  return { g, comp: 0.14 };
}

function compensador(calibre) {
  const g = new THREE.Group();
  const r = calibre * 1.5 + 0.006;
  g.add(cano(r, 0.05, M.aco, 0, 0, -0.025, 8));
  [-1, 1].forEach((l) => { for (let i = 0; i < 3; i++) g.add(caixa(0.004, 0.006, 0.008, M.preto, l * r * 0.9, 0.004, -0.012 - i * 0.012)); });   // fendas
  for (let i = 0; i < 2; i++) g.add(caixa(r, 0.003, 0.008, M.preto, 0, r * 0.95, -0.018 - i * 0.016));
  return { g, comp: 0.05 };
}

function laser() {
  const g = new THREE.Group();
  g.add(caixa(0.024, 0.022, 0.06, M.preto, 0, -0.011, 0), caixa(0.028, 0.008, 0.026, M.fitaCinza, 0, -0.011, 0.01));
  const lente = cano(0.006, 0.003, M.laser, 0, -0.011, -0.031, 8);
  // feixe fraco à frente (some no escuro, aparece na neblina)
  const feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 14, 4, 1, true), M.feixe);
  feixe.rotation.x = Math.PI / 2;
  feixe.position.set(0, -0.011, -7.03);
  g.add(lente, feixe);
  g.userData.feixe = feixe;
  return g;
}

// cabo de ferramenta preso com abraçadeira
function empunhadura() {
  const g = new THREE.Group();
  g.add(caixa(0.022, 0.012, 0.03, M.aco, 0, -0.006, 0));
  const cabo = cano(0.013, 0.08, M.madeira, 0, -0.05, 0, 10, 0.015);
  cabo.rotation.x = 0;
  g.add(cabo, cano(0.016, 0.012, M.fita, 0, -0.02, 0).rotateX(-Math.PI / 2));
  return g;
}

export function encaixar(armaId, modelo, montagem, boca, pente) {
  const pts = PONTOS[armaId];
  if (!pts) return { boca };
  const g = modelo;
  const extras = {};
  const novaBoca = boca.clone();
  const mira = montagem.mira, cabo = montagem.boca, car = montagem.pente, tri = montagem.trilho;
  if (mira === 'reflex' || mira === 'luneta') {
    const m = mira === 'reflex' ? reflex() : luneta();
    m.position.set(...pts.mira);
    g.add(m);
  }
  if (cabo === 'silenciador' || cabo === 'compensador') {
    const { g: m, comp } = cabo === 'silenciador' ? silenciador(pts.calibre) : compensador(pts.calibre);
    m.position.copy(boca);
    g.add(m);
    novaBoca.z -= comp;
  }
  if (tri === 'laser' || tri === 'empunhadura') {
    const m = tri === 'laser' ? laser() : empunhadura();
    m.position.set(...pts.trilho);
    g.add(m);
    if (m.userData.feixe) extras.feixe = m.userData.feixe;
  }
  if (pente && car === 'estendido') {
    // pente mais comprido para baixo (a peça que cai na recarga continua sendo a mesma)
    // cresce para baixo a partir do topo (vale para o pente reto e para o curvo do fuzil)
    pente.geometry.computeBoundingBox();
    const topo = pente.geometry.boundingBox.max.y;
    pente.scale.y = 1.5;
    pente.position.y += topo * (1 - 1.5) * Math.cos(pente.rotation.x);
  } else if (pente && car === 'rapido') {
    // alça de fita vermelha no fundo do pente: puxa e troca na hora
    pente.geometry.computeBoundingBox();
    const bb = pente.geometry.boundingBox;
    pente.add(caixa(bb.max.x - bb.min.x + 0.006, 0.008, bb.max.z - bb.min.z + 0.006, M.aco, 0, bb.min.y - 0.002, 0));
    const alca = caixa(0.012, 0.03, 0.004, M.alca, 0, bb.min.y - 0.018, (bb.max.z - bb.min.z) * 0.3);
    pente.add(alca);
  } else if (car === 'rapido') {
    // sem pente (besta, revolver, escopeta): suporte com munição extra preso do lado
    g.add(caixa(0.012, 0.04, 0.09, M.fita, 0.04, -0.02, 0.02));
  }
  return { boca: novaBoca, ...extras };
}
