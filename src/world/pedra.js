// Pedra grande de granito (cobertura no Pão de Açúcar e nas praças da Urca), a partir de foto das pedras da pista
// Cláudio Coutinho (só a forma): bloco arredondado com faces planas de fratura, base achatada meio enterrada,
// grão salpicado, faixas claras do gnaisse, escorrido escuro de água descendo das quinas, líquen claro no alto,
// musgo e barro no pé, trincas e alguns seixos soltos em volta.
// Quatro formas em cache (geometria de raio 1, a escala vem de m.pedra) e um material só para todas: o mapa junta
// todas as pedras num desenho. O desgaste fica na textura de canvas (o otimizarMapa grava a luz assada no lugar da
// cor por vértice): faixa de lado em volta da pedra (u = ângulo, v = altura, repete na volta) e um quadrado para o
// topo, com o uv escolhido por triângulo; o relevo fino vem do mapa normal do granito (texturasDetalhe.js).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { texturas } from './texturasDetalhe.js';

const W = 1024, H = 1024;
const V_LADO = 0.74;                 // a faixa do lado ocupa v de 0 a 0,74
const TOPO = [0, 0.75, 0.25, 1];     // quadrado do topo (u0, v0, u1, v1)
const SEIXO = [0.25, 0.75, 0.5, 1];  // seixos soltos
const Y0 = -0.3, Y1 = 1.2;           // altura da pedra no local (do pé ao alto), para o v do lado
const FORMAS = 4;

