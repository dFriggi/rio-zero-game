// Papéis espalhados no chão (papeis em ruaRio.js): folhas com a ponta levantada, folhas dobradas, bolas de papel
// amassado e jornal aberto com o vinco do meio. O que está impresso conta a fuga: o jornal inventado com a manchete
// do surto, o panfleto amarelo de desaparecida (só a silhueta), o folheto de evacuação com a seta, folha de caderno,
// cupom fiscal e um panfleto rosa de festa. Pegadas de sapato, mancha d'água, barro, cantos rasgados (alfa).
// Um atlas de canvas 1024×512 e um material; todos os papéis de uma chamada viram uma malha.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 1024, H = 512, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H];
// impressos (proporção de folha, 160×224) e o jornal aberto (320×224)
const PX = {
  jornal: [0, 0, 320, 224], caderno: [320, 0, 160, 224], desaparecida: [480, 0, 160, 224], evacuacao: [640, 0, 160, 224],
  festa: [800, 0, 160, 224], cupom: [960, 0, 64, 224],
  jornal2: [0, 256, 320, 224], branca: [320, 256, 160, 224], desaparecida2: [480, 256, 160, 224], caderno2: [640, 256, 160, 224],
};
const R = Object.fromEntries(Object.entries(PX).map(([k, v]) => [k, reg(v)]));
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

