// Mesas e cadeiras do jogo.
//   de plástico (calçada do boteco, mesaBar e pilhaCadeiras em ruaRio.js): a cadeira monobloco com braço e a mesa
//     quadrada de plástico, as amarelas de cerveja (e umas vermelhas). A marca é inventada: "ZERO GRAU", no encosto
//     e nas quatro bordas do tampo. Encosto curvo com rasgos, braços que descem e viram a perna da frente, pernas
//     abertas, o furo do guarda-sol no meio da mesa; tinta desbotada de sol, arranhões, encardido no pé, marca de
//     copo e queimado de cigarro. Em cima da mesa, às vezes, a garrafa de 600 ml e o copo americano.
//   de bar (m.mesa e m.cadeira em kitMapa.js, nos interiores): a cadeira de madeira curvada (tipo austríaca), assento
//     redondo de palhinha (às vezes rasgada), o arco do encosto com a volta de dentro e o aro entre as pernas; a mesa
//     de tampo de tábuas envernizado e gasto, no pé de ferro fundido com a base redonda.
// Toda geometria fica em cache e cada família de peça usa um material com um atlas de canvas (o plástico, um por cor).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const AMARELO = 0xf8d01c, VERMELHO = 0xc22a22;
export const corBoteco = () => (Math.random() < 0.75 ? AMARELO : VERMELHO);

const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const regiao = (W, H) => ([x, y, w, h]) => [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
const GEO = new Map();
const cache = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };

// uv por triângulo: f(normal da face, x, y, z) → [retângulo, u, v] (u e v de 0 a 1 dentro do retângulo)
function mapear(geo, f) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = V(), b = V(), c = V(), n = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    for (let j = 0; j < 3; j++) {
      const [R, u, v] = f(n, p.getX(i + j), p.getY(i + j), p.getZ(i + j));
      uv[(i + j) * 2] = R[0] + lim(u) * (R[2] - R[0]);
      uv[(i + j) * 2 + 1] = R[1] + lim(v) * (R[3] - R[1]);
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  g.clearGroups();
  return g;
}
function retArred(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape(), x0 = cx - w / 2, y0 = cy - h / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + h - r); s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
const tubo = (pts, r, seg, rad = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad, false);
// barra de seção quadrada (girada 45°) de a até b, afinando
function barra(a, b, rA, rB) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(rB, rA, d.length(), 4, 1);
  g.rotateY(Math.PI / 4);
  g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)));
  return g;
}
// quanto subir uma peça deitada (girada em z, ou em x) para o lado encostar no chão
const PISO = new Map();
function alturaDeitada(geo, chave, rz, rx = 0) {
  const k = `${chave}|${rz}|${rx}`;
  if (!PISO.has(k)) {
    const g = geo.clone(); g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)));
    g.computeBoundingBox(); PISO.set(k, -g.boundingBox.min.y); g.dispose();
  }
  return PISO.get(k);
}
function malha(geo, mat) { const k = new THREE.Mesh(geo, mat); k.castShadow = k.receiveShadow = true; return k; }

