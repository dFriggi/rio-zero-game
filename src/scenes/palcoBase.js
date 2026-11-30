// Detalhes da base (Forte de Copacabana) por cima do palco: muralha de pedra com ameias e a cúpula do forte,
// canhão antigo, tendas de lona (no lugar das pirâmides), as quatro estações montadas de verdade (oficina do Zeca,
// enfermaria da Helena, comando do Marcos, cozinha da Dona Cida) e a vida do acampamento (varais, caixa-d'água,
// horta, cadeiras na fogueira, caminha do Caramelo, lanternas, pichação, bandeirinhas).
// nivel = fases concluídas (0 a 6): o acampamento começa no improviso e cresce a cada bairro retomado
// (veja NIVEIS_BASE). Devolve os obstáculos novos (círculos { x, z, r }) para a BaseScene e o que anima a cada quadro.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { madeiraTexture } from '../world/textures.js';
import { textoNaParede } from '../world/kitMapa.js';
import { criarFogo, TEMPO as TEMPO_FOGO } from '../world/fogo.js';
import { textura, rng } from './palcos-visual.js';
import { criarColchao } from '../world/colchao.js';
import { criarSacos } from '../world/barricada.js';
import { criarMalas } from '../world/mala.js';
import { criarBotijoes } from '../world/botijao.js';
import { criarCadeiraPlastico } from '../world/moveis.js';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });

// --- fogo de verdade (a chama de shader do barril do jogo) ---------------------------------------------
// Barril de 200 litros com fogo e a luz dele. A chama anima pelo uniforme de tempo do fogo.js, que o
// atualizar de enfeitarBase acerta a cada quadro.
export function barrilComFogo(scene, x, z, forca = 20) {
  const { tambor, chama } = criarFogo();
  tambor.position.set(x, 0, z);
  chama.position.x = x; chama.position.z = z;
  const luz = new THREE.PointLight(0xff7a2a, forca, 11, 2);
  luz.position.set(x, 1.5, z);
  scene.add(tambor, chama, luz);
  return { luz, chama };
}

// A chama da fogueira: a mesma do barril, maior, saindo das toras
export function chamaFogueira(scene, x, z, escala = 1.6) {
  const { chama } = criarFogo();
  chama.position.set(x, 0.06, z);
  chama.scale.setScalar(escala);
  scene.add(chama);
  return chama;
}

// --- lampiões de ferro presos na muralha ----------------------------------------------------------------
// Suporte, braço com mão-francesa e a lanterna (chapéu, quadro e vidro aceso). A luz que ele joga é pintada:
// uma mancha quente na parede e outra no chão (sem PointLight: dezoito luzes de verdade pesariam na placa
// integrada). Tudo instanciado: quatro desenhos para todos os lampiões. lista: [{ x, y, z, ry }] com o ponto
// na face da parede e ry virando o +z local para fora dela.
let manchaTex = null;
function lampioes(scene, lista, anima) {
  manchaTex ??= textura(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.45)'); g.addColorStop(0.65, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, { compartilhada: true });
  const caixa = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
  const chapeu = new THREE.ConeGeometry(0.17, 0.14, 4); chapeu.rotateY(Math.PI / 4); chapeu.translate(0, -0.03, 0.42);
  const ferro = mergeGeometries([
    caixa(0.16, 0.24, 0.03, 0, 0.02, 0.015),                    // chapa na parede
    caixa(0.04, 0.04, 0.44, 0, 0.12, 0.22),                     // braço
    caixa(0.03, 0.03, 0.3, 0, 0.0, 0.12, -0.75),                // mão-francesa
    caixa(0.02, 0.1, 0.02, 0, 0.07, 0.42),                      // gancho
    chapeu,
    caixa(0.2, 0.03, 0.2, 0, -0.37, 0.42),                      // fundo
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => caixa(0.022, 0.3, 0.022, a * 0.085, -0.22, 0.42 + b * 0.085)),
  ]);
  const vidro = caixa(0.15, 0.25, 0.15, 0, -0.22, 0.42);
  const parede = new THREE.PlaneGeometry(3.2, 3.0); parede.translate(0, -0.75, 0.035);
  const chao = new THREE.PlaneGeometry(3.4, 2.4); chao.rotateX(-Math.PI / 2); chao.translate(0, 0, 1.25);
  const matFerro = std(0x1e1f22, { metalness: 0.55, roughness: 0.55 });
  const matVidro = new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffb050, emissiveIntensity: 2.2 });
  const luzPintada = (opacidade) => new THREE.MeshBasicMaterial({ map: manchaTex, color: 0xff9038, transparent: true, opacity: opacidade, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const matParede = luzPintada(0.62), matChao = luzPintada(0.42);
  const n = lista.length;
  const im = [new THREE.InstancedMesh(ferro, matFerro, n), new THREE.InstancedMesh(vidro, matVidro, n), new THREE.InstancedMesh(parede, matParede, n), new THREE.InstancedMesh(chao, matChao, n)];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1), eixoY = new THREE.Vector3(0, 1, 0);
  lista.forEach(({ x, y, z, ry }, i) => {
    q.setFromAxisAngle(eixoY, ry);
    m.compose(new THREE.Vector3(x, y, z), q, um);
    im.slice(0, 3).forEach((k) => k.setMatrixAt(i, m));
    m.compose(new THREE.Vector3(x, 0.075, z), q, um);   // a mancha no chão fica no pé da parede
    im[3].setMatrixAt(i, m);
  });
  im.forEach((k) => { k.frustumCulled = false; k.castShadow = false; scene.add(k); });
  im[2].renderOrder = im[3].renderOrder = 1;
  anima.push((t) => {
    const f = 1 + Math.sin(t * 7.3) * 0.04 + Math.sin(t * 17.1) * 0.03;
    matVidro.emissiveIntensity = 2.2 * f;
    matParede.opacity = 0.62 * f;
    matChao.opacity = 0.42 * f;
  });
}

// escritos da base sempre num suporte: placa com fundo vira tábua aparafusada; sem fundo, lona, lençol ou papelão
const texto = (linhas, { fundo = null, ...o } = {}) => textoNaParede(linhas, { fundo, suporte: fundo ? 'tabua' : undefined, ...o });

// o que aparece na base em cada nível (a BaseScene avisa na primeira vez)
export const NIVEIS_BASE = [
  'Um acampamento improvisado dentro do forte',
  'Toldo na oficina, varais, horta nos pneus e mais uma maca na enfermaria',
  "Cozinha montada, horta e caixa-d'água",
  'Chegaram sobreviventes: tendas novas, lona no pátio e rádio na cúpula',
  'Passarela de vigia na muralha e mesa para todos',
  'Estufa na horta e varal de lâmpadas no pátio',
  'Bandeiras na muralha: o Rio é nosso de novo',
];

