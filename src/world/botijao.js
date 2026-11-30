// Botijão de gás P13 (botijoes em ruaRio.js): corpo de aço com os tampos abaulados e a solda no meio, o anel da base
// e o colarinho de proteção com as duas alças vazadas; a válvula de latão com o lacre de plástico ou o regulador com
// a mangueira transparente de tarja amarela caindo pelo vão da alça até o chão. Pintado em cinza, azul, verde ou
// laranja, sem marca: "GLP 13 kg" pintado, o losango de inflamável e a tara batida no colarinho. Tinta raspada na
// barriga (de rolar), ferrugem no pé e no anel, amassados.
// Um atlas de canvas 512×512 (o vazado das alças com alphaTest) e um material; o grupo inteiro vira uma malha.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 512, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
const CORES = ['#7c8288', '#2f5ea8', '#2f7a4a', '#c8622a'];   // cinza (o mais comum), azul, verde, laranja
const PX = {
  corpo: CORES.map((_, i) => [(i % 2) * 256, Math.floor(i / 2) * 128, 256, 128]),
  colar: CORES.map((_, i) => [i * 128, 256, 128, 64]),
  base: [0, 320, 128, 64], latao: [128, 320, 64, 64], lacre: [192, 320, 64, 64], regulador: [256, 320, 64, 64], mangueira: [320, 320, 128, 32],
};
const R = { corpo: PX.corpo.map(reg), colar: PX.colar.map(reg), base: reg(PX.base), latao: reg(PX.latao), lacre: reg(PX.lacre), regulador: reg(PX.regulador), mangueira: reg(PX.mangueira) };
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