// --- desenho -----------------------------------------------------------------------------------------------------
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
function tom(c, f) {   // clareia (f > 0) ou escurece (f < 0)
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const m = (v) => Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}
function grao(g, x, y, w, h, r, n, claro = 0.06, escuro = 0.07) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${claro * r()})` : `rgba(0,0,0,${escuro * r()})`;
    g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}
function arranhoes(g, x, y, w, h, r, n, cor, larg = 1) {
  g.strokeStyle = cor; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, l = 4 + r() * 22, px = x + r() * w, py = y + r() * h;
    g.globalAlpha = 0.25 + r() * 0.45; g.lineWidth = larg * (0.6 + r() * 0.8);
    g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a + 0.3) * l * 0.5, py + Math.sin(a + 0.3) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
}
function mancha(g, x, y, raio, cor, alfa) {
  const gr = g.createRadialGradient(x, y, 0, x, y, raio);
  gr.addColorStop(0, cor.replace('A', alfa)); gr.addColorStop(1, cor.replace('A', 0));
  g.fillStyle = gr; g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
}
// marca de copo: anel fino e falhado
function anel(g, x, y, raio, cor, r) {
  g.strokeStyle = cor; g.lineWidth = 1.2 + r() * 1.4;
  for (let k = 0; k < 3; k++) {
    const a0 = r() * 6.28; g.globalAlpha = 0.18 + r() * 0.22;
    g.beginPath(); g.arc(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, raio * (0.96 + r() * 0.08), a0, a0 + 1.5 + r() * 3.5); g.stroke();
  }
  g.globalAlpha = 1;
}
// a cerveja inventada do jogo: oval com "ZERO GRAU", "CERVEJA" em cima e o floco de neve
function logo(g, cx, cy, s, frente, fundo, r) {
  g.save(); g.translate(cx, cy);
  g.fillStyle = fundo; g.beginPath(); g.ellipse(0, 0, s, s * 0.56, 0, 0, 6.28); g.fill();
  g.strokeStyle = frente; g.lineWidth = s * 0.05; g.beginPath(); g.ellipse(0, 0, s * 0.9, s * 0.48, 0, 0, 6.28); g.stroke();
  g.fillStyle = frente; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic 900 ${Math.round(s * 0.42)}px "Arial Black", Impact, sans-serif`;
  g.fillText('ZERO', 0, -s * 0.02);
  g.font = `bold ${Math.round(s * 0.17)}px Arial, sans-serif`;
  g.fillText('CERVEJA', 0, -s * 0.33);
  g.fillText('GRAU', 0, s * 0.3);
  g.strokeStyle = frente; g.lineWidth = s * 0.035;
  [-0.62, 0.62].forEach((dx) => { for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(s * dx - Math.cos(a) * s * 0.09, -Math.sin(a) * s * 0.09); g.lineTo(s * dx + Math.cos(a) * s * 0.09, Math.sin(a) * s * 0.09); g.stroke(); } });
  g.restore();
  // a estampa gasta: riscos e falhas da cor de fundo do plástico
  void r;
}
function desgastarEstampa(g, x, y, w, h, base, r, n = 40) {
  g.strokeStyle = base; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, a = r() * 6.28, l = 2 + r() * 10;
    g.globalAlpha = 0.5 + r() * 0.5; g.lineWidth = 0.8 + r() * 2.2;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); g.stroke();
  }
  g.globalAlpha = 1;
}

