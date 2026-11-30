// Fase 3 – Santa Teresa: rua de paralelepípedo no alto do morro, com o trilho e o bonde amarelo parado,
// casarões coloridos de telhado de barro onde dá para entrar (o Caramelo está amarrado no casarão amarelo),
// um ateliê e um bar pequeno. Muita árvore, muro de pedra com hera e, no sul, o mirante: a cidade acesa lá
// embaixo, a baía e o Pão de Açúcar.
// Estilo novo (detalhe): os casarões de telhado ganham a fachada colonial (janelão, sacada de ferro, cimalha) e
// as ruas de fora são de paralelepípedo, sem cruzar o trilho do bonde.
import * as THREE from 'three';
import { material } from '../texturasDetalhe.js';
import { criarMapa, std, textoNaParede } from '../kitMapa.js';
import { placaRua, lixeira, orelhao, papeis, malas } from '../ruaRio.js';
import { bairro, TEMAS } from '../bairro.js';
import { panorama, silhueta, mar } from '../../scenes/palcos-visual.js';

export function santaTeresa(scene, half = 26) {
  const m = criarMapa(scene, half, { detalhe: true });
  const { bloco, solida, mats } = m;

  // o chão acaba na grade do mirante (sul): dali para lá é o vazio com a cidade lá embaixo
  const fundoNorte = half + 30, fimSul = half + 1.2;
  m.chao(material('paralelepipedo', { cor: 0x9a9084, repetir: [(half * 2 + 60) / 3, (fundoNorte + fimSul) / 3], relevo: 1.8 }), { w: half * 2 + 60, d: fundoNorte + fimSul, z: (fimSul - fundoNorte) / 2 });
  m.bloco(half * 2 + 60, 30, 1, std({ color: 0x3a3630 }), 0, -15, fimSul, false);   // a encosta caindo

  // trilho do bonde: duas linhas de aço ao longo da rua, dormentes no meio
  const aco = std({ color: 0x8a8a8a, metalness: 0.9, roughness: 0.3 });
  [-0.55, 0.55].forEach((dx) => bloco(0.08, 0.05, half * 2 + 30, aco, 3 + dx, 0.03, 0, false));
  for (let z = -half - 10; z < half + 10; z += 1.1) bloco(1.6, 0.02, 0.22, std({ color: 0x3a3028 }), 3, 0.012, z, false);
  // fio do bonde em cima
  m.fios([[3, -half - 10], [3, 0], [3, half + 10]], 5.8);

  // o bonde amarelo parado (cobertura comprida; tiro passa por cima do corpo e pelas janelas)
  const bonde = new THREE.Group();
  const amarelo = std({ color: 0xe0b020, roughness: 0.55 });
  const verde = std({ color: 0x2a5a3a, roughness: 0.6 });
  bonde.add(m.box(2.3, 1.1, 8.4, amarelo, 0, 0.85, 0));                 // corpo baixo
  bonde.add(m.box(2.5, 0.18, 8.8, verde, 0, 3.1, 0));                   // teto
  for (let i = 0; i < 6; i++) [-1, 1].forEach((l) => bonde.add(m.box(0.1, 1.8, 0.1, amarelo, l * 1.1, 2.2, -3.9 + i * 1.56)));   // colunas
  for (let i = 0; i < 6; i++) bonde.add(m.box(2, 0.12, 0.45, mats.madeira, 0, 1.5, -3.6 + i * 1.45));                          // bancos
  bonde.add(m.box(0.06, 1.4, 0.06, aco, 0, 3.9, 2.5));                  // haste do pantógrafo
  [-4.3, 4.3].forEach((z) => bonde.add(m.box(2.3, 2.2, 0.15, amarelo, 0, 1.6, z)));
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), new THREE.MeshStandardMaterial({ map: textoNaParede(['DOIS IRMÃOS'], { fundo: '#1a1a1a', cor: '#ffd23a', fonte: 'bold 60px sans-serif', w: 512, h: 112, giro: 0 }), emissive: 0x332a10 }));
  placa.position.set(0, 2.8, 4.39);
  bonde.add(placa);
  bonde.position.set(3, 0, -4);
  bonde.rotation.y = 0.04;
  bonde.traverse((k) => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; if (k !== placa) m.solidos.push(k); } });
  scene.add(bonde);
  m.caixas.push({ x0: 1.7, x1: 4.3, z0: -8.4, z1: 0.4 });
  m.ponto(5.8, -6); m.ponto(0, -9);

  // --- casarões ---------------------------------------------------------------------------
  const vaso = std({ color: 0x8a4a2a, roughness: 0.9 });
  const planta = std({ color: 0x2a5a2a, flatShading: true });
  const vasoComPlanta = (x, z) => {
    m.solto(new THREE.CylinderGeometry(0.22, 0.16, 0.4, 10), vaso, x, 0.2, z);
    for (let k = 0; k < 3; k++) m.solto(new THREE.IcosahedronGeometry(0.28 - k * 0.05, 0), planta, x + (Math.random() - 0.5) * 0.2, 0.55 + k * 0.2, z);
  };
  // casarão amarelo: a casa onde o Caramelo está amarrado (resgate em -15, -12.6)
  m.predio({
    x: -15, z: -13, w: 11, d: 8, cor: 0xb89a3a, nome: null, toldo: null, telhado: 0x8a3a24, piso: 0x8a6040,
    portas: [{ lado: 's', pos: 0.2, larg: 2 }, { lado: 'l', pos: 0.2, larg: 1.6 }],
    mobiliar: (x, z, w, d) => {
      const sofa = std({ color: 0x4a3a5a, roughness: 0.95 });
      solida(2.2, 0.45, 0.85, sofa, x - w / 2 + 1.6, z + d / 2 - 1.3, 0.23);
      m.solto(new THREE.BoxGeometry(2.2, 0.55, 0.2), sofa, x - w / 2 + 1.6, 0.7, z + d / 2 - 0.95);
      solida(0.4, 2.2, 2.4, mats.madeira, x + w / 2 - 0.4, z - d * 0.15, 1.1);                     // estante
      for (let i = 0; i < 24; i++) m.solto(new THREE.BoxGeometry(0.06, 0.28, 0.2), std({ color: new THREE.Color().setHSL(Math.random(), 0.4, 0.35) }), x + w / 2 - 0.45, 0.5 + Math.floor(i / 8) * 0.6, z - d * 0.15 - 1 + (i % 8) * 0.25);
      m.mesa(x + w * 0.05, z - d * 0.1);
      const tapete = m.solto(new THREE.PlaneGeometry(3, 2), std({ color: 0x6a3a2a, roughness: 1 }), x, 0.03, z + 0.3);
      tapete.rotation.x = -Math.PI / 2;
      // tigela e corda: o canto do cachorro
      m.solto(new THREE.CylinderGeometry(0.18, 0.13, 0.08, 12), std({ color: 0x3a6aa0 }), x + 0.6, 0.04, z + 0.4);
      vasoComPlanta(x - w / 2 + 0.6, z - d / 2 + 0.6);
    },
  });
  m.marca(textoNaParede(['TEM CACHORRO', 'AQUI DENTRO'], { cor: '#e8e0c8', fonte: 'bold 50px sans-serif' }), -18, 1.8, -8.79, 2.8, 1.4);

  // casarão azul: ateliê de artista (cavaletes, telas, latas de tinta)
  m.predio({
    x: 14, z: -14, w: 10, d: 9, cor: 0x3a5a8a, nome: 'ATELIÊ', toldo: null, telhado: 0x7a3420, piso: 0x7a6a5a,
    portas: [{ lado: 's', pos: -0.2, larg: 2.2 }, { lado: 'o', pos: 0.25, larg: 1.6 }],
    mobiliar: (x, z, w, d) => {
      const telaCores = ['#c0392b', '#2a7a9a', '#e0b020', '#4a2a6a', '#2a6a3a'];
      for (let i = 0; i < 4; i++) {
        const cx = x - w * 0.3 + i * 2.1, cz = z - d * 0.15 + (i % 2) * 1.4;
        [-0.3, 0.3].forEach((dx) => m.solto(new THREE.BoxGeometry(0.05, 1.7, 0.05), mats.madeira, cx + dx, 0.85, cz).rotation.x = -0.12);
        const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshStandardMaterial({ map: textoNaParede(['~ ~ ~'], { fundo: telaCores[i], cor: '#f0e8d8', fonte: 'bold 90px serif', w: 256, h: 200, giro: 0.3 }), roughness: 0.9 }));
        tela.position.set(cx, 1.4, cz + 0.1);
        tela.rotation.x = -0.12;
        scene.add(tela);
      }
      solida(w * 0.5, 0.9, 0.8, mats.madeira, x, z + d / 2 - 1.1, 0.45);                         // bancada com tintas
      for (let i = 0; i < 9; i++) m.solto(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), std({ color: new THREE.Color(telaCores[i % 5]) }), x - 1.8 + i * 0.45, 0.98, z + d / 2 - 1.1);
      m.marca(textoNaParede(['ARTE É RESISTÊNCIA'], { cor: '#f0e8d8', fonte: 'bold 44px sans-serif', giro: 0 }), x, 2.6, z - d / 2 + 0.19, 3.6, 1.2);
    },
  });

  // casarão rosa pequeno (bar) e o casarão verde fechado (só fachada)
  m.predio({
    x: -14, z: 12, w: 9, d: 7, cor: 0xa0506a, nome: 'BAR DO MIRANTE', toldo: '#2a5a4a', telhado: 0x8a3a24,
    portas: [{ lado: 'l', pos: 0, larg: 2.2 }],
    mobiliar: (x, z, w, d) => {
      solida(0.6, 1.05, d * 0.6, mats.madeira, x - w / 2 + 1, z);
      m.mesa(x + 0.5, z - 1.2); m.mesa(x + 1, z + 1.6);
      m.luz(0xffb060, 6, 8, x, 3.2, z);
    },
  });
  m.solida(10, 7.4, 6, material('reboco', { cor: 0x6a9a6a, repetir: [3, 2], relevo: 1.6 }), 15, 14, 3.7);
  m.telhado(15, 7.65, 14, 10.8, 6.8, 0x8a3a24);

  // --- muro de pedra com hera na borda norte e as escadinhas subindo ------------------------
  const pedra = material('reboco', { cor: 0x6a6258, repetir: [10, 1.4], relevo: 2.4 });
  bloco(half * 2 + 20, 3.2, 1, pedra, 0, 1.6, -half - 1.6);
  const hera = std({ color: 0x1f4a24, flatShading: true });
  for (let i = 0; i < 40; i++) {
    const h = m.solto(new THREE.IcosahedronGeometry(0.5 + Math.random() * 0.5, 0), hera, -half + Math.random() * half * 2, 1 + Math.random() * 2.4, -half - 1);
    h.scale.z = 0.4;
  }
  for (let i = 0; i < 10; i++) bloco(4, 0.3 * (i + 1), 0.9, pedra, -4, 0.15 * (i + 1), -half - 2.2 - i * 0.9, false);   // escadaria saindo do mapa

  // --- mirante no sul: grade, bancos e a cidade lá embaixo ---------------------------------
  m.grade([-half - 2, half + 0.6], [half + 2, half + 0.6]);
  bloco(half * 2 + 10, 0.5, 0.5, pedra, 0, 0.25, half + 0.9, false);
  const desce = (mesh, dy) => { mesh.position.y -= dy; return mesh; };
  desce(panorama(scene, {
    raio: 130, altura: 44, cor: '#141626', seed: 31, ordem: 0,
    desenhar: (ctx, W, H, r) => { silhueta.morros(ctx, W, H, r, { base: 0.1, amp: 0.25 }); silhueta.paoDeAcucar(ctx, W, H, 0.21, 1.1); },
  }), 26);
  desce(panorama(scene, {
    raio: 100, altura: 34, cor: '#161a26', seed: 33, ordem: 1,
    desenhar: (ctx, W, H, r) => silhueta.predios(ctx, W, H, r, { minH: 0.08, maxH: 0.34, janelas: 0.32, quebrados: 0.25, janelaCor: '#ffcf8a' }),
  }), 30);
  desce(mar(scene, { z0: 70, paradas: [[0, '#1a2040'], [0.4, '#121830'], [1, '#080a14']], brilhoCor: '#8090c0', inclinacao: -0.2 }), 28);
  const baia = scene.children.at(-1);
  baia.position.z = 330;
  baia.rotation.z = Math.PI;   // o horizonte do mar fica no sul

  // árvores grandes por toda parte, vasos e lixo
  [[-24, -4], [-6, -20], [7, -22], [24, -2], [-24, 20], [-3, 18], [9, 21], [24, 22], [-8, 4], [9, 6]].forEach(([x, z]) => m.arvore(x, z, { altura: 3.4 + Math.random() * 1.5, cores: [0x1d3a1f, 0x274a26, 0x2f5a2a] }));
  [[-9.8, -8.2], [9.2, -9], [-10, 15.2], [19, 10.6]].forEach(([x, z]) => vasoComPlanta(x, z));
  m.lixo(-22, 6, 3); m.lixo(20, 3, 3); m.lixo(-4, 23, 2);
  [[-10, 0], [12, 4], [-20, -20], [20, 20]].forEach(([x, z]) => m.carro(x, z, Math.random() * 3));
  m.fogo(-4, 9); m.fogo(17, -2); m.fogo(-21, 15);
  [[-half + 3, -2], [half - 3, -6], [-6, 22], [8, 14]].forEach(([x, z], i) => m.poste(x, z, i % 2 === 1));
  m.marca(textoNaParede(['O BONDE', 'NÃO VOLTA'], { cor: '#ffd23a', fonte: 'bold 64px sans-serif' }), 15, 2, 17.01, 3.4, 1.7);
  m.ponto(-22, 10); m.ponto(22, -8); m.ponto(-2, -22); m.ponto(12, 22);

  m.cidadeDeFora({ n: 26, hMax: 18, angulos: [Math.PI * 1.05, Math.PI * 1.95], cor: 0x1f2226 });
  m.barricadas({ lados: ['l', 'o'] });
  // em volta do centro: quarteirões gerados no estilo do lugar (mapa grande e leve)
  // a rua do bonde: placa, lixeiras, um orelhão e o que sobrou da fuga (só onde estiver livre)
  const se = (f, x, z, r, ...args) => { if (m.livre(x, z, r)) f(m, x, z, ...args); };
  se(placaRua, 5.6, 6.2, 0.3, 'R. ALMIRANTE ALEXANDRINO', Math.PI / 2);
  se(orelhao, 0.2, 14.5, 0.7, 0);
  [[5.4, -18], [0.4, -2], [5.4, 18], [0.4, 26]].forEach(([x, z]) => se(lixeira, x, z, 0.4, Math.random() * 6.28));
  se(malas, -2, 4, 0.8, 2);
  se(malas, 7.5, 20, 0.8, 1);
  papeis(m, -6, 10, -28, 30, 40);

  bairro(m, TEMAS.santaTeresa, { nucleo: 27, ruas: { evitarX: [[1.6, 4.4]], piso: 'paralelepipedo' } });
  m.ceuNoturno({ lua: [-40, 60, 110], cores: { topo: '#0a1632', horizonte: '#2e4c72', brilho: '#b0ccff' } });
  return m.finalizar({ fundo: 0x0c1220, neblina: [18, 110], hemi: [0x4a5a7a, 0x141810, 0.5], lua: [0xa8bcff, 0.7] });
}