function linhas(g, x, y, w, n, passo, cor, largura = 1) { g.fillStyle = cor; for (let k = 0; k < n; k++) g.fillRect(x, y + k * passo, w * (0.7 + 0.3 * ((k * 7) % 5) / 4), largura); }
function sujar(g, [x, y, w, h], r, forte = 1) {
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,80,60' : '255,255,255'},${0.08 * r() * forte})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 2); }
  for (let k = 0; k < 3; k++) { const px = x + r() * w, py = y + r() * h, q = g.createRadialGradient(px, py, 0, px, py, 20 + r() * 40); q.addColorStop(0, `rgba(120,96,60,${0.22 * forte})`); q.addColorStop(0.8, `rgba(120,96,60,${0.12 * forte})`); q.addColorStop(1, 'rgba(120,96,60,0)'); g.fillStyle = q; g.fillRect(px - 60, py - 60, 120, 120); }
  if (r() < 0.6) {   // pegada de sapato
    const px = x + w * (0.25 + r() * 0.5), py = y + h * (0.3 + r() * 0.4);
    g.save(); g.translate(px, py); g.rotate(r() * 6.28); g.fillStyle = `rgba(60,48,36,${0.35 * forte})`;
    for (let i = 0; i < 6; i++) g.fillRect(-14, -34 + i * 8, 28, 4); for (let i = 0; i < 3; i++) g.fillRect(-11, 18 + i * 7, 22, 4);
    g.restore();
  }
}
function rasgar(g, [x, y, w, h], r, canto) {   // apaga um canto com borda serrilhada
  g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath();
  const cx = canto & 1 ? x + w : x, cy = canto & 2 ? y + h : y, sx = canto & 1 ? -1 : 1, sy = canto & 2 ? -1 : 1, t = 30 + r() * 40;
  g.moveTo(cx, cy); g.lineTo(cx + sx * t, cy);
  for (let k = 1; k <= 8; k++) g.lineTo(cx + sx * t * (1 - k / 8) + (r() - 0.5) * 6, cy + sy * t * (k / 8) + (r() - 0.5) * 6);
  g.closePath(); g.fill(); g.restore();
}
let MAT = null;
export function materialPapel() {
  if (MAT) return MAT;
  const r = semente(1357), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const papel = (Q, cor) => { g.fillStyle = cor; g.fillRect(...Q); };
  // jornal aberto (duas páginas, vinco no meio), manchete do surto, jornal inventado
  for (const [Q, manchete] of [[PX.jornal, 'SURTO SE ESPALHA'], [PX.jornal2, 'CIDADE EM ALERTA']]) {
    const [x, y, w, h] = Q;
    papel(Q, '#dcd6c6');
    g.fillStyle = '#1e1e1e'; g.font = 'bold 13px Georgia, serif'; g.fillText('O CARIOCA DA TARDE', x + 12, y + 20);
    g.fillRect(x + 12, y + 25, w / 2 - 24, 1.5);
    g.font = 'bold 19px Arial, sans-serif'; g.fillText(manchete, x + 12, y + 48);
    g.fillStyle = '#6a6862'; g.fillRect(x + 12, y + 58, 70, 52);   // foto
    g.fillStyle = '#3a3a3a'; g.beginPath(); g.arc(x + 40, y + 80, 10, 0, 6.28); g.fill(); g.fillRect(x + 28, y + 90, 24, 20);
    for (let col = 0; col < 2; col++) linhas(g, x + 90 + col * 32, y + 60, 28, 12, 4.4, 'rgba(40,40,40,0.75)');
    for (let col = 0; col < 4; col++) linhas(g, x + 12 + col * 36, y + 118, 32, 22, 4.4, 'rgba(40,40,40,0.75)');
    for (let col = 0; col < 4; col++) linhas(g, x + w / 2 + 12 + col * 36, y + 14, 32, 46, 4.4, 'rgba(40,40,40,0.7)');
    g.fillStyle = '#9a9890'; g.fillRect(x + w / 2 + 12, y + 140, 136, 60);
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + w / 2 - 2, y, 4, h);   // vinco
    sujar(g, Q, r, 1.2);
  }
  // caderno: pautado azul, margem vermelha, letra corrida
  for (const Q of [PX.caderno, PX.caderno2]) {
    const [x, y, w, h] = Q;
    papel(Q, '#f2f0ea');
    for (let k = 0; k < 18; k++) { g.fillStyle = 'rgba(90,130,200,0.5)'; g.fillRect(x, y + 24 + k * 11, w, 1); }
    g.fillStyle = 'rgba(200,60,60,0.6)'; g.fillRect(x + 22, y, 1.5, h);
    g.strokeStyle = 'rgba(30,40,110,0.75)'; g.lineWidth = 1.2;
    for (let k = 0; k < 10; k++) { g.beginPath(); let px = x + 28; g.moveTo(px, y + 32 + k * 11); while (px < x + w - 20 - r() * 30) { px += 4; g.lineTo(px, y + 32 + k * 11 - r() * 5); } g.stroke(); }
    sujar(g, Q, r); rasgar(g, Q, r, Math.floor(r() * 4));
  }
  // desaparecida: papel amarelo, silhueta, "DESAPARECIDA", telefone em rabisco
  for (const Q of [PX.desaparecida, PX.desaparecida2]) {
    const [x, y, w, h] = Q;
    papel(Q, Q === PX.desaparecida ? '#efd860' : '#f0ece0');
    g.fillStyle = '#1a1a1a'; g.font = 'bold 18px Arial, sans-serif'; g.textAlign = 'center';
    g.fillText(Q === PX.desaparecida ? 'DESAPARECIDA' : 'DESAPARECIDO', x + w / 2, y + 30);
    g.fillStyle = '#5a5a5a'; g.fillRect(x + 30, y + 42, w - 60, 100);
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(x + w / 2, y + 80, 20, 0, 6.28); g.fill(); g.beginPath(); g.ellipse(x + w / 2, y + 142, 40, 36, 0, Math.PI, 0); g.fill();
    g.font = 'bold 11px Arial, sans-serif'; g.fillText('VISTA PELA ÚLTIMA VEZ', x + w / 2, y + 162);
    g.textAlign = 'left'; linhas(g, x + 20, y + 172, w - 40, 3, 7, 'rgba(30,30,30,0.7)', 2);
    g.font = 'bold 13px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('LIGUE', x + w / 2, y + 208); g.textAlign = 'left';
    sujar(g, Q, r); if (r() < 0.7) rasgar(g, Q, r, Math.floor(r() * 4));
  }
  // evacuação: faixa verde, seta e o ponto de encontro
  { const Q = PX.evacuacao, [x, y, w, h] = Q;
    papel(Q, '#f4f2ec'); g.fillStyle = '#2a7a3a'; g.fillRect(x, y, w, 40);
    g.fillStyle = '#ffffff'; g.font = 'bold 17px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('EVACUAÇÃO', x + w / 2, y + 27);
    g.fillStyle = '#2a7a3a'; g.beginPath(); g.moveTo(x + 40, y + 90); g.lineTo(x + 100, y + 90); g.lineTo(x + 100, y + 70); g.lineTo(x + 130, y + 105); g.lineTo(x + 100, y + 140); g.lineTo(x + 100, y + 120); g.lineTo(x + 40, y + 120); g.fill();
    g.fillStyle = '#1a1a1a'; g.font = 'bold 12px Arial, sans-serif'; g.fillText('SIGA PARA O', x + w / 2, y + 168); g.fillText('PONTO DE ENCONTRO', x + w / 2, y + 184); g.textAlign = 'left';
    linhas(g, x + 18, y + 196, w - 36, 3, 6, 'rgba(40,40,40,0.6)');
    sujar(g, Q, r, 1.3); }
  // festa: panfleto rosa com a data, bem anterior
  { const Q = PX.festa, [x, y, w, h] = Q;
    const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#e0408a'); q.addColorStop(1, '#6a2a9a'); g.fillStyle = q; g.fillRect(...Q);
    g.fillStyle = '#ffe23a'; g.font = 'bold 26px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('BAILE', x + w / 2, y + 60); g.font = 'bold 14px Arial, sans-serif'; g.fillStyle = '#ffffff'; g.fillText('SÁBADO 22H', x + w / 2, y + 86);
    for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.4})`; g.beginPath(); g.arc(x + 20 + r() * (w - 40), y + 110 + r() * 80, 3 + r() * 6, 0, 6.28); g.fill(); }
    g.textAlign = 'left'; sujar(g, Q, r, 1.4); rasgar(g, Q, r, 2); }
  // cupom fiscal: tira estreita, letra miúda, total
  { const Q = PX.cupom, [x, y, w, h] = Q;
    papel(Q, '#f6f4ee'); linhas(g, x + 6, y + 10, w - 12, 30, 6, 'rgba(60,60,60,0.6)');
    g.fillStyle = 'rgba(30,30,30,0.85)'; g.fillRect(x + 6, y + 196, w - 12, 3);
    for (let k = 0; k < 8; k++) { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(x + k * 8, y + h); g.lineTo(x + k * 8 + 4, y + h - 6); g.lineTo(x + k * 8 + 8, y + h); g.fill(); g.restore(); } }
  { const Q = PX.branca; papel(Q, '#ecebe6'); sujar(g, Q, r, 1.5); rasgar(g, Q, r, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  MAT = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.5 });
  return MAT;
}

// --- formas (no plano xz, frente para cima, apoiadas em y = 0) ------------------------------------------------------
const noRet = (geo, Q) => {
  const x = geo.index ? geo.toNonIndexed() : geo, uv = x.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return x;
};
const FORMAS = new Map();
function forma(tipo, k) {   // geometria em uv 0..1 (sem região), cacheada por tipo e variante
  const chave = `${tipo}|${k}`;
  if (FORMAS.has(chave)) return FORMAS.get(chave);
  const r = semente(11 + k * 37 + tipo.length * 101);
  let g;
  if (tipo === 'folha' || tipo === 'dobrada') {
    g = new THREE.PlaneGeometry(0.21, 0.29, 4, 4).rotateX(-Math.PI / 2);
    const p = g.attributes.position, canto = [r() < 0.5 ? -1 : 1, r() < 0.5 ? -1 : 1], ang = 0.25 + r() * 0.5;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      let y = 0.002 + Math.max(0, (x * canto[0] / 0.105 + z * canto[1] / 0.145) - 1) ** 2 * 0.03;   // ponta levantada
      if (tipo === 'dobrada') y += Math.max(0, x) * Math.tan(ang) * 0.55;   // meia folha levantada no vinco
      y += Math.sin(x * 40 + k) * Math.sin(z * 30) * 0.0015;
      p.setY(i, y);
    }
  } else if (tipo === 'jornal') {
    g = new THREE.PlaneGeometry(0.58, 0.4, 6, 4).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, 0.003 + Math.abs(x) * 0.04 + Math.max(0, -z - 0.12) * 0.12 * (x > 0 ? 1 : 0) + Math.sin(x * 12 + k) * 0.004); }
  } else {   // bola amassada
    g = new THREE.IcosahedronGeometry(0.045, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const s = 0.7 + r() * 0.45; p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.85 + 0.036, p.getZ(i) * s); }
  }
  g = g.toNonIndexed(); g.computeVertexNormals();
  FORMAS.set(chave, g);
  return g;
}
const FOLHAS = ['caderno', 'caderno2', 'desaparecida', 'desaparecida2', 'evacuacao', 'festa', 'branca', 'branca', 'evacuacao'];
// n papéis espalhados no retângulo, com sorteio r; uma malha
export function criarPapeis(x0, x1, z0, z1, n = 40, r = Math.random) {
  const p = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const u = r(), tipo = u < 0.42 ? 'folha' : u < 0.6 ? 'dobrada' : u < 0.82 ? 'bola' : 'jornal';
    let Q;
    if (tipo === 'jornal') Q = r() < 0.5 ? R.jornal : R.jornal2;
    else if (tipo === 'bola') Q = R[['jornal', 'caderno', 'branca', 'festa', 'cupom'][Math.floor(r() * 5)]];
    else Q = r() < 0.12 ? R.cupom : R[FOLHAS[Math.floor(r() * FOLHAS.length)]];
    const geo = noRet(forma(tipo, Math.floor(r() * 3)).clone(), Q);
    if (Q === R.cupom && tipo !== 'bola') geo.scale(0.4, 1, 1.1);
    const k = tipo === 'bola' ? 0.8 + r() * 0.5 : 0.85 + r() * 0.3;
    geo.applyMatrix4(m.compose(new THREE.Vector3(x0 + r() * (x1 - x0), 0.013 + i * 0.00004, z0 + r() * (z1 - z0)), q.setFromEuler(e.set(0, r() * 6.28, 0)), s.set(k, k, k)));
    p.push(geo);
  }
  const k = new THREE.Mesh(mergeGeometries(p), materialPapel());
  k.receiveShadow = true;
  return k;
}