const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
// ruído suave que repete em x (gx células) e em y (gy células)
function ruido(gx, gy, r) {
  const g = Array.from({ length: gx * gy }, r);
  const s = (t) => t * t * (3 - 2 * t);
  const at = (a, b) => g[(((b % gy) + gy) % gy) * gx + (((a % gx) + gx) % gx)];
  return (u, v) => {
    const fx = u * gx, fy = v * gy, ix = Math.floor(fx), iy = Math.floor(fy), tx = s(fx - ix), ty = s(fy - iy);
    const a = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * tx, b = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * tx;
    return a + (b - a) * ty;
  };
}
const fbm = (camadas) => (u, v) => { let t = 0, p = 0; camadas.forEach((f, i) => { const w = 1 / (i + 1.4); t += f(u, v) * w; p += w; }); return t / p; };
const mistura = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function desenhar(g) {
  const r = semente(6113);
  const img = g.createImageData(W, H), d = img.data;
  const base = fbm([ruido(6, 3, r), ruido(14, 6, r), ruido(32, 12, r)]);
  const liquen = fbm([ruido(10, 4, r), ruido(26, 10, r)]);
  const musgo = ruido(18, 1, r);
  const faixa = ruido(8, 4, r);
  const topoN = fbm([ruido(5, 5, r), ruido(13, 13, r), ruido(30, 30, r)]);
  // grão em células de 0,6 cm (no raio 1), igual no lado e no topo; VOLTA células na volta para a costura fechar
  const CEL = 0.006, VOLTA = Math.round((Math.PI * 2) / CEL);
  const hash = (i, j) => { const t = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return t - Math.floor(t); };
  const grao = (X, Y) => hash(((Math.floor(X / CEL) % VOLTA) + VOLTA) % VOLTA, Math.floor(Y / CEL));
  const pinta = (x, y, c) => { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  const granito = (n, sal) => {   // cinza quente com o grão: mica escura e feldspato claro
    let v = 0.5 + (n - 0.5) * 0.7 + (r() - 0.5) * 0.06;
    if (sal < 0.12) v -= 0.15; else if (sal > 0.92) v += 0.1;
    return [v * 196, v * 196, v * 192];
  };
  // faixa do lado (canvas y de 256 a 1024): a = altura de 0 (pé) a 1 (alto)
  for (let y = 256; y < H; y++) {
    const a = lim((H - y) / (H * V_LADO));
    for (let x = 0; x < W; x++) {
      const u = x / W;
      let c = granito(base(u, a), grao(u * Math.PI * 2, a * (Y1 - Y0)));
      const fol = Math.sin((u * 3 + a * 0.9 + faixa(u, a) * 0.6) * Math.PI * 2);   // faixas claras do gnaisse
      if (fol > 0.85) c = mistura(c, [178, 174, 166], (fol - 0.85) * 2.2);
      const lq = liquen(u, a);
      if (a > 0.3 && lq > 0.58) c = mistura(c, r() < 0.35 ? [196, 200, 182] : [164, 172, 150], lim((lq - 0.58) * 5) * 0.45);
      const mm = 0.07 + musgo(u, 0) * 0.13 + (r() - 0.5) * 0.015;   // musgo no pé, borda irregular
      if (a < mm) c = mistura(c, r() < 0.5 ? [52, 66, 36] : [70, 84, 46], lim((mm - a) / 0.04) * 0.85);
      if (a < 0.035) c = mistura(c, [70, 58, 44], lim((0.035 - a) / 0.035) * 0.8);   // barro
      pinta(x, y, c);
    }
  }
  // topo: granito mais claro (lavado pela chuva), mais líquen, um pouco de terra e folha seca no meio
  for (let y = 0; y < 256; y++) for (let x = 0; x < W; x++) {
    const u = x / 256, v = y / 256;
    let c;
    if (x < 256) {
      c = granito(topoN(u, v), grao(u * 2.5 + 31, v * 2.5 + 57));
      const lq = liquen(u * 0.4, v * 0.4 + 0.5);
      if (lq > 0.58) c = mistura(c, r() < 0.35 ? [196, 200, 182] : [164, 172, 150], lim((lq - 0.58) * 5) * 0.45);
    } else c = granito(base(u * 0.3, v * 0.3), r());   // seixos e o resto: só o grão
    pinta(x, y, c);
  }
  g.putImageData(img, 0, 0);
  const yDe = (a) => H - a * H * V_LADO;
  // escorrido de água: manchas largas e suaves no alto e, saindo delas, grupos de fios escuros de largura irregular
  g.filter = 'blur(6px)';
  for (let i = 0; i < 12; i++) {   // manchas largas: o tom muda devagar em volta da pedra
    const x0 = r() * W, a = 0.45 + r() * 0.4, rx = 40 + r() * 90, ry = 30 + r() * 70;
    for (const dx of [0, -W, W]) { g.fillStyle = `rgba(34,34,32,${0.1 + r() * 0.14})`; g.beginPath(); g.ellipse(x0 + dx, yDe(a), rx, ry, 0, 0, 6.28); g.fill(); }
  }
  g.filter = 'blur(3px)';
  for (let i = 0; i < 9; i++) {
    const xc = r() * W, a0 = 0.5 + r() * 0.34, fios = 1 + Math.floor(r() * 4);
    for (let f = 0; f < fios; f++) {
      const x0 = xc + (r() - 0.5) * 60, a1 = Math.max(0.06, a0 - 0.15 - r() * 0.55), forca = 0.16 + r() * 0.3;
      const passos = 10, larg = Array.from({ length: passos + 1 }, (_, k) => (3 + r() * 14) * (1 - (k / passos) * 0.7));
      const desvio = Array.from({ length: passos + 1 }, () => (r() - 0.5) * 6);
      for (const dx of [0, -W, W]) {
        const gr = g.createLinearGradient(0, yDe(a0), 0, yDe(a1));
        gr.addColorStop(0, 'rgba(24,24,24,0)'); gr.addColorStop(0.12, `rgba(24,24,24,${forca})`); gr.addColorStop(0.55, `rgba(30,30,28,${forca * 0.55})`); gr.addColorStop(1, 'rgba(36,36,32,0)');
        g.fillStyle = gr;
        g.beginPath();
        for (let k = 0; k <= passos; k++) g[k ? 'lineTo' : 'moveTo'](x0 + dx + desvio[k], yDe(a0 + (a1 - a0) * (k / passos)));
        for (let k = passos; k >= 0; k--) g.lineTo(x0 + dx + desvio[k] + larg[k], yDe(a0 + (a1 - a0) * (k / passos)));
        g.fill();
      }
    }
  }
  g.filter = 'none';
  // trincas: linha escura com a borda clara, quase na vertical
  for (let i = 0; i < 9; i++) {
    let x = r() * W, a = 0.3 + r() * 0.65;
    const pts = [[x, yDe(a)]];
    for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 22; a -= 0.03 + r() * 0.06; pts.push([x, yDe(a)]); }
    for (const [cor, lw, ox] of [['rgba(220,215,205,0.35)', 1.2, 1.5], ['rgba(20,20,18,0.75)', 1.6, 0]]) {
      g.strokeStyle = cor; g.lineWidth = lw; g.beginPath(); pts.forEach(([px, py], k) => g[k ? 'lineTo' : 'moveTo'](px + ox, py)); g.stroke();
    }
  }
  // topo: terra acumulada na cova e folhas secas de amendoeira (marrom e oliva)
  const tc = g.createRadialGradient(128, 128, 4, 128, 128, 70);
  tc.addColorStop(0, 'rgba(84,70,52,0.22)'); tc.addColorStop(1, 'rgba(84,70,52,0)');
  g.fillStyle = tc; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(80 + r() * 96, 80 + r() * 96); g.rotate(r() * 6.28);
    g.fillStyle = ['#4e4430', '#5a5236', '#463c2a', '#62583a'][Math.floor(r() * 4)];
    g.beginPath(); g.ellipse(0, 0, 4 + r() * 3, 2 + r() * 1.5, 0, 0, 6.28); g.fill();
    g.strokeStyle = 'rgba(40,30,20,0.5)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke();
    g.restore();
  }
}

