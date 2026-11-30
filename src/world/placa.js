// Placa de rua do Rio (placaRua em ruaRio.js).
// A partir de foto de placas de Ipanema (só a forma e o leiaute): poste de aço pintado de cinza-escuro com o colar
// de concreto no pé e a tampa em cima; a placa em bandeira presa por dois braços, numa moldura cinza: o campo azul com
// o tipo ("Rua", "Avenida") pequeno e o nome grande em branco, a faixa branca embaixo com a numeração dos dois lados e
// o CEP no meio. No alto do poste, o painel de anúncio de comércio (inventado). Tinta desbotada, riscos, adesivos,
// lambe-lambe rasgado, escorrido de chuva, ferrugem nos parafusos e no pé do poste, barro no colar.
// Os dois lados da placa e do anúncio leem certo (a face de trás do BoxGeometry já vem espelhada).
// Um atlas de canvas 1024×1024 por nome e uma geometria em comum: cada placa é uma malha e um material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 1024, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
const R = { placa: reg([0, 0, 1024, 472]), anuncio: reg([0, 480, 512, 512]), moldura: reg([512, 480, 256, 64]), poste: reg([512, 560, 512, 64]), colar: reg([512, 640, 128, 64]) };
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const hash = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 2147483647; return h || 1; };
const ANUNCIOS = [['CHAVEIRO', '24 HORAS', 'CÓPIAS • CARIMBOS'], ['CONSERTO', 'DE GELADEIRA', 'MÁQUINA DE LAVAR'], ['AULAS DE', 'VIOLÃO', 'CAVAQUINHO • TECLADO'], ['FRETES', 'E MUDANÇAS', 'CARRETOS EM GERAL']];
const PEQUENAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);
// "R. SANTA CLARA" → ["Rua", "Santa Clara"]
function separar(nome) {
  const tipos = { 'R.': 'Rua', 'AV.': 'Avenida', 'TV.': 'Travessa', 'PÇA.': 'Praça', 'PRAÇA': 'Praça', 'RUA': 'Rua', 'AVENIDA': 'Avenida', 'LGO.': 'Largo' };
  const partes = nome.trim().split(/\s+/);
  const tipo = tipos[partes[0].toUpperCase()] ?? '';
  const resto = (tipo ? partes.slice(1) : partes).map((w, i) => {
    const l = w.toLowerCase();
    if (PEQUENAS.has(l)) return l;
    return /^[a-zà-ú]{2,}/i.test(w) ? l[0].toUpperCase() + l.slice(1) : w;
  });
  return [tipo, resto.join(' ')];
}
function grao(g, x, y, w, h, r, n, a = 0.08) { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); } }
function riscos(g, x, y, w, h, r, n, cor) {
  g.strokeStyle = cor;
  for (let i = 0; i < n; i++) { g.globalAlpha = 0.3 + r() * 0.5; g.lineWidth = 0.8 + r() * 1.5; const a = x + r() * w, b = y + r() * h, t = r() * 6.28, l = 6 + r() * 30; g.beginPath(); g.moveTo(a, b); g.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l * 0.4); g.stroke(); }
  g.globalAlpha = 1;
}
function escorrido(g, x, y, w, h, r, n) {   // chuva escorrendo de cima
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, l = h * (0.2 + r() * 0.6), gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, `rgba(40,34,28,${0.25 + r() * 0.25})`); gr.addColorStop(1, 'rgba(40,34,28,0)');
    g.fillStyle = gr; g.fillRect(px, y, 2 + r() * 5, l);
  }
}
function adesivo(g, x, y, r, larg = 60, alt = 40) {
  const cores = [['#f2d21a', '#1a1a1a'], ['#ffffff', '#c41e1a'], ['#2a8a3a', '#ffffff'], ['#e86a1a', '#1a1a1a']];
  const [f, t] = cores[Math.floor(r() * cores.length)];
  g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.5);
  g.fillStyle = f; g.fillRect(-larg / 2, -alt / 2, larg, alt);
  g.fillStyle = t; for (let k = 0; k < 3; k++) g.fillRect(-larg / 2 + 6, -alt / 2 + 7 + k * 10, larg * (0.4 + r() * 0.45), 4);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-larg / 2, -alt / 2, larg * 0.3, alt);   // rasgado/desbotado
  g.restore();
}
const MATS = new Map();
function material(nome, bairro) {
  const k = `${nome}|${bairro}`;
  if (MATS.has(k)) return MATS.get(k);
  const r = semente(hash(k)), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  // placa: moldura cinza, campo azul, faixa branca
  {
    const [W, H] = [1024, 472], B = 18;
    g.fillStyle = '#3c3f44'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#1b3f98'; g.fillRect(B, B, W - 2 * B, H * 0.7 - B);
    g.fillStyle = '#f2f2ee'; g.fillRect(B, H * 0.7 + 4, W - 2 * B, H * 0.3 - B - 4);
    // tipo e nome
    const [tipo, nomeLimpo] = separar(nome);
    g.fillStyle = '#ffffff'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    if (tipo) { g.font = '600 56px Arial, Helvetica, sans-serif'; g.fillText(tipo, 52, 100); }
    let px = 104; g.font = `bold ${px}px Arial, Helvetica, sans-serif`;
    while (g.measureText(nomeLimpo).width > W - 110 && px > 40) { px -= 4; g.font = `bold ${px}px Arial, Helvetica, sans-serif`; }
    g.fillText(nomeLimpo, 50, tipo ? 215 : 190);
    // faixa: numeração e CEP
    const n0 = 1 + Math.floor(r() * 200) * 2, n1 = n0 + 60 + Math.floor(r() * 80) * 2;
    g.fillStyle = '#1b3f98'; g.font = 'bold 58px Arial, sans-serif';
    g.textAlign = 'left'; g.fillText(String(n0), 44, H - 40);
    g.textAlign = 'right'; g.fillText(String(n1), W - 44, H - 40);
    g.textAlign = 'center'; g.font = 'bold 36px Arial, sans-serif';
    g.fillText(`220${Math.floor(10 + r() * 89)}-${String(Math.floor(r() * 999)).padStart(3, '0')}${bairro ? '   ' + bairro : ''}`, W / 2, H - 52);
    // gasto: desbotado, riscos, adesivos, lambe-lambe, escorrido, ferrugem nos parafusos
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.07})`; g.beginPath(); g.ellipse(r() * W, r() * H, 60 + r() * 140, 30 + r() * 60, 0, 0, 6.28); g.fill(); }
    grao(g, 0, 0, W, H, r, 6000);
    riscos(g, B, B, W - 2 * B, H - 2 * B, r, 80, '#e8eef8');
    adesivo(g, W * (0.62 + r() * 0.3), H * 0.6, r, 70, 46);
    adesivo(g, W * (0.1 + r() * 0.2), H * 0.82, r, 50, 34);
    // lambe-lambe rasgado num canto
    g.save(); g.translate(W - 100, 52); g.rotate(0.08); g.scale(0.75, 0.75);
    g.fillStyle = '#ece6d6'; g.beginPath(); g.moveTo(-70, -40); g.lineTo(80, -44); g.lineTo(70, 20); g.lineTo(30, 6); g.lineTo(10, 34); g.lineTo(-60, 26); g.closePath(); g.fill();
    g.fillStyle = '#1a1a1a'; g.font = 'bold 20px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('SHOW', 0, -12);
    g.fillRect(-48, -2, 70, 4); g.fillRect(-48, 8, 50, 4);
    g.restore();
    escorrido(g, B, B, W - 2 * B, H - 2 * B, r, 50);
    for (const [bx, by] of [[30, 30], [W - 30, 30], [30, H - 30], [W - 30, H - 30]]) {
      g.fillStyle = 'rgba(110,70,36,0.6)'; g.beginPath(); g.ellipse(bx, by + 8, 10, 18, 0, 0, 6.28); g.fill();
      g.fillStyle = '#8a8e92'; g.beginPath(); g.arc(bx, by, 6, 0, 6.28); g.fill();
    }
  }
  // anúncio do comércio (inventado): branco com faixa vermelha e a seta
  {
    const [x, y, w, h] = [0, 480, 512, 512], [a, b, c2] = ANUNCIOS[hash(nome) % ANUNCIOS.length];
    g.fillStyle = '#3c3f44'; g.fillRect(x, y, w, h);
    g.fillStyle = '#f4f2ec'; g.fillRect(x + 14, y + 14, w - 28, h - 28);
    g.fillStyle = '#c4241e'; g.fillRect(x + 14, y + 200, w - 28, 120);
    g.textAlign = 'center'; g.fillStyle = '#1b3f98'; g.font = 'bold 64px Arial, sans-serif'; g.fillText(a, x + w / 2, y + 100);
    g.font = 'bold 50px Arial, sans-serif'; g.fillText(b, x + w / 2, y + 170);
    g.fillStyle = '#ffffff'; g.font = 'bold 34px Arial, sans-serif'; g.fillText(c2, x + w / 2, y + 272);
    g.fillStyle = '#c4241e'; g.beginPath(); g.moveTo(x + 60, y + 410); g.lineTo(x + 110, y + 370); g.lineTo(x + 110, y + 395); g.lineTo(x + 200, y + 395); g.lineTo(x + 200, y + 425); g.lineTo(x + 110, y + 425); g.lineTo(x + 110, y + 450); g.closePath(); g.fill();
    g.font = 'bold 38px Arial, sans-serif'; g.textAlign = 'left'; g.fillText('NA ESQUINA', x + 220, y + 425);
    grao(g, x, y, w, h, r, 3000);
    riscos(g, x + 14, y + 14, w - 28, h - 28, r, 50, '#ffffff');
    escorrido(g, x + 14, y + 14, w - 28, h - 28, r, 30);
    adesivo(g, x + 130 + r() * 250, y + 470, r, 64, 40);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 14, y + 14, w - 28, h - 28);   // desbotado de sol
  }
  // moldura (bordas da placa)
  g.fillStyle = '#3c3f44'; g.fillRect(512, 480, 256, 64); grao(g, 512, 480, 256, 64, r, 600, 0.15); riscos(g, 512, 480, 256, 64, r, 10, '#8a8e92');
  // poste: cinza-escuro, descascado, adesivos na altura da mão, ferrugem e barro no pé (o pé é a esquerda)
  {
    const [x, y, w, h] = [512, 560, 512, 64];
    g.fillStyle = '#44474c'; g.fillRect(x, y, w, h);
    grao(g, x, y, w, h, r, 1500, 0.15);
    for (let i = 0; i < 30; i++) { g.fillStyle = r() < 0.5 ? 'rgba(140,144,148,0.6)' : 'rgba(110,70,36,0.6)'; g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 2 + r() * 8, 1 + r() * 4, 0, 0, 6.28); g.fill(); }
    for (let i = 0; i < 6; i++) adesivo(g, x + w * (0.4 + r() * 0.2), y + r() * h, r, 26, 18);
    const p = g.createLinearGradient(x, 0, x + w * 0.25, 0); p.addColorStop(0, 'rgba(96,66,40,0.8)'); p.addColorStop(1, 'rgba(96,66,40,0)');
    g.fillStyle = p; g.fillRect(x, y, w * 0.25, h);
  }
  // colar de concreto com barro
  g.fillStyle = '#9a948a'; g.fillRect(512, 640, 128, 64); grao(g, 512, 640, 128, 64, r, 800, 0.2);
  { const p = g.createLinearGradient(0, 704, 0, 640); p.addColorStop(0, 'rgba(80,62,40,0.7)'); p.addColorStop(1, 'rgba(80,62,40,0)'); g.fillStyle = p; g.fillRect(512, 640, 128, 64); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.15 });
  MATS.set(k, m);
  return m;
}

// --- geometria (uma só para todas as placas) ---------------------------------------------------------------------
const noRet = (g, Q, troca = false) => {
  const x = g.index ? g.toNonIndexed() : g, uv = x.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const a = troca ? uv.getY(i) : uv.getX(i), b = troca ? uv.getX(i) : uv.getY(i); uv.setXY(i, Q[0] + lim(a) * (Q[2] - Q[0]), Q[1] + lim(b) * (Q[3] - Q[1])); }
  return x;
};
// caixa com frente e verso numa região e as bordas em outra (faces do Box: +x, -x, +y, -y, +z, -z; 4 vértices cada)
function painel(w, h, d, Q) {
  const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv;
  for (let f = 0; f < 6; f++) { const Z = f >= 4 ? Q : R.moldura; for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, Z[0] + uv.getX(i) * (Z[2] - Z[0]), Z[1] + uv.getY(i) * (Z[3] - Z[1])); }
  return b.toNonIndexed();
}
const PW = 1.0, PH = 0.46, PX = 0.08 + PW / 2, PY = 2.62;
let GEO = null;
function geoPlaca() {
  if (GEO) return GEO;
  const p = [];
  p.push(noRet(new THREE.CylinderGeometry(0.036, 0.04, 3.02, 10, 1, true).translate(0, 1.51, 0), R.poste, true));
  p.push(noRet(new THREE.CylinderGeometry(0.046, 0.04, 0.05, 10).translate(0, 3.045, 0), R.moldura));   // tampa
  p.push(noRet(new THREE.CylinderGeometry(0.075, 0.095, 0.07, 10).translate(0, 0.035, 0), R.colar));    // colar
  p.push(painel(PW, PH, 0.04, R.placa).translate(PX, PY, 0));
  for (const dy of [-0.15, 0.15]) {   // braços da bandeira, com a braçadeira em volta do poste
    p.push(painel(0.1, 0.04, 0.02, R.moldura).translate(0.06, PY + dy, 0));
    p.push(noRet(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 8, 1, true).translate(0, PY + dy, 0), R.moldura));
  }
  // anúncio no topo, por cima da tampa, preso por um cano curto
  p.push(noRet(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8, 1, true).translate(0, 3.15, 0), R.poste, true));
  p.push(painel(0.58, 0.58, 0.045, R.anuncio).translate(0, 3.54, 0));
  GEO = mergeGeometries(p);
  return GEO;
}
export function criarPlaca(nome, bairro = '') {
  const k = new THREE.Mesh(geoPlaca(), material(nome, bairro));
  k.castShadow = k.receiveShadow = true;
  return k;
}