// --- plástico ----------------------------------------------------------------------------------------------------
const PW = 512, rp = regiao(PW, PW);
const PR = { lado: rp([0, 0, 256, 256]), assento: rp([256, 0, 256, 256]), encosto: rp([0, 256, 256, 256]), mesa: rp([256, 256, 256, 256]) };
function estampa(cor) {   // cor do logo conforme o plástico (só amarelo e vermelho levam a marca)
  const r = (cor >> 16) & 255, g = (cor >> 8) & 255, b = cor & 255;
  if (r > 180 && g > 140 && b < 90) return { frente: '#c41e1a', fundo: null };
  if (r > 150 && g < 80 && b < 80) return { frente: '#f4f0e6', fundo: null };
  return null;
}
function texPlastico(cor) {
  const c = document.createElement('canvas'); c.width = c.height = PW;
  const g = c.getContext('2d'), r = semente(cor % 9973 + 11), base = hex(cor), marca = estampa(cor);
  g.fillStyle = base; g.fillRect(0, 0, PW, PW);
  grao(g, 0, 0, PW, PW, r, 9000, 0.05, 0.05);
  // sol: manchas desbotadas por toda parte, mais fortes no assento, no tampo e no alto do encosto
  for (let i = 0; i < 40; i++) mancha(g, r() * PW, r() * PW, 30 + r() * 70, 'rgba(255,250,235,A)', 0.06 + r() * 0.08);
  // lado (pernas, braços, bordas): encardido subindo do pé, respingo de barro, arranhões
  {
    const sujo = g.createLinearGradient(0, 256, 0, 150);
    sujo.addColorStop(0, 'rgba(58,44,30,0.55)'); sujo.addColorStop(1, 'rgba(58,44,30,0)');
    g.fillStyle = sujo; g.fillRect(0, 150, 256, 106);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(60,46,32,${0.2 + r() * 0.4})`; g.beginPath(); g.arc(r() * 256, 200 + r() * 56, 0.8 + r() * 2.2, 0, 6.28); g.fill(); }
    arranhoes(g, 0, 0, 256, 256, r, 70, tom(cor, 0.55));
    arranhoes(g, 0, 0, 256, 256, r, 10, 'rgba(40,30,24,0.6)');
  }
  // assento: lustroso e mais claro no meio (gasto de sentar), riscos, marca de copo e encardido nas bordas
  {
    mancha(g, 384, 128, 110, 'rgba(255,252,240,A)', 0.16);
    arranhoes(g, 256, 0, 256, 256, r, 90, tom(cor, 0.5));
    const borda = g.createRadialGradient(384, 128, 70, 384, 128, 180);
    borda.addColorStop(0, 'rgba(50,40,30,0)'); borda.addColorStop(1, 'rgba(50,40,30,0.35)');
    g.fillStyle = borda; g.fillRect(256, 0, 256, 256);
    anel(g, 300 + r() * 40, 200 + r() * 30, 18, '#5a4020', r);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(50,40,30,${0.2 + r() * 0.3})`; g.fillRect(256 + r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  }
  // encosto (frente): o logo embaixo dos rasgos, gasto; sujeira de mão no alto
  {
    if (marca) {
      logo(g, 128, 256 + 256 * 0.52, 78, marca.frente, base, r);
      desgastarEstampa(g, 40, 256 + 90, 176, 100, base, r, 70);
    }
    arranhoes(g, 0, 256, 256, 256, r, 50, tom(cor, 0.5));
    const mao = g.createLinearGradient(0, 256, 0, 300);
    mao.addColorStop(0, 'rgba(50,40,30,0.35)'); mao.addColorStop(1, 'rgba(50,40,30,0)');
    g.fillStyle = mao; g.fillRect(0, 256, 256, 44);
  }
  // tampo da mesa: frisos de molde em quadrados, a marca nas quatro bordas, o aro do guarda-sol,
  // marcas de copo e de garrafa, queimado de cigarro e riscos
  {
    const cx = 384, cy = 384;
    for (let k = 1; k < 6; k++) {
      const d = 22 * k + 18;
      g.strokeStyle = tom(cor, 0.22); g.lineWidth = 1.2; g.strokeRect(cx - d, cy - d, d * 2, d * 2);
      g.strokeStyle = tom(cor, -0.2); g.lineWidth = 1; g.strokeRect(cx - d + 1.5, cy - d + 1.5, d * 2, d * 2);
    }
    g.strokeStyle = tom(cor, -0.35); g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 9, 0, 6.28); g.stroke();
    if (marca) {
      for (let k = 0; k < 4; k++) {
        g.save(); g.translate(cx, cy); g.rotate(k * Math.PI / 2);
        g.fillStyle = marca.frente; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'italic 900 27px "Arial Black", Impact, sans-serif'; g.fillText('ZERO GRAU', 0, 104);
        g.restore();
      }
      desgastarEstampa(g, 256, 256, 256, 256, base, r, 45);
    }
    mancha(g, cx, cy, 120, 'rgba(255,252,240,A)', 0.12);
    for (let i = 0; i < 6; i++) anel(g, 290 + r() * 190, 290 + r() * 190, 14 + r() * 8, '#5a3c1a', r);
    for (let i = 0; i < 3; i++) { const x = 270 + r() * 220, y = 270 + r() * 220; mancha(g, x, y, 5 + r() * 3, 'rgba(30,20,14,A)', 0.8); }
    arranhoes(g, 256, 256, 256, 256, r, 120, tom(cor, 0.5));
    arranhoes(g, 256, 256, 256, 256, r, 30, 'rgba(40,30,24,0.8)');
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const MAT_PL = new Map();
export function matPlastico(cor) {
  if (!MAT_PL.has(cor)) MAT_PL.set(cor, new THREE.MeshStandardMaterial({ map: texPlastico(cor), roughness: 0.5, metalness: 0 }));
  return MAT_PL.get(cor);
}
// lado: projeção pela face (x ou z na horizontal, a altura na vertical)
const ladoPl = (n, x, y, z) => [PR.lado, (Math.abs(n.x) > Math.abs(n.z) ? z : x) / 0.8 + 0.5, y / 0.9];

// cadeira monobloco com braço: frente em +z, encosto em -z, assento a 0,44 m
function geoCadeiraPlastico() {
  return cache('cadPl', () => {
    const partes = [];
    // assento: placa arredondada com borda boleada
    const as = new THREE.ExtrudeGeometry(retArred(0.46, 0.42, 0.07), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 1, curveSegments: 3 });
    partes.push(mapear(as, (n, x, y, z) => (n.z > 0.6 ? [PR.assento, x / 0.5 + 0.5, y / 0.46 + 0.5] : [PR.lado, x / 0.5 + 0.5, 0.55 + z * 2]))
      .rotateX(-Math.PI / 2).translate(0, 0.418, 0.01));
    // encosto: placa com quatro rasgos, curva (as pontas vêm para a frente) e reclinada
    const s = new THREE.Shape();
    s.moveTo(-0.21, 0); s.lineTo(0.21, 0); s.lineTo(0.232, 0.31); s.quadraticCurveTo(0.238, 0.375, 0.17, 0.39);
    s.quadraticCurveTo(0, 0.43, -0.17, 0.39); s.quadraticCurveTo(-0.238, 0.375, -0.232, 0.31); s.lineTo(-0.21, 0);
    [-0.135, -0.045, 0.045, 0.135].forEach((x) => s.holes.push(retArred(0.062, 0.03, 0.012, x, 0.33 + (0.135 - Math.abs(x)) * 0.12)));
    const en = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 3 });
    const enc = mapear(en, (n, x, y) => (n.z > 0.6 ? [PR.encosto, (x + 0.24) / 0.48, y / 0.43] : [PR.lado, x / 0.5 + 0.5, 0.4 + y]));
    {
      const p = enc.attributes.position, nm = enc.attributes.normal, k = 0.09 / (0.23 * 0.23);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), d = 2 * k * x;
        p.setZ(i, p.getZ(i) + k * x * x);
        const nx = nm.getX(i) - d * nm.getZ(i), ny = nm.getY(i), nz = nm.getZ(i), l = Math.hypot(nx, ny, nz);
        nm.setXYZ(i, nx / l, ny / l, nz / l);
      }
    }
    partes.push(enc.rotateX(-0.2).translate(0, 0.43, -0.215));
    // braços que descem e viram a perna da frente (seção achatada, mais larga que alta)
    [-1, 1].forEach((l) => {
      const x = l * 0.252;
      const t = tubo([V(x * 0.95, 0.585, -0.19), V(x, 0.622, -0.07), V(x, 0.625, 0.1), V(x, 0.6, 0.2), V(x, 0.5, 0.235), V(x * 1.02, 0.25, 0.25), V(x * 1.06, 0.01, 0.275)], 0.021, 10, 5);
      const p = t.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, x + (p.getX(i) - x) * 1.55);
      t.computeVertexNormals();
      partes.push(mapear(t, ladoPl));
      // perna de trás, aberta
      partes.push(mapear(tubo([V(l * 0.19, 0.43, -0.18), V(l * 0.215, 0.22, -0.23), V(l * 0.245, 0.01, -0.285)], 0.02, 4, 5), ladoPl));
      // saia do assento entre a perna da frente e a de trás
      partes.push(mapear(new THREE.BoxGeometry(0.012, 0.05, 0.4).translate(l * 0.232, 0.395, 0.0), ladoPl));
    });
    // saia da frente
    partes.push(mapear(new THREE.BoxGeometry(0.44, 0.05, 0.012).translate(0, 0.395, 0.226), ladoPl));
    return mergeGeometries(partes);
  });
}
export function criarCadeiraPlastico(cor = AMARELO, { caida = false, r = Math.random } = {}) {
  const g = new THREE.Group(), geo = geoCadeiraPlastico(), k = malha(geo, matPlastico(cor));
  if (caida) {
    if (r() < 0.5) { const lado = r() < 0.5 ? -1 : 1; k.rotation.z = lado * Math.PI / 2; k.position.y = alturaDeitada(geo, 'cadPl', k.rotation.z); }
    else { k.rotation.x = -Math.PI / 2; k.position.y = alturaDeitada(geo, 'cadPl', 0, -Math.PI / 2); k.position.z = 0.1; }   // de costas
  }
  g.add(k);
  return g;
}

