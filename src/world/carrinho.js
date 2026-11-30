// Carrinho de supermercado largado (carrinho em ruaRio.js).
// A partir de fotos de carrinhos abandonados (só a forma): cesto de arame afunilado para a frente, com o fundo
// subindo, a porta de trás que abre para encaixar, a cadeirinha de plástico vermelho dobrada, a placa de propaganda
// na frente (mercado inventado), o aro de cima e as quinas em tubo, a alça com a pega vermelha, o chassi em U com a
// bandeja de baixo e as quatro rodinhas de borracha no garfo. Arame galvanizado com ferrugem, sujeira e uns fios
// quebrados. Os painéis de arame são planos recortados pela textura (alphaTest), não fio por fio.
// Três jeitos: vazio em pé, de catador (papelão em pé dentro e sacolas) e tombado de lado.
// Atlas de canvas em cache (metal e carga) e uma geometria por jeito: no máximo duas malhas por carrinho.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const reg = (S) => ([x, y, w, h]) => [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
const rm = reg(1024), rc = reg(512);
const RM = {
  lado: rm([0, 0, 512, 272]), fundo: rm([512, 0, 304, 480]), frente: rm([0, 288, 288, 240]), tras: rm([288, 288, 336, 272]),
  bandeja: rm([640, 496, 272, 352]), metal: rm([0, 560, 512, 32]), vermelho: rm([0, 600, 128, 64]), borracha: rm([128, 600, 128, 64]),
  placa: rm([256, 600, 256, 160]),
};
const RC = { papelao: rc([0, 0, 512, 248]), branco: rc([0, 256, 168, 256]), azul: rc([172, 256, 168, 256]), preto: rc([344, 256, 168, 256]) };
const noRet = (g, Q) => {
  const x = g.index ? g.toNonIndexed() : g, uv = x.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return x;
};
// quadrilátero a (u0 v0), b (u1 v0), c (u1 v1), d (u0 v1)
function quad(a, b, c, d, Q) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  g.computeVertexNormals();
  return noRet(g, Q);
}
function barra(a, b, r, Q = RM.metal, rad = 6) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length() + r, rad, 1);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return noRet(g, Q);
}

