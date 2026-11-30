// Mobiliário de rua do Rio, no estilo limpo: o que faz a rua parecer uma rua de verdade, abandonada às pressas.
// Orelhão, lixeira laranja no poste, placa azul com o nome da rua, semáforo (de pé ou caído), ônibus parado, mesa
// e cadeira de plástico de boteco, botijão de gás, barreira de concreto com fita zebrada, malas e colchões largados
// na fuga, carrinho de supermercado, papéis no chão, bueiro, faixa de pedestre, amendoeira (com as folhas
// vermelhas), o oiti de copa redonda e o carro (sedã, hatch, táxi amarelo e o sedã antigo dos anos 70/80, alguns
// batidos ou de porta aberta).
// Cada função recebe o mapa do kit (kitMapa.js) e registra a colisão quando a peça segura o Rafael ou para tiro.
//   orelhao(m, x, z, giro)   onibus(m, x, z, giro)   carroNovo(m, x, z, giro, cor)   papeis(m, x0, x1, z0, z1, n) ...
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { criarMesaBar, criarPilhaCadeiras, corBoteco } from './moveis.js';
import { criarColchao } from './colchao.js';
import { criarCarrinho } from './carrinho.js';
import { criarPlaca } from './placa.js';
import { criarLixeira } from './lixo.js';
import { criarBotijoes } from './botijao.js';
import { criarMalas } from './mala.js';
import { criarPapeis } from './papeis.js';
import { criarBueiro } from './bueiro.js';

const CACHE = new Map();
function mat(cor, o = {}) {
  const k = `${cor}|${JSON.stringify(o)}`;
  if (!CACHE.has(k)) CACHE.set(k, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8, ...o }));
  return CACHE.get(k);
}
const GEO = new Map();
const geo = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };

const M = {
  ferro: () => mat(0x2a2c31, { metalness: 0.6, roughness: 0.5 }),
  inox: () => mat(0x9aa0a6, { metalness: 0.8, roughness: 0.35 }),
  borracha: () => mat(0x121214, { roughness: 0.9 }),
  concreto: () => mat(0xb4ada0, { roughness: 0.95 }),
};

// peça presa num grupo (posição local)
function peca(g, geometria, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const k = new THREE.Mesh(geometria, material);
  k.position.set(x, y, z);
  k.rotation.set(rx, ry, rz);
  k.castShadow = k.receiveShadow = true;
  g.add(k);
  return k;
}
const caixa = (g, w, h, d, material, x, y, z, rx, ry, rz) => peca(g, geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)), material, x, y, z, rx, ry, rz);
const cil = (g, rt, rb, h, material, x, y, z, seg = 12, rx, ry, rz) => peca(g, geo(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), material, x, y, z, rx, ry, rz);

function colocar(m, g, x, z, giro = 0) {
  g.position.set(x, 0, z);
  g.rotation.y = giro;
  m.scene.add(g);
  return g;
}
// caixa de colisão de um retângulo girado (meia largura em x e em z, no local)
function colisao(m, x, z, giro, mx, mz) {
  const c = Math.abs(Math.cos(giro)), s = Math.abs(Math.sin(giro));
  const a = mx * c + mz * s, b = mx * s + mz * c;
  m.caixas.push({ x0: x - a, x1: x + a, z0: z - b, z1: z + b });
}
const solidos = (m, g) => g.traverse((k) => { if (k.isMesh) m.solidos.push(k); });

// --- texturas pequenas e nítidas (canvas) -------------------------------------------------------
const TEX = new Map();
function tex(chave, w, h, desenhar, rep = [1, 1]) {
  if (!TEX.has(chave)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    desenhar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    TEX.set(chave, t);
  }
  const t = TEX.get(chave);
  if (rep[0] === 1 && rep[1] === 1) return t;
  const r = t.clone(); r.wrapS = r.wrapT = THREE.RepeatWrapping; r.repeat.set(...rep); r.needsUpdate = true;
  return r;
}
const zebra = (rep) => tex('zebra', 64, 8, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#141414' : '#e8c21e'; g.beginPath(); g.moveTo(i * 8, 0); g.lineTo(i * 8 + 8, 0); g.lineTo(i * 8 + 4, h); g.lineTo(i * 8 - 4, h); g.fill(); } }, rep);

// --- orelhão: concha laranja no poste, com o telefone dentro --------------------------------------
// Orelhão (o de fibra de vidro da Chu Ming Silveira): casca em forma de ovo com a borda enrolada, por dentro mais
// clara e encardida, em cima de um poste quadrado enferrujado. Dentro, a prateleira e o aparelho: visor apagado,
// teclado de metal 4×3, entrada de cartão com o adesivo de instruções, o fone no gancho e o fio de aço em espiral.
// Por fora, sujeira escorrida, o topo desbotado de sol e pichação. Casca, poste, fone e fio são geometrias e texturas
// em cache (todas as cópias dividem); a cor da casca multiplica a textura (laranja, azul...).
const ORELHAO = { R: 0.52, D: 0.6, borda: 0.035, alto: 1.25, centro: 1.75 };
function cascaOrelhao() {
  return geo('orelhaoCasca', () => {
    const { R, D, borda: t } = ORELHAO;
    const p = [];
    const N = 14;
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(R * Math.sin(a), 0.001), -D * Math.cos(a))); }
    for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; p.push(new THREE.Vector2(R - t + t * Math.cos(a), t * Math.sin(a))); }
    for (let i = N; i >= 0; i--) { const a = (i / N) * Math.PI / 2; p.push(new THREE.Vector2(Math.max((R - 2 * t) * Math.sin(a), 0.001), -(D - 2 * t) * Math.cos(a))); }
    const g = new THREE.LatheGeometry(p, 28);
    g.rotateX(Math.PI / 2);          // eixo do torno vira a frente (+z); u = 0 embaixo, 0.5 no topo
    g.scale(1, ORELHAO.alto, 1);
    g.userData.faixas = { fora: N / (p.length - 1), dentro: (N + 5) / (p.length - 1) };
    return g;
  });
}
function texCascaOrelhao(faixas) {
  return tex('orelhaoCasca', 256, 512, (g, w, h) => {
    const r = (() => { let s = 4242; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
    const yDe = (v) => (1 - v) * h;   // v do torno → linha do canvas (o canvas sobe com flipY)
    const fora = yDe(faixas.fora), dentro = yDe(faixas.dentro);
    // fora: cor cheia; topo (u≈0.5) desbotado de sol, a parte de baixo encardida
    for (let x = 0; x < w; x++) {
      const u = x / w, topo = 1 - Math.min(1, Math.abs(u - 0.5) * 2);
      const l = 0.82 + topo * 0.2 - (1 - topo) * 0.1;
      g.fillStyle = `rgb(${255 * l | 0},${255 * Math.min(1, l * 1.02) | 0},${255 * Math.min(1, l * 1.05) | 0})`;
      g.fillRect(x, fora, 1, h - fora);
    }
    // borda: mais gasta (o plástico aparece claro onde todo mundo encosta)
    g.fillStyle = '#f2ece2'; g.fillRect(0, dentro, w, fora - dentro);
    g.fillStyle = 'rgba(60,50,40,0.25)';
    for (let i = 0; i < 40; i++) g.fillRect(r() * w, dentro + r() * (fora - dentro), 2 + r() * 10, 1 + r() * 2);
    // dentro: mais claro, poeira e mãos
    g.fillStyle = '#d8d0c2'; g.fillRect(0, 0, w, dentro);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${70 + r() * 40 | 0},${60 + r() * 30 | 0},${45 + r() * 20 | 0},${0.05 + r() * 0.12})`;
      g.beginPath(); g.arc(r() * w, r() * dentro, 2 + r() * 12, 0, Math.PI * 2); g.fill();
    }
    // fora: sujeira escorrida (risca ao longo do perfil, mais forte nas laterais e embaixo) e manchas
    for (let i = 0; i < 70; i++) {
      const x = r() * w, u = x / w, lado = Math.min(1, Math.abs(u - 0.5) * 2);
      const y0 = fora + r() * (h - fora) * 0.6, comp = 20 + r() * 120;
      const gr = g.createLinearGradient(0, y0, 0, y0 + comp);
      gr.addColorStop(0, 'rgba(40,30,20,0)'); gr.addColorStop(0.4, `rgba(40,30,20,${0.08 + lado * 0.14})`); gr.addColorStop(1, 'rgba(40,30,20,0)');
      g.fillStyle = gr; g.fillRect(x, y0, 1 + r() * 3, comp);
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(30,25,20,${0.02 + r() * 0.05})`;
      g.beginPath(); g.ellipse(r() * w, fora + r() * (h - fora), 3 + r() * 14, 2 + r() * 8, r() * 3, 0, Math.PI * 2); g.fill();
    }
    // pichação nas duas laterais (u ≈ 0.25 e 0.75): rabiscos de spray preto e um lambe-lambe claro
    const rabisco = (cx, cy, esc, cor, larg) => {
      g.strokeStyle = cor; g.lineWidth = larg; g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      let px = cx - esc, py = cy;
      g.moveTo(px, py);
      for (let i = 0; i < 9; i++) { px += esc * (0.15 + r() * 0.2); py = cy + (r() - 0.5) * esc * 0.9; g.quadraticCurveTo(px - esc * 0.1, cy - (r() - 0.3) * esc, px, py); }
      g.stroke();
    };
    const meio = fora + (h - fora) * 0.55;
    rabisco(w * 0.25, meio, 26, 'rgba(15,15,18,0.85)', 4);
    rabisco(w * 0.25, meio + 30, 18, 'rgba(15,15,18,0.7)', 2);
    rabisco(w * 0.76, meio - 10, 22, 'rgba(20,20,60,0.75)', 3);
    g.fillStyle = 'rgba(250,246,236,0.9)'; g.fillRect(w * 0.7, meio + 22, 26, 34);
    g.fillStyle = 'rgba(30,30,30,0.8)';
    for (let i = 0; i < 5; i++) g.fillRect(w * 0.7 + 4, meio + 27 + i * 6, 12 + r() * 6, 2);
  });
}
function texAparelho() {
  return tex('orelhaoAparelho', 192, 320, (g, w, h) => {
    const r = (() => { let s = 777; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })();
    g.fillStyle = '#3a3d43'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.04})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    g.strokeStyle = '#55595f'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4);
    // etiqueta da operadora (sem marca) em cima, à esquerda
    g.fillStyle = '#e8e4da'; g.fillRect(10, 12, 70, 26);
    g.fillStyle = '#1a3a7a'; g.font = 'bold 9px sans-serif'; g.fillText('TELEFONE', 16, 23); g.fillText('PÚBLICO', 16, 34);
    // visor apagado
    g.fillStyle = '#121416'; g.fillRect(92, 12, 88, 40);
    g.fillStyle = '#5a6a52'; g.fillRect(98, 18, 76, 26);
    g.fillStyle = 'rgba(20,30,20,0.55)'; g.font = '9px monospace'; g.fillText('INSIRA O', 104, 29); g.fillText('CARTAO', 104, 40);
    // teclado 4×3 de metal
    g.fillStyle = '#16181b'; g.fillRect(96, 66, 84, 104);
    const teclas = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    teclas.forEach((k, i) => {
      const x = 102 + (i % 3) * 26, y = 72 + Math.floor(i / 3) * 24;
      const gr = g.createLinearGradient(x, y, x, y + 18);
      gr.addColorStop(0, '#d8dadc'); gr.addColorStop(1, '#7c8086');
      g.fillStyle = gr; g.fillRect(x, y, 20, 18);
      g.fillStyle = '#1a1a1a'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(k, x + 10, y + 13); g.textAlign = 'left';
    });
    // entrada de cartão: placa de metal, adesivo de instruções e a fenda
    const gp = g.createLinearGradient(96, 186, 180, 300);
    gp.addColorStop(0, '#9aa0a6'); gp.addColorStop(1, '#5c6268');
    g.fillStyle = gp; g.fillRect(96, 186, 84, 120);
    g.fillStyle = '#f0ede6'; g.fillRect(102, 196, 72, 82);
    g.fillStyle = '#2a7ab0'; g.fillRect(102, 268, 72, 10);
    g.fillStyle = 'rgba(40,40,40,0.75)';
    for (let i = 0; i < 9; i++) g.fillRect(108, 202 + i * 7, 30 + r() * 30, 2);
    g.fillStyle = '#0c0c0e'; g.fillRect(110, 288, 56, 6);
    // lado do gancho (esquerda): rebaixo escuro e a placa do número
    g.fillStyle = '#2a2c30'; g.fillRect(12, 50, 70, 250);
    g.fillStyle = '#c8c4b8'; g.fillRect(18, 236, 56, 20);
    g.fillStyle = '#333'; g.font = '8px monospace'; g.fillText('21 2' + (100 + (r() * 899 | 0)) + '-' + (1000 + (r() * 8999 | 0)), 21, 249);
    // riscos, adesivos arrancados e sujeira de mão
    for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(200,200,200,${0.08 + r() * 0.12})`; g.lineWidth = 1; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 20); g.stroke(); }
    g.fillStyle = 'rgba(230,226,214,0.55)'; g.fillRect(20, 120, 22, 14); g.fillRect(150, 160, 18, 10);
  });
}
function fioOrelhao() {
  return geo('orelhaoFio', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.12, 0.01), new THREE.Vector3(0.0, -0.22, 0.03), new THREE.Vector3(0.03, -0.29, 0.02),
    new THREE.Vector3(0.07, -0.25, -0.02), new THREE.Vector3(0.07, -0.2, -0.05),
  ]), 40, 0.007, 6));
}
function foneOrelhao() {
  return geo('orelhaoFone', () => {
    const corpo = new THREE.CapsuleGeometry(0.019, 0.17, 3, 8);
    const ouvido = new THREE.CylinderGeometry(0.034, 0.03, 0.04, 14); ouvido.rotateX(Math.PI / 2); ouvido.translate(0, 0.1, 0.018);
    const boca = new THREE.CylinderGeometry(0.032, 0.028, 0.04, 14); boca.rotateX(Math.PI / 2); boca.translate(0, -0.1, 0.018);
    return mergeGeometries([corpo.toNonIndexed(), ouvido.toNonIndexed(), boca.toNonIndexed()]);
  });
}
const MAT_ORELHAO = new Map();
function matOrelhao(nome, fazer) { if (!MAT_ORELHAO.has(nome)) MAT_ORELHAO.set(nome, fazer()); return MAT_ORELHAO.get(nome); }

export function orelhao(m, x, z, giro = 0, cor = 0xe8731e) {
  const g = new THREE.Group();
  const { centro, D } = ORELHAO;
  // poste quadrado de ferro, com ferrugem e a sapata de concreto
  const ferrugem = matOrelhao('poste', () => new THREE.MeshStandardMaterial({ map: tex('orelhaoPoste', 64, 256, (c, w, h) => {
    c.fillStyle = '#5a5c60'; c.fillRect(0, 0, w, h);
    let s = 99; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(${120 + r() * 60 | 0},${60 + r() * 30 | 0},${25 + r() * 15 | 0},${0.15 + r() * 0.4})`; c.beginPath(); c.ellipse(r() * w, h * (0.4 + r() * 0.6), 2 + r() * 8, 3 + r() * 14, 0, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(240,236,226,0.6)'; c.fillRect(r() * w, h * 0.3 + r() * h * 0.4, 10 + r() * 14, 14 + r() * 16); }
  }), roughness: 0.75, metalness: 0.35 }));
  caixa(g, 0.1, centro - 0.49, 0.1, ferrugem, 0, (centro - 0.49) / 2, -0.3);   // termina dentro da parede da casca
  caixa(g, 0.3, 0.08, 0.3, M.concreto(), 0, 0.04, -0.3);
  // casca
  const casca = cascaOrelhao();
  const cascaMat = matOrelhao(`casca${cor}`, () => new THREE.MeshStandardMaterial({ color: cor, map: texCascaOrelhao(casca.userData.faixas), roughness: 0.6 }));
  peca(g, casca, cascaMat, 0, centro, 0);
  cil(g, 0.05, 0.07, 0.04, cascaMat, 0, centro + ORELHAO.R * ORELHAO.alto - 0.02, -0.22, 12, -0.5, 0, 0);   // respiro do topo
  // prateleira com a beirada
  const chapa = matOrelhao('chapa', () => new THREE.MeshStandardMaterial({ color: 0x6a6e74, metalness: 0.5, roughness: 0.55 }));
  caixa(g, 0.34, 0.025, 0.2, chapa, 0, centro - 0.36, -0.27);
  caixa(g, 0.34, 0.05, 0.015, chapa, 0, centro - 0.34, -0.17);
  // aparelho: face pintada na frente, laterais lisas
  const lado = matOrelhao('aparelho', () => new THREE.MeshStandardMaterial({ color: 0x34373c, metalness: 0.3, roughness: 0.55 }));
  const frente = matOrelhao('aparelhoFrente', () => new THREE.MeshStandardMaterial({ map: texAparelho(), metalness: 0.25, roughness: 0.6 }));
  const zAp = -D + 0.13;
  peca(g, geo('b0.26|0.42|0.1', () => new THREE.BoxGeometry(0.26, 0.42, 0.1)), [lado, lado, lado, lado, frente, lado], 0, centro, zAp);
  caixa(g, 0.07, 0.1, 0.06, lado, -0.075, centro + 0.12, zAp + 0.07);   // gancho
  const fone = peca(g, foneOrelhao(), matOrelhao('fone', () => new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.3 })), -0.075, centro + 0.02, zAp + 0.1, 0, 0, 0.04);
  peca(fone, fioOrelhao(), matOrelhao('fio', () => new THREE.MeshStandardMaterial({ color: 0xb8bcc0, metalness: 0.85, roughness: 0.35 })), 0, 0, 0);
  colocar(m, g, x, z, giro);
  m.circulo(x, z, 0.4);
  return g;
}

// --- lixeira laranja no poste -------------------------------------------------------------------
export function lixeira(m, x, z, giro = 0, transborda) {
  const g = criarLixeira(transborda);
  colocar(m, g, x, z, giro);
  m.circulo(x, z, 0.28);
  return g;
}

// --- placa de rua do Rio (placa.js): poste, placa em bandeira com o nome dos dois lados e o anúncio no alto --------
// bairro (opcional) entra na faixa branca junto do CEP
export function placaRua(m, x, z, nome, giro = 0, bairro = '') {
  const g = new THREE.Group();
  g.add(criarPlaca(nome, bairro));
  colocar(m, g, x, z, giro);
  m.circulo(x, z, 0.12);
  return g;
}

// --- semáforo: de pé (com o amarelo piscando, fraco) ou caído no chão ---------------------------------------------
// A partir de foto de um semáforo de Botafogo (só a forma): coluna de aço galvanizado com o colar de concreto no pé,
// braço projetado em L com o tirante, a caixa de três focos pendurada no braço e outra presa na coluna, cada uma com o
// anteparo preto de borda branca (com os furos) e a pala tubular aberta embaixo sobre cada foco; lente de LED em
// pontos com o reflexo do vidro; semáforo de pedestre (mão e boneco) e botoeira amarela virados para a faixa;
// braçadeiras, cabos enrolados e um fio cortado pendurado; lambe-lambe, adesivos, pichação baixa, ferrugem marrom em
// pontos (nada que lembre sangue) e barro no pé. Caído: a coluna quebrou rente ao chão (fica o toco oco) e o resto
// está deitado com o braço no chão e as lentes para cima, o amarelo apagado e o vermelho trincado.
// Uma malha e um material por semáforo: geometria em cache (de pé e caído) e um atlas de canvas 1024×512 em comum,
// com um segundo canvas pequeno só para o brilho do amarelo aceso (emissiveMap).
const SEM_W = 1024, SEM_H = 512;
const semR = (x, y, w, h) => [(x + 1.5) / SEM_W, 1 - (y + h - 1.5) / SEM_H, (x + w - 1.5) / SEM_W, 1 - (y + 1.5) / SEM_H];
const SEM_REG = {
  poste: [0, 0, 256, 512],            // coluna, do pé (embaixo) ao topo (4,3 m); u dá a volta a partir de +z
  metal: [256, 0, 128, 128],          // braço, tirante, abraçadeiras
  caixa: [384, 0, 128, 128],          // caixa dos focos (plástico preto empoeirado)
  pala: [256, 128, 128, 128],         // pala sobre o foco
  concreto: [384, 128, 128, 128],     // colar no pé
  anteparo: [512, 0, 128, 256],       // placa preta com a borda branca
  verm: [640, 0, 96, 96], amar: [736, 0, 96, 96], acesa: [832, 0, 96, 96], verde: [928, 0, 96, 96],
  mao: [640, 96, 96, 96], boneco: [736, 96, 96, 96], trincada: [832, 96, 96, 96],
  botoeira: [928, 96, 96, 160],       // frente da botoeira
  amarelo: [640, 192, 64, 64],        // corpo da botoeira
  cabo: [704, 192, 32, 32],
};
const SEM_ALT = 4.3;   // altura da coluna (o v da textura vai do pé ao topo)

