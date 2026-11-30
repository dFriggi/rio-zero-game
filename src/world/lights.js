// Luzes da arena à noite: o ambiente é escuro de propósito (dá medo entrar nos prédios), e a leitura vem de
// poças de luz: luar frio com sombras, postes (alguns falhando), fogo em barris e a lanterna do Rafael.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { criarFogo, TEMPO as TEMPO_FOGO } from './fogo.js';

export function setupLights(scene) {
  const lights = {};
  // 1) Ambiente bem baixo: céu de noite azulado, chão quase preto
  lights.hemi = new THREE.HemisphereLight(0x4a5a8a, 0x15110d, 0.55);
  scene.add(lights.hemi);
  // 2) Luar, com sombras
  lights.sun = new THREE.DirectionalLight(0x9fb4ff, 0.75);
  lights.sun.position.set(-18, 30, 12);
  lights.sun.castShadow = true;
  lights.sun.shadow.mapSize.set(1024, 1024);
  const sc = lights.sun.shadow.camera;
  sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 90;
  lights.sun.shadow.bias = -0.0004;
  scene.add(lights.sun, lights.sun.target);   // o alvo na cena: a sombra pode seguir o jogador
  // 3) Preenchimento: do lado oposto da lua, quente como o brilho da cidade, sem sombra (o que está de costas
  //    para a lua não some no preto)
  lights.preenche = new THREE.DirectionalLight(0xffc89a, 0.45);
  lights.preenche.position.set(18, 14, -12);
  scene.add(lights.preenche);
  return lights;
}

// materiais repetidos em todo poste e barril (um só para todos: o mapa junta as malhas iguais)
const MAT = {};
const mat = (k, f) => (MAT[k] ??= f());

// --- Poste de rua ------------------------------------------------------------------------------------------
// Dois modelos, a partir de fotos do Rio (só a forma):
//   'concreto': o poste de concreto do subúrbio, fuste que afina com a sapata no pé, braço curvo com a luminária
//               (lente embaixo), cruzeta com isoladores, fios cortados pendurados, descida até a caixa do medidor,
//               placa com o número, cartazes colados, pichação baixa, ferrugem escorrendo do braço; um em cada três
//               com o transformador.
//   'colonial': o lampadário de ferro fundido da orla e do Centro, base bojuda com anéis, fuste canelado, capitel
//               e a lanterna de vidro com chapéu e pináculo; pintura verde-oliva descascada, sujeira e lambe-lambe.
// Toda a parte parada é uma geometria só (em cache por modelo) com um atlas de canvas em comum: o mapa junta todos
// os postes num desenho. A lente (ou o vidro) e o brilho em volta piscam com a luz, por isso ficam separados.

const AW = 1024, AH = 512;
// retângulo do atlas em pixels (x, y do canto de cima) → [u0, v0, u1, v1]
const R = (x, y, w, h) => [x / AW, 1 - (y + h) / AH, (x + w) / AW, 1 - y / AH];
const REG = {
  fusteC: R(0, 0, 256, 512),       // fuste de concreto, do chão (embaixo) ao topo
  metal: R(256, 0, 128, 256),      // braço, luminária, cruzeta, caixa, transformador
  placa: R(384, 0, 64, 128),       // placa com o número
  escuro: R(452, 4, 24, 24),       // fio e borracha
  isol: R(484, 4, 24, 24),         // isolador de porcelana
  sapata: R(384, 128, 128, 128),   // bloco de concreto no pé
  cartazA: R(256, 256, 128, 256),
  cartazB: R(384, 256, 128, 256),
  fusteK: R(512, 0, 256, 512),     // ferro fundido do colonial, do chão ao topo
  ferroK: R(768, 0, 128, 256),     // lanterna do colonial
};

