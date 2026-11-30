// Modelos das armas em primeira pessoa, todos em código: gambiarra, mas bem feita. Cada arma é improvisada ou
// gasta, como num Rio em colapso (fita isolante, abraçadeira, feixe de mola de carro, madeira lascada), só que com
// silhueta de verdade: perfis extrudados com chanfro, cantos arredondados, ranhuras, parafusos, miras de três
// pontos e guarda-mato curvo. O metal reflete uma noite de cidade (postes e lua), a madeira tem veio e o metal
// tem riscos que mudam o brilho. As mãos e as mangas seguram cada uma do seu jeito.
// Cada construtor devolve { g, boca, pente? }: boca = de onde sai o tiro; pente = peça que cai na recarga.
// Eixo: a arma aponta para -z; x à direita; y para cima. Medidas em metros (vistas de perto pela câmera).
// Os tamanhos e alturas batem com os pontos de encaixe dos acessórios (modelosAcessorios.js) e com a mira (Arma.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { madeiraTexture } from '../world/textures.js';

// --- reflexo: a noite da cidade num panorama pequeno (céu azul, horizonte, três postes quentes e a lua) -------
function ambienteNoturno() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const ceu = g.createLinearGradient(0, 0, 0, 128);
  ceu.addColorStop(0, '#24345a'); ceu.addColorStop(0.46, '#4a5a80'); ceu.addColorStop(0.54, '#1c1e24'); ceu.addColorStop(1, '#09090b');
  g.fillStyle = ceu; g.fillRect(0, 0, 256, 128);
  for (const [x, y, cor] of [[40, 60, '#ffb860'], [150, 58, '#ffc880'], [214, 62, '#ffd09a'], [100, 22, '#e8eeff']]) {
    const r = g.createRadialGradient(x, y, 0, x, y, 16);
    r.addColorStop(0, cor); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(x - 16, y - 16, 32, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// riscos no metal: o brilho muda onde a arma foi mais usada (mapa de aspereza)
function riscos() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    const v = 90 + Math.random() * 120;
    g.strokeStyle = `rgba(${v},${v},${v},0.5)`;
    g.lineWidth = Math.random() < 0.8 ? 0.6 : 1.4;
    const x = Math.random() * 128, y = Math.random() * 128, a = Math.random() * Math.PI;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 6);
  return t;
}
const ENV = ambienteNoturno();
const RISCO = riscos();
const VEIO = madeiraTexture();
VEIO.repeat.set(2.2, 2.2);

const metal = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.42, roughnessMap: RISCO, envMap: ENV, envMapIntensity: 1, ...o });
const fosco = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, envMap: ENV, envMapIntensity: 0.35, ...o });
const M = {
  pele: fosco(0xc99a72, { roughness: 0.7 }), luva: fosco(0x262626, { roughness: 0.9 }), manga: fosco(0x2d3748, { roughness: 1 }), punho: fosco(0x232a36, { roughness: 1 }),
  aco: metal(0x2b2d33), acoClaro: metal(0x8a8e96, { roughness: 0.32 }), oxidado: metal(0x6a4a34, { metalness: 0.45, roughness: 0.75 }),
  preto: metal(0x151619, { metalness: 0.5, roughness: 0.5 }), polimero: fosco(0x1a1b1e, { roughness: 0.6 }),
  madeira: fosco(0x7a4a24, { map: VEIO, roughness: 0.65 }), madeiraClara: fosco(0x9a6a38, { map: VEIO, roughness: 0.6 }),
  fita: fosco(0x161616, { roughness: 0.35 }), fitaCinza: fosco(0x86867e, { roughness: 0.55 }), elastico: fosco(0x8a2a1e, { roughness: 0.5 }),
  pano: fosco(0x4a5a3a, { roughness: 1 }), latao: metal(0xc8a048, { roughness: 0.3 }), vermelho: fosco(0x9a2a20),
  lamina: metal(0xa8aeb6, { metalness: 0.9, roughness: 0.22 }), vidro: metal(0x1e3640, { metalness: 0.4, roughness: 0.05, emissive: 0x081418 }),
  ponto: new THREE.MeshBasicMaterial({ color: 0x9aff6a }),
};