function desenharSemaforo(g, brilho) {
  const s = sorteio(7101);
  const grao = (x, y, w, h, n, cores, t = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = cores[Math.floor(s() * cores.length)]; g.fillRect(x + s() * w, y + s() * h, t, t); } };
  const pixo = (x, y, w, h, cor, contorno) => {   // letras altas e angulosas, sem texto de verdade
    const n = 4 + Math.floor(s() * 3), lw = w / n, tracos = [];
    for (let i = 0; i < n; i++) {
      const x0 = x + i * lw + lw * 0.12, x1 = x + (i + 1) * lw - lw * 0.12, pts = [];
      for (let j = 0, k = 3 + Math.floor(s() * 3); j < k; j++) pts.push([x0 + s() * (x1 - x0), y + (j % 2 ? h * (0.75 + s() * 0.25) : h * s() * 0.25)]);
      tracos.push(pts);
    }
    const risca = (lw2, c) => { g.strokeStyle = c; g.lineWidth = lw2; g.lineCap = 'square'; for (const p of tracos) { g.beginPath(); p.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); } };
    if (contorno) risca(4.5, contorno);
    risca(2.2, cor);
  };
  const pontos = (x, y, raio, cores, n) => { for (let i = 0; i < n; i++) { const a = s() * 6.28, d = s() * raio; g.fillStyle = cores[Math.floor(s() * cores.length)]; g.globalAlpha = 0.45 + s() * 0.5; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.7 + s() * 2, 0, 6.28); g.fill(); } g.globalAlpha = 1; };
  const FERRUGEM = ['#4a3420', '#6a4826', '#8a6232', '#5a4024'];   // marrom alaranjado, longe do vermelho

  // coluna galvanizada: cinza claro fosco, sujeira escorrida, ferrugem nas braçadeiras, barro no pé
  {
    const [x, y, w, h] = SEM_REG.poste;
    const py = (alt) => y + h * (1 - alt / SEM_ALT);
    g.fillStyle = '#a3a7a6'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 2200, ['#979b9a', '#b2b5b3', '#8d918f', '#babdbb']);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(58,58,52,${0.05 + s() * 0.1})`; g.fillRect(x + s() * w, y + s() * h * 0.6, 2 + s() * 4, h * (0.1 + s() * 0.4)); }
    for (const alt of [4.0, 3.55, 3.2, 2.7, 2.5, 2.2, 1.55, 1.1, 3.35]) {   // anéis de ferrugem e a água escorrida abaixo
      for (let i = 0; i < 10; i++) pontos(x + s() * w, py(alt) + (s() - 0.5) * 4, 6, FERRUGEM, 3);
      for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(110,74,40,${0.12 + s() * 0.18})`; g.fillRect(x + s() * w, py(alt), 1.5 + s() * 2, 8 + s() * 26); }
    }
    g.fillStyle = 'rgba(70,64,56,0.35)'; g.fillRect(x, py(4.03), w, py(3.97) - py(4.03));   // solda do braço
    const pe = g.createLinearGradient(0, py(0), 0, py(0.55));
    pe.addColorStop(0, 'rgba(56,46,34,0.9)'); pe.addColorStop(1, 'rgba(56,46,34,0)');
    g.fillStyle = pe; g.fillRect(x, py(0.55), w, py(0) - py(0.55));
    grao(x, py(0.3), w, py(0) - py(0.3), 260, ['rgba(48,40,30,0.7)', 'rgba(92,80,60,0.6)'], 3);
    // lambe-lambe em camadas, de 1,3 a 1,85 m, atrás (-z, u ≈ 0,5)
    const tons = ['#e6d98a', '#e9e5d8', '#9cc6d4', '#f0f0e8', '#e0b878', '#c9d99a'];
    const textos = ['ALUGA-SE', 'FRETES', 'COMPRO OURO', 'AULAS', 'VENDE-SE'];
    for (let i = 0; i < 5; i++) {
      const cx = x + w * (0.36 + s() * 0.18), cw = w * (0.18 + s() * 0.14), y0 = py(1.85 - i * 0.08 - s() * 0.05), ch = py(1.3 + s() * 0.1) - y0;
      g.save(); g.beginPath(); g.moveTo(cx, y0);
      for (let t = 0; t <= 1; t += 0.2) g.lineTo(cx + cw * t, y0 + s() * 3);
      for (let t = 0; t <= 1; t += 0.1) g.lineTo(cx + cw - s() * 4, y0 + ch * t);
      for (let t = 1; t >= 0; t -= 0.2) g.lineTo(cx + cw * t, y0 + ch - s() * 6);
      g.closePath(); g.clip();
      g.fillStyle = tons[Math.floor(s() * tons.length)]; g.fillRect(cx, y0, cw, ch);
      g.save(); g.translate(cx + 3, y0 + 4); g.scale(0.55, 1);   // a coluna estica a textura na horizontal
      g.fillStyle = s() < 0.5 ? '#1a1a1a' : '#24407a'; g.font = 'bold 9px sans-serif'; g.textBaseline = 'top';
      g.fillText(textos[Math.floor(s() * textos.length)], 0, 0);
      g.fillStyle = 'rgba(40,40,40,0.5)'; for (let l = 0; l < 3; l++) g.fillRect(0, 14 + l * 5, (cw - 6) / 0.55 * (0.5 + s() * 0.4), 1.5);
      g.restore(); g.restore();
    }
    g.fillStyle = 'rgba(120,105,80,0.2)'; g.fillRect(x + w * 0.34, py(1.9), w * 0.5, py(1.25) - py(1.9));
    // adesivos pequenos (redondo e retangular) espalhados entre 1,2 e 1,9 m
    for (let i = 0; i < 7; i++) {
      const ax = x + s() * w * 0.95, ay = py(1.2 + s() * 0.7);
      g.fillStyle = ['#e8e4d8', '#2d5fae', '#e0c020', '#f4f2ea', '#3a8a5a'][Math.floor(s() * 5)];
      if (s() < 0.5) { g.beginPath(); g.ellipse(ax, ay, 7, 3.5, 0, 0, 6.28); g.fill(); } else g.fillRect(ax, ay, 14 + s() * 8, 5);
      g.fillStyle = 'rgba(30,30,30,0.6)'; g.fillRect(ax + 2, ay + 1, 8, 1);
    }
    // pichação baixa (0,35 a 1,1 m), na frente e do outro lado
    pixo(x + w * 0.02, py(1.1), w * 0.3, py(0.55) - py(1.1), '#141414', 'rgba(230,230,225,0.55)');
    pixo(x + w * 0.3, py(0.8), w * 0.18, py(0.4) - py(0.8), '#e6e6e0');
    pixo(x + w * 0.82, py(0.95), w * 0.16, py(0.5) - py(0.95), '#3a5fc0');
  }
  // galvanizado do braço e das abraçadeiras
  {
    const [x, y, w, h] = SEM_REG.metal;
    g.fillStyle = '#9a9e9d'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 700, ['#8a8e8d', '#a9acab', '#7f8382']);
    for (let i = 0; i < 12; i++) pontos(x + s() * w, y + s() * h, 5, FERRUGEM, 4);
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(60,58,52,${0.08 + s() * 0.1})`; g.fillRect(x + s() * w, y, 2 + s() * 3, h); }
  }
  // caixa dos focos: plástico preto, poeira clara, riscos e um adesivo
  {
    const [x, y, w, h] = SEM_REG.caixa;
    g.fillStyle = '#1d1e20'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 500, ['rgba(150,145,130,0.25)', 'rgba(90,88,80,0.3)', '#26272a']);
    for (let i = 0; i < 8; i++) { g.strokeStyle = `rgba(200,195,185,${0.12 + s() * 0.15})`; g.lineWidth = 0.8; g.beginPath(); const a = x + s() * w, b = y + s() * h; g.moveTo(a, b); g.lineTo(a + 10 + s() * 30, b + (s() - 0.5) * 8); g.stroke(); }
    const pz = g.createLinearGradient(0, y, 0, y + h * 0.4); pz.addColorStop(0, 'rgba(170,160,140,0.28)'); pz.addColorStop(1, 'rgba(170,160,140,0)');
    g.fillStyle = pz; g.fillRect(x, y, w, h * 0.4);
    g.fillStyle = '#d8d2c0'; g.fillRect(x + w * 0.62, y + h * 0.7, 22, 12); g.fillStyle = '#2a2a2a'; g.fillRect(x + w * 0.62 + 3, y + h * 0.7 + 4, 15, 1.5);
  }
  // pala: preta, com a poeira e a água escorrida
  {
    const [x, y, w, h] = SEM_REG.pala;
    g.fillStyle = '#151618'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 400, ['rgba(140,135,120,0.22)', 'rgba(60,60,58,0.5)']);
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,145,130,${0.05 + s() * 0.08})`; g.fillRect(x + s() * w, y, 1.5 + s() * 3, h * (0.3 + s() * 0.7)); }
  }
  // colar de concreto: cimento sujo, barro e limo
  {
    const [x, y, w, h] = SEM_REG.concreto;
    g.fillStyle = '#8f897d'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 700, ['#78726a', '#a29c90', '#5d584f']);
    const b = g.createLinearGradient(0, y + h, 0, y); b.addColorStop(0, 'rgba(52,44,34,0.8)'); b.addColorStop(1, 'rgba(52,44,34,0.1)');
    g.fillStyle = b; g.fillRect(x, y, w, h);
    grao(x, y + h * 0.5, w, h * 0.5, 100, ['rgba(70,90,50,0.55)'], 3);
  }
  // anteparo: placa preta, borda branca refletiva gasta, furos dos lados, poeira
  {
    const [x, y, w, h] = SEM_REG.anteparo;
    g.fillStyle = '#121315'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 450, ['rgba(140,135,120,0.2)', '#1c1d20']);
    g.strokeStyle = '#e4e4de'; g.lineWidth = 6; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
    for (let i = 0; i < 16; i++) { g.fillStyle = '#121315'; const lado = s() < 0.5; g.fillRect(lado ? x + 2 + s() * (w - 14) : x + (s() < 0.5 ? 3 : w - 10), lado ? y + (s() < 0.5 ? 3 : h - 10) : y + s() * (h - 14), 6 + s() * 6, 6 + s() * 6); }   // a borda descascada
    g.fillStyle = 'rgba(160,150,130,0.18)'; for (let i = 0; i < 30; i++) g.fillRect(x + 6 + s() * (w - 12), y + 6 + s() * 6, 3, 2);
    g.fillStyle = '#040405';
    for (let i = 0; i < 4; i++) { const fy = y + h * (0.2 + i * 0.2); g.fillRect(x + 16, fy, 9, 9); g.fillRect(x + w - 25, fy, 9, 9); }
  }
  // lentes: vidro escuro com os LEDs em pontos e o reflexo; o amarelo aceso; mão e boneco de pedestre; uma trincada
  const lente = (reg, fundo, led, { aceso = false, desenho = null, trinca = false } = {}) => {
    const [x, y, w, h] = reg, cx = x + w / 2, cy = y + h / 2, r = w / 2 - 1;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 6.28); g.clip();
    const f = g.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 2, cx, cy, r);
    f.addColorStop(0, fundo[0]); f.addColorStop(1, fundo[1]);
    g.fillStyle = f; g.fillRect(x, y, w, h);
    if (desenho) desenho(cx, cy, r);
    else for (let yy = -r; yy <= r; yy += 7) for (let xx = -r; xx <= r; xx += 7) {
      const ox = xx + ((yy / 7) % 2 ? 3.5 : 0);
      if (ox * ox + yy * yy > (r - 6) * (r - 6)) continue;
      g.fillStyle = led; g.beginPath(); g.arc(cx + ox, cy + yy, aceso ? 2.4 : 2, 0, 6.28); g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,0.7)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r - 1.5, 0, 6.28); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r * 0.72, 3.6, 4.6); g.stroke();   // reflexo do vidro
    g.fillStyle = 'rgba(190,180,160,0.12)'; for (let i = 0; i < 40; i++) g.fillRect(x + s() * w, y + s() * h, 2, 2);   // poeira
    if (trinca) {
      g.strokeStyle = 'rgba(235,235,230,0.75)'; g.lineWidth = 1.2;
      const ix = cx + r * 0.2, iy = cy - r * 0.1;
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + s() * 0.4; let px = ix, py2 = iy; g.beginPath(); g.moveTo(px, py2); for (let k = 0; k < 3; k++) { px += Math.cos(a + (s() - 0.5) * 0.6) * r * 0.3; py2 += Math.sin(a + (s() - 0.5) * 0.6) * r * 0.3; g.lineTo(px, py2); } g.stroke(); }
      g.beginPath(); g.arc(ix, iy, r * 0.18, 0, 6.28); g.stroke();
    }
    g.restore();
  };
  lente(SEM_REG.verm, ['#6a1a14', '#2a0907'], '#8a2a1e');
  lente(SEM_REG.amar, ['#6a460e', '#2a1c06'], '#8a5e1a');
  lente(SEM_REG.acesa, ['#d08a20', '#7a4a0c'], '#ffd870', { aceso: true });
  lente(SEM_REG.verde, ['#125240', '#061c15'], '#1e705a');
  lente(SEM_REG.trincada, ['#6a1a14', '#2a0907'], '#8a2a1e', { trinca: true });
  const mao = (cor) => (cx, cy, r) => {   // mão espalmada de "pare"
    g.fillStyle = cor;
    g.fillRect(cx - r * 0.3, cy - r * 0.05, r * 0.6, r * 0.5);
    for (let i = 0; i < 4; i++) g.fillRect(cx - r * 0.3 + i * r * 0.155, cy - r * 0.5 + (i === 0 || i === 3 ? r * 0.1 : 0), r * 0.12, r * 0.5);
    g.save(); g.translate(cx - r * 0.3, cy + r * 0.05); g.rotate(-0.7); g.fillRect(-r * 0.3, -r * 0.06, r * 0.32, r * 0.13); g.restore();
  };
  const boneco = (cor) => (cx, cy, r) => {   // boneco andando
    g.fillStyle = cor; g.strokeStyle = cor; g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy - r * 0.55, r * 0.13, 0, 6.28); g.fill();
    g.lineWidth = r * 0.17;
    const l = (a, b, c, d) => { g.beginPath(); g.moveTo(cx + a * r, cy + b * r); g.lineTo(cx + c * r, cy + d * r); g.stroke(); };
    l(0, -0.35, 0.05, 0.15); l(0.05, 0.15, -0.22, 0.6); l(0.05, 0.15, 0.3, 0.58); l(0, -0.28, -0.25, 0.02); l(0, -0.28, 0.25, -0.02);
  };
  lente(SEM_REG.mao, ['#2a0a08', '#120403'], null, { desenho: mao('#8a3020') });
  lente(SEM_REG.boneco, ['#06221a', '#020c09'], null, { desenho: boneco('#247a5c') });
  // botoeira: corpo amarelo desbotado, aro preto, botão, seta e o "aperte" pequeno
  {
    const [x, y, w, h] = SEM_REG.botoeira;
    g.fillStyle = '#d4ac22'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 300, ['rgba(120,100,40,0.35)', 'rgba(240,220,140,0.3)']);
    g.fillStyle = '#1a1a1a'; g.fillRect(x + 10, y + 12, w - 20, 30);
    g.fillStyle = '#e8e4d8'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('APERTE O', x + w / 2, y + 21); g.fillText('BOTÃO', x + w / 2, y + 34);
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x + w / 2, y + h * 0.55, 20, 0, 6.28); g.fill();
    g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x + w / 2, y + h * 0.55, 14, 0, 6.28); g.fill();
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.moveTo(x + 24, y + h * 0.82); g.lineTo(x + w - 24, y + h * 0.82); g.lineTo(x + w - 24, y + h * 0.77); g.lineTo(x + w - 10, y + h * 0.85); g.lineTo(x + w - 24, y + h * 0.93); g.lineTo(x + w - 24, y + h * 0.88); g.lineTo(x + 24, y + h * 0.88); g.fill();
    g.textAlign = 'left';
    for (let i = 0; i < 10; i++) pontos(x + s() * w, y + s() * h, 5, FERRUGEM, 3);
    const pz = g.createLinearGradient(0, y + h, 0, y + h * 0.6); pz.addColorStop(0, 'rgba(60,50,36,0.5)'); pz.addColorStop(1, 'rgba(60,50,36,0)');
    g.fillStyle = pz; g.fillRect(x, y + h * 0.6, w, h * 0.4);
  }
  { const [x, y, w, h] = SEM_REG.amarelo; g.fillStyle = '#c9a222'; g.fillRect(x, y, w, h); grao(x, y, w, h, 120, ['rgba(110,90,40,0.4)']); }
  { const [x, y, w, h] = SEM_REG.cabo; g.fillStyle = '#161618'; g.fillRect(x, y, w, h); }

  // brilho (emissiveMap): tudo preto menos os LEDs do amarelo aceso
  const k = brilho.canvas.width / SEM_W;
  brilho.fillStyle = '#000'; brilho.fillRect(0, 0, brilho.canvas.width, brilho.canvas.height);
  const [x, y, w] = SEM_REG.acesa, cx = (x + w / 2) * k, cy = (y + w / 2) * k, r = (w / 2 - 2) * k;
  const b = brilho.createRadialGradient(cx, cy, 0, cx, cy, r);
  b.addColorStop(0, '#ffc860'); b.addColorStop(0.7, '#c07818'); b.addColorStop(1, '#402408');
  brilho.fillStyle = b; brilho.beginPath(); brilho.arc(cx, cy, r, 0, 6.28); brilho.fill();
}

let MAT_SEMAFORO = null;
function matSemaforo() {
  if (!MAT_SEMAFORO) {
    const c = document.createElement('canvas'); c.width = SEM_W; c.height = SEM_H;
    const e = document.createElement('canvas'); e.width = SEM_W / 4; e.height = SEM_H / 4;
    desenharSemaforo(c.getContext('2d'), e.getContext('2d'));
    const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e);
    t.colorSpace = te.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    // dupla face: a pala é uma casca aberta e o toco do caído é oco
    MAT_SEMAFORO = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: te, emissiveIntensity: 0.9, roughness: 0.72, metalness: 0.15, side: THREE.DoubleSide });
  }
  return MAT_SEMAFORO;
}

// peça do semáforo: sem índice, só posição/normal/uv, uv no retângulo do atlas e já no lugar
const _semO = new THREE.Object3D();
function pecaSem(geometria, reg, { p = [0, 0, 0], r = [0, 0, 0], e = [1, 1, 1] } = {}) {
  const g = geometria.index ? geometria.toNonIndexed() : geometria;
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  noAtlas(g, ...semR(...SEM_REG[reg]));
  _semO.position.set(...p); _semO.rotation.set(...r); _semO.scale.set(...e); _semO.updateMatrix();
  return g.applyMatrix4(_semO.matrix);
}
// coluna em torno com o v pela altura (a textura fica em metros) e, se quebrada, a borda de baixo recortada
function colunaSem(pts, seg, quebra = false) {
  const g = new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), seg);
  const pos = g.attributes.position, uv = g.attributes.uv, y0 = pts[0][0], s = sorteio(53);
  for (let i = 0; i < pos.count; i++) {
    if (quebra && pos.getY(i) === y0) pos.setY(i, y0 + (s() - 0.5) * 0.09);
    uv.setY(i, pos.getY(i) / SEM_ALT);
  }
  g.computeVertexNormals();
  return g;
}
const caboSem = (pts, seg, raio = 0.009) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), seg, raio, 3, false);
const retaSem = (a, b, raio, lados = 5) => new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...a), new THREE.Vector3(...b)), 1, raio, lados, false);
const aroSem = (raio, h) => new THREE.CylinderGeometry(raio, raio, h, 10, 1, true);

// uma caixa de focos (frente para +z, centro na origem), já levada para o lugar
function focosSem(L, lentes, { p, ry = 0, anteparo = true, larg = 0.32, alto = 0.92, raio = 0.105, passo = 0.29, pala = 0.2 }) {
  const H = [];
  H.push(pecaSem(new THREE.BoxGeometry(larg, alto, 0.22), 'caixa'));
  if (anteparo) H.push(pecaSem(new THREE.BoxGeometry(larg + 0.24, alto + 0.2, 0.012), 'anteparo', { p: [0, 0, -0.1] }));
  lentes.forEach((lente, i) => {
    const dy = ((lentes.length - 1) / 2 - i) * passo;
    H.push(pecaSem(new THREE.CircleGeometry(raio, 14), lente, { p: [0, dy, 0.112] }));
    // pala tubular aberta embaixo, um pouco caída para a frente
    H.push(pecaSem(new THREE.CylinderGeometry(raio + 0.024, raio + 0.016, pala, 10, 1, true, Math.PI * 0.3, Math.PI * 1.4), 'pala', { p: [0, dy + 0.004, 0.11 + pala / 2], r: [Math.PI / 2 + 0.04, 0, 0] }));
  });
  const m = mergeGeometries(H, false);
  _semO.position.set(...p); _semO.rotation.set(0, ry, 0); _semO.scale.set(1, 1, 1); _semO.updateMatrix();
  L.push(m.applyMatrix4(_semO.matrix));
}

const GEO_SEMAFORO = {};
function geoSemaforo(caido) {
  return (GEO_SEMAFORO[caido ? 'caido' : 'pe'] ??= (() => {
    const L = [], P = (g, reg, o) => L.push(pecaSem(g, reg, o));
    const rC = (y) => 0.085 - (y / SEM_ALT) * 0.013;   // raio da coluna na altura y
    // coluna (no caído começa na quebra, oca) com o anel da solda do braço
    const y0 = caido ? 0.32 : 0;
    P(colunaSem([[y0, rC(y0)], [3.96, rC(3.96)], [3.97, 0.084], [4.04, 0.084], [4.05, rC(4.05)], [4.26, rC(4.26)], [4.28, 0.05], [SEM_ALT, 0]], 10, caido), 'poste');
    // braço projetado: sai da coluna curvando e sobe de leve até a ponta, com tampa; tirante embaixo
    P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 3.9, 0], [0.08, 4.06, 0], [0.3, 4.13, 0], [1.4, 4.17, 0], [2.52, 4.21, 0]].map((q) => new THREE.Vector3(...q))), 10, 0.042, 6, false), 'metal');
    P(new THREE.CircleGeometry(0.042, 6), 'metal', { p: [2.52, 4.21, 0], r: [0, Math.PI / 2, 0] });
    P(retaSem([0.07, 3.35, 0], [1.15, 4.15, 0], 0.018), 'metal');
    P(aroSem(rC(3.35) + 0.012, 0.07), 'metal', { p: [0, 3.35, 0] });
    // caixa no braço: a abraçadeira no braço e a haste até a tampa da caixa
    focosSem(L, ['verm', caido ? 'amar' : 'acesa', 'verde'], { p: [2.2, 3.6, 0.17] });
    P(aroSem(0.055, 0.1), 'metal', { p: [2.2, 4.19, 0], r: [0, 0, Math.PI / 2] });
    P(new THREE.BoxGeometry(0.07, 0.16, 0.1), 'metal', { p: [2.2, 4.1, 0.06] });
    // caixa na coluna, presa por duas abraçadeiras com os suportes
    focosSem(L, [caido ? 'trincada' : 'verm', caido ? 'amar' : 'acesa', 'verde'], { p: [0, 2.95, 0.2] });
    for (const y of [2.7, 3.2]) { P(aroSem(rC(y) + 0.008, 0.045), 'metal', { p: [0, y, 0] }); P(new THREE.BoxGeometry(0.05, 0.05, 0.08), 'metal', { p: [0, y, rC(y) + 0.035] }); }
    // semáforo de pedestre virado para a faixa (-x), sem anteparo, palas curtas
    focosSem(L, ['mao', 'boneco'], { p: [-0.21, 2.05, 0], ry: -Math.PI / 2, anteparo: false, larg: 0.28, alto: 0.6, raio: 0.1, passo: 0.27, pala: 0.12 });
    for (const y of [1.9, 2.2]) { P(aroSem(rC(y) + 0.008, 0.045), 'metal', { p: [0, y, 0] }); P(new THREE.BoxGeometry(0.06, 0.05, 0.05), 'metal', { p: [-rC(y) - 0.02, y, 0] }); }
    // botoeira a 1,1 m, também para a faixa
    P(new THREE.BoxGeometry(0.075, 0.21, 0.12), 'amarelo', { p: [-rC(1.1) - 0.037, 1.1, 0] });
    P(new THREE.PlaneGeometry(0.115, 0.2), 'botoeira', { p: [-rC(1.1) - 0.076, 1.1, 0], r: [0, -Math.PI / 2, 0] });
    P(new THREE.CylinderGeometry(0.02, 0.02, 0.016, 8), 'cabo', { p: [-rC(1.1) - 0.082, 1.09, 0], r: [0, 0, Math.PI / 2] });
    P(aroSem(rC(1.1) + 0.006, 0.04), 'metal', { p: [0, 1.1, 0] });
    // braçadeiras de plástico, o rolo de cabo no alto, o cabo frouxo do braço e o fio cortado na ponta
    for (const y of [1.55, 3.55, 3.75]) P(aroSem(rC(y) + 0.005, 0.014), 'cabo', { p: [0, y, 0] });
    P(new THREE.TorusGeometry(0.12, 0.009, 3, 12), 'cabo', { p: [0.05, 3.66, 0.11], r: [0.25, 0.5, 0.15] });
    P(new THREE.TorusGeometry(0.1, 0.008, 3, 10), 'cabo', { p: [0.07, 3.62, 0.12], r: [0.1, 0.7, -0.2] });
    P(caboSem([[2.18, 4.17, 0.05], [1.7, 3.98, 0.07], [1.0, 3.93, 0.08], [0.4, 3.98, 0.09], [0.06, 3.8, 0.09]], 12), 'cabo');
    P(caboSem([[0.02, 3.42, 0.17], [0.02, 3.56, 0.1], [0.0, 3.74, 0.09]], 4), 'cabo');
    P(caboSem([[2.5, 4.2, 0.02], [2.6, 3.95, 0.05], [2.57, 3.62, 0.02], [2.62, 3.42, 0.06]], 6), 'cabo');
    if (!caido) {
      P(colunaSem([[0, 0.2], [0.04, 0.2], [0.08, 0.15], [0.1, 0.1], [0.11, 0]], 10), 'concreto');
      return mergeGeometries(L, false);
    }
    // caído: deita tudo para -x com o braço no chão (para -z) e as lentes para cima
    const deitado = mergeGeometries(L, false);
    deitado.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0.08, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)));
    // o que ficou de pé: o colar e o toco oco, quebrado
    const toco = colunaSem([[0, 0.085], [0.3, 0.084]], 10, false);
    const pos = toco.attributes.position, s = sorteio(97);
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0.2) pos.setY(i, 0.24 + s() * 0.12);
    toco.computeVertexNormals();
    return mergeGeometries([deitado, pecaSem(toco, 'poste'), pecaSem(colunaSem([[0, 0.2], [0.04, 0.2], [0.08, 0.15], [0.1, 0.1], [0.11, 0]], 10), 'concreto')], false);
  })());
}

