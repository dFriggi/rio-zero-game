// Peças das barricadas da borda (m.barricadas em kitMapa.js): o contêiner largado e o muro de sacos de areia.
//   contêiner: o de 20 pés (6 × 2,6 × 2,4 m), chapa corrugada (relevo no mapa normal), colunas de canto, trilhos de
//              cima e de baixo, portas com as quatro barras de trava e as alças, código pintado (inventado), placa,
//              tinta desbotada, ferrugem marrom em pontos e escorrida curta, amassados, barro no pé e pichação baixa.
//              Um atlas de canvas 1024×512 por cor (o relevo é um só para todas) e uma geometria em cache.
//   sacos:     muro de 4 × 1,1 m de sacos de ráfia branca e bege, juta e ráfia verde, desencontrados em quatro
//              fiadas, com as pontas amarradas, barro, costura, estampa apagada e um saco rasgado com a areia no chão.
//              Três arrumações em cache e um atlas 512×512.
// Cada peça é uma malha e um material: o mapa junta todas num desenho por material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// retângulo do atlas em pixels → [u0, v0, u1, v1], com meio pixel de folga
const regiao = (W, H) => ([x, y, w, h]) => [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
function noRetangulo(geo, R, de = 0, ate = geo.attributes.uv.count) {
  const uv = geo.attributes.uv;
  for (let i = de; i < ate; i++) uv.setXY(i, R[0] + uv.getX(i) * (R[2] - R[0]), R[1] + uv.getY(i) * (R[3] - R[1]));
  return geo;
}
// tira tudo menos posição, normal e uv (para juntar)
function limpar(geo) { for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n); return geo; }
// pichação: letras altas e angulosas, sem texto de verdade
function pixo(g, x, y, w, h, cor, r, contorno, largura = 3) {
  const n = 4 + Math.floor(r() * 3), lw = w / n, tracos = [];
  for (let i = 0; i < n; i++) {
    const x0 = x + i * lw + lw * 0.12, x1 = x + (i + 1) * lw - lw * 0.12, pts = [];
    for (let j = 0, k = 3 + Math.floor(r() * 3); j < k; j++) pts.push([x0 + r() * (x1 - x0), y + (j % 2 ? h * (0.75 + r() * 0.25) : h * r() * 0.25)]);
    tracos.push(pts);
  }
  const risca = (largura, c) => { g.strokeStyle = c; g.lineWidth = largura; g.lineCap = 'square'; for (const p of tracos) { g.beginPath(); p.forEach(([a, b], j) => g[j ? 'lineTo' : 'moveTo'](a, b)); g.stroke(); } };
  if (contorno) risca(largura * 2, contorno);
  risca(largura, cor);
}
const ferrugem = ['#4a3420', '#6a4826', '#8a6232', '#5a4024', '#7a5430'];   // marrom alaranjado, longe do vermelho
function manchas(g, x, y, raio, r, n, cores = ferrugem) {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = r() * raio;
    g.fillStyle = cores[Math.floor(r() * cores.length)]; g.globalAlpha = 0.4 + r() * 0.5;
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 0.8 + r() * 2.6, 0, 6.28); g.fill();
  }
  g.globalAlpha = 1;
}

