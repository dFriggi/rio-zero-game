// Bueiro de rua (bueiro em ruaRio.js): tampão redondo de ferro fundido no aro, dentro de um remendo de asfalto mais
// escuro e rachado. Relevo do tampão (mapa de normal tirado de um mapa de altura no canvas): borda lisa, grade de
// losangos, anel com "ÁGUAS PLUVIAIS" e o ano, centro com os dois rasgos de levantar. O que fica em cima brilha de
// gasto de pneu; nos sulcos, ferrugem e barro. Às vezes o tampão está fora do lugar, caído de lado sobre o aro,
// e o buraco aparece preto.
// Um atlas de canvas 512×512 (cor e normal) e um material; o bueiro inteiro é uma malha.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const S = 512, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S];
const PX = { tampa: [0, 0, 256, 256], remendo: [256, 0, 256, 256], aro: [0, 256, 256, 32], ferro: [256, 256, 128, 32], buraco: [0, 320, 192, 192] };
const R = Object.fromEntries(Object.entries(PX).map(([k, v]) => [k, reg(v)]));
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const RT = 0.36, RA = 0.45, Y0 = 0.014;   // raio do tampão, raio do aro, chão (o asfalto fica em 0,012)

// mapa de altura do tampão (0 a 255), desenhado num canvas próprio do tamanho da região
function alturaTampa() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), m = 128;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#5a5a5a'; g.beginPath(); g.arc(m, m, 126, 0, 6.28); g.fill();
  g.strokeStyle = '#c8c8c8'; g.lineWidth = 9; g.beginPath(); g.arc(m, m, 120, 0, 6.28); g.stroke();   // borda
  g.save(); g.beginPath(); g.arc(m, m, 112, 0, Math.PI * 2); g.moveTo(m + 70, m); g.arc(m, m, 70, 0, Math.PI * 2); g.clip('evenodd');      // grade de losangos
  g.strokeStyle = '#d2d2d2'; g.lineWidth = 4;
  for (let k = -300; k < 300; k += 17) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256, 256); g.stroke(); g.beginPath(); g.moveTo(k + 256, 0); g.lineTo(k, 256); g.stroke(); }
  g.restore();
  g.strokeStyle = '#c8c8c8'; g.lineWidth = 6; g.beginPath(); g.arc(m, m, 68, 0, 6.28); g.stroke(); g.beginPath(); g.arc(m, m, 40, 0, 6.28); g.stroke();
  // letras em arco no anel do meio: em cima o nome, embaixo o ano
  g.fillStyle = '#d8d8d8'; g.font = 'bold 13px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const arco = (txt, raio, centro, sentido) => {
    const passo = 0.135;
    [...txt].forEach((ch, i) => { const a = centro + (i - (txt.length - 1) / 2) * passo * sentido; g.save(); g.translate(m + Math.cos(a) * raio, m + Math.sin(a) * raio); g.rotate(a + (sentido > 0 ? Math.PI / 2 : -Math.PI / 2)); g.fillText(ch, 0, 0); g.restore(); });
  };
  arco('ÁGUAS PLUVIAIS', 54, -Math.PI / 2, 1);
  arco('1987', 54, Math.PI / 2, -1);
  g.fillStyle = '#202020'; g.fillRect(m - 22, m - 5, 14, 10); g.fillRect(m + 8, m - 5, 14, 10);   // rasgos de levantar
  return g.getImageData(0, 0, 256, 256).data;
}