export function semaforo(m, x, z, giro = 0, { caido = false } = {}) {
  const g = new THREE.Group();
  const corpo = new THREE.Mesh(geoSemaforo(caido), matSemaforo());
  corpo.castShadow = corpo.receiveShadow = true;
  g.add(corpo);
  colocar(m, g, x, z, giro);
  if (!caido) m.circulo(x, z, 0.16);
  return g;
}

// --- carros: sedã, hatch, táxi amarelo do Rio e o antigo dos anos 70/80 ------------------------------------------
// Carroceria e estufa (a parte dos vidros) extrudadas do perfil de lado, com chanfro redondo, caixa de roda recortada
// e a estufa afinando para cima. Tudo numa malha e num material só, com um atlas de canvas 1024×512 em cache por tipo
// e cor: lado (portas, maçanetas, janelas com reflexo, frisos, poeira, ferrugem e riscos), cima, frente (faróis,
// grade, placa inventada, para-brisa), trás, para-brisa trincado, roda (pneu e calota) e retalhos de cor lisa.
// Estados do abandono: normal, batido (frente amassada, roda solta, dois pneus murchos, para-brisa trincado), aberto
// (porta do motorista aberta) e vidro (para-brisa trincado e uma janela estilhaçada); fora do batido, um em cada
// três tem um pneu murcho. Sem sangue: a ferrugem é marrom e em pontos, nunca escorrida.
const CARROS = {
  seda: {
    comp: 4.3, larg: 1.74, cabLarg: 1.58, afina: 0.17, eixos: [1.38, -1.24], suave: 0.25, cinta: 0.94,
    cima: [[2.1, 0.36], [2.14, 0.52], [2.12, 0.68], [2.02, 0.8], [1.62, 0.88], [1.1, 0.93], [-1.45, 0.95], [-1.62, 0.97], [-1.98, 0.95], [-2.1, 0.86], [-2.12, 0.62], [-2.08, 0.38]],
    cabine: [[-1.54, 0.9], [-0.72, 1.37], [0.32, 1.37], [1.16, 0.88]],
    portas: { frente: 0.94, meio: -0.12, tras: -1.02, trasBaixo: -0.76 }, janelaTras: -1.04, quarto: null,
  },
  hatch: {
    comp: 3.85, larg: 1.7, cabLarg: 1.56, afina: 0.16, eixos: [1.24, -1.2], suave: 0.25, cinta: 0.96,
    cima: [[1.86, 0.36], [1.9, 0.52], [1.88, 0.68], [1.78, 0.8], [1.4, 0.88], [0.95, 0.94], [-1.6, 0.98], [-1.78, 0.97], [-1.86, 0.82], [-1.88, 0.6], [-1.84, 0.38]],
    cabine: [[-1.8, 0.9], [-1.4, 1.36], [0.2, 1.39], [1.0, 0.9]],
    portas: { frente: 0.8, meio: -0.22, tras: -1.0, trasBaixo: -0.74 }, janelaTras: -1.02, quarto: [-1.08, -1.42],
  },
  antigo: {
    comp: 4.2, larg: 1.78, cabLarg: 1.66, afina: 0.1, eixos: [1.3, -1.26], suave: 0.15, cinta: 0.9,
    cima: [[2.06, 0.38], [2.08, 0.56], [2.07, 0.8], [1.98, 0.85], [0.75, 0.88], [0.55, 0.9], [-1.2, 0.91], [-1.32, 0.93], [-2.0, 0.91], [-2.07, 0.84], [-2.08, 0.56], [-2.05, 0.38]],
    cabine: [[-1.4, 0.88], [-1.0, 1.33], [0.08, 1.34], [0.62, 0.87]],
    portas: { frente: 0.7, meio: -0.3, tras: -1.18, trasBaixo: -0.8 }, janelaTras: -1.14, quarto: null,
  },
};
const COR_TAXI = 0xe6c41e, AZUL_TAXI = '#1f3f95';
const R_ARCO = 0.43, Y_RODA = 0.31, R_RODA = 0.31, Z0 = 0.95;
const AT_W = 1024, AT_H = 512;
const REG = {
  lado: [0, 0, 1024, 256], cima: [0, 256, 1024, 96], frente: [0, 352, 256, 160], tras: [256, 352, 256, 160], quebrada: [512, 352, 256, 160],
  roda: [768, 352, 112, 112], banda: [880, 352, 24, 112], vao: [904, 432, 120, 40], estilhaco: [904, 472, 120, 40], luminoso: [768, 464, 136, 48],
};
const RETALHO = { preto: [904, 352], cromo: [944, 352], borracha: [984, 352], interior: [904, 392], branco: [944, 392], lata: [984, 392] };   // 40×40
const limitar = (v) => Math.min(1, Math.max(0, v));
const mapa = (R, px, py) => [(R[0] + 0.5 + limitar(px) * (R[2] - 1)) / AT_W, 1 - (R[1] + 0.5 + limitar(py) * (R[3] - 1)) / AT_H];
const retalho = (nome) => { const [x, y] = RETALHO[nome]; return [(x + 20) / AT_W, 1 - (y + 20) / AT_H]; };

// polígonos do perfil
function chaikin(pts, corte = 0.25, voltas = 1) {   // arredonda os cantos de uma linha aberta (as pontas ficam)
  let p = pts;
  for (let v = 0; v < voltas; v++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] + (b[0] - a[0]) * corte, a[1] + (b[1] - a[1]) * corte], [a[0] + (b[0] - a[0]) * (1 - corte), a[1] + (b[1] - a[1]) * (1 - corte)]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
function encolher(pts, d) {   // polígono convexo recuado d para dentro
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  const s = area > 0 ? 1 : -1;
  const linhas = pts.map((p, i) => { const q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1; return [p[0] - dy / L * s * d, p[1] + dx / L * s * d, dx, dy]; });
  return pts.map((_, i) => {
    const a = linhas[(i - 1 + n) % n], b = linhas[i];
    const den = a[2] * b[3] - a[3] * b[2];
    if (Math.abs(den) < 1e-9) return [b[0], b[1]];
    const t = ((b[0] - a[0]) * b[3] - (b[1] - a[1]) * b[2]) / den;
    return [a[0] + a[2] * t, a[1] + a[3] * t];
  });
}
function cortarX(pts, x0, lado) {   // lado 1: fica o que tem x >= x0; -1: x <= x0
  const dentro = (p) => (p[0] - x0) * lado >= 0, saida = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    if (dentro(p)) saida.push(p);
    if (dentro(p) !== dentro(q)) { const t = (x0 - p[0]) / (q[0] - p[0]); saida.push([x0, p[1] + (q[1] - p[1]) * t]); }
  });
  return saida;
}
function perfilCarro(tipo) {
  const k = `carro-perfil-${tipo}`;
  if (GEO.has(k)) return GEO.get(k);
  const D = CARROS[tipo];
  const t0 = Math.asin((0.36 - Y_RODA) / R_ARCO);
  const arco = (cx) => Array.from({ length: 7 }, (_, i) => { const t = Math.PI - t0 - (Math.PI - 2 * t0) * i / 6; return [cx + R_ARCO * Math.cos(t), Y_RODA + R_ARCO * Math.sin(t)]; });
  const corpo = [...chaikin(D.cima, D.suave), ...arco(D.eixos[1]), ...arco(D.eixos[0])];
  const cab = chaikin(D.cabine, 0.22, 2);
  const ys = cab.map((p) => p[1]);
  const yb = Math.min(...ys), yt = Math.max(...ys) + 0.035;
  // borda de cima da moldura das janelas, de trás para a frente (para a porta e as costuras)
  const sup = encolher(cab, 0.012).filter(([, y]) => y > D.cinta + 0.01).sort((a, b) => a[0] - b[0]);
  const topo = (x) => {
    for (let i = 0; i < sup.length - 1; i++) { const [x0, y0] = sup[i], [x1, y1] = sup[i + 1]; if (x >= x0 && x <= x1) return y0 + (y1 - y0) * (x - x0) / ((x1 - x0) || 1); }
    return D.cinta;
  };
  const P = {
    D, corpo, cab, yb, yt, sup, topo, X0: D.comp / 2 + 0.07, xA: sup[sup.length - 1][0] + 0.02,
    moldura: encolher(cab, 0.022), janela: encolher(cab, 0.045),
    zc: (y) => D.cabLarg / 2 * (1 - D.afina * limitar((y - yb) / (yt - yb))),   // meia largura da estufa na altura y
  };
  GEO.set(k, P);
  return P;
}

// --- o atlas do carro ---
const rgbCarro = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
function tinta(c, f = 1, a = 1, branco = 0) {   // f escurece, branco clareia, a é a transparência
  const [r, g, b] = rgbCarro(c).map((v) => Math.round(Math.min(255, v * f + (255 - v * f) * branco)));
  return `rgba(${r},${g},${b},${a})`;
}
const hashTexto = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h | 0; };
function regiao(R, X0) {   // mede em metros dentro de um retângulo do atlas
  const [rx, ry, rw, rh] = R;
  return {
    X: (x) => rx + (x + X0) / (2 * X0) * rw,               // comprimento (lado e cima)
    Y: (y) => ry + (1.5 - y) / 1.3 * rh,                   // altura (lado, frente e trás)
    Zc: (z) => ry + (z + Z0) / (2 * Z0) * rh,              // largura no cima
    Uf: (z) => rx + (Z0 - z) / (2 * Z0) * rw,              // largura na frente (olhando de fora)
    Ut: (z) => rx + (z + Z0) / (2 * Z0) * rw,              // largura atrás
    sx: rw / (2 * X0), sy: rh / 1.3, sz: rw / (2 * Z0),
  };
}
function recortar(g, R, fazer) { g.save(); g.beginPath(); g.rect(R[0], R[1], R[2], R[3]); g.clip(); fazer(); g.restore(); }
function caminho(g, pts, fx, fy) { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(fx(a), fy(b)) : g.moveTo(fx(a), fy(b)))); g.closePath(); }
// vidro escuro com o céu e a rua refletidos (dentro do caminho atual)
function vidroCarro(g, x0, y0, x1, y1, r, ceu = 0.18) {
  g.save(); g.clip();
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, '#3a4855'); gr.addColorStop(0.45, '#161d24'); gr.addColorStop(1, '#090c0f');
  g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  g.fillStyle = `rgba(170,190,210,${ceu})`; g.fillRect(x0, y0, x1 - x0, (y1 - y0) * 0.3);
  // silhueta de prédios refletida
  g.fillStyle = 'rgba(8,10,12,0.5)';
  g.beginPath(); g.moveTo(x0, y0 + (y1 - y0) * 0.45);
  for (let x = x0; x < x1; x += 6 + r() * 10) g.lineTo(x, y0 + (y1 - y0) * (0.18 + r() * 0.25));
  g.lineTo(x1, y1); g.lineTo(x0, y1); g.fill();
  // faixas de brilho inclinadas
  const w = x1 - x0, h = y1 - y0;
  for (let i = 0; i < 2; i++) {
    const c = x0 + w * (0.2 + r() * 0.6), lw = w * (0.04 + r() * 0.08);
    g.fillStyle = `rgba(215,228,240,${0.08 + r() * 0.1})`;
    g.beginPath(); g.moveTo(c, y0); g.lineTo(c + lw, y0); g.lineTo(c + lw - h * 0.7, y1); g.lineTo(c - h * 0.7, y1); g.fill();
  }
  g.restore();
}
function ferrugem(g, x, y, raio, r, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * raio;
    g.fillStyle = ['#4a3420', '#6a4826', '#8a6232', '#5a4024'][Math.floor(r() * 4)];   // marrom alaranjado, longe do vermelho
    g.globalAlpha = 0.5 + r() * 0.5;
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 0.6 + r() * 2.2, 0, 6.28); g.fill();
  }
  g.globalAlpha = 1;
}
function riscos(g, x0, y0, x1, y1, n, r) {
  g.lineWidth = 0.8;
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), L = 20 + r() * 70, a = (r() - 0.5) * 0.5;
    g.strokeStyle = `rgba(235,232,225,${0.2 + r() * 0.25})`;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y + Math.sin(a) * L / 2 + (r() - 0.5) * 4, x + L * Math.cos(a), y + L * Math.sin(a)); g.stroke();
  }
}
function poeira(g, x0, y0, w, h, n, r, a = 0.08) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.6 ? `rgba(196,184,160,${a * r()})` : `rgba(70,62,50,${a * r()})`;
    g.beginPath(); g.arc(x0 + r() * w, y0 + r() * h, 0.6 + r() * 1.6, 0, 6.28); g.fill();
  }
}
function amassado(g, x, y, rx, ry) {   // amassado: a luz de um lado, a sombra do outro
  const a = g.createRadialGradient(x - rx * 0.3, y - ry * 0.3, 1, x, y, rx);
  a.addColorStop(0, 'rgba(255,255,255,0.18)'); a.addColorStop(0.5, 'rgba(0,0,0,0.12)'); a.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = a; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.28); g.fill();
}
function placaCarro(g, cx, cy, w, h) {   // placa genérica no padrão de faixa azul em cima, com letras inventadas
  g.fillStyle = '#1a1a1a'; g.fillRect(cx - w / 2 - 1, cy - h / 2 - 1, w + 2, h + 2);
  g.fillStyle = '#e8e6de'; g.fillRect(cx - w / 2, cy - h / 2, w, h);
  g.fillStyle = AZUL_TAXI; g.fillRect(cx - w / 2, cy - h / 2, w, h * 0.24);
  g.fillStyle = '#1c1c1c'; g.font = `bold ${Math.max(6, Math.round(h * 0.62))}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('RZO2A26', cx, cy + h * 0.12, w * 0.9);
}

function ladoCarro({ g, P, D, cor, taxi, r, antigo }) {
  const R = REG.lado, { X, Y, sx, sy } = regiao(R, P.X0);
  const frente = D.comp / 2, tras = -D.comp / 2, [eF, eT] = D.eixos, { meio: b, tras: t, trasBaixo: tb, frente: f } = D.portas;
  recortar(g, R, () => {
    // pintura: o céu clareia em cima, o chão escurece embaixo
    const gr = g.createLinearGradient(0, Y(1.45), 0, Y(0.3));
    gr.addColorStop(0, tinta(cor, 1, 1, 0.2)); gr.addColorStop(0.4, tinta(cor, 1, 1, 0.08)); gr.addColorStop(0.55, tinta(cor)); gr.addColorStop(1, tinta(cor, 0.55));
    g.fillStyle = gr; g.fillRect(R[0], R[1], R[2], R[3]);
    // vinco do ombro (luz em cima, sombra embaixo) ou o friso cromado do antigo
    if (antigo) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(X(tras + 0.05), Y(0.6), X(frente - 0.05) - X(tras + 0.05), 3);
      g.fillStyle = '#c9ced3'; g.fillRect(X(tras + 0.05), Y(0.62), X(frente - 0.05) - X(tras + 0.05), 3);
    } else {
      const ys = D.cinta - 0.13;
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(X(tras + 0.25), Y(ys), X(frente - 0.3) - X(tras + 0.25), 2);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(X(tras + 0.25), Y(ys) + 2, X(frente - 0.3) - X(tras + 0.25), 4);
      g.fillStyle = 'rgba(16,17,19,0.9)'; g.fillRect(X(eT + 0.48), Y(0.56), X(eF - 0.48) - X(eT + 0.48), Y(0.52) - Y(0.56));   // friso de borracha
    }
    // soleira escura
    g.fillStyle = antigo ? tinta(cor, 0.45) : 'rgba(22,23,25,0.88)'; g.fillRect(R[0], Y(0.42), R[2], Y(0.25) - Y(0.42));
    // faixa azul do táxi do Rio, na cintura
    if (taxi) {
      g.fillStyle = AZUL_TAXI; g.fillRect(X(tras + 0.14), Y(D.cinta - 0.03), X(frente - 0.2) - X(tras + 0.14), Y(D.cinta - 0.12) - Y(D.cinta - 0.03));
      g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(X(tras + 0.14), Y(D.cinta - 0.03), X(frente - 0.2) - X(tras + 0.14), 1.5);
    }
    // moldura e vidros das janelas, colunas
    caminho(g, P.cab, X, Y); g.fillStyle = tinta(cor, 1, 1, 0.12); g.fill();
    caminho(g, P.moldura, X, Y); g.fillStyle = antigo ? '#a4aaaf' : '#101113'; g.fill();
    if (antigo) { caminho(g, encolher(P.cab, 0.03), X, Y); g.fillStyle = '#121315'; g.fill(); }
    const pintarColuna = (poly) => { caminho(g, poly, X, Y); g.fillStyle = tinta(cor, 1, 1, 0.1); g.fill(); };
    const atrasDe = D.quarto ? D.quarto[1] : D.janelaTras;
    pintarColuna(cortarX(P.moldura, atrasDe - 0.035, -1));
    if (antigo) pintarColuna(cortarX(cortarX(P.moldura, b - 0.045, 1), b + 0.045, -1));
    const vidros = [cortarX(P.janela, b + 0.045, 1), cortarX(cortarX(P.janela, b - 0.045, -1), D.janelaTras, 1)];
    if (D.quarto) vidros.push(cortarX(cortarX(P.janela, D.quarto[0], -1), D.quarto[1], 1));
    vidros.forEach((v) => {
      if (v.length < 3) return;
      const xs = v.map((p) => X(p[0])), ys = v.map((p) => Y(p[1]));
      caminho(g, v, X, Y);
      vidroCarro(g, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), r);
      // encosto de cabeça atrás do vidro
      const cx = (Math.min(...xs) * 0.35 + Math.max(...xs) * 0.65), cy = Y(D.cinta + 0.17);
      g.fillStyle = 'rgba(40,40,42,0.45)'; g.beginPath(); g.ellipse(cx, cy, 0.09 * sx, 0.08 * sy, 0, 0, 6.28); g.fill();
    });
    // costuras das portas (sombra com um fio de luz) e a soleira das portas
    const costura = (pts) => {
      g.lineJoin = 'round';
      g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x) + 1, Y(y) + 1) : g.moveTo(X(x) + 1, Y(y) + 1))); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.65)'; g.lineWidth = 1.6; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke();
    };
    costura([[P.xA, D.cinta], [f, D.cinta], [f, 0.4], [tb, 0.4], [tb, 0.68], [t, D.cinta], [t, P.topo(t)]]);
    costura([[b, 0.4], [b, P.topo(b)]]);
    // maçanetas
    [[b + 0.12, b + 0.28], [t + 0.08, t + 0.23]].forEach(([x0, x1]) => {
      const y = Y(D.cinta - 0.09), h = 0.035 * sy;
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.ellipse((X(x0) + X(x1)) / 2, y + 1, (X(x1) - X(x0)) / 2 + 2, h, 0, 0, 6.28); g.fill();
      g.fillStyle = antigo ? '#cdd2d6' : tinta(cor, 1, 1, 0.15); g.fillRect(X(x0), y - h / 2, X(x1) - X(x0), h);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(X(x0), y - h / 2, X(x1) - X(x0), 1);
    });
    // tampa do tanque
    if (!antigo) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(X(eT + 0.02), Y(D.cinta - 0.12), 0.07 * sx, 0.06 * sy, 0, 0, 6.28); g.stroke(); }
    // farol e lanterna dobrando a quina, pisca lateral
    const vidroFarol = g.createLinearGradient(0, Y(0.8), 0, Y(0.66));
    vidroFarol.addColorStop(0, '#d8e0e6'); vidroFarol.addColorStop(1, '#7a8690');
    g.fillStyle = vidroFarol; g.fillRect(X(frente - (antigo ? 0.06 : 0.3)), Y(antigo ? 0.76 : 0.79), X(frente + 0.06) - X(frente - (antigo ? 0.06 : 0.3)), Y(0.66) - Y(antigo ? 0.76 : 0.79));
    g.fillStyle = '#d8902a'; g.fillRect(X(eF + 0.5), Y(0.79), 0.07 * sx, 0.03 * sy);
    const lt = D === CARROS.hatch ? [0.12, 0.66, 0.97] : antigo ? [0.08, 0.66, 0.77] : [0.24, 0.72, 0.86];
    const lg = g.createLinearGradient(0, Y(lt[2]), 0, Y(lt[1]));
    lg.addColorStop(0, '#c42a20'); lg.addColorStop(1, '#6a0e0c');
    g.fillStyle = lg; g.fillRect(X(tras - 0.06), Y(lt[2]), X(tras + lt[0]) - X(tras - 0.06), Y(lt[1]) - Y(lt[2]));
    // caixa de roda: sombra na boca e ferrugem na borda
    D.eixos.forEach((e) => {
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 5;
      g.beginPath(); g.ellipse(X(e), Y(Y_RODA), (R_ARCO + 0.015) * sx, (R_ARCO + 0.015) * sy, 0, Math.PI, 2 * Math.PI); g.stroke();
      const n = antigo ? 9 : 3;
      for (let i = 0; i < n; i++) { const a = Math.PI + 0.25 + r() * (Math.PI - 0.5); ferrugem(g, X(e) + Math.cos(a) * (R_ARCO + 0.04) * sx, Y(Y_RODA) + Math.sin(a) * (R_ARCO + 0.04) * sy, 6, r, 8); }
    });
    // abandono: poeira subindo de baixo, barro atrás das rodas, escorrido de chuva, ferrugem, riscos e amassados
    const pd = g.createLinearGradient(0, Y(0.8), 0, Y(0.3));
    pd.addColorStop(0, 'rgba(118,104,84,0)'); pd.addColorStop(1, 'rgba(118,104,84,0.45)');
    g.fillStyle = pd; g.fillRect(R[0], Y(0.8), R[2], Y(0.25) - Y(0.8));
    D.eixos.forEach((e) => { for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(88,76,60,${0.12 + r() * 0.2})`; g.beginPath(); g.ellipse(X(e - 0.45 - r() * 0.4), Y(0.36 + r() * 0.26), 2 + r() * 7, 1 + r() * 3, 0, 0, 6.28); g.fill(); } });
    for (let i = 0; i < 14; i++) { const x = X(tras + 0.3 + r() * (D.comp - 0.6)); g.fillStyle = `rgba(105,96,80,${0.08 + r() * 0.12})`; g.fillRect(x, Y(D.cinta - 0.02), 1 + r() * 1.5, (0.1 + r() * 0.3) * sy); }
    poeira(g, R[0], R[1], R[2], R[3], 900, r);
    const nf = antigo ? 26 : 8;
    for (let i = 0; i < nf; i++) {
      const lugar = r();
      const x = lugar < 0.5 ? X(tras + 0.1 + r() * (D.comp - 0.2)) : X(r() < 0.5 ? f - 0.02 : tb + 0.02);
      const y = lugar < 0.5 ? Y(0.38 + r() * 0.1) : Y(0.4 + r() * 0.2);
      ferrugem(g, x, y, 4 + r() * 8, r, 10 + Math.floor(r() * 10));
    }
    riscos(g, X(tras + 0.3), Y(0.9), X(frente - 0.3), Y(0.48), antigo ? 6 : 3, r);
    for (let i = 0; i < (antigo ? 3 : 1); i++) amassado(g, X(t + r() * (f - t)), Y(0.55 + r() * 0.25), 10 + r() * 14, 6 + r() * 7);
    if (antigo) {   // pintura queimada de sol e massa plástica aparecendo
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,250,240,${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(R[0] + r() * R[2], Y(0.5 + r() * 0.5), 10 + r() * 40, 4 + r() * 12, 0, 0, 6.28); g.fill(); }
      for (let i = 0; i < 5; i++) { g.fillStyle = '#8a8a82'; g.beginPath(); g.ellipse(X(tras + 0.4 + r() * (D.comp - 0.8)), Y(0.48 + r() * 0.35), 3 + r() * 7, 2 + r() * 4, r() * 3, 0, 6.28); g.fill(); }
    }
  });
}

