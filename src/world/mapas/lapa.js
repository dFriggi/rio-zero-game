// Fase 2 – Lapa depois do último carnaval: os Arcos atravessam o mapa (dá para passar por baixo, os pilares
// são cobertura), a escadaria de azulejos coloridos sobe na borda oeste, e dá para entrar no bar, na gafieira e
// no botequim. No meio da rua, um trio elétrico abandonado; no chão, confete, serpentina e máscaras.
// Luz: neon rosa e roxo dos bares, varais de lâmpadas e o branco frio dos Arcos.
// Estilo novo (detalhe): sobrados com fachada detalhada, calçada com mobiliário, placas das ruas de verdade e o
// anel de ruas em volta, parando na rua do meio e nos Arcos.
import * as THREE from 'three';
import { material } from '../texturasDetalhe.js';
import { criarMapa, std, textoNaParede, listras } from '../kitMapa.js';
import { placaRua, lixeira, orelhao, semaforo, faixaPedestre, bueiro, papeis } from '../ruaRio.js';
import { bairro, TEMAS } from '../bairro.js';
import { textura } from '../../scenes/palcos-visual.js';

// azulejos coloridos da escadaria (quadrados de cores diferentes com rejunte branco)
const azulejos = () => textura(256, 256, (ctx, w, h) => {
  const cores = ['#c0392b', '#e0b020', '#2a7a3a', '#2a5aa0', '#e8e4d8', '#d8641e', '#1a1a1a'];
  ctx.fillStyle = '#e8e4d8'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    ctx.fillStyle = cores[(x * 5 + y * 3 + ((x * y) % 4)) % cores.length];
    ctx.fillRect(x * 32 + 2, y * 32 + 2, 28, 28);
    if ((x + y) % 3 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(x * 32 + 16, y * 32 + 16, 7, 0, 7); ctx.fill(); }
  }
}, { repetir: true });