let MAT = null;
export function materialBueiro() {
  if (MAT) return MAT;
  const r = semente(2468), c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const nc = document.createElement('canvas'); nc.width = nc.height = S;
  const gn = nc.getContext('2d'); gn.fillStyle = 'rgb(128,128,255)'; gn.fillRect(0, 0, S, S);
  // tampão: cor pela altura (alto gasto e claro, sulco escuro com ferrugem) e normal pelo gradiente
  {
    const h = alturaTampa(), img = g.createImageData(256, 256), nor = gn.createImageData(256, 256);
    const H = (x, y) => h[(Math.min(255, Math.max(0, y)) * 256 + Math.min(255, Math.max(0, x))) * 4] / 255;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4, a = H(x, y), ru = Math.random();
      const fundo = [44, 42, 40], alto = [122, 118, 112], ferr = [96, 58, 30];
      let cor = fundo.map((v, k) => v + (alto[k] - v) * Math.max(0, (a - 0.35) / 0.65));
      if (a < 0.4 && ru < 0.35) cor = cor.map((v, k) => v * 0.5 + ferr[k] * 0.5);
      const gr = (Math.random() - 0.5) * 18;
      img.data[i] = cor[0] + gr; img.data[i + 1] = cor[1] + gr; img.data[i + 2] = cor[2] + gr; img.data[i + 3] = 255;
      const dx = (H(x + 1, y) - H(x - 1, y)) * 2.2, dy = (H(x, y + 1) - H(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1);
      nor.data[i] = 128 - (dx / l) * 127; nor.data[i + 1] = 128 + (dy / l) * 127; nor.data[i + 2] = 128 + (1 / l) * 127; nor.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0); gn.putImageData(nor, 0, 0);
    for (let k = 0; k < 14; k++) { const px = 20 + r() * 216, py = 20 + r() * 216, q = g.createRadialGradient(px, py, 0, px, py, 10 + r() * 24); q.addColorStop(0, 'rgba(84,70,50,0.5)'); q.addColorStop(1, 'rgba(84,70,50,0)'); g.fillStyle = q; g.fillRect(px - 34, py - 34, 68, 68); }
  }
  // remendo de asfalto: mais escuro que a rua, borda irregular (alfa), rachaduras e piche escorrido
  {
    const [x, y, w, h] = PX.remendo, cx = x + w / 2, cy = y + h / 2;
    g.save(); g.beginPath();
    for (let k = 0; k <= 40; k++) { const a = (k / 40) * 6.28, rr = 112 + Math.sin(a * 3 + 1) * 8 + (r() - 0.5) * 10; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92); }
    g.closePath(); g.clip();
    g.fillStyle = '#26272a'; g.fillRect(x, y, w, h);
    for (let k = 0; k < 2500; k++) { g.fillStyle = r() < 0.5 ? 'rgba(80,78,74,0.3)' : 'rgba(0,0,0,0.3)'; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(8,8,10,0.85)'; g.lineWidth = 1.5;
    for (let k = 0; k < 7; k++) { let a = r() * 6.28, rr = 60 + r() * 20, px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; g.beginPath(); g.moveTo(px, py); for (let j = 0; j < 6; j++) { a += (r() - 0.5) * 0.8; px += Math.cos(a) * 8; py += Math.sin(a) * 8; g.lineTo(px, py); } g.stroke(); }
    g.fillStyle = 'rgba(10,10,12,0.6)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(cx + (r() - 0.5) * 180, cy + (r() - 0.5) * 180, 6 + r() * 14, 3 + r() * 6, r() * 3, 0, 6.28); g.fill(); }
    g.restore();
  }
  { const Q = PX.aro; g.fillStyle = '#4c4a46'; g.fillRect(...Q); for (let k = 0; k < 500; k++) { g.fillStyle = r() < 0.5 ? 'rgba(160,156,148,0.4)' : 'rgba(80,50,26,0.4)'; g.fillRect(Q[0] + r() * Q[2], Q[1] + r() * Q[3], 2, 2); } g.fillStyle = 'rgba(150,146,140,0.5)'; g.fillRect(Q[0], Q[1], Q[2], 6); }
  { const Q = PX.ferro; g.fillStyle = '#2c2b29'; g.fillRect(...Q); for (let k = 0; k < 200; k++) { g.fillStyle = 'rgba(96,58,30,0.6)'; g.fillRect(Q[0] + r() * Q[2], Q[1] + r() * Q[3], 2, 2); } }
  { const [x, y, w, h] = PX.buraco, q = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w / 2); q.addColorStop(0, '#020203'); q.addColorStop(0.7, '#08090a'); q.addColorStop(0.93, '#2a2622'); q.addColorStop(1, '#4a4038'); g.fillStyle = q; g.fillRect(x, y, w, h); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT = new THREE.MeshStandardMaterial({ map: t, normalMap: new THREE.CanvasTexture(nc), roughness: 0.7, metalness: 0.35, alphaTest: 0.5 });
  return MAT;
}

// disco no plano xz com uv da região (cima = +y)
function disco(raio, Q, y, seg = 24) {
  const g = new THREE.CircleGeometry(raio, seg).rotateX(-Math.PI / 2).translate(0, y, 0), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return g.toNonIndexed();
}
function anel(perfil, Q, seg = 24) {
  const g = new THREE.LatheGeometry(perfil.map(([a, b]) => new THREE.Vector2(a, b)), seg), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return g.toNonIndexed();
}
const GEO = new Map();
const cache = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };
function geoBueiro(aberto) {
  return cache(`bueiro|${aberto}`, () => {
    const p = [disco(0.62, R.remendo, Y0 + 0.003, 20)];
    p.push(anel([[RT - 0.005, Y0 + 0.002], [RT - 0.005, Y0 + 0.014], [RT + 0.01, Y0 + 0.02], [RA - 0.01, Y0 + 0.018], [RA + 0.008, Y0 + 0.004]], R.aro));
    if (!aberto) {
      p.push(disco(RT - 0.006, R.tampa, Y0 + 0.016));
    } else {
      p.push(disco(RT - 0.004, R.buraco, Y0 + 0.008));
      // tampão arrastado para o lado, com uma ponta em cima do aro
      const t = disco(RT - 0.006, R.tampa, 0.022, 24), lado = new THREE.CylinderGeometry(RT - 0.006, RT - 0.006, 0.022, 24, 1, true).translate(0, 0.011, 0).toNonIndexed();
      const uv = lado.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, R.ferro[0] + lim(uv.getX(i)) * (R.ferro[2] - R.ferro[0]), R.ferro[1] + lim(uv.getY(i)) * (R.ferro[3] - R.ferro[1]));
      const fundo = disco(RT - 0.006, R.ferro, 0.0).rotateX(Math.PI);
      const tampa = mergeGeometries([t, lado, fundo]).rotateY(0.7).rotateZ(-0.035).translate(0.52, Y0 + 0.012, 0.12);
      p.push(tampa);
    }
    return mergeGeometries(p);
  });
}
export function criarBueiro(aberto = Math.random() < 0.2) {
  const k = new THREE.Mesh(geoBueiro(aberto), materialBueiro());
  k.receiveShadow = true;
  return k;
}
