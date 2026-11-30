// Encenação das cutscenes: dá a cada personagem uma pose (sentado num caixote ou banco, encostado numa pilastra
// ou pilha de caixas, braços cruzados, mão na cintura, mão no bolso) com o apoio certo embaixo ou atrás dele,
// e enche o palco em volta e atrás dos personagens com objetos do lugar (o que aparece no fundo dos closes).
// Sorteio com semente pelo id da cena: a mesma cena monta sempre igual.
//   const poses = encenar(scene, 'base', personagens, 'caramelo_chegada')   → { zeca: 'sentado', ... }
import * as THREE from 'three';
import { madeiraTexture, concretoTexture } from '../world/textures.js';

const rng = (texto) => { let s = 7; for (const c of texto) s = (s * 31 + c.charCodeAt(0)) % 2147483647; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });

let M = null;
const mats = () => (M ??= {
  madeira: std(0x8a6a48, { map: madeiraTexture() }), madeiraEscura: std(0x5a4230, { map: madeiraTexture() }),
  metal: std(0x6a7078, { metalness: 0.6, roughness: 0.45 }), metalEscuro: std(0x2e3238, { metalness: 0.5, roughness: 0.5 }),
  branco: std(0xd8dce0, { roughness: 0.6 }), lona: std(0x5a6248, { roughness: 1, side: THREE.DoubleSide }),
  saco: std(0x8a7c5c, { roughness: 1 }), pedra: std(0x6a6670, { flatShading: true, map: concretoTexture(1, 1) }),
  tela: new THREE.MeshStandardMaterial({ color: 0x0a1a10, emissive: 0x3aff8a, emissiveIntensity: 0.9 }),
  telaAzul: new THREE.MeshStandardMaterial({ color: 0x0a1020, emissive: 0x4a8aff, emissiveIntensity: 0.8 }),
  vidroVerde: new THREE.MeshStandardMaterial({ color: 0x3a8a4a, emissive: 0x1a5a2a, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }),
  vidroAmbar: new THREE.MeshStandardMaterial({ color: 0x8a5a1a, emissive: 0x5a3a0a, emissiveIntensity: 0.5, transparent: true, opacity: 0.8 }),
  lampada: new THREE.MeshStandardMaterial({ color: 0xfff0d0, emissive: 0xffd8a0, emissiveIntensity: 1.6 }),
  vermelho: std(0x8a2a24), papel: std(0xe8e4d8, { roughness: 1, side: THREE.DoubleSide }), flor: std(0xd8a030),
  pano: [std(0x8a3a3a, { side: THREE.DoubleSide }), std(0x3a5a8a, { side: THREE.DoubleSide }), std(0xd8d0b8, { side: THREE.DoubleSide })],
});

function bloco(g, w, h, d, mat, x, y, z, ry = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  b.position.set(x, y, z);
  b.rotation.y = ry;
  b.castShadow = b.receiveShadow = true;
  g.add(b);
  return b;
}