export function lapa(scene, half = 26) {
  const m = criarMapa(scene, half, { detalhe: true });
  m.estiloPredio = 'sobrado';   // sobrados ecléticos como os da Rua do Lavradio, em cores vivas
  const { bloco, solida, mats } = m;

  // chão: paralelepípedo nas calçadas, asfalto na rua que corre de norte a sul
  m.chao(material('paralelepipedo', { cor: 0x8a8278, repetir: [(half * 2 + 60) / 3, (half * 2 + 60) / 3], relevo: 1.6 }));
  m.chao(material('asfalto', { repetir: [2.2, 30], aspereza: 0.92, relevo: 1.4 }), { w: 10, d: half * 2 + 60, y: 0.01 });
  [-5.2, 5.2].forEach((x) => bloco(0.35, 0.16, half * 2, std({ color: 0x7a7670 }), x, 0.08, 0, false));

  // --- os Arcos: dois andares de arcos brancos atravessando o mapa no norte ------------------
  const branco = material('reboco', { cor: 0xf0ece2, repetir: [1.5, 2], relevo: 1.2 });
  const vao = 5.2, prof = 2.4;
  const arco = (larg, alt, livre, raio) => {
    // retângulo com um vão em arco recortado (dá para passar e atirar pelo vão)
    // contorno: pé esquerdo, sobe pelo vão, contorna o arco por cima, desce, pé direito e o topo
    const s = new THREE.Shape();
    s.moveTo(-larg / 2, 0); s.lineTo(-raio, 0); s.lineTo(-raio, livre);
    s.absarc(0, livre, raio, Math.PI, 0, true);
    s.lineTo(raio, 0); s.lineTo(larg / 2, 0); s.lineTo(larg / 2, alt); s.lineTo(-larg / 2, alt); s.lineTo(-larg / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: false, curveSegments: 10 });
    g.translate(0, 0, -prof / 2);
    return g;
  };
  const baixo = arco(vao, 10, 6, 1.75), cima = arco(vao, 6.5, 3.6, 1.2);
  const zA = -15;
  for (let x = -half - 12; x <= half + 12; x += vao) {
    m.add(new THREE.Mesh(baixo, branco)).position.set(x, 0, zA);
    m.add(new THREE.Mesh(cima, branco)).position.set(x, 10, zA);
    // pilar (colisão): o meio do arco é livre
    const px = x + vao / 2;
    if (Math.abs(px) < half + 1) m.caixas.push({ x0: px - 0.72, x1: px + 0.72, z0: zA - prof / 2, z1: zA + prof / 2 });
  }
  bloco(half * 2 + 30, 0.5, prof + 0.4, std({ color: 0xd8d4ca }), 0, 16.75, zA, false);   // passagem do bonde lá em cima
  // o bonde amarelo parado em cima dos Arcos
  const bondeA = std({ color: 0xe0b020, roughness: 0.6 });
  bloco(8, 2.2, 2.3, bondeA, 6, 18.2, zA, false);
  bloco(8.4, 0.2, 2.6, std({ color: 0x3a3a3a }), 6, 19.4, zA, false);
  // holofotes velhos iluminando os Arcos de baixo
  m.luz(0xdce6ff, 30, 22, -8, 2, zA + 4);
  m.luz(0xdce6ff, 30, 22, 12, 2, zA + 4, true);
  for (let x = -half + 4; x < half; x += 10) m.ponto(x + 2, zA - 3.5);

  // --- Escadaria de azulejos na borda oeste (sobe para fora da área) -----------------------
  const az = new THREE.MeshStandardMaterial({ map: azulejos(), roughness: 0.4 });
  az.map.repeat.set(2, 0.3);
  for (let i = 0; i < 16; i++) {
    bloco(1.1, 0.35 * (i + 1), 8, az, -half - 1.2 - i * 1.1, 0.175 * (i + 1), 2, i === 0);
  }
  [-2.4, 6.4].forEach((z) => bloco(18, 7, 0.6, az, -half - 9.5, 3.5, z, false));   // muretas laterais de azulejo
  m.marca(textoNaParede(['TUDO PASSA'], { cor: '#1a1a1a', fundo: '#e0b020', fonte: 'bold 58px sans-serif', giro: 0, suporte: 'papel' }), -half - 3, 1.6, -2.08, 3, 1.1);

  // --- lugares onde dá para entrar --------------------------------------------------------
  m.predio({
    x: -15, z: 3, w: 10, d: 8, cor: 0x8a2a4a, nome: 'BAR DA LAPA', toldo: '#3a1a3a', piso: 0x6a5a4a,
    portas: [{ lado: 'l', pos: -0.15, larg: 2.4 }, { lado: 's', pos: 0.25, larg: 1.6 }],
    mobiliar: (x, z, w, d) => {
      solida(w * 0.55, 1.05, 0.7, mats.madeira, x - w * 0.1, z - d * 0.25);                  // balcão
      // garrafas na prateleira (vidro colorido que pega a luz)
      bloco(w * 0.6, 0.06, 0.35, mats.madeira, x - w * 0.1, 1.7, z - d / 2 + 0.35, false);
      bloco(w * 0.6, 0.06, 0.35, mats.madeira, x - w * 0.1, 2.2, z - d / 2 + 0.35, false);
      const vidros = [0x2a7a3a, 0x8a5a20, 0xc8c0a0, 0x4a2a1a];
      for (let i = 0; i < 26; i++) m.solto(new THREE.CylinderGeometry(0.05, 0.06, 0.32, 8), new THREE.MeshStandardMaterial({ color: vidros[i % 4], roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }), x - w * 0.38 + (i % 13) * 0.42, i < 13 ? 1.9 : 2.4, z - d / 2 + 0.35);
      // sinuca
      solida(2.4, 0.8, 1.3, std({ color: 0x1a4a2a }), x + w * 0.2, z + d * 0.15, 0.4);
      bloco(2.6, 0.12, 1.5, mats.madeira, x + w * 0.2, 0.86, z + d * 0.15, false);
      m.mesa(x - w * 0.25, z + d * 0.25);
      m.luz(0xff3aa0, 8, 9, x, 3.2, z, true);
    },
  });
  m.letreiro('CHOPP • SAMBA', -15 + 5.2, 3.1, 3, { giroY: Math.PI / 2, fundo: '#2a0a2a', cor: '#ff6ac0', brilho: 0xff2a9a });

  m.predio({
    x: 15, z: -4, w: 12, d: 10, h: 5, cor: 0x4a4a9a, nome: 'GAFIEIRA', toldo: '#b7ff3b', piso: 0x5a4030,
    portas: [{ lado: 'o', pos: 0.2, larg: 2.8 }, { lado: 's', pos: -0.2, larg: 2 }],
    mobiliar: (x, z, w, d, h) => {
      // palco com caixas de som, pista e o globo espelhado
      solida(w * 0.7, 0.6, 2.4, mats.madeira, x + 0.6, z - d / 2 + 1.4, 0.3);
      [-1, 1].forEach((l) => solida(0.9, 1.6, 0.8, mats.escuro, x + 0.6 + l * w * 0.3, z - d / 2 + 1.2, 1.4));
      const globo = m.solto(new THREE.IcosahedronGeometry(0.45, 1), std({ color: 0xd8d8e0, metalness: 1, roughness: 0.15, flatShading: true }), x, h - 1.2, z + 0.5);
      globo.castShadow = false;
      for (let i = 0; i < 5; i++) m.cadeira(x - w * 0.35 + Math.random() * w * 0.6, z + Math.random() * d * 0.4, Math.random() * 6);
      m.mesa(x - w * 0.3, z + d * 0.3);
      m.luz(0x8a5aff, 10, 12, x - 2, h - 0.8, z, true);
      m.luz(0xff5a7a, 8, 10, x + 3, h - 0.8, z + 2);
    },
  });

  m.predio({
    x: -14, z: -24, w: 9, d: 6, cor: 0x3a8a70, nome: 'BOTEQUIM', toldo: '#e0b020',
    portas: [{ lado: 's', pos: 0, larg: 2.2 }],
    mobiliar: (x, z, w, d) => {
      solida(w * 0.6, 1.05, 0.6, mats.madeira, x, z - d / 2 + 0.9);
      m.mesa(x - w * 0.25, z + d * 0.15, { cadeiras: true });
      m.mesa(x + w * 0.25, z + d * 0.18, { cadeiras: true });
      m.quadro(['PASTEL ..... 8', 'CACHAÇA .... 5', 'FIADO SÓ', 'AMANHÃ'], x + w * 0.25, 2.2, z - d / 2 + 0.19, 1.4, 1, '#1a1a1a', '#e8d9a0');
    },
  });
  m.predio({ x: 15, z: -24, w: 11, d: 6, cor: 0xc89a3a, nome: 'HOSTEL', portas: [{ lado: 's', pos: 0.25, larg: 2 }], mobiliar: (x, z, w, d) => {
    for (let i = 0; i < 3; i++) solida(0.9, 1.6, 2, std({ color: 0x5a5048 }), x - w * 0.35 + i * 2.2, z - 0.6, 0.8);   // beliches
  } });

  // --- o trio elétrico abandonado no meio da rua (cobertura grande, dá para dar a volta) ------
  const trio = new THREE.Group();
  const lataTrio = std({ color: 0x1a1a2a, metalness: 0.5, roughness: 0.4 });
  trio.add(m.box(3, 2.6, 13, lataTrio, 0, 1.6, 0));                                   // carroceria
  trio.add(m.box(3, 2.4, 3, std({ color: 0xd8d0c0, metalness: 0.3 }), 0, 1.5, -8));   // cabine
  trio.add(m.box(3.2, 0.2, 13, std({ color: 0x2a2a3a }), 0, 3.0, 0));                 // palco em cima
  const som = std({ color: 0x111111, roughness: 0.5 });
  for (let i = 0; i < 6; i++) [-1, 1].forEach((l) => trio.add(m.box(0.1, 1.1, 1.6, som, l * 1.56, 1.6, -5 + i * 2)));   // caixas de som nas laterais
  trio.add(m.box(3.4, 0.25, 0.25, std({ color: 0xb7ff3b, emissive: 0xb7ff3b, emissiveIntensity: 0.8 }), 0, 3.3, 6.3));
  const faixa = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.2), new THREE.MeshStandardMaterial({ map: textoNaParede(['BLOCO SAI NA MARRA'], { fundo: '#ff2a7a', cor: '#fff3c0', fonte: 'bold 52px sans-serif', w: 1024, h: 128, giro: 0 }), side: THREE.DoubleSide }));
  faixa.position.set(1.62, 2.2, 0); faixa.rotation.y = Math.PI / 2;
  trio.add(faixa);
  trio.position.set(1.4, 0, -2);
  trio.rotation.y = 0.12;
  trio.traverse((k) => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; if (k !== faixa) m.solidos.push(k); } });
  scene.add(trio);
  m.caixas.push({ x0: -0.8, x1: 3.6, z0: -12, z1: 4.6 });
  m.luz(0xb7ff3b, 14, 10, 1.4, 4.4, 4);
  m.ponto(4.5, -8); m.ponto(-2, -10);

  // --- cobertura menor e restos do carnaval --------------------------------------------------
  [[-6, 14, 0.2], [8, 16, -0.3], [-22, -6, 1.4], [22, 12, 1.6]].forEach(([x, z, g]) => m.carro(x, z, g));
  // grades da polícia caídas
  const gradeMat = std({ color: 0x8a8e94, metalness: 0.7, roughness: 0.4 });
  [[-8, -5, 0.3], [6, 8, -0.5], [-3, 18, 1.4], [10, -11, 0.1]].forEach(([x, z, g]) => {
    const gr = new THREE.Group();
    gr.add(m.box(2.4, 0.06, 0.06, gradeMat, 0, 1.05, 0), m.box(2.4, 0.06, 0.06, gradeMat, 0, 0.15, 0));
    for (let i = 0; i < 9; i++) gr.add(m.box(0.03, 0.9, 0.03, gradeMat, -1.1 + i * 0.275, 0.6, 0));
    gr.position.set(x, 0, z); gr.rotation.y = g;
    gr.traverse((k) => { if (k.isMesh) m.solidos.push(k); });
    scene.add(gr);
    m.circulo(x, z, 0.9);
  });
  // confete no chão (uma malha só para todos)
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), 900);
  const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), cor = new THREE.Color(), one = new THREE.Vector3(1, 1, 1);
  const cores = [0xff3a7a, 0xffd23a, 0x3ab0ff, 0xb7ff3b, 0xff8a2a, 0xffffff];
  for (let i = 0; i < 900; i++) {
    q.setFromEuler(new THREE.Euler(-Math.PI / 2 + (Math.random() - 0.5) * 0.3, 0, Math.random() * 6));
    conf.setMatrixAt(i, mt.compose(new THREE.Vector3((Math.random() - 0.5) * half * 2, 0.03, (Math.random() - 0.5) * half * 2), q, one));
    conf.setColorAt(i, cor.setHex(cores[i % cores.length]));
  }
  conf.receiveShadow = true;
  scene.add(conf);
  // máscaras e chapéus caídos
  [[-4, 6], [3, 12], [-10, -10], [9, 3], [-18, 11], [17, 15]].forEach(([x, z], i) => {
    const mk = m.solto(new THREE.SphereGeometry(0.18, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: cores[i % cores.length], roughness: 0.5 }), x, 0.04, z);
    mk.rotation.x = Math.PI / 2 * (i % 2 ? 1 : -1);
  });
  // varais de bandeirinhas e de lâmpadas atravessando a rua
  [-8, 2, 12].forEach((z) => m.bandeirinhas([-5.5, z], [5.5, z + 1.5], 5));
  [[-20, 10], [-10, -9]].forEach(([x, z]) => m.bandeirinhas([x, z], [x + 9, z + 2], 4.6, ['#ffd9a0'], true));
  m.lixo(-20, 16, 4); m.lixo(9, 21, 3); m.lixo(-8, -20, 3); m.lixo(21, 6, 3);
  [[-22, 20], [22, 22]].forEach(([x, z]) => m.arvore(x, z));
  m.fogo(-6, -9); m.fogo(9, 12); m.fogo(-20, 22);
  [[-half + 3, 10], [half - 3, 10], [-7, 22], [7, -12]].forEach(([x, z], i) => m.poste(x, z, i % 2 === 0));
  m.fios([[-half + 3, 10], [-7, 22], [7, -12], [half - 3, 10]]);

  // pichações
  m.marca(textoNaParede(['A LAPA', 'NÃO DORME'], { cor: '#ff6ac0', fonte: 'bold 64px sans-serif' }), -10.5, 1.9, 7.21, 3.4, 1.7);
  m.marca(textoNaParede(['QUARTA-FEIRA', 'DE CINZAS'], { cor: '#e8e0c8', fonte: 'bold 52px sans-serif', giro: 0.04 }), 21, 2, 1.21, 3.4, 1.7);
  m.marca(textoNaParede(['CADÊ O EXÉRCITO?'], { cor: '#b7ff3b', fonte: 'bold 50px sans-serif' }), -14, 1.8, -20.79, 3.6, 1.2);

  // cidade em volta e a Catedral (cone listrado) ao longe
  const catedral = new THREE.Mesh(new THREE.CylinderGeometry(9, 19, 34, 24, 1, true), new THREE.MeshStandardMaterial({ map: listras(['#3a3a40', '#1a1a20'], 24, 256, 8), color: 0x8a8a90, side: THREE.DoubleSide }));
  catedral.material.map.repeat.set(1, 1);
  catedral.position.set(42, 17, -60);
  scene.add(catedral);
  m.cidadeDeFora({ n: 44, hMax: 28 });
  m.barricadas({ lados: ['s', 'l', 'n'] });
  // em volta do centro: quarteirões gerados no estilo do lugar (mapa grande e leve)
  // a rua do meio: faixas de pedestre, bueiros, placas, semáforo, lixeiras e um orelhão (só onde estiver livre)
  const se = (f, x, z, r, ...args) => { if (m.livre(x, z, r)) f(m, x, z, ...args); };
  faixaPedestre(m, 11, -4.2, 4.2, 2.6, 0.9, 'z');
  faixaPedestre(m, -20, -4.2, 4.2, 2.6, 0.9, 'z');
  [[-4.3, -24], [4.3, -7], [-4.3, 6], [4.3, 19]].forEach(([x, z]) => bueiro(m, x, z));
  se(placaRua, 6.3, 8.6, 0.3, 'AV. MEM DE SÁ');
  se(placaRua, -6.3, -9.2, 0.3, 'R. DO LAVRADIO');
  se(semaforo, -6.2, 12.4, 0.3, 0);
  se(orelhao, 6.6, 2.5, 0.7, -Math.PI / 2);
  [[-6.1, -26], [6.1, -19], [-6.1, -2], [6.1, 13], [-6.1, 24]].forEach(([x, z]) => se(lixeira, x, z, 0.4, Math.random() * 6.28));
  papeis(m, -5, 5, -30, 30, 50);

  bairro(m, TEMAS.lapa, { nucleo: 27, ruas: { evitarX: [[-5.4, 5.4]], evitarZ: [[-16.6, -13.4]] } });
  m.ceuNoturno({ lua: [50, 60, -100], cores: { topo: '#120a2a', horizonte: '#4a2a62', brilho: '#ff9ad6' } });
  return m.finalizar({ fundo: 0x120c1c, neblina: [16, 70], hemi: [0x5a4a8a, 0x1a1018, 0.5], lua: [0xb0a0ff, 0.6] });
}