export function enfeitarBase(scene, nivel = 0) {
  const obst = [];
  const anima = [];
  const M = {
    pedra: std(0xf0ebe2, { map: texPedra().tc, normalMap: texPedra().tn, roughness: 0.92 }), pedraEscura: std(0xa49a8a, { map: texPedra().tc, normalMap: texPedra().tn, roughness: 0.95 }),
    caiado: std(0xe8e2d4, { roughness: 0.9 }), madeira: std(0x8a6a48, { map: madeiraTexture() }), madeiraEscura: std(0x5a4230, { map: madeiraTexture() }),
    metal: std(0x5a6068, { metalness: 0.6, roughness: 0.45 }), metalEscuro: std(0x2e3238, { metalness: 0.5, roughness: 0.5 }),
    lonaVerde: std(0x5a6a48, { side: THREE.DoubleSide, roughness: 1 }), lonaBranca: std(0xdcd6c6, { side: THREE.DoubleSide, roughness: 1 }),
    lonaAzul: std(0x3a5a7a, { side: THREE.DoubleSide, roughness: 1 }), saco: std(0xa8946a, { roughness: 1 }),
    terra: std(0x4a3626, { roughness: 1 }), folha: std(0x3a6a2a, { flatShading: true }), vermelho: std(0xb02a20),
    branco: std(0xeeeeea, { roughness: 0.7 }), lanterna: new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffb050, emissiveIntensity: 1.4 }),
    tela: new THREE.MeshStandardMaterial({ color: 0x0a1a10, emissive: 0x3aff8a, emissiveIntensity: 0.8 }),
  };
  const bloco = (w, h, d, mat, x, y, z, ry = 0, pai = scene) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (mat === M.pedra || mat === M.pedraEscura) uvEmMetros(geo, w, h, d, y - h / 2, x);   // pedra em escala real, barro no pé
    const b = new THREE.Mesh(geo, mat);
    b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true;
    pai.add(b);
    return b;
  };
  const cil = (rt, rb, h, mat, x, y, z, pai = scene, seg = 12) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; pai.add(c); return c;
  };
  const placa = (t, w, h, x, y, z, ry = 0) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 })); p.position.set(x, y, z); p.rotation.y = ry; scene.add(p); return p; };

  // --- o forte: muralha de pedra com ameias em volta, portão e a cúpula branca --------------------
  const muro = (x0, x1, z, giro = 0) => {
    const comp = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
    const g = new THREE.Group();
    bloco(comp, 3.2, 1.2, M.pedra, 0, 1.6, 0, 0, g);
    for (let x = -comp / 2 + 0.4; x < comp / 2; x += 1.2) bloco(0.7, 0.6, 1.2, M.pedra, x, 3.5, 0, 0, g);   // ameias
    bloco(comp, 0.25, 1.4, M.pedraEscura, 0, 0.12, 0, 0, g);   // rodapé
    g.position.set(giro ? z : cx, 0, giro ? cx : z);
    g.rotation.y = giro;
    scene.add(g);
    return g;
  };
  muro(-15, 15, -10.6);
  muro(-10.6, 7, -13, Math.PI / 2);     // laterais
  muro(-10.6, 7, 13, Math.PI / 2);
  // frente: muralha com o portão de saída para as missões (colunas de pedra, porta entreaberta, lanterna verde)
  muro(-13, -2.5, 7.6);
  muro(2.5, 13, 7.6);
  [-2.25, 2.25].forEach((x) => { bloco(1.1, 4.6, 1.5, M.pedra, x, 2.3, 7.6); bloco(1.3, 0.3, 1.7, M.pedraEscura, x, 4.7, 7.6); });
  bloco(5.6, 0.7, 1.4, M.pedra, 0, 4.95, 7.6);
  [-1, 1].forEach((l) => { const p = bloco(1.7, 3.4, 0.14, M.madeiraEscura, l * 0.95, 1.7, 7.55, l * 0.18); p.position.z -= 0.15; });
  for (let y = 0.6; y < 3.3; y += 0.9) bloco(3.6, 0.1, 0.2, M.metalEscuro, 0, y, 7.38);
  const luzPortao = new THREE.MeshBasicMaterial({ color: 0xb7ff3b });
  bloco(0.28, 0.28, 0.28, luzPortao, 0, 4.3, 6.85);
  const lampiao = new THREE.PointLight(0xffb468, 18, 11, 1.5);   // ilumina o portão por dentro (vem dos dois lampiões das colunas)
  lampiao.position.set(0, 3.4, 5.6);
  scene.add(lampiao);
  placa(texto(['MISSÕES', 'SAÍDA'], { fundo: '#1a1a1a', cor: '#b7ff3b', fonte: 'bold 70px sans-serif', w: 512, h: 220, giro: 0 }), 1.6, 0.68, 0, 3.75, 6.83, Math.PI);
  anima.push((t) => { luzPortao.color.setScalar(0.6 + Math.sin(t * 3) * 0.25).multiply(new THREE.Color(0xb7ff3b)); });

  // cúpula do forte (o observatório branco) ao fundo, à direita
  bloco(5, 4.5, 5, M.caiado, 9.5, 2.25, -13);
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(2.4, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.caiado);
  cupula.position.set(9.5, 4.5, -13); cupula.castShadow = true; scene.add(cupula);
  bloco(0.9, 2, 0.1, M.madeiraEscura, 9.5, 1, -10.45);   // porta
  // canhão antigo apontado para o mar, na muralha da esquerda
  const canhao = new THREE.Group();
  cil(0.22, 0.3, 2.4, M.metalEscuro, 0, 0, 0, canhao, 14).rotation.z = Math.PI / 2;
  [-0.5, 0.5].forEach((z) => cil(0.45, 0.45, 0.12, M.madeiraEscura, -0.4, -0.25, z, canhao).rotation.x = Math.PI / 2);
  canhao.position.set(-10.9, 0.72, 0.6);
  obst.push({ x: -10.9, z: 0.6, r: 1.1 });
  canhao.rotation.y = 0.2;
  scene.add(canhao);
  // lampiões na muralha, nas quatro faces de dentro, e dois nas colunas do portão
  const Y = 2.95;
  lampioes(scene, [
    ...[-11, -6.5, -2, 2.5, 7, 11.4].map((x) => ({ x, y: Y, z: -10, ry: 0 })),
    ...[-5, 0.2, 5.6].map((z) => ({ x: -12.4, y: Y, z, ry: Math.PI / 2 })),
    ...[-6, -1, 4].map((z) => ({ x: 12.4, y: Y, z, ry: -Math.PI / 2 })),
    ...[-9, -5.5, 5.5, 9].map((x) => ({ x, y: Y, z: 7, ry: Math.PI })),
    ...[-2.25, 2.25].map((x) => ({ x, y: 3.45, z: 6.85, ry: Math.PI })),
  ], anima);
  const luzDireita = new THREE.PointLight(0xffa860, 7, 8, 1.6);   // a muralha da direita fica de costas para a lua
  luzDireita.position.set(11.7, 2.6, -1);
  scene.add(luzDireita);
  if (nivel >= 1) {   // o forte assumido: a faixa na muralha
  placa(texto(['O FORTE', 'RESISTE'], { cor: '#b7ff3b', fonte: 'bold 80px sans-serif' }), 3.4, 1.3, -3.5, 1.9, -9.98);
  }
  placa(texto(['ÁGUA SÓ', 'FERVIDA'], { cor: '#e8e0c8', fonte: 'bold 60px sans-serif', giro: 0.03 }), 1.8, 0.7, -12.38, 1.8, 2.5, Math.PI / 2);

  // --- tenda de lona (cumeeira, duas águas, abertura na frente) -------------------------------------
  const tenda = (x, z, ry, mat, w = 3, d = 3.4, h = 2.3) => {
    const g = new THREE.Group();
    const lado = Math.hypot(w / 2, h);
    const ang = Math.atan2(h, w / 2);
    [-1, 1].forEach((l) => { const p = bloco(lado, 0.04, d, mat, l * w / 4, h / 2, 0, 0, g); p.rotation.z = -l * ang; });
    bloco(0.08, 0.08, d + 0.2, M.madeiraEscura, 0, h, 0, 0, g);
    [-d / 2, d / 2].forEach((zz) => bloco(0.07, h, 0.07, M.madeiraEscura, 0, h / 2, zz, 0, g));
    // parede de trás em triângulo
    const tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(w / 2, 0); tri.lineTo(0, h); tri.lineTo(-w / 2, 0);
    const fundo = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat); fundo.position.z = -d / 2; fundo.castShadow = true; g.add(fundo);
    g.position.set(x, 0, z); g.rotation.y = ry;
    scene.add(g);
    obst.push({ x, z, r: Math.max(w, d) * 0.45 });
    return g;
  };

  // --- comando do Marcos (esquerda): tenda verde, mesa de mapa, rádio, munição, bandeira ---------------
  tenda(-8.4, -5.2, 0.35, M.lonaVerde);
  const mapa = document.createElement('canvas'); mapa.width = 256; mapa.height = 160;
  { const g = mapa.getContext('2d'); g.fillStyle = '#d8ccaa'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#3a5a8a'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 120); g.bezierCurveTo(70, 90, 120, 140, 256, 100); g.stroke(); g.fillStyle = '#a02020'; [[60, 70], [140, 50], [200, 80], [110, 100]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }); g.strokeStyle = '#2a2a2a'; g.lineWidth = 2; g.strokeRect(4, 4, 248, 152); }
  const tMapa = new THREE.CanvasTexture(mapa); tMapa.colorSpace = THREE.SRGBColorSpace;
  bloco(1.8, 0.06, 1.1, M.madeira, -5.3, 0.88, -4.2, 0.3);
  [[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]].forEach(([a, b]) => bloco(0.06, 0.88, 0.06, M.madeiraEscura, -5.3 + a * Math.cos(0.3) + b * Math.sin(0.3), 0.44, -4.2 - a * Math.sin(0.3) + b * Math.cos(0.3)));
  const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshStandardMaterial({ map: tMapa, roughness: 0.9 })); pm.rotation.set(-Math.PI / 2, 0, 0.3); pm.position.set(-5.3, 0.915, -4.2); scene.add(pm);
  bloco(0.4, 0.25, 0.25, M.metalEscuro, -5.85, 1.04, -4.35, 0.3); bloco(0.16, 0.06, 0.01, M.tela, -5.85, 1.07, -4.22, 0.3); bloco(0.02, 0.45, 0.02, M.metal, -6.0, 1.3, -4.4);
  obst.push({ x: -5.3, z: -4.2, r: 1 });
  for (let i = 0; i < 4; i++) bloco(0.7, 0.32, 0.4, std(0x4a5a3a), -10.2 + (i % 2) * 0.75, 0.16 + Math.floor(i / 2) * 0.32, -2.4, 0.1);   // munição
  obst.push({ x: -9.8, z: -2.4, r: 0.8 });
  cil(0.04, 0.04, 4.5, M.metal, -11, 2.25, -1);
  const bandeira = bloco(1.2, 0.7, 0.02, std(0xb7ff3b, { side: THREE.DoubleSide }), -10.38, 4.1, -1);
  anima.push((t) => { bandeira.rotation.y = Math.sin(t * 2) * 0.25; });

  // --- enfermaria da Helena (direita): tenda branca com cruz, macas, soro, prateleira -------------------
  tenda(8.8, -4.8, -0.35, M.lonaBranca, 3.4, 3.8);
  const cruz = std(0xb02020);
  bloco(0.8, 0.22, 0.02, cruz, 8.2, 1.7, -2.95, -0.35); bloco(0.22, 0.8, 0.02, cruz, 8.2, 1.7, -2.95, -0.35);
  [[10.6, -1.2], [11.2, 0.6]].slice(0, nivel >= 1 ? 2 : 1).forEach(([x, z]) => {
    bloco(0.75, 0.1, 1.9, M.branco, x, 0.6, z, 0.1);
    [[-0.32, -0.85], [0.32, -0.85], [-0.32, 0.85], [0.32, 0.85]].forEach(([a, b]) => bloco(0.04, 0.6, 0.04, M.metal, x + a, 0.3, z + b));
    bloco(0.5, 0.14, 0.3, std(0xd8d2c8), x, 0.72, z - 0.7, 0.1);   // travesseiro
    obst.push({ x, z, r: 1 });
  });
  cil(0.02, 0.02, 1.8, M.metal, 9.9, 0.9, -1.8); bloco(0.14, 0.22, 0.05, new THREE.MeshStandardMaterial({ color: 0xc8e0e8, transparent: true, opacity: 0.7 }), 10.0, 1.65, -1.8);
  if (nivel >= 1) {   // prateleira de remédios
  bloco(0.4, 1.8, 1.4, M.metal, 11.8, 0.9, -3.5);
  for (let i = 0; i < 12; i++) bloco(0.12, 0.18, 0.12, std([0xe8e4dc, 0xd8a030, 0x3a8a4a, 0xa02020][i % 4]), 11.6, 0.35 + Math.floor(i / 4) * 0.55, -4 + (i % 4) * 0.32);
  obst.push({ x: 11.8, z: -3.5, r: 0.9 });

  }
  // --- oficina do Zeca (fundo, centro-direita): toldo, painel de ferramentas, morsa, sucata, placa ----
  if (nivel >= 1) {   // toldo da oficina
  [[1.6, -8.8], [5, -8.8], [1.6, -6.2], [5, -6.2]].forEach(([x, z]) => bloco(0.1, 2.6, 0.1, M.madeiraEscura, x, 1.3, z));
  const toldo = bloco(3.8, 0.05, 3, M.lonaAzul, 3.3, 2.65, -7.5); toldo.rotation.x = 0.12;
  }
  bloco(3.2, 1.6, 0.06, M.madeira, 3.3, 1.8, -8.85);   // painel
  const silh = (w, h, x, y) => bloco(w, h, 0.04, M.metalEscuro, x, y, -8.8);
  silh(1.1, 0.1, 2.6, 2.3); silh(0.12, 0.25, 2.3, 2.15); silh(0.9, 0.12, 3.9, 2.1); silh(0.1, 0.3, 4.1, 1.95);   // armas penduradas
  [[2.2, 1.5], [2.5, 1.45], [2.8, 1.5], [3.6, 1.45], [4.0, 1.5], [4.3, 1.4]].forEach(([x, y]) => silh(0.05, 0.3, x, y));   // ferramentas
  bloco(0.25, 0.2, 0.2, M.metal, 4.4, 1.1, -7);   // morsa
  bloco(0.5, 0.25, 0.25, M.vermelho, 2.3, 1.13, -6.8);   // caixa de ferramentas
  if (nivel >= 1) {   // sucata, placa e lâmpada da oficina
  for (let i = 0; i < 9; i++) { const s = bloco(0.3 + Math.random() * 0.5, 0.1 + Math.random() * 0.3, 0.3 + Math.random() * 0.4, [M.metal, M.metalEscuro, M.madeiraEscura][i % 3], 6.2 + (Math.random() - 0.5) * 1.2, 0.12 + Math.random() * 0.4, -7.6 + (Math.random() - 0.5) * 1); s.rotation.set(Math.random(), Math.random() * 3, Math.random()); }
  obst.push({ x: 6.2, z: -7.6, r: 0.9 });
  placa(texto(['OFICINA', 'DO ZECA'], { fundo: '#2a2a2a', cor: '#ffd23a', fonte: 'bold 70px sans-serif', w: 512, h: 220, giro: 0 }), 1.6, 0.68, 3.3, 3.05, -6.05);
  const lamp = bloco(0.18, 0.18, 0.18, M.lanterna, 3.3, 2.35, -7.4);
  anima.push((t) => { lamp.material.emissiveIntensity = 1.3 + Math.sin(t * 9) * 0.1; });

  }
  // --- cozinha da Dona Cida (perto da fogueira): tripé com panelão, mesa, latas, panelas, tambores ----
  [0, 2.1, 4.2].forEach((a) => { const p = bloco(0.06, 2, 0.06, M.metalEscuro, Math.cos(a) * 0.55, 0.95, -3.6 + Math.sin(a) * 0.55); p.rotation.set(Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28); });
  cil(0.38, 0.32, 0.4, M.metalEscuro, 0, 1.15, -3.6, scene, 14);
  bloco(0.02, 0.6, 0.02, M.metal, 0, 1.6, -3.6);
  if (nivel >= 2) {   // cozinha montada: mesa, latas, tambores, prateleira
  bloco(1.8, 0.07, 0.8, M.madeira, -3.6, 0.85, -3.6, -0.2);
  [[-0.8, -0.32], [0.8, -0.32], [-0.8, 0.32], [0.8, 0.32]].forEach(([a, b]) => bloco(0.06, 0.85, 0.06, M.madeiraEscura, -3.6 + a, 0.42, -3.6 + b, -0.2));
  [[-4.1, 0x3a8a2a], [-3.8, 0xd86a1e], [-3.4, 0xa02020], [-3.1, 0xe0c040]].forEach(([x, c], i) => bloco(0.16, 0.12, 0.16, std(c, { flatShading: true }), x, 0.95, -3.6 + (i % 2) * 0.15));
  obst.push({ x: -3.6, z: -3.6, r: 1 });
  [-1.4, -0.8].forEach((x) => cil(0.32, 0.32, 0.95, std(0x2a5a8a, { metalness: 0.3 }), x, 0.48, -6.6));
  obst.push({ x: -1.1, z: -6.6, r: 0.8 });
  bloco(1.4, 1.6, 0.4, M.madeira, -2.8, 0.8, -6.6);
  for (let i = 0; i < 10; i++) cil(0.07, 0.07, 0.14, std([0xc8a048, 0xa02020, 0x3a6a8a][i % 3], { metalness: 0.5 }), -3.35 + (i % 5) * 0.27, 0.65 + Math.floor(i / 5) * 0.6, -6.45);
  [-3.1, -2.8, -2.5].forEach((x, i) => cil(0.14 - i * 0.02, 0.12, 0.08, M.metalEscuro, x, 1.75, -6.38).rotation.x = Math.PI / 2);   // panelas penduradas
  obst.push({ x: -2.8, z: -6.6, r: 0.8 });

  }
  // --- vida do acampamento --------------------------------------------------------------------------
  // cadeiras em volta da fogueira
  [[1.4, -1.9], [-1.3, -5.3], [1.7, -5.3]].forEach(([x, z]) => {
    const ry = Math.atan2(-x, -3.6 - z);   // de frente para a fogueira
    const g = new THREE.Group();
    bloco(0.5, 0.05, 0.5, M.lonaAzul, 0, 0.45, 0, 0, g); bloco(0.5, 0.45, 0.05, M.lonaAzul, 0, 0.7, -0.24, 0, g);
    [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]].forEach(([a, b]) => bloco(0.03, 0.45, 0.03, M.metal, a, 0.22, b, 0, g));
    g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    obst.push({ x, z, r: 0.4 });
  });
  if (nivel >= 1) {   // varal
  // varal com roupas entre dois postes
  [[-11.6, 3.2], [-7.6, 4.6]].forEach(([x, z]) => bloco(0.08, 2.2, 0.08, M.madeiraEscura, x, 1.1, z));
  const corda = bloco(4.3, 0.01, 0.01, M.metalEscuro, -9.6, 2.05, 3.9); corda.rotation.y = -Math.atan2(1.4, 4);
  const roupas = [];
  [[-10.8, 0x8a3a3a], [-10, 0x3a5a8a], [-9.2, 0xd8d0b8], [-8.4, 0x4a6a3a]].forEach(([x, c], i) => { roupas.push(bloco(0.5, 0.6, 0.01, std(c, { side: THREE.DoubleSide }), x, 1.72, 3.2 + (x + 11.6) * 0.35, -Math.atan2(1.4, 4))); });
  anima.push((t) => roupas.forEach((r, i) => { r.rotation.x = Math.sin(t * 1.8 + i) * 0.12; }));
  }
  // caixa-d'água em pernas, painel solar, horta
  if (nivel >= 2) {   // caixa-d'água
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => bloco(0.1, 2.6, 0.1, M.madeiraEscura, -12 + a * 0.6, 1.3, -8 + b * 0.6));
  cil(0.85, 0.85, 1.2, std(0x2a4a7a), -12, 3.2, -8, scene, 16);
  obst.push({ x: -12, z: -8, r: 1 });
  }
  if (nivel >= 3) {   // painel solar
  const solar = bloco(1.8, 0.05, 1.1, new THREE.MeshStandardMaterial({ color: 0x1a2a4a, metalness: 0.7, roughness: 0.2 }), 12.2, 1.1, 2.4); solar.rotation.z = -0.5;
  bloco(0.06, 1, 0.06, M.metal, 12.2, 0.5, 2.4);
  }
  if (nivel >= 2) {   // horta
  for (let i = 0; i < 3; i++) {
    bloco(2.2, 0.35, 0.8, M.madeira, 6 + i * 2.4, 0.17, 4.9);
    bloco(2.05, 0.05, 0.65, M.terra, 6 + i * 2.4, 0.36, 4.9);
    for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14 + Math.random() * 0.06, 0), M.folha); f.position.set(5.2 + i * 2.4 + k * 0.4, 0.5, 4.9 + (Math.random() - 0.5) * 0.3); f.castShadow = true; scene.add(f); }
    obst.push({ x: 6 + i * 2.4, z: 4.9, r: 0.7 });
  }
  placa(texto(['HORTA DA', 'DONA CIDA'], { fundo: '#e8e0c8', cor: '#3a5a2a', fonte: 'bold 60px sans-serif', w: 512, h: 220, giro: 0 }), 1, 0.45, 4.6, 0.75, 5.35);
  }
  if (nivel >= 2) {   // caminha do Caramelo
  // caminha do Caramelo, tigela
  bloco(0.9, 0.12, 0.7, std(0x8a5a3a), 2.4, 0.06, 4.9); bloco(0.8, 0.08, 0.6, std(0xc8a080), 2.4, 0.15, 4.9);
  cil(0.15, 0.12, 0.07, std(0x3a6aa0), 3.1, 0.04, 4.6);
  }
  if (nivel >= 3) {   // bandeirinhas: o acampamento já tem festa
  // bandeirinhas sobre o pátio
  [-10, 10].forEach((x) => bloco(0.1, 4.3, 0.1, M.madeiraEscura, x, 2.15, 1.2));
  const cores = [0xb7ff3b, 0xff5a7a, 0xffd23a, 0x3ab0ff, 0xff8a2a];
  for (let i = 0; i < 26; i++) {
    const u = i / 25, x = -10 + u * 20, y = 4.2 - Math.sin(u * Math.PI) * 0.7;
    const b = bloco(0.28, 0.34, 0.01, std(cores[i % 5], { side: THREE.DoubleSide }), x, y - 0.2, 1.2);
    b.rotation.z = Math.PI / 4;
    b.castShadow = false;
  }
  }
  // --- o que chega com os bairros retomados -----------------------------------------------------------
  if (nivel >= 3) {   // sobreviventes resgatados: duas tendas novas na frente, antena de rádio na cúpula
    tenda(-4.8, 5.6, Math.PI, M.lonaAzul, 2.4, 2.6, 1.9);
    tenda(-10.4, 5.6, Math.PI, M.lonaVerde, 2.4, 2.6, 1.9);
    cil(0.04, 0.06, 4, M.metal, 9.5, 8.6, -13);
    [7.2, 8.2].forEach((y, i) => bloco(1.2 - i * 0.4, 0.04, 0.04, M.metal, 9.5, y, -13));
    const ponta = bloco(0.12, 0.12, 0.12, new THREE.MeshBasicMaterial({ color: 0xff3a2a }), 9.5, 10.65, -13);
    anima.push((t) => { ponta.visible = Math.sin(t * 2.4) > 0; });
  }
  if (nivel >= 4) {   // passarela de vigia na muralha da esquerda, com escada e holofote; mesa comprida para todos
    bloco(0.9, 0.1, 11, M.madeira, -11.9, 2.5, -0.5);
    [-5.5, -3, 2, 4.6].forEach((z) => { bloco(0.1, 2.5, 0.1, M.madeiraEscura, -11.5, 1.25, z); obst.push({ x: -11.5, z, r: 0.15 }); });
    for (let y = 0.3; y < 2.5; y += 0.35) bloco(0.06, 0.05, 0.5, M.madeiraEscura, -11.2, y, -5.9);
    [-0.25, 0.25].forEach((dz) => { const t = bloco(0.06, 2.6, 0.06, M.madeiraEscura, -11.2, 1.25, -5.9 + dz); t.rotation.z = 0.08; });
    bloco(0.5, 0.35, 0.45, M.metalEscuro, -11.9, 2.8, 3.8);
    bloco(0.4, 0.3, 0.02, new THREE.MeshBasicMaterial({ color: 0xfff2d0 }), -11.64, 2.82, 3.8, Math.PI / 2);
    const holofote = new THREE.PointLight(0xfff0d0, 10, 14, 1.6);
    holofote.position.set(-11, 3.1, 3.4);
    scene.add(holofote);
    bloco(2.8, 0.08, 0.9, M.madeira, -5.6, 0.8, 0.9);
    [[-1.3, -0.35], [1.3, -0.35], [-1.3, 0.35], [1.3, 0.35]].forEach(([a, b]) => bloco(0.07, 0.8, 0.07, M.madeiraEscura, -5.6 + a, 0.4, 0.9 + b));
    [-0.75, 0.75].forEach((dz) => bloco(2.6, 0.06, 0.3, M.madeiraEscura, -5.6, 0.45, 0.9 + dz));
    for (let i = 0; i < 6; i++) cil(0.06, 0.05, 0.1, std([0xd8d0b8, 0x3a6a8a, 0xa02020][i % 3]), -6.6 + i * 0.4, 0.9, 0.9 + (i % 2 ? 0.2 : -0.2));
    obst.push({ x: -5.6, z: 0.9, r: 1.5 });
  }
  if (nivel >= 5) {   // estufa sobre a horta e varal de lâmpadas atravessando o pátio
    const vidro = new THREE.MeshStandardMaterial({ color: 0xcfe8d8, transparent: true, opacity: 0.22, roughness: 0.15, side: THREE.DoubleSide, depthWrite: false });
    [[4.6, 4.2], [12.4, 4.2], [4.6, 5.6], [12.4, 5.6]].forEach(([x, z]) => bloco(0.06, 2, 0.06, M.metal, x, 1, z));
    [4.2, 5.6].forEach((z) => bloco(7.8, 0.05, 0.05, M.metal, 8.5, 2, z));
    const teto = bloco(7.8, 0.02, 1.6, vidro, 8.5, 2.05, 4.9); teto.castShadow = false;
    const fundoE = bloco(7.8, 2, 0.02, vidro, 8.5, 1, 4.2); fundoE.castShadow = false;
    const lampadas = new THREE.MeshBasicMaterial({ color: 0xffd890 });
    for (let i = 0; i <= 30; i++) {
      const u = i / 30, x = -10 + u * 20, y = 3.7 - Math.sin(u * Math.PI) * 0.6;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), lampadas);
      b.position.set(x, y, -0.9); scene.add(b);
    }
    [-10, 10].forEach((x) => bloco(0.1, 3.9, 0.1, M.madeiraEscura, x, 1.95, -0.9));
    const quente = new THREE.PointLight(0xffc880, 9, 16, 1.6);
    quente.position.set(0, 3.4, -0.9);
    scene.add(quente);
  }
  if (nivel >= 6) {   // o Rio quase todo de volta: bandeiras verdes nas ameias e o mural grande
    for (let x = -12.4; x <= 12.4; x += 6.2) {
      cil(0.03, 0.03, 2, M.metal, x, 4.6, -10.6);
      const b = bloco(0.9, 0.5, 0.02, std(0xb7ff3b, { side: THREE.DoubleSide }), x + 0.47, 5.3, -10.6);
      anima.push((t) => { b.rotation.y = Math.sin(t * 2.2 + x) * 0.3; });
    }
    placa(texto(['O RIO', 'É NOSSO DE NOVO'], { cor: '#e8e0c8', fonte: 'bold 70px sans-serif', w: 768, h: 256, suporte: 'lona' }), 3.6, 1.3, 10, 1.5, -9.98);
  }
  acampamento(scene, nivel, obst, anima, M);
  andaime(scene, M, -10.4, -7.0);   // passarela para vigiar por cima das ameias, entre dois lampiões
  obst.push({ x: -8.7, z: -9.4, r: 1.0 }, { x: -7.55, z: -8.6, r: 0.4 });
  anima.push((t) => { TEMPO_FOGO.value = t; });   // chamas de shader (fogueira e barris)
  return { obstaculos: obst, atualizar: (t) => anima.forEach((f) => f(t)) };
}

