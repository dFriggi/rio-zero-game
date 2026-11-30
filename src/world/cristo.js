// Cristo Redentor, um modelo só para o mapa do Corcovado (fase 6) e para o palco das cenas finais.
// Feito em metros de verdade (escala 1): estátua de 30 m em cima de um pedestal de 8 m, braços de 28 m de ponta a
// ponta. Quem chama escolhe a escala (o mapa usa maior, o palco menor) e a posição do grupo.
// - Túnica: superfície de revolução com pregas verticais fundas embaixo, mais leves em cima, e a faixa da cintura
//   com as pontas do cordão caindo na frente.
// - Manto: aberto na frente (aparece a túnica, o coração e a faixa), com a borda direita caindo comprida (a faixa
//   da estola) e a esquerda dobrada; tem espessura na barra e nas bordas.
// - Braços: abertos, quase na horizontal, com a manga larga caindo embaixo e a ponta do punho; mãos abertas com a
//   palma para a frente, dedos juntos e o polegar para cima.
// - Cabeça: rosto um pouco inclinado para baixo, nariz, sobrancelha, barba e bigode, o cabelo comprido repartido
//   caindo atrás dos ombros.
// - Pedra-sabão em mosaico de pastilhas triangulares (textura em canvas) com as manchas escuras escorridas do tempo
//   pintadas por vértice (embaixo dos ombros, da barra do manto e no pé da túnica).
// - Pedestal art déco oco (a capela fica dentro): rodapé, pilares de quina salientes, friso horizontal, caneluras
//   verticais em cima, cornija em degraus e a porta com moldura. Pedra em fiadas com escorrido e sujeira de chão.
// Geometria e materiais ficam em cache: o mapa e o palco dividem tudo, só a escala muda.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// medidas reais (m) e as do pedestal
export const CRISTO = { estatua: 30, bracos: 28, pedestal: 8 };
const P = CRISTO.pedestal;          // a estátua começa em y = 8
const BASE = 4.3;                   // meia largura das paredes do pedestal
const PAREDE = 0.35;                // espessura da parede (oca: a capela fica dentro)
const SALIENCIA = 0.15;             // o quanto os pilares de quina saem da parede
const RODAPE = 0.25;                // o quanto o rodapé sai da parede
const PORTA = { larg: 2.0, alt: 2.7 };
const TILE = 1.6;                   // metros por repetição do mosaico

// --- utilidades de curva e de geometria -----------------------------------------------------------------------------
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
// curva por pontos [t, valor], linear entre eles
const curva = (pts) => (t) => {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return lerp(va, vb, (t - a) / (b - a)); }
  return pts[pts.length - 1][1];
};
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const ruido = (c) => { const i = Math.floor(c), f = c - i; return lerp(hash(i), hash(i + 1), f * f * (3 - 2 * f)); };

// grade (nu × nv quads) a partir de f(i, j) → [x, y, z, sombra?]; sai indexada, com normais suaves. A sombra
// (1 = clara) escurece o canto onde a luz não chega: a túnica junto da borda do manto, a barra por dentro.
function grade(nu, nv, f, inverter = false) {
  const pos = [], ao = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i, j); pos.push(q[0], q[1], q[2]); ao.push(q[3] ?? 1); }
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
    if (inverter) idx.push(a, d, b, a, c, d); else idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// deixa só posição, normal e sombra, sem índice (para juntar tudo numa malha)
function limpar(g) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'ao') n.deleteAttribute(k);
  if (!n.attributes.ao) n.setAttribute('ao', new THREE.Float32BufferAttribute(new Float32Array(n.attributes.position.count).fill(1), 1));
  return n;
}
const transformar = (g, { pos = [0, 0, 0], rot = [0, 0, 0], esc = [1, 1, 1] } = {}) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...esc)));
// espelha em x e desvira os triângulos (sem índice)
function espelhar(g) {
  g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));
  for (const at of Object.values(g.attributes)) {
    const a = at.array, s = at.itemSize;
    for (let t = 0; t < at.count; t += 3) for (let k = 0; k < s; k++) {
      const i1 = (t + 1) * s + k, i2 = (t + 2) * s + k;
      const v = a[i1]; a[i1] = a[i2]; a[i2] = v;
    }
  }
  return g;
}
// UV por projeção na face dominante, em metros / tile (o mosaico não estica em lugar nenhum)
function uvCaixa(g, tile) {
  const p = g.attributes.position, n = g.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z * Math.sign(n.getX(i)); v = y; } else { u = -x * Math.sign(n.getZ(i)); v = y; }
    uv[i * 2] = typeof tile === 'function' ? tile(u, v, 'u') : u / tile;
    uv[i * 2 + 1] = typeof tile === 'function' ? tile(u, v, 'v') : v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