// --- objetos ------------------------------------------------------------------------------------------
const OBJ = {
  caixote(g) { const m = mats(); bloco(g, 0.6, 0.48, 0.5, m.madeira, 0, 0.24, 0); [-0.2, 0.2].forEach((x) => bloco(g, 0.06, 0.5, 0.52, m.madeiraEscura, x, 0.24, 0)); return 0.48; },
  pilhaCaixas(g) { const m = mats(); bloco(g, 0.8, 0.6, 0.6, m.madeira, 0, 0.3, 0); bloco(g, 0.7, 0.55, 0.55, m.madeiraEscura, 0.05, 0.88, 0.02, 0.2); bloco(g, 0.5, 0.45, 0.45, m.madeira, -0.05, 1.38, 0, -0.15); return 1.6; },
  barril(g) { const m = mats(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), m.metalEscuro); b.position.y = 0.45; b.castShadow = true; g.add(b); [0.2, 0.7].forEach((y) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 12), m.metal); a.position.y = y; g.add(a); }); },
  sacos(g) { const m = mats(); for (let i = 0; i < 6; i++) bloco(g, 0.6, 0.22, 0.32, m.saco, (i % 3) * 0.58 - 0.58, 0.11 + Math.floor(i / 3) * 0.22, Math.floor(i / 3) * 0.05, (i % 2) * 0.1); },
  lona(g) { const m = mats(); [-1, 1].forEach((l) => { const p = bloco(g, 1.6, 0.04, 1.9, m.lona, l * 0.62, 1.05, 0); p.rotation.z = l * 0.75; }); [-0.95, 0.95].forEach((z) => bloco(g, 0.05, 1.7, 0.05, m.madeiraEscura, 0, 0.85, z)); },
  radioMesa(g) { const m = mats(); bloco(g, 1.2, 0.05, 0.6, m.madeira, 0, 0.75, 0); [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]].forEach(([x, z]) => bloco(g, 0.05, 0.75, 0.05, m.madeiraEscura, x, 0.37, z)); bloco(g, 0.45, 0.28, 0.25, m.metalEscuro, -0.2, 0.92, 0); bloco(g, 0.18, 0.06, 0.02, m.tela, -0.2, 0.95, 0.13); bloco(g, 0.02, 0.5, 0.02, m.metal, -0.36, 1.3, 0); bloco(g, 0.25, 0.03, 0.18, m.papel, 0.3, 0.79, 0.05, 0.3); },
  varal(g) { const m = mats(); [-1.3, 1.3].forEach((x) => bloco(g, 0.05, 1.9, 0.05, m.madeiraEscura, x, 0.95, 0)); bloco(g, 2.6, 0.01, 0.01, m.metalEscuro, 0, 1.8, 0); [-0.8, -0.1, 0.6].forEach((x, i) => bloco(g, 0.45, 0.55, 0.01, m.pano[i % 3], x, 1.5, 0)); },
  bancada(g) {
    const m = mats();
    bloco(g, 1.8, 0.06, 0.7, m.branco, 0, 0.9, 0);
    bloco(g, 1.7, 0.85, 0.6, m.metal, 0, 0.43, -0.02);
    bloco(g, 0.5, 0.35, 0.04, m.metalEscuro, -0.45, 1.15, -0.2); bloco(g, 0.44, 0.28, 0.01, m.tela, -0.45, 1.15, -0.175);
    bloco(g, 0.06, 0.15, 0.06, m.metalEscuro, -0.45, 0.96, -0.2);
    [[0.3, 0.1], [0.45, -0.05], [0.6, 0.12], [0.15, -0.12]].forEach(([x, z], i) => bloco(g, 0.08, 0.18 + (i % 2) * 0.08, 0.08, i % 2 ? m.vidroAmbar : m.vidroVerde, x, 1.02 + (i % 2) * 0.04, z));
    bloco(g, 0.3, 0.02, 0.22, m.papel, 0.05, 0.94, 0.15, 0.2);
  },
  armario(g) { const m = mats(); bloco(g, 0.9, 2, 0.5, m.metal, 0, 1, 0); bloco(g, 0.02, 1.9, 0.02, m.metalEscuro, 0, 1, 0.26); [0.6, 1.4].forEach((y) => bloco(g, 0.12, 0.03, 0.03, m.metalEscuro, 0.12, y, 0.27)); bloco(g, 0.3, 0.3, 0.02, m.vermelho, -0.2, 1.6, 0.26); return 2; },
  cadeiraCaida(g) { const m = mats(); const c = new THREE.Group(); bloco(c, 0.45, 0.05, 0.45, m.metalEscuro, 0, 0.45, 0); bloco(c, 0.45, 0.5, 0.05, m.metalEscuro, 0, 0.72, -0.2); [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([x, z]) => bloco(c, 0.04, 0.45, 0.04, m.metal, x, 0.22, z)); c.rotation.z = Math.PI / 2; c.position.y = 0.23; g.add(c); },
  papeis(g) { const m = mats(); for (let i = 0; i < 7; i++) { const p = bloco(g, 0.21, 0.005, 0.29, m.papel, (Math.random() - 0.5) * 1.6, 0.01, (Math.random() - 0.5) * 1.2); p.rotation.y = Math.random() * 3; } },
  quadroBranco(g) {
    const m = mats();
    const c = document.createElement('canvas'); c.width = 256; c.height = 160;
    const x = c.getContext('2d'); x.fillStyle = '#e8eaec'; x.fillRect(0, 0, 256, 160); x.strokeStyle = '#2a3a8a'; x.lineWidth = 3;
    x.font = 'bold 20px sans-serif'; x.fillStyle = '#2a3a8a'; x.fillText('G-7  →  ?', 20, 40); x.fillText('ESTÁVEL? NÃO', 20, 120);
    x.beginPath(); x.moveTo(20, 70); x.bezierCurveTo(80, 40, 140, 100, 220, 60); x.stroke();
    x.strokeStyle = '#a02020'; x.beginPath(); x.arc(170, 115, 22, 0, 7); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    bloco(g, 1.6, 1, 0.04, new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }), 0, 1.5, 0);
    [-0.75, 0.75].forEach((xx) => bloco(g, 0.04, 1.6, 0.04, m.metal, xx, 0.8, -0.03));
  },
  lampadaPe(g) { const m = mats(); bloco(g, 0.3, 0.04, 0.3, m.metalEscuro, 0, 0.02, 0); bloco(g, 0.03, 1.6, 0.03, m.metalEscuro, 0, 0.8, 0); bloco(g, 0.26, 0.2, 0.26, m.lampada, 0, 1.65, 0); },
  banco(g) { const m = mats(); bloco(g, 1.6, 0.06, 0.4, m.madeira, 0, 0.46, 0); bloco(g, 1.6, 0.35, 0.05, m.madeira, 0, 0.75, -0.18); [-0.7, 0.7].forEach((x) => bloco(g, 0.06, 0.46, 0.4, m.metalEscuro, x, 0.23, 0)); return 0.49; },
  banquinho(g) { const m = mats(); bloco(g, 0.4, 0.05, 0.4, m.metalEscuro, 0, 0.5, 0); [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].forEach(([x, z]) => bloco(g, 0.04, 0.5, 0.04, m.metal, x, 0.25, z)); return 0.52; },
  pedraBaixa(g) { const m = mats(); const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), m.pedra); p.scale.set(1.3, 0.6, 1); p.position.y = 0.22; p.castShadow = true; g.add(p); return 0.47; },
  pedra(g) { const m = mats(); const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + Math.random() * 0.4, 0), m.pedra); p.scale.y = 0.7; p.position.y = 0.35; p.rotation.y = Math.random() * 3; p.castShadow = true; g.add(p); },
  pilastra(g) { const m = mats(); bloco(g, 0.55, 2.4, 0.55, m.branco, 0, 1.2, 0); bloco(g, 0.7, 0.15, 0.7, m.branco, 0, 2.45, 0); bloco(g, 0.7, 0.15, 0.7, m.branco, 0, 0.07, 0); return 2.4; },
  fotosQuadro(g) {
    const m = mats();
    bloco(g, 1.4, 1, 0.05, m.madeiraEscura, 0, 1.3, 0);
    for (let i = 0; i < 6; i++) bloco(g, 0.3, 0.38, 0.01, m.pano[(i + 2) % 3], -0.45 + (i % 3) * 0.45, 1.5 - Math.floor(i / 3) * 0.45, 0.03, (Math.random() - 0.5) * 0.2);
    [-0.6, 0.6].forEach((x) => bloco(g, 0.05, 0.8, 0.05, m.madeiraEscura, x, 0.4, 0));
  },
  coroaFlores(g) { const m = mats(); bloco(g, 0.05, 1.1, 0.05, m.madeiraEscura, -0.3, 0.55, 0); bloco(g, 0.05, 1.1, 0.05, m.madeiraEscura, 0.3, 0.55, 0); const a = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 6, 14), m.flor); a.position.y = 1.2; a.castShadow = true; g.add(a); bloco(g, 0.5, 0.12, 0.01, m.papel, 0, 0.95, 0.02); },
  holofote(g) { const m = mats(); [-0.25, 0.25].forEach((x) => bloco(g, 0.04, 1.4, 0.04, m.metalEscuro, x, 0.7, 0)); bloco(g, 0.5, 0.4, 0.3, m.metalEscuro, 0, 1.5, 0); bloco(g, 0.42, 0.32, 0.02, m.lampada, 0, 1.5, 0.16); },
  grade(g) { const m = mats(); bloco(g, 2.4, 0.06, 0.06, m.metal, 0, 1, 0); bloco(g, 2.4, 0.06, 0.06, m.metal, 0, 0.5, 0); for (let i = 0; i < 5; i++) bloco(g, 0.06, 1, 0.06, m.metal, -1.2 + i * 0.6, 0.5, 0, 0); },
};

