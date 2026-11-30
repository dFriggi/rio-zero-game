// Lixeira laranja de poste (lixeira em ruaRio.js) e monte de lixo (m.lixo em kitMapa.js).
//   lixeira: a "laranjinha" de rua, sem marca: cesto de plástico laranja oval, boca aberta com a borda virada, por
//     dentro encardido, presa ao poste cinza por uma cinta com braço; o colar de concreto no pé. Desbotada de sol,
//     riscada, com adesivos, chiclete, queimado de cigarro derretendo a borda e um pixo; às vezes o saco preto
//     transbordando com o nó para fora.
//   monte de lixo: sacos de lixo (preto na maioria, uns azuis e brancos) amarrados no nó, estufados e amassados, um
//     em cima dos outros; caixa de papelão amassada, garrafa PET e latinha; do lado, o entulho: tijolo baiano de oito
//     furos (inteiro e quebrado), pedaços de concreto e uma tábua.
// Um atlas de canvas 1024×1024 (com o mapa de aspereza: saco e PET brilham, o resto é fosco) e um material só.
// Formas em cache; cada monte junta as peças sorteadas numa malha.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 1024, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
const PX = {
  corpo: [0, 0, 512, 256], interior: [512, 0, 256, 256], metal: [768, 0, 256, 64], concreto: [768, 64, 128, 64],
  sacoPreto: [0, 256, 256, 256], sacoAzul: [256, 256, 256, 256], sacoBranco: [512, 256, 256, 256],
  tijoloLado: [768, 256, 256, 64], tijoloPonta: [768, 320, 128, 64], entulho: [768, 384, 256, 128],
  papelao: [0, 512, 256, 256], madeira: [256, 512, 256, 64], pet: [256, 576, 128, 64], lata: [384, 576, 128, 64],
};
const R = Object.fromEntries(Object.entries(PX).map(([k, v]) => [k, reg(v)]));
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// --- textura -----------------------------------------------------------------------------------------------------
function grao(g, [x, y, w, h], r, n, a = 0.08) { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); } }
function riscos(g, [x, y, w, h], r, n, cor) {
  g.strokeStyle = cor;
  for (let i = 0; i < n; i++) { g.globalAlpha = 0.3 + r() * 0.5; g.lineWidth = 0.8 + r() * 1.4; const a = x + r() * w, b = y + r() * h, t = r() * 6.28, l = 5 + r() * 24; g.beginPath(); g.moveTo(a, b); g.lineTo(a + Math.cos(t) * l, b + Math.sin(t) * l); g.stroke(); }
  g.globalAlpha = 1;
}
function chao(g, [x, y, w, h], forte, ate = 0.5) {   // sujeira subindo do pé (embaixo no canvas)
  const p = g.createLinearGradient(0, y + h, 0, y + h * (1 - ate)); p.addColorStop(0, `rgba(62,50,36,${forte})`); p.addColorStop(1, 'rgba(62,50,36,0)');
  g.fillStyle = p; g.fillRect(x, y, w, h);
}
function rugas(g, [x, y, w, h], r, base, claro, escuro, n) {   // plástico de saco: dobras com brilho e sombra
  g.fillStyle = base; g.fillRect(x, y, w, h);
  for (let i = 0; i < n; i++) {
    const a = x + r() * w, b = y + r() * h, t = r() * 6.28, l = 14 + r() * 50, c = Math.cos(t) * l, s = Math.sin(t) * l;
    g.lineWidth = 2 + r() * 5; g.strokeStyle = escuro; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + c * 0.5 + (r() - 0.5) * 16, b + s * 0.5 + (r() - 0.5) * 16, a + c, b + s); g.stroke();
    g.lineWidth = 1 + r() * 2; g.strokeStyle = claro; g.beginPath(); g.moveTo(a + 3, b + 2); g.quadraticCurveTo(a + c * 0.5 + 3, b + s * 0.5 + 2, a + c + 3, b + s + 2); g.stroke();
  }
}
let MAT = null;
export function materialLixo() {
  if (MAT) return MAT;
  const r = semente(9091), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const a = document.createElement('canvas'); a.width = a.height = S;   // aspereza (canal verde)
  const ga = a.getContext('2d'); ga.fillStyle = 'rgb(225,225,225)'; ga.fillRect(0, 0, S, S);
  const aspero = (k, v) => { ga.fillStyle = `rgb(${v},${v},${v})`; ga.fillRect(...PX[k]); };
  // corpo da lixeira: laranja desbotado em cima, riscado, adesivos, chiclete, queimado de cigarro, pixo, pictograma
  {
    const Q = PX.corpo, [x, y, w, h] = Q;
    g.fillStyle = '#ee7418'; g.fillRect(x, y, w, h);
    const sol = g.createLinearGradient(0, y, 0, y + h * 0.6); sol.addColorStop(0, 'rgba(255,236,200,0.3)'); sol.addColorStop(1, 'rgba(255,236,200,0)');
    g.fillStyle = sol; g.fillRect(x, y, w, h);
    for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(160,70,10,0.4)'; g.fillRect(x, y + 30 + i * 8, w, 2); }   // frisos da borda
    // pictograma (boneco jogando papel no cesto), em relevo branco, dos dois lados
    for (const cx of [x + w * 0.25, x + w * 0.75]) {
      g.fillStyle = 'rgba(255,250,240,0.85)';
      g.beginPath(); g.arc(cx - 18, y + 95, 9, 0, 6.28); g.fill();
      g.fillRect(cx - 24, y + 106, 12, 34); g.fillRect(cx - 24, y + 140, 5, 26); g.fillRect(cx - 17, y + 140, 5, 26);
      g.save(); g.translate(cx - 12, y + 112); g.rotate(-0.6); g.fillRect(0, 0, 22, 5); g.restore();
      g.fillRect(cx + 12, y + 140, 22, 26); g.fillRect(cx + 9, y + 136, 28, 5);
      g.fillRect(cx + 16, y + 112, 6, 6);
    }
    grao(g, Q, r, 4000);
    riscos(g, Q, r, 90, '#ffd8b0');
    riscos(g, Q, r, 20, 'rgba(40,30,20,0.9)');
    for (let i = 0; i < 4; i++) { const px = x + r() * w, py = y + 60 + r() * 120; g.fillStyle = ['#ffffff', '#f2d21a', '#2a6ac4', '#1a1a1a'][i]; g.save(); g.translate(px, py); g.rotate((r() - 0.5) * 0.6); g.fillRect(-16, -10, 32, 20); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-16, -10, 10, 20); g.restore(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '210,200,190' : '70,64,60'},0.85)`; g.beginPath(); g.ellipse(x + r() * w, y + 40 + r() * 180, 3 + r() * 3, 2 + r() * 2, r() * 3, 0, 6.28); g.fill(); }   // chiclete
    for (let i = 0; i < 3; i++) { const px = x + r() * w; const q = g.createRadialGradient(px, y + 6, 0, px, y + 6, 18); q.addColorStop(0, 'rgba(20,10,4,0.95)'); q.addColorStop(0.6, 'rgba(60,30,10,0.6)'); q.addColorStop(1, 'rgba(60,30,10,0)'); g.fillStyle = q; g.fillRect(px - 18, y, 36, 26); }   // queimado na borda
    g.strokeStyle = '#1a1a1c'; g.lineWidth = 4; g.lineCap = 'square';   // pixo
    const px0 = x + w * 0.46; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(px0 + k * 18, y + 190); g.lineTo(px0 + k * 18 + 8, y + 150 + r() * 10); g.lineTo(px0 + k * 18 + 14, y + 192); g.stroke(); }
    chao(g, Q, 0.4, 0.35);
    aspero('corpo', 140);
  }
  // por dentro: escuro e encardido
  { const Q = PX.interior; g.fillStyle = '#3a2a1c'; g.fillRect(...Q); grao(g, Q, r, 3000, 0.2); const p = g.createLinearGradient(0, Q[1], 0, Q[1] + 80); p.addColorStop(0, 'rgba(200,100,30,0.6)'); p.addColorStop(1, 'rgba(200,100,30,0)'); g.fillStyle = p; g.fillRect(...Q); aspero('interior', 200); }
  // metal galvanizado (poste, cinta), concreto do colar
  { const Q = PX.metal; g.fillStyle = '#8e9296'; g.fillRect(...Q); grao(g, Q, r, 1500, 0.2); for (let i = 0; i < 25; i++) { g.fillStyle = `rgba(110,72,36,${0.3 + r() * 0.4})`; g.beginPath(); g.ellipse(Q[0] + r() * Q[2], Q[1] + r() * Q[3], 2 + r() * 8, 1 + r() * 3, 0, 0, 6.28); g.fill(); } const p = g.createLinearGradient(Q[0], 0, Q[0] + 60, 0); p.addColorStop(0, 'rgba(90,62,36,0.8)'); p.addColorStop(1, 'rgba(90,62,36,0)'); g.fillStyle = p; g.fillRect(Q[0], Q[1], 60, Q[3]); aspero('metal', 130); }
  { const Q = PX.concreto; g.fillStyle = '#9c968c'; g.fillRect(...Q); grao(g, Q, r, 800, 0.25); chao(g, Q, 0.6, 0.8); }
  // sacos: preto, azul e branco
  rugas(g, PX.sacoPreto, r, '#222428', 'rgba(140,144,152,0.6)', 'rgba(0,0,0,0.7)', 110); aspero('sacoPreto', 115);
  rugas(g, PX.sacoAzul, r, '#2856a6', 'rgba(170,200,255,0.5)', 'rgba(10,30,70,0.5)', 80); aspero('sacoAzul', 120);
  rugas(g, PX.sacoBranco, r, '#dcdcd6', 'rgba(255,255,255,0.7)', 'rgba(120,120,116,0.45)', 80); aspero('sacoBranco', 130);
  for (const k of ['sacoPreto', 'sacoAzul', 'sacoBranco']) { chao(g, PX[k], 0.55, 0.3); for (let i = 0; i < 6; i++) { const Q = PX[k]; g.fillStyle = 'rgba(70,56,40,0.35)'; g.beginPath(); g.ellipse(Q[0] + r() * Q[2], Q[1] + Q[3] * (0.6 + r() * 0.4), 6 + r() * 14, 3 + r() * 6, 0, 0, 6.28); g.fill(); } }
  // tijolo baiano: lado com frisos, ponta com os oito furos
  { const Q = PX.tijoloLado; g.fillStyle = '#b8583a'; g.fillRect(...Q); grao(g, Q, r, 1200, 0.2); for (let k = 1; k < 4; k++) { g.fillStyle = 'rgba(90,40,24,0.4)'; g.fillRect(Q[0], Q[1] + k * 16, Q[2], 2); } for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(190,180,170,0.5)'; g.fillRect(Q[0] + r() * Q[2], Q[1] + r() * Q[3], 10 + r() * 30, 4 + r() * 8); } }
  { const Q = PX.tijoloPonta; g.fillStyle = '#b05236'; g.fillRect(...Q); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = '#3a1a10'; g.fillRect(Q[0] + 10 + i * 29, Q[1] + 8 + j * 27, 22, 20); } grao(g, Q, r, 300, 0.2); }
  { const Q = PX.entulho; g.fillStyle = '#8a857c'; g.fillRect(...Q); grao(g, Q, r, 3000, 0.3); for (let i = 0; i < 30; i++) { g.fillStyle = ['#6a655c', '#a8a298', '#5a4a3a'][i % 3]; g.beginPath(); g.arc(Q[0] + r() * Q[2], Q[1] + r() * Q[3], 2 + r() * 6, 0, 6.28); g.fill(); } }
  // papelão molhado e rasgado
  { const Q = PX.papelao; g.fillStyle = '#a4804c'; g.fillRect(...Q); grao(g, Q, r, 2000, 0.15); g.fillStyle = 'rgba(200,170,120,0.8)'; g.fillRect(Q[0], Q[1] + 110, Q[2], 24); g.fillStyle = 'rgba(30,24,20,0.6)'; g.font = 'bold 30px Arial, sans-serif'; g.fillText('▲▲', Q[0] + 30, Q[1] + 70); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(70,46,20,${0.2 + r() * 0.25})`; g.beginPath(); g.ellipse(Q[0] + r() * Q[2], Q[1] + Q[3] * (0.5 + r() * 0.5), 20 + r() * 40, 12 + r() * 20, 0, 0, 6.28); g.fill(); } }
  { const Q = PX.madeira; g.fillStyle = '#7a5a3a'; g.fillRect(...Q); for (let i = 0; i < 30; i++) { g.strokeStyle = `rgba(${r() < 0.5 ? '50,34,20' : '150,116,80'},0.5)`; g.lineWidth = 1; g.beginPath(); const yy = Q[1] + r() * Q[3]; g.moveTo(Q[0], yy); g.lineTo(Q[0] + Q[2], yy + (r() - 0.5) * 6); g.stroke(); } }
  // PET verde com rótulo apagado; latinha prata e azul
  { const Q = PX.pet; g.fillStyle = '#5a9a6a'; g.fillRect(...Q); g.fillStyle = '#e8e4d8'; g.fillRect(Q[0] + 40, Q[1], 50, Q[3]); g.fillStyle = 'rgba(200,40,30,0.7)'; g.fillRect(Q[0] + 44, Q[1] + 20, 42, 14); aspero('pet', 50); }
  { const Q = PX.lata; g.fillStyle = '#b8bcc2'; g.fillRect(...Q); g.fillStyle = '#2a4aa0'; g.fillRect(Q[0] + 30, Q[1], 60, Q[3]); riscos(g, Q, r, 20, '#ffffff'); aspero('lata', 90); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT = new THREE.MeshStandardMaterial({ map: t, roughnessMap: new THREE.CanvasTexture(a), roughness: 1, metalness: 0.05 });
  return MAT;
}