// sorteio com semente (o atlas sai sempre igual)
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// pichação: letras altas e angulosas (sem texto de verdade), traço com contorno
function pixo(g, x, y, w, h, cor, sorte, contorno = null) {
  const n = 4 + Math.floor(sorte() * 3), lw = w / n;
  const tracos = [];
  for (let i = 0; i < n; i++) {
    const x0 = x + i * lw + lw * 0.12, x1 = x + (i + 1) * lw - lw * 0.12;
    const pts = [];
    const k = 3 + Math.floor(sorte() * 3);
    for (let j = 0; j < k; j++) pts.push([x0 + sorte() * (x1 - x0), y + (j % 2 ? h * (0.75 + sorte() * 0.25) : h * sorte() * 0.25)]);
    tracos.push(pts);
  }
  const risca = (largura, c) => {
    g.strokeStyle = c; g.lineWidth = largura; g.lineCap = 'square'; g.lineJoin = 'miter';
    for (const pts of tracos) { g.beginPath(); pts.forEach(([a, b], j) => (j ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }
    g.beginPath(); g.moveTo(x, y + h + 3); g.lineTo(x + w * 0.9, y + h + 1); g.stroke();   // sublinhado
  };
  if (contorno) risca(5, contorno);
  risca(2.4, cor);
}

// lambe-lambe e cartazes colados uns por cima dos outros, desbotados e rasgados
function cartazes(g, x, y, w, h, sorte) {
  g.fillStyle = '#b8b2a4'; g.fillRect(x, y, w, h);
  const tons = ['#e6d98a', '#e9e5d8', '#d9a9b6', '#9cc6d4', '#f0f0e8', '#e0b878'];
  const textos = ['PROCURA-SE', 'ALUGA-SE', 'COMPRO OURO', 'FRETES', 'AULAS', 'VENDE-SE', 'MUDANÇAS'];
  for (let i = 0; i < 6; i++) {
    const cw = w * (0.55 + sorte() * 0.5), ch = h * (0.3 + sorte() * 0.3);
    const cx = x + (sorte() - 0.25) * (w - cw * 0.6), cy = y + (i / 6) * h - ch * 0.2 + sorte() * 20;
    g.save();
    g.beginPath();   // borda rasgada
    g.moveTo(cx, cy);
    for (let t = 0; t <= 1; t += 0.1) g.lineTo(cx + cw * t, cy + sorte() * 4);
    for (let t = 0; t <= 1; t += 0.1) g.lineTo(cx + cw - sorte() * 4, cy + ch * t);
    for (let t = 1; t >= 0; t -= 0.1) g.lineTo(cx + cw * t, cy + ch - sorte() * 7);
    g.closePath();
    g.clip();
    g.fillStyle = tons[Math.floor(sorte() * tons.length)]; g.fillRect(cx, cy, cw, ch);
    g.fillStyle = sorte() < 0.5 ? '#1a1a1a' : '#24407a';
    g.font = `bold ${Math.round(ch * 0.16)}px sans-serif`; g.textBaseline = 'top';
    g.fillText(textos[Math.floor(sorte() * textos.length)], cx + 5, cy + 6, cw - 10);
    if (sorte() < 0.4) { g.fillStyle = '#7a7a78'; g.fillRect(cx + cw * 0.3, cy + ch * 0.3, cw * 0.4, ch * 0.3); }   // foto
    g.fillStyle = 'rgba(40,40,40,0.55)';
    for (let l = 0; l < 4; l++) g.fillRect(cx + 6, cy + ch * (0.35 + l * 0.1) + (sorte() < 0.4 ? ch * 0.3 : 0), cw * (0.5 + sorte() * 0.4), 2);
    g.strokeStyle = 'rgba(30,30,30,0.6)'; g.lineWidth = 1;   // tirinhas com o telefone, algumas já arrancadas
    for (let t = 0; t < 8; t++) if (sorte() < 0.7) { const tx = cx + 4 + t * (cw - 8) / 8; g.strokeRect(tx, cy + ch - 18, (cw - 8) / 8, 14); }
    g.restore();
  }
  // desbotado, sujeira escorrida e cola
  g.fillStyle = 'rgba(120,105,80,0.25)'; g.fillRect(x, y, w, h);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(70,60,45,${0.1 + sorte() * 0.15})`; g.fillRect(x + sorte() * w, y + sorte() * h * 0.5, 1 + sorte() * 2, h * (0.2 + sorte() * 0.5)); }
}

function desenharAtlas(g) {
  const s = semente(4127);
  const area = (r) => [r[0] * AW, (1 - r[3]) * AH, (r[2] - r[0]) * AW, (r[3] - r[1]) * AH];
  const grao = (x, y, w, h, n, cores, tam = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = cores[Math.floor(s() * cores.length)]; g.fillRect(x + s() * w, y + s() * h, tam, tam); } };

  // fuste de concreto: cinza com poros, água escorrida de cima, ferrugem do braço, barro no pé e pichação
  {
    const [x, y, w, h] = area(REG.fusteC);
    g.fillStyle = '#a8a397'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 2600, ['#8f8a7f', '#bab5a9', '#9b968a', '#7d786e']);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(60,58,52,${0.06 + s() * 0.1})`; g.fillRect(x + s() * w, y, 2 + s() * 5, h * (0.2 + s() * 0.6)); }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(95,80,60,${0.1 + s() * 0.1})`; g.fillRect(x, y + s() * h * 0.8, w, 1); }   // emendas e riscos
    // ferrugem escorrendo da braçadeira do braço (braço em +x: u = 0,25)
    for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(122,74,38,${0.25 + s() * 0.25})`; g.fillRect(x + w * 0.25 - 10 + s() * 20, y + h * 0.15, 2 + s() * 3, h * (0.08 + s() * 0.22)); }
    // pé sujo: barro, respingo e mancha de urina de cachorro
    const pe = g.createLinearGradient(0, y + h, 0, y + h * 0.82);
    pe.addColorStop(0, 'rgba(58,48,36,0.85)'); pe.addColorStop(1, 'rgba(58,48,36,0)');
    g.fillStyle = pe; g.fillRect(x, y + h * 0.82, w, h * 0.18);
    grao(x, y + h * 0.88, w, h * 0.12, 300, ['rgba(50,42,32,0.7)', 'rgba(90,80,60,0.6)'], 3);
    // pichação baixa (0,4 a 1,3 m), letras esticadas na vertical como o fuste pede
    pixo(g, x + w * 0.45, y + h * 0.77, w * 0.38, h * 0.13, '#141414', s, 'rgba(230,230,225,0.6)');
    pixo(g, x + w * 0.02, y + h * 0.84, w * 0.2, h * 0.07, '#e6e6e0', s);
    pixo(g, x + w * 0.62, y + h * 0.9, w * 0.3, h * 0.05, '#3a5fc0', s);
  }
  // metal galvanizado: cinza manchado, ferrugem marrom em pontos e escorrida curta
  {
    const [x, y, w, h] = area(REG.metal);
    g.fillStyle = '#7d8084'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 900, ['#6c6f73', '#8b8e92', '#5f6266']);
    for (let i = 0; i < 18; i++) { g.fillStyle = `rgba(118,72,36,${0.3 + s() * 0.4})`; const px = x + s() * w, py = y + s() * h; g.fillRect(px, py, 2 + s() * 5, 2 + s() * 4); g.fillRect(px + 1, py, 1.5, 6 + s() * 18); }
  }
  // placa do número do poste (inventado)
  {
    const [x, y, w, h] = area(REG.placa);
    g.fillStyle = '#e8e6de'; g.fillRect(x, y, w, h);
    g.strokeStyle = '#1c1c1c'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8);
    g.fillStyle = '#1c1c1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 20px sans-serif'; g.fillText('41', x + w / 2, y + h * 0.3); g.fillText('27', x + w / 2, y + h * 0.52);
    g.font = 'bold 11px sans-serif'; g.fillText('RJ-08', x + w / 2, y + h * 0.78);
    g.textAlign = 'left';
    g.fillStyle = 'rgba(110,90,60,0.35)'; g.fillRect(x, y + h * 0.6, w, h * 0.4);
  }
  { const [x, y, w, h] = area(REG.escuro); g.fillStyle = '#18181a'; g.fillRect(x, y, w, h); }
  { const [x, y, w, h] = area(REG.isol); g.fillStyle = '#b9c4b8'; g.fillRect(x, y, w, h); }
  // sapata de concreto: mais escura, barro e limo
  {
    const [x, y, w, h] = area(REG.sapata);
    g.fillStyle = '#8d877b'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 700, ['#77716a', '#a09a8e', '#5c574e']);
    const b = g.createLinearGradient(0, y + h, 0, y); b.addColorStop(0, 'rgba(52,44,34,0.8)'); b.addColorStop(1, 'rgba(52,44,34,0.1)');
    g.fillStyle = b; g.fillRect(x, y, w, h);
    grao(x, y + h * 0.5, w, h * 0.5, 120, ['rgba(70,90,50,0.55)'], 3);
  }
  // cartazes colados (dois recortes: um para cada tira)
  { const [x, y, w, h] = area(REG.cartazA); cartazes(g, x, y, w, h, s); }
  { const [x, y, w, h] = area(REG.cartazB); cartazes(g, x, y, w, h, s); }
  // ferro fundido do colonial: verde-oliva, caneluras no fuste (1,3 a 3,9 m), tinta descascada com ferrugem
  {
    const [x, y, w, h] = area(REG.fusteK);
    g.fillStyle = '#3c4335'; g.fillRect(x, y, w, h);
    const yDe = (alt) => y + h * (1 - alt / 5.66);
    for (let i = 0; i < 16; i++) {   // caneluras: faixa clara e sombra
      const cx = x + (i / 16) * w;
      g.fillStyle = 'rgba(150,160,130,0.22)'; g.fillRect(cx + 2, yDe(3.9), 4, yDe(1.3) - yDe(3.9));
      g.fillStyle = 'rgba(15,18,12,0.45)'; g.fillRect(cx + 9, yDe(3.9), 4, yDe(1.3) - yDe(3.9));
    }
    grao(x, y, w, h, 1500, ['#353b2f', '#464e3e', '#2f342a']);
    for (let i = 0; i < 40; i++) {   // descascado: mancha de ferrugem com borda de tinta clara
      const px = x + s() * w, py = y + s() * h, r = 1.5 + s() * 4;
      g.fillStyle = 'rgba(160,165,140,0.5)'; g.fillRect(px - 1, py - 1, r * 2 + 2, r + 2);
      g.fillStyle = `rgba(112,70,36,${0.6 + s() * 0.3})`; g.fillRect(px, py, r * 2, r);
    }
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(112,70,36,${0.15 + s() * 0.15})`; g.fillRect(x + s() * w, y + s() * h * 0.5, 2, h * (0.05 + s() * 0.15)); }
    const pe = g.createLinearGradient(0, y + h, 0, y + h * 0.86);
    pe.addColorStop(0, 'rgba(50,42,32,0.85)'); pe.addColorStop(1, 'rgba(50,42,32,0)');
    g.fillStyle = pe; g.fillRect(x, y + h * 0.86, w, h * 0.14);
    pixo(g, x + w * 0.5, y + h * 0.82, w * 0.36, h * 0.09, '#e8e8e2', s);
    pixo(g, x + w * 0.08, y + h * 0.88, w * 0.22, h * 0.05, '#141414', s, 'rgba(230,230,225,0.5)');
  }
  // lanterna do colonial: a mesma tinta, mais gasta nas bordas
  {
    const [x, y, w, h] = area(REG.ferroK);
    g.fillStyle = '#353c30'; g.fillRect(x, y, w, h);
    grao(x, y, w, h, 600, ['#2c3228', '#48503f', '#6b5236']);
  }
}

function atlasPoste() {
  return mat('posteAtlas', () => {
    const c = document.createElement('canvas'); c.width = AW; c.height = AH;
    desenharAtlas(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.82, metalness: 0.1 });
  });
}

// prepara uma peça: sem índice, só posição/normal/uv, uv dentro do retângulo do atlas e já no lugar
const _o = new THREE.Object3D();
function peca(geo, reg, { p = [0, 0, 0], r = [0, 0, 0], e = [1, 1, 1] } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, reg[0] + uv.getX(i) * (reg[2] - reg[0]), reg[1] + uv.getY(i) * (reg[3] - reg[1]));
  _o.position.set(...p); _o.rotation.set(...r); _o.scale.set(...e); _o.updateMatrix();
  g.applyMatrix4(_o.matrix);
  return g;
}
// torno com o v do uv pela altura (a textura fica em metros, não por ponto do perfil)
function torno(pontos, seg, y0, y1, inicio = 0) {
  const g = new THREE.LatheGeometry(pontos.map(([y, r]) => new THREE.Vector2(r, y)), seg, inicio);
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) - y0) / (y1 - y0));
  return g;
}
const tubo = (pts, seg, raio, lados = 3) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), seg, raio, lados, false);
// raio do fuste de concreto na altura y (de 0,17 m no pé a 0,11 m no topo)
const raioC = (y) => 0.17 - (y / 5.6) * 0.06;
// tira de cartaz colada em volta do fuste
const tira = (y0, y1, ang, larg, reg) => peca(new THREE.CylinderGeometry(raioC(y1) * 1.035, raioC(y0) * 1.035, y1 - y0, 7, 1, true, ang, larg), reg, { p: [0, (y0 + y1) / 2, 0] });

const GEO_POSTE = {};
function geoConcreto(trafo) {
  return (GEO_POSTE[`c${trafo}`] ??= (() => {
    const L = [];
    // sapata: bloco de concreto quadrado que afina
    L.push(peca(new THREE.CylinderGeometry(0.25, 0.31, 0.3, 4), REG.sapata, { p: [0, 0.15, 0], r: [0, Math.PI / 4, 0] }));
    // fuste que afina, com tampa no topo
    L.push(peca(torno([[0, 0.17], [0.3, raioC(0.3)], [5.6, raioC(5.6)], [5.62, 0.05], [5.63, 0]], 10, 0, 5.63), REG.fusteC));
    // braço curvo saindo do fuste (para +x) com duas braçadeiras
    L.push(peca(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.05, 4.6, 0), new THREE.Vector3(0.45, 5.42, 0), new THREE.Vector3(1.12, 5.3, 0)), 8, 0.035, 4, false), REG.metal));
    for (const y of [4.6, 4.95]) L.push(peca(new THREE.CylinderGeometry(raioC(y) + 0.012, raioC(y) + 0.012, 0.06, 8, 1, true), REG.metal, { p: [0, y, 0] }));
    // luminária "cabeça de cobra": casco em torno, deitado, achatado
    L.push(peca(torno([[0, 0.04], [0.05, 0.09], [0.2, 0.15], [0.4, 0.17], [0.6, 0.15], [0.7, 0.1], [0.72, 0]], 8, 0, 0.72), REG.metal, { p: [1.06, 5.27, 0], r: [0, 0, -Math.PI / 2], e: [0.55, 1, 1] }));
    // cruzeta com três isoladores
    L.push(peca(new THREE.BoxGeometry(0.08, 0.08, 1.2), REG.metal, { p: [0, 5.4, 0] }));
    for (const z of [-0.5, -0.22, 0.5]) L.push(peca(new THREE.CylinderGeometry(0.025, 0.04, 0.1, 5, 1, true), REG.isol, { p: [0, 5.49, z] }));
    // fios cortados: um pendurado até perto do chão, outro dando a volta curta; a descida até o medidor
    L.push(peca(tubo([[0, 5.52, 0.5], [0.05, 5.35, 0.85], [0.1, 4.6, 1.0], [0.04, 3.9, 0.95], [0.16, 3.45, 0.84]], 10, 0.012), REG.escuro));
    L.push(peca(tubo([[0, 5.52, -0.5], [0, 5.25, -0.8], [-0.05, 4.92, -0.84], [0.08, 4.78, -0.7], [0.12, 4.9, -0.6]], 6, 0.012), REG.escuro));
    L.push(peca(new THREE.BoxGeometry(0.025, 2.6, 0.025), REG.escuro, { p: [-raioC(4.12) - 0.014, 4.12, 0.03], r: [0, 0, -0.005] }));
    // caixa do medidor
    L.push(peca(new THREE.BoxGeometry(0.14, 0.34, 0.24), REG.metal, { p: [-raioC(2.6) - 0.07, 2.6, 0] }));
    // placa com o número (virada para +z) e as duas tiras de cartaz
    L.push(peca(new THREE.PlaneGeometry(0.11, 0.22), REG.placa, { p: [0, 2.35, raioC(2.35) + 0.006] }));
    L.push(tira(1.25, 1.95, -0.4, 2.3, REG.cartazA));
    L.push(tira(1.6, 2.15, 2.4, 1.9, REG.cartazB));
    if (trafo) {   // transformador pendurado do outro lado, com mão-francesa, buchas e os fios até a cruzeta
      L.push(peca(new THREE.BoxGeometry(0.3, 0.06, 0.08), REG.metal, { p: [-0.25, 4.62, 0] }));
      L.push(peca(new THREE.BoxGeometry(0.3, 0.06, 0.08), REG.metal, { p: [-0.25, 4.12, 0] }));
      L.push(peca(new THREE.CylinderGeometry(0.2, 0.2, 0.55, 8), REG.metal, { p: [-0.46, 4.36, 0] }));
      L.push(peca(new THREE.CylinderGeometry(0.12, 0.21, 0.07, 8, 1, true), REG.metal, { p: [-0.46, 4.67, 0] }));
      for (const z of [-0.08, 0.08]) {
        L.push(peca(new THREE.CylinderGeometry(0.02, 0.03, 0.1, 4, 1, true), REG.isol, { p: [-0.46, 4.74, z] }));
        L.push(peca(tubo([[-0.46, 4.79, z], [-0.4, 5.1, z * 2], [-0.1, 5.4, z < 0 ? -0.22 : 0.5], [0, 5.52, z < 0 ? -0.22 : 0.5]], 5, 0.01), REG.escuro));
      }
    }
    return mergeGeometries(L, false);
  })());
}

function geoColonial() {
  return (GEO_POSTE.k ??= (() => {
    const L = [];
    // base bojuda, anéis, fuste canelado, anel do meio e capitel (alturas em metros)
    L.push(peca(torno([
      [0, 0.3], [0.12, 0.3], [0.14, 0.26], [0.2, 0.26], [0.24, 0.22], [0.32, 0.18], [0.55, 0.21], [0.8, 0.17],
      [0.95, 0.12], [1.0, 0.15], [1.06, 0.15], [1.1, 0.1], [1.3, 0.085], [3.9, 0.062], [3.95, 0.088], [4.02, 0.088],
      [4.06, 0.062], [4.55, 0.056], [4.62, 0.1], [4.7, 0.12], [4.74, 0.06], [4.76, 0.0],
    ], 8, 0, 5.66, Math.PI / 8), REG.fusteK));
    // chapéu da lanterna e o pináculo
    L.push(peca(torno([[5.28, 0], [5.29, 0.25], [5.35, 0.26], [5.42, 0.16], [5.52, 0.06], [5.6, 0.035], [5.66, 0]], 8, 5.28, 5.66, Math.PI / 8), REG.ferroK));
    // aro de baixo e as quatro hastes da armação do vidro
    L.push(peca(new THREE.CylinderGeometry(0.1, 0.08, 0.05, 8, 1, true), REG.ferroK, { p: [0, 4.78, 0] }));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      L.push(peca(new THREE.BoxGeometry(0.025, 0.52, 0.025), REG.ferroK, { p: [Math.cos(a) * 0.16, 5.03, Math.sin(a) * 0.16], r: [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22] }));
    }
    // lambe-lambe no fuste
    L.push(peca(new THREE.CylinderGeometry(0.0815, 0.087, 0.6, 7, 1, true, 0.3, 2.4), REG.cartazB, { p: [0, 1.75, 0] }));
    return mergeGeometries(L, false);
  })());
}

// brilho em volta da lente (cartão sempre de frente, somado)
const texBrilho = () => mat('brilhoTex', () => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,225,160,1)'); r.addColorStop(0.25, 'rgba(255,200,120,0.45)'); r.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

// Poste: luz quente pontual. estilo: 'concreto' (padrão) ou 'colonial'
export function addStreetLamp(scene, x, z, estilo = 'concreto') {
  const group = new THREE.Group();
  const colonial = estilo === 'colonial';
  const trafo = Math.abs(Math.round(x * 7 + z * 13)) % 3 === 0;   // um em cada três, sempre o mesmo no mesmo lugar
  const corpo = new THREE.Mesh(colonial ? geoColonial() : geoConcreto(trafo), atlasPoste());
  corpo.castShadow = corpo.receiveShadow = true;
  // lente (ou vidro): material próprio, pisca com a luz
  const bulb = new THREE.Mesh(
    colonial
      ? (GEO_POSTE.vidro ??= new THREE.LatheGeometry([[4.78, 0.08], [4.86, 0.13], [5.02, 0.17], [5.2, 0.2], [5.28, 0.2], [5.29, 0]].map(([y, r]) => new THREE.Vector2(r, y)), 8, Math.PI / 8))
      : (GEO_POSTE.lente ??= new THREE.SphereGeometry(0.16, 10, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1.5, 0.45, 0.95).translate(1.42, 5.21, 0)),
    new THREE.MeshStandardMaterial({ color: 0xffe3a8, emissive: 0xffc866, emissiveIntensity: 2 })
  );
  bulb.userData.dinamico = true;   // pisca: não entra na malha juntada
  const lx = colonial ? 0 : 1.42;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho(), color: 0xffffff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(lx, colonial ? 5.05 : 5.17, 0);
  halo.scale.setScalar(colonial ? 1.5 : 1.3);
  halo.userData.dinamico = true;
  const light = new THREE.PointLight(0xffc880, 45, 20, 2);
  light.position.set(lx, 5.05, 0);
  group.add(corpo, bulb, halo, light);
  group.position.set(x, 0, z);
  // o braço aponta para o meio do mapa (para a rua), com um desvio pequeno
  if (!colonial && (x || z)) group.rotation.y = Math.atan2(z, -x) + ((x * 3 + z * 5) % 1) * 0.4;
  scene.add(group);
  light.userData = { base: 45, bulbo: bulb, halo };
  return light;
}

// Barril com fogo (fogo.js): tambor enferrujado com brasa e lenha, chama de shader, brilho e fagulhas; luz laranja
// que dança. A chama anima pelo uniforme de tempo (updateLights) e pela escala.
export function addFogo(scene, x, z) {
  const { tambor, chama } = criarFogo();
  tambor.position.set(x, 0, z);
  chama.position.x = x; chama.position.z = z;
  const luz = new THREE.PointLight(0xff7a2a, 28, 13, 2);
  luz.position.set(x, 1.35, z);
  scene.add(tambor, chama, luz);
  return { luz, chama };
}

// Lanterna presa na câmera (liga e desliga com F)
export function criarLanterna(camera) {
  const l = new THREE.SpotLight(0xfff2dc, 75, 38, 0.46, 0.6, 1.2);   // na noite fechada ela é a luz principal
  l.position.set(-0.22, 0.02, 0.05);   // no ombro esquerdo: o facho não bate na arma (que fica à direita)
  l.target.position.set(0.1, -0.15, -5);
  camera.add(l, l.target);
  return l;
}

// Luz de leitura da arma: fraca e de alcance curto (menos de 1 m), presa na câmera acima da mão direita.
// Ilumina só a arma e as mãos (o cenário está longe demais para ela), para o modelo não sumir no escuro.
// Mirando, a arma encosta no rosto: a ArenaScene baixa a luz para a coronha não estourar.
export function criarLuzDaArma(camera) {
  const l = new THREE.PointLight(0xffe6c8, 1.3, 1.1, 2);
  l.position.set(0.2, 0.22, -0.15);
  l.userData.fixa = true;
  camera.add(l);
  return l;
}

export function updateLights(lights, lamps, t, fogos = []) {
  // postes tremulam; os que falham apagam de vez em quando
  lamps.forEach((l, i) => {
    const u = l.userData;
    let k = 0.92 + Math.sin(t * 7 + i * 1.7) * 0.05 + Math.sin(t * 17 + i) * 0.03;
    if (u.falha && Math.sin(t * 1.3 + i * 4.1) + Math.sin(t * 11 + i) * 0.4 > 1.1) k = 0.05;
    l.intensity = u.base * k;
    if (u.bulbo) u.bulbo.material.emissiveIntensity = 2 * k;
    if (u.halo) u.halo.material.opacity = 0.85 * k;
  });
  fogos.forEach((f, i) => {
    f.luz.intensity = 26 + Math.sin(t * 13 + i) * 5 + Math.sin(t * 31 + i * 2) * 3;
    f.chama.scale.set(1 + Math.sin(t * 9 + i) * 0.06, 1 + Math.sin(t * 11 + i) * 0.12, 1 + Math.sin(t * 8 + i * 2) * 0.06);
  });
  TEMPO_FOGO.value = t;
}