// --- texturas (canvas, em cache) ----------------------------------------------------------------------------------
const TEX = {};
function canvasTex(chave, w, h, desenhar, repetir = true) {
  if (TEX[chave]) return TEX[chave];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (TEX[chave] = t);
}
// pastilhas triangulares de pedra-sabão: cinza esverdeado claro, cada uma num tom, rejunte fino e escuro
function texMosaico() {
  return canvasTex('mosaico', 512, 512, (g, W, H) => {
    let s = 7;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    g.fillStyle = '#6a675e'; g.fillRect(0, 0, W, H);
    const L = 16, A = H / L, B = W / 16;               // 16 fileiras, base de 32 px
    for (let fila = 0; fila < L; fila++) {
      const y0 = fila * A, desloc = (fila % 2) * B / 2;
      for (let k = -1; k <= 16; k++) for (let cima = 0; cima < 2; cima++) {
        const x0 = k * B + desloc + (cima ? B / 2 : 0);
        let l = 76 + (r() - 0.5) * 9;                    // luminosidade em %
        if (r() < 0.05) l -= 9;                          // pastilha trocada, mais escura
        const h = 78 + (r() - 0.5) * 30, sat = 4 + r() * 5;
        g.fillStyle = `hsl(${h}, ${sat}%, ${l}%)`;
        g.beginPath();
        if (cima) { g.moveTo(x0, y0 + A); g.lineTo(x0 + B / 2, y0); g.lineTo(x0 + B, y0 + A); }
        else { g.moveTo(x0, y0); g.lineTo(x0 + B, y0); g.lineTo(x0 + B / 2, y0 + A); }
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(66,68,60,0.5)'; g.lineWidth = 1.4; g.stroke();
      }
    }
    // pintas e poros da pedra
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,40,30,0.18)' : 'rgba(255,255,245,0.16)'; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
  });
}
// pedra do pedestal: fiadas de cantaria com junta, escorrido sob a cornija e o friso, sujeira subindo do chão.
// Uma face inteira (8,6 m × 8 m) cabe numa repetição.
function texPedestal() {
  return canvasTex('pedestal', 512, 512, (g, W, H) => {
    let s = 11;
    const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    g.fillStyle = '#8e8a84'; g.fillRect(0, 0, W, H);
    const fiadas = 10, alt = H / fiadas;
    for (let f = 0; f < fiadas; f++) {
      const n = 5, larg = W / n, desl = (f % 2) * larg / 2;
      for (let k = -1; k <= n; k++) {
        const l = 74 + (r() - 0.5) * 7;
        g.fillStyle = `hsl(${40 + r() * 30}, ${3 + r() * 4}%, ${l}%)`;
        g.fillRect(k * larg + desl + 1.5, f * alt + 1.5, larg - 3, alt - 3);
      }
    }
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(30,28,24,0.2)' : 'rgba(255,255,250,0.18)'; g.fillRect(r() * W, r() * H, 1.4, 1.4); }
    // escorrido: começa embaixo da cornija (topo) e embaixo do friso (y 3,4 de 8 m) e vai sumindo para baixo
    const escorrer = (yIni, comp, n, forca) => {
      for (let i = 0; i < n; i++) {
        const x = r() * W, w = 3 + r() * 14, c = comp * (0.4 + r() * 0.8);
        const gr = g.createLinearGradient(0, yIni, 0, yIni + c);
        gr.addColorStop(0, `rgba(38,36,30,${forca * (0.5 + r() * 0.5)})`); gr.addColorStop(1, 'rgba(38,36,30,0)');
        g.fillStyle = gr; g.fillRect(x, yIni, w, c);
      }
    };
    escorrer(0, H * 0.5, 34, 0.42);
    escorrer(H * (1 - 3.5 / 8), H * 0.35, 22, 0.4);
    // sujeira do chão e limo no pé
    const pe = g.createLinearGradient(0, H, 0, H * 0.8);
    pe.addColorStop(0, 'rgba(52,50,34,0.5)'); pe.addColorStop(1, 'rgba(52,50,34,0)');
    g.fillStyle = pe; g.fillRect(0, H * 0.8, W, H * 0.2);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(70,84,48,${0.12 + r() * 0.15})`; g.beginPath(); g.arc(r() * W, H - r() * H * 0.15, 3 + r() * 12, 0, 7); g.fill(); }
  }, false);
}

const MAT = {};
const matSabao = () => MAT.sabao ??= new THREE.MeshStandardMaterial({ map: texMosaico(), bumpMap: texMosaico(), bumpScale: 1.5, vertexColors: true, roughness: 0.82 });
const matPedestal = () => MAT.pedestal ??= new THREE.MeshStandardMaterial({ map: texPedestal(), bumpMap: texPedestal(), bumpScale: 1, roughness: 0.9 });
const matBronze = () => MAT.bronze ??= new THREE.MeshStandardMaterial({ color: 0x3e3020, metalness: 0.65, roughness: 0.45 });

// --- a estátua ------------------------------------------------------------------------------------------------------
// meia largura (x) da túnica e a proporção da profundidade, pela altura t da estátua (0 = pé, 30 = topo da cabeça)
const RX = curva([[0, 2.85], [0.5, 2.7], [5, 2.5], [11, 2.42], [15, 2.4], [17.5, 2.6], [20, 2.95], [22.5, 3.15], [24.2, 3.2], [25.2, 2.7], [25.8, 1.6], [26.3, 0.8]]);
const KZ = curva([[0, 0.75], [12, 0.72], [20, 0.66], [24, 0.62], [25.6, 0.7], [26.3, 0.95]]);
const PREGAS = 14;
// amplitude das pregas: fundas embaixo, leves em cima (dobras da túnica que aparecem na abertura do manto)
const AMP = (t) => lerp(0.075, 0.022, suave(10.5, 15, t)) * (1 - suave(24.5, 25.6, t));
const ponto = (th, t, extra = 0, pregas = true) => {
  const rx = RX(t), rz = rx * KZ(t);
  const k = 1 + (pregas ? AMP(t) * Math.cos(PREGAS * th) + (t > 12 ? 0.012 * Math.sin(3 * th + t * 0.7) : 0) : 0);
  return [Math.sin(th) * (rx * k + extra), P + t, Math.cos(th) * (rz * k + extra)];
};

function tunica() {
  const ts = [0, 0.25, 0.6, 2.5, 5, 8, 10.5, 12.5, 14.5, 15.8, 16.3, 16.8, 18, 19.6, 21.2, 22.6, 23.6, 24.4, 25, 25.5, 25.9, 26.3];
  const nu = PREGAS * 4;
  // costura nas costas (th = π); a barra embaixo tem um rebordo de 6 cm
  return grade(nu, ts.length - 1, (i, j) => {
    const th = Math.PI + (i / nu) * Math.PI * 2, t = ts[j];
    let ao = 1;
    if (t > 9 && t < 25.9) {
      const g = ABRE(t), a = th % (Math.PI * 2), dentro = g - Math.min(a, Math.PI * 2 - a);
      if (dentro > -0.04) ao *= 1 - 0.5 * Math.exp(-Math.max(dentro, 0) / 0.13);   // junto da borda do manto
      else { const hb = barra(a, g); if (t < hb) ao *= 1 - 0.45 * Math.exp(-(hb - t) / 0.8); else ao *= 0.6; }   // embaixo da barra
    }
    return [...ponto(th, t, j === 0 ? -0.06 : 0), ao];
  });
}

// abertura do manto na frente (meio ângulo) e a barra, pela altura e pelo ângulo
const ABRE = curva([[10, 0.7], [16, 0.68], [21, 0.56], [24, 0.4], [25.9, 0.22]]);
function barra(th, g) {
  let t = 11.2 + 0.9 * (1 + Math.cos(th)) / 2;
  const dDir = th - g, dEsq = Math.PI * 2 - g - th;
  if (dDir < 0.75) t -= 3.1 * Math.pow(1 - dDir / 0.75, 0.6);   // a estola comprida do lado direito (x+)
  if (dEsq < 0.35) t -= 0.9 * (1 - dEsq / 0.35);                 // a dobra em ponta do lado esquerdo
  return t;
}
function manto() {
  const nu = 50, nv = 13, topo = 25.9;
  // colunas 0 e nu: a borda dobrada para dentro (espessura); linha 0: o rebordo da barra
  return grade(nu, nv + 1, (i, j) => {
    const borda = i === 0 || i === nu;
    const u = clamp((i - 1) / (nu - 2));
    const v = j === 0 ? 0 : Math.pow((j - 1) / nv, 1.25);
    // o ângulo depende da altura (a abertura estreita no pescoço); itera uma vez para achar a altura
    const t0 = lerp(11.5, topo, v);
    let g = ABRE(t0), th = g + u * (Math.PI * 2 - 2 * g);
    const t = lerp(barra(th, g), topo, v);
    g = ABRE(t); th = g + u * (Math.PI * 2 - 2 * g);
    const dDir = th - g;
    let ext = lerp(0.4, 0.26, suave(14, 24, t)) * (1 - suave(25.2, 25.9, t)) + 0.1 * Math.sin(5 * th + t * 0.35) * (1 - suave(23, 25.5, t));
    if (dDir < 0.7) ext += 0.3 * Math.pow(1 - dDir / 0.7, 0.5);    // a estola é mais grossa
    if (borda || j === 0) ext -= 0.42;
    return [...ponto(th, t, ext, false), borda || j === 0 ? 0.55 : 1];
  });
}

// braço direito (x+): manga larga caindo embaixo, em seções ao longo de x
function braco() {
  const us = [0, 0.12, 0.25, 0.38, 0.5, 0.62, 0.74, 0.84, 0.92, 0.97, 1];
  const X0 = 2.2, X1 = 11.5;
  const RA = (u) => lerp(1.25, 0.62, Math.pow(u, 0.8));
  const QUEDA = curva([[0, 3.6], [0.3, 2.7], [0.6, 2.1], [0.84, 1.95], [0.92, 1.7], [0.97, 1.0], [1, 0.25]]);
  const secao = (u) => {
    const ra = RA(u), yc = 25.05 + 0.25 * u - ra, yb = yc - ra - QUEDA(u);
    const pts = [];
    for (let k = 0; k <= 4; k++) { const a = (k / 4) * Math.PI; pts.push([yc + ra * Math.sin(a), ra * Math.cos(a)]); }
    pts.push([yc - 0.55 * ra, -0.92 * ra], [yb + 0.35, -0.24], [yb, -0.02], [yb + 0.35, 0.2], [yc - 0.55 * ra, 0.92 * ra]);
    return pts;
  };
  const anel = secao(0).length;
  const corpo = grade(anel, us.length - 1, (i, j) => {
    const [y, z] = secao(us[j])[i % anel];
    return [lerp(X0, X1, us[j]), P + y, z + 0.1];
  }, true);
  // o fundo da manga no punho (fecha a boca da manga)
  const fim = secao(1), cx = X1;
  const cy = fim.reduce((s, p) => s + p[0], 0) / fim.length;
  const tampa = [];
  for (let i = 0; i < fim.length; i++) {
    const a = fim[i], b = fim[(i + 1) % fim.length];
    tampa.push(cx - 0.15, P + cy, 0.1, cx, P + b[0], b[1] + 0.1, cx, P + a[0], a[1] + 0.1);
  }
  const gt = new THREE.BufferGeometry();
  gt.setAttribute('position', new THREE.Float32BufferAttribute(tampa, 3));
  gt.computeVertexNormals();
  // mão aberta, palma para a frente: pulso, palma, quatro dedos juntos e o polegar para cima
  const yM = P + 25.3 - 0.62 + 0.05;
  const pecas = [corpo, gt,
    transformar(new THREE.CylinderGeometry(0.55, 0.46, 0.9, 10), { pos: [11.65, yM, 0.1], rot: [0, 0, Math.PI / 2] }),
    transformar(new THREE.SphereGeometry(1, 10, 8), { pos: [12.55, yM, 0.12], esc: [0.62, 0.62, 0.22] }),
  ];
  [[0.42, 0.92], [0.14, 1.08], [-0.14, 1.03], [-0.4, 0.84]].forEach(([dy, L]) => {
    pecas.push(transformar(new THREE.CapsuleGeometry(0.15, L, 2, 6), { pos: [13.05 + L / 2, yM + dy - 0.04 * L, 0.12], rot: [0, 0, -Math.PI / 2 - 0.06] }));
  });
  pecas.push(transformar(new THREE.CapsuleGeometry(0.17, 0.62, 2, 6), { pos: [12.6, yM + 0.78, 0.22], rot: [0.15, 0, -0.55] }));
  return mergeGeometries(pecas.map(limpar));
}

function cabeca() {
  const pecas = [
    transformar(new THREE.CylinderGeometry(0.72, 0.9, 1.4, 12, 1, true), { pos: [0, P + 26.3, -0.05] }),            // pescoço
    transformar(new THREE.SphereGeometry(1, 22, 16), { pos: [0, P + 28.1, 0.12], esc: [1.0, 1.78, 1.25] }),           // crânio e rosto
    transformar(new THREE.SphereGeometry(1, 10, 6), { pos: [0, P + 28.44, 1.14], esc: [0.62, 0.15, 0.24] }),            // arco da sobrancelha
    transformar(new THREE.BoxGeometry(0.24, 0.85, 0.36), { pos: [0, P + 27.95, 1.33], rot: [-0.3, 0, 0] }),           // nariz
    transformar(new THREE.SphereGeometry(1, 12, 8), { pos: [0, P + 26.95, 0.6], esc: [0.76, 0.62, 0.72] }),            // barba curta no queixo
    // cabelo: a calota arredonda o alto da cabeça e cobre a testa; dos lados emoldura o rosto e atrás desce até os
    // ombros, repartido no meio (o sulco da risca)
    transformar(new THREE.SphereGeometry(1, 20, 7, 0, Math.PI * 2, 0, Math.PI * 0.4), { pos: [0, P + 28.2, -0.16], esc: [1.18, 1.8, 1.34] }),
    transformar(new THREE.SphereGeometry(1, 18, 8, Math.PI / 2 + 0.62, Math.PI * 2 - 1.24, Math.PI * 0.22, Math.PI * 0.5), { pos: [0, P + 28.05, -0.02], esc: [1.24, 1.85, 1.36] }),
    transformar(new THREE.CapsuleGeometry(0.9, 1.5, 3, 10), { pos: [0, P + 26.7, -0.62], esc: [1.35, 1, 0.66] }),
  ].map(limpar);
  // órbitas, boca e o rego da risca mais escuros (a luz de cima deixa o rosto ler de longe)
  const rosto = pecas[1], pr = rosto.attributes.position, ao = rosto.attributes.ao;
  for (let i = 0; i < pr.count; i++) {
    const x = pr.getX(i), y = pr.getY(i) - P, z = pr.getZ(i);
    if (z < 0.6) continue;
    const olho = Math.min((Math.abs(x) - 0.38) ** 2 + (y - 28.18) ** 2 * 1.6, 1);
    const boca = Math.abs(x) < 0.42 ? (y - 27.42) ** 2 : 1;
    ao.setX(i, (1 - 0.6 * Math.exp(-olho / 0.035)) * (1 - 0.35 * Math.exp(-boca / 0.01)));
  }
  const calota = pecas[5], pc = calota.attributes.position, aoC = calota.attributes.ao;
  for (let i = 0; i < pc.count; i++) if (pc.getZ(i) > 0) aoC.setX(i, 1 - 0.45 * Math.exp(-(pc.getX(i) ** 2) / 0.01));
  // o rosto olha um pouco para baixo: gira tudo em volta da base do pescoço
  const g = mergeGeometries(pecas);
  const piv = new THREE.Vector3(0, P + 25.8, 0);
  g.applyMatrix4(new THREE.Matrix4().makeTranslation(-piv.x, -piv.y, -piv.z));
  g.applyMatrix4(new THREE.Matrix4().makeRotationX(0.14));
  g.applyMatrix4(new THREE.Matrix4().makeTranslation(piv.x, piv.y, piv.z));
  return g;
}

function coracao() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.15, -0.35, -0.55, -0.1, -0.55, 0.18);
  s.bezierCurveTo(-0.55, 0.45, -0.25, 0.55, 0, 0.32);
  s.bezierCurveTo(0.25, 0.55, 0.55, 0.45, 0.55, 0.18);
  s.bezierCurveTo(0.55, -0.1, 0.15, -0.35, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 1, curveSegments: 5 });
  const t = 21.4, zf = ponto(0, t)[2];
  return transformar(g, { pos: [0, P + t, zf - 0.06], rot: [-0.12, 0, 0], esc: [1.05, 1.05, 1] });
}

function faixa() {
  // o cordão em volta da cintura e as duas pontas caindo na frente
  const t = 16.3, pts = [];
  for (let i = 0; i < 40; i++) { const th = (i / 40) * Math.PI * 2; const [x, y, z] = ponto(th, t, 0.05, false); pts.push(new THREE.Vector3(x, y, z)); }
  const anel = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.17, 6, true);
  const zf = ponto(0, t)[2];
  const ponta = (dx, fim) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.25, P + t - 0.05, zf + 0.12), new THREE.Vector3(0.25 + dx * 0.5, P + t - 1.2, zf + 0.2), new THREE.Vector3(0.25 + dx, P + fim, zf + 0.12),
  ]), 8, 0.12, 5, false);
  const no = transformar(new THREE.SphereGeometry(0.3, 8, 6), { pos: [0.25, P + t, zf + 0.12] });
  return mergeGeometries([anel, ponta(0.3, 14.9), ponta(-0.1, 15.2), no].map(limpar));
}

// manchas do tempo por vértice: escorrido embaixo dos ombros, da barra do manto e da cabeça; pé encardido; o lado
// de baixo (embaixo dos braços e das dobras) mais escuro
function manchar(g) {
  const p = g.attributes.position, n = g.attributes.normal, ao = g.attributes.ao;
  const cor = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), t = p.getY(i) - P, z = p.getZ(i), ny = n.getY(i);
    const braco = Math.abs(x) > 3.3 && t > 18;
    const c = braco ? 300 + Math.abs(x) * 2.6 + (x < 0 ? 60 : 0) : (Math.atan2(x, z) / (Math.PI * 2) + 0.5) * 64;
    const v = 0.65 * ruido(c) + 0.35 * ruido(c * 2.7 + 50);
    const fio = Math.pow(clamp((v - 0.48) / 0.4), 1.4);
    let fonte;
    if (braco) fonte = 0.35 + 0.65 * clamp(-ny);                                                 // a manga por baixo
    else if (t > 26) fonte = Math.exp(-(30 - t) / 2.2) * 0.7;                                   // cabeça
    else fonte = Math.max(t < 25.5 ? Math.exp(-(25.5 - t) / 5) : 0.8, t < 11.8 ? Math.exp(-(11.8 - t) / 3.2) : 0);
    const pe = Math.exp(-t / 1.6);
    const k = (1 - 0.5 * fio * fonte - 0.28 * pe - 0.16 * clamp(-ny) - 0.05 * ruido(c * 5.1 + t * 0.8)) * ao.getX(i);
    cor[i * 3] = k * (0.98 - 0.04 * pe);
    cor[i * 3 + 1] = k;
    cor[i * 3 + 2] = k * (0.94 - 0.06 * pe);
  }
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  g.deleteAttribute('ao');
  return g;
}

function geoEstatua() {
  if (MAT.geoEstatua) return MAT.geoEstatua;
  const dir = braco();
  const esq = espelhar(dir.clone());
  const g = mergeGeometries([tunica(), manto(), dir, esq, cabeca(), coracao(), faixa()].map(limpar));
  uvCaixa(g, TILE);
  manchar(g);
  return (MAT.geoEstatua = g);
}

// --- o pedestal art déco (oco, com a porta na frente) ------------------------------------------------------------------
function geoPedestal() {
  if (MAT.geoPedestal) return MAT.geoPedestal;
  const b = [];
  const caixa = (w, h, d, x, y, z) => b.push(transformar(new THREE.BoxGeometry(w, h, d), { pos: [x, y, z] }));
  const H = 6.4, pl = PORTA.larg / 2, pa = PORTA.alt;
  const zf = BASE - PAREDE / 2;
  // paredes: fundo e lados inteiros; a frente em três pedaços em volta da porta
  caixa(BASE * 2, H, PAREDE, 0, H / 2, -zf);
  [-1, 1].forEach((l) => caixa(PAREDE, H, BASE * 2, l * zf, H / 2, 0));
  [-1, 1].forEach((l) => caixa(BASE - pl, H, PAREDE, l * (BASE + pl) / 2, H / 2, zf));
  caixa(pl * 2, H - pa, PAREDE, 0, pa + (H - pa) / 2, zf);
  // rodapé saliente (aberto na porta)
  const R = BASE + RODAPE, hr = 0.6;
  caixa(R * 2, hr, RODAPE * 2, 0, hr / 2, -BASE);
  [-1, 1].forEach((l) => caixa(RODAPE * 2, hr, R * 2, l * BASE, hr / 2, 0));
  [-1, 1].forEach((l) => caixa(R - pl - 0.3, hr, RODAPE * 2, l * (R + pl + 0.3) / 2, hr / 2, BASE));
  // pilares de quina, saindo da parede
  const qp = 1.2, cq = BASE + SALIENCIA - qp / 2;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, c]) => caixa(qp, H, qp, a * cq, H / 2, c * cq));
  // friso horizontal a 3,4 m e as caneluras verticais acima dele, em cada face
  const fr = BASE + 0.06;
  [-1, 1].forEach((l) => { caixa((BASE - 0.3) * 2, 0.22, 0.12, 0, 3.4, l * fr); caixa(0.12, 0.22, (BASE - 0.3) * 2, l * fr, 3.4, 0); });
  for (let k = 0; k < 6; k++) {
    const s = -2.6 + k * 1.04;
    [-1, 1].forEach((l) => { caixa(0.18, 2.5, 0.12, s, 4.95, l * fr); caixa(0.12, 2.5, 0.18, l * fr, 4.95, s); });
  }
  // moldura da porta: ombreiras, verga e o coroamento em degrau
  [-1, 1].forEach((l) => caixa(0.32, pa + 0.3, 0.24, l * (pl + 0.16), (pa + 0.3) / 2, BASE + 0.07));
  caixa(pl * 2 + 0.94, 0.36, 0.26, 0, pa + 0.18, BASE + 0.08);
  caixa(pl * 2 + 0.3, 0.22, 0.2, 0, pa + 0.47, BASE + 0.06);
  // cornija em degraus e o plinto onde a estátua pisa (o topo fecha o oco)
  caixa(9.2, 0.32, 9.2, 0, H + 0.16, 0);
  caixa(8.2, 0.5, 8.2, 0, H + 0.57, 0);
  caixa(7.2, 0.45, 7.2, 0, H + 1.045, 0);
  caixa(6.4, 0.33, 5.4, 0, P - 0.165, 0);
  const g = mergeGeometries(b.map(limpar));
  g.deleteAttribute('ao');
  // cada face recebe a textura inteira uma vez (8,6 m de largura, 8 m de altura)
  uvCaixa(g, (u, v, eixo) => (eixo === 'u' ? (u + BASE) / (BASE * 2) : v / P));
  return (MAT.geoPedestal = g);
}

// Monta o Cristo. escala 1 = tamanho real (38 m do chão ao topo da cabeça). portaFechada põe as folhas de bronze
// na porta do pedestal (no palco); no mapa a porta fica aberta para a capela.
// Devolve { grupo, meia, face, interna, porta, altura, envergadura } já na escala: meia = meia largura de fora (com
// os pilares), face = até a face da parede, interna = meia largura do oco, porta = { larg, alt } da abertura.
export function criarCristo({ escala = 1, portaFechada = false } = {}) {
  const grupo = new THREE.Group();
  grupo.name = 'cristo';
  const estatua = new THREE.Mesh(geoEstatua(), matSabao());
  const pedestal = new THREE.Mesh(geoPedestal(), matPedestal());
  estatua.castShadow = pedestal.castShadow = true;
  estatua.receiveShadow = pedestal.receiveShadow = true;
  estatua.name = 'cristoEstatua';
  pedestal.name = 'cristoPedestal';
  grupo.add(pedestal, estatua);
  if (portaFechada) {
    const folhas = MAT.geoPorta ??= mergeGeometries([
      ...[-1, 1].map((l) => transformar(new THREE.BoxGeometry(PORTA.larg / 2 - 0.03, PORTA.alt, 0.1), { pos: [l * PORTA.larg / 4, PORTA.alt / 2, BASE - PAREDE + 0.12] })),
      ...[0.9, 1.8].map((y) => transformar(new THREE.BoxGeometry(PORTA.larg - 0.2, 0.06, 0.06), { pos: [0, y, BASE - PAREDE + 0.2] })),
    ].map(limpar));
    grupo.add(new THREE.Mesh(folhas, matBronze()));
  }
  grupo.scale.setScalar(escala);
  return {
    grupo,
    meia: (BASE + SALIENCIA) * escala,
    face: BASE * escala,
    interna: (BASE - PAREDE) * escala,
    porta: { larg: PORTA.larg * escala, alt: PORTA.alt * escala },
    altura: (P + CRISTO.estatua) * escala,
    envergadura: 2 * 14.15 * escala,
  };
}