// --- geometria ---------------------------------------------------------------------------------------------------
const noRet = (g, Q, troca = false) => {
  const x = g.index ? g.toNonIndexed() : g, uv = x.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const a = troca ? uv.getY(i) : uv.getX(i), b = troca ? uv.getX(i) : uv.getY(i); uv.setXY(i, Q[0] + lim(a) * (Q[2] - Q[0]), Q[1] + lim(b) * (Q[3] - Q[1])); }
  return x;
};
function planar(g, Q, f) {   // uv por função da posição
  const x = g.index ? g.toNonIndexed() : g, p = x.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const [u, v] = f(p.getX(i), p.getY(i), p.getZ(i)); uv[i * 2] = Q[0] + lim(u) * (Q[2] - Q[0]); uv[i * 2 + 1] = Q[1] + lim(v) * (Q[3] - Q[1]); }
  x.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return x;
}
const soPosicao = (g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); return mergeVertices(g); };
const GEO = new Map();
const cache = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };

// saco de lixo estufado com o nó em cima (forma 0 a 2)
function geoSaco(forma, cor) {
  return cache(`saco|${forma}|${cor}`, () => {
    const g = soPosicao(new THREE.IcosahedronGeometry(1, 2)), p = g.attributes.position, f = forma * 2.1 + 0.7;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.13 * Math.sin(3 * x + f) * Math.cos(4 * z - f) + 0.07 * Math.sin(9 * y + 2 * x + f) + 0.06 * Math.sin(7 * z + f * 2) + 0.08 * Math.sin(2 * y + f);
      x *= k; y *= k; z *= k;
      if (y < -0.5) y = -0.5 + (y + 0.5) * 0.15;   // assenta no chão
      if (y > 0.72) {   // gargalo torcido e as duas orelhas do nó
        const t = Math.min(1, (y - 0.72) / 0.28);
        const f = 1 - 0.86 * Math.pow(t, 0.6);
        x *= f; z *= f; y += 0.22 * t;
        if (t > 0.6) x += Math.sign(x || 1) * 0.35 * (t - 0.6);
      }
      p.setXYZ(i, x * 0.4, y * 0.3 + 0.15, z * 0.36);
    }
    g.computeVertexNormals();
    return planar(g, R[cor], (x, y, z) => [0.5 + (x + z) * 0.55, y * 1.1]);
  });
}
// tijolo baiano (inteiro ou quebrado): pontas com os furos
function geoTijolo(quebrado) {
  return cache(`tijolo|${quebrado}`, () => {
    const b = new THREE.BoxGeometry(quebrado ? 0.11 : 0.19, 0.09, 0.09), uv = b.attributes.uv;
    for (let f = 0; f < 6; f++) { const Q = f < 2 ? R.tijoloPonta : R.tijoloLado; for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, Q[0] + uv.getX(i) * (Q[2] - Q[0]), Q[1] + uv.getY(i) * (Q[3] - Q[1])); }
    return b.toNonIndexed();
  });
}
function geoPedaco(k) {
  return cache(`pedaco|${k}`, () => {
    const g = soPosicao(new THREE.IcosahedronGeometry(1, 0)), p = g.attributes.position, r = semente(31 + k * 7);
    for (let i = 0; i < p.count; i++) { const s = 0.7 + r() * 0.5; p.setXYZ(i, p.getX(i) * s * 0.16, Math.max(-0.6, p.getY(i)) * s * 0.09 + 0.055, p.getZ(i) * s * 0.13); }
    const x = g.toNonIndexed(); x.computeVertexNormals();
    return planar(x, R.entulho, (a, b, c) => [0.5 + a * 2.5, 0.5 + (c + b) * 2.5]);
  });
}
function geoCaixa() {
  return cache('caixa', () => {
    const b = new THREE.BoxGeometry(0.42, 0.26, 0.32, 2, 1, 2), p = b.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const meio = (1 - Math.abs(x) / 0.21) * (1 - Math.abs(z) / 0.16); p.setXYZ(i, x * (1 + (y > 0 ? 0.05 : 0)), y > 0 ? y - 0.09 * meio - 0.03 * (x > 0 ? 1 : 0) : y, z); }
    b.computeVertexNormals();
    return noRet(b, R.papelao).translate(0, 0.13, 0);
  });
}
const geoTabua = () => cache('tabua', () => noRet(new THREE.BoxGeometry(0.75, 0.025, 0.1), R.madeira).translate(0, 0.0125, 0));
const geoPet = () => cache('pet', () => noRet(new THREE.CylinderGeometry(0.042, 0.042, 0.26, 8).rotateZ(Math.PI / 2).translate(0, 0.042, 0), R.pet, true));
const geoLata = () => cache('lata', () => noRet(new THREE.CylinderGeometry(0.033, 0.033, 0.1, 8).scale(1, 0.7, 1).rotateZ(Math.PI / 2).translate(0, 0.03, 0), R.lata, true));