let TEXTURA = null;
const MATERIAIS = new Map();
function material(cor) {
  if (!MATERIAIS.has(cor)) {
    if (!TEXTURA) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      desenhar(c.getContext('2d'));
      TEXTURA = new THREE.CanvasTexture(c);
      TEXTURA.colorSpace = THREE.SRGBColorSpace;
      TEXTURA.wrapS = THREE.RepeatWrapping;   // a faixa do lado dá a volta
      TEXTURA.anisotropy = 4;
    }
    const normal = texturas('granito').normal.clone();
    normal.repeat.set(8, 5); normal.needsUpdate = true;
    // cor tinge de leve (a do mapa, 0x5a5650, fica quase neutra)
    const tinta = new THREE.Color(cor);
    tinta.multiplyScalar(1 / Math.max(tinta.r, tinta.g, tinta.b, 0.001)).lerp(new THREE.Color(0xffffff), 0.65);
    MATERIAIS.set(cor, new THREE.MeshStandardMaterial({ map: TEXTURA, normalMap: normal, normalScale: new THREE.Vector2(1.3, 1.3), color: tinta, roughness: 0.93, metalness: 0 }));
  }
  return MATERIAIS.get(cor);
}

const direcao = (r, yMin = -1, yMax = 1) => {
  for (;;) {
    const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
    const l = v.length();
    if (l > 0.2 && l <= 1) { v.divideScalar(l); if (v.y >= yMin && v.y <= yMax) return v; }
  }
};