// --- peças -------------------------------------------------------------------------------------------
const GEO = new Map();
const geo = (k, f) => { if (!GEO.has(k)) GEO.set(k, f()); return GEO.get(k); };
const posicionar = (k, x, y, z) => { k.position.set(x, y, z); return k; };
// caixa de cantos arredondados (o raio vem de 25% do lado menor)
function rcaixa(w, h, d, m, x = 0, y = 0, z = 0, raio = null) {
  const r = raio ?? Math.min(w, h, d) * 0.25;
  return posicionar(new THREE.Mesh(geo(`rb${w}|${h}|${d}|${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r)), m), x, y, z);
}
// cilindro deitado ao longo de z
function cano(r, comp, m, x = 0, y = 0, z = 0, seg = 16, r2 = r) {
  const c = new THREE.Mesh(geo(`c${r}|${comp}|${seg}|${r2}`, () => new THREE.CylinderGeometry(r, r2, comp, seg)), m);
  c.rotation.x = Math.PI / 2;
  return posicionar(c, x, y, z);
}
// perfil lateral extrudado: pts [[z, y], ...] (ou [cz, cy, z, y] para uma curva), esp = largura em x
function perfil(pts, esp, m, x = 0, bisel = 0.003) {
  const s = new THREE.Shape();
  pts.forEach((p, i) => {
    if (i === 0) s.moveTo(p[0], p[1]);
    else if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]);
    else s.lineTo(p[0], p[1]);
  });
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, esp - bisel * 2), bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -Math.max(0.001, esp - bisel * 2) / 2);
  g.rotateY(-Math.PI / 2);   // o x do desenho vira o z da arma; a extrusão vira o x
  return posicionar(new THREE.Mesh(g, m), x, 0, 0);
}
// guarda-mato: meio anel por baixo do gatilho
function guarda(r, esp, m, x, y, z) {
  const t = new THREE.Mesh(geo(`gm${r}|${esp}`, () => new THREE.TorusGeometry(r, esp, 6, 14, Math.PI)), m);
  t.rotation.set(0, Math.PI / 2, Math.PI);
  return posicionar(t, x, y, z);
}
// volta de fita em torno de um cano
const fita = (r, z, m = M.fita, y = 0, larg = 0.025) => cano(r + 0.004, larg, m, 0, y, z, 14);
// tubo curvo (feixe de mola, corda): pontos [x, y, z]
function tubo(pontos, r, m, seg = 16) {
  const curva = new THREE.CatmullRomCurve3(pontos.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curva, seg, r, 6, false), m);
}
// mira de três pontos (dois atrás, um na frente)
function tresPontos(g, yTras, zTras, yFrente, zFrente) {
  [-0.007, 0.007].forEach((dx) => g.add(rcaixa(0.006, 0.011, 0.008, M.preto, dx, yTras, zTras, 0.0015), rcaixa(0.0025, 0.0025, 0.001, M.ponto, dx, yTras + 0.002, zTras + 0.0045, 0.0005)));
  g.add(rcaixa(0.005, 0.011, 0.007, M.preto, 0, yFrente, zFrente, 0.0015), rcaixa(0.0025, 0.0025, 0.001, M.ponto, 0, yFrente + 0.002, zFrente + 0.004, 0.0005));
}

// mão de luva sem dedo, com manga e punho dobrado, fechada na empunhadura
function mao(lado, x, y, z, giro = 0) {
  const g = new THREE.Group();
  g.add(cano(0.044, 0.3, M.manga, 0, 0, 0.2, 12, 0.05), cano(0.047, 0.035, M.punho, 0, 0, 0.065, 12));
  g.add(rcaixa(0.074, 0.062, 0.1, M.luva, 0, 0.004, 0, 0.014));
  for (let i = 0; i < 4; i++) {
    const dx = -lado * 0.028 + lado * i * 0.0187;
    g.add(rcaixa(0.017, 0.021, 0.03, M.luva, dx, -0.031, -0.04, 0.005), rcaixa(0.015, 0.016, 0.016, M.pele, dx, -0.038, -0.058, 0.004));
  }
  const dedao = rcaixa(0.022, 0.022, 0.05, M.luva, lado * 0.036, 0.026, -0.032, 0.006);
  dedao.rotation.y = -lado * 0.35;
  g.add(dedao, rcaixa(0.019, 0.018, 0.018, M.pele, lado * 0.046, 0.028, -0.06, 0.005));
  g.position.set(x, y, z);
  g.rotation.z = giro;
  g.userData.mao = true;   // a vitrine do portão esconde as mãos
  return g;
}

// --- besta: coronha de madeira, trilho de alumínio, arco de feixe de mola com polias e corda de aço -----------
function besta() {
  const g = new THREE.Group();
  g.add(perfil([[0.32, -0.078], [0.335, 0.024], [0.2, 0.03], [0.12, 0.014], [0.08, 0.022], [-0.34, 0.022], [-0.36, 0.0], [-0.34, -0.025], [0.0, -0.025], [0.09, -0.035], [0.2, -0.045], [0.3, -0.082]], 0.056, M.madeira));
  g.add(perfil([[0.035, -0.022], [0.088, -0.022], [0.128, -0.125], [0.09, -0.142], [0.05, -0.05]], 0.044, M.madeira));
  g.add(rcaixa(0.026, 0.012, 0.42, M.acoClaro, 0, 0.03, -0.13, 0.003));   // trilho do virote
  [0.06, -0.26].forEach((z) => g.add(rcaixa(0.064, 0.058, 0.03, M.fitaCinza, 0, 0.0, z, 0.008)));
  g.add(guarda(0.019, 0.0035, M.aco, 0, -0.026, 0.03), rcaixa(0.006, 0.024, 0.008, M.aco, 0, -0.034, 0.03, 0.002));
  // arco: o centro de aço e os dois braços de feixe de mola, curvos, com polia na ponta
  g.add(rcaixa(0.1, 0.05, 0.065, M.aco, 0, 0.02, -0.32, 0.008));
  [-1, 1].forEach((l) => {
    g.add(tubo([[l * 0.04, 0.02, -0.33], [l * 0.18, 0.024, -0.35], [l * 0.3, 0.03, -0.27]], 0.011, M.oxidado));
    const polia = new THREE.Mesh(geo('polia', () => new THREE.CylinderGeometry(0.019, 0.019, 0.014, 14)), M.acoClaro);
    g.add(posicionar(polia, l * 0.3, 0.03, -0.27));
    g.add(rcaixa(0.012, 0.03, 0.012, M.aco, l * 0.3, 0.03, -0.27, 0.003));
  });
  g.add(tubo([[-0.3, 0.036, -0.265], [-0.14, 0.04, -0.17], [0, 0.042, -0.06], [0.14, 0.04, -0.17], [0.3, 0.036, -0.265]], 0.0022, M.preto, 24));   // corda de aço
  g.add(rcaixa(0.03, 0.018, 0.03, M.aco, 0, 0.044, -0.055, 0.004));   // trava da corda
  const estribo = new THREE.Mesh(geo('estribo', () => new THREE.TorusGeometry(0.036, 0.005, 6, 14, Math.PI)), M.aco);
  estribo.rotation.z = Math.PI;   // um U pendurado na frente, onde entra o pé para armar
  g.add(posicionar(estribo, 0, -0.01, -0.37));
  g.add(rcaixa(0.004, 0.034, 0.004, M.aco, 0, 0.055, 0.05, 0.001), rcaixa(0.022, 0.004, 0.004, M.aco, 0, 0.072, 0.05, 0.001));   // mira de arame
  // o virote é um cilindro deitado: no espaço dele, o y é o comprimento (y negativo = ponta, para a frente)
  const virote = cano(0.008, 0.36, M.madeiraClara, 0, 0.045, -0.22, 8);
  virote.add(posicionar(new THREE.Mesh(geo('ponta', () => new THREE.CylinderGeometry(0.011, 0.0015, 0.05, 8)), M.acoClaro), 0, -0.2, 0));
  [-1, 1].forEach((l) => virote.add(rcaixa(0.002, 0.05, 0.02, M.vermelho, l * 0.008, 0.15, 0, 0.0008)));
  g.add(virote);
  g.userData.virote = virote;
  g.add(mao(1, 0, -0.07, 0.12), mao(-1, -0.03, -0.035, -0.2, 0.2));
  return { g, boca: new THREE.Vector3(0, 0.045, -0.46) };
}

// --- pistola: ferrolho com ranhuras e janela de ejeção, armação, cabo com fita, mira de três pontos ----------
function pistola() {
  const g = new THREE.Group();
  g.add(perfil([[0.03, 0.004], [0.03, 0.05], [0.022, 0.058], [-0.175, 0.058], [-0.19, 0.05], [-0.19, 0.004]], 0.042, M.preto));
  for (let i = 0; i < 6; i++) g.add(rcaixa(0.0445, 0.034, 0.0028, M.aco, 0, 0.034, 0.002 + i * 0.0045, 0.0008));   // ranhuras
  g.add(rcaixa(0.012, 0.009, 0.036, M.acoClaro, 0.014, 0.055, -0.06, 0.002));   // janela de ejeção (o cano aparece)
  g.add(cano(0.009, 0.012, M.aco, 0, 0.03, -0.193, 14));
  g.add(perfil([[0.03, 0.006], [-0.17, 0.006], [-0.17, -0.012], [-0.06, -0.016], [-0.02, -0.016], [0.03, -0.012]], 0.038, M.polimero));
  g.add(perfil([[0.005, -0.012], [0.045, -0.012], [0.072, -0.128], [0.028, -0.135], [0.0, -0.03]], 0.036, M.polimero));
  [-0.035, -0.07, -0.1].forEach((y, i) => { const f = rcaixa(0.04, 0.012, 0.05, i === 1 ? M.fitaCinza : M.fita, 0, y, 0.03 + (y + 0.035) * -0.3, 0.004); f.rotation.x = 0.22; g.add(f); });   // fita no cabo
  g.add(guarda(0.019, 0.0035, M.polimero, 0, -0.016, -0.038), rcaixa(0.005, 0.02, 0.007, M.aco, 0, -0.024, -0.034, 0.0015));
  g.add(rcaixa(0.01, 0.018, 0.012, M.aco, 0, 0.05, 0.034, 0.002));   // cão
  g.add(rcaixa(0.003, 0.006, 0.03, M.aco, -0.022, 0.016, -0.03, 0.001));   // retém do ferrolho
  tresPontos(g, 0.063, 0.02, 0.063, -0.175);
  const pente = rcaixa(0.03, 0.11, 0.045, M.aco, 0, -0.082, 0.032, 0.004);
  pente.rotation.x = 0.22;
  pente.add(rcaixa(0.034, 0.012, 0.05, M.polimero, 0, -0.056, 0, 0.003));   // base do pente
  g.add(pente);
  g.add(mao(1, 0, -0.08, 0.06), mao(-1, -0.035, -0.09, 0.04, -0.2));
  return { g, boca: new THREE.Vector3(0, 0.03, -0.21), pente };
}

// --- revólver: inox gasto, tambor com estrias e câmaras, cão, cabo de madeira com parafuso --------------
function revolver() {
  const g = new THREE.Group();
  g.add(cano(0.013, 0.16, M.acoClaro, 0, 0.03, -0.125, 16));
  g.add(rcaixa(0.012, 0.012, 0.16, M.acoClaro, 0, 0.045, -0.125, 0.003));   // nervura
  g.add(rcaixa(0.014, 0.013, 0.1, M.acoClaro, 0, 0.013, -0.11, 0.004));     // capa da vareta
  g.add(perfil([[0.03, -0.012], [0.03, 0.03], [0.02, 0.05], [-0.05, 0.05], [-0.05, 0.002], [-0.03, -0.012]], 0.036, M.acoClaro));
  const tambor = cano(0.03, 0.058, M.aco, 0, 0.02, -0.02, 18);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const estria = rcaixa(0.007, 0.04, 0.007, M.preto, Math.cos(a) * 0.028, 0, Math.sin(a) * 0.028, 0.002);
    tambor.add(estria);
    const camara = new THREE.Mesh(geo('camara', () => new THREE.CylinderGeometry(0.0065, 0.0065, 0.06, 8)), M.preto);
    tambor.add(posicionar(camara, Math.cos(a - Math.PI / 6) * 0.017, 0.0005, Math.sin(a - Math.PI / 6) * 0.017));
  }
  g.add(tambor);
  g.userData.tambor = tambor;
  const cao = rcaixa(0.008, 0.024, 0.016, M.aco, 0, 0.053, 0.03, 0.002);
  cao.rotation.x = -0.4;
  g.add(cao);
  g.add(perfil([[0.012, -0.012], [0.04, -0.012], [0.075, -0.115], [0.045, -0.126], [0.01, -0.04]], 0.034, M.madeira));
  [-1, 1].forEach((l) => g.add(posicionar(new THREE.Mesh(geo('parafuso', () => new THREE.CylinderGeometry(0.004, 0.004, 0.002, 10)), M.latao), l * 0.0175, -0.06, 0.04).rotateZ(Math.PI / 2)));
  g.add(guarda(0.017, 0.0032, M.acoClaro, 0, -0.012, -0.012), rcaixa(0.005, 0.02, 0.006, M.aco, 0, -0.02, -0.01, 0.0015));
  g.add(rcaixa(0.004, 0.012, 0.02, M.aco, 0, 0.058, -0.195, 0.001));   // massa de mira
  g.add(mao(1, 0, -0.07, 0.07), mao(-1, -0.035, -0.08, 0.05, -0.2));
  return { g, boca: new THREE.Vector3(0, 0.03, -0.21) };
}

// --- submetralhadora de garagem: tubo de cano de água, capa furada, pente embaixo, coronha de arame ----------
function submetralhadora() {
  const g = new THREE.Group();
  g.add(cano(0.027, 0.3, M.aco, 0, 0.02, -0.08, 18));
  g.add(cano(0.022, 0.1, M.preto, 0, 0.02, -0.27, 16));
  for (let i = 0; i < 6; i++) g.add(cano(0.0235, 0.006, M.aco, 0, 0.02, -0.31 + i * 0.016, 16));   // anéis de resfriamento
  g.add(cano(0.009, 0.03, M.aco, 0, 0.02, -0.335, 12));
  g.add(rcaixa(0.03, 0.012, 0.012, M.acoClaro, 0.032, 0.03, 0.0, 0.003), rcaixa(0.012, 0.012, 0.03, M.preto, 0.018, 0.034, -0.03, 0.003));   // alavanca de armar e janela
  g.add(rcaixa(0.036, 0.03, 0.045, M.aco, 0, -0.012, -0.07, 0.005));   // poço do pente
  const pente = rcaixa(0.028, 0.16, 0.034, M.preto, 0, -0.095, -0.07, 0.004);
  for (let i = 0; i < 3; i++) pente.add(rcaixa(0.03, 0.004, 0.036, M.aco, 0, 0.04 - i * 0.04, 0, 0.001));
  g.add(pente);
  g.add(perfil([[0.05, -0.005], [0.09, -0.005], [0.11, -0.11], [0.07, -0.115], [0.045, -0.02]], 0.034, M.fita));
  [-0.04, -0.08].forEach((y) => { const f = rcaixa(0.038, 0.012, 0.05, M.fitaCinza, 0, y, 0.075 + (y + 0.04) * -0.35, 0.004); f.rotation.x = 0.2; g.add(f); });
  g.add(guarda(0.018, 0.0035, M.aco, 0, -0.01, 0.035), rcaixa(0.005, 0.02, 0.007, M.aco, 0, -0.018, 0.04, 0.0015));
  [-1, 1].forEach((l) => g.add(cano(0.0035, 0.22, M.acoClaro, l * 0.022, 0.0, 0.17, 8)));   // coronha de arame
  g.add(rcaixa(0.06, 0.06, 0.01, M.acoClaro, 0, -0.01, 0.28, 0.004), rcaixa(0.064, 0.064, 0.012, M.fita, 0, -0.01, 0.288, 0.005));
  g.add(fita(0.027, 0.02, M.fitaCinza, 0.02, 0.05));
  g.add(rcaixa(0.006, 0.02, 0.006, M.aco, 0, 0.052, -0.3, 0.0015), rcaixa(0.016, 0.014, 0.006, M.aco, 0, 0.052, 0.04, 0.002));   // miras
  g.add(mao(1, 0, -0.07, 0.09), mao(-1, -0.02, -0.1, -0.07, 0.1));
  return { g, boca: new THREE.Vector3(0, 0.02, -0.35), pente };
}

// --- escopeta de cano serrado: dois canos com a boca escura, báscula de aço, telha e cabo de madeira serrado ---
function escopeta() {
  const g = new THREE.Group();
  [-1, 1].forEach((l) => {
    g.add(cano(0.018, 0.34, M.aco, l * 0.019, 0.02, -0.2, 18));
    g.add(cano(0.0125, 0.003, M.preto, l * 0.019, 0.02, -0.371, 14));   // boca escura do cano
  });
  g.add(rcaixa(0.012, 0.008, 0.32, M.aco, 0, 0.039, -0.2, 0.002));   // fita de mira entre os canos
  g.add(rcaixa(0.088, 0.042, 0.045, M.fitaCinza, 0, 0.02, -0.12, 0.01), rcaixa(0.088, 0.042, 0.03, M.fita, 0, 0.02, -0.28, 0.01));
  g.add(perfil([[0.08, -0.03], [0.08, 0.025], [0.06, 0.04], [-0.035, 0.04], [-0.035, -0.025], [0.0, -0.035]], 0.062, M.acoClaro));
  g.add(posicionar(new THREE.Mesh(geo('pino', () => new THREE.CylinderGeometry(0.008, 0.008, 0.066, 12)), M.aco), 0, -0.02, -0.03).rotateZ(Math.PI / 2));
  const chave = rcaixa(0.012, 0.008, 0.035, M.aco, 0.01, 0.044, 0.065, 0.002);
  chave.rotation.y = 0.4;
  g.add(chave);
  g.add(perfil([[-0.06, -0.005], [-0.06, 0.012], [-0.2, 0.012], [-0.22, 0.0], [-0.2, -0.03], [-0.07, -0.03]], 0.06, M.madeiraClara));
  g.add(perfil([[0.075, -0.03], [0.075, 0.022], [0.14, 0.0], [0.2, -0.06], [0.24, -0.12], [0.2, -0.15], [0.15, -0.1], [0.1, -0.06]], 0.05, M.madeira));
  [0.02, 0.035].forEach((z) => g.add(rcaixa(0.005, 0.02, 0.006, M.aco, 0, -0.04, z, 0.0015)));
  g.add(guarda(0.02, 0.0035, M.aco, 0, -0.032, 0.03));
  for (let i = 0; i < 4; i++) {   // cartuchos presos com elástico no cabo
    g.add(cano(0.009, 0.045, M.vermelho, -0.03, -0.035 - i * 0.004, 0.13 + i * 0.022, 10));
    g.add(cano(0.0095, 0.01, M.latao, -0.03, -0.035 - i * 0.004, 0.13 + i * 0.022 + 0.026, 10));
  }
  g.add(rcaixa(0.004, 0.03, 0.1, M.elastico, -0.04, -0.04, 0.16, 0.001));
  g.add(mao(1, 0, -0.09, 0.11), mao(-1, -0.03, -0.05, -0.12, 0.15));
  return { g, boca: new THREE.Vector3(0, 0.02, -0.38) };
}

// --- fuzil velho: caixa de aço, cano com tubo de gás e quebra-chama, guarda-mão de madeira, pente curvo -------
function fuzil() {
  const g = new THREE.Group();
  g.add(perfil([[0.1, -0.025], [0.1, 0.04], [0.08, 0.046], [-0.2, 0.046], [-0.2, -0.025]], 0.052, M.aco));
  g.add(rcaixa(0.006, 0.014, 0.05, M.preto, 0.026, 0.026, -0.02, 0.002), rcaixa(0.02, 0.01, 0.012, M.acoClaro, -0.034, 0.03, -0.1, 0.003));   // janela e alavanca
  g.add(cano(0.011, 0.4, M.preto, 0, 0.02, -0.39, 16), cano(0.007, 0.2, M.aco, 0, 0.032, -0.3, 10));
  g.add(rcaixa(0.02, 0.04, 0.022, M.aco, 0, 0.035, -0.44, 0.004));
  [-1, 1].forEach((l) => g.add(rcaixa(0.004, 0.022, 0.012, M.aco, l * 0.009, 0.064, -0.44, 0.001)));   // orelhas da massa
  g.add(rcaixa(0.004, 0.016, 0.006, M.aco, 0, 0.062, -0.44, 0.001));
  g.add(cano(0.016, 0.05, M.preto, 0, 0.02, -0.605, 12));
  for (let i = 0; i < 4; i++) g.add(rcaixa(0.034, 0.003, 0.03, M.aco, 0, 0.02 + (i - 1.5) * 0.008, -0.605, 0.001));
  g.add(perfil([[-0.19, -0.03], [-0.19, 0.03], [-0.42, 0.025], [-0.43, -0.02], [-0.4, -0.034]], 0.058, M.madeira));
  g.add(cano(0.031, 0.012, M.aco, 0, 0.0, -0.405, 14));
  const pente = perfil([[-0.03, -0.022], [-0.085, -0.022], [-0.11, -0.12, -0.105, -0.19], [-0.045, -0.2], [-0.06, -0.11, -0.03, -0.022]], 0.028, M.preto);
  g.add(pente);
  g.add(perfil([[0.06, -0.025], [0.1, -0.025], [0.125, -0.12], [0.085, -0.13], [0.055, -0.04]], 0.036, M.madeira));
  g.add(perfil([[0.1, -0.02], [0.1, 0.04], [0.37, 0.03], [0.38, 0.02], [0.38, -0.09], [0.36, -0.1], [0.2, -0.055]], 0.06, M.madeira));
  g.add(rcaixa(0.064, 0.13, 0.012, M.fita, 0, -0.03, 0.384, 0.005));   // soleira de borracha
  g.add(guarda(0.019, 0.0035, M.aco, 0, -0.025, 0.06), rcaixa(0.005, 0.02, 0.007, M.aco, 0, -0.033, 0.064, 0.0015));
  [-1, 1].forEach((l) => g.add(rcaixa(0.004, 0.018, 0.01, M.aco, l * 0.007, 0.058, 0.07, 0.001)));   // alça de mira
  g.add(rcaixa(0.004, 0.02, 0.5, M.pano, 0.035, -0.05, -0.02, 0.0015));
  g.add(rcaixa(0.064, 0.064, 0.03, M.fita, 0, 0.0, -0.2, 0.01));
  g.add(mao(1, 0, -0.08, 0.1), mao(-1, -0.02, -0.06, -0.3, 0.1));
  return { g, boca: new THREE.Vector3(0, 0.02, -0.62), pente };
}

// --- rifle de caça: coronha inteiriça de madeira clara, ferrolho com bola, luneta presa com abraçadeira -------
function rifle() {
  const g = new THREE.Group();
  g.add(perfil([[-0.4, -0.01], [-0.4, 0.015], [-0.05, 0.02], [0.05, 0.02], [0.09, 0.005], [0.2, 0.025], [0.36, 0.03], [0.4, 0.02], [0.4, -0.1], [0.37, -0.106],
    [0.22, -0.05], [0.15, -0.045], [0.13, -0.1], [0.09, -0.106], [0.07, -0.036], [-0.1, -0.036], [-0.38, -0.03]], 0.062, M.madeiraClara));
  g.add(rcaixa(0.066, 0.12, 0.012, M.fita, 0, -0.04, 0.406, 0.005));
  g.add(cano(0.019, 0.24, M.aco, 0, 0.03, -0.05, 18));
  g.add(cano(0.013, 0.5, M.aco, 0, 0.03, -0.42, 16, 0.009));
  const ferrolho = posicionar(new THREE.Mesh(geo('ferrolho', () => new THREE.CylinderGeometry(0.005, 0.005, 0.05, 8)), M.acoClaro), 0.038, 0.03, 0.05);
  ferrolho.rotation.z = Math.PI / 2;
  g.add(ferrolho);
  g.add(posicionar(new THREE.Mesh(geo('bola', () => new THREE.SphereGeometry(0.011, 12, 8)), M.acoClaro), 0.064, 0.03, 0.05));
  // luneta
  const luneta = cano(0.022, 0.28, M.preto, 0, 0.088, -0.06, 18);
  luneta.add(cano(0.031, 0.06, M.preto, 0, 0.15, 0, 18, 0.022), cano(0.027, 0.045, M.preto, 0, -0.13, 0, 18, 0.022));
  luneta.add(cano(0.028, 0.003, M.vidro, 0, 0.181, 0, 18), cano(0.024, 0.003, M.vidro, 0, -0.153, 0, 18));
  g.add(luneta);
  const torre = () => new THREE.Mesh(geo('torre', () => new THREE.CylinderGeometry(0.008, 0.008, 0.016, 12)), M.preto);
  const lado = posicionar(torre(), 0.027, 0.088, -0.06);
  lado.rotation.z = Math.PI / 2;
  g.add(posicionar(torre(), 0, 0.115, -0.06), lado);   // torres de ajuste
  [-0.12, 0.0].forEach((z) => { g.add(fita(0.022, z, M.fitaCinza, 0.088, 0.018), rcaixa(0.012, 0.04, 0.014, M.aco, 0, 0.058, z, 0.003)); });   // abraçadeiras e apoios
  g.add(guarda(0.019, 0.0035, M.aco, 0, -0.036, 0.1), rcaixa(0.005, 0.02, 0.007, M.aco, 0, -0.044, 0.104, 0.0015));
  g.add(rcaixa(0.004, 0.02, 0.6, M.pano, -0.04, -0.05, -0.05, 0.0015));
  g.add(mao(1, 0, -0.08, 0.12), mao(-1, -0.02, -0.06, -0.26, 0.1));
  return { g, boca: new THREE.Vector3(0, 0.025, -0.68) };
}

// --- facão: lâmina curva com o fio claro e o dorso gasto, cabo de madeira com rebites e fita ------------------
function facao() {
  const g = new THREE.Group();
  g.add(perfil([[0.0, -0.012], [-0.36, -0.012], [-0.44, 0.0], [-0.47, 0.03], [-0.45, 0.05], [-0.3, 0.042], [0.0, 0.03]], 0.006, M.lamina, 0, 0.001));
  g.add(perfil([[0.0, -0.012], [-0.36, -0.012], [-0.44, 0.0], [-0.44, 0.006], [-0.36, -0.006], [0.0, -0.006]], 0.0068, M.acoClaro, 0, 0.0005));   // o fio
  g.add(perfil([[-0.02, 0.026], [-0.3, 0.038], [-0.3, 0.043], [-0.02, 0.031]], 0.0066, M.oxidado, 0, 0.0005));   // dorso gasto
  g.add(perfil([[0.13, -0.012], [0.135, 0.022], [0.12, 0.03], [0.0, 0.026], [0.0, -0.014]], 0.026, M.madeira));
  [0.025, 0.06, 0.1].forEach((z) => [-1, 1].forEach((l) => g.add(posicionar(new THREE.Mesh(geo('rebite', () => new THREE.CylinderGeometry(0.0035, 0.0035, 0.002, 8)), M.latao), l * 0.0135, 0.006, z).rotateZ(Math.PI / 2))));
  [0.04, 0.08].forEach((z) => g.add(rcaixa(0.03, 0.04, 0.016, M.fita, 0, 0.006, z, 0.006)));
  g.add(rcaixa(0.012, 0.05, 0.01, M.aco, 0, 0.008, -0.004, 0.003));
  g.add(mao(1, 0, -0.005, 0.03));
  g.rotation.z = 0.25;
  return { g, boca: new THREE.Vector3(0, 0.02, -0.45) };
}

export const MODELOS = { besta, pistola, revolver, submetralhadora, escopeta, fuzil, rifle, facao };
