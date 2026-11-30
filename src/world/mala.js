// Malas largadas na fuga (malas em ruaRio.js), três tipos:
//   rígida: casco de policarbonato com os frisos em pé, o zíper no meio da espessura, quatro rodinhas giratórias,
//     alça de cima, alça do lado e o puxador telescópico (recolhido ou puxado); grafite, azul-marinho, vermelha ou prata.
//   de tecido: cantos bem redondos, debrum nas bordas, costura, bolso da frente com zíper, duas rodas atrás e dois pés
//     na frente; preta ou vinho.
//   aberta: a rígida caída aberta, as duas metades no chão com o forro para cima (numa as fitas em X), roupa dentro e
//     uma peça escorrendo pela borda até o chão.
// Riscos, quinas gastas, sujeira do chão, adesivos de viagem e às vezes a etiqueta de papel na alça. Sem marca.
// Um atlas de canvas 1024×1024 e um material; o grupo inteiro vira uma malha.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 1024, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
const CASCO = ['#3b3f46', '#22325a', '#a3262b', '#9aa0a8', '#1d1e21', '#5b1d26'];   // 0-3 rígidas, 4-5 de tecido
const bloco = (c) => { const bx = (c % 4) * 256, by = Math.floor(c / 4) * 256; return { face: [bx, by, 160, 256], lado: [bx + 160, by, 96, 160], topo: [bx + 160, by + 160, 96, 96] }; };
const PX = {
  casco: CASCO.map((_, c) => bloco(c)),
  forro: [512, 256, 256, 256], forroX: [768, 256, 256, 256],
  plastico: [0, 512, 128, 128], aluminio: [128, 512, 128, 64], etiqueta: [128, 576, 128, 64],
  jeans: [256, 512, 256, 256], camiseta: [512, 512, 256, 256], listrada: [768, 512, 256, 256],
};
const R = {
  casco: PX.casco.map((b) => ({ face: reg(b.face), lado: reg(b.lado), topo: reg(b.topo) })),
  forro: reg(PX.forro), forroX: reg(PX.forroX), plastico: reg(PX.plastico), aluminio: reg(PX.aluminio), etiqueta: reg(PX.etiqueta),
  jeans: reg(PX.jeans), camiseta: reg(PX.camiseta), listrada: reg(PX.listrada),
};
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// --- textura -----------------------------------------------------------------------------------------------------
function grao(g, [x, y, w, h], r, n, a = 0.08) { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); } }
function riscos(g, [x, y, w, h], r, n, cor) {
  g.strokeStyle = cor;
  for (let i = 0; i < n; i++) { g.globalAlpha = 0.25 + r() * 0.45; g.lineWidth = 0.7 + r(); const a = x + r() * w, b = y + r() * h, t = r() * 6.28, l = 4 + r() * 18; g.beginPath(); g.moveTo(a, b); g.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); g.stroke(); }
  g.globalAlpha = 1;
}
function chao(g, [x, y, w, h], forte, ate = 0.3) {
  const p = g.createLinearGradient(0, y + h, 0, y + h * (1 - ate)); p.addColorStop(0, `rgba(70,58,42,${forte})`); p.addColorStop(1, 'rgba(70,58,42,0)');
  g.fillStyle = p; g.fillRect(x, y, w, h);
}
function quinas(g, [x, y, w, h], cor) { g.strokeStyle = cor; g.lineWidth = 5; g.globalAlpha = 0.5; g.strokeRect(x + 2, y + 2, w - 4, h - 4); g.globalAlpha = 1; }
function ziper(g, x, y, w, h, vertical) {   // faixa do zíper com os dentes
  g.fillStyle = '#1a1b1d'; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(150,150,150,0.55)';
  if (vertical) for (let k = y; k < y + h; k += 3) g.fillRect(x + w / 2 - 2, k, 4, 1); else for (let k = x; k < x + w; k += 3) g.fillRect(k, y + h / 2 - 2, 1, 4);
}
function trama(g, [x, y, w, h], r) {   // tecido de mala: trama fina
  for (let k = 0; k < h; k += 2) { g.fillStyle = `rgba(${k % 4 ? '255,255,255' : '0,0,0'},0.07)`; g.fillRect(x, y + k, w, 1); }
  for (let k = 0; k < w; k += 2) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x + k, y, 1, h); }
  grao(g, [x, y, w, h], r, 900, 0.12);
}
function adesivo(g, x, y, r) {   // adesivo de viagem inventado, desbotado
  const tipo = Math.floor(r() * 3);
  g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.8); g.globalAlpha = 0.85;
  if (tipo === 0) { g.fillStyle = '#e8d8a8'; g.beginPath(); g.arc(0, 0, 13, 0, 6.28); g.fill(); g.fillStyle = '#2a6a4a'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.fillText('RIO', 0, 3); }
  else if (tipo === 1) { g.fillStyle = '#f0f0e8'; g.fillRect(-14, -8, 28, 16); g.fillStyle = '#c83a2a'; g.fillRect(-14, -8, 28, 5); g.fillStyle = '#2a2a2a'; g.fillRect(-10, 0, 20, 2); }
  else { g.fillStyle = '#f2c81a'; g.beginPath(); g.moveTo(0, -12); g.lineTo(11, 8); g.lineTo(-11, 8); g.fill(); g.fillStyle = '#3a7ac8'; g.beginPath(); g.arc(0, 2, 4, 0, 6.28); g.fill(); }
  g.restore();
}
let MAT = null;
export function materialMala() {
  if (MAT) return MAT;
  const r = semente(4242), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const a = document.createElement('canvas'); a.width = a.height = S;
  const ga = a.getContext('2d'); ga.fillStyle = 'rgb(220,220,220)'; ga.fillRect(0, 0, S, S);
  const aspero = (Q, v) => { ga.fillStyle = `rgb(${v},${v},${v})`; ga.fillRect(...Q); };
  CASCO.forEach((cor, k) => {
    const B = PX.casco[k], rigida = k < 4;
    for (const parte of ['face', 'lado', 'topo']) { g.fillStyle = cor; g.fillRect(...B[parte]); aspero(B[parte], rigida ? 95 : 230); }
    const [fx, fy, fw, fh] = B.face;
    if (rigida) {
      for (let i = 0; i < 8; i++) {   // frisos em pé
        const x0 = fx + 8 + i * 18, q = g.createLinearGradient(x0, 0, x0 + 18, 0);
        q.addColorStop(0, 'rgba(255,255,255,0.16)'); q.addColorStop(0.4, 'rgba(255,255,255,0)'); q.addColorStop(0.85, 'rgba(0,0,0,0.22)'); q.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = q; g.fillRect(x0, fy + 14, 18, fh - 28);
      }
      const brilho = g.createLinearGradient(0, fy, 0, fy + fh); brilho.addColorStop(0, 'rgba(255,255,255,0.12)'); brilho.addColorStop(1, 'rgba(0,0,0,0.1)'); g.fillStyle = brilho; g.fillRect(fx, fy, fw, fh);
      riscos(g, B.face, r, 40, 'rgba(225,225,225,0.6)'); quinas(g, B.face, 'rgba(210,210,210,0.8)');
      for (let i = 0, t = 1 + Math.floor(r() * 3); i < t; i++) adesivo(g, fx + 30 + r() * (fw - 60), fy + 40 + r() * (fh - 90), r);
    } else {
      trama(g, B.face, r);
      g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 6; g.strokeRect(fx + 3, fy + 3, fw - 6, fh - 6);   // debrum
      g.setLineDash([4, 3]); g.strokeStyle = 'rgba(160,160,160,0.5)'; g.lineWidth = 1; g.strokeRect(fx + 9, fy + 9, fw - 18, fh - 18); g.setLineDash([]);
      for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(200,196,186,0.25)'; g.beginPath(); g.ellipse(fx + r() * fw, fy + r() * fh, 3 + r() * 8, 2 + r() * 4, r() * 3, 0, 6.28); g.fill(); }
    }
    chao(g, B.face, rigida ? 0.5 : 0.4);
    // lado: zíper em pé no meio da espessura e a alça do lado
    const [lx, ly, lw, lh] = B.lado;
    if (!rigida) trama(g, B.lado, r);
    ziper(g, lx + lw / 2 - 5, ly, 10, lh, true);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(lx + lw / 2 - 20, ly + lh * 0.42, 40, 18);
    if (rigida) riscos(g, B.lado, r, 14, 'rgba(225,225,225,0.6)'); chao(g, B.lado, 0.5, 0.25);
    // topo: zíper deitado no meio; o puxador do zíper
    const [tx, ty, tw, th] = B.topo;
    if (!rigida) trama(g, B.topo, r);
    ziper(g, tx, ty + th / 2 - 5, tw, 10, false);
    g.fillStyle = '#8a8c90'; g.fillRect(tx + tw * 0.3, ty + th / 2 - 3, 12, 6); g.fillRect(tx + tw * 0.3 + 12, ty + th / 2 - 1, 8, 2);
    if (rigida) riscos(g, B.topo, r, 10, 'rgba(225,225,225,0.6)');
  });
  // forros: cetim cinza-azulado acolchoado, borda do casco e do zíper em volta; um com as fitas em X
  for (const [Q, comX] of [[PX.forro, false], [PX.forroX, true]]) {
    const [x, y, w, h] = Q;
    g.fillStyle = '#6f7684'; g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(40,44,52,0.35)'; g.lineWidth = 2;
    for (let k = -h; k < w; k += 26) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + h, y + h); g.stroke(); g.beginPath(); g.moveTo(x + k + h, y); g.lineTo(x + k, y + h); g.stroke(); }
    grao(g, Q, r, 800, 0.1);
    if (comX) {
      g.strokeStyle = '#2a2c30'; g.lineWidth = 12;
      g.beginPath(); g.moveTo(x + 24, y + 24); g.lineTo(x + w - 24, y + h - 24); g.moveTo(x + w - 24, y + 24); g.lineTo(x + 24, y + h - 24); g.stroke();
      g.fillStyle = '#9a9ca0'; g.fillRect(x + w / 2 - 12, y + h / 2 - 9, 24, 18);
    } else { ziper(g, x + 30, y + 40, w - 60, 8, false); g.fillStyle = '#e8e4dc'; g.fillRect(x + w / 2 - 16, y + 60, 32, 12); }
    g.strokeStyle = '#1a1b1d'; g.lineWidth = 16; g.strokeRect(x + 8, y + 8, w - 16, h - 16);   // borda do casco
    aspero(Q, 170);
  }
  { const Q = PX.plastico; g.fillStyle = '#1b1c1f'; g.fillRect(...Q); grao(g, Q, r, 600, 0.15); g.fillStyle = 'rgba(90,80,64,0.5)'; g.fillRect(Q[0], Q[1] + Q[3] - 30, Q[2], 30); aspero(Q, 150); }
  { const Q = PX.aluminio; const q = g.createLinearGradient(Q[0], 0, Q[0] + Q[2], 0); q.addColorStop(0, '#7a7e84'); q.addColorStop(0.5, '#d0d4d8'); q.addColorStop(1, '#6a6e74'); g.fillStyle = q; g.fillRect(...Q); riscos(g, Q, r, 20, '#ffffff'); aspero(Q, 80); }
  { const Q = PX.etiqueta; const [x, y, w, h] = Q; g.fillStyle = '#e6dcc0'; g.fillRect(...Q); g.fillStyle = '#b83228'; g.fillRect(x, y, w, 10); g.strokeStyle = 'rgba(30,40,90,0.8)'; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x + 12, y + 24 + k * 12); for (let j = 0; j < 12; j++) g.lineTo(x + 12 + j * 8, y + 24 + k * 12 + (r() - 0.5) * 5); g.stroke(); } g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(x + w - 12, y + h / 2, 4, 0, 6.28); g.fill(); }
  // roupas
  { const Q = PX.jeans; const [x, y, w, h] = Q; g.fillStyle = '#34507a'; g.fillRect(...Q); g.strokeStyle = 'rgba(200,210,230,0.18)'; g.lineWidth = 1; for (let k = -h; k < w; k += 3) { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + k + h, y + h); g.stroke(); } g.strokeStyle = '#c88a3a'; g.setLineDash([5, 3]); g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * 0.3, y); g.lineTo(x + w * 0.35, y + h); g.moveTo(x, y + h * 0.2); g.lineTo(x + w, y + h * 0.22); g.stroke(); g.setLineDash([]); }
  { const Q = PX.camiseta; g.fillStyle = '#e8e6e0'; g.fillRect(...Q); }
  { const Q = PX.listrada; const [x, y, w, h] = Q; g.fillStyle = '#f0ece4'; g.fillRect(...Q); g.fillStyle = '#b8282c'; for (let k = 0; k < h; k += 24) g.fillRect(x, y + k, w, 11); }
  for (const Q of [PX.jeans, PX.camiseta, PX.listrada]) {   // dobras
    for (let i = 0; i < 26; i++) { const x = Q[0] + r() * Q[2], y = Q[1] + r() * Q[3], t = r() * 6.28, l = 20 + r() * 60; g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 3 + r() * 5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(t) * l * 0.5 + 10, y + Math.sin(t) * l * 0.5, x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
    grao(g, Q, r, 1000, 0.08); aspero(Q, 245);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT = new THREE.MeshStandardMaterial({ map: t, roughnessMap: new THREE.CanvasTexture(a), roughness: 1, metalness: 0.05 });
  return MAT;
}

// --- geometria ---------------------------------------------------------------------------------------------------
// caixa de cantos redondos (raio rr), centrada, normais exatas
function caixaRedonda(w, h, d, rr) {
  const b = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), p = b.attributes.position, n = b.attributes.normal;
  const lado = [w / 2, h / 2, d / 2], v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)].map((a, k) => { const s = Math.sign(a), m = Math.abs(a), hh = lado[k]; return s * (m > 0.4 ? hh : m > 0.2 ? hh - 0.6 * rr : hh - rr); });
    v.set(...q); c.set(...q.map((a, k) => Math.max(-(lado[k] - rr), Math.min(lado[k] - rr, a))));
    const dir = v.clone().sub(c), l = dir.length() || 1;
    dir.divideScalar(l); v.copy(c).addScaledVector(dir, rr);
    p.setXYZ(i, v.x, v.y, v.z); n.setXYZ(i, dir.x, dir.y, dir.z);
  }
  return b.toNonIndexed();
}
// uv por face dominante de cada triângulo; F[face] = [região, (x, y, z) => [u, v]]
function mapearCaixa(geo, F) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let t = 0; t < p.count; t += 3) {
    let nx = 0, ny = 0, nz = 0; for (let k = 0; k < 3; k++) { nx += n.getX(t + k); ny += n.getY(t + k); nz += n.getZ(t + k); }
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const face = az >= ax && az >= ay ? (nz > 0 ? 'pz' : 'nz') : ax >= ay ? (nx > 0 ? 'px' : 'nx') : (ny > 0 ? 'py' : 'ny');
    const [Q, f] = F[face];
    for (let k = t; k < t + 3; k++) { const [u, v] = f(p.getX(k), p.getY(k), p.getZ(k)); uv[k * 2] = Q[0] + lim(u) * (Q[2] - Q[0]); uv[k * 2 + 1] = Q[1] + lim(v) * (Q[3] - Q[1]); }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
// casco: inteiro ou meia (a metade de trás, com o lado aberto em +z mapeado no forro)
function geoCasco(c, w, h, d, rr, meia = null) {
  const B = R.casco[c], X = (x) => x / w + 0.5, Y = (y) => y / h + 0.5;
  const Z = meia ? (z) => (z / d + 0.5) * 0.5 : (z) => z / d + 0.5;
  return mapearCaixa(caixaRedonda(w, h, d, rr), {
    pz: meia ? [R[meia], (x, y) => [X(x), Y(y)]] : [B.face, (x, y) => [X(x), Y(y)]],
    nz: [B.face, (x, y) => [1 - X(x), Y(y)]],
    px: [B.lado, (x, y, z) => [Z(z), Y(y)]], nx: [B.lado, (x, y, z) => [Z(z), Y(y)]],
    py: [B.topo, (x, y, z) => [X(x), Z(z)]], ny: [B.topo, (x, y, z) => [X(x), Z(z)]],
  });
}
const caixaUV = (w, h, d, Q) => { const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + uv.getX(i) * (Q[2] - Q[0]), Q[1] + uv.getY(i) * (Q[3] - Q[1])); return b; };
const cilUV = (rt, rb, h, seg, Q) => { const b = new THREE.CylinderGeometry(rt, rb, h, seg).toNonIndexed(), uv = b.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1])); return b; };