// mesa quadrada de plástico: tampo 0,70 m com o furo do guarda-sol, a aba em volta e as pernas abertas
function geoMesaPlastico() {
  return cache('mesaPl', () => {
    const partes = [];
    const tampo = retArred(0.7, 0.7, 0.05);
    const furo = new THREE.Path(); furo.absarc(0, 0, 0.022, 0, Math.PI * 2, true); tampo.holes.push(furo);
    const t = new THREE.ExtrudeGeometry(tampo, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 3 });
    partes.push(mapear(t, (n, x, y, z) => (n.z > 0.6 ? [PR.mesa, x / 0.72 + 0.5, y / 0.72 + 0.5] : [PR.lado, x / 0.8 + 0.5, 0.55 + z * 2]))
      .rotateX(-Math.PI / 2).translate(0, 0.708, 0));
    const aba = retArred(0.7, 0.7, 0.05); aba.holes.push(retArred(0.672, 0.672, 0.036));
    const a = new THREE.ExtrudeGeometry(aba, { depth: 0.055, bevelEnabled: false, curveSegments: 3 });
    partes.push(mapear(a, (n, x, y, z) => [PR.lado, (Math.abs(n.x) > Math.abs(n.y) ? y : x) / 0.8 + 0.5, 0.6 + z * 2]).rotateX(-Math.PI / 2).translate(0, 0.65, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      partes.push(mapear(barra(V(sx * 0.305, 0.7, sz * 0.305), V(sx * 0.345, 0, sz * 0.345), 0.03, 0.022), ladoPl));
    });
    return mergeGeometries(partes.map((p) => (p.index ? p.toNonIndexed() : p)));
  });
}