// --- acampamento: o pátio ocupado por quem mora no forte ----------------------------------------------
// Lona esticada da muralha com colchões embaixo, caixotes de feira, caixas-d'água de fibra, sacos de areia
// junto da muralha, horta em pneus, um segundo varal e, com os sobreviventes, uma lona solta no meio do pátio.
// Cresce por nível como o resto (NIVEIS_BASE). Devolve os círculos de colisão em obst.
const ACAMP = {};   // geometrias e materiais em cache: a base é montada de novo a cada visita

function texLona(cor, escura) {
  return textura(256, 256, (ctx, w, h) => {
    const r = rng(17);
    ctx.fillStyle = cor; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { ctx.fillStyle = `rgba(255,255,255,${0.04 + (y % 8 ? 0 : 0.03)})`; ctx.fillRect(0, y, w, 1); }   // trama
    for (let x = 0; x < w; x += 4) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 14; i++) {   // sol desbotando e sujeira
      const g = ctx.createRadialGradient(r() * w, r() * h, 0, r() * w, r() * h, 20 + r() * 60);
      g.addColorStop(0, i % 3 ? `rgba(255,255,255,${0.06 + r() * 0.06})` : `rgba(${escura},${0.18 + r() * 0.15})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2;   // vincos de dobra
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(r() * w, 0); ctx.lineTo(r() * w, h); ctx.stroke(); }
  }, { repetir: true, compartilhada: true });
}

function acampamento(scene, nivel, obst, anima, M) {
  const r = rng(4242);
  const caixa = (w, h, d, x, y, z, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
  const pousar = (k, x, z, giro = 0, pai = scene) => { k.position.set(x, 0, z); k.rotation.y = giro; k.castShadow = k.receiveShadow = true; pai.add(k); return k; };

  // materiais (em cache)
  ACAMP.lonaAzul ??= std(0xffffff, { map: texLona('#2f62a4', '20,30,40'), side: THREE.DoubleSide, roughness: 0.9 });
  ACAMP.lonaCinza ??= std(0xffffff, { map: texLona('#6a6e62', '30,30,24'), side: THREE.DoubleSide, roughness: 0.95 });
  ACAMP.caixote ??= std(0xc8a070, { map: madeiraTexture(), roughness: 0.9 });
  ACAMP.pneu ??= std(0x1e1e20, { roughness: 0.8 });
  ACAMP.terra ??= std(0x3a2a1c, { roughness: 1 });
  ACAMP.folha ??= std(0xffffff, { flatShading: true, roughness: 0.8 });
  ACAMP.fibra ??= std(0x2c6cb4, { roughness: 0.55 });
  ACAMP.corda ??= std(0xb8a888, { roughness: 1 });

  // --- caixote de feira (ripas com fresta), instanciado ---
  ACAMP.geoCaixote ??= (() => {
    const p = [];
    const W = 0.56, H = 0.31, D = 0.36;
    for (const z of [-1, 1]) for (const y of [0.06, 0.2]) p.push(caixa(W, 0.08, 0.015, 0, y, z * (D / 2 - 0.008)));   // ripas dos lados
    for (const x of [-1, 1]) p.push(caixa(0.018, H, D - 0.02, x * (W / 2 - 0.009), H / 2, 0));                         // cabeceiras
    for (const z of [-0.12, 0, 0.12]) p.push(caixa(W - 0.04, 0.012, 0.08, 0, 0.012, z));                               // fundo
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.push(caixa(0.03, H, 0.03, x * (W / 2 - 0.03), H / 2, z * (D / 2 - 0.025)));
    return mergeGeometries(p);
  })();
  const caixotes = [];   // [x, y, z, giro]
  const pilha = (x, z, n, giro = r() * 0.6 - 0.3) => {
    for (let i = 0; i < n; i++) caixotes.push([x + (r() - 0.5) * 0.06, i * 0.315, z + (r() - 0.5) * 0.06, giro + (r() - 0.5) * 0.15]);
    obst.push({ x, z, r: 0.42 });
  };

  // --- lona esticada: plano com barriga entre os apoios, bainha com cordas ---
  const lona = (w, d, mat, barriga = 0.22) => {
    const g = new THREE.PlaneGeometry(w, d, 10, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / (w / 2), v = p.getY(i) / (d / 2);
      p.setZ(i, -barriga * (1 - u * u) * (1 - v * v) + (r() - 0.5) * 0.03);   // cede no meio, rugas
    }
    g.computeVertexNormals();
    g.rotateX(-Math.PI / 2);   // deitada, com a barriga para baixo
    const k = new THREE.Mesh(g, mat);
    k.castShadow = k.receiveShadow = true;
    return k;
  };
  const paus = [], cordas = [];   // juntados numa malha cada, no fim
  // lanterna de acampamento em cima de um caixote, com a luz pintada no chão em volta (sem PointLight)
  ACAMP.geoLanterna ??= mergeGeometries([new THREE.CylinderGeometry(0.07, 0.08, 0.04, 10).translate(0, 0.02, 0), new THREE.CylinderGeometry(0.075, 0.075, 0.02, 10).translate(0, 0.2, 0), new THREE.TorusGeometry(0.06, 0.008, 4, 10).translate(0, 0.25, 0)]);
  ACAMP.vidroLanterna ??= new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xffc070, emissiveIntensity: 2.4 });
  const lanterna = (x, y, z, raio = 2.6) => {
    const corpo = new THREE.Mesh(ACAMP.geoLanterna, M.metalEscuro); corpo.position.set(x, y, z);
    const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), ACAMP.vidroLanterna); vidro.position.set(x, y + 0.11, z);
    const poca = new THREE.Mesh(new THREE.PlaneGeometry(raio, raio), new THREE.MeshBasicMaterial({ map: manchaTex, color: 0xff9a48, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    poca.rotation.x = -Math.PI / 2; poca.position.set(x, 0.08, z); poca.renderOrder = 1;
    scene.add(corpo, vidro, poca);
  };
  const poste = (x, z, h) => { paus.push(new THREE.CylinderGeometry(0.045, 0.05, h, 6).translate(x, h / 2, z)); obst.push({ x, z, r: 0.12 }); };
  const corda = (a, b) => {   // segmento de corda entre dois pontos
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    cordas.push(new THREE.CylinderGeometry(0.008, 0.008, d.length(), 4).applyQuaternion(q).translate(...va.addScaledVector(d, 0.5).toArray()));
  };

  // abrigo junto da muralha da frente, à esquerda do portão: a lona sai do alto da muralha e desce até dois paus
  {
    const x0 = -8.8, x1 = -6.2, zP = 7.0, zF = 4.95, yP = 2.35, yF = 1.65;
    const k = lona(x1 - x0, Math.hypot(zP - zF, yP - yF), ACAMP.lonaAzul);
    k.rotation.x = -Math.atan2(yP - yF, zP - zF);   // a ponta da muralha (+z) fica no alto
    k.position.set((x0 + x1) / 2, (yP + yF) / 2, (zP + zF) / 2);
    scene.add(k);
    [x0 + 0.1, x1 - 0.1].forEach((x) => { poste(x, zF, yF); corda([x, yF, zF], [x + (x < -7.5 ? -0.5 : 0.5), 0.02, zF - 0.9]); });
    pousar(criarColchao(0), -8.05, 6.1, Math.PI / 2 + 0.08);
    pousar(criarColchao(2), -6.95, 6.0, Math.PI / 2 - 0.1);
    pousar(criarMalas(2, r), -7.5, 5.25, 0);
    pilha(-6.0, 5.35, 2);
    lanterna(-6.0, 0.63, 5.35);
    obst.push({ x: -8.05, z: 6.0, r: 0.85 }, { x: -6.95, z: 6.0, r: 0.85 });
  }
  // muro de sacos de areia junto da muralha: na frente, à direita do portão, e na muralha da esquerda
  pousar(criarSacos(1), 4.9, 6.42, 0);
  [3.3, 4.3, 5.3, 6.3].forEach((x) => obst.push({ x, z: 6.45, r: 0.62 }));
  const sacoE = pousar(criarSacos(2), -11.75, 3.0, Math.PI / 2); sacoE.scale.x = 0.8;
  [1.8, 3.0, 4.2].forEach((z) => obst.push({ x: -11.7, z, r: 0.6 }));
  // caixas-d'água de fibra azul no chão (a de pernas vem com a cozinha montada)
  ACAMP.geoFibra ??= mergeGeometries([
    new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.53, 0.04], [0.64, 0.66], [0.69, 0.69], [0.69, 0.74], [0.62, 0.74]].map(([a, b]) => new THREE.Vector2(a, b)), 18),
    new THREE.LatheGeometry([[0.71, 0.71], [0.72, 0.76], [0.52, 0.83], [0.1, 0.87], [0, 0.875]].map(([a, b]) => new THREE.Vector2(a, b)), 18),
  ].map((g) => g.toNonIndexed()));
  const fibra = (x, z) => { pousar(new THREE.Mesh(ACAMP.geoFibra, ACAMP.fibra), x, z, r() * 6); obst.push({ x, z, r: 0.78 }); };
  fibra(-4.3, -7.35);
  if (nivel >= 2) fibra(11.3, 6.15);
  // caixotes pela base
  pilha(-1.6, -9.0, 3); pilha(-1.0, -9.2, 2); pilha(7.6, -9.0, 3); pilha(-2.95, 6.3, 2);
  if (nivel >= 4) { pilha(10.2, -9.2, 3); pilha(10.8, -9.0, 2); }

  // horta em pneus (com a cozinha montada ganha mais pneus)
  if (nivel >= 1) {
    ACAMP.geoPneu ??= new THREE.TorusGeometry(0.3, 0.11, 8, 18).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(0, 0.094, 0);
    ACAMP.geoTerraPneu ??= new THREE.CylinderGeometry(0.23, 0.23, 0.04, 12).translate(0, 0.16, 0);
    ACAMP.geoMuda ??= new THREE.IcosahedronGeometry(0.1, 0);
    const pneus = [[-8.4, 2.1], [-7.7, 2.3], [-8.1, 2.8]];
    if (nivel >= 2) pneus.push([-7.4, 2.95], [-8.8, 2.75], [-7.0, 2.2]);
    const n = pneus.length, mudas = n * 4;
    const iP = new THREE.InstancedMesh(ACAMP.geoPneu, ACAMP.pneu, n * 2), iT = new THREE.InstancedMesh(ACAMP.geoTerraPneu, ACAMP.terra, n), iF = new THREE.InstancedMesh(ACAMP.geoMuda, ACAMP.folha, mudas);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), c = new THREE.Color();
    const tintas = [0x1e1e20, 0x1e1e20, 0xd8d4c8, 0xd8a020, 0x3a7ac0];   // uns pintados, como em horta de quintal
    let kp = 0, kf = 0;
    pneus.forEach(([x, z], i) => {
      const dois = i % 3 === 0;   // um em cada três é pilha de dois pneus
      for (let k = 0; k < (dois ? 2 : 1); k++, kp++) {
        iP.setMatrixAt(kp, m.compose(new THREE.Vector3(x, k * 0.19, z), q.setFromEuler(e.set(0, r() * 6, 0)), s.set(1, 1, 1)));
        iP.setColorAt(kp, c.setHex(tintas[Math.floor(r() * tintas.length)]));
      }
      const topo = dois ? 0.19 : 0;
      iT.setMatrixAt(i, m.compose(new THREE.Vector3(x, topo, z), q.identity(), s.set(1, 1, 1)));
      for (let k = 0; k < 4; k++, kf++) {
        const a = k * 1.6 + r(), rr = k ? 0.13 : 0;
        iF.setMatrixAt(kf, m.compose(new THREE.Vector3(x + Math.cos(a) * rr, topo + 0.24 + r() * 0.06, z + Math.sin(a) * rr), q.setFromEuler(e.set(r(), r() * 6, r())), s.set(0.9 + r() * 0.6, 0.7 + r() * 0.9, 0.9 + r() * 0.6)));
        iF.setColorAt(kf, c.setHex([0x3a6a2a, 0x4a7a30, 0x2e5a26, 0x6a8a3a][Math.floor(r() * 4)]));
      }
    });
    iP.count = kp; iF.count = kf;
    [iP, iT, iF].forEach((k) => { k.castShadow = false; k.receiveShadow = true; scene.add(k); });
    obst.push({ x: -8.0, z: 2.5, r: nivel >= 2 ? 1.25 : 0.95 });
    // segundo varal, do outro lado do pátio
    [[3.4, 3.65], [8.8, 3.25]].forEach(([x, z]) => poste(x, z, 2.1));
    corda([3.4, 2.0, 3.65], [8.8, 2.0, 3.25]);
    const roupas = [];
    [[0x8a8aa0, 0.55, 0.7], [0xd8d0b8, 0.9, 0.5], [0xa04a3a, 0.45, 0.55], [0x3a5a4a, 0.6, 0.8], [0xe0c050, 0.4, 0.35], [0x4a4a6a, 0.8, 0.6]].forEach(([cor, w, h], i) => {
      const u = 0.12 + i * 0.15, x = 3.4 + u * 5.4, z = 3.65 - u * 0.4;
      const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.01).translate(0, -h / 2, 0), std(cor, { side: THREE.DoubleSide, roughness: 1 }));
      k.position.set(x, 2.0, z); k.rotation.y = -0.074;
      scene.add(k); roupas.push(k);
    });
    anima.push((t) => roupas.forEach((k, i) => { k.rotation.x = Math.sin(t * 1.6 + i * 0.9) * 0.1; }));
  }

  // lona solta no meio do pátio quando chegam os sobreviventes: quatro paus, colchão, cadeiras, caixote de mesa
  if (nivel >= 3) {
    const cx = 4.9, cz = 1.5, w = 3.0, d = 2.5;
    const k = lona(w, d, ACAMP.lonaCinza, 0.28);
    k.rotation.x = -0.12;   // cai para o lado do fogo, para a chuva escorrer
    k.position.set(cx, 2.0, cz);
    scene.add(k);
    [[-1, -1, 1.85], [1, -1, 1.85], [-1, 1, 2.15], [1, 1, 2.15]].forEach(([a, b, h]) => {
      const x = cx + a * (w / 2 - 0.05), z = cz + b * (d / 2 - 0.05);
      poste(x, z, h);
      corda([x, h, z], [x + a * 0.6, 0.02, z + b * 0.6]);
    });
    pousar(criarColchao(1), cx - 0.6, cz - 0.55, 0.1);
    pousar(criarCadeiraPlastico(0xf8d01c), cx + 0.7, cz + 0.6, 2.6);
    pousar(criarCadeiraPlastico(0xc22a22), cx - 0.2, cz + 0.75, 3.4);
    pilha(cx + 0.35, cz + 0.05, 2, 0.2);
    lanterna(cx + 0.35, 0.63, cz + 0.05, 3);
    pousar(criarBotijoes(1, r), cx + 1.15, cz - 0.7, 0);
    obst.push({ x: cx - 0.6, z: cz - 0.55, r: 0.95 }, { x: cx + 0.5, z: cz + 0.6, r: 0.6 });
  }

  const pm = new THREE.Mesh(mergeGeometries(paus), M.madeiraEscura); pm.castShadow = pm.receiveShadow = true;
  scene.add(pm, new THREE.Mesh(mergeGeometries(cordas), ACAMP.corda));
  // os caixotes, todos num desenho
  const iC = new THREE.InstancedMesh(ACAMP.geoCaixote, ACAMP.caixote, caixotes.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), um = new THREE.Vector3(1, 1, 1), eixo = new THREE.Vector3(0, 1, 0);
  caixotes.forEach(([x, y, z, g], i) => iC.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(eixo, g), um)));
  iC.castShadow = false; iC.receiveShadow = true;
  scene.add(iC);
}

// --- piso da laje: concreto gasto com juntas, trincas, caminhos de quem anda, fuligem, graxa e poças ------
// Um canvas só para a laje inteira (26 × 15 m, 64 px por metro), para os caminhos baterem com o lugar das
// estações; as poças ficam lisas no mapa de aspereza e pegam o brilho da lua e do fogo. Devolve o material da
// laje (caixa de 26 × 15 m centrada em z = -1: a face de cima tem u no sentido de x e v = 1 no fundo, -z).
let PISO = null;
export function pisoGasto({ x0 = -13, z0 = -8.5, w = 26, d = 15 } = {}) {
  const PX = 64, W = w * PX, H = d * PX;
  const P = (x, z) => [(x - x0) * PX, (z - z0) * PX];
  PISO ??= (() => {
    const r = rng(808);
    const cor = document.createElement('canvas'), asp = document.createElement('canvas');
    cor.width = asp.width = W; cor.height = asp.height = H;
    const g = cor.getContext('2d'), a = asp.getContext('2d');
    // concreto: tom de cada placa, grão
    g.fillStyle = '#82786a'; g.fillRect(0, 0, W, H);
    a.fillStyle = 'rgb(235,235,235)'; a.fillRect(0, 0, W, H);
    const placa = 2.5 * PX;
    for (let px = 0; px < W; px += placa) for (let py = 0; py < H; py += placa) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,240' : '40,34,28'},${0.03 + r() * 0.07})`; g.fillRect(px, py, placa, placa); }
    for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '60,52,42' : '200,190,170'},${0.1 + r() * 0.2})`; g.fillRect(r() * W, r() * H, 1 + r() * 2.5, 1 + r() * 2.5); }
    const mancha = (x, z, raio, rgba, n = 8, ctx = g) => {   // mancha irregular (várias manchas redondas moles)
      const [cx, cy] = P(x, z);
      for (let i = 0; i < n; i++) {
        const ox = cx + (r() - 0.5) * raio * PX, oy = cy + (r() - 0.5) * raio * PX, rr = raio * PX * (0.3 + r() * 0.5);
        const gr = ctx.createRadialGradient(ox, oy, 0, ox, oy, rr);
        gr.addColorStop(0, rgba); gr.addColorStop(1, rgba.replace(/[\d.]+\)$/, '0)'));
        ctx.fillStyle = gr; ctx.fillRect(ox - rr, oy - rr, rr * 2, rr * 2);
      }
    };
    // sujeira encostada na muralha e nas bordas da laje
    const borda = g.createLinearGradient(0, 0, 0, H);
    borda.addColorStop(0, 'rgba(60,46,32,0.45)'); borda.addColorStop(0.12, 'rgba(60,46,32,0)'); borda.addColorStop(0.9, 'rgba(60,46,32,0)'); borda.addColorStop(1, 'rgba(60,46,32,0.4)');
    g.fillStyle = borda; g.fillRect(0, 0, W, H);
    for (const lado of [0, 1]) { const b = g.createLinearGradient(lado ? W : 0, 0, lado ? W - 2 * PX : 2 * PX, 0); b.addColorStop(0, 'rgba(60,46,32,0.4)'); b.addColorStop(1, 'rgba(60,46,32,0)'); g.fillStyle = b; g.fillRect(0, 0, W, H); }
    // caminhos batidos: do portão à fogueira e da fogueira a cada estação e aos abrigos (terra trazida nas botas)
    const caminho = (pts, larg = 1.1) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [xa, za] = pts[i], [xb, zb] = pts[i + 1], passos = Math.ceil(Math.hypot(xb - xa, zb - za) * 5);
        for (let k = 0; k <= passos; k++) {
          const u = k / passos;
          mancha(xa + (xb - xa) * u + (r() - 0.5) * 0.3, za + (zb - za) * u + (r() - 0.5) * 0.3, larg, `rgba(78,58,38,${0.1 + r() * 0.08})`, 2);
          mancha(xa + (xb - xa) * u, za + (zb - za) * u, larg * 0.5, 'rgba(0,0,0,0.12)', 1, a);   // gasto: mais liso
        }
      }
    };
    caminho([[0, 6.4], [0.3, 3], [0, -1.8]], 1.4);
    caminho([[0, -1.8], [2.2, -3.4], [3.3, -5.4]]);
    caminho([[0.6, -2], [4.5, -2.4], [7.2, -3.2]]);
    caminho([[-0.6, -2], [-4.2, -2.6], [-6.6, -3.3]]);
    caminho([[0, 1.5], [-3.6, 3.4], [-7.4, 4.7]], 0.9);
    caminho([[0.4, 2], [3.4, 1.2]], 0.9);
    caminho([[-2.4, -2.2], [-1.6, -0.6], [0, 0.2]], 0.8);
    // fuligem em volta da fogueira e dos barris, graxa na oficina e no gerador, água perto da cozinha
    mancha(0, -3.6, 2.4, 'rgba(26,20,16,0.28)', 12); mancha(0, -3.6, 1.4, 'rgba(14,10,8,0.4)', 8);
    [[-5.6, -6], [7, -6]].forEach(([x, z]) => mancha(x, z, 1.2, 'rgba(20,16,12,0.3)', 6));
    mancha(3.6, -7.2, 1.6, 'rgba(16,14,12,0.35)', 10); mancha(0.6, -8.0, 1.0, 'rgba(16,14,12,0.4)', 6); mancha(6.2, -7.6, 1.2, 'rgba(40,30,22,0.3)', 6);
    mancha(-2.6, -6.2, 1.3, 'rgba(50,46,44,0.25)', 6); mancha(-4.3, -6.7, 1.0, 'rgba(50,46,44,0.3)', 5);
    for (let i = 0; i < 40; i++) mancha(-12 + r() * 24, -8 + r() * 14, 0.4 + r() * 1.2, `rgba(52,42,32,${0.08 + r() * 0.12})`, 4);   // encardido
    // juntas das placas, com quina lascada
    g.strokeStyle = 'rgba(30,24,18,0.55)'; g.lineWidth = 3;
    for (let px = placa; px < W; px += placa) { g.beginPath(); g.moveTo(px + (r() - 0.5) * 2, 0); g.lineTo(px, H); g.stroke(); }
    for (let py = placa; py < H; py += placa) { g.beginPath(); g.moveTo(0, py); g.lineTo(W, py + (r() - 0.5) * 2); g.stroke(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(40,32,24,0.5)'; const px = Math.round(r() * w / 2.5) * placa, py = r() * H; g.beginPath(); g.ellipse(px, py, 3 + r() * 6, 4 + r() * 10, 0, 0, 7); g.fill(); }
    // trincas
    g.strokeStyle = 'rgba(24,20,16,0.6)'; g.lineWidth = 1.5;
    for (let i = 0; i < 26; i++) {
      let px = r() * W, py = r() * H; const ang0 = r() * 6.28;
      g.beginPath(); g.moveTo(px, py);
      for (let k = 0; k < 6 + r() * 8; k++) { const ang = ang0 + (r() - 0.5) * 1.4; px += Math.cos(ang) * (8 + r() * 18); py += Math.sin(ang) * (8 + r() * 18); g.lineTo(px, py); }
      g.stroke();
    }
    // poças: escuras, com o céu refletido, borda de barro; lisas no mapa de aspereza
    [[1.8, 4.3, 1.1], [-4.6, 3.2, 0.8], [-9.4, -0.6, 1.0], [9.6, 3.8, 0.7], [-1.4, -6.4, 0.8], [5.6, -1.4, 0.6]].forEach(([x, z, raio]) => {
      const [cx, cy] = P(x, z);
      const forma = (ctx, k, cs) => {
        ctx.fillStyle = cs; ctx.beginPath();
        for (let i = 0; i <= 24; i++) {
          const ang = (i / 24) * 6.28, rr = raio * PX * k * (0.75 + 0.35 * Math.sin(ang * 3 + x) * Math.cos(ang * 2 + z));
          ctx.lineTo(cx + Math.cos(ang) * rr * 1.3, cy + Math.sin(ang) * rr * 0.8);
        }
        ctx.fill();
      };
      forma(g, 1.3, 'rgba(70,52,34,0.4)');   // barro em volta
      forma(g, 1, 'rgba(64,72,92,0.62)');   // a água deixa ver o concreto e puxa o azul do céu
      forma(g, 0.55, 'rgba(120,134,160,0.28)');
      forma(a, 1.05, 'rgb(30,30,30)');
    });
    const tc = new THREE.CanvasTexture(cor); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 8;
    const ta = new THREE.CanvasTexture(asp);
    [tc, ta].forEach((t) => { t.userData.compartilhada = true; });
    return { tc, ta };
  })();
  return new THREE.MeshStandardMaterial({ map: PISO.tc, roughnessMap: PISO.ta, roughness: 1, metalness: 0 });
}

// --- pedra da muralha: fiadas de pedra com junta de argamassa, reboco que sobrou em placas, escorrido e barro ----
// Um ladrilho de 4 × 4 m (128 px por metro) que se repete; as caixas da muralha usam UV em metros (uvEmMetros), com
// o v contado do chão, para o barro ficar no pé e não nas ameias. Mapa de normal tirado da altura (junta funda,
// reboco saltado), que a luz rasante da lua e dos lampiões mostra.
const LADRILHO = 4;
let PEDRA = null;
function texPedra() {
  if (PEDRA) return PEDRA;
  const S = 512, r = rng(2024);
  const cor = document.createElement('canvas'), alt = document.createElement('canvas');
  cor.width = cor.height = alt.width = alt.height = S;
  const g = cor.getContext('2d'), a = alt.getContext('2d');
  g.fillStyle = '#6e675c'; g.fillRect(0, 0, S, S);   // argamassa
  a.fillStyle = '#383838'; a.fillRect(0, 0, S, S);
  // fiadas de pedra (dão a volta nas bordas do ladrilho)
  let y = 0;
  while (y < S) {
    const hf = Math.min(S - y, 44 + Math.floor(r() * 22));
    let x = -Math.floor(r() * 60);
    while (x < S) {
      const wb = 60 + Math.floor(r() * 80), tom = 132 + Math.floor(r() * 34), q = Math.floor(r() * 10);
      for (const dx of [0, S, -S]) {
        const bx = x + dx + 3, by = y + 3, bw = wb - 6, bh = hf - 6;
        g.fillStyle = `rgb(${tom + q},${tom - 4},${tom - 16 - q})`; g.beginPath(); g.roundRect(bx, by, bw, bh, 5); g.fill();
        g.fillStyle = 'rgba(30,24,18,0.25)'; g.fillRect(bx, by + bh - 4, bw, 4);   // sombra da aresta de baixo
        a.fillStyle = `rgb(${170 + q * 4},${170 + q * 4},${170 + q * 4})`; a.beginPath(); a.roundRect(bx, by, bw, bh, 8); a.fill();
      }
      x += wb;
    }
    y += hf;
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,34,28' : '220,212,196'},${0.08 + r() * 0.14})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); }
  // reboco caiado que ainda não caiu: placas irregulares com a borda lascada
  // contorno de mancha: harmônicos baixos (forma de mapa, não de estrela) e a borda picada miúda
  const contorno = (raio) => {
    const h = [r() * 6.3, r() * 6.3, r() * 6.3], k = [0.22 + r() * 0.12, 0.12 + r() * 0.08, 0.06];
    return Array.from({ length: 64 }, (_, i) => {
      const ang = (i / 64) * 6.283;
      return raio * (1 + k[0] * Math.sin(ang * 2 + h[0]) + k[1] * Math.sin(ang * 3 + h[1]) + k[2] * Math.sin(ang * 5 + h[2]) + (r() - 0.5) * 0.08);
    });
  };
  const placa = (cx, cy, rs, ctx, fill) => {
    ctx.beginPath();
    rs.forEach((rr, i) => { const ang = (i / 64) * 6.283; ctx.lineTo(cx + Math.cos(ang) * rr * 1.5, cy + Math.sin(ang) * rr * 0.8); });
    ctx.fillStyle = fill; ctx.fill();
  };
  for (let i = 0; i < 3; i++) {
    const cx = r() * S, cy = 60 + r() * (S - 160), rs = contorno(34 + r() * 46), tom = 170 + Math.floor(r() * 14);
    for (const dx of [0, S, -S]) {
      placa(cx + dx, cy + 3, rs, g, 'rgba(26,22,18,0.32)');   // sombra da espessura do reboco
      placa(cx + dx, cy, rs, g, `rgb(${tom},${tom - 5},${tom - 16})`);
      placa(cx + dx, cy, rs, a, 'rgb(215,215,215)');
    }
  }
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(120,110,96,${r() * 0.12})`; g.fillRect(r() * S, r() * S, 2, 2); }
  // escorrido escuro descendo do alto e barro com limo no pé (v baixo = fundo do canvas)
  for (let i = 0; i < 22; i++) {
    const x = r() * S, w = 4 + r() * 18, h = 60 + r() * 220, y0 = S * 0.18 + r() * 30;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, `rgba(30,28,24,${0.2 + r() * 0.2})`); gr.addColorStop(1, 'rgba(30,28,24,0)');
    g.fillStyle = gr; g.fillRect(x, y0, w, h);
  }
  const pe = g.createLinearGradient(0, S, 0, S * 0.86);
  pe.addColorStop(0, 'rgba(48,52,30,0.65)'); pe.addColorStop(0.5, 'rgba(60,50,34,0.35)'); pe.addColorStop(1, 'rgba(60,50,34,0)');
  g.fillStyle = pe; g.fillRect(0, S * 0.86, S, S * 0.14);
  // normal a partir da altura
  const hd = a.getImageData(0, 0, S, S).data, n = a.createImageData(S, S), H = (x, y) => hd[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
    const dx = (H(xx + 1, yy) - H(xx - 1, yy)) * 3.2, dy = (H(xx, yy + 1) - H(xx, yy - 1)) * 3.2, l = Math.hypot(dx, dy, 1), i = (yy * S + xx) * 4;
    n.data[i] = (-dx / l * 0.5 + 0.5) * 255; n.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; n.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; n.data[i + 3] = 255;
  }
  a.putImageData(n, 0, 0);
  const tc = new THREE.CanvasTexture(cor), tn = new THREE.CanvasTexture(alt);
  tc.colorSpace = THREE.SRGBColorSpace;
  [tc, tn].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.userData.compartilhada = true; });
  PEDRA = { tc, tn };
  return PEDRA;
}