// lixeira: cesto oval no poste. Boca no alto a 1,2 m; o poste fica na origem e o cesto a 0,25 m em x.
const BX = 0.25, BY = 0.72;
function geoLixeira(transborda) {
  return cache(`lixeira|${transborda}`, () => {
    const p = [], V2 = (a, b) => new THREE.Vector2(a, b), oval = (g) => g.scale(1.12, 1, 0.86);
    const fora = [V2(0, 0), V2(0.14, 0), V2(0.165, 0.025), V2(0.18, 0.12), V2(0.2, 0.36), V2(0.21, 0.44), V2(0.226, 0.455), V2(0.228, 0.49), V2(0.212, 0.5)];
    const dentro = [V2(0.212, 0.5), V2(0.198, 0.47), V2(0.17, 0.12), V2(0.15, 0.05), V2(0, 0.05)];
    p.push(noRet(oval(new THREE.LatheGeometry(fora, 16)), R.corpo).translate(BX, BY, 0));
    p.push(noRet(oval(new THREE.LatheGeometry(dentro, 16)), R.interior).translate(BX, BY, 0));
    // cinta em volta do cesto, braço até o poste e a abraçadeira
    p.push(noRet(oval(new THREE.CylinderGeometry(0.207, 0.205, 0.04, 16, 1, true)), R.metal).translate(BX, BY + 0.38, 0));
    p.push(noRet(new THREE.BoxGeometry(0.06, 0.04, 0.03), R.metal).translate(0.04, BY + 0.38, 0));
    p.push(noRet(new THREE.CylinderGeometry(0.046, 0.046, 0.07, 10, 1, true), R.metal).translate(0, BY + 0.38, 0));
    p.push(noRet(new THREE.CylinderGeometry(0.046, 0.046, 0.05, 10, 1, true), R.metal).translate(0, BY + 0.1, 0));
    p.push(noRet(new THREE.BoxGeometry(0.06, 0.03, 0.03), R.metal).translate(0.055, BY + 0.1, 0));
    // poste e colar
    p.push(noRet(new THREE.CylinderGeometry(0.034, 0.036, 1.18, 10, 1, true), R.metal, true).translate(0, 0.59, 0));
    p.push(noRet(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), R.metal).translate(0, 1.19, 0));
    p.push(noRet(new THREE.CylinderGeometry(0.075, 0.095, 0.06, 10), R.concreto).translate(0, 0.03, 0));
    if (transborda) p.push(geoSaco(1, 'sacoPreto').clone().scale(0.5, 0.55, 0.45).rotateZ(0.15).translate(BX - 0.02, BY + 0.36, 0));
    return mergeGeometries(p);
  });
}
export function criarLixeira(transborda = Math.random() < 0.5) {
  const k = new THREE.Mesh(geoLixeira(transborda), materialLixo());
  k.castShadow = k.receiveShadow = true;
  return k;
}