const TEMAS = {
  laboratorio: ['bancada', 'armario', 'bancada', 'quadroBranco', 'cadeiraCaida', 'papeis', 'pilhaCaixas', 'lampadaPe', 'armario', 'bancada'],
  base: ['pilhaCaixas', 'barril', 'sacos', 'lona', 'radioMesa', 'varal', 'caixote', 'barril', 'pilhaCaixas', 'sacos'],
  cristo: ['pedra', 'pilhaCaixas', 'holofote', 'pedra', 'grade', 'barril', 'pedra', 'caixote'],
};
const SENTAR = { laboratorio: 'banquinho', base: 'caixote', memorial: 'banco', cristo: 'pedraBaixa', garagem: 'caixote' };
const ENCOSTAR = { laboratorio: 'armario', base: 'pilhaCaixas', memorial: 'pilastra', cristo: 'pilhaCaixas', garagem: 'pilhaCaixas' };

function colocar(scene, nome, x, z, ry) {
  const g = new THREE.Group();
  const altura = OBJ[nome](g);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  return altura;
}

export function encenar(scene, cenario, personagens, semente = 'cena') {
  const r = rng(semente + cenario);
  const ids = Object.keys(personagens);
  const poses = {};
  const ocupado = [];   // pontos (x, z, raio) que os objetos do fundo devem evitar
  let sentou = false, encostou = false;
  for (const id of ids) {
    const p = personagens[id];
    p.rotation.order = 'YXZ';
    const frente = new THREE.Vector3(Math.sin(p.rotation.y), 0, Math.cos(p.rotation.y));
    ocupado.push([p.position.x, p.position.z, 1.1]);
    const opcoes = id === 'rafael' ? ['pe', 'maosNoBolso'] : ['sentado', 'encostado', 'bracosCruzados', 'maosNaCintura', 'maosNoBolso', 'pe'];
    let pose = opcoes[Math.floor(r() * opcoes.length)];
    if ((pose === 'sentado' && sentou) || (pose === 'encostado' && encostou)) pose = 'bracosCruzados';
    if (pose === 'sentado' && SENTAR[cenario]) {
      sentou = true;
      const x = p.position.x - frente.x * 0.16, z = p.position.z - frente.z * 0.16;
      colocar(scene, SENTAR[cenario], x, z, p.rotation.y);
      ocupado.push([x, z, 1.2]);
    } else if (pose === 'encostado' && ENCOSTAR[cenario]) {
      encostou = true;
      const x = p.position.x - frente.x * 0.6, z = p.position.z - frente.z * 0.6;
      colocar(scene, ENCOSTAR[cenario], x, z, p.rotation.y);
      ocupado.push([x, z, 1.2]);
    } else if (pose === 'sentado' || pose === 'encostado') pose = 'bracosCruzados';
    poses[id] = pose;
  }
  // fundo: objetos do lugar atrás e dos lados (o lado da plateia, onde fica a câmera, fica livre). Cenário sem
  // tema (garagem, memorial e homenagem já vêm montados com os seus) não ganha nada sorteado
  const lista = TEMAS[cenario] ?? [];
  if (!lista.length) return poses;
  const cx = ids.length ? ids.reduce((s, id) => s + personagens[id].position.x, 0) / ids.length : 0;
  const cz = ids.length ? Math.min(...ids.map((id) => personagens[id].position.z)) : 0;
  let feitos = 0;
  for (let tent = 0; tent < 80 && feitos < 12; tent++) {
    const a = Math.PI + r() * Math.PI;                 // atrás (z negativo) e dos lados
    const dist = 3 + r() * 5;
    const x = cx + Math.cos(a) * dist * 1.4, z = cz - 1.2 + Math.sin(a) * dist * 0.8;
    if (z > cz + 0.6 && Math.abs(x - cx) < 5.5) continue;
    if (ocupado.some(([ox, oz, rr]) => Math.hypot(x - ox, z - oz) < rr + 0.7)) continue;
    const nome = lista[feitos % lista.length];
    colocar(scene, nome, x, z, Math.atan2(cx - x, cz + 3 - z) + (r() - 0.5) * 0.6);   // virado para o meio da cena
    ocupado.push([x, z, 1]);
    feitos++;
  }
  return poses;
}