// UV de uma BoxGeometry em metros do ladrilho: faces ±x (u = z), ±y (u = x, v = z), ±z (u = x); v das faces de pé
// conta do chão (y0 = altura da base da caixa)
function uvEmMetros(geo, w, h, d, y0 = 0, ux = 0) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / 4), u = uv.getX(i), v = uv.getY(i);
    if (f === 2 || f === 3) uv.setXY(i, (ux + u * w) / LADRILHO, (v * d) / LADRILHO);
    else uv.setXY(i, ((f < 2 ? 0 : ux) + u * (f < 2 ? d : w)) / LADRILHO, (y0 + v * h) / LADRILHO);
  }
}

// --- andaime de tubo com passarela de tábua encostado na muralha do fundo, com escada ----------------------
function andaime(scene, M, x0 = -10.8, x1 = -5.4, zP = -10.0) {
  const tubo = [], tabua = [], zF = zP + 1.0, yD = 2.05;
  const t = (a, b, raio = 0.024) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va);
    tubo.push(new THREE.CylinderGeometry(raio, raio, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate(...va.addScaledVector(d, 0.5).toArray()));
  };
  const quadros = Math.round((x1 - x0) / 1.8);
  for (let i = 0; i <= quadros; i++) {
    const x = x0 + (i * (x1 - x0)) / quadros;
    for (const z of [zP + 0.12, zF]) { t([x, 0, z], [x, 3.25, z]); tabua.push(new THREE.BoxGeometry(0.2, 0.04, 0.2).translate(x, 0.02, z)); }   // montante e sapata
    t([x, yD - 0.05, zP + 0.12], [x, yD - 0.05, zF]);   // travessa da passarela
    t([x, 1.0, zP + 0.12], [x, 1.0, zF]);
    if (i < quadros) {   // diagonal de travamento na frente, alternando
      const xn = x0 + ((i + 1) * (x1 - x0)) / quadros;
      t(i % 2 ? [x, 0.2, zF] : [xn, 0.2, zF], i % 2 ? [xn, yD - 0.1, zF] : [x, yD - 0.1, zF]);
    }
  }
  for (const [y, z] of [[1.0, zF], [yD - 0.05, zF], [yD + 0.5, zF], [yD + 1.0, zF], [yD - 0.05, zP + 0.12]]) t([x0 - 0.15, y, z], [x1 + 0.15, y, z]);   // longarinas e guarda-corpo
  for (let k = 0; k < 4; k++) tabua.push(new THREE.BoxGeometry(x1 - x0 + 0.3, 0.045, 0.21).translate((x0 + x1) / 2 + (k % 2) * 0.06, yD + 0.02, zP + 0.25 + k * 0.23));   // pranchas
  tabua.push(new THREE.BoxGeometry(x1 - x0 + 0.3, 0.15, 0.025).translate((x0 + x1) / 2, yD + 0.1, zF + 0.03));   // rodapé
  // escada de mão encostada na frente, perto da ponta, passando o guarda-corpo
  const xe = x1 - 0.55, inclina = 0.55, topo = yD + 1.15;
  for (const dx of [-0.2, 0.2]) t([xe + dx, 0, zF + inclina], [xe + dx, topo, zF + 0.05], 0.022);
  for (let y = 0.3; y < topo - 0.2; y += 0.3) { const z = zF + 0.05 + inclina * (1 - y / topo); t([xe - 0.2, y, z], [xe + 0.2, y, z], 0.016); }
  const mt = new THREE.Mesh(mergeGeometries(tubo), std(0x8c939a, { metalness: 0.6, roughness: 0.45 }));
  const mb = new THREE.Mesh(mergeGeometries(tabua), M.madeira);
  [mt, mb].forEach((k) => { k.castShadow = k.receiveShadow = true; scene.add(k); });
}