// monte: n sacos em volta de (0, 0), papelão, PET e latinha; o entulho a 2 m em x. Uma malha (posição local).
export function geoMonteLixo(n = 3, r = Math.random) {
  const p = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  const por = (geo, x, y, z, ry = 0, rx = 0, rz = 0, esc = 1) => p.push(geo.clone().applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(esc, esc, esc))));
  const cores = () => { const c = r(); return c < 0.7 ? 'sacoPreto' : c < 0.85 ? 'sacoAzul' : 'sacoBranco'; };
  const chao = [];
  for (let k = 0; k < n; k++) {
    const esc = 0.85 + r() * 0.35;
    if (k >= 2 && chao.length >= 2 && r() < 0.6) {   // por cima de dois
      const [a, b] = chao, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
      por(geoSaco(Math.floor(r() * 3), cores()), x, 0.2, z, r() * 6.28, (r() - 0.5) * 0.5, (r() - 0.5) * 0.5, esc * 0.9);
    } else {
      const x = (r() - 0.5) * 1.3, z = (r() - 0.5) * 1.0;
      chao.push([x, z]);
      const deitado = r() < 0.3;
      por(geoSaco(Math.floor(r() * 3), cores()), x, deitado ? 0.06 : 0, z, r() * 6.28, (r() - 0.5) * 0.2, deitado ? 1.25 : (r() - 0.5) * 0.3, esc);
    }
  }
  if (r() < 0.7) por(geoCaixa(), (r() - 0.5) * 1.4, 0, 0.7 + r() * 0.3, r() * 6.28, 0, r() < 0.3 ? Math.PI / 2 - 0.2 : 0);
  for (let k = 0, t = 1 + Math.floor(r() * 3); k < t; k++) por(r() < 0.5 ? geoPet() : geoLata(), (r() - 0.5) * 2, 0, (r() - 0.5) * 1.8, r() * 6.28);
  // entulho
  for (let k = 0, t = 6 + Math.floor(r() * 4); k < t; k++) {   // tijolos: uns no chão, uns por cima dos pedaços
    const em = r() < 0.35;
    por(geoTijolo(r() < 0.35), 2 + (r() - 0.5) * 0.9, em ? 0.11 : 0.045, (r() - 0.5) * 0.8, r() * 6.28, em ? (r() - 0.5) * 0.6 : 0, r() < 0.3 ? Math.PI / 2 : 0);
  }
  for (let k = 0, t = 4 + Math.floor(r() * 3); k < t; k++) por(geoPedaco(k % 4), 2 + (r() - 0.5) * 1.1, 0, (r() - 0.5) * 0.9, r() * 6.28, 0, 0, 0.9 + r() * 1.0);
  if (r() < 0.45) por(geoTabua(), 2 + (r() - 0.5), 0.02, (r() - 0.5), r() * 6.28, 0, 0.12);
  return mergeGeometries(p);
}