const RODA = 0.06;   // altura das rodinhas: o casco começa aqui
function rodinha(p, x, z) {   // giratória: suporte e roda dupla
  p.push(caixaUV(0.05, 0.03, 0.05, R.plastico).translate(x, RODA - 0.012, z));
  p.push(cilUV(0.024, 0.024, 0.036, 8, R.plastico).rotateZ(Math.PI / 2).translate(x, 0.024, z + 0.008));
}
function puxador(p, y0, z, estendido) {   // telescópico: tubos e a pega
  const alto = estendido ? 0.36 : 0.0;
  if (alto) for (const x of [-0.08, 0.08]) p.push(cilUV(0.008, 0.008, alto, 6, R.aluminio).translate(x, y0 + alto / 2, z));
  p.push(caixaUV(0.2, 0.026, 0.034, R.plastico).translate(0, y0 + alto + 0.013, z));
}
function alcaTopo(p, y0, etiqueta) {
  p.push(caixaUV(0.15, 0.022, 0.03, R.plastico).translate(0, y0 + 0.03, 0));
  for (const x of [-0.07, 0.07]) p.push(caixaUV(0.025, 0.03, 0.03, R.plastico).translate(x, y0 + 0.012, 0));
  if (etiqueta) p.push(caixaUV(0.06, 0.004, 0.035, R.etiqueta).rotateZ(0.4).translate(0.09, y0 + 0.02, 0.03));
}
const DIM = { rigida: [0.44, 0.66, 0.26, 0.04], macia: [0.42, 0.62, 0.26, 0.075] };
// mala fechada em pé (fundo das rodas em y = 0, frente em +z)
function geoFechada(tipo, c, r) {
  const [w, h, d, rr] = DIM[tipo], p = [];
  p.push(geoCasco(c, w, h, d, rr).translate(0, RODA + h / 2, 0));
  const topo = RODA + h;
  if (tipo === 'rigida') {
    for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) for (const z of [-d / 2 + 0.05, d / 2 - 0.05]) rodinha(p, x, z);
    p.push(caixaUV(0.025, 0.13, 0.03, R.plastico).translate(w / 2 + 0.012, RODA + h * 0.55, 0));   // alça do lado
  } else {
    for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) { p.push(cilUV(0.034, 0.034, 0.03, 10, R.plastico).rotateZ(Math.PI / 2).translate(x, 0.034, -d / 2 + 0.04)); p.push(caixaUV(0.05, RODA, 0.04, R.plastico).translate(x, RODA / 2, d / 2 - 0.05)); }
    p.push(geoCasco(c, w * 0.8, h * 0.72, 0.05, 0.02).translate(0, RODA + h * 0.45, d / 2 + 0.012));   // bolso da frente
  }
  alcaTopo(p, topo, r() < 0.4);
  puxador(p, topo, -d / 2 + 0.045, r() < 0.3);
  return mergeGeometries(p);
}
// roupa: bolo amassado ou peça caída pela borda até o chão
const ROUPA = ['jeans', 'camiseta', 'listrada'];
function bolo(Q, k) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = semente(17 + k * 11);
  for (let i = 0; i < p.count; i++) { const s = 0.75 + r() * 0.35; p.setXYZ(i, p.getX(i) * 0.15 * s, Math.max(-0.2, p.getY(i)) * 0.045 * s, p.getZ(i) * 0.12 * s); }
  const x = g.toNonIndexed(); x.computeVertexNormals();
  const uv = new Float32Array(x.attributes.position.count * 2), pp = x.attributes.position;
  for (let i = 0; i < pp.count; i++) { uv[i * 2] = Q[0] + lim(0.5 + pp.getX(i) * 3) * (Q[2] - Q[0]); uv[i * 2 + 1] = Q[1] + lim(0.5 + pp.getZ(i) * 3) * (Q[3] - Q[1]); }
  x.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return x;
}
function caida(Q, dentro, borda) {   // tira de pano: de dentro (y = dentro) sobe na borda e desce até o chão, ao longo de +x
  const g = new THREE.PlaneGeometry(0.2, 1, 2, 10), p = g.attributes.position;
  const perfil = [[-0.16, dentro], [-0.06, dentro + 0.01], [0.0, borda + 0.012], [0.04, borda * 0.6], [0.07, 0.01], [0.16, 0.004], [0.24, 0.006], [0.3, 0.004], [0.34, 0.006]];
  const cv = new THREE.CatmullRomCurve3(perfil.map(([a, b]) => new THREE.Vector3(a, b, 0)));
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, q = cv.getPoint(t); const lx = p.getX(i) * (t > 0.55 ? 1 + (t - 0.55) * 1.2 : 1); p.setXYZ(i, q.x, q.y + (t > 0.5 ? Math.abs(lx) * 0.05 * Math.sin(t * 14) : 0), lx + Math.sin(t * 7) * 0.04 * t); }
  g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + uv.getX(i) * (Q[2] - Q[0]), Q[1] + uv.getY(i) * (Q[3] - Q[1]));
  return g.toNonIndexed();
}
// rígida aberta e deitada: metade de trás com a roupa e a tampa ao lado (-x), forro para cima; no chão, y = 0
function geoAberta(c, r) {
  const [w, h, , rr] = DIM.rigida, dd = 0.13, p = [];
  const fundo = geoCasco(c, w, h, dd, rr * 0.8, 'forro').translate(0, 0, -dd / 2);
  const tampa = geoCasco(c, w, h, dd, rr * 0.8, 'forroX').translate(-w - 0.01, 0, -dd / 2);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) { p.push(caixaUV(0.05, 0.03, 0.05, R.plastico).translate(x, -h / 2 - 0.012, -dd + 0.04)); p.push(caixaUV(0.05, 0.03, 0.05, R.plastico).translate(x - w - 0.01, -h / 2 - 0.012, -dd + 0.04)); }
  const deitar = new THREE.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new THREE.Matrix4().makeTranslation(0, dd, 0));
  p.push(fundo, tampa);
  const roupa = [];
  for (let k = 0, t = 2 + Math.floor(r() * 2); k < t; k++) roupa.push(bolo(R[ROUPA[Math.floor(r() * 3)]], k).rotateY(r() * 6.28).translate((r() - 0.5) * 0.22, 0.02, (r() - 0.5) * 0.4));
  const fora = caida(R[ROUPA[Math.floor(r() * 3)]], dd - 0.01, dd).translate(w / 2, 0, (r() - 0.5) * 0.3);
  // a roupa já está no referencial deitado: dentro do fundo (forro em y = dd)
  return mergeGeometries([mergeGeometries(p).applyMatrix4(deitar), ...roupa.map((x) => x.translate(0, dd - 0.015, 0)), fora]);
}
// grupo: n malas espalhadas; deitadas 60% (a aberta sempre no chão). Uma malha.
export function criarMalas(n = 2, r = Math.random, forcar, deitada) {   // forcar: 'rigida', 'macia' ou 'aberta'; deitada: true/false (sem ela, 60%)
  const p = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new THREE.Vector3(1, 1, 1);
  let abriu = false;
  for (let i = 0; i < n; i++) {
    const s = r(), tipo = forcar || (!abriu && s < 0.22 ? 'aberta' : s < 0.6 ? 'rigida' : 'macia');
    const c = tipo === 'macia' ? 4 + Math.floor(r() * 2) : Math.floor(r() * 4);
    const pos = new THREE.Vector3((r() - 0.5) * 1.2, 0, (r() - 0.5) * 1.2), giro = r() * 6.28;
    let geo;
    if (tipo === 'aberta') { abriu = true; geo = geoAberta(c, r); geo.applyMatrix4(m.compose(pos, q.setFromEuler(e.set(0, giro, 0)), um)); }
    else {
      geo = geoFechada(tipo, c, r);
      if (r() < 0.6 ? deitada !== false : deitada === true) {   // deitada de costas, frente para cima
        const d = DIM[tipo][2];
        geo.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).translate(0, d / 2, 0);
      }
      geo.applyMatrix4(m.compose(pos, q.setFromEuler(e.set(0, giro, 0)), um));
    }
    p.push(geo);
  }
  const k = new THREE.Mesh(mergeGeometries(p), materialMala());
  k.castShadow = k.receiveShadow = true;
  return k;
}