// --- contêiner ---------------------------------------------------------------------------------------------------
const CW = 1024, CH = 512, rc = regiao(CW, CH);
const CR = {
  lado: [0, 0, 1024, 256],       // parede comprida, 6 × 2,6 m
  teto: [0, 256, 512, 256],      // 6 × 2,4 m
  portas: [512, 256, 224, 256],  // ponta das portas, 2,4 × 2,6 m
  fundo: [736, 256, 224, 256],   // a outra ponta
  metal: [960, 256, 64, 128],    // colunas e trilhos
  barra: [960, 384, 64, 128],    // barras de trava e alças
};
// relevo (0..1) da chapa corrugada em cada retângulo
function relevoConteiner(x, y) {
  const trap = (t) => (t < 0.32 ? 1 : t < 0.5 ? 1 - (t - 0.32) / 0.18 : t < 0.82 ? 0 : (t - 0.82) / 0.18);
  if (y < 256) return trap(((x / 1024) * 24) % 1);                                             // lado: 24 ondas
  if (x < 512) return 0.5 + 0.5 * Math.sin((x / 512) * Math.PI * 2 * 14);                         // teto: ondas rasas
  if (x < 736) { const u = (x - 512) / 224; if (Math.abs(u - 0.5) < 0.02) return 0; return trap(((u % 0.5) * 2 * 5) % 1) * 0.8 + 0.1; }   // portas
  if (x < 960) return trap((((x - 736) / 224) * 10) % 1);                                         // fundo
  return 0.5;
}
let NORMAL_CONT = null;
function normalConteiner() {
  if (NORMAL_CONT) return NORMAL_CONT;
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const g = c.getContext('2d'), img = g.createImageData(CW, CH);
  const h = new Float32Array(CW * CH);
  // o relevo só muda com x dentro de cada faixa (y < 256 e o resto): a linha igual à de cima é copiada em vez de
  // recalculada, e a linha do mapa normal também, quando ela e as vizinhas estão na mesma faixa (mesmo resultado)
  const faixa = (y) => Math.min(CH - 1, Math.max(0, y)) < 256;
  for (let y = 0; y < CH; y++) {
    if (y > 0 && faixa(y) === faixa(y - 1)) { h.copyWithin(y * CW, (y - 1) * CW, y * CW); continue; }
    for (let x = 0; x < CW; x++) h[y * CW + x] = relevoConteiner(x, y);
  }
  const at = (x, y) => h[Math.min(CH - 1, Math.max(0, y)) * CW + Math.min(CW - 1, Math.max(0, x))];
  for (let y = 0; y < CH; y++) {
    const igual = y > 0 && faixa(y - 2) === faixa(y - 1) && faixa(y - 1) === faixa(y) && faixa(y) === faixa(y + 1);
    if (igual) { img.data.copyWithin(y * CW * 4, (y - 1) * CW * 4, y * CW * 4); continue; }
    for (let x = 0; x < CW; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2, dy = (at(x, y + 1) - at(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), i = (y * CW + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  NORMAL_CONT = new THREE.CanvasTexture(c);
  return NORMAL_CONT;
}
function desenharConteiner(g, cor) {
  const r = semente(4409 + cor % 9973);
  const base = new THREE.Color(cor), css = (k, a = 1) => `rgba(${Math.round(lim(base.r * k) * 255)},${Math.round(lim(base.g * k) * 255)},${Math.round(lim(base.b * k) * 255)},${a})`;
  g.fillStyle = css(1); g.fillRect(0, 0, CW, CH);
  // a onda da chapa também na cor (luz em cima da onda, sombra no fundo)
  for (let x = 0; x < 960; x++) for (const [y0, y1] of [[0, 256], [256, 512]]) {
    if (y0 === 256 && x < 512) continue;
    const hgt = relevoConteiner(x, y0);
    g.fillStyle = hgt > 0.9 ? 'rgba(255,255,255,0.05)' : hgt < 0.1 ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.05)';
    g.fillRect(x, y0, 1, y1 - y0);
  }
  for (let x = 0; x < 512; x += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + 0.05 * Math.sin((x / 512) * Math.PI * 2 * 14)})`; g.fillRect(x, 256, 2, 256); }
  // tinta desbotada pelo sol (mais em cima) e manchas de tom
  for (const [x, y, w, h] of [CR.lado, CR.teto, CR.portas, CR.fundo]) {
    const d = g.createLinearGradient(0, y, 0, y + h); d.addColorStop(0, 'rgba(235,225,210,0.22)'); d.addColorStop(0.5, 'rgba(235,225,210,0.06)'); d.addColorStop(1, 'rgba(235,225,210,0)');
    g.fillStyle = d; g.fillRect(x, y, w, h);
    for (let i = 0; i < 14; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(0,0,0,0.07)'; g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 20 + r() * 60, 10 + r() * 30, 0, 0, 6.28); g.fill(); }
  }
  // ferrugem: pontos, faixa no pé e escorrido curto das emendas de cima
  for (const [x, y, w, h] of [CR.lado, CR.portas, CR.fundo]) {
    const pe = g.createLinearGradient(0, y + h, 0, y + h * 0.75); pe.addColorStop(0, 'rgba(96,64,36,0.75)'); pe.addColorStop(1, 'rgba(96,64,36,0)');
    g.fillStyle = pe; g.fillRect(x, y + h * 0.75, w, h * 0.25);
    for (let i = 0; i < w / 40; i++) manchas(g, x + r() * w, y + h * (0.85 + r() * 0.15), 12, r, 14);
    for (let i = 0; i < w / 60; i++) manchas(g, x + r() * w, y + r() * h * 0.8, 6, r, 6);
    for (let i = 0; i < w / 50; i++) { g.fillStyle = `rgba(110,74,40,${0.15 + r() * 0.25})`; g.fillRect(x + r() * w, y, 1.5 + r() * 2, h * (0.05 + r() * 0.15)); }
  }
  // amassados: a sombra de um lado, a luz do outro
  for (let i = 0; i < 5; i++) {
    const x = r() * 1000, y = 30 + r() * 180, rx = 18 + r() * 30, ry = 12 + r() * 20;
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.ellipse(x - rx * 0.3, y - ry * 0.3, rx * 0.6, ry * 0.5, 0, 0, 6.28); g.fill();
  }
  // código (inventado) e a tara no lado e nas pontas
  g.fillStyle = 'rgba(236,234,226,0.85)'; g.font = 'bold 22px sans-serif'; g.textBaseline = 'top';
  g.fillText('RZCU 418273 2', 800, 22); g.font = 'bold 15px sans-serif'; g.fillText('22G1', 900, 50);
  g.font = 'bold 13px sans-serif'; g.fillText('RZCU 418273 2', 742, 274); g.fillText('22G1', 742, 292);
  g.font = 'bold 12px sans-serif'; g.fillText('RZCU 418273 2', 640, 274); g.fillText('22G1', 690, 292);
  g.font = '9px sans-serif'; ['MAX GROSS 30.480 KG', 'TARE 2.230 KG', 'NET 28.250 KG'].forEach((t, i) => g.fillText(t, 640, 312 + i * 11));
  // placa de aprovação na porta da esquerda
  g.fillStyle = '#9a9a92'; g.fillRect(530, 440, 34, 22); g.strokeStyle = '#4a4a46'; g.lineWidth = 1; g.strokeRect(530, 440, 34, 22);
  // portas: emenda do meio, borracha da vedação, as quatro barras desenhadas por trás (sombra) e as dobradiças
  g.fillStyle = '#141414'; g.fillRect(623, 256, 3, 256);
  g.strokeStyle = 'rgba(20,20,20,0.7)'; g.lineWidth = 3; g.strokeRect(515, 259, 106, 250); g.strokeRect(628, 259, 106, 250);
  for (const u of [0.16, 0.37, 0.63, 0.84]) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(512 + u * 224 + 3, 262, 6, 246); }
  for (const yy of [290, 380, 470]) { g.fillStyle = '#2a2a28'; g.fillRect(513, yy, 6, 14); g.fillRect(729, yy, 6, 14); manchas(g, 516, yy + 7, 8, r, 8); manchas(g, 732, yy + 7, 8, r, 8); }
  // teto: poças de ferrugem, terra e folhas
  for (let i = 0; i < 6; i++) manchas(g, 30 + r() * 450, 280 + r() * 200, 26, r, 40);
  for (let i = 0; i < 18; i++) { g.fillStyle = ['#4e4430', '#5a5236', '#463c2a'][Math.floor(r() * 3)]; g.beginPath(); g.ellipse(r() * 512, 256 + r() * 256, 5, 2.5, r() * 3, 0, 6.28); g.fill(); }
  // barro no pé e pichação baixa (0,3 a 1,2 m) no lado
  const barro = g.createLinearGradient(0, 256, 0, 226); barro.addColorStop(0, 'rgba(70,58,42,0.8)'); barro.addColorStop(1, 'rgba(70,58,42,0)');
  g.fillStyle = barro; g.fillRect(0, 226, 1024, 30);
  pixo(g, 120, 150, 260, 70, '#e8e8e2', r, 'rgba(20,20,20,0.6)', 7);
  pixo(g, 560, 170, 150, 50, '#141414', r, null, 7);
  pixo(g, 540, 420, 80, 40, '#e8e8e2', r, null, 5);
  // colunas e trilhos: a cor mais escura, gasta; barras: aço galvanizado com ferrugem
  { const [x, y, w, h] = CR.metal; g.fillStyle = css(0.7); g.fillRect(x, y, w, h); for (let i = 0; i < 6; i++) manchas(g, x + r() * w, y + r() * h, 10, r, 10); }
  { const [x, y, w, h] = CR.barra; g.fillStyle = '#6e6e68'; g.fillRect(x, y, w, h); for (let i = 0; i < 5; i++) manchas(g, x + r() * w, y + r() * h, 10, r, 8); }
}
const MAT_CONT = new Map();
function matConteiner(cor) {
  if (!MAT_CONT.has(cor)) {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH;
    desenharConteiner(c.getContext('2d'), cor);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    MAT_CONT.set(cor, new THREE.MeshStandardMaterial({ map: t, normalMap: normalConteiner(), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.7, metalness: 0.12 }));
  }
  return MAT_CONT.get(cor);
}
let GEO_CONT = null;
function geoConteiner() {
  if (GEO_CONT) return GEO_CONT;
  const L = [];
  const caixa = (w, h, d, x, y, z, reg) => { const b = new THREE.BoxGeometry(w, h, d); noRetangulo(b, rc(reg)); b.translate(x, y, z); L.push(b); };
  // corpo: cada face no seu retângulo (ordem do BoxGeometry: +x, -x, +y, -y, +z, -z; 4 vértices por face)
  const corpo = new THREE.BoxGeometry(5.9, 2.5, 2.34);
  [CR.portas, CR.fundo, CR.teto, CR.metal, CR.lado, CR.lado].forEach((reg, f) => noRetangulo(corpo, rc(reg), f * 4, f * 4 + 4));
  corpo.translate(0, 1.3, 0); L.push(corpo);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) caixa(0.16, 2.6, 0.16, sx * 2.92, 1.3, sz * 1.12, CR.metal);   // colunas de canto
  for (const sz of [-1, 1]) { caixa(5.68, 0.14, 0.1, 0, 2.53, sz * 1.15, CR.metal); caixa(5.68, 0.16, 0.1, 0, 0.08, sz * 1.15, CR.metal); }   // trilhos compridos
  for (const sx of [-1, 1]) { caixa(0.12, 0.2, 2.08, sx * 2.94, 2.5, 0, CR.metal); caixa(0.12, 0.12, 2.08, sx * 2.94, 0.06, 0, CR.metal); }   // trilhos das pontas
  for (const z of [-0.8, -0.3, 0.3, 0.8]) {   // as quatro barras de trava na porta, com a alça
    const b = new THREE.CylinderGeometry(0.022, 0.022, 2.3, 6, 1, true); noRetangulo(b, rc(CR.barra)); b.translate(3.0, 1.3, z); L.push(b);
    caixa(0.05, 0.04, 0.26, 3.04, 1.05, z + (z < 0 ? 0.13 : -0.13), CR.barra);
  }
  GEO_CONT = mergeGeometries(L.map(limpar), false);
  return GEO_CONT;
}
export const CORES_CONTEINER = [0x8a5c3c, 0x3c6a94, 0x4c7a4c, 0x9a9a92];   // marrom de ferrugem, azul, verde, cinza
// o contêiner com o pé no chão (y = 0) e a porta para +x
export function criarConteiner(cor = CORES_CONTEINER[Math.floor(Math.random() * CORES_CONTEINER.length)]) {
  return new THREE.Mesh(geoConteiner(), matConteiner(cor));
}

// --- sacos de areia ----------------------------------------------------------------------------------------------
const SW = 512, SH = 512, rs = regiao(SW, SH);
const SR = {
  branca: [0, 0, 256, 128], bege: [256, 0, 256, 128], juta: [0, 128, 256, 128], verde: [256, 128, 256, 128],
  ponta: [0, 256, 128, 128], areia: [128, 256, 128, 128],
};
function desenharSacos(g) {
  const r = semente(2203);
  const tecido = ([x, y, w, h], cor, trama, juta = false) => {
    g.fillStyle = cor; g.fillRect(x, y, w, h);
    g.globalAlpha = juta ? 0.35 : 0.18;   // trama: fios cruzados
    for (let i = 0; i < w; i += juta ? 4 : 3) { g.fillStyle = i % (juta ? 8 : 6) ? trama : 'rgba(255,255,255,0.5)'; g.fillRect(x + i, y, juta ? 2 : 1, h); }
    for (let j = 0; j < h; j += juta ? 4 : 3) { g.fillStyle = trama; g.fillRect(x, y + j, w, 1); }
    g.globalAlpha = 1;
    for (let i = 0; i < 10; i++) {   // vincos
      g.strokeStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`; g.lineWidth = 2 + r() * 3;
      const a = x + r() * w, b = y + r() * h; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + 20, b + (r() - 0.5) * 30, a + 30 + r() * 50, b + (r() - 0.5) * 40); g.stroke();
    }
    const barro = g.createLinearGradient(0, y + h, 0, y + h * 0.45); barro.addColorStop(0, 'rgba(84,68,48,0.75)'); barro.addColorStop(1, 'rgba(84,68,48,0)');
    g.fillStyle = barro; g.fillRect(x, y + h * 0.45, w, h * 0.55);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(80,64,44,${0.15 + r() * 0.35})`; g.beginPath(); g.arc(x + r() * w, y + h * (0.3 + r() * 0.7), 1 + r() * 4, 0, 6.28); g.fill(); }
    g.strokeStyle = 'rgba(60,55,45,0.6)'; g.lineWidth = 1; g.setLineDash([3, 3]);   // costura
    g.beginPath(); g.moveTo(x + 4, y + 6); g.lineTo(x + w - 4, y + 6); g.stroke(); g.setLineDash([]);
  };
  tecido(SR.branca, '#d8d4c8', 'rgba(120,115,100,0.6)');
  tecido(SR.bege, '#bba98a', 'rgba(100,88,64,0.6)');
  tecido(SR.juta, '#8a7048', 'rgba(60,46,26,0.8)', true);
  tecido(SR.verde, '#6a7454', 'rgba(50,58,38,0.6)');
  // estampa apagada no saco branco e no bege (só texto genérico)
  for (const [x, y] of [[SR.branca[0], SR.branca[1]], [SR.bege[0], SR.bege[1]]]) {
    g.fillStyle = 'rgba(40,70,120,0.35)'; g.font = 'bold 20px sans-serif'; g.textAlign = 'center';
    g.fillText('AREIA', x + 128, y + 52); g.font = 'bold 13px sans-serif'; g.fillText('LAVADA  50 KG', x + 128, y + 70);
    g.strokeStyle = 'rgba(40,70,120,0.3)'; g.lineWidth = 2; g.strokeRect(x + 78, y + 30, 100, 48); g.textAlign = 'left';
  }
  // ponta amarrada: dobras que juntam no nó, barbante
  {
    const [x, y, w, h] = SR.ponta, cx = x + w / 2, cy = y + h / 2;
    g.fillStyle = '#c8c2b2'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; g.strokeStyle = i % 2 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * w, cy + Math.sin(a) * h); g.stroke(); }
    g.fillStyle = '#8a7a58'; g.beginPath(); g.arc(cx, cy, 12, 0, 6.28); g.fill();
    g.strokeStyle = '#5a4a30'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 12, 0, 6.28); g.stroke();
    const b = g.createLinearGradient(0, y + h, 0, y + h * 0.5); b.addColorStop(0, 'rgba(84,68,48,0.6)'); b.addColorStop(1, 'rgba(84,68,48,0)'); g.fillStyle = b; g.fillRect(x, y + h * 0.5, w, h * 0.5);
  }
  // areia derramada
  { const [x, y, w, h] = SR.areia; g.fillStyle = '#b8a27a'; g.fillRect(x, y, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = ['#a08a64', '#ccb890', '#8a7656'][Math.floor(r() * 3)]; g.fillRect(x + r() * w, y + r() * h, 1.5, 1.5); } }
}
let MAT_SACOS = null;
function matSacos() {
  if (!MAT_SACOS) {
    const c = document.createElement('canvas'); c.width = SW; c.height = SH;
    desenharSacos(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    MAT_SACOS = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  }
  return MAT_SACOS;
}
const _o = new THREE.Object3D();
// um saco: caixa de 2 segmentos no comprimento, com as pontas apertadas e o meio estufado
function saco(tipo, L, Wd, Ht, p, ry, rx, rz, murcho = 1) {
  const b = new THREE.BoxGeometry(1, 1, 1, 2, 1, 1);
  // faces: +x (0-3) e -x (4-7) são as pontas; +y (8-13), -y (14-19), +z (20-25), -z (26-31) são o corpo
  noRetangulo(b, rs(SR.ponta), 0, 8); noRetangulo(b, rs(SR[tipo]), 8, 32);
  const pos = b.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), e = Math.abs(x * 2);
    let y = pos.getY(i) * (1 - 0.1 * e), z = pos.getZ(i) * (e < 0.5 ? 1.06 : 0.7);   // de cima, travesseiro; de lado, quase reto
    if (y > 0) y *= murcho;
    pos.setXYZ(i, x, y, z);
  }
  b.scale(L, Ht, Wd);
  _o.position.set(...p); _o.rotation.set(rx, ry, rz); _o.scale.set(1, 1, 1); _o.updateMatrix();
  b.applyMatrix4(_o.matrix);
  b.computeVertexNormals();
  return b;
}
const GEO_SACOS = [];
function geoSacos(k) {
  return (GEO_SACOS[k] ??= (() => {
    const r = semente(7717 + k * 131);
    const tipo = () => { const q = r(); return q < 0.45 ? 'branca' : q < 0.7 ? 'bege' : q < 0.9 ? 'juta' : 'verde'; };
    const L = [], h = 0.255;
    const rasgado = Math.floor(r() * 5);
    // quatro fiadas desencontradas: duas fileiras nas duas de baixo, uma nas de cima, com falhas no alto
    const fiadas = [
      { xs: [-1.6, -0.8, 0, 0.8, 1.6], zs: [-0.25, 0.25] },
      { xs: [-1.2, -0.4, 0.4, 1.2], zs: [-0.23, 0.23] },
      { xs: [-1.6, -0.8, 0, 0.8, 1.6], zs: [0] },
      { xs: [-1.2, -0.4, 0.4, 1.2], zs: [0.02] },
    ];
    fiadas.forEach(({ xs, zs }, j) => xs.forEach((x, i) => zs.forEach((z) => {
      if (j >= 2 && r() < 0.18) return;   // falha no alto
      const murcho = j === 0 && i === rasgado && z > 0 ? 0.55 : 1;
      L.push(saco(tipo(), 0.76 + r() * 0.1, 0.44 + r() * 0.06, 0.25 + r() * 0.04, [x + (r() - 0.5) * 0.1, j * h + 0.13 - (1 - murcho) * 0.05, z + (r() - 0.5) * 0.06], (r() - 0.5) * 0.24, (r() - 0.5) * 0.08, (r() - 0.5) * 0.1, murcho));
      if (murcho < 1) {   // a areia que escorreu do saco rasgado
        const monte = new THREE.ConeGeometry(0.32, 0.12, 8, 1, false); noRetangulo(monte, rs(SR.areia)); monte.scale(1, 1, 0.7); monte.translate(x + 0.1, 0.06, z + 0.5); L.push(monte);
      }
    })));
    return mergeGeometries(L.map(limpar), false);
  })());
}
// o muro de sacos com o pé no chão (y = 0), comprido em x
export function criarSacos(forma = Math.floor(Math.random() * 3)) {
  return new THREE.Mesh(geoSacos(forma % 3), matSacos());
}