function cimaCarro({ g, P, D, cor, r, antigo }) {
  const R = REG.cima, { X, Zc } = regiao(R, P.X0);
  const frente = D.comp / 2, tras = -D.comp / 2, cabF = D.cabine[D.cabine.length - 1][0], cabT = D.cabine[0][0];
  recortar(g, R, () => {
    g.fillStyle = tinta(cor, 1, 1, 0.14); g.fillRect(R[0], R[1], R[2], R[3]);
    // grelha do limpador na base do para-brisa
    g.fillStyle = '#121314'; g.fillRect(X(cabF - 0.02), Zc(-0.72), X(cabF + 0.1) - X(cabF - 0.02), Zc(0.72) - Zc(-0.72));
    // costuras do capô e do porta-malas, vincos do capô
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.4;
    g.strokeRect(X(cabF + 0.14), Zc(-0.72), X(frente - 0.08) - X(cabF + 0.14), Zc(0.72) - Zc(-0.72));
    if (D !== CARROS.hatch) g.strokeRect(X(tras + 0.08), Zc(-0.7), X(cabT - 0.1) - X(tras + 0.08), Zc(0.7) - Zc(-0.7));
    if (!antigo) { g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1; [-0.32, 0.32].forEach((z) => { g.beginPath(); g.moveTo(X(cabF + 0.2), Zc(z)); g.lineTo(X(frente - 0.25), Zc(z * 0.8)); g.stroke(); }); }
    // muita poeira por cima, folhas de amendoeira caídas no capô e no teto
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(160,150,128,${0.05 + r() * 0.12})`; g.beginPath(); g.ellipse(R[0] + r() * R[2], R[1] + r() * R[3], 3 + r() * 16, 2 + r() * 8, r() * 3, 0, 6.28); g.fill(); }
    poeira(g, R[0], R[1], R[2], R[3], 600, r, 0.12);
    for (let i = 0; i < 30; i++) {
      const x = r() < 0.5 ? X(cabF + 0.05 + r() * 0.3) : X(cabT + r() * (cabF - cabT));
      g.fillStyle = ['#7a3a1e', '#9a5226', '#6a6a2a', '#4a3020', '#8a6a2a'][Math.floor(r() * 5)];
      g.beginPath(); g.ellipse(x, Zc(-0.7 + r() * 1.4), 2 + r() * 2.5, 1 + r() * 1.2, r() * 3, 0, 6.28); g.fill();
    }
    for (let i = 0; i < (antigo ? 14 : 4); i++) ferrugem(g, X(tras + r() * D.comp), Zc(-0.85 + r() * 1.7), 4 + r() * 6, r);
    riscos(g, R[0] + 20, R[1] + 5, R[0] + R[2] - 60, R[1] + R[3] - 5, 3, r);
  });
}

// frente e trás: s é o lado (+1 ou -1), mesmo desenho espelhado
function frenteCarro({ g, P, D, cor, r, antigo }, R) {
  const { Uf: U, Y, sz, sy } = regiao(R, P.X0);
  const poli = (pts) => caminho(g, pts, U, Y);
  recortar(g, R, () => {
    const gr = g.createLinearGradient(0, Y(1.45), 0, Y(0.3));
    gr.addColorStop(0, tinta(cor, 1, 1, 0.18)); gr.addColorStop(0.5, tinta(cor, 1, 1, 0.05)); gr.addColorStop(1, tinta(cor, 0.6));
    g.fillStyle = gr; g.fillRect(R[0], R[1], R[2], R[3]);
    // para-brisa: moldura escura, vidro com o céu, limpadores, retrovisor e o selo
    const yb = D.cinta + 0.03, ytop = P.yt - 0.07;
    g.fillStyle = antigo ? '#a4aaaf' : '#0f1012'; g.fillRect(R[0], Y(ytop + 0.035), R[2], Y(D.cinta - 0.01) - Y(ytop + 0.035));
    const vid = [[P.zc(yb) - 0.07, yb], [P.zc(ytop) - 0.07, ytop], [-(P.zc(ytop) - 0.07), ytop], [-(P.zc(yb) - 0.07), yb]];
    poli(vid); vidroCarro(g, U(0.9), Y(ytop), U(-0.9), Y(yb), r, 0.3);
    g.strokeStyle = '#0c0c0d'; g.lineWidth = 2;
    [[-0.05, 0.5], [-0.62, -0.08]].forEach(([z0, z1]) => { g.beginPath(); g.moveTo(U(z0), Y(yb + 0.02)); g.lineTo(U(z1), Y(yb + 0.08)); g.stroke(); });
    g.fillStyle = '#121314'; g.fillRect(U(0.09), Y(ytop - 0.03), U(-0.09) - U(0.09), 0.05 * sy);
    g.fillStyle = 'rgba(216,210,192,0.55)'; g.fillRect(U(-0.5), Y(ytop - 0.04), 0.09 * sz, 0.06 * sy);
    g.fillStyle = 'rgba(150,140,120,0.22)'; g.fillRect(U(0.9), Y(yb + 0.06), U(-0.9) - U(0.9), Y(yb) - Y(yb + 0.06));
    // capô: borda
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(R[0], Y(0.81), R[2], 1.5);
    if (antigo) {
      // grade larga cromada com os faróis retangulares nas pontas
      g.fillStyle = '#c4c9ce'; g.fillRect(U(0.84), Y(0.79), U(-0.84) - U(0.84), Y(0.59) - Y(0.79));
      g.fillStyle = '#0e0f10'; g.fillRect(U(0.8), Y(0.77), U(-0.8) - U(0.8), Y(0.61) - Y(0.77));
      g.fillStyle = '#9aa0a5'; for (let y = 0.63; y < 0.76; y += 0.03) g.fillRect(U(0.52), Y(y), U(-0.52) - U(0.52), 1.5);
      [1, -1].forEach((s) => {
        g.fillStyle = '#c4c9ce'; g.fillRect(Math.min(U(s * 0.56), U(s * 0.8)), Y(0.77), Math.abs(U(s * 0.8) - U(s * 0.56)), Y(0.61) - Y(0.77));
        const f = g.createRadialGradient(U(s * 0.68), Y(0.69), 1, U(s * 0.68), Y(0.69), 0.1 * sz);
        f.addColorStop(0, '#f0f2ea'); f.addColorStop(0.6, '#a8b0b4'); f.addColorStop(1, '#5a6066');
        g.fillStyle = f; g.fillRect(Math.min(U(s * 0.58), U(s * 0.78)), Y(0.755), Math.abs(U(s * 0.78) - U(s * 0.58)), Y(0.625) - Y(0.755));
        g.fillStyle = '#d8902a'; g.fillRect(Math.min(U(s * 0.44), U(s * 0.53)), Y(0.66), Math.abs(U(s * 0.53) - U(s * 0.44)), Y(0.62) - Y(0.66));
      });
      placaCarro(g, U(0), Y(0.385), 0.4 * sz, 0.13 * sy);
    } else {
      // grade, faróis puxados para o lado, para-choque com a tomada de ar, a placa e os de neblina
      poli([[-0.34, 0.64], [0.34, 0.64], [0.32, 0.76], [-0.32, 0.76]]); g.fillStyle = '#0e0f10'; g.fill();
      g.fillStyle = tinta(cor, 1, 1, 0.2); g.fillRect(U(0.3), Y(0.71), U(-0.3) - U(0.3), 2);
      [1, -1].forEach((s) => {
        const pts = [[s * 0.37, 0.64], [s * 0.8, 0.66], [s * 0.86, 0.77], [s * 0.5, 0.79], [s * 0.36, 0.74]];
        poli(pts); const fg = g.createLinearGradient(0, Y(0.79), 0, Y(0.64)); fg.addColorStop(0, '#dfe6ea'); fg.addColorStop(1, '#7c8892'); g.fillStyle = fg; g.fill();
        g.strokeStyle = '#1a1b1d'; g.lineWidth = 1.5; g.stroke();
        [[0.63, 0.06], [0.47, 0.04]].forEach(([z, rr]) => {
          const c = g.createRadialGradient(U(s * z), Y(0.715), 0.5, U(s * z), Y(0.715), rr * sz);
          c.addColorStop(0, '#ffffff'); c.addColorStop(0.5, '#b0b8be'); c.addColorStop(1, '#4a5258');
          g.fillStyle = c; g.beginPath(); g.arc(U(s * z), Y(0.715), rr * sz, 0, 6.28); g.fill();
        });
        g.fillStyle = '#d8902a'; g.fillRect(Math.min(U(s * 0.78), U(s * 0.84)), Y(0.74), Math.abs(U(s * 0.84) - U(s * 0.78)), Y(0.68) - Y(0.74));
        g.fillStyle = '#121314'; g.beginPath(); g.ellipse(U(s * 0.62), Y(0.44), 0.07 * sz, 0.04 * sy, 0, 0, 6.28); g.fill();
        g.fillStyle = '#c8ccc8'; g.beginPath(); g.arc(U(s * 0.62), Y(0.44), 0.025 * sz, 0, 6.28); g.fill();
      });
      g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(R[0], Y(0.585), R[2], 1.5);
      poli([[-0.5, 0.36], [0.5, 0.36], [0.42, 0.5], [-0.42, 0.5]]); g.fillStyle = '#0d0e0f'; g.fill();
      g.fillStyle = 'rgba(90,92,96,0.5)'; for (let z = -0.42; z < 0.42; z += 0.035) for (let y = 0.38; y < 0.49; y += 0.03) g.fillRect(U(z), Y(y), 1, 1);
      placaCarro(g, U(0), Y(0.475), 0.4 * sz, 0.13 * sy);
    }
    // insetos, poeira e risco
    poeira(g, R[0], Y(0.85), R[2], Y(0.3) - Y(0.85), 260, r, 0.15);
    const pd = g.createLinearGradient(0, Y(0.6), 0, Y(0.3)); pd.addColorStop(0, 'rgba(118,104,84,0)'); pd.addColorStop(1, 'rgba(118,104,84,0.4)');
    g.fillStyle = pd; g.fillRect(R[0], Y(0.6), R[2], Y(0.25) - Y(0.6));
    for (let i = 0; i < (antigo ? 8 : 2); i++) ferrugem(g, R[0] + r() * R[2], Y(0.35 + r() * 0.2), 4 + r() * 5, r);
    riscos(g, R[0], Y(0.8), R[0] + R[2] - 40, Y(0.4), 2, r);
  });
}
function trinca(g, R, P, D, r) {   // para-brisa trincado: estrela de impacto e anéis
  const { Uf: U, Y, sz, sy } = regiao(R, P.X0);
  const yb = D.cinta + 0.03, ytop = P.yt - 0.07;
  recortar(g, R, () => {
    caminho(g, [[P.zc(yb) - 0.07, yb], [P.zc(ytop) - 0.07, ytop], [-(P.zc(ytop) - 0.07), ytop], [-(P.zc(yb) - 0.07), yb]], U, Y);
    g.save(); g.clip();
    const cx = U(-0.28), cy = Y(yb + (ytop - yb) * 0.55);
    g.fillStyle = 'rgba(225,232,236,0.5)'; g.beginPath(); g.arc(cx, cy, 4, 0, 6.28); g.fill();
    g.strokeStyle = 'rgba(220,228,234,0.75)'; g.lineWidth = 0.9;
    for (let i = 0; i < 14; i++) {
      let a = i / 14 * 6.28 + r() * 0.3, x = cx, y = cy;
      const L = (0.18 + r() * 0.5) * sz;
      g.beginPath(); g.moveTo(x, y);
      for (let d = 0; d < L; d += 6) { a += (r() - 0.5) * 0.35; x += Math.cos(a) * 6; y += Math.sin(a) * 6 * (sy / sz); g.lineTo(x, y); }
      g.stroke();
    }
    [0.05, 0.1, 0.17].forEach((rr) => {
      g.beginPath();
      for (let a = 0; a <= 6.3; a += 0.4) { const k = rr * sz * (0.85 + r() * 0.3); a ? g.lineTo(cx + Math.cos(a) * k, cy + Math.sin(a) * k * (sy / sz)) : g.moveTo(cx + k, cy); }
      g.stroke();
    });
    g.restore();
  });
}
function trasCarro({ g, P, D, cor, r, antigo }) {
  const R = REG.tras, { Ut: U, Y, sz, sy } = regiao(R, P.X0);
  const poli = (pts) => caminho(g, pts, U, Y);
  const hatch = D === CARROS.hatch;
  recortar(g, R, () => {
    const gr = g.createLinearGradient(0, Y(1.45), 0, Y(0.3));
    gr.addColorStop(0, tinta(cor, 1, 1, 0.16)); gr.addColorStop(0.5, tinta(cor, 1, 1, 0.04)); gr.addColorStop(1, tinta(cor, 0.6));
    g.fillStyle = gr; g.fillRect(R[0], R[1], R[2], R[3]);
    // vidro de trás com o desembaçador e a luz de freio alta
    const yb = (hatch ? D.cinta + 0.05 : D.cinta + 0.04), ytop = P.yt - 0.07;
    g.fillStyle = antigo ? '#a4aaaf' : '#0f1012'; g.fillRect(R[0], Y(ytop + 0.035), R[2], Y(yb - 0.03) - Y(ytop + 0.035));
    poli([[P.zc(yb) - 0.08, yb], [P.zc(ytop) - 0.08, ytop], [-(P.zc(ytop) - 0.08), ytop], [-(P.zc(yb) - 0.08), yb]]);
    vidroCarro(g, U(-0.9), Y(ytop), U(0.9), Y(yb), r, 0.24);
    if (!antigo) {
      g.fillStyle = 'rgba(150,96,64,0.16)'; for (let y = yb + 0.06; y < ytop - 0.04; y += 0.06) g.fillRect(U(-0.5), Y(y), U(0.5) - U(-0.5), 1);
      g.fillStyle = '#8a1410'; g.fillRect(U(-0.12), Y(ytop - 0.01), U(0.12) - U(-0.12), 0.025 * sy);
    }
    if (hatch) { g.strokeStyle = '#0c0c0d'; g.lineWidth = 2; g.beginPath(); g.moveTo(U(0), Y(yb + 0.03)); g.lineTo(U(-0.42), Y(yb + 0.14)); g.stroke(); }
    // costuras da tampa
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 1.4;
    if (hatch) g.strokeRect(U(-0.64), Y(ytop + 0.03), U(0.64) - U(-0.64), Y(0.58) - Y(ytop + 0.03));
    else g.strokeRect(U(-0.68), Y(D.cinta + 0.02), U(0.68) - U(-0.68), Y(0.6) - Y(D.cinta + 0.02));
    // lanternas
    const lanterna = (pts) => {
      poli(pts); const lg = g.createLinearGradient(0, Y(1), 0, Y(0.6)); lg.addColorStop(0, '#d03024'); lg.addColorStop(1, '#6a0e0c'); g.fillStyle = lg; g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(255,190,180,0.18)'; for (let y = 0.6; y < 1.0; y += 0.025) g.fillRect(R[0], Y(y), R[2], 1); g.restore();
      g.strokeStyle = antigo ? '#c4c9ce' : '#1a0a0a'; g.lineWidth = antigo ? 2 : 1.4; poli(pts); g.stroke();
    };
    [1, -1].forEach((s) => {
      const q = (a, b2, y0, y1, c) => { g.fillStyle = c; g.fillRect(Math.min(U(s * a), U(s * b2)), Y(y1), Math.abs(U(s * b2) - U(s * a)), Y(y0) - Y(y1)); };
      if (hatch) { lanterna([[s * 0.66, 0.66], [s * 0.84, 0.66], [s * 0.86, 1.0], [s * 0.7, 1.0]]); q(0.69, 0.84, 0.68, 0.74, '#e8e4dc'); q(0.7, 0.85, 0.9, 0.97, '#d07a22'); }
      else if (antigo) { lanterna([[s * 0.26, 0.66], [s * 0.84, 0.66], [s * 0.84, 0.78], [s * 0.26, 0.78]]); q(0.66, 0.82, 0.68, 0.76, '#d07a22'); q(0.28, 0.36, 0.68, 0.76, '#e8e4dc'); }
      else { lanterna([[s * 0.44, 0.72], [s * 0.84, 0.72], [s * 0.87, 0.87], [s * 0.46, 0.88]]); q(0.46, 0.55, 0.74, 0.86, '#e8e4dc'); q(0.76, 0.85, 0.73, 0.79, '#d07a22'); }
      if (!antigo) { g.fillStyle = '#8a1410'; g.fillRect(Math.min(U(s * 0.68), U(s * 0.78)), Y(0.48), Math.abs(U(s * 0.78) - U(s * 0.68)), 0.025 * sy); }
    });
    // placa no meio da tampa, para-choque e escapamento
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(U(-0.24), Y(0.76), U(0.24) - U(-0.24), Y(0.6) - Y(0.76));
    placaCarro(g, U(0), Y(0.68), 0.4 * sz, 0.13 * sy);
    if (!antigo) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(R[0], Y(0.585), R[2], 1.5); g.fillStyle = '#121314'; g.fillRect(R[0], Y(0.38), R[2], Y(0.3) - Y(0.38)); }
    g.fillStyle = '#050505'; g.beginPath(); g.ellipse(U(-0.55), Y(0.34), 0.045 * sz, 0.03 * sy, 0, 0, 6.28); g.fill();
    poeira(g, R[0], R[1], R[2], R[3], 280, r, 0.14);
    const pd = g.createLinearGradient(0, Y(0.7), 0, Y(0.3)); pd.addColorStop(0, 'rgba(118,104,84,0)'); pd.addColorStop(1, 'rgba(118,104,84,0.45)');
    g.fillStyle = pd; g.fillRect(R[0], Y(0.7), R[2], Y(0.25) - Y(0.7));
    g.fillStyle = 'rgba(150,140,120,0.25)'; g.fillRect(U(-0.9), Y(ytop), U(0.9) - U(-0.9), Y(yb) - Y(ytop));   // vidro de trás empoeirado
    for (let i = 0; i < (antigo ? 8 : 2); i++) ferrugem(g, R[0] + r() * R[2], Y(0.36 + r() * 0.3), 4 + r() * 6, r);
    riscos(g, R[0], Y(0.9), R[0] + R[2] - 40, Y(0.45), 2, r);
  });
}
function pecasCarro({ g, cor, r, antigo }) {
  // roda: pneu, aro e calota (ou o aro de ferro de quem perdeu a calota)
  const [rx, ry, rw] = REG.roda, cx = rx + rw / 2, cy = ry + rw / 2, R = rw / 2 - 1;
  g.fillStyle = '#18181a'; g.fillRect(rx, ry, rw, rw);
  const pn = g.createRadialGradient(cx, cy, R * 0.68, cx, cy, R);
  pn.addColorStop(0, '#2c2c2e'); pn.addColorStop(0.6, '#1e1e20'); pn.addColorStop(1, '#0e0e0f');
  g.fillStyle = pn; g.beginPath(); g.arc(cx, cy, R, 0, 6.28); g.fill();
  const semCalota = !antigo && r() < 0.3;
  if (semCalota) {
    g.fillStyle = '#2e3034'; g.beginPath(); g.arc(cx, cy, R * 0.66, 0, 6.28); g.fill();
    g.fillStyle = '#111214'; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; g.beginPath(); g.ellipse(cx + Math.cos(a) * R * 0.42, cy + Math.sin(a) * R * 0.42, R * 0.1, R * 0.07, a, 0, 6.28); g.fill(); }
    g.fillStyle = '#4a4e54'; g.beginPath(); g.arc(cx, cy, R * 0.16, 0, 6.28); g.fill();
    g.fillStyle = '#6a3a1c'; for (let i = 0; i < 30; i++) { g.globalAlpha = 0.4; g.beginPath(); g.arc(cx + (r() - 0.5) * R * 1.2, cy + (r() - 0.5) * R * 1.2, 1 + r() * 2, 0, 6.28); g.fill(); }
    g.globalAlpha = 1;
  } else {
    const cal = g.createRadialGradient(cx - R * 0.15, cy - R * 0.2, 1, cx, cy, R * 0.66);
    cal.addColorStop(0, antigo ? '#ffffff' : '#e2e6ea'); cal.addColorStop(0.7, antigo ? '#b8bec4' : '#a2a8ae'); cal.addColorStop(1, '#5e6268');
    g.fillStyle = cal; g.beginPath(); g.arc(cx, cy, R * 0.66, 0, 6.28); g.fill();
    if (antigo) { g.strokeStyle = 'rgba(60,64,70,0.6)'; g.lineWidth = 1; [0.5, 0.36, 0.2].forEach((k) => { g.beginPath(); g.arc(cx, cy, R * k, 0, 6.28); g.stroke(); }); }
    else {
      g.fillStyle = '#26282c';
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * 6.28, a2 = a + 0.42;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * R * 0.24, cy + Math.sin(a) * R * 0.24); g.lineTo(cx + Math.cos(a) * R * 0.56, cy + Math.sin(a) * R * 0.56);
        g.lineTo(cx + Math.cos(a2) * R * 0.56, cy + Math.sin(a2) * R * 0.56); g.lineTo(cx + Math.cos(a2) * R * 0.28, cy + Math.sin(a2) * R * 0.28); g.fill();
      }
      g.fillStyle = '#6a6e74'; g.beginPath(); g.arc(cx, cy, R * 0.13, 0, 6.28); g.fill();
    }
    g.strokeStyle = 'rgba(110,88,66,0.45)'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, R * 0.62, 0, 6.28); g.stroke();   // pó de freio
  }
  g.fillStyle = 'rgba(120,108,88,0.3)'; g.beginPath(); g.arc(cx, cy, R, 0.3, 2.8); g.arc(cx, cy, R * 0.7, 2.8, 0.3, true); g.fill();   // barro embaixo
  // banda de rodagem
  const [bx, by, bw, bh] = REG.banda;
  g.fillStyle = '#161617'; g.fillRect(bx, by, bw, bh);
  g.fillStyle = '#060606'; for (let y = by; y < by + bh; y += 7) { g.fillRect(bx + 3, y, bw / 2 - 4, 2); g.fillRect(bx + bw / 2 + 1, y + 3, bw / 2 - 4, 2); }
  // retalhos de cor lisa
  const liso = (nome, c) => { const [x, y] = RETALHO[nome]; g.fillStyle = c; g.fillRect(x, y, 40, 40); };
  liso('preto', '#141518'); liso('borracha', '#0d0d0e'); liso('interior', '#2a2622'); liso('branco', '#e8e4d6'); liso('lata', tinta(cor));
  const [cx2, cy2] = RETALHO.cromo, cr = g.createLinearGradient(0, cy2, 0, cy2 + 40);
  cr.addColorStop(0, '#f0f3f6'); cr.addColorStop(0.5, '#9aa0a6'); cr.addColorStop(1, '#d0d4d8');
  g.fillStyle = cr; g.fillRect(cx2, cy2, 40, 40);
  // vão da porta aberta: banco, assoalho e a soleira
  const [vx, vy, vw, vh] = REG.vao;
  g.fillStyle = '#13110e'; g.fillRect(vx, vy, vw, vh);
  g.fillStyle = '#3a342c'; g.fillRect(vx + vw * 0.3, vy + vh * 0.25, vw * 0.55, vh * 0.45);
  g.fillStyle = '#2a2520'; g.fillRect(vx + vw * 0.72, vy, vw * 0.16, vh * 0.7);
  g.fillStyle = '#6a6a66'; g.fillRect(vx, vy + vh - 4, vw, 4);
  // janela estilhaçada: cacos presos na borda e o buraco escuro
  const [ex, ey, ew, eh] = REG.estilhaco;
  g.beginPath(); g.rect(ex, ey, ew, eh); vidroCarro(g, ex, ey, ex + ew, ey + eh, r);
  g.fillStyle = '#0b0a09'; g.beginPath();
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28, k = 0.55 + r() * 0.35 + (i % 2) * 0.12;
    const x = ex + ew / 2 + Math.cos(a) * ew / 2 * k, y = ey + eh / 2 + Math.sin(a) * eh / 2 * k;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.fill();
  g.strokeStyle = 'rgba(220,228,234,0.6)'; g.lineWidth = 0.8;
  for (let i = 0; i < 9; i++) { const x = ex + r() * ew, y = r() < 0.5 ? ey + 2 : ey + eh - 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 20, ey + eh / 2 + (r() - 0.5) * 8); g.stroke(); }
  // luminoso do táxi
  const [lx, ly, lw, lh] = REG.luminoso;
  g.fillStyle = '#efe9d6'; g.fillRect(lx, ly, lw, lh);
  g.strokeStyle = '#2a2a2a'; g.lineWidth = 3; g.strokeRect(lx + 1.5, ly + 1.5, lw - 3, lh - 3);
  g.fillStyle = AZUL_TAXI; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TÁXI', lx + lw / 2, ly + lh / 2 + 2);
  g.fillStyle = 'rgba(120,110,90,0.25)'; g.fillRect(lx, ly + lh * 0.6, lw, lh * 0.4);
}
function texCarro(tipo, cor, taxi) {
  return tex(`carro|${tipo}|${cor}|${taxi}`, AT_W, AT_H, (g) => {
    const P = perfilCarro(tipo), D = P.D;
    const ctx = { g, P, D, cor, taxi, r: sorteio(hashTexto(`${tipo}|${cor}|${taxi}`)), antigo: tipo === 'antigo' };
    g.fillStyle = tinta(cor); g.fillRect(0, 0, AT_W, AT_H);
    ladoCarro(ctx); cimaCarro(ctx); frenteCarro(ctx, REG.frente); trasCarro(ctx);
    g.drawImage(g.canvas, REG.frente[0], REG.frente[1], REG.frente[2], REG.frente[3], REG.quebrada[0], REG.quebrada[1], REG.quebrada[2], REG.quebrada[3]);
    trinca(g, REG.quebrada, P, D, ctx.r);
    pecasCarro(ctx);
  });
}
const MAT_CARRO = new Map();
function matCarro(tipo, cor, taxi) {
  const k = `${tipo}|${cor}|${taxi}`;
  if (!MAT_CARRO.has(k)) MAT_CARRO.set(k, new THREE.MeshStandardMaterial({ map: texCarro(tipo, cor, taxi), roughness: 0.55, metalness: 0.12 }));
  return MAT_CARRO.get(k);
}

// --- a geometria: uma malha só por tipo, estado, pneu murcho e táxi ---
function extrudarCarro(pts, largura, esp, borda, seg) {
  const s = new THREE.Shape();
  pts.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  s.closePath();
  const gg = new THREE.ExtrudeGeometry(s, { depth: largura - esp * 2, bevelEnabled: esp > 0, bevelThickness: esp, bevelSize: borda, bevelSegments: seg, steps: 1, curveSegments: 1 });
  gg.translate(0, 0, -(largura - esp * 2) / 2);
  return gg;
}
// uv por face (cada face escolhe o seu pedaço do atlas) e normais suaves só dentro do mesmo grupo
function uvFaces(geo, escolher) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.clearGroups();
  const p = g.attributes.position, n = p.count;
  const uv = new Float32Array(n * 2), grupo = new Float32Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const nr = b.sub(a).cross(c.sub(a)).normalize();
    for (let k = i; k < i + 3; k++) {
      const [u, v, gr] = escolher(nr, p.getX(k), p.getY(k), p.getZ(k));
      uv[k * 2] = u; uv[k * 2 + 1] = v; grupo[k] = gr;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('grupo', new THREE.BufferAttribute(grupo, 1));
  g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4);
  m.deleteAttribute('grupo');
  m.computeVertexNormals();
  return m;
}
const escolhaCarro = (P, frente) => (nr, x, y, z) => {
  const az = Math.abs(nr.z);
  if (az > 0.6) return [...mapa(REG.lado, (x + P.X0) / (2 * P.X0), (1.5 - y) / 1.3), az > 0.97 ? 0 : 1];
  if (nr.y < -0.5) return [...retalho('preto'), 5];
  if (nr.y > 0.9) return [...mapa(REG.cima, (x + P.X0) / (2 * P.X0), (z + Z0) / (2 * Z0)), 2];
  if (nr.x >= 0) return [...mapa(frente, (Z0 - z) / (2 * Z0), (1.5 - y) / 1.3), 3];
  return [...mapa(REG.tras, (z + Z0) / (2 * Z0), (1.5 - y) / 1.3), 4];
};
function liso(geo, nome) { const [u, v] = retalho(nome), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v); return geo; }
function caixaLisa(w, h, d, nome, x, y, z) { const b = liso(new THREE.BoxGeometry(w, h, d), nome); b.translate(x, y, z); return b; }
function geoRodaCarro(murcha) {
  const c = new THREE.CylinderGeometry(R_RODA, R_RODA, 0.2, 12, 1);
  const uv = c.attributes.uv, feito = new Set();
  c.groups.forEach(({ start, count, materialIndex }) => {
    for (let k = start; k < start + count; k++) {
      const i = c.index.getX(k);
      if (feito.has(i)) continue;
      feito.add(i);
      const u = uv.getX(i), v = uv.getY(i);
      uv.setXY(i, ...(materialIndex === 0 ? mapa(REG.banda, v, u) : mapa(REG.roda, u, 1 - v)));
    }
  });
  c.clearGroups();
  c.rotateX(Math.PI / 2);
  if (murcha) c.scale(1.06, 0.8, 1.1);
  return c;
}
function amassarFrente(geo, P) {   // a batida pegou o canto da frente do lado do carona
  const p = geo.attributes.position, L = 0.85, x0 = P.D.comp / 2 - L;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    if (x <= x0) continue;
    const t = (x - x0) / L, y = p.getY(i), z = p.getZ(i), lado = Math.max(0, z) / (P.D.larg / 2);
    p.setXYZ(i, x - 0.16 * t * t - 0.22 * t * t * lado, y + t * (0.035 * Math.sin(z * 11 + y * 7) + (y > 0.7 ? 0.05 * t : 0)), z * (1 - 0.05 * t * t));
  }
  geo.computeVertexNormals();
}
function girarEm(geo, eixo, ang, px, pz) {   // gira em torno de uma reta no chão (eixo z: x = px; eixo x: z = pz)
  const r = eixo === 'z' ? new THREE.Matrix4().makeRotationZ(ang) : new THREE.Matrix4().makeRotationX(ang);
  geo.applyMatrix4(new THREE.Matrix4().makeTranslation(px, 0, pz).multiply(r).multiply(new THREE.Matrix4().makeTranslation(-px, 0, -pz)));
}
function geoCarro(tipo, estado, murcho, taxi) {
  return geo(`carro|${tipo}|${estado}|${murcho}|${taxi}`, () => {
    const P = perfilCarro(tipo), D = P.D, [eF, eT] = D.eixos, wz = D.larg / 2 - 0.13, antigo = tipo === 'antigo';
    const partes = [];
    // carroceria e estufa
    const corpo = uvFaces(extrudarCarro(P.corpo, D.larg, 0.07, 0.05, 2), escolhaCarro(P, REG.frente));
    if (estado === 'batido') amassarFrente(corpo, P);
    partes.push(corpo);
    const cab = extrudarCarro(P.cab, D.cabLarg, 0.05, 0.035, 2);
    const pc = cab.attributes.position;
    for (let i = 0; i < pc.count; i++) pc.setZ(i, pc.getZ(i) * (1 - D.afina * limitar((pc.getY(i) - P.yb) / (P.yt - P.yb))));   // afina para cima
    partes.push(uvFaces(cab, escolhaCarro(P, estado === 'batido' || estado === 'vidro' ? REG.quebrada : REG.frente)));
    // assoalho escuro que fecha as caixas de roda, retrovisores, para-choques cromados do antigo, luminoso do táxi
    const assoalho = caixaLisa(eF - eT + 0.8, 0.5, 1.2, 'preto', (eF + eT) / 2, 0.52, 0);
    if (estado === 'batido') amassarFrente(assoalho, P);   // amassa junto, senão fura a frente
    partes.push(assoalho);
    const yr = D.cinta + 0.1, zr = P.zc(yr);
    [1, -1].forEach((s) => partes.push(caixaLisa(0.09, 0.09, 0.17, antigo ? 'cromo' : 'preto', P.xA - 0.07, yr, s * (zr + 0.08))));
    if (antigo) [1, -1].forEach((s) => partes.push(caixaLisa(0.1, 0.12, D.larg + 0.06, 'cromo', s * (D.comp / 2 + 0.07), 0.5, 0)));
    if (taxi) {
      const lum = new THREE.BoxGeometry(0.5, 0.14, 0.22), uv = lum.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ...(i < 8 ? mapa(REG.luminoso, uv.getX(i), 1 - uv.getY(i)) : retalho('branco')));
      lum.translate((D.cabine[1][0] + D.cabine[2][0]) / 2, P.yt + 0.06, 0);
      partes.push(lum);
    }
    // rodas: 0 frente direita, 1 trás direita, 2 frente esquerda, 3 trás esquerda (o motorista fica na esquerda, z < 0)
    const rodas = [[eF, wz], [eT, wz], [eF, -wz], [eT, -wz]];
    const murchas = estado === 'batido' ? [1, 2] : murcho >= 0 ? [murcho] : [];
    rodas.forEach(([x, z], i) => {
      if (estado === 'batido' && i === 0) return;   // a roda da frente saiu na batida
      const r = geoRodaCarro(murchas.includes(i));
      r.translate(x, Y_RODA, z);
      partes.push(r);
    });
    // porta do motorista aberta: a folha gira na dobradiça e mostra o vão
    const { frente: f, meio: b } = D.portas;
    if (estado === 'aberto') {
      const contorno = [[f, 0.38], [b, 0.38], [b, P.topo(b)], ...P.sup.filter(([x]) => x > b + 0.01), [P.xA, D.cinta], [f, D.cinta]];
      const s = new THREE.Shape(); contorno.forEach(([a, c], i) => (i ? s.lineTo(a, c) : s.moveTo(a, c))); s.closePath();
      const e = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 1 });
      e.translate(0, 0, -D.larg / 2);
      const porta = uvFaces(e, (nr, x, y) => (nr.z < -0.9 ? [...mapa(REG.lado, (x + P.X0) / (2 * P.X0), (1.5 - y) / 1.3), 0] : nr.z > 0.9 ? [...retalho('interior'), 1] : [...retalho('preto'), 2]));
      const xh = Math.max(f, P.xA);
      porta.applyMatrix4(new THREE.Matrix4().makeTranslation(xh, 0, -D.larg / 2).multiply(new THREE.Matrix4().makeRotationY(-1.0)).multiply(new THREE.Matrix4().makeTranslation(-xh, 0, D.larg / 2)));
      partes.push(porta);
      const vao = new THREE.PlaneGeometry(f - b - 0.04, D.cinta - 0.43), uv = vao.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ...mapa(REG.vao, uv.getX(i), 1 - uv.getY(i)));
      vao.rotateY(Math.PI);
      vao.translate((f + b) / 2, (D.cinta + 0.41) / 2, -(D.larg / 2 + 0.004));
      partes.push(vao);
    }
    // janela de trás do lado do carona estilhaçada
    if (estado === 'vidro') {
      const jan = cortarX(cortarX(P.janela, b - 0.045, -1), D.janelaTras, 1);
      const s = new THREE.Shape(); jan.forEach(([a, c], i) => (i ? s.lineTo(a, c) : s.moveTo(a, c))); s.closePath();
      const sg = new THREE.ShapeGeometry(s, 1), pos = sg.attributes.position, uv = sg.attributes.uv;
      const xs = jan.map((q) => q[0]), ys = jan.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i);
        pos.setZ(i, P.zc(y) + 0.004);
        uv.setXY(i, ...mapa(REG.estilhaco, (x - x0) / (x1 - x0), (y1 - y) / (y1 - y0)));
      }
      sg.computeVertexNormals();
      partes.push(sg);
    }
    const tudo = mergeGeometries(partes, false);
    partes.forEach((q) => q.dispose());
    // assenta no chão: o lado da roda murcha (ou da roda que saiu) desce
    const queda = R_RODA * 0.2;
    if (estado === 'batido') { girarEm(tudo, 'z', -queda / (eF - eT), eT, 0); girarEm(tudo, 'x', queda / (2 * wz), 0, -wz); }
    else if (murcho >= 0) {
      const [x, z] = rodas[murcho], xp = x === eF ? eT : eF;
      girarEm(tudo, 'z', -(queda / 2) / (x - xp), xp, 0);
      girarEm(tudo, 'x', (queda / 2) / (z + z), 0, -z);
    }
    return tudo;
  });
}
export function carroNovo(m, x, z, giro = 0, cor = 0x6a2a2a, { tipo = Math.random() < 0.6 ? 'seda' : 'hatch', taxi = false, ponto = true, estado = null, murcho = null } = {}) {
  if (tipo === 'sedan') tipo = 'seda';
  if (tipo === 'taxi') { tipo = 'seda'; taxi = true; }
  const P = perfilCarro(tipo);
  const st = estado ?? (Math.random() < 0.25 ? 'batido' : Math.random() < 0.3 ? 'aberto' : Math.random() < 0.3 ? 'vidro' : 'normal');
  const pneu = st === 'batido' ? -1 : murcho ?? (Math.random() < 0.33 ? Math.floor(Math.random() * 4) : -1);
  const malha = new THREE.Mesh(geoCarro(tipo, st, pneu, taxi), matCarro(tipo, taxi ? COR_TAXI : cor, taxi));
  malha.castShadow = malha.receiveShadow = true;
  const raiz = new THREE.Group();
  raiz.add(malha);
  colocar(m, raiz, x, z, giro);
  solidos(m, raiz);
  colisao(m, x, z, giro, P.D.comp / 2, 0.95);
  if (ponto) m.ponto(x - Math.sin(giro) * 2.6 + 1, z - Math.cos(giro) * 2.6);
  return raiz;
}

// --- ônibus urbano parado: carroceria com o perfil de verdade, tudo numa textura (atlas) ----------------------
// Carroceria: o perfil lateral (para-brisa um pouco deitado, caixa do letreiro, teto arredondado, os dois arcos
// de roda) extrudado na largura com as quinas arredondadas. Uma textura de canvas cobre tudo: os dois lados
// (janelas com moldura preta e o vulto dos bancos, as duas portas do lado direito, a faixa de cor da empresa, o
// número de frota, lanternas laterais, emendas das chapas), a frente (para-brisa dividido, faróis triplos, grade,
// placa), a traseira (vidro, luz de freio, lanternas em coluna, faixa, grade do motor), o teto (alçapões), as rodas
// (pneu e aro de aço com os furos), os para-choques com as grelhas e as folhas das portas sanfonadas. Abandonado:
// porta da frente aberta (o vão com os degraus e o balaústre, as folhas dobradas para fora), janela trincada e
// janela quebrada, para-brisa rachado, escorrido embaixo das janelas, lama atrás das rodas, ferrugem nos arcos,
// fuligem do escapamento, pichação, um pneu murcho e o alçapão do teto levantado. Peças: retrovisores "orelha de
// coelho", limpadores, para-choques, calotas, para-lamas de borracha, escada e escapamento atrás, degrau da porta
// e o ar-condicionado no teto. Tudo vira uma malha só (mais o letreiro de LED aceso com a linha e o destino).
const ONI = { L: 11.6, W: 2.5, eixoF: 3.2, eixoT: -2.6, rArco: 0.62, yArco: 0.5, xb: [-5.98, 5.98], yb: [0, 3.3], zb: [-1.3, 1.3], portaF: [3.95, 5.05] };
// regiões do atlas (px de 1024): lados, frente, traseira, teto e as cores lisas
const ATLAS = {
  dir: [0, 0, 1024, 300], esq: [0, 300, 1024, 300], frente: [0, 600, 256, 300], tras: [256, 600, 256, 300],
  teto: [512, 600, 512, 200], escuro: [512, 800, 128, 100], cinza: [640, 800, 128, 100], preto: [768, 800, 128, 100],
  ar: [896, 800, 128, 100], roda: [512, 900, 124, 124], pneu: [640, 900, 128, 124], pc: [0, 900, 512, 124],
  folha: [768, 900, 128, 124], metal: [896, 900, 128, 124],
};
const fr = (v, [a, b]) => (v - a) / (b - a);

function texOnibus(cor, faixa) {
  return tex(`onibus|${cor}|${faixa}`, 1024, 1024, (g) => {
    let s = 41;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    const base = new THREE.Color(cor), cFaixa = new THREE.Color(faixa);
    const css = (c, k = 1) => `#${c.clone().multiplyScalar(k).getHexString()}`;
    const ret = (reg, c) => { g.fillStyle = c; g.fillRect(...reg); };
    ['escuro', 'cinza', 'preto'].forEach((k, i) => ret(ATLAS[k], ['#141516', '#3c3e42', '#0e0f11'][i]));
    // ar-condicionado: grade de aletas
    ret(ATLAS.ar, '#9a9ca0');
    for (let i = 0; i < 12; i++) { g.fillStyle = '#4a4c50'; g.fillRect(ATLAS.ar[0] + 8, ATLAS.ar[1] + 8 + i * 7, 112, 3); }

    // pintura de um lado, em metros: X(x), Y(y) no lugar da região (o lado esquerdo sai espelhado: lê de fora)
    const lado = (reg, direito) => {
      const [rx, ry, rw, rh] = reg;
      const X = (x) => rx + (direito ? fr(x, ONI.xb) : 1 - fr(x, ONI.xb)) * rw;
      const Y = (y) => ry + (1 - fr(y, ONI.yb)) * rh;
      const caixaM = (x0, y0, x1, y1, c) => { g.fillStyle = c; const a = X(x0), b = X(x1); g.fillRect(Math.min(a, b), Y(y1), Math.abs(b - a), Y(y0) - Y(y1)); };
      g.save(); g.beginPath(); g.rect(rx, ry, rw, rh); g.clip();
      g.fillStyle = css(base); g.fillRect(rx, ry, rw, rh);
      caixaM(-6, 0.3, 6, 0.56, css(base, 0.62));                                                     // saia mais escura
      for (let x = -5.2; x < 5.6; x += 1.32) caixaM(x, 0.56, x + 0.02, 1.2, css(base, 0.8));          // emendas das chapas
      // faixa da empresa: barra embaixo que sobe em onda até a linha das janelas
      g.fillStyle = css(cFaixa);
      g.beginPath(); g.moveTo(X(-6.1), Y(0.64)); g.lineTo(X(2.4), Y(0.64));
      g.bezierCurveTo(X(3.2), Y(0.64), X(3.6), Y(0.8), X(4.0), Y(1.0));
      g.bezierCurveTo(X(2.2), Y(1.05), X(0.4), Y(1.18), X(-1.2), Y(1.2));
      g.lineTo(X(-6.1), Y(1.2)); g.closePath(); g.fill();
      g.fillStyle = css(base, 1.08);
      g.beginPath(); g.moveTo(X(-4.3), Y(0.64)); g.lineTo(X(-3.4), Y(1.2)); g.lineTo(X(-3.05), Y(1.2)); g.lineTo(X(-3.95), Y(0.64)); g.closePath(); g.fill();
      caixaM(-6, 0.57, 3.4, 0.6, css(cFaixa, 1.25));
      // faixa de janelas, com colunas, vidros escuros, o vulto dos bancos e a janelinha de correr
      caixaM(-5.62, 1.22, 5.5, 2.62, '#08090b');
      const portas = direito ? [[3.95, 5.05], [-0.55, 0.55]] : [];
      const vidro = (x0, x1, y0, y1, estado) => {
        const a = Math.min(X(x0), X(x1)), b = Math.max(X(x0), X(x1));
        const gr = g.createLinearGradient(0, Y(y1), 0, Y(y0));
        gr.addColorStop(0, '#4c5a68'); gr.addColorStop(0.45, '#1e262e'); gr.addColorStop(1, '#12171c');
        g.fillStyle = gr; g.fillRect(a, Y(y1), b - a, Y(y0) - Y(y1));
        g.fillStyle = 'rgba(96,100,106,0.7)';                                                         // encosto dos bancos
        for (let k = 0; k < 2; k++) { const c = a + (b - a) * (0.18 + k * 0.5); g.fillRect(c, Y(y0 + 0.36), (b - a) * 0.3, Y(y0) - Y(y0 + 0.36)); }
        g.fillStyle = 'rgba(160,175,190,0.12)';                                                      // reflexo na diagonal
        g.beginPath(); g.moveTo(a + (b - a) * 0.2, Y(y1)); g.lineTo(a + (b - a) * 0.45, Y(y1)); g.lineTo(a + (b - a) * 0.15, Y(y0)); g.lineTo(a, Y(y0)); g.closePath(); g.fill();
        g.fillStyle = '#08090b'; g.fillRect(a, Y(y1 - 0.42), b - a, 3);                               // janelinha de correr
        if (estado === 'trincado') {
          g.strokeStyle = 'rgba(220,228,235,0.75)'; g.lineWidth = 1;
          const cx = a + (b - a) * 0.6, cy = Y((y0 + y1) / 2 + 0.1);
          for (let k = 0; k < 9; k++) { const ang = r() * 6.28, l = 12 + r() * 30; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * l * 0.5 + r() * 4, cy + Math.sin(ang) * l * 0.5); g.lineTo(cx + Math.cos(ang) * l, cy + Math.sin(ang) * l); g.stroke(); }
          g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.stroke();
        } else if (estado === 'quebrado') {
          g.save(); g.beginPath(); g.rect(a, Y(y1), b - a, Y(y0) - Y(y1)); g.clip();
          g.fillStyle = '#030304'; g.beginPath();
          const n = 14;
          for (let k = 0; k < n; k++) {
            const ang = (k / n) * 6.28, rr = 0.32 + r() * 0.5;
            const px = (a + b) / 2 + Math.cos(ang) * (b - a) / 2 * rr * 1.6, py = (Y(y0) + Y(y1)) / 2 + Math.sin(ang) * (Y(y0) - Y(y1)) / 2 * rr * 1.6;
            if (k) g.lineTo(px, py); else g.moveTo(px, py);
          }
          g.closePath(); g.fill(); g.strokeStyle = 'rgba(200,210,220,0.5)'; g.lineWidth = 1; g.stroke();
          g.restore();
        }
      };
      const fim = direito ? 3.85 : 4.1;
      let n = 0;
      for (let x = -5.5; x < fim - 0.3; x += 1.32, n++) {
        const x1 = Math.min(x + 1.24, fim);
        if (portas.some(([p0, p1]) => x1 > p0 - 0.05 && x < p1 + 0.05)) {
          // janela partida em volta da porta do meio
          if (x < portas[1][0] - 0.2) vidro(x, portas[1][0] - 0.1, 1.28, 2.56);
          if (x1 > portas[1][1] + 0.2) vidro(portas[1][1] + 0.1, x1, 1.28, 2.56);
          continue;
        }
        vidro(x, x1, 1.28, 2.56, !direito && n === 3 ? 'trincado' : (!direito && n === 6) || (direito && n === 1) ? 'quebrado' : null);
      }
      if (!direito) vidro(4.2, 5.4, 1.28, 2.56);                                                     // janela do motorista
      // portas sanfonadas: a da frente aberta (o vão escuro com os degraus e o balaústre), a do meio fechada com
      // as quatro folhas de vidro; batente de alumínio e a borda amarela do degrau
      portas.forEach(([p0, p1], i) => {
        caixaM(p0 - 0.04, 0.42, p1 + 0.04, 2.62, '#6a6e74');
        caixaM(p0, 0.44, p1, 2.6, '#08090b');
        const meio = (p0 + p1) / 2;
        if (i === 0) {
          const dentro = g.createLinearGradient(0, Y(2.6), 0, Y(0.44));
          dentro.addColorStop(0, '#060708'); dentro.addColorStop(0.7, '#14161a'); dentro.addColorStop(1, '#1c1d20');
          g.fillStyle = dentro; g.fillRect(Math.min(X(p0), X(p1)), Y(2.6), Math.abs(X(p1) - X(p0)), Y(0.44) - Y(2.6));
          [[0.44, 0.47, '#d8b020'], [0.7, 0.73, '#a88a1c'], [0.95, 0.975, '#7a6618']].forEach(([y0, y1, c]) => caixaM(p0 + 0.03, y0, p1 - 0.03, y1, c));
          [[0.47, 0.7], [0.73, 0.95]].forEach(([y0, y1]) => caixaM(p0 + 0.03, y0, p1 - 0.03, y1, '#24262a'));   // espelho dos degraus
          caixaM(meio - 0.025, 0.98, meio + 0.025, 2.5, '#9a9ea4');                                 // balaústre
          caixaM(p0 + 0.08, 2.1, meio - 0.03, 2.13, '#7a7e84');
          g.fillStyle = 'rgba(70,74,80,0.5)'; g.fillRect(X(p1 - 0.25), Y(2.0), (X(p1 - 0.05) - X(p1 - 0.25)), Y(1.0) - Y(2.0));   // catraca no fundo
        } else {
          const q = (p1 - p0 - 0.12) / 4;
          for (let k = 0; k < 4; k++) vidro(p0 + 0.06 + k * q + 0.015, p0 + 0.06 + (k + 1) * q - 0.015, 0.55, 2.52);
          for (let k = 1; k < 4; k++) caixaM(p0 + 0.06 + k * q - 0.015, 0.5, p0 + 0.06 + k * q + 0.015, 2.55, '#5a5e64');
          caixaM(p0 + 0.06, 1.2, p1 - 0.06, 1.24, '#5a5e64');                                        // travessa das folhas
          caixaM(p0 + 0.04, 0.42, p1 - 0.04, 0.47, '#d8b020');
        }
      });
      // arcos de roda com a borracha preta e a ferrugem em volta
      [ONI.eixoF, ONI.eixoT].forEach((ex) => {
        const cx = X(ex), cy = Y(ONI.yArco), rp = (ONI.rArco / (ONI.xb[1] - ONI.xb[0])) * rw;
        for (let k = 0; k < 26; k++) {
          const ang = Math.PI + r() * Math.PI, d = rp * (1.12 + r() * 0.3);
          g.fillStyle = `rgba(${110 + r() * 40},${55 + r() * 20},25,${0.25 + r() * 0.35})`;
          g.beginPath(); g.arc(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, 1.5 + r() * 4, 0, 7); g.fill();
        }
        g.strokeStyle = '#0c0c0d'; g.lineWidth = rp * 0.16; g.beginPath(); g.arc(cx, cy, rp * 1.07, Math.PI, 0); g.stroke();
      });
      // lanternas laterais âmbar e o número de frota
      [-5.5, -1.0, 2.0, 5.5].forEach((x) => caixaM(x, 0.48, x + 0.12, 0.53, '#d88a20'));
      g.fillStyle = '#16181a'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center';
      g.fillText('C 41.207', X(direito ? 3.2 : 3.4), Y(1.32) + 14);
      // escorrido embaixo das janelas, lama atrás das rodas, encardido de baixo
      for (let k = 0; k < 70; k++) {
        const x = -5.6 + r() * 11, w = 2 + r() * 6, l = 0.15 + r() * 0.55;
        const gr = g.createLinearGradient(0, Y(1.22), 0, Y(1.22 - l));
        gr.addColorStop(0, `rgba(48,42,32,${0.25 + r() * 0.3})`); gr.addColorStop(1, 'rgba(48,42,32,0)');
        g.fillStyle = gr; g.fillRect(X(x), Y(1.22), w, Y(1.22 - l) - Y(1.22));
      }
      for (let k = 0; k < 900; k++) {
        const ex = r() < 0.5 ? ONI.eixoF : ONI.eixoT, x = ex - 0.4 - r() * 2.2, y = 0.3 + Math.pow(r(), 2) * 0.8;
        g.fillStyle = `rgba(${70 + r() * 30},${55 + r() * 20},35,${0.12 + r() * 0.3})`; g.fillRect(X(x), Y(y), 1 + r() * 2.5, 1 + r() * 2.5);
      }
      const pe = g.createLinearGradient(0, Y(0.3), 0, Y(1.1));
      pe.addColorStop(0, 'rgba(40,34,26,0.55)'); pe.addColorStop(1, 'rgba(40,34,26,0)');
      g.fillStyle = pe; g.fillRect(rx, Y(1.1), rw, Y(0.3) - Y(1.1));
      // pichação de spray na saia de trás, com escorrido
      g.save();
      g.translate(X(-4.3), Y(0.82)); g.rotate(-0.06);
      g.font = 'italic bold 30px sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
      // (tinta preta e branca: nada vermelho escorrendo, para não lembrar sangue)
      g.strokeStyle = direito ? '#e8e6e0' : '#14141a'; g.lineWidth = 3;
      g.fillStyle = direito ? 'rgba(20,20,24,0.92)' : 'rgba(232,230,224,0.9)';
      const frase = direito ? 'SEM VOLTA' : 'FUJAM';
      g.strokeText(frase, 0, 0); g.fillText(frase, 0, 0);
      g.fillStyle = direito ? 'rgba(20,20,24,0.7)' : 'rgba(232,230,224,0.6)';
      for (let k = 0; k < 7; k++) g.fillRect(-60 + r() * 120, 2, 1.5, 6 + r() * 14);
      g.restore();
      g.restore();
    };
    lado(ATLAS.dir, true);
    lado(ATLAS.esq, false);

    // frente e traseira, em metros de largura (z) e altura (y)
    const face = (reg, frente) => {
      const [rx, ry, rw, rh] = reg;
      const Z = (z) => rx + (frente ? 1 - fr(z, ONI.zb) : fr(z, ONI.zb)) * rw;
      const Y = (y) => ry + (1 - fr(y, ONI.yb)) * rh;
      const caixaM = (z0, y0, z1, y1, c) => { g.fillStyle = c; const a = Z(z0), b = Z(z1); g.fillRect(Math.min(a, b), Y(y1), Math.abs(b - a), Y(y0) - Y(y1)); };
      const bola = (z, y, rr, c, borda) => { g.fillStyle = c; g.beginPath(); g.arc(Z(z), Y(y), rr, 0, 7); g.fill(); if (borda) { g.strokeStyle = borda; g.lineWidth = 2; g.stroke(); } };
      g.save(); g.beginPath(); g.rect(rx, ry, rw, rh); g.clip();
      g.fillStyle = css(base); g.fillRect(rx, ry, rw, rh);
      if (frente) {
        caixaM(-1.3, 1.16, 1.3, 3.3, '#08090b');                                                     // moldura preta do para-brisa e do letreiro
        const gr = g.createLinearGradient(0, Y(2.55), 0, Y(1.25));
        gr.addColorStop(0, '#3a4652'); gr.addColorStop(0.5, '#141a20'); gr.addColorStop(1, '#0a0d10');
        g.fillStyle = gr; g.fillRect(Z(1.12), Y(2.55), Z(-1.12) - Z(1.12), Y(1.25) - Y(2.55));
        g.fillStyle = 'rgba(180,195,210,0.14)';
        g.beginPath(); g.moveTo(Z(0.6), Y(2.55)); g.lineTo(Z(0.1), Y(2.55)); g.lineTo(Z(0.7), Y(1.25)); g.lineTo(Z(1.1), Y(1.25)); g.closePath(); g.fill();
        g.fillStyle = 'rgba(60,64,70,0.8)'; g.fillRect(Z(0.95), Y(1.62), Z(0.25) - Z(0.95), Y(1.25) - Y(1.62));   // painel e o banco do motorista
        caixaM(-0.035, 1.25, 0.035, 2.55, '#08090b');                                                // coluna do para-brisa dividido
        // pedrada no para-brisa do lado da porta: estrela de trincas
        g.strokeStyle = 'rgba(215,224,232,0.7)'; g.lineWidth = 1;
        const tx = Z(-0.55), ty = Y(1.95);
        for (let k = 0; k < 11; k++) { const ang = r() * 6.28, l = 10 + r() * 34; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + Math.cos(ang) * l * 0.5 + r() * 3, ty + Math.sin(ang) * l * 0.5); g.lineTo(tx + Math.cos(ang) * l, ty + Math.sin(ang) * l); g.stroke(); }
        g.beginPath(); g.arc(tx, ty, 4, 0, 7); g.stroke(); g.beginPath(); g.arc(tx, ty, 11, 0.4, 2.6); g.stroke();
        // faixa da empresa em V embaixo do para-brisa
        g.fillStyle = css(cFaixa);
        g.beginPath(); g.moveTo(Z(1.3), Y(1.12)); g.lineTo(Z(-1.3), Y(1.12)); g.lineTo(Z(-1.3), Y(1.0)); g.lineTo(Z(0), Y(0.9)); g.lineTo(Z(1.3), Y(1.0)); g.closePath(); g.fill();
        // faróis triplos e a seta, grade e placa
        [-1, 1].forEach((l) => {
          caixaM(l * 0.76, 0.72, l * 1.2, 0.97, '#1c1e22');
          [0.86, 1.0, 1.13].forEach((zz, k) => bola(l * zz, 0.845, k === 2 ? 5 : 6.5, k === 2 ? '#d89030' : '#c8ccd0', '#0a0a0c'));
        });
        for (let k = 0; k < 3; k++) caixaM(-0.6, 0.86 + k * 0.04, 0.6, 0.875 + k * 0.04, '#0e0f11');
        caixaM(-0.2, 0.7, 0.2, 0.83, '#e8e8e2');
        caixaM(-0.2, 0.805, 0.2, 0.83, '#2a4a9a');
        g.fillStyle = '#16181c'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('ZRO2041', Z(0), Y(0.72));
      } else {
        // vidro de trás (com o mostrador da linha apagado), faixa, lanternas em coluna, placa e a grade do motor
        caixaM(-1.08, 1.62, 1.08, 2.78, '#08090b');
        const gr = g.createLinearGradient(0, Y(2.7), 0, Y(1.7));
        gr.addColorStop(0, '#303b46'); gr.addColorStop(1, '#0b0e12');
        g.fillStyle = gr; g.fillRect(Z(-1.0), Y(2.7), Z(1.0) - Z(-1.0), Y(1.7) - Y(2.7));
        caixaM(-0.35, 2.45, 0.35, 2.66, '#121416');
        g.fillStyle = css(cFaixa); g.fillRect(rx, Y(1.42), rw, Y(0.82) - Y(1.42));
        [-1, 1].forEach((l) => {
          caixaM(l * 1.0, 0.55, l * 1.22, 1.5, '#7a1612');
          [[1.36, '#d89030'], [1.12, '#c82a22'], [0.86, '#c82a22'], [0.66, '#d8d8d4']].forEach(([y, c]) => bola(l * 1.11, y, 7, c, '#3a0a08'));
        });
        caixaM(-0.2, 0.68, 0.2, 0.81, '#e8e8e2');
        caixaM(-0.2, 0.785, 0.2, 0.81, '#2a4a9a');
        g.fillStyle = '#16181c'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('ZRO2041', Z(0), Y(0.7));
        for (let k = 0; k < 6; k++) caixaM(-0.9, 1.48 + k * 0.025, -0.35, 1.49 + k * 0.025, '#2a2c30');
        // tampa do motor com a grelha de aletas e a luz de freio alta
        caixaM(-0.9, 0.9, 0.5, 1.38, '#202226');
        for (let k = 0; k < 8; k++) caixaM(-0.86, 0.93 + k * 0.056, 0.46, 0.958 + k * 0.056, '#4a4d52');
        caixaM(-0.28, 2.83, 0.28, 2.9, '#b8241e');
        // fuligem do escapamento no canto de baixo
        const fu = g.createRadialGradient(Z(-0.9), Y(0.4), 2, Z(-0.9), Y(0.4), 70);
        fu.addColorStop(0, 'rgba(12,12,12,0.75)'); fu.addColorStop(1, 'rgba(12,12,12,0)');
        g.fillStyle = fu; g.fillRect(rx, ry, rw, rh);
      }
      const pe = g.createLinearGradient(0, Y(0.3), 0, Y(1.0));
      pe.addColorStop(0, 'rgba(40,34,26,0.6)'); pe.addColorStop(1, 'rgba(40,34,26,0)');
      g.fillStyle = pe; g.fillRect(rx, Y(1.0), rw, Y(0.3) - Y(1.0));
      for (let k = 0; k < 40; k++) { const z = -1.2 + r() * 2.4, l = 0.1 + r() * 0.4; g.fillStyle = `rgba(48,42,32,${0.15 + r() * 0.25})`; g.fillRect(Z(z), Y(frente ? 1.14 : 1.6), 2 + r() * 3, Y(0) - Y(l)); }
      g.restore();
    };
    face(ATLAS.frente, true);
    face(ATLAS.tras, false);

    // teto: tinta desbotada, emendas, dois alçapões e manchas de folha e de chuva
    {
      const [rx, ry, rw, rh] = ATLAS.teto;
      g.fillStyle = css(base, 1.05); g.fillRect(rx, ry, rw, rh);
      for (let k = 1; k < 9; k++) { g.fillStyle = css(base, 0.85); g.fillRect(rx + (k / 9) * rw, ry, 1.5, rh); }
      // dois alçapões; o de trás está aberto (o vão escuro)
      [0.22, 0.7].forEach((u) => { g.fillStyle = u < 0.5 ? '#0a0b0c' : css(base, 0.7); g.fillRect(rx + u * rw, ry + rh * 0.3, 40, rh * 0.4); g.strokeStyle = '#2a2c30'; g.lineWidth = 2; g.strokeRect(rx + u * rw, ry + rh * 0.3, 40, rh * 0.4); });
      for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${60 + r() * 40},${50 + r() * 20},30,${0.08 + r() * 0.2})`; g.beginPath(); g.arc(rx + r() * rw, ry + r() * rh, 3 + r() * 14, 0, 7); g.fill(); }
    }
    // roda: pneu com o flanco, aro de aço com dez furos, cubo e porcas, poeira de freio
    {
      const [rx, ry, rw] = ATLAS.roda, c = rx + rw / 2, cy = ry + rw / 2, R = rw / 2;
      g.fillStyle = '#121214'; g.fillRect(rx, ry, rw, rw);
      g.strokeStyle = '#1e1f22'; g.lineWidth = 2; g.beginPath(); g.arc(c, cy, R * 0.82, 0, 7); g.stroke();
      g.fillStyle = '#7e8288'; g.beginPath(); g.arc(c, cy, R * 0.6, 0, 7); g.fill();
      g.fillStyle = '#5a5e64'; g.beginPath(); g.arc(c, cy, R * 0.5, 0, 7); g.fill();
      for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.28; g.fillStyle = '#0c0c0e'; g.beginPath(); g.ellipse(c + Math.cos(a) * R * 0.38, cy + Math.sin(a) * R * 0.38, 4.5, 3, a, 0, 7); g.fill(); }
      g.fillStyle = '#8e9298'; g.beginPath(); g.arc(c, cy, R * 0.2, 0, 7); g.fill();
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; g.fillStyle = '#3a3c40'; g.beginPath(); g.arc(c + Math.cos(a) * R * 0.27, cy + Math.sin(a) * R * 0.27, 2.2, 0, 7); g.fill(); }
      const po = g.createRadialGradient(c, cy, R * 0.2, c, cy, R * 0.62);
      po.addColorStop(0, 'rgba(90,60,30,0)'); po.addColorStop(1, 'rgba(90,60,30,0.45)');
      g.fillStyle = po; g.beginPath(); g.arc(c, cy, R * 0.6, 0, 7); g.fill();
      const [px, py, pw, ph] = ATLAS.pneu;
      g.fillStyle = '#141416'; g.fillRect(px, py, pw, ph);
      for (let k = 0; k < 24; k++) { g.fillStyle = '#060607'; g.fillRect(px + k * (pw / 24), py + 10, 2, ph - 20); }
      g.fillStyle = '#0a0a0b'; g.fillRect(px, py + ph / 2 - 2, pw, 4);
    }
    // para-choque: plástico cinza com as grelhas de ar, os parafusos e o barro de baixo
    {
      const [rx, ry, rw, rh] = ATLAS.pc;
      g.fillStyle = '#4a4c50'; g.fillRect(rx, ry, rw, rh);
      g.fillStyle = '#5c5f64'; g.fillRect(rx, ry, rw, rh * 0.16);
      for (let k = 0; k < 3; k++) { g.fillStyle = '#121315'; g.fillRect(rx + rw * 0.3, ry + rh * (0.32 + k * 0.17), rw * 0.4, rh * 0.08); }
      [0.08, 0.92].forEach((u) => { g.fillStyle = '#2a2c30'; g.beginPath(); g.arc(rx + u * rw, ry + rh * 0.5, 4, 0, 7); g.fill(); });
      for (let k = 0; k < 220; k++) { g.fillStyle = `rgba(${60 + r() * 30},${50 + r() * 15},32,${0.15 + r() * 0.35})`; g.fillRect(rx + r() * rw, ry + rh * (0.55 + Math.pow(r(), 0.6) * 0.45), 1 + r() * 4, 1 + r() * 3); }
      for (let k = 0; k < 6; k++) { g.strokeStyle = 'rgba(150,152,156,0.5)'; g.lineWidth = 1; g.beginPath(); const a = rx + r() * rw, b = ry + r() * rh; g.moveTo(a, b); g.lineTo(a + 10 + r() * 30, b + (r() - 0.5) * 6); g.stroke(); }
    }
    // folha da porta sanfonada: perfil de alumínio, vidro escuro com reflexo e a borracha do meio
    {
      const [rx, ry, rw, rh] = ATLAS.folha;
      g.fillStyle = '#7a7e84'; g.fillRect(rx, ry, rw, rh);
      const gr = g.createLinearGradient(0, ry, 0, ry + rh);
      gr.addColorStop(0, '#4c5a68'); gr.addColorStop(0.5, '#1e262e'); gr.addColorStop(1, '#12171c');
      g.fillStyle = gr; g.fillRect(rx + 10, ry + 6, rw - 20, rh * 0.5 - 8); g.fillRect(rx + 10, ry + rh * 0.5 + 4, rw - 20, rh * 0.5 - 22);
      g.fillStyle = 'rgba(170,185,200,0.14)'; g.fillRect(rx + 22, ry + 6, 14, rh - 30);
      g.fillStyle = '#121315'; g.fillRect(rx, ry, 4, rh); g.fillRect(rx + rw - 4, ry, 4, rh);
      g.fillStyle = 'rgba(60,50,35,0.5)'; g.fillRect(rx, ry + rh - 18, rw, 18);
      // metal liso dos tubos (escada, calota, balaústre): aço riscado
      const [mx, my, mw, mh] = ATLAS.metal;
      g.fillStyle = '#868a90'; g.fillRect(mx, my, mw, mh);
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,40,44' : '120,70,40'},${0.1 + r() * 0.3})`; g.fillRect(mx + r() * mw, my + r() * mh, 2 + r() * 8, 1 + r() * 3); }
    }
  });
}