function grao(g, [x, y, w, h], r, n, a = 0.1) { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); } }
function ferrugem(g, [x, y, w, h], r, n, de = 0.6) {   // manchas subindo do pé (embaixo do canvas)
  for (let i = 0; i < n; i++) { const px = x + r() * w, py = y + h * (de + r() * (1 - de)), q = g.createRadialGradient(px, py, 0, px, py, 4 + r() * 12); q.addColorStop(0, 'rgba(110,62,28,0.85)'); q.addColorStop(1, 'rgba(110,62,28,0)'); g.fillStyle = q; g.fillRect(px - 16, py - 16, 32, 32); }
}
let MAT = null;
export function materialBotijao() {
  if (MAT) return MAT;
  const r = semente(1313), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  CORES.forEach((cor, i) => {
    // corpo: v vai do centro de baixo (canvas embaixo) ao centro de cima; u dá a volta
    const Q = PX.corpo[i], [x, y, w, h] = Q;
    g.fillStyle = cor; g.fillRect(x, y, w, h);
    const luz = g.createLinearGradient(0, y, 0, y + h); luz.addColorStop(0, 'rgba(255,255,255,0.1)'); luz.addColorStop(1, 'rgba(0,0,0,0.15)'); g.fillStyle = luz; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(30,30,30,0.5)'; g.fillRect(x, y + h * 0.52, w, 2);   // solda do meio
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y + h * 0.52 + 2, w, 1);
    // barriga raspada de rolar no chão: faixas de metal cru
    for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${150 + r() * 40},${150 + r() * 40},${150 + r() * 40},${0.25 + r() * 0.4})`; g.fillRect(x + r() * w, y + h * (0.32 + r() * 0.12), 4 + r() * 22, 1 + r() * 2); }
    // "GLP 13 kg" pintado de branco, gasto; losango de inflamável do outro lado
    g.save(); g.fillStyle = 'rgba(245,245,240,0.85)'; g.font = 'bold 22px Arial, sans-serif'; g.textAlign = 'center';
    g.fillText('GLP', x + w * 0.5, y + h * 0.42); g.font = 'bold 13px Arial, sans-serif'; g.fillText('13 kg', x + w * 0.5, y + h * 0.42 + 15);
    g.translate(x + w * 0.02, y + h * 0.4); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(200,40,30,0.9)'; g.fillRect(-9, -9, 18, 18); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(-6, -6, 12, 12); g.restore();
    g.save(); g.translate(x + w * 0.98, y + h * 0.4); g.rotate(Math.PI / 4); g.fillStyle = 'rgba(200,40,30,0.9)'; g.fillRect(-9, -9, 18, 18); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(-6, -6, 12, 12); g.restore();
    g.fillStyle = 'rgba(20,20,20,0.85)'; g.beginPath(); g.moveTo(x + 2, y + h * 0.4 + 4); g.quadraticCurveTo(x - 3, y + h * 0.4 - 2, x + 2, y + h * 0.4 - 6); g.quadraticCurveTo(x + 6, y + h * 0.4, x + 2, y + h * 0.4 + 4); g.fill();
    grao(g, Q, r, 1500, 0.12);
    for (let k = 0; k < 30; k++) { g.strokeStyle = `rgba(200,200,200,${0.2 + r() * 0.4})`; g.lineWidth = 1; const a = x + r() * w, b = y + r() * h; g.beginPath(); g.moveTo(a, b); g.lineTo(a + (r() - 0.5) * 20, b + (r() - 0.5) * 6); g.stroke(); }
    ferrugem(g, Q, r, 30, 0.72);
    const pe = g.createLinearGradient(0, y + h, 0, y + h * 0.75); pe.addColorStop(0, 'rgba(60,44,30,0.7)'); pe.addColorStop(1, 'rgba(60,44,30,0)'); g.fillStyle = pe; g.fillRect(x, y, w, h);
    // colarinho: duas alças vazadas (u = 0,25 e 0,75), a tara batida, a borda de cima gasta
    const C = PX.colar[i], [cx, cy, cw, ch] = C;
    g.fillStyle = cor; g.fillRect(cx, cy, cw, ch);
    grao(g, C, r, 300, 0.15);
    g.fillStyle = 'rgba(160,160,160,0.6)'; g.fillRect(cx, cy, cw, 4);
    g.fillStyle = 'rgba(20,20,20,0.6)'; g.font = 'bold 8px Arial, sans-serif'; g.fillText('TARA 13,8', cx + cw * 0.04, cy + ch * 0.55); g.fillText('03 19', cx + cw * 0.55, cy + ch * 0.55);
    ferrugem(g, C, r, 6, 0.6);
    for (const u of [0.25, 0.75]) { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(cx + cw * u, cy + ch * 0.46, cw * 0.11, ch * 0.18, 0, 0, 6.28); g.fill(); g.restore(); g.strokeStyle = 'rgba(40,40,40,0.6)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx + cw * u, cy + ch * 0.46, cw * 0.11 + 1, ch * 0.18 + 1, 0, 0, 6.28); g.stroke(); }
  });
  { const Q = PX.base; g.fillStyle = '#3e4042'; g.fillRect(...Q); grao(g, Q, r, 600, 0.2); ferrugem(g, Q, r, 10, 0.3); }
  { const Q = PX.latao; const q = g.createLinearGradient(Q[0], 0, Q[0] + Q[2], 0); q.addColorStop(0, '#8a6a2a'); q.addColorStop(0.5, '#d8b860'); q.addColorStop(1, '#7a5a20'); g.fillStyle = q; g.fillRect(...Q); grao(g, Q, r, 200, 0.2); g.fillStyle = 'rgba(60,90,60,0.4)'; g.fillRect(Q[0], Q[1] + Q[3] - 14, Q[2], 14); }
  { const Q = PX.lacre; ['#c8302a', '#2a5ac8', '#e0c020', '#1a1a1a'].forEach((cor, k) => { g.fillStyle = cor; g.fillRect(Q[0] + k * 16, Q[1], 16, Q[3]); }); grao(g, Q, r, 100, 0.2); }
  { const Q = PX.regulador; g.fillStyle = '#9a9ea4'; g.fillRect(...Q); g.fillStyle = '#2a2a2c'; g.fillRect(Q[0], Q[1], Q[2], 16); grao(g, Q, r, 200, 0.2); }
  { const Q = PX.mangueira; g.fillStyle = '#d8cfa4'; g.fillRect(...Q); g.fillStyle = '#e8b818'; g.fillRect(Q[0], Q[1] + 12, Q[2], 7); grao(g, Q, r, 200, 0.15); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.25, alphaTest: 0.5, side: THREE.DoubleSide });
  return MAT;
}

const noRet = (geo, Q) => {
  const x = geo.index ? geo.toNonIndexed() : geo, uv = x.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return x;
};
const V2 = (a, b) => new THREE.Vector2(a, b);
const GEO = new Map();
const cache = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };

// corpo com amassados (forma 0 a 2), em pé, de y = 0 até o alto da válvula
const PERFIL = [[0, 0.035], [0.09, 0.038], [0.15, 0.058], [0.175, 0.095], [0.18, 0.15], [0.18, 0.255], [0.18, 0.36], [0.174, 0.405], [0.152, 0.445], [0.112, 0.472], [0.06, 0.486], [0, 0.49]];
function geoCorpo(cor, forma) {
  return cache(`corpo|${cor}|${forma}`, () => {
    const g = new THREE.LatheGeometry(PERFIL.map(([a, b]) => V2(a, b)), 16), p = g.attributes.position, r = semente(77 + forma * 31);
    const golpes = Array.from({ length: forma + 1 }, () => ({ a: r() * 6.28, y: 0.12 + r() * 0.3, f: 0.012 + r() * 0.012 }));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z);
      if (rr < 0.01) continue;
      let k = 0; const a = Math.atan2(x, z);
      for (const o of golpes) { let da = Math.abs(a - o.a); da = Math.min(da, 6.28 - da); k += o.f * Math.exp(-(da * da) / 0.09 - ((y - o.y) ** 2) / 0.004); }
      p.setXYZ(i, x * (1 - k / rr), y, z * (1 - k / rr));
    }
    g.computeVertexNormals();
    return noRet(g, R.corpo[cor]);
  });
}
function geoFixas(cor) {
  return cache(`fixas|${cor}`, () => {
    const p = [];
    p.push(noRet(new THREE.LatheGeometry([V2(0.112, 0.466), V2(0.112, 0.5), V2(0.112, 0.56), V2(0.113, 0.59), V2(0.12, 0.6)], 16), R.colar[cor]));
    p.push(noRet(new THREE.LatheGeometry([V2(0.146, 0.03), V2(0.146, 0), V2(0.156, 0), V2(0.156, 0.052), V2(0.15, 0.056)], 16), R.base));
    p.push(noRet(new THREE.CylinderGeometry(0.017, 0.017, 0.05, 8), R.latao).translate(0, 0.51, 0));
    p.push(noRet(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 6), R.latao).translate(0, 0.5, 0));
    return mergeGeometries(p);
  });
}
const geoLacre = (k) => cache(`lacre|${k}`, () => {
  const g = new THREE.CylinderGeometry(0.022, 0.024, 0.03, 8).translate(0, 0.548, 0), uv = g.attributes.uv, Q = R.lacre;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + (k + 0.2 + 0.6 * lim(uv.getX(i))) / 4 * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return g.toNonIndexed();
});
// regulador com a mangueira saindo pelo vão da alça (u = 0,25, lado +x) até o chão, com a ponta cortada
const geoRegulador = (k) => cache(`regulador|${k}`, () => {
  const p = [], r = semente(5 + k * 13);
  p.push(noRet(new THREE.CylinderGeometry(0.045, 0.045, 0.032, 10), R.regulador).translate(0, 0.552, 0));
  p.push(noRet(new THREE.CylinderGeometry(0.013, 0.013, 0.02, 6), R.regulador).translate(0, 0.578, 0));
  p.push(noRet(new THREE.CylinderGeometry(0.01, 0.01, 0.04, 6).rotateZ(Math.PI / 2), R.regulador).translate(0.055, 0.548, 0));
  const fim = 0.45 + r() * 0.25, giro = (r() - 0.5) * 1.6;
  const pts = [[0.07, 0.548, 0], [0.112, 0.535, 0], [0.2, 0.47, 0.01], [0.26, 0.2, 0.03], [0.3, 0.012, 0.08], [0.3 + fim * Math.cos(giro), 0.012, 0.08 + fim * Math.sin(giro)]].map(([a, b, c]) => new THREE.Vector3(a, b, c));
  const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.0075, 5, false);
  p.push(noRet(t, R.mangueira));
  return mergeGeometries(p);
});

// um botijão em pé na origem; variedade por r: cor, amassado, lacre ou regulador
export function geoBotijao(r = Math.random, comMangueira = r() < 0.4) {
  const c = r() < 0.55 ? 0 : 1 + Math.floor(r() * 3);
  const p = [geoCorpo(c, Math.floor(r() * 3)), geoFixas(c), comMangueira ? geoRegulador(Math.floor(r() * 2)) : geoLacre(Math.floor(r() * 4))];
  return mergeGeometries(p);
}
// grupo de n botijões: em pé (o regulador só nos de pé) ou deitados (20%), uma malha
export function criarBotijoes(n = 3, r = Math.random) {
  const p = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new THREE.Vector3(1, 1, 1);
  let deitou = false;
  for (let i = 0; i < n; i++) {
    const px = (i % 2) * 0.42 - 0.2 + (r() - 0.5) * 0.08, pz = Math.floor(i / 2) * 0.42 - 0.2 + (r() - 0.5) * 0.08;
    const deitado = !deitou && r() < 0.2;   // no máximo um, rolado para fora da roda, atravessado
    const geo = geoBotijao(r, deitado ? false : undefined).clone();
    if (deitado) {
      deitou = true;
      const a = r() * 6.28;
      geo.translate(0, -0.27, 0).applyMatrix4(m.compose(new THREE.Vector3(Math.cos(a) * 0.68, 0.18, Math.sin(a) * 0.68), q.setFromEuler(e.set(r() * 6.28, -a + Math.PI / 2, Math.PI / 2, 'YXZ')), um));
    }
    else geo.applyMatrix4(m.compose(new THREE.Vector3(px, 0, pz), q.setFromEuler(e.set(0, r() * 6.28, 0)), um));
    p.push(geo);
  }
  const k = new THREE.Mesh(mergeGeometries(p), materialBotijao());
  k.castShadow = k.receiveShadow = true;
  return k;
}