// --- texturas ----------------------------------------------------------------------------------------------------
function grade(g, x, y, w, h, passo, r) {   // arame em grade, com fios quebrados, ferrugem e sujeira
  const fio = (x0, y0, x1, y1, l) => { g.lineWidth = l; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  g.lineCap = 'butt';
  for (let px = x + passo / 2; px < x + w; px += passo) {
    let y0 = y;
    while (y0 < y + h) {
      const y1 = r() < 0.04 ? y0 + passo * (1 + Math.floor(r() * 3)) : y + h;
      g.strokeStyle = '#b4b8ba'; fio(px, y0, px + (r() < 0.05 ? (r() - 0.5) * 6 : 0), Math.min(y1, y + h), 3);
      if (y1 >= y + h) break;
      y0 = y1 + passo * (0.5 + r());
    }
  }
  for (let py = y + passo / 2; py < y + h; py += passo) { g.strokeStyle = '#a8acae'; fio(x, py, x + w, py, 2.6); }
  g.strokeStyle = '#d0d4d6'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6);   // moldura
  // ferrugem e sujeira só por cima do arame (source-atop)
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 60; i++) { const c = r() < 0.6 ? '110,70,36' : '70,60,48'; g.fillStyle = `rgba(${c},${0.3 + r() * 0.4})`; g.beginPath(); g.arc(x + r() * w, y + r() * h, 4 + r() * 16, 0, 6.28); g.fill(); }
  const p = g.createLinearGradient(0, y + h, 0, y); p.addColorStop(0, 'rgba(70,58,44,0.5)'); p.addColorStop(0.5, 'rgba(70,58,44,0)');
  g.fillStyle = p; g.fillRect(x, y, w, h);
  for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.25)'; g.fillRect(x + r() * w, y + r() * h, 2, 2); }
  g.restore();
}
let MATS = null;
function materiais() {
  if (MATS) return MATS;
  const r = semente(2024);
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  const met = document.createElement('canvas'); met.width = met.height = 1024;   // metalness: branco no metal
  const gm = met.getContext('2d'); gm.fillStyle = '#000'; gm.fillRect(0, 0, 1024, 1024); gm.fillStyle = '#fff';
  for (const [x, y, w, h] of [[0, 0, 512, 272], [512, 0, 304, 480], [0, 288, 288, 240], [288, 288, 336, 272], [640, 496, 272, 352]]) { grade(g, x, y, w, h, 17, r); gm.fillRect(x, y, w, h); }
  // tubo galvanizado com ferrugem
  g.fillStyle = '#b8bcbe'; g.fillRect(0, 560, 512, 32); gm.fillRect(0, 560, 512, 32);
  for (let i = 0; i < 2000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.2)'; g.fillRect(r() * 512, 560 + r() * 32, 2, 1); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.6 ? '120,74,36' : '60,52,44'},${0.3 + r() * 0.5})`; g.beginPath(); g.ellipse(r() * 512, 560 + r() * 32, 3 + r() * 14, 2 + r() * 6, 0, 0, 6.28); g.fill(); }
  // plástico vermelho (pega e cadeirinha), riscado e desbotado
  g.fillStyle = '#b8201c'; g.fillRect(0, 600, 128, 64);
  for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(255,200,190,0.35)'; g.lineWidth = 1; g.beginPath(); const a = r() * 128, b = 600 + r() * 64; g.moveTo(a, b); g.lineTo(a + r() * 20, b + (r() - 0.5) * 10); g.stroke(); }
  g.fillStyle = 'rgba(60,40,30,0.3)'; g.fillRect(0, 640, 128, 24);
  // borracha das rodinhas
  g.fillStyle = '#2a2a2c'; g.fillRect(128, 600, 128, 64);
  for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(120,110,96,0.3)'; g.fillRect(128 + r() * 128, 600 + r() * 64, 2, 2); }
  // placa de propaganda: mercado inventado
  {
    const [x, y, w, h] = [256, 600, 256, 160];
    g.fillStyle = '#1e7a3a'; g.fillRect(x, y, w, h);
    g.fillStyle = '#f2c21a'; g.fillRect(x, y + h - 34, w, 34);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 26px Arial, sans-serif'; g.fillText('MERCADINHO', x + w / 2, y + 42);
    g.font = 'italic 900 40px "Arial Black", Impact, sans-serif'; g.fillText('SÃO JORGE', x + w / 2, y + 86);
    g.fillStyle = '#1e7a3a'; g.font = 'bold 20px Arial, sans-serif'; g.fillText('OFERTAS TODO DIA', x + w / 2, y + h - 17);
    g.strokeStyle = 'rgba(40,30,20,0.6)'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
    for (let i = 0; i < 50; i++) { g.strokeStyle = 'rgba(230,230,220,0.5)'; g.lineWidth = 1 + r() * 2; g.beginPath(); const a = x + r() * w, b = y + r() * h; g.moveTo(a, b); g.lineTo(a + (r() - 0.5) * 30, b + (r() - 0.5) * 12); g.stroke(); }
    const s = g.createLinearGradient(0, y + h, 0, y); s.addColorStop(0, 'rgba(60,48,36,0.55)'); s.addColorStop(1, 'rgba(60,48,36,0.1)');
    g.fillStyle = s; g.fillRect(x, y, w, h);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const tm = new THREE.CanvasTexture(met);
  const metal = new THREE.MeshStandardMaterial({ map: t, metalnessMap: tm, metalness: 0.6, roughness: 0.5, alphaTest: 0.5, side: THREE.DoubleSide });
  // carga: papelão e sacolas
  const k = document.createElement('canvas'); k.width = k.height = 512;
  const q = k.getContext('2d');
  {
    q.fillStyle = '#a8844e'; q.fillRect(0, 0, 512, 248);
    for (let i = 0; i < 3000; i++) { q.fillStyle = r() < 0.5 ? 'rgba(255,240,210,0.12)' : 'rgba(60,40,20,0.12)'; q.fillRect(r() * 512, r() * 248, 2, 1); }
    q.fillStyle = 'rgba(200,170,120,0.8)'; q.fillRect(0, 110, 512, 26);   // fita
    q.fillStyle = 'rgba(30,24,20,0.7)'; q.font = 'bold 34px Arial, sans-serif'; q.textAlign = 'center'; q.fillText('FRÁGIL', 150, 70); q.fillText('▲▲', 380, 200);
    q.strokeStyle = 'rgba(30,24,20,0.6)'; q.lineWidth = 3; q.strokeRect(60, 30, 180, 60);
    for (let i = 0; i < 6; i++) { q.fillStyle = `rgba(70,46,20,${0.15 + r() * 0.2})`; q.beginPath(); q.ellipse(r() * 512, r() * 248, 20 + r() * 50, 12 + r() * 30, r() * 3, 0, 6.28); q.fill(); }
    q.strokeStyle = 'rgba(60,40,20,0.5)'; q.lineWidth = 2; for (let i = 0; i < 4; i++) { q.beginPath(); const a = r() * 512; q.moveTo(a, 0); q.lineTo(a + (r() - 0.5) * 60, 248); q.stroke(); }   // dobras
  }
  for (const [x, base, ruga] of [[0, '#e8e8e4', 'rgba(150,150,150,0.5)'], [172, '#2a5aa8', 'rgba(170,200,255,0.45)'], [344, '#1c1c1e', 'rgba(140,140,150,0.5)']]) {
    q.fillStyle = base; q.fillRect(x, 256, 168, 256);
    for (let i = 0; i < 40; i++) { q.strokeStyle = ruga; q.lineWidth = 1 + r() * 2; q.beginPath(); const a = x + r() * 168, b = 256 + r() * 256; q.moveTo(a, b); q.quadraticCurveTo(a + (r() - 0.5) * 40, b + (r() - 0.5) * 40, a + (r() - 0.5) * 60, b + (r() - 0.5) * 60); q.stroke(); }
    const s = q.createLinearGradient(0, 512, 0, 380); s.addColorStop(0, 'rgba(60,48,36,0.5)'); s.addColorStop(1, 'rgba(60,48,36,0)');
    q.fillStyle = s; q.fillRect(x, 380, 168, 132);
  }
  const tc = new THREE.CanvasTexture(k); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 4;
  const carga = new THREE.MeshStandardMaterial({ map: tc, roughness: 0.85 });
  MATS = { metal, carga };
  return MATS;
}

// --- geometria ---------------------------------------------------------------------------------------------------
// cesto: atrás (z-) mais largo e mais baixo embaixo; frente (z+) afunilada, o fundo subindo para a frente
const BT = (s) => V(s * 0.28, 1.0, -0.42), BB = (s) => V(s * 0.26, 0.56, -0.38);
const FT = (s) => V(s * 0.25, 1.0, 0.46), FB = (s) => V(s * 0.21, 0.62, 0.33);
const lerp = (a, b, t) => a.clone().lerp(b, t);
let GEO_METAL = null;
function geoMetal() {
  if (GEO_METAL) return GEO_METAL;
  const p = [];
  // painéis de arame
  [-1, 1].forEach((s) => p.push(quad(BB(s), FB(s), FT(s), BT(s), RM.lado)));
  p.push(quad(FB(-1), FB(1), FT(1), FT(-1), RM.frente));
  p.push(quad(BB(-1), BB(1), BT(1), BT(-1), RM.tras));
  p.push(quad(BB(-1), BB(1), FB(1), FB(-1), RM.fundo));
  p.push(quad(V(-0.23, 0.17, -0.34), V(0.23, 0.17, -0.34), V(0.19, 0.17, 0.3), V(-0.19, 0.17, 0.3), RM.bandeja));
  // aros, quinas e cantos do cesto
  for (const [a, b] of [[BT(-1), BT(1)], [BT(1), FT(1)], [FT(1), FT(-1)], [FT(-1), BT(-1)]]) p.push(barra(a, b, 0.009));
  for (const [a, b] of [[BB(-1), BB(1)], [BB(1), FB(1)], [FB(1), FB(-1)], [FB(-1), BB(-1)]]) p.push(barra(a, b, 0.007));
  [-1, 1].forEach((s) => {
    p.push(barra(BT(s), BB(s), 0.008), barra(FT(s), FB(s), 0.008));
    p.push(barra(lerp(BB(s), BT(s), 0.5), lerp(FB(s), FT(s), 0.5), 0.006));   // fio grosso no meio da lateral
    // alça e chassi
    const H = V(s * 0.29, 1.07, -0.56), pe = V(s * 0.27, 0.13, -0.45), frenteChassi = V(s * 0.2, 0.13, 0.43);
    p.push(barra(BT(s), H, 0.012), barra(BB(s), pe, 0.014), barra(FB(s), frenteChassi, 0.012), barra(pe, frenteChassi, 0.014));
    p.push(barra(lerp(BB(s), BT(s), 0.25), pe.clone().setY(0.4), 0.01));   // escora
    // rodinhas: garfo e roda
    for (const w of [pe, frenteChassi]) {
      p.push(barra(w, V(w.x, 0.08, w.z - 0.02), 0.012));
      p.push(noRet(new THREE.CylinderGeometry(0.052, 0.052, 0.026, 10).rotateZ(Math.PI / 2).translate(w.x, 0.054, w.z - 0.035), RM.borracha));
    }
  });
  p.push(barra(V(-0.29, 1.07, -0.56), V(0.29, 1.07, -0.56), 0.012));
  p.push(barra(V(-0.24, 1.07, -0.56), V(0.24, 1.07, -0.56), 0.02, RM.vermelho, 8));   // pega
  p.push(barra(V(-0.27, 0.13, -0.45), V(0.27, 0.13, -0.45), 0.012), barra(V(-0.2, 0.13, 0.43), V(0.2, 0.13, 0.43), 0.012));
  // cadeirinha dobrada (plástico vermelho) por dentro da porta de trás
  const k = (s, t) => lerp(BB(s), BT(s), t).add(V(0, 0, 0.03));
  p.push(quad(k(-0.75, 0.45), k(0.75, 0.45), k(0.75, 0.92), k(-0.75, 0.92), RM.vermelho));
  // placa de propaganda na frente, por fora
  const f = (u, v) => lerp(lerp(FB(-1), FB(1), u), lerp(FT(-1), FT(1), u), v).add(V(0, 0, 0.012));
  p.push(quad(f(0.18, 0.2), f(0.82, 0.2), f(0.82, 0.8), f(0.18, 0.8), RM.placa));
  GEO_METAL = mergeGeometries(p);
  return GEO_METAL;
}
// carga de catador: três folhas de papelão em pé dentro do cesto e sacolas por cima
let GEO_CARGA = null;
function geoCarga() {
  if (GEO_CARGA) return GEO_CARGA;
  const p = [], r = semente(77);
  [-0.13, -0.04, 0.06].forEach((x, i) => {
    const b = noRet(new THREE.BoxGeometry(0.018, 0.66 - i * 0.05, 0.66), RC.papelao);
    p.push(b.rotateZ((r() - 0.5) * 0.25).rotateY((r() - 0.5) * 0.12).translate(x, 0.6 + (0.66 - i * 0.05) / 2, 0.02));
  });
  for (const [Q, x, y, z, s] of [[RC.branco, 0.15, 0.78, -0.18, 0.15], [RC.azul, 0.14, 0.74, 0.18, 0.13], [RC.preto, -0.02, 1.02, -0.2, 0.17]]) {
    const g = new THREE.IcosahedronGeometry(1, 1), pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i), f = 1 + 0.18 * Math.sin(a * 5 + x * 20) * Math.cos(c * 4 + b * 3);
      pos.setXYZ(i, a * f * s, (b > 0.7 ? b * 1.5 : b) * f * s * 0.9, c * f * s * 0.85);   // nó em cima
    }
    g.computeVertexNormals();
    p.push(noRet(g, Q).translate(x, y, z));
  }
  GEO_CARGA = mergeGeometries(p);
  return GEO_CARGA;
}
const PISO = new Map();
function alturaDeitado(geo, chave, rz) {
  const k = `${chave}|${rz}`;
  if (!PISO.has(k)) { const g = geo.clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(rz)); g.computeBoundingBox(); PISO.set(k, -g.boundingBox.min.y); g.dispose(); }
  return PISO.get(k);
}
// jeito: 0 vazio em pé, 1 de catador, 2 tombado de lado (sem ele: 40% tombado, 25% de catador)
export function criarCarrinho(jeito) {
  if (jeito === undefined) { const q = Math.random(); jeito = q < 0.4 ? 2 : q < 0.65 ? 1 : 0; }
  const { metal, carga } = materiais(), g = new THREE.Group();
  const k = new THREE.Mesh(geoMetal(), metal); k.castShadow = k.receiveShadow = true; g.add(k);
  if (jeito === 1) { const c = new THREE.Mesh(geoCarga(), carga); c.castShadow = c.receiveShadow = true; g.add(c); }
  if (jeito === 2) { g.rotation.z = Math.PI / 2; g.position.y = alturaDeitado(geoMetal(), 'metal', Math.PI / 2); }
  const raiz = new THREE.Group(); raiz.add(g);
  return raiz;
}