// letreiro de LED âmbar: o texto vira uma grade de pontos acesos sobre os apagados, com uma faixa de LEDs queimados
function texLetreiroLED(texto, colunas, linhas) {
  const p = 4;
  return tex(`led|${texto}`, colunas * p, linhas * p, (g, w, h) => {
    const c = document.createElement('canvas'); c.width = colunas; c.height = linhas;
    const t = c.getContext('2d');
    t.fillStyle = '#fff'; t.textBaseline = 'middle';
    t.font = `bold ${Math.round(linhas * 0.82)}px Arial, sans-serif`;
    const larg = t.measureText(texto).width;
    t.save(); t.translate(colunas / 2, linhas / 2 + 1); t.scale(Math.min(1, (colunas - 4) / larg), 1);
    t.textAlign = 'center'; t.fillText(texto, 0, 0); t.restore();
    const px = t.getImageData(0, 0, colunas, linhas).data;
    g.fillStyle = '#0c0905'; g.fillRect(0, 0, w, h);
    const morta = Math.floor(colunas * 0.63);
    for (let y = 0; y < linhas; y++) for (let x = 0; x < colunas; x++) {
      const aceso = px[(y * colunas + x) * 4] > 110 && !(x >= morta && x < morta + 3);
      g.fillStyle = aceso ? '#ffb428' : '#2a1d0c';
      g.beginPath(); g.arc(x * p + p / 2, y * p + p / 2, aceso ? 1.7 : 1.2, 0, 7); g.fill();
    }
  });
}