// garrafa de 600 ml e copo americano (lisos, sem rótulo)
const MAT_VIDRO = {};
function matVidro(qual) {
  if (!MAT_VIDRO[qual]) MAT_VIDRO[qual] = qual === 'ambar'
    ? new THREE.MeshStandardMaterial({ color: 0x4a2408, roughness: 0.12, metalness: 0.15 })
    : new THREE.MeshStandardMaterial({ color: 0xd8e4e0, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  return MAT_VIDRO[qual];
}
const geoGarrafa = () => cache('garrafa', () => new THREE.LatheGeometry([[0, 0], [0.034, 0], [0.038, 0.008], [0.038, 0.175], [0.03, 0.205], [0.015, 0.245], [0.013, 0.272], [0.016, 0.278], [0.014, 0.29], [0, 0.29]].map(([a, b]) => new THREE.Vector2(a, b)), 9));
const geoCopo = () => cache('copo', () => new THREE.LatheGeometry([[0, 0], [0.026, 0], [0.027, 0.006], [0.033, 0.088], [0.034, 0.092]].map(([a, b]) => new THREE.Vector2(a, b)), 10));

// a mesa com as cadeiras em volta (umas caídas) e, às vezes, garrafa e copos em cima
export function criarMesaBar(cor = corBoteco(), cadeiras = 4, r = Math.random) {
  const g = new THREE.Group(), p = matPlastico(cor);
  g.add(malha(geoMesaPlastico(), p));
  for (let i = 0; i < cadeiras; i++) {
    const caida = r() < 0.3, ang = (i / cadeiras) * Math.PI * 2 + r() * 0.4, d = 0.6 + r() * 0.12 + (caida ? 0.2 : 0);
    const c = criarCadeiraPlastico(cor, { caida, r });
    const x = Math.cos(ang) * d, z = Math.sin(ang) * d;
    c.position.set(x, 0, z);
    c.rotation.y = Math.atan2(-x, -z) + (r() - 0.5) * 0.5;
    g.add(c);
  }
  const topo = 0.733;
  if (r() < 0.7) {
    const b = malha(geoGarrafa(), matVidro('ambar'));
    if (r() < 0.3) { b.rotation.set(0, r() * 6.28, Math.PI / 2, 'YXZ'); b.position.set((r() - 0.5) * 0.3, topo + 0.037, (r() - 0.5) * 0.3); }
    else b.position.set((r() - 0.5) * 0.4, topo, (r() - 0.5) * 0.4);
    g.add(b);
    for (let i = 0, n = Math.floor(r() * 3); i < n; i++) {
      const c = malha(geoCopo(), matVidro('copo')); c.castShadow = false;
      c.position.set((r() - 0.5) * 0.5, topo, (r() - 0.5) * 0.5);
      g.add(c);
    }
  }
  return g;
}
// pilha de cadeiras encaixadas
export function criarPilhaCadeiras(cor = corBoteco(), n = 4 + Math.floor(Math.random() * 3)) {
  const g = new THREE.Group(), geo = geoCadeiraPlastico(), p = matPlastico(cor);
  for (let i = 0; i < n; i++) {
    const k = malha(geo, p);
    k.position.set((Math.random() - 0.5) * 0.01, i * 0.052, -i * 0.016);
    k.rotation.y = (Math.random() - 0.5) * 0.06;
    g.add(k);
  }
  g.rotation.x = -0.015;
  return g;
}

// --- móveis de bar (madeira curvada, palhinha, tampo de tábuas e ferro fundido) ----------------------------------
const BW = 1024, BH = 512, rb = regiao(BW, BH);
const BR = {
  tampo: rb([0, 0, 512, 372]), borda: rb([0, 384, 512, 40]), ferro: rb([512, 0, 256, 128]),
  curva: rb([768, 0, 256, 64]), aro: rb([768, 64, 256, 48]), palha: rb([512, 128, 256, 256]), rasgada: rb([768, 128, 256, 256]),
};
function veios(g, x, y, w, h, r, n, cores, ondula = 3) {
  for (let i = 0; i < n; i++) {
    const py = y + r() * h, f = 0.01 + r() * 0.03, fase = r() * 6.28;
    g.strokeStyle = cores[Math.floor(r() * cores.length)]; g.globalAlpha = 0.2 + r() * 0.4; g.lineWidth = 0.6 + r() * 1.4;
    g.beginPath();
    for (let px = x; px <= x + w; px += 8) g[px === x ? 'moveTo' : 'lineTo'](px, py + Math.sin(px * f + fase) * ondula);
    g.stroke();
  }
  g.globalAlpha = 1;
}
function palhinha(g, x0, y0, rasgada, r) {
  const S = 256, cx = x0 + S / 2, cy = y0 + S / 2, R = S / 2;
  g.save(); g.beginPath(); g.rect(x0, y0, S, S); g.clip();
  g.fillStyle = '#5a3a20'; g.fillRect(x0, y0, S, S);   // borda de madeira do assento
  veios(g, x0, y0, S, S, r, 40, ['#3a2410', '#7a5030'], 2);
  g.beginPath(); g.arc(cx, cy, R * 0.8, 0, 6.28); g.clip();
  g.fillStyle = '#24160c'; g.fillRect(x0, y0, S, S);   // os furos
  const fio = (cor, l) => { g.strokeStyle = cor; g.lineWidth = l; };
  const passo = 9;
  // trama octogonal: horizontais e verticais em pares, diagonais por cima
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    for (let k = -S; k < S * 2; k += passo) {
      fio(r() < 0.1 ? '#a88850' : '#c8a868', 2.6);
      g.beginPath();
      if (dx) { g.moveTo(x0, y0 + k); g.lineTo(x0 + S, y0 + k); } else { g.moveTo(x0 + k, y0); g.lineTo(x0 + k, y0 + S); }
      g.stroke();
    }
  }
  for (const s of [1, -1]) {
    for (let k = -S * 2; k < S * 2; k += passo) {
      fio('#b89858', 1.8);
      g.beginPath(); g.moveTo(x0 + k, y0); g.lineTo(x0 + k + s * S, y0 + S); g.stroke();
    }
  }
  // encardido de sentar no meio e o desbotado em volta
  mancha(g, cx, cy, R * 0.6, 'rgba(40,24,10,A)', 0.45);
  for (let i = 0; i < 12; i++) mancha(g, x0 + r() * S, y0 + r() * S, 10 + r() * 20, 'rgba(30,18,8,A)', 0.2);
  if (rasgada) {
    // rasgo: buraco irregular puxado para um lado, com a borda de fios soltos e uns fios atravessando
    const hx = cx + 14, hy = cy - 4, pts = [];
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.28, d = R * (0.3 + 0.06 * Math.sin(a * 3 + 1) + r() * 0.05); pts.push([hx + Math.cos(a) * d * 1.15, hy + Math.sin(a) * d * 0.8]); }
    g.fillStyle = 'rgba(70,46,24,0.9)'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + (x - hx) * 0.12, y + (y - hy) * 0.12)); g.fill();
    g.fillStyle = '#0e0905'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill();
    g.strokeStyle = '#b89858'; g.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) { const [x0, y0] = pts[Math.floor(r() * 18)], [x1, y1] = pts[Math.floor(r() * 18)]; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(hx, hy + 10, x1, y1); g.stroke(); }
  }
  g.restore();
  // a moldura em volta da palhinha
  g.strokeStyle = '#2e1c0c'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R * 0.8, 0, 6.28); g.stroke();
}
let MAT_BAR = null;
function matBar() {
  if (MAT_BAR) return MAT_BAR;
  const c = document.createElement('canvas'); c.width = BW; c.height = BH;
  const g = c.getContext('2d'), r = semente(4242);
  // tampo: quatro tábuas no comprido, verniz gasto no meio, marcas de copo, queimados, riscos e encardido nas bordas
  {
    const [W, H] = [512, 372], tons = ['#6e4528', '#7a4e2e', '#664024', '#74492a'];
    for (let i = 0; i < 4; i++) {
      const y = (i * H) / 4;
      g.fillStyle = tons[i]; g.fillRect(0, y, W, H / 4);
      veios(g, 0, y, W, H / 4, r, 26, ['#4a2c16', '#8a6040', '#3e2412'], 2.5);
      for (let k = 0; k < 2; k++) { const nx = r() * W, ny = y + 15 + r() * (H / 4 - 30); g.fillStyle = 'rgba(40,22,10,0.6)'; g.beginPath(); g.ellipse(nx, ny, 7 + r() * 6, 3 + r() * 2, 0, 0, 6.28); g.fill(); }
      g.fillStyle = 'rgba(20,10,4,0.75)'; g.fillRect(0, y, W, 2);
    }
    mancha(g, W / 2, H / 2, 200, 'rgba(200,160,110,A)', 0.28);   // verniz gasto
    for (let i = 0; i < 9; i++) anel(g, 60 + r() * 390, 50 + r() * 270, 15 + r() * 7, '#2a1608', r);
    for (let i = 0; i < 4; i++) { const x = r() < 0.5 ? 20 + r() * 40 : 450 + r() * 40, y = 30 + r() * 310; g.fillStyle = 'rgba(14,8,4,0.85)'; g.beginPath(); g.ellipse(x, y, 7 + r() * 5, 3, r() * 3, 0, 6.28); g.fill(); }
    arranhoes(g, 0, 0, W, H, r, 160, '#b08860');
    const borda = g.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, 330);
    borda.addColorStop(0, 'rgba(20,10,4,0)'); borda.addColorStop(1, 'rgba(20,10,4,0.5)');
    g.fillStyle = borda; g.fillRect(0, 0, W, H);
  }
  // borda do tampo
  g.fillStyle = '#4a2c16'; g.fillRect(0, 380, 512, 48);
  veios(g, 0, 380, 512, 48, r, 14, ['#2e1a0a', '#7a5030'], 1);
  arranhoes(g, 0, 380, 512, 48, r, 40, '#9a7450');
  // ferro fundido pintado de verde-escuro, descascado com ferrugem; poeira no pé
  {
    g.fillStyle = '#1e2a24'; g.fillRect(512, 0, 256, 128);
    grao(g, 512, 0, 256, 128, r, 2500, 0.06, 0.12);
    for (let i = 0; i < 40; i++) {
      const x = 512 + r() * 256, y = r() * 128;
      g.fillStyle = ['#5a3a20', '#6a4426', '#3a2a1c', '#4a4a48'][Math.floor(r() * 4)]; g.globalAlpha = 0.5 + r() * 0.4;
      g.beginPath(); g.ellipse(x, y, 2 + r() * 6, 1 + r() * 3, r() * 3, 0, 6.28); g.fill();
    }
    g.globalAlpha = 1;
    const p = g.createLinearGradient(0, 128, 0, 80); p.addColorStop(0, 'rgba(120,110,96,0.45)'); p.addColorStop(1, 'rgba(120,110,96,0)');
    g.fillStyle = p; g.fillRect(512, 80, 256, 48);
  }
  // madeira curvada (faia tingida de nogueira), veio no comprido e o gasto claro de mão
  for (const [y, h] of [[0, 64], [64, 48]]) {
    g.fillStyle = '#4e2e16'; g.fillRect(768, y, 256, h);
    veios(g, 768, y, 256, h, r, 30, ['#2e1808', '#6a4224', '#3a200c'], 1);
    for (let i = 0; i < 14; i++) mancha(g, 768 + r() * 256, y + r() * h, 6 + r() * 14, 'rgba(150,104,60,A)', 0.4);
    for (let i = 0; i < 10; i++) mancha(g, 768 + r() * 256, y + r() * h, 4 + r() * 8, 'rgba(14,8,2,A)', 0.4);
  }
  palhinha(g, 512, 128, false, r);
  palhinha(g, 768, 128, true, r);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT_BAR = new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.05 });
  return MAT_BAR;
}
// tubos e toros: o uv deles já corre no comprido (u) e em volta (v)
function noRet(geo, R) {
  const g = geo.index ? geo.toNonIndexed() : geo, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, R[0] + uv.getX(i) * (R[2] - R[0]), R[1] + uv.getY(i) * (R[3] - R[1]));
  return g;
}
function geoCadeiraBar(rasgada) {
  return cache(`cadBar|${rasgada}`, () => {
    const partes = [];
    // assento redondo: aro de madeira e palhinha em cima
    const as = new THREE.CylinderGeometry(0.205, 0.198, 0.034, 16, 1).toNonIndexed();
    const uv = as.attributes.uv, R = rasgada ? BR.rasgada : BR.palha;
    for (const gr of as.groups) {
      const Q = gr.materialIndex === 1 ? R : BR.aro;
      for (let i = gr.start; i < gr.start + gr.count; i++) uv.setXY(i, Q[0] + uv.getX(i) * (Q[2] - Q[0]), Q[1] + uv.getY(i) * (Q[3] - Q[1]));
    }
    as.clearGroups();
    partes.push(as.translate(0, 0.448, 0));
    // pernas da frente, abertas e curvas
    [-1, 1].forEach((l) => partes.push(noRet(tubo([V(l * 0.13, 0.44, 0.125), V(l * 0.15, 0.22, 0.165), V(l * 0.175, 0.005, 0.215)], 0.0155, 5, 4), BR.curva)));
    // a peça de trás: do pé, sobe pelas costas do assento e faz o arco do encosto
    const arco = (cy, rx, ry, de, n) => { const p = []; for (let i = 0; i <= n; i++) { const t = de + (Math.PI / 2 - de) * (i / n); const c = Math.cos(t), sn = Math.sin(t); p.push([-Math.sign(c) * Math.abs(c) ** 0.75 * rx, cy + Math.sign(sn) * Math.abs(sn) ** 0.75 * ry]); } return p; };
    const espelhar = (pts, z) => { const e = pts.map(([x, y], i) => V(x, y, z(y, i))); return [...e, ...e.slice(0, -1).reverse().map((p) => V(-p.x, p.y, p.z))]; };
    const zc = (y) => -0.17 - Math.max(0, y - 0.44) * 0.1;
    const costas = [[-0.17, 0.005], [-0.15, 0.22], [-0.14, 0.44], ...arco(0.64, 0.148, 0.285, 0, 7)];
    partes.push(noRet(tubo(espelhar(costas, (y, i) => (i === 0 ? -0.26 : i === 1 ? -0.205 : zc(y))), 0.016, 28, 5), BR.curva));
    // a volta de dentro do encosto
    const volta = [[-0.075, 0.455], ...arco(0.6, 0.092, 0.19, -0.6, 5)];
    partes.push(noRet(tubo(espelhar(volta, (y) => zc(y) - 0.004), 0.011, 16, 4), BR.curva));
    // aro entre as pernas
    partes.push(noRet(new THREE.TorusGeometry(0.205, 0.01, 4, 14).rotateX(Math.PI / 2).translate(0, 0.22, -0.02), BR.curva));
    return mergeGeometries(partes);
  });
}
export function criarCadeiraBar({ caida = false, rasgada = Math.random() < 0.25 } = {}) {
  const g = new THREE.Group(), geo = geoCadeiraBar(rasgada), k = malha(geo, matBar());
  if (caida) { k.rotation.z = (Math.random() < 0.5 ? -1 : 1) * Math.PI / 2; k.position.y = alturaDeitada(geo, `cadBar|${rasgada}`, k.rotation.z); }
  g.add(k);
  return g;
}
// mesa de bar: tampo 1,1 × 0,8 m (em cima a 0,785 m) no pé de ferro fundido com base redonda
function geoMesaMadeira() {
  return cache('mesaBar', () => {
    const t = new THREE.ExtrudeGeometry(retArred(1.1, 0.8, 0.04), { depth: 0.032, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 3 });
    const tampo = mapear(t, (n, x, y, z) => (n.z > 0.6 ? [BR.tampo, x / 1.12 + 0.5, y / 0.82 + 0.5] : [BR.borda, (Math.abs(n.x) > Math.abs(n.y) ? y : x) / 1.2 + 0.5, (z + 0.008) / 0.048]))
      .rotateX(-Math.PI / 2).translate(0, 0.745, 0);
    const perfil = [[0, 0], [0.24, 0], [0.245, 0.014], [0.2, 0.038], [0.09, 0.075], [0.055, 0.115], [0.04, 0.15], [0.034, 0.6], [0.05, 0.615], [0.038, 0.64], [0.038, 0.7], [0.13, 0.718], [0.13, 0.737], [0, 0.737]];
    const pe = noRet(new THREE.LatheGeometry(perfil.map(([a, b]) => new THREE.Vector2(a, b)), 10), BR.ferro);
    return mergeGeometries([tampo, pe]);
  });
}
export function criarMesaMadeira() { return malha(geoMesaMadeira(), matBar()); }