// uv por triângulo: topo (normal para cima) no quadrado do topo, o resto na faixa em volta
function uvPedra(geo, regiao = null) {
  const pos = geo.attributes.position, uv = new Float32Array(pos.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.subVectors(b, a).cross(c.clone().sub(a)).normalize();
    const raio = Math.hypot((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3);
    const R = regiao ?? (n.y > 0.45 || (n.y > 0.25 && raio < 0.55) ? TOPO : null);   // perto do eixo o lado vira leque: vai para o topo
    if (R) {
      for (const [k, p] of [[0, a], [1, b], [2, c]]) {
        uv[(i + k) * 2] = R[0] + lim((p.x / 1.25 + 1) / 2, 0.01, 0.99) * (R[2] - R[0]);
        uv[(i + k) * 2 + 1] = R[1] + lim((p.z / 1.25 + 1) / 2, 0.01, 0.99) * (R[3] - R[1]);
      }
    } else {
      const us = [a, b, c].map((p) => Math.atan2(p.x, p.z) / (Math.PI * 2) + 0.5);
      if (Math.max(...us) - Math.min(...us) > 0.5) us.forEach((u, k) => { if (u < 0.5) us[k] = u + 1; });   // a costura da volta
      [a, b, c].forEach((p, k) => { uv[(i + k) * 2] = us[k]; uv[(i + k) * 2 + 1] = lim((p.y - Y0) / (Y1 - Y0), 0.004, 0.996) * V_LADO; });
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// pedra deformada: raio 1 + bossas largas + miúdas, esticada, cortada por planos (faces de fratura) e achatada no pé
function bloco(r, detalhe, { bossas = 16, miudas = 26, cortes = 4, esticar = [1, 1, 1], achatar = Y0 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detalhe);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const B = Array.from({ length: bossas }, () => ({ c: direcao(r), a: (r() - 0.45) * 0.24, k: 2.5 + r() * 6 }));
  const Mi = Array.from({ length: miudas }, () => ({ c: direcao(r), a: (r() - 0.5) * 0.07, k: 14 + r() * 16 }));
  const C = Array.from({ length: cortes }, () => ({ n: direcao(r, -0.15, 0.9), o: 0.64 + r() * 0.16 }));
  const pos = g.attributes.position, p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    let raio = 1;
    for (const s of B) raio += s.a * Math.exp(-s.k * (1 - p.dot(s.c)));
    for (const s of Mi) raio += s.a * Math.exp(-s.k * (1 - p.dot(s.c)));
    p.multiplyScalar(raio);
    p.x *= esticar[0]; p.y *= esticar[1]; p.z *= esticar[2];
    for (const { n, o } of C) { const t = p.dot(n) - o; if (t > 0) p.addScaledVector(n, -t * 0.92); }
    if (p.y < achatar) p.y = achatar + (p.y - achatar) * 0.22;
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g.toNonIndexed();
}

const GEO = [];
function geoPedra(k) {
  return (GEO[k] ??= (() => {
    const r = semente(9137 + k * 7919);
    const L = [uvPedra(bloco(r, 3, { cortes: 5, esticar: [1.02 + r() * 0.13, 1, 0.86 + r() * 0.12] }))];
    // seixos soltos em volta (em duas das quatro formas, mais em uma)
    const n = [3, 0, 5, 0][k];
    for (let i = 0; i < n; i++) {
      const s = 0.05 + r() * 0.1, ang = r() * Math.PI * 2, dist = 1.05 + r() * 0.3;
      const sx = semente(331 + k * 17 + i);
      const g = bloco(sx, 0, { bossas: 5, miudas: 0, cortes: 1, achatar: -0.4 });
      g.scale(s, s * 0.6, s * (0.8 + r() * 0.4));
      g.rotateY(r() * 6.28);
      g.translate(Math.cos(ang) * dist, Y0 + s * 0.2, Math.sin(ang) * dist);
      L.push(uvPedra(g, SEIXO));
    }
    return mergeGeometries(L, false);
  })());
}

// Uma pedra de raio r (escala e giro sorteados como antes; forma de 0 a 3, sorteada se não vier); o pé fica no chão.
export function criarPedra(r, cor = 0x5a5650, forma = Math.floor(Math.random() * FORMAS)) {
  const sy = 0.7 + Math.random() * 0.3;
  const p = new THREE.Mesh(geoPedra(forma % FORMAS), material(cor));
  p.scale.set(r, r * sy, r * (0.8 + Math.random() * 0.4));
  p.position.y = -Y0 * r * sy;
  p.rotation.y = Math.random() * 3;
  return p;
}