// --- Copacabana em ruínas lá fora: prédios de concreto de verdade (não só pintura) no lado da cidade ---------
// Caixas com a fachada em ladrilho de 12 × 12 m (janelas apagadas, umas com fogo baixo lá dentro, marcas de
// queimado) e o topo quebrado nas que desabaram. Tudo numa malha, sem sombra e sem cálculo de luz: o luar vem
// pintado em cada face pela cor de vértice (a face virada para a lua mais clara) e a neblina dá a distância. Com
// material de luz, as 8 luzes da cena passavam em cada pixel dos prédios (~0,9 ms na Intel UHD).
let FACHADA = null;
export function cidadeEmRuinas(scene, { seed = 77, faixas = [[-0.16, 0.36]], n = 24, luz = [0.5, 0.42, -0.76] } = {}) {
  FACHADA ??= (() => {
    const S = 256, r = rng(55), c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.fillStyle = '#5c5c64'; g.fillRect(0, 0, S, S);
    const andar = S / 4, col = S / 5;
    for (let f = 0; f < 4; f++) {
      g.fillStyle = '#6c6c74'; g.fillRect(0, f * andar + andar - 7, S, 7);   // laje de cada andar
      for (let k = 0; k < 5; k++) {
        const x = k * col + 8, y = f * andar + 12, w = col - 16, h = andar - 26, s = r();
        g.fillStyle = s < 0.3 ? '#08080c' : '#1e2028'; g.fillRect(x, y, w, h);   // vidro quebrado (buraco) ou janela fechada
        if (s < 0.035) { g.fillStyle = `rgb(255,${130 + Math.floor(r() * 60)},50)`; g.fillRect(x + 3, y + h * 0.45, w - 6, h * 0.55 - 3); }   // fogo baixo lá dentro
        if (s > 0.8 || s < 0.035) { g.fillStyle = 'rgba(8,8,8,0.75)'; g.beginPath(); g.ellipse(x + w / 2, y - 4, w * 0.8, 22, 0, 0, 7); g.fill(); }   // fuligem em cima da janela
      }
    }
    for (let i = 0; i < 6; i++) { const x = r() * S, gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(14,12,12,0)'); gr.addColorStop(1, 'rgba(14,12,12,0.55)'); g.fillStyle = gr; g.fillRect(x, 0, 18 + r() * 40, S); }   // queimado escorrendo
    for (let i = 0; i < 2000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '20,20,20' : '120,120,120'},${r() * 0.15})`; g.fillRect(r() * S, r() * S, 2, 2); }
    const tc = new THREE.CanvasTexture(c);
    tc.colorSpace = THREE.SRGBColorSpace;
    tc.wrapS = tc.wrapT = THREE.RepeatWrapping; tc.userData.compartilhada = true;
    return tc;
  })();
  const r = rng(seed), partes = [], L = new THREE.Vector3(...luz).normalize();
  const caixa = (w, h, d, x, y0, z, giro) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4); uv.setXY(i, uv.getX(i) * (f < 2 ? d : w) / 12, (f === 2 || f === 3) ? 0 : (y0 + uv.getY(i) * h) / 12); }
    geo.rotateY(giro).translate(x, y0 + h / 2, z);
    const nr = geo.attributes.normal, cor = new Float32Array(nr.count * 3), nv = new THREE.Vector3();
    for (let i = 0; i < nr.count; i++) {
      nv.fromBufferAttribute(nr, i);
      const b = nv.y > 0.5 ? 0.7 : 0.5 + 0.5 * Math.max(0, nv.dot(L));   // luar: face virada para a lua mais clara
      cor[i * 3] = b * 0.92; cor[i * 3 + 1] = b * 0.95; cor[i * 3 + 2] = b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    partes.push(geo);
  };
  for (let i = 0; i < n; i++) {
    const [a0, a1] = faixas[i % faixas.length];
    const u = a0 + r() * (a1 - a0), ang = u * Math.PI * 2, dist = 58 + r() * 44;
    const x = Math.sin(ang) * dist, z = Math.cos(ang) * dist, giro = ang + (r() - 0.5) * 0.3;
    const w = 10 + r() * 10, d = 9 + r() * 6, h = r() < 0.4 ? 5 + r() * 7 : 14 + r() * 18;
    caixa(w, h, d, x, 0, z, giro);
    // topo quebrado: pedaços de andar que sobraram, mais baixos para um lado
    const lado = r() < 0.5 ? -1 : 1;
    for (let k = 0; k < 2; k++) {
      const ww = w * (0.25 + r() * 0.3), hh = 3 + r() * 5;
      const ox = lado * (w / 2 - ww / 2) * (k ? 0.2 : 1);
      caixa(ww, hh, d * (0.5 + r() * 0.4), x + Math.cos(giro) * ox, h, z - Math.sin(giro) * ox, giro);
    }
  }
  const m = new THREE.Mesh(mergeGeometries(partes), new THREE.MeshBasicMaterial({ map: FACHADA, vertexColors: true }));
  m.castShadow = false; m.receiveShadow = false;
  scene.add(m);
  return m;
}
