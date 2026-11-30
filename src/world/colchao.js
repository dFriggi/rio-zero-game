// Colchão de solteiro largado na calçada (colchao em ruaRio.js).
// A partir de fotos de colchões jogados na rua (só a forma): espuma de 1,88 × 0,88 × 0,17 m com as bordas boleadas
// e a lateral estufada, o miolo afundado de tanto dormir e uma ponta empenada para cima. Dois tecidos: jacquard bege
// de flores apagadas e o listrado azul. Matelassê em losango, debrum em cima e embaixo, os respiros de metal na
// lateral, manchas d'água amareladas, encardido subindo do chão e um rasgo na quina mostrando a espuma amarela.
// Três arrumações: a cama de quem dormiu ali (cobertor cinza de doação caindo pela lateral até o chão e o
// travesseiro), o colchão listrado só com o travesseiro, e o colchão com o cobertor embolado numa ponta.
// Um atlas de canvas 1024×1024 e uma geometria por arrumação, em cache: cada colchão é uma malha e um material.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const L = 1.88, W = 0.88, H = 0.17;
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const AW = 1024, regiao = ([x, y, w, h]) => [(x + 1) / AW, 1 - (y + h - 1) / AW, (x + w - 1) / AW, 1 - (y + 1) / AW];
const R = {
  topoA: regiao([0, 0, 512, 240]), topoB: regiao([0, 256, 512, 240]),
  ladoA: regiao([0, 512, 512, 48]), ladoB: regiao([0, 576, 512, 48]),
  fronha: regiao([0, 640, 256, 176]), cobertor: regiao([512, 0, 512, 660]),
};
const naRegiao = (Q, u, v) => [Q[0] + lim(u) * (Q[2] - Q[0]), Q[1] + lim(v) * (Q[3] - Q[1])];

// --- textura -----------------------------------------------------------------------------------------------------
function grao(g, x, y, w, h, r, n, a = 0.06) {
  for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); }
}
function nodoa(g, x, y, raio, r, cor = '150,110,40') {   // mancha d'água: borrão claro com a borda mais escura
  const pts = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28; pts.push([x + Math.cos(a) * raio * (0.7 + r() * 0.5), y + Math.sin(a) * raio * (0.6 + r() * 0.5)]); }
  const caminho = () => { g.beginPath(); pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); };
  caminho(); g.fillStyle = `rgba(${cor},${0.12 + r() * 0.1})`; g.fill();
  caminho(); g.strokeStyle = `rgba(${cor},${0.25 + r() * 0.15})`; g.lineWidth = 1.5 + r() * 2; g.stroke();
}
function matelasse(g, x, y, w, h, passo, escuro, claro) {   // losangos costurados, com o estufado claro entre as costuras
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let k = -h; k < w + h; k += passo) {
    for (const s of [1, -1]) {
      const x0 = s > 0 ? x + k : x + k, x1 = s > 0 ? x + k + h : x + k - h;
      g.strokeStyle = claro; g.lineWidth = 5; g.beginPath(); g.moveTo(x0 + 3, y); g.lineTo(x1 + 3, y + h); g.stroke();
      g.strokeStyle = escuro; g.lineWidth = 1.2; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y + h); g.stroke(); g.setLineDash([]);
    }
  }
  g.restore();
}
function encardir(g, x, y, w, h, forte) {   // borda encardida em volta
  const gr = g.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.3, x + w / 2, y + h / 2, Math.max(w, h) * 0.62);
  gr.addColorStop(0, 'rgba(70,56,40,0)'); gr.addColorStop(1, `rgba(70,56,40,${forte})`);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