// UV de cada vértice da carroceria: a região do atlas pela direção da face
function uvRegiao(reg, px, py) { return [(reg[0] + px * reg[2]) / 1024, 1 - (reg[1] + py * reg[3]) / 1024]; }
function uvCarroceria(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const arco = [ONI.eixoF, ONI.eixoT].some((ex) => Math.hypot(x - ex, y - ONI.yArco) < ONI.rArco + 0.12) && y < 1.2;
    let q;
    if (az >= ax && az >= ay) q = nz > 0 ? uvRegiao(ATLAS.dir, fr(x, ONI.xb), 1 - fr(y, ONI.yb)) : uvRegiao(ATLAS.esq, 1 - fr(x, ONI.xb), 1 - fr(y, ONI.yb));
    else if (arco || ny < -0.5) q = uvRegiao(ATLAS.escuro, 0.5, 0.5);
    else if (ay >= ax) q = uvRegiao(ATLAS.teto, fr(x, ONI.xb), fr(z, ONI.zb));
    else q = nx > 0 ? uvRegiao(ATLAS.frente, 1 - fr(z, ONI.zb), 1 - fr(y, ONI.yb)) : uvRegiao(ATLAS.tras, fr(z, ONI.zb), 1 - fr(y, ONI.yb));
    uv[i * 2] = q[0]; uv[i * 2 + 1] = q[1];
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// peça de cor lisa: todos os vértices no meio de uma região
const pintarLiso = (g, reg) => { const [u, v] = uvRegiao(reg, 0.5, 0.5); const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u, v); return g; };

