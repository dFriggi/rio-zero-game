// Fase 5 – topo do Pão de Açúcar: a estação do bondinho (dá para entrar: catracas, a casa de máquinas com as
// rodas dos cabos e a cabine parada na plataforma), a loja de lembranças e o café. Trilhas de deque de
// madeira, pedras grandes e mata baixa. Em volta, o mirante com grade e, lá embaixo, o mar, a orla de
// Copacabana acesa e o Cristo iluminado no morro ao longe. É aqui que o Caramelo fica.
// Estilo novo (detalhe): a estação, a loja e o café com fachada detalhada e calçada, e o que os turistas
// largaram na fuga espalhado pelas trilhas (malas, papéis), com as lixeiras laranja da cidade.
import * as THREE from 'three';
import { material } from '../texturasDetalhe.js';
import { criarMapa, std, textoNaParede } from '../kitMapa.js';
import { espalhar, lixeira, malas, placaRua, papeis, carrinho } from '../ruaRio.js';
import { bairro, TEMAS } from '../bairro.js';
import { panorama, silhueta, mar, palmeira } from '../../scenes/palcos-visual.js';

export function paoDeAcucar(scene, half = 24) {
  const m = criarMapa(scene, half, { detalhe: true });
  m.estiloPredio = 'deco';   // art déco como o da Urca, lá embaixo: quina redonda, linhas horizontais, escalonado
  const { bloco, solida, mats } = m;

  // o topo: granito escuro e só até um pouco depois da grade (depois disso, o vazio)
  const granito = material('granito', { cor: 0x8a8680, repetir: [14, 14], relevo: 2.2, aspereza: 0.95 });
  m.chao(granito, { w: half * 2 + 8 });
  const borda = std({ color: 0x4a4640, flatShading: true });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2, r = half + 5 + Math.random() * 2;
    const p = m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(3 + Math.random() * 2, 0), borda), false);
    p.position.set(Math.cos(a) * r * 1.05, -2.5, Math.sin(a) * r * 1.05);
    p.scale.y = 1.4;
  }
  // deques de madeira das trilhas
  const deque = std({ map: mats.madeira.map, color: 0x6a5040 });
  [[0, 6, 3, 30, 0], [-10, -2, 22, 3, 0], [12, 10, 3, 16, 0.4]].forEach(([x, z, w, d, g]) => {
    const dq = bloco(w, 0.12, d, deque, x, 0.06, z, false);
    dq.rotation.y = g;
  });

  // --- estação do bondinho -----------------------------------------------------------------
  m.predio({
    x: 0, z: -14, w: 16, d: 10, h: 5, cor: 0xb0aca4, nome: 'BONDINHO', toldo: null, piso: 0x8a8680, andares: 0,
    portas: [{ lado: 's', pos: -0.25, larg: 3 }, { lado: 's', pos: 0.25, larg: 3 }, { lado: 'l', pos: 0, larg: 2 }, { lado: 'o', pos: 0, larg: 2 }],
    mobiliar: (x, z, w, d, h) => {
      // catracas
      for (let i = 0; i < 4; i++) solida(0.3, 1, 0.9, mats.inox, x - 3 + i * 2, z + d / 2 - 1.6, 0.5);
      // a cabine parada na plataforma norte (vidro e armação vermelha)
      const cab = new THREE.Group();
      const armacao = std({ color: 0xb02a20, metalness: 0.5, roughness: 0.4 });
      const vidro = new THREE.MeshStandardMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.3 });
      cab.add(m.box(5, 0.3, 2.6, armacao, 0, 0.15, 0), m.box(5, 0.3, 2.6, armacao, 0, 2.5, 0));
      cab.add(m.box(4.8, 2, 2.4, vidro, 0, 1.3, 0));
      [[-2.4, -1.2], [2.4, -1.2], [-2.4, 1.2], [2.4, 1.2]].forEach(([a, b]) => cab.add(m.box(0.12, 2.3, 0.12, armacao, a, 1.3, b)));
      cab.add(m.box(0.2, 1.6, 0.2, std({ color: 0x3a3a3a, metalness: 0.7 }), 0, 3.4, 0));
      cab.position.set(x - 3, 0.3, z - d / 2 + 2);
      cab.traverse((k) => { if (k.isMesh) k.castShadow = true; });
      scene.add(cab);
      m.caixas.push({ x0: x - 5.6, x1: x - 0.4, z0: z - d / 2 + 0.6, z1: z - d / 2 + 3.4 });
      // casa de máquinas: as rodas grandes dos cabos
      const engr = std({ color: 0x3a3e44, metalness: 0.8, roughness: 0.4 });
      [-1, 1].forEach((l) => {
        const roda = m.solto(new THREE.TorusGeometry(1.4, 0.18, 8, 24), engr, x + 4.5, 2.2, z - d / 2 + 1.5 + l * 0.8);
        for (let k = 0; k < 6; k++) { const raio = m.solto(new THREE.BoxGeometry(0.1, 2.7, 0.1), engr, roda.position.x, roda.position.y, roda.position.z); raio.rotation.z = (k / 6) * Math.PI; }
      });
      solida(2.4, 1.4, 2.6, std({ color: 0x5a6a5a, metalness: 0.4 }), x + 4.5, z - d / 2 + 1.5, 0.7);
      m.quadro(['PRÓXIMA SAÍDA', '— : —', 'OPERAÇÃO', 'SUSPENSA'], x + 2, 3.4, z + d / 2 - 0.2, 2, 1.2, '#0a0a0a', '#ffb040', Math.PI);
      m.luz(0xffe0b0, 10, 14, x - 3, h - 0.8, z - 2, true);
    },
  });
  // os cabos descendo da estação para o Morro da Urca (lá embaixo, ao norte)
  const cabo = new THREE.LineBasicMaterial({ color: 0x1a1a1a });
  [-3.4, -2.6].forEach((x) => {
    const pts = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 3.6, -19), new THREE.Vector3(x, -10, -90), new THREE.Vector3(x - 8, -60, -260)]).getPoints(30);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cabo));
  });

  m.predio({
    x: -14, z: 6, w: 8, d: 7, cor: 0xc8b07a, nome: 'LEMBRANÇAS', toldo: '#2a5a4a', andares: 0,
    portas: [{ lado: 'l', pos: 0, larg: 2.2 }],
    mobiliar: (x, z, w, d) => {
      solida(0.5, 1.8, d * 0.7, std({ color: 0xe8e4dc }), x - w / 2 + 0.6, z, 0.9);
      for (let i = 0; i < 18; i++) m.solto(new THREE.BoxGeometry(0.2, 0.25, 0.12), std({ color: new THREE.Color().setHSL(Math.random(), 0.6, 0.55) }), x - w / 2 + 0.95, 0.4 + (i % 3) * 0.55, z - d * 0.3 + Math.floor(i / 3) * 0.45);
      // camisetas penduradas
      for (let i = 0; i < 4; i++) m.solto(new THREE.PlaneGeometry(0.6, 0.7), std({ color: [0xffd23a, 0x2a7a3a, 0x2a5aa0, 0xe8e4dc][i], side: THREE.DoubleSide }), x + 0.5, 2.1, z - d / 2 + 1 + i * 1.3).rotation.y = Math.PI / 2;
      m.mesa(x + 1, z + 1.2, { cadeiras: false });
    },
  });
  m.predio({
    x: 15, z: -2, w: 8, d: 9, cor: 0x8ab0a8, nome: 'CAFÉ', toldo: '#8a2a24', andares: 0,
    portas: [{ lado: 'o', pos: 0.2, larg: 2.4 }, { lado: 's', pos: 0, larg: 1.6 }],
    mobiliar: (x, z, w, d) => {
      solida(w * 0.6, 1.05, 0.6, mats.madeira, x + 0.5, z - d / 2 + 1);
      m.solto(new THREE.BoxGeometry(0.6, 0.5, 0.45), mats.inox, x + 1.5, 1.3, z - d / 2 + 1);   // máquina de café
      m.mesa(x - 1.4, z + 0.5); m.mesa(x + 1.2, z + 2.6);
    },
  });

  // --- cobertura natural: pedras e mata baixa -------------------------------------------------
  [[-6, 2, 1.6], [7, 4, 1.4], [-18, -10, 2.2], [19, 12, 2], [-4, 16, 1.5], [9, -6, 1.2], [-20, 18, 1.8], [20, -16, 1.7], [3, 20, 1.3]].forEach(([x, z, r]) => {
    m.pedra(x, z, r, 0x5a5650);
    m.ponto(x + r + 1, z - r - 1);
  });
  const mato = [std({ color: 0x1f3a22, flatShading: true }), std({ color: 0x2a4a2a, flatShading: true })];
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * (half - 9);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 9 && z < -7) continue;   // longe da estação
    const b = m.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 + Math.random() * 0.6, 0), mato[i % 2]), false);
    b.position.set(x, 0.35, z);
    b.scale.y = 0.7;
  }
  [[-22, 2, 6], [22, 6, 7], [-12, 21, 6.5], [14, 21, 5.5]].forEach(([x, z, a], i) => {
    const p = palmeira(a, 0.25, i + 9);
    p.position.set(x, 0, z);
    scene.add(p);
    m.circulo(x, z, 0.4);
  });
  // bancos do mirante, binóculos e lixeiras
  const ferro = std({ color: 0x2a2c30, metalness: 0.6 });
  [[-8, 20], [8, 21], [21, -8], [-21, -6]].forEach(([x, z]) => {
    const b = m.solto(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 8), ferro, x, 0.55, z);
    const luneta = m.solto(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 10), ferro, x, 1.2, z);
    luneta.rotation.x = Math.PI / 2 - 0.2;
    luneta.lookAt(x * 3, 0, z * 3);
    b.castShadow = true;
    m.circulo(x, z, 0.25);
  });

  // mirante: grade em volta toda
  const n = 32;
  for (let i = 0; i < n; i++) {
    const a1 = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2, r = half * 1.34;
    const c = (a) => [Math.max(-half - 0.6, Math.min(half + 0.6, Math.cos(a) * r)), Math.max(-half - 0.6, Math.min(half + 0.6, Math.sin(a) * r))];
    m.grade(c(a1), c(a2));
  }
  [[-12, 0], [12, -14], [-10, -22], [10, 14], [0, 22]].forEach(([x, z], i) => m.poste(x, z, i % 2 === 1));
  m.fogo(-4, 10); m.fogo(10, 0);
  m.lixo(-16, -2, 2); m.lixo(17, 14, 2);
  m.marca(textoNaParede(['DAQUI DÁ PRA VER', 'A CIDADE APAGAR'], { cor: '#e8e0c8', fonte: 'bold 44px sans-serif' }), -14, 1.9, 9.51, 3.4, 1.4);

  // --- o vazio em volta: mar lá embaixo, a orla acesa e o Cristo no morro --------------------
  const desce = (mesh, dy) => { mesh.position.y -= dy; return mesh; };
  desce(panorama(scene, {
    raio: 150, altura: 70, cor: '#10121e', seed: 51, ordem: 0,
    desenhar: (ctx, W, H, r) => { silhueta.morros(ctx, W, H, r, { base: 0.18, amp: 0.3 }); silhueta.cristo(ctx, W, H, 0.78, 1.4); },
  }), 52);
  desce(panorama(scene, {
    raio: 120, altura: 30, cor: '#090b12', seed: 53, ordem: 1,
    desenhar: (ctx, W, H, r) => silhueta.predios(ctx, W, H, r, { minH: 0.06, maxH: 0.3, janelas: 0.32, quebrados: 0.3, janelaCor: '#ffcf8a' }),
  }), 60);
  const baia = desce(mar(scene, { z0: 300, paradas: [[0, '#1a2040'], [0.5, '#0e1428'], [1, '#05070e']], brilhoCor: '#9fb4ff', inclinacao: 0.1 }), 62);
  baia.position.z = 0;

  // em volta do centro: quarteirões gerados no estilo do lugar (mapa grande e leve)
  if (m.livre(4, -7.2, 0.3)) placaRua(m, 4, -7.2, 'PÃO DE AÇÚCAR · 396 m');
  espalhar(m, {
    area: [-20, 20, -20, 20], n: 14,
    itens: [
      [3, 0.8, (mm, x, z) => malas(mm, x, z, 1 + Math.floor(Math.random() * 3))],
      [2, 0.4, (mm, x, z) => lixeira(mm, x, z, Math.random() * 6.28)],
      [1, 0.7, (mm, x, z) => carrinho(mm, x, z)],
    ],
  });
  papeis(m, -20, 20, -20, 20, 50);

  bairro(m, TEMAS.paoDeAcucar, { nucleo: 25 });
  m.ceuNoturno({ lua: [70, 55, 80], cores: { topo: '#0b1a3c', horizonte: '#3a5c8e', brilho: '#b8d0ff' } });
  return m.finalizar({ fundo: 0x0a0e1c, neblina: [20, 140], hemi: [0x5a6a9a, 0x14120e, 0.55], lua: [0xb0c4ff, 0.8] });
}