function chao(g, x, y, w, h, forte) {   // sujeira subindo do pé (o pé fica embaixo no canvas)
  const gr = g.createLinearGradient(0, y + h, 0, y);
  gr.addColorStop(0, `rgba(66,54,40,${forte})`); gr.addColorStop(0.7, 'rgba(66,54,40,0)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
let MAT = null;
function material() {
  if (MAT) return MAT;
  const c = document.createElement('canvas'); c.width = c.height = AW;
  const g = c.getContext('2d'), r = semente(1717);
  // topo A: jacquard bege com flores apagadas
  {
    const [x, y, w, h] = [0, 0, 512, 240];
    g.fillStyle = '#d6ccb4'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 70; i++) {
      const cx = x + r() * w, cy = y + r() * h, s = 6 + r() * 10;
      g.strokeStyle = r() < 0.5 ? 'rgba(255,250,235,0.35)' : 'rgba(150,135,105,0.3)'; g.lineWidth = 1.4;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.28; g.beginPath(); g.ellipse(cx + Math.cos(a) * s * 0.6, cy + Math.sin(a) * s * 0.6, s * 0.5, s * 0.25, a, 0, 6.28); g.stroke(); }
      g.beginPath(); g.arc(cx + s, cy + s * 0.4, s * 1.4, 2.4, 4.4); g.stroke();
    }
    matelasse(g, x, y, w, h, 46, 'rgba(110,96,70,0.55)', 'rgba(255,250,235,0.18)');
    grao(g, x, y, w, h, r, 3000);
    // miolo encardido de tanto dormir, manchas d'água e respingos
    const m = g.createRadialGradient(x + w * 0.45, y + h * 0.5, 10, x + w * 0.45, y + h * 0.5, 170);
    m.addColorStop(0, 'rgba(120,96,60,0.25)'); m.addColorStop(1, 'rgba(120,96,60,0)');
    g.fillStyle = m; g.fillRect(x, y, w, h);
    for (let i = 0; i < 6; i++) nodoa(g, x + 40 + r() * (w - 80), y + 30 + r() * (h - 60), 18 + r() * 34, r);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(60,48,34,${0.2 + r() * 0.3})`; g.beginPath(); g.arc(x + r() * w, y + r() * h, 0.8 + r() * 2, 0, 6.28); g.fill(); }
    encardir(g, x, y, w, h, 0.55);
  }
  // topo B: listrado azul (listras atravessando o colchão)
  {
    const [x, y, w, h] = [0, 256, 512, 240];
    g.fillStyle = '#e2e2e0'; g.fillRect(x, y, w, h);
    for (let px = x; px < x + w; px += 26) {
      g.fillStyle = '#3e5c9a'; g.fillRect(px, y, 3, h); g.fillRect(px + 7, y, 1.5, h);
      g.fillStyle = '#9aa8c8'; g.fillRect(px + 15, y, 5, h);
    }
    matelasse(g, x, y, w, h, 40, 'rgba(60,64,80,0.45)', 'rgba(255,255,255,0.2)');
    grao(g, x, y, w, h, r, 3000);
    for (let i = 0; i < 5; i++) nodoa(g, x + 40 + r() * (w - 80), y + 30 + r() * (h - 60), 16 + r() * 30, r);
    encardir(g, x, y, w, h, 0.6);
  }
  // laterais: A bege com debrum e respiros; B azul com estrelas. Rasgo com espuma perto da ponta direita.
  for (const [y, base, debrum] of [[512, '#cbc0a6', '#a8987a'], [576, '#dfe2ea', '#2e4a86']]) {
    const [x, w, h] = [0, 512, 48];
    g.fillStyle = base; g.fillRect(x, y, w, h);
    if (y === 576) {
      for (let px = 0; px < w; px += 34) { g.fillStyle = '#9aa8c8'; g.fillRect(px, y, 12, h); g.fillStyle = '#3e5c9a'; g.save(); g.translate(px + 25, y + 24); for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 4); g.fillRect(-1.5, -6, 3, 12); } g.restore(); }
    } else {
      for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(255,250,235,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(r() * w, y + r() * h, 5 + r() * 8, r() * 6, r() * 6 + 3); g.stroke(); }
    }
    grao(g, x, y, w, h, r, 900);
    g.fillStyle = debrum; g.fillRect(x, y, w, 4); g.fillRect(x, y + h - 4, w, 4);
    for (let px = 60; px < w; px += 150) {   // respiros
      g.fillStyle = '#5a5a58'; g.beginPath(); g.arc(px, y + 22, 4, 0, 6.28); g.fill();
      g.fillStyle = '#1e1c1a'; g.beginPath(); g.arc(px, y + 22, 2, 0, 6.28); g.fill();
    }
    chao(g, x, y, w, h, 0.7);
    for (let i = 0; i < 4; i++) nodoa(g, r() * w, y + 10 + r() * 30, 8 + r() * 10, r);
    // rasgo na ponta: espuma amarela aparecendo, borda de tecido desfiada
    g.fillStyle = '#d8b850'; g.beginPath();
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * 6.28; g[i ? 'lineTo' : 'moveTo'](470 + Math.cos(a) * (14 + r() * 6), y + 22 + Math.sin(a) * (9 + r() * 4)); }
    g.fill();
    grao(g, 450, y + 10, 40, 24, r, 120, 0.25);
    g.strokeStyle = 'rgba(60,50,36,0.7)'; g.lineWidth = 1.5; g.stroke();
  }
  // fronha amarelada, amassada, com a costura em volta e a mancha de baba
  {
    const [x, y, w, h] = [0, 640, 256, 176];
    g.fillStyle = '#e2d9c2'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 26; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(255,255,250,0.4)' : 'rgba(120,104,76,0.3)'; g.lineWidth = 1 + r() * 2; g.beginPath(); const a = x + r() * w, b = y + r() * h; g.moveTo(a, b); g.quadraticCurveTo(a + 20, b + (r() - 0.5) * 20, a + 30 + r() * 30, b + (r() - 0.5) * 30); g.stroke(); }
    nodoa(g, x + w * 0.55, y + h * 0.5, 26, r, '170,140,60');
    grao(g, x, y, w, h, r, 1200);
    encardir(g, x, y, w, h, 0.45);
    g.strokeStyle = 'rgba(120,104,76,0.6)'; g.setLineDash([3, 3]); g.strokeRect(x + 8, y + 8, w - 16, h - 16); g.setLineDash([]);
  }
  // cobertor cinza de doação: mescla felpuda, faixas marrons nas pontas, bainha, bolinhas, sujeira na ponta do chão
  {
    const [x, y, w, h] = [512, 0, 512, 660];
    g.fillStyle = '#7c7a76'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 26000; i++) { g.fillStyle = ['rgba(190,186,176,0.4)', 'rgba(40,38,36,0.35)', 'rgba(120,104,86,0.3)'][Math.floor(r() * 3)]; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1); }
    for (const yy of [y + 40, y + h - 70]) {
      g.fillStyle = '#6e4e34'; g.fillRect(x, yy, w, 14); g.fillRect(x, yy + 24, w, 8);
      g.fillStyle = '#a89878'; g.fillRect(x, yy + 18, w, 3);
    }
    g.strokeStyle = '#3a3632'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(170,164,150,0.5)'; g.beginPath(); g.arc(x + r() * w, y + r() * h, 1 + r() * 1.4, 0, 6.28); g.fill(); }
    for (let i = 0; i < 5; i++) nodoa(g, x + r() * w, y + r() * h * 0.7, 20 + r() * 30, r, '40,30,20');
    const p = g.createLinearGradient(0, y + h, 0, y + h * 0.6);
    p.addColorStop(0, 'rgba(70,58,42,0.6)'); p.addColorStop(1, 'rgba(70,58,42,0)');
    g.fillStyle = p; g.fillRect(x, y + h * 0.6, w, h * 0.4);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide });
  return MAT;
}

// --- geometria ---------------------------------------------------------------------------------------------------
// altura do topo: borda boleada, miolo afundado, calombos e a ponta (x+, z+) empenada para cima
const empeno = (x, z) => 0.06 * lim((x / (L / 2) - 0.8) / 0.2) * lim((z / (W / 2) - 0.4) / 0.6);
function alturaTopo(x, z) {
  const u = x / (L / 2), w = z / (W / 2), borda = Math.max(Math.abs(u), Math.abs(w));
  return H - 0.04 * borda ** 6 - 0.028 * (1 - u * u) * (1 - w * w) + 0.006 * Math.sin(x * 9 + 1) * Math.sin(z * 11) + empeno(x, z);
}
// normais lisas entre faces que dividem a mesma posição
function alisar(geo) {
  geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal, soma = new Map(), k = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const c = k(i), s = soma.get(c) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); soma.set(c, s); }
  for (let i = 0; i < p.count; i++) { const [a, b, c] = soma.get(k(i)), l = Math.hypot(a, b, c) || 1; n.setXYZ(i, a / l, b / l, c / l); }
  return geo;
}
function geoColchao(tecido) {
  const b = new THREE.BoxGeometry(L, H, W, 12, 2, 6);
  const topo = tecido ? R.topoB : R.topoA, lado = tecido ? R.ladoB : R.ladoA;
  const p = b.attributes.position, uv = b.attributes.uv;
  // faces do BoxGeometry(12, 2, 6): +x 0–20, -x 21–41, +y 42–132, -y 133–223, +z 224–262, -z 263–301
  const faces = [[0, 21, 'ponta'], [21, 42, 'ponta'], [42, 133, 'topo'], [133, 224, 'baixo'], [224, 263, 'lado'], [263, 302, 'lado']];
  for (const [de, ate, f] of faces) for (let i = de; i < ate; i++) {
    const [a, c] = f === 'topo' ? naRegiao(topo, uv.getX(i), uv.getY(i))
      : f === 'baixo' ? naRegiao(lado, uv.getX(i), 0.02)
      : f === 'ponta' ? naRegiao(lado, uv.getX(i) * (W / L), uv.getY(i)) : naRegiao(lado, uv.getX(i), uv.getY(i));
    uv.setXY(i, a, c);
  }
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), z = p.getZ(i);
    const t = (p.getY(i) + H / 2) / H, u = x / (L / 2), w = z / (W / 2);
    // lateral estufada no meio da altura e quinas arredondadas na planta
    const estufa = 0.014 * Math.sin(Math.PI * t), quina = Math.max(0, Math.abs(u) - 0.92) * Math.max(0, Math.abs(w) - 0.8) * 1.6;
    if (Math.abs(u) > 0.999) x += Math.sign(u) * (estufa - quina * 0.1);
    if (Math.abs(w) > 0.999) z += Math.sign(w) * (estufa - quina * 0.1);
    const y = t < 0.01 ? empeno(x, z) : t > 0.99 ? alturaTopo(x, z) : (alturaTopo(x, z) + empeno(x, z)) * 0.5 + (Math.abs(u) > 0.999 || Math.abs(w) > 0.999 ? -0.004 : 0);
    p.setXYZ(i, x, y, z);
  }
  return alisar(b);
}
// cobertor: pano por cima do colchão que cai pela lateral (z+) e deita no chão
function geoCobertor() {
  const NS = 12, ND = 18, LARG = 1.0, COMP = 1.2, x0 = -0.15, z0 = -W / 2 + 0.06, borda = W / 2 + 0.03;
  const g = new THREE.PlaneGeometry(1, 1, NS, ND), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) + 0.5, d0 = 0.5 - p.getY(i);   // s na largura, d no comprimento (0 em cima do colchão)
    const x = x0 + s * LARG + 0.04 * Math.sin(d0 * 7);
    const d = d0 * COMP + 0.05 * Math.sin(s * 5 + 1);
    let y, z = z0 + d;
    const ruga = 0.018 * Math.max(0, Math.sin(x * 10 + d * 4)) ** 3 + 0.01 * Math.sin(x * 23 + d * 9);
    if (z < borda) {
      y = alturaTopo(x, Math.min(z, W / 2 - 0.01)) + 0.012 + ruga + 0.035 * Math.exp(-(((d - 0.25) / 0.07) ** 2));   // dobra
    } else {
      const queda = z - borda, alto = alturaTopo(x, W / 2) * 0.85;
      z = borda + 0.02 * Math.sin(x * 6);
      if (queda < alto) y = alto - queda;
      else { const chao = queda - alto; y = 0.012 + 0.05 * Math.max(0, Math.sin(x * 7 + chao * 9)) ** 2 * lim(chao * 8) + Math.abs(ruga) * 0.5; z += chao * 0.8; }
    }
    p.setXYZ(i, x, y, z);
    const [a, c] = naRegiao(R.cobertor, s, 1 - d0);
    uv.setXY(i, a, c);
  }
  g.computeVertexNormals();
  return g;
}
// só posição, com os vértices juntos (a deformação não abre o bolo nas emendas)
const mergeVerticesPos = (g) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); };
// cobertor embolado: um bolo amassado
function geoBolo(r) {
  const g = mergeVerticesPos(new THREE.IcosahedronGeometry(1, 2)), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = 1 + 0.16 * Math.abs(Math.sin(x * 6 + z * 3 + r)) + 0.1 * Math.sin(y * 8 + x * 5) + 0.12 * Math.sin(z * 5 - x * 2);
    p.setXYZ(i, x * f * 0.38, Math.max(-0.35, y * f) * 0.17 + 0.05, z * f * 0.32);
    const [a, c] = naRegiao(R.cobertor, (Math.atan2(z, x) / 6.28 + 0.5), y * 0.25 + 0.4);
    uv[i * 2] = a; uv[i * 2 + 1] = c;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
// travesseiro: caixa estufada, fino nas bordas
function geoTravesseiro() {
  const g = new THREE.BoxGeometry(0.52, 0.13, 0.36, 4, 2, 3), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 0.26, t = p.getY(i) / 0.065, w = p.getZ(i) / 0.18;
    const cheio = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - w ** 4)));
    p.setXYZ(i, p.getX(i) * (1 - 0.06 * Math.abs(t)), p.getY(i) * (0.3 + 0.7 * cheio) * 1.25 - (t > 0 ? 0.025 * Math.exp(-((u - 0.1) ** 2 + w ** 2) * 3) : 0), p.getZ(i) * (1 - 0.08 * Math.abs(t)));
    const [a, c] = naRegiao(R.fronha, uv.getX(i), uv.getY(i));
    uv.setXY(i, a, c);
  }
  return alisar(g);
}
const GEO = new Map();
const TRAV = { x: -L / 2 + 0.32, z: -0.05 };
function geoArrumacao(forma) {
  if (GEO.has(forma)) return GEO.get(forma);
  const partes = [geoColchao(forma === 1)];
  if (forma !== 2) partes.push(geoTravesseiro().rotateY(0.25).translate(TRAV.x, alturaTopo(TRAV.x, TRAV.z) + 0.045, TRAV.z));
  if (forma === 0) partes.push(geoCobertor());
  if (forma === 2) partes.push(geoBolo(1.3).rotateY(0.4).translate(L / 2 - 0.35, alturaTopo(L / 2 - 0.35, -0.1) - 0.02, -0.1));
  const geo = mergeGeometries(partes.map((q) => (q.index ? q.toNonIndexed() : q)));
  GEO.set(forma, geo);
  return geo;
}
export function criarColchao(forma = Math.floor(Math.random() * 3)) {
  const k = new THREE.Mesh(geoArrumacao(forma), material());
  k.castShadow = k.receiveShadow = true;
  return k;
}