function geoOnibus() {
  return geo('onibusV2', () => {
    const { L, W, eixoF, eixoT, rArco: ra, yArco: ya } = ONI;
    const bs = 0.08, bt = 0.1, y0 = 0.38;
    // perfil lateral, de trás para a frente por baixo e de volta por cima (encolhido no tamanho do chanfro)
    const s = new THREE.Shape();
    s.moveTo(-L / 2 + bs, y0);
    [eixoT, eixoF].forEach((ex) => {
      s.lineTo(ex - ra, y0); s.lineTo(ex - ra, ya);
      for (let k = 1; k <= 10; k++) { const a = Math.PI - (k / 10) * Math.PI; s.lineTo(ex + ra * Math.cos(a), ya + ra * Math.sin(a)); }
      s.lineTo(ex + ra, y0);
    });
    s.lineTo(L / 2 - bs + 0.02, y0);
    s.lineTo(L / 2 - bs + 0.04, 1.18);                 // frente baixa, de pé
    s.lineTo(L / 2 - bs + 0.02, 1.24);
    s.lineTo(L / 2 - bs - 0.12, 2.56);                 // para-brisa deitado
    s.lineTo(L / 2 - bs - 0.14, 2.62);
    s.lineTo(L / 2 - bs - 0.17, 2.86);                 // caixa do letreiro
    s.quadraticCurveTo(L / 2 - bs - 0.2, 3.02 - bs, L / 2 - bs - 0.45, 3.02 - bs);
    s.lineTo(-L / 2 + bs + 0.3, 3.02 - bs);
    s.quadraticCurveTo(-L / 2 + bs, 3.02 - bs, -L / 2 + bs, 2.75);
    s.closePath();
    const corpo = new THREE.ExtrudeGeometry(s, { depth: W - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelSegments: 2, curveSegments: 5 });
    corpo.translate(0, 0, -(W - 2 * bt) / 2);
    const pecas = [uvCarroceria(corpo.index ? corpo.toNonIndexed() : corpo)];
    const add = (g, reg, { pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1] } = {}) => {
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...esc)));
      const n = g.index ? g.toNonIndexed() : g;
      if (typeof reg === 'function') reg(n); else if (reg) pintarLiso(n, reg);
      for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
      pecas.push(n);
    };
    // rodas: aro e pneu nas tampas, banda de rodagem no costado (a de trás à esquerda está murcha)
    const roda = new THREE.CylinderGeometry(0.5, 0.5, 0.32, 18, 1);
    {
      const p = roda.attributes.position, uv = roda.attributes.uv, n = roda.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const tampa = Math.abs(n.getY(i)) > 0.5;
        const q = tampa ? uvRegiao(ATLAS.roda, p.getX(i) + 0.5, 0.5 - p.getZ(i)) : uvRegiao(ATLAS.pneu, uv.getX(i), uv.getY(i));
        uv.setXY(i, q[0], q[1]);
      }
    }
    // calota abaulada na frente, cubo fundo atrás; para-lama de borracha pendurado atrás de cada roda
    const calota = new THREE.CylinderGeometry(0.12, 0.2, 0.07, 12, 1);
    [eixoF, eixoT].forEach((ex) => [-1, 1].forEach((l) => {
      const murcha = ex === eixoT && l < 0, y = murcha ? 0.44 : 0.5;
      add(roda.clone(), null, { pos: [ex, y, l * (W / 2 - 0.2)], rot: [Math.PI / 2, 0, 0], esc: [1, 1, murcha ? 0.88 : 1] });
      add(calota.clone(), ATLAS.metal, { pos: [ex, y, l * (W / 2 - 0.2 + 0.16 + (ex === eixoF ? 0.035 : 0.005))], rot: [l * Math.PI / 2, 0, 0] });
      add(new THREE.BoxGeometry(0.02, 0.36, 0.36), ATLAS.preto, { pos: [ex - ONI.rArco - 0.06, 0.22, l * (W / 2 - 0.22)], rot: [0, 0, l < 0 && ex === eixoT ? 0.12 : 0] });
    }));
    // para-choques com a grelha na frente e atrás (UV pela face de fora)
    const uvPc = (frente) => (n) => {
      const p = n.attributes.position, nn = n.attributes.normal, uv = n.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const q = Math.abs(nn.getX(i)) > 0.5
          ? uvRegiao(ATLAS.pc, frente ? 0.5 - p.getZ(i) / (W + 0.06) : 0.5 + p.getZ(i) / (W + 0.06), (0.67 - p.getY(i)) / 0.3)
          : uvRegiao(ATLAS.cinza, 0.5, 0.5);
        uv.setXY(i, q[0], q[1]);
      }
    };
    [L / 2 + 0.02, -L / 2 - 0.02].forEach((x) => add(new THREE.BoxGeometry(0.2, 0.3, W + 0.06), uvPc(x > 0), { pos: [x, 0.52, 0] }));
    // porta da frente aberta: as folhas sanfonadas dobradas em V para fora nos dois batentes, e o degrau de fora
    const uvFolha = (n) => { const uv = n.attributes.uv; for (let i = 0; i < uv.count; i++) { const q = uvRegiao(ATLAS.folha, uv.getX(i), 1 - uv.getY(i)); uv.setXY(i, q[0], q[1]); } };
    const [pf0, pf1] = ONI.portaF, zf = W / 2 + 0.01;
    const folha = (ax, az, bx, bz) => add(new THREE.BoxGeometry(Math.hypot(bx - ax, bz - az), 2.05, 0.025), uvFolha,
      { pos: [(ax + bx) / 2, 1.5, (az + bz) / 2], rot: [0, -Math.atan2(bz - az, bx - ax), 0] });
    [[pf0, 1], [pf1, -1]].forEach(([jx, d]) => { folha(jx, zf, jx + d * 0.1, zf + 0.25); folha(jx + d * 0.1, zf + 0.25, jx + d * 0.2, zf); });
    add(new THREE.BoxGeometry(pf1 - pf0 - 0.1, 0.05, 0.16), ATLAS.cinza, { pos: [(pf0 + pf1) / 2, 0.34, W / 2 + 0.02] });
    // escada de teto na traseira (do lado esquerdo), com os pés na lataria, e o escapamento embaixo
    const xe = -L / 2 - 0.08;
    [-0.62, -0.96].forEach((z) => {
      add(new THREE.BoxGeometry(0.04, 2.0, 0.04), ATLAS.metal, { pos: [xe, 2.02, z] });
      add(new THREE.BoxGeometry(0.42, 0.04, 0.04), ATLAS.metal, { pos: [xe + 0.19, 3.04, z] });
      [1.15, 2.7].forEach((y) => add(new THREE.BoxGeometry(0.1, 0.03, 0.03), ATLAS.metal, { pos: [xe + 0.05, y, z] }));
    });
    for (let k = 0; k < 7; k++) add(new THREE.BoxGeometry(0.03, 0.03, 0.34), ATLAS.metal, { pos: [xe, 1.18 + k * 0.27, -0.79] });
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8, 1, true), ATLAS.preto, { pos: [-L / 2 + 0.02, 0.3, 0.85], rot: [0, 0, Math.PI / 2] });
    // alçapão de emergência do teto levantado (o de trás); o da frente segue fechado na textura
    add(new THREE.BoxGeometry(0.9, 0.04, 0.62), ATLAS.cinza, { pos: [-2.95, 3.12, 0.05], rot: [0, 0, -0.32] });
    [-1, 1].forEach((l) => {
      const braco = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(L / 2 - 0.35, 2.88, l * 1.18), new THREE.Vector3(L / 2 + 0.25, 2.98, l * 1.32), new THREE.Vector3(L / 2 + 0.55, 2.62, l * 1.36),
      ]), 8, 0.03, 5, false);
      add(braco, ATLAS.preto);
      add(new THREE.BoxGeometry(0.08, 0.5, 0.3), ATLAS.preto, { pos: [L / 2 + 0.57, 2.36, l * 1.36], rot: [0, l * 0.25, 0] });
      add(new THREE.BoxGeometry(0.03, 0.035, 0.95), ATLAS.preto, { pos: [L / 2 - 0.04, 1.36, l * 0.5], rot: [l * 0.35, 0, -0.1] });
    });
    add(new THREE.BoxGeometry(2.6, 0.26, 1.8), ATLAS.ar, { pos: [0.9, 3.02 + 0.12, 0] });
    return mergeGeometries(pecas);
  });
}

export function onibus(m, x, z, giro = 0, { cor = 0xb8b2a6, faixa = 0x2a7a5a } = {}) {
  const g = new THREE.Group();
  const { L, W } = ONI;
  const k = `onibus|${cor}|${faixa}`;
  if (!CACHE.has(k)) CACHE.set(k, new THREE.MeshStandardMaterial({ map: texOnibus(cor, faixa), roughness: 0.62, metalness: 0.15 }));
  peca(g, geoOnibus(), CACHE.get(k), 0, 0, 0);
  // letreiro de LED aceso na frente (linha e destino inventados) e o mostrador pequeno da linha atrás
  const led = (nome, texto, col) => matOrelhao(nome, () => {
    const t = texLetreiroLED(texto, col, 22);
    return new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.8 });
  });
  const placa = geo('letreiro', () => new THREE.PlaneGeometry(1.9, 0.34));
  peca(g, placa, led('ledOnibus', '2041  COPACABANA', 124), L / 2 - 0.08 + 0.005, 2.74, 0, 0, Math.PI / 2, 0.03);
  peca(g, placa, led('ledOnibusTras', '2041', 124), -L / 2 - 0.085, 2.56, 0, 0, -Math.PI / 2, 0).scale.setScalar(0.36);
  colocar(m, g, x, z, giro);
  solidos(m, g);
  colisao(m, x, z, giro, L / 2, W / 2);
  m.ponto(x - Math.sin(giro) * 3, z - Math.cos(giro) * 3);
  return g;
}

// --- mesa e cadeiras de plástico de boteco (algumas caídas, outras empilhadas) ----------------------
// As peças estão em moveis.js: a cadeira monobloco com braço e a mesa quadrada, amarelas (a maioria) ou vermelhas,
// com a cerveja inventada "ZERO GRAU" estampada; garrafa e copos às vezes em cima da mesa. r: sorteio (a vitrine fixa).
export function mesaBar(m, x, z, { cor = corBoteco(), cadeiras = 4, r = Math.random } = {}) {
  const g = criarMesaBar(cor, cadeiras, r);
  colocar(m, g, x, z, r() * 6.28);
  m.circulo(x, z, 0.45);
  return g;
}
export function pilhaCadeiras(m, x, z, cor = corBoteco()) {
  return colocar(m, criarPilhaCadeiras(cor), x, z, Math.random() * 6.28);
}

// --- botijões de gás ----------------------------------------------------------------------------
export function botijoes(m, x, z, n = 3, r = Math.random) {
  const g = criarBotijoes(n, r);
  colocar(m, g, x, z, r() * 6.28);
  m.circulo(x, z, 0.45);
  return g;
}

// --- barreira de concreto (perfil "New Jersey", o gelo baiano) ----------------------------------------------------
// A partir de foto de um gelo baiano (só a forma): concreto com o perfil New Jersey de quinas quebradas, pintado em
// blocos amarelo e preto desencontrados entre a parte de cima e a de baixo, a tinta gasta mostrando o concreto,
// lascas nas quinas, trincas, o rasgo de escoamento no pé, barro, pichação e as duas alças de ferro de içar em cima
// (ferrugem marrom em pontos, nada que lembre sangue). Uma malha e um material: geometria em cache por comprimento e
// um atlas de canvas 1024×256.
const BJ = { W: 1024, H: 256, alto: 0.82 };
const BJ_REG = { lado: [0, 0, 768, 256], ponta: [768, 0, 128, 256], ferro: [896, 0, 64, 64] };
const bjR = ([x, y, w, h]) => [(x + 1) / BJ.W, 1 - (y + h - 1) / BJ.H, (x + w - 1) / BJ.W, 1 - (y + 1) / BJ.H];
// perfil (meia largura no pé 0,3 m) com as quinas de cima quebradas
const PERFIL_JERSEY = [[-0.3, 0], [0.3, 0], [0.3, 0.07], [0.285, 0.09], [0.13, 0.3], [0.09, 0.79], [0.07, 0.82], [-0.07, 0.82], [-0.09, 0.79], [-0.13, 0.3], [-0.285, 0.09], [-0.3, 0.07]];
// pichação: letras altas e angulosas, sem texto de verdade
function pixoBarreira(g, x, y, w, h, cor, r, contorno) {
  const n = 4 + Math.floor(r() * 3), lw = w / n, tracos = [];
  for (let i = 0; i < n; i++) {
    const a0 = x + i * lw + lw * 0.12, a1 = x + (i + 1) * lw - lw * 0.12, pts = [];
    for (let j = 0, k = 3 + Math.floor(r() * 3); j < k; j++) pts.push([a0 + r() * (a1 - a0), y + (j % 2 ? h * (0.75 + r() * 0.25) : h * r() * 0.25)]);
    tracos.push(pts);
  }
  const risca = (largura, c) => { g.strokeStyle = c; g.lineWidth = largura; g.lineCap = 'square'; for (const p of tracos) { g.beginPath(); p.forEach(([a, b], j) => g[j ? 'lineTo' : 'moveTo'](a, b)); g.stroke(); } };
  if (contorno) risca(9, contorno);
  risca(4.5, cor);
}
function desenharBarreira(g) {
  const r = sorteio(3301);
  const [x0, y0, w, h] = BJ_REG.lado, yDe = (alt) => y0 + h * (1 - alt / BJ.alto);
  const concreto = (x, y, ww, hh) => {
    g.fillStyle = '#a49e92'; g.fillRect(x, y, ww, hh);
    for (let i = 0; i < (ww * hh) / 30; i++) { g.fillStyle = ['#8e887c', '#b6b0a4', '#7c766c', '#c2bcb0'][Math.floor(r() * 4)]; g.fillRect(x + r() * ww, y + r() * hh, 2, 2); }
  };
  const descascado = (cx, cy, rx, ry) => {   // placa de tinta que soltou: aparece o concreto
    g.save(); g.beginPath();
    for (let k = 0; k <= 10; k++) { const a = (k / 10) * 6.28, q = 0.6 + r() * 0.6; g.lineTo(cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q); }
    g.closePath(); g.clip();
    concreto(cx - rx * 1.3, cy - ry * 1.3, rx * 2.6, ry * 2.6);
    g.restore();
  };
  concreto(x0, y0, w, h);
  // blocos pintados: em cima (de 0,3 m ao topo) e embaixo (do pé a 0,3 m) desencontrados meio bloco; 4 blocos em 2 m
  const bloco = w / 4, AMARELO = '#d8a818', PRETO = '#1c1c1a';
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  for (let i = -1; i < 5; i++) {
    g.fillStyle = i % 2 ? PRETO : AMARELO; g.fillRect(x0 + i * bloco, yDe(BJ.alto), bloco, yDe(0.3) - yDe(BJ.alto));
    g.fillStyle = i % 2 ? AMARELO : PRETO; g.fillRect(x0 + i * bloco + bloco / 2, yDe(0.3), bloco, yDe(0) - yDe(0.3));
  }
  // tinta gasta: o concreto aparece nas quinas (topo, dobra a 0,3 m) e em placas soltas; o preto desbotado
  for (let i = 0; i < 30; i++) descascado(x0 + r() * w, yDe(BJ.alto) + r() * 6, 6 + r() * 16, 3 + r() * 5);
  for (let i = 0; i < 20; i++) descascado(x0 + r() * w, yDe(0.3) + (r() - 0.5) * 8, 5 + r() * 12, 3 + r() * 5);
  for (let i = 0; i < 7; i++) descascado(x0 + r() * w, y0 + r() * h, 3 + r() * 10, 2 + r() * 7);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(200,195,180,${0.05 + r() * 0.08})`; g.beginPath(); g.ellipse(x0 + r() * w, y0 + r() * h, 10 + r() * 40, 4 + r() * 14, 0, 0, 6.28); g.fill(); }
  // escorrido e barro no pé
  for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(50,46,40,${0.06 + r() * 0.1})`; g.fillRect(x0 + r() * w, yDe(BJ.alto), 2 + r() * 5, h * (0.2 + r() * 0.5)); }
  const pe = g.createLinearGradient(0, yDe(0), 0, yDe(0.22)); pe.addColorStop(0, 'rgba(66,54,40,0.85)'); pe.addColorStop(1, 'rgba(66,54,40,0)');
  g.fillStyle = pe; g.fillRect(x0, yDe(0.22), w, yDe(0) - yDe(0.22));
  // rasgo de escoamento no pé, no meio
  g.fillStyle = '#0e0e0c'; g.fillRect(x0 + w / 2 - 36, yDe(0.08), 72, yDe(0) - yDe(0.08));
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x0 + w / 2 - 36, yDe(0.08), 72, 2);
  // trincas
  for (let i = 0; i < 5; i++) {
    let x = x0 + r() * w, alt = 0.1 + r() * 0.6;
    g.beginPath(); g.moveTo(x, yDe(alt));
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 30; alt += 0.03 + r() * 0.05; g.lineTo(x, yDe(alt)); }
    g.strokeStyle = 'rgba(20,20,18,0.7)'; g.lineWidth = 1.3; g.stroke();
  }
  // pichação por cima da tinta
  pixoBarreira(g, x0 + w * 0.1, yDe(0.7), w * 0.2, yDe(0.42) - yDe(0.7), '#ecece6', r, 'rgba(20,20,20,0.5)');
  pixoBarreira(g, x0 + w * 0.62, yDe(0.66), w * 0.2, yDe(0.4) - yDe(0.66), '#2a4fae', r);
  // ferrugem escorrida curta das alças (a 1/4 e 3/4 do comprimento)
  for (const u of [0.25, 0.75]) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(112,72,38,${0.25 + r() * 0.25})`; g.fillRect(x0 + w * u - 8 + r() * 16, yDe(BJ.alto), 2 + r() * 2, 10 + r() * 24); }
  g.restore();
  // ponta: o mesmo esquema, amarelo em cima e preto embaixo, gasto
  {
    const [x, y, ww, hh] = BJ_REG.ponta, py = (alt) => y + hh * (1 - alt / BJ.alto);
    concreto(x, y, ww, hh);
    g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip();
    g.fillStyle = AMARELO; g.fillRect(x, py(BJ.alto), ww, py(0.3) - py(BJ.alto));
    g.fillStyle = PRETO; g.fillRect(x, py(0.3), ww, py(0) - py(0.3));
    for (let i = 0; i < 10; i++) descascado(x + r() * ww, y + r() * hh, 4 + r() * 10, 3 + r() * 8);
    const p2 = g.createLinearGradient(0, py(0), 0, py(0.22)); p2.addColorStop(0, 'rgba(66,54,40,0.85)'); p2.addColorStop(1, 'rgba(66,54,40,0)');
    g.fillStyle = p2; g.fillRect(x, py(0.22), ww, py(0) - py(0.22));
    g.restore();
  }
  { const [x, y, ww, hh] = BJ_REG.ferro; g.fillStyle = '#5a4a3a'; g.fillRect(x, y, ww, hh); for (let i = 0; i < 80; i++) { g.fillStyle = ['#6a4826', '#3a3430', '#8a6232'][Math.floor(r() * 3)]; g.fillRect(x + r() * ww, y + r() * hh, 2, 2); } }
}
let MAT_BARREIRA = null;
function matBarreira() {
  if (!MAT_BARREIRA) {
    const c = document.createElement('canvas'); c.width = BJ.W; c.height = BJ.H;
    desenharBarreira(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    MAT_BARREIRA = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
  }
  return MAT_BARREIRA;
}
function geoBarreira(comp) {
  return geo(`jersey2|${comp}`, () => {
    const P = PERFIL_JERSEY, pos = [], uv = [];
    const [l0, lv0, l1, lv1] = bjR(BJ_REG.lado), [p0, pv0, p1, pv1] = bjR(BJ_REG.ponta);
    const ul = (z) => l0 + ((z + comp / 2) / comp) * (l1 - l0), vl = (y) => lv0 + (y / BJ.alto) * (lv1 - lv0);
    // paredes: uma faixa por aresta do perfil (fora a de baixo), sombreado chapado por aresta
    for (let i = 1; i < P.length; i++) {
      const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length];
      const q = [[ax, ay, -comp / 2], [bx, by, -comp / 2], [bx, by, comp / 2], [ax, ay, comp / 2]];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...q[k]); uv.push(ul(q[k][2]), vl(q[k][1])); }
    }
    // tampas das pontas
    const tri = THREE.ShapeUtils.triangulateShape(P.map(([a, b]) => new THREE.Vector2(a, b)), []);
    for (const s of [1, -1]) {
      for (const t of tri) {
        for (const k of s > 0 ? t : [t[0], t[2], t[1]]) {
          const [a, b] = P[k];
          pos.push(a, b, (s * comp) / 2);
          uv.push(p0 + ((a * s + 0.3) / 0.6) * (p1 - p0), pv0 + (b / BJ.alto) * (pv1 - pv0));
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    // as duas alças de ferro de içar no topo
    const [f0, fv0, f1, fv1] = bjR(BJ_REG.ferro);
    const alcas = [-comp / 4, comp / 4].map((z) => {
      const a = new THREE.TorusGeometry(0.06, 0.012, 3, 6, Math.PI).toNonIndexed();
      const u = a.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, f0 + u.getX(i) * (f1 - f0), fv0 + u.getY(i) * (fv1 - fv0));
      a.rotateY(Math.PI / 2);
      a.translate(0, BJ.alto - 0.01, z);
      return a;
    });
    return mergeGeometries([g, ...alcas], false);
  });
}
export function barreira(m, x, z, giro = 0, comp = 2) {
  const g = new THREE.Group();
  const k = new THREE.Mesh(geoBarreira(comp), matBarreira());
  k.castShadow = k.receiveShadow = true;
  g.add(k);
  colocar(m, g, x, z, giro);
  solidos(m, g);
  colisao(m, x, z, giro, 0.3, comp / 2);
  return g;
}

// --- fita zebrada entre estacas -----------------------------------------------------------------
export function fitaZebrada(m, a, b, y = 0.95) {
  const g = new THREE.Group();
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  [a, b].forEach(([px, pz]) => { const e = cil(g, 0.03, 0.03, y + 0.1, mat(0xe8e2d0), px, (y + 0.1) / 2, pz, 6); e.castShadow = false; });
  const t = zebra([L / 0.5, 1]);
  const fita = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.08), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide, roughness: 0.6 }));
  fita.position.set((a[0] + b[0]) / 2, y - 0.05, (a[1] + b[1]) / 2);
  fita.rotation.y = -Math.atan2(dz, dx);
  fita.rotation.z = 0.02;
  g.add(fita);
  m.scene.add(g);
  return g;
}

// --- o que ficou para trás na fuga: malas, colchão, carrinho de supermercado ------------------------
export function malas(m, x, z, n = 2, r = Math.random, tipo, deitada) {
  const g = criarMalas(n, r, tipo, deitada);
  colocar(m, g, x, z, 0);
  return g;
}
// colchão de solteiro largado (colchao.js): jacquard bege ou listrado, com cobertor e travesseiro ou sem.
// forma: 0 a 2 (sem ela, sorteia)
export function colchao(m, x, z, giro = Math.random() * 6.28, forma) {
  const g = new THREE.Group();
  g.add(criarColchao(forma));
  colocar(m, g, x, z, giro);
  return g;
}
// carrinho de supermercado largado (carrinho.js). jeito: 0 vazio em pé, 1 de catador (papelão e sacolas),
// 2 tombado; sem ele, sorteia (40% tombado, como antes)
export function carrinho(m, x, z, giro = Math.random() * 6.28, jeito) {
  return colocar(m, criarCarrinho(jeito), x, z, giro);
}

// --- chão: papéis espalhados (uma malha só), bueiro, faixa de pedestre ------------------------------
export function papeis(m, x0, x1, z0, z1, n = 40, r = Math.random) {   // papeis.js: folhas, jornal, bolas amassadas
  const k = criarPapeis(x0, x1, z0, z1, n, r);
  m.scene.add(k);
  return k;
}
// bueiro (bueiro.js): tampão de ferro no aro e remendo de asfalto; aberto (20%) com o tampão arrastado de lado
export function bueiro(m, x, z, aberto, giro = Math.random() * 6.28) {
  const k = criarBueiro(aberto);
  k.position.set(x, 0, z);
  k.rotation.y = giro;
  m.scene.add(k);
  return k;
}
// faixa de pedestre: as listras correm no sentido da rua (eixo) e se repetem de b0 a b1 atravessando a rua.
// eixo 'x': rua ao longo de x, listras em x = a;  eixo 'z': rua ao longo de z, listras em z = a
export function faixaPedestre(m, a, b0, b1, comp = 3, passo = 0.9, eixo = 'x') {
  const b = mat(0xd8d4c6, { roughness: 0.9 });
  const g = eixo === 'x' ? geo(`faixa-x${comp}`, () => new THREE.PlaneGeometry(comp, 0.45)) : geo(`faixa-z${comp}`, () => new THREE.PlaneGeometry(0.45, comp));
  for (let t = b0; t <= b1 + 1e-6; t += passo) {
    const f = new THREE.Mesh(g, b);
    f.rotation.x = -Math.PI / 2;
    if (eixo === 'x') f.position.set(a, 0.022, t); else f.position.set(t, 0.022, a);
    m.scene.add(f);
  }
}

// --- árvores: amendoeira-da-praia e oiti ------------------------------------------------------------------
// Amendoeira (Terminalia catappa), a da orla: tronco reto que abre em andares de galhos quase horizontais e a copa
// larga em pratos, de folha grande em roseta, parte delas vermelha. Oiti (Licania tomentosa), a árvore de rua mais
// comum do Rio: tronco escuro que se divide baixo em pernadas e copa redonda, densa e escura.
// As duas nascem num canteiro de calçada (gola de concreto e terra com folha caída) e mostram a raiz.
// A copa não é esfera: são poucos cartões cruzados com um atlas de folhas em canvas, recortado por alphaTest. Cada
// cartão tem as duas faces na geometria e a normal apontando para fora da copa, então a luz (e a luz assada do mapa)
// sombreia a copa como um volume. Por árvore: 2 malhas (madeira com o canteiro, e folhas) e 2 materiais. A geometria
// fica em cache por forma (3 esqueletos fixos) e tom (célula do atlas); a altura entra na escala do grupo.
function sorteio(s) {
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// leva o uv (0..1) de uma geometria para um retângulo do atlas
function noAtlas(g, u0, v0, u1, v1) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  return g;
}
// cilindro aberto de a até b (galho, pernada, raiz), com o uv na casca
function ramo(a, b, r0, r1, seg, casca) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true);
  g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate(a.x, a.y, a.z);
  return noAtlas(g, ...casca);
}

// atlas de folhas, 4×2 células de 256 px. Linha de cima: amendoeira (verde, verde de folha nova, verde com folhas
// vermelhas, vermelha de outono). Linha de baixo: oiti em tons claros e neutros, que a cor do material tinge.
const FOLHAS = { col: 4, lin: 2 };
function texFolhas() {
  return tex('folhasArvore', 1024, 512, (g) => {
    const r = sorteio(7);
    const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;
    function folha(x, y, ang, comp, larg, cor, larga) {
      g.save(); g.translate(x, y); g.rotate(ang);
      // amendoeira: obovada, larga e redonda perto da ponta; oiti: elíptica e pontuda
      const lado = (s) => (larga
        ? (g.bezierCurveTo(comp * 0.22, s * larg * 0.28, comp * 0.55, s * larg * 0.62, comp * 0.84, s * larg * 0.44), g.bezierCurveTo(comp * 0.98, s * larg * 0.32, comp * 1.02, s * larg * 0.06, comp, 0))
        : g.bezierCurveTo(comp * 0.25, s * larg * 0.45, comp * 0.6, s * larg * 0.55, comp, 0));
      g.beginPath(); g.moveTo(0, 0); lado(-1); g.lineTo(0, 0); lado(1); g.closePath();
      g.fillStyle = cor; g.fill();
      g.fillStyle = 'rgba(0,0,0,0.16)';   // meia folha na sombra da nervura
      g.beginPath(); g.moveTo(0, 0); lado(1); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,250,210,0.22)'; g.lineWidth = larga ? 1.4 : 0.8;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(comp * 0.94, 0); g.stroke();
      g.restore();
    }
    function celula(c, l, pintar) {
      g.save(); g.translate(c * 256, l * 256);
      // miolo escuro e irregular: a copa não fica rala de longe (o mipmap média o alfa)
      g.fillStyle = pintar.miolo; g.beginPath();
      for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI * 2, rr = 78 + r() * 24; g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr * 0.9); }
      g.fill();
      pintar.folhas();
      g.restore();
    }
    // um ponto dentro da mancha da copa (mais denso no meio, borda recortada)
    const ponto = (raio) => { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * raio; return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d * 0.9]; };
    // amendoeira: rosetas de 5 a 8 folhas grandes; cor(i) dá a cor de cada folha
    const amendoeira = (c, cor) => celula(c, 0, {
      miolo: hsl(105, 40, 13),
      folhas() {
        for (let k = 0; k < 2; k++) for (let n = 0; n < 46; n++) {
          const [x, y] = ponto(k ? 92 : 78), q = 5 + Math.floor(r() * 4), a0 = r() * 6.28;
          for (let i = 0; i < q; i++) folha(x, y, a0 + (i / q) * 6.28 + (r() - 0.5) * 0.4, 28 + r() * 14, 20 + r() * 8, cor(k), true);
        }
      },
    });
    const verde = (h, l) => (k) => hsl(h + r() * 14, 38 + r() * 18, (k ? l : l - 9) + r() * 9);
    amendoeira(0, verde(96, 30));
    amendoeira(1, verde(90, 34));
    amendoeira(2, (k) => (r() < 0.1 ? (r() < 0.6 ? hsl(10 + r() * 16, 58, 34 + r() * 8) : hsl(40 + r() * 8, 60, 44)) : verde(96, 30)(k)));
    amendoeira(3, (k) => (r() < 0.55 ? hsl(8 + r() * 22, 50 + r() * 14, (k ? 32 : 26) + r() * 10) : r() < 0.45 ? hsl(38 + r() * 8, 56, 40) : verde(92, 30)(k)));
    // oiti: folhinhas elípticas e densas, em tons claros (o material tinge)
    for (let c = 0; c < 4; c++) celula(c, 1, {
      miolo: hsl(95, 12, 30 + c * 3),
      folhas() {
        for (let n = 0; n < 700; n++) {
          const [x, y] = ponto(n < 250 ? 80 : 98);
          folha(x, y, r() * 6.28, 14 + r() * 8, 7 + r() * 3, hsl(80 + r() * 25, 14 + r() * 14, 46 + c * 6 + r() * 22), false);
        }
      },
    });
  });
}
// célula c (0..3) da linha l (0 amendoeira, 1 oiti) em [u0, v0, u1, v1] (o canvas sobe virado: linha 0 em cima)
const celulaFolha = (c, l) => [c / FOLHAS.col + 0.004, 1 - (l + 1) / FOLHAS.lin + 0.008, (c + 1) / FOLHAS.col - 0.004, 1 - l / FOLHAS.lin - 0.008];

// atlas da madeira e do canteiro (512 px): casca da amendoeira, casca do oiti, concreto da gola, terra com folhas
const MADEIRA = { amendoeira: [0, 0, 0.25, 1], oiti: [0.25, 0, 0.5, 1], gola: [0.5, 0.5, 1, 1], terra: [0.5, 0, 1, 0.5] };
function texMadeira() {
  return tex('madeiraArvore', 512, 512, (g) => {
    const r = sorteio(11);
    // casca da amendoeira: cinza acastanhada, fissuras verticais finas, líquen claro
    g.fillStyle = '#857766'; g.fillRect(0, 0, 128, 512);
    for (let i = 0; i < 46; i++) {
      const x = r() * 128, w = 1 + r() * 2.5;
      g.strokeStyle = `rgba(40,30,22,${0.25 + r() * 0.35})`; g.lineWidth = w;
      g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) g.lineTo(x + (r() - 0.5) * 6, y); g.stroke();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? 'rgba(170,175,150,0.35)' : 'rgba(120,110,95,0.4)'; g.beginPath(); g.ellipse(r() * 128, r() * 512, 2 + r() * 6, 2 + r() * 9, 0, 0, 6.3); g.fill(); }
    // casca do oiti: escura, em placas pequenas e rugosas
    g.fillStyle = '#3d332b'; g.fillRect(128, 0, 128, 512);
    for (let y = 0; y < 512; y += 9 + r() * 8) for (let x = 128; x < 256; x += 10 + r() * 12) {
      g.fillStyle = `rgba(${70 + r() * 40},${58 + r() * 30},${46 + r() * 24},0.6)`; g.fillRect(x, y, 6 + r() * 10, 4 + r() * 6);
    }
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(15,10,8,0.6)'; g.lineWidth = 1.5; const x = 128 + r() * 128; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 10, 512); g.stroke(); }
    // gola de concreto: cinza claro, encardida embaixo, com respingo de terra
    const gc = g.createLinearGradient(0, 0, 0, 256); gc.addColorStop(0, '#9c968b'); gc.addColorStop(0.7, '#8c8579'); gc.addColorStop(1, '#6e6457');
    g.fillStyle = gc; g.fillRect(256, 0, 256, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(60,55,50,0.18)' : 'rgba(230,225,215,0.18)'; g.fillRect(256 + r() * 256, r() * 256, 2, 2); }
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(70,60,48,0.25)'; g.beginPath(); g.ellipse(256 + r() * 256, 150 + r() * 106, 8 + r() * 26, 4 + r() * 10, 0, 0, 6.3); g.fill(); }
    // terra: marrom com grão, pedrinha e folha caída (verde seca, amarela e vermelha)
    g.fillStyle = '#4a3726'; g.fillRect(256, 256, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(25,16,10,0.35)' : v < 0.9 ? 'rgba(110,85,60,0.3)' : 'rgba(170,160,140,0.6)'; g.fillRect(256 + r() * 256, 256 + r() * 256, 1 + r() * 2.5, 1 + r() * 2.5); }
    for (let i = 0; i < 26; i++) {
      const x = 270 + r() * 228, y = 270 + r() * 228, a = r() * 6.28, c = r();
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = c < 0.4 ? '#9a3a1e' : c < 0.7 ? '#b08a30' : '#5b6a34';
      g.beginPath(); g.ellipse(0, 0, 13 + r() * 9, 6 + r() * 3, 0, 0, 6.3); g.fill();
      g.strokeStyle = 'rgba(40,20,10,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, 0); g.lineTo(14, 0); g.stroke();
      g.restore();
    }
  });
}
const matMadeira = () => {
  if (!CACHE.has('madeiraArvore')) CACHE.set('madeiraArvore', new THREE.MeshStandardMaterial({ map: texMadeira(), roughness: 0.95 }));
  return CACHE.get('madeiraArvore');
};
// folha: recorte por alphaTest e um brilho próprio bem fraco (à noite a copa lê verde contra o céu, não uma bolha
// preta). tinta: a cor que tinge (o oiti usa as cores de cada mapa; a amendoeira já vem colorida)
function matFolhas(tinta = 0xffffff) {
  const k = `folhasArvore|${tinta}`;
  if (!CACHE.has(k)) {
    const t = texFolhas();
    CACHE.set(k, new THREE.MeshStandardMaterial({ map: t, color: tinta, alphaTest: 0.45, roughness: 0.85, emissive: tinta, emissiveMap: t, emissiveIntensity: 0.16 }));
  }
  return CACHE.get(k);
}

// cartão de folhas com as duas faces; a normal sai do centro da copa (um pouco para cima)
function cartao(lista, w, h, celula, pos, rx, ry, rz, centro) {
  const g = noAtlas(new THREE.PlaneGeometry(w, h), ...celula);
  g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry);
  g.translate(pos.x, pos.y, pos.z);
  const p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) - centro.x, (p.getY(i) - centro.y) * 1.4 + 0.5, p.getZ(i) - centro.z).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  const verso = g.clone(), idx = verso.index.array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  lista.push(g, verso);
}

// canteiro: gola quadrada de concreto, terra e as raízes que saem do tronco
function canteiro(lista, casca, raizes, rBase, sorte) {
  const lado = 1.3, e = 0.09, alto = 0.1;
  [[0, lado / 2 - e / 2, lado, e], [0, -lado / 2 + e / 2, lado, e], [lado / 2 - e / 2, 0, e, lado - 2 * e], [-lado / 2 + e / 2, 0, e, lado - 2 * e]].forEach(([x, z, w, d]) => {
    const b = noAtlas(new THREE.BoxGeometry(w, alto, d), ...MADEIRA.gola);
    b.translate(x, alto / 2, z);
    lista.push(b);
  });
  const terra = noAtlas(new THREE.PlaneGeometry(lado - 2 * e, lado - 2 * e), ...MADEIRA.terra);
  terra.rotateX(-Math.PI / 2); terra.translate(0, 0.045, 0);
  lista.push(terra);
  const a0 = sorte() * 6.28;
  for (let i = 0; i < raizes; i++) {
    const a = a0 + (i / raizes) * 6.28 + (sorte() - 0.5) * 0.6, L = 0.42 + sorte() * 0.14;
    lista.push(ramo(new THREE.Vector3(Math.cos(a) * rBase * 0.4, 0.2, Math.sin(a) * rBase * 0.4), new THREE.Vector3(Math.cos(a) * L, 0.02, Math.sin(a) * L), 0.1, 0.03, 4, casca));
  }
}

// esqueleto da amendoeira de 4 m (forma 0..2): eixo do tronco e os galhos dos três andares
const AMENDOEIRA_REF = 4;
function esqueletoAmendoeira(forma) {
  return geo(`amendoeiraEsq|${forma}`, () => {
    const r = sorteio(101 + forma * 17);
    const topo = 4.2, lx = (r() - 0.5) * 0.4, lz = (r() - 0.5) * 0.4;
    const eixo = (y) => new THREE.Vector3(lx * (y / topo) ** 1.5, y, lz * (y / topo) ** 1.5);
    const andares = [[2.6, 1.95, 0.08], [3.3, 1.65, 0.065], [3.95, 1.25, 0.05]].map(([y, comp, r0], k) => {
      const a0 = r() * 6.28 + k * 1.05;
      return [0, 1, 2].map((i) => {
        const az = a0 + (i / 3) * 6.28 + (r() - 0.5) * 0.7, L = comp * (0.82 + r() * 0.34);
        const a = eixo(y + (r() - 0.5) * 0.15);
        const b = a.clone().add(new THREE.Vector3(Math.cos(az) * L, 0.22 + r() * 0.25, Math.sin(az) * L));
        return { a, b, az, L, r0 };
      });
    });
    return { topo, eixo, andares };
  });
}
function geoAmendoeira(forma, tom, vermelha) {
  const esq = esqueletoAmendoeira(forma);
  const madeira = geo(`amendoeiraMadeira|${forma}`, () => {
    const lista = [], casca = MADEIRA.amendoeira, r = sorteio(301 + forma);
    const perfil = [[0.3, 0], [0.23, 0.12], [0.19, 0.45], [0.17, 1.4], [0.14, 2.6], [0.1, 3.4], [0.06, esq.topo]].map(([rr, y]) => new THREE.Vector2(rr, y));
    const tronco = noAtlas(new THREE.LatheGeometry(perfil, 7), ...casca);
    const p = tronco.attributes.position;
    for (let i = 0; i < p.count; i++) { const e = esq.eixo(p.getY(i)); p.setX(i, p.getX(i) + e.x); p.setZ(i, p.getZ(i) + e.z); }
    tronco.computeVertexNormals();
    lista.push(tronco);
    esq.andares.flat().forEach(({ a, b, r0 }) => lista.push(ramo(a, b, r0, 0.025, 5, casca)));
    canteiro(lista, casca, 4, 0.3, r);
    return mergeGeometries(lista.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  });
  const folhas = geo(`amendoeiraFolhas|${forma}|${tom}|${vermelha}`, () => {
    const lista = [], r = sorteio(501 + forma * 7 + tom), centro = esq.eixo(3.2).setY(3.2);
    // a amendoeira de outono tem um galho (às vezes dois) quase todo vermelho; o resto mistura os tons verdes
    const vermelhos = vermelha ? [`0|${Math.floor(r() * 3)}`, r() < 0.5 ? `1|${Math.floor(r() * 3)}` : ''] : [];
    let ramoAgora = '';
    const cel = () => celulaFolha(vermelhos.includes(ramoAgora) && r() < 0.85 ? 3 : (r() < 0.75 ? tom : (tom + 1) % 3), 0);
    esq.andares.forEach((andar, n) => andar.forEach(({ a, b, az }, i) => {
      ramoAgora = `${n}|${i}`;
      // prato de folhas na ponta (quase deitado), dois cartões em pé cruzados e um prato no meio do galho
      const ponta = a.clone().lerp(b, 0.82).add(new THREE.Vector3(0, 0.12, 0));
      cartao(lista, 2.8 - n * 0.3, 2.4 - n * 0.25, cel(), ponta, -Math.PI / 2 + (r() - 0.5) * 0.3, -az, (r() - 0.5) * 0.3, centro);
      cartao(lista, 2.4 - n * 0.2, 1.05, cel(), ponta.clone().add(new THREE.Vector3(0, 0.1, 0)), 0, -az + Math.PI / 2, 0, centro);
      cartao(lista, 2.0 - n * 0.2, 0.95, cel(), ponta.clone().add(new THREE.Vector3(0, 0.05, 0)), 0, -az + (r() - 0.5) * 0.6, 0, centro);
      if (n < 2) cartao(lista, 2.0, 1.7, cel(), a.clone().lerp(b, 0.42).add(new THREE.Vector3(0, 0.18, 0)), -Math.PI / 2 + (r() - 0.5) * 0.4, -az + 0.8, 0, centro);
    }));
    ramoAgora = '';
    // coroa no alto do tronco
    const topo = esq.eixo(esq.topo).setY(esq.topo + 0.15);
    cartao(lista, 2.8, 2.4, cel(), topo, -Math.PI / 2 + 0.1, r() * 3, 0.08, centro);
    cartao(lista, 2.3, 1.15, cel(), topo.clone().add(new THREE.Vector3(0, 0.1, 0)), 0, r() * 3, 0, centro);
    cartao(lista, 2.3, 1.15, cel(), topo.clone().add(new THREE.Vector3(0, 0.1, 0)), 0, r() * 3 + 1.6, 0, centro);
    return mergeGeometries(lista, false);
  });
  return { madeira, folhas };
}

// monta a árvore: madeira e folhas num grupo na escala da altura
function plantar(m, x, z, { madeira, folhas }, matFolha, escala, raio) {
  const g = new THREE.Group();
  peca(g, madeira, matMadeira(), 0, 0, 0);
  peca(g, folhas, matFolha, 0, 0, 0);
  g.scale.setScalar(escala);
  colocar(m, g, x, z, Math.random() * 6.28);
  m.circulo(x, z, raio);
  return g;
}

export function amendoeira(m, x, z, { altura = 3.6 + Math.random() * 1.6, vermelha = Math.random() < 0.45 } = {}) {
  const forma = Math.floor(Math.random() * 3), tom = Math.floor(Math.random() * 3);
  // altura: onde a copa começa a abrir (a de 4 m de referência tem o primeiro andar a 2,65 m e o topo a ~4,7 m)
  return plantar(m, x, z, geoAmendoeira(forma, tom, vermelha), matFolhas(), altura / AMENDOEIRA_REF + 0.08, 0.3);
}

// --- oiti: tronco curto que se divide em pernadas e copa redonda de cartões ---------------------------------
const OITI_REF = 3;
function geoOiti(forma) {
  return {
    madeira: geo(`oitiMadeira|${forma}`, () => {
      const lista = [], casca = MADEIRA.oiti, r = sorteio(701 + forma);
      const forquilha = 1.35;
      const perfil = [[0.27, 0], [0.2, 0.12], [0.17, 0.5], [0.16, forquilha], [0.11, forquilha + 0.35]].map(([rr, y]) => new THREE.Vector2(rr, y));
      lista.push(noAtlas(new THREE.LatheGeometry(perfil, 7), ...casca));
      const a0 = r() * 6.28;
      [0, 1, 2].forEach((i) => {
        const az = a0 + (i / 3) * 6.28 + (r() - 0.5) * 0.6, abre = 0.55 + r() * 0.4;
        const a = new THREE.Vector3(0, forquilha - 0.1, 0);
        const b = new THREE.Vector3(Math.cos(az) * abre, forquilha + 1.1 + r() * 0.4, Math.sin(az) * abre);
        lista.push(ramo(a, b, 0.11, 0.05, 5, casca));
        const c = b.clone().add(new THREE.Vector3(Math.cos(az + 0.6) * 0.5, 0.55, Math.sin(az + 0.6) * 0.5));
        lista.push(ramo(b, c, 0.05, 0.02, 4, casca));
      });
      canteiro(lista, casca, 3, 0.27, r);
      return mergeGeometries(lista.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    }),
    folhas: geo(`oitiFolhas|${forma}`, () => {
      const lista = [], r = sorteio(901 + forma * 13);
      const centro = new THREE.Vector3(0, OITI_REF + 0.75, 0);
      const cel = () => celulaFolha(Math.floor(r() * 4), 1);
      // casca de cartões numa cúpula (mais larga que alta), com o miolo cheio
      const n = 11;
      for (let i = 0; i < n; i++) {
        const y = 1 - (i + 0.5) / n * 1.6, rr = Math.sqrt(Math.max(0, 1 - y * y)), az = i * 2.4 + r() * 0.4;
        const p = new THREE.Vector3(Math.cos(az) * rr * 1.55, y * 1.0, Math.sin(az) * rr * 1.55).add(centro);
        cartao(lista, 1.9 + r() * 0.4, 1.6 + r() * 0.3, cel(), p, (r() - 0.5) * 0.5 - y * 0.9, -az + Math.PI / 2, (r() - 0.5) * 0.4, centro);
      }
      cartao(lista, 3.0, 2.5, cel(), centro.clone().add(new THREE.Vector3(0, 0.3, 0)), -Math.PI / 2, r() * 3, 0, centro);
      cartao(lista, 3.0, 2.2, cel(), centro, 0, r() * 3, 0, centro);
      cartao(lista, 3.0, 2.2, cel(), centro, 0, r() * 3 + 1.57, 0, centro);
      cartao(lista, 2.4, 2.0, cel(), centro.clone().add(new THREE.Vector3(0, -0.55, 0)), -Math.PI / 2, r() * 3, 0, centro);
      return mergeGeometries(lista, false);
    }),
  };
}
// cores: as do mapa (o tom médio, clareado, tinge as folhas claras do atlas)
export function oiti(m, x, z, { cores = [0x1f3a24, 0x2a4a2c], altura = 3 } = {}) {
  const tinta = new THREE.Color(cores[0]).lerp(new THREE.Color(cores[1] ?? cores[0]), 0.5).multiplyScalar(2.6);
  const g = plantar(m, x, z, geoOiti(Math.floor(Math.random() * 3)), matFolhas(tinta.getHex()), altura / OITI_REF, 0.35);
  m.solidos.push(g.children[0]);   // o tronco segura tiro e visão
  return g;
}

// --- calçada na frente de um prédio (lado sul) e peças espalhadas por um mapa aberto ----------------------
// Toda peça só entra se o lugar estiver livre (m.livre): nada trombando em parede, carro, mesa ou no começo.
const BOTECOS = ['BAR', 'BOTECO', 'PADARIA', 'CHOPERIA', 'SORVETES', 'LANCHONETE', 'PENSÃO', 'BAR DA LAPA', 'BOTEQUIM', 'BAR DO MIRANTE', 'CAFÉ', 'QUIOSQUE'];
const entre = (a, b) => a + Math.random() * (b - a);
export function calcada(m, cx, cz, w, d, nome) {
  const zf = cz + d / 2 + 1.3;
  const por = (f, x, z, r, ...args) => { if (m.livre(x, z, r)) f(m, x, z, ...args); };
  if (Math.random() < 0.7) por(lixeira, cx - w / 2 + 0.9, zf + 0.3, 0.4, 0);
  if (Math.random() < 0.2) por(orelhao, cx + w / 2 - 0.9, zf + 0.4, 0.6, Math.PI);
  else if (Math.random() < 0.35) por(botijoes, cx + w / 2 - 0.8, cz + d / 2 + 0.75, 0.6, 2 + Math.floor(Math.random() * 3));
  if (BOTECOS.includes(nome) && Math.random() < 0.85) {
    por(mesaBar, cx - 1.3, zf + 0.7, 0.9);
    if (Math.random() < 0.6) por(mesaBar, cx + 1.4, zf + 1.0, 0.9);
    if (Math.random() < 0.5) por(pilhaCadeiras, cx + entre(-w / 3, w / 3), cz + d / 2 + 0.6, 0.5);
  }
  const q = Math.random();
  if (q < 0.3) por(malas, cx + entre(-w / 3, w / 3), zf + 1.4, 0.8, 1 + Math.floor(Math.random() * 3));
  else if (q < 0.42) por(colchao, cx + entre(-w / 3, w / 3), zf + 1.2, 1.1);
  else if (q < 0.54) por(carrinho, cx + entre(-w / 3, w / 3), zf + 1.3, 0.6);
  papeis(m, cx - w / 2, cx + w / 2, cz + d / 2 + 0.4, cz + d / 2 + 4, 12);
}

// itens: [[peso, raio, (m, x, z) => ...], ...]  (n peças sorteadas em lugares livres da área [x0, x1, z0, z1])
export function espalhar(m, { area: [x0, x1, z0, z1], n = 12, itens }) {
  const total = itens.reduce((soma, it) => soma + it[0], 0);
  let feitos = 0;
  for (let k = 0; k < n * 8 && feitos < n; k++) {
    const x = entre(x0, x1), z = entre(z0, z1);
    let p = Math.random() * total, item = itens[0];
    for (const it of itens) { p -= it[0]; if (p <= 0) { item = it; break; } }
    if (!m.livre(x, z, item[1])) continue;
    item[2](m, x, z);
    feitos++;
  }
}
