// Fase 6 – Corcovado: o Cristo gigante no norte, aceso de baixo pelo holofote, com a capela dentro do pedestal
// (dá para entrar: bancos, altar e velas). Na praça, o acampamento do laboratório do Vilela (tendas, gerador,
// antena, mesa com o monitor verde e caixas da Biovida), um helicóptero caído e cristais vermelhos do G-7
// brotando do chão. Em volta, o mirante e a cidade lá embaixo. É a luta contra o Paciente Zero Alfa.
// Estilo novo (detalhe): a capela do pedestal fica como é; o acampamento ganha barreiras com fita, botijões do
// gerador, colchões e malas de quem subiu fugindo, sempre em lugar livre.
import * as THREE from 'three';
import { material } from '../texturasDetalhe.js';
import { criarMapa, std, textoNaParede } from '../kitMapa.js';
import { espalhar, barreira, fitaZebrada, colchao, malas, botijoes, papeis } from '../ruaRio.js';
import { bairro, TEMAS } from '../bairro.js';
import { panorama, silhueta, mar, velas } from '../../scenes/palcos-visual.js';
import { criarCristo } from '../cristo.js';

export function corcovado(scene, half = 24) {
  const m = criarMapa(scene, half, { detalhe: true });
  m.estiloPredio = 'bruto';   // os prédios da Biovida no alto do morro: concreto aparente, fita estreita, porta de aço
  const { bloco, solida, mats } = m;

  const pedra = material('ceramica', { cor: 0x8a8690, repetir: [18, 18], relevo: 1.2, aspereza: 0.8 });
  m.chao(pedra, { w: half * 2 + 8 });
  // faixas de pedra portuguesa na praça
  for (let i = -3; i <= 3; i++) bloco(0.6, 0.02, half * 2, std({ color: 0x3a3a40 }), i * 6, 0.012, 0, false);

  // --- o Cristo (cristo.js): pedestal art déco oco com a capela dentro, aceso de baixo pelo holofote ----------
  // Na escala 1,35 da estátua real: 51 m do chão ao topo da cabeça e 38 m de braços. O pedestal (com o rodapé)
  // fica todo dentro da arena; a capela é o prédio encostado na frente do oco, com a porta batendo na do pedestal.
  const cristo = criarCristo({ escala: 1.35 });
  const zC = -half + 6.5;   // o rodapé de trás fica a 0,36 m da borda: sem corredor estreito atrás da estátua
  const base = material('granito', { cor: 0xb8b2bc, repetir: [3, 2], relevo: 1.6 });
  const dCap = 8;
  m.predio({
    x: 0, z: zC + cristo.interna - 0.25 - dCap / 2, w: 10, d: dCap, h: 6, cor: 0x8a8690, nome: null, toldo: null, andares: 0, piso: 0x8a6a5a, luz: 0, janelas: false, detalhe: false,
    portas: [{ lado: 's', pos: 0, larg: 2 }],
    mobiliar: (x, z, w, d) => {
      for (let i = 0; i < 3; i++) [-1, 1].forEach((l) => solida(2.6, 0.5, 0.45, mats.madeira, x + l * 2, z + 1.8 - i * 1.3, 0.25));   // bancos
      solida(2.4, 1, 0.8, std({ color: 0xe8e4d8 }), x, z - d / 2 + 1, 0.5);                                                   // altar
      m.solto(new THREE.BoxGeometry(0.08, 0.8, 0.08), std({ color: 0xc8a048, metalness: 0.8 }), x, 1.6, z - d / 2 + 1);
      m.solto(new THREE.BoxGeometry(0.5, 0.08, 0.08), std({ color: 0xc8a048, metalness: 0.8 }), x, 1.75, z - d / 2 + 1);
      velas(scene, [[x - 1, 1.02, z - d / 2 + 1.1], [x + 1, 1.02, z - d / 2 + 1.1], [x - 0.6, 1.02, z - d / 2 + 0.9], [x + 0.7, 1.02, z - d / 2 + 0.9]], 11);
      m.luz(0xffb060, 6, 9, x, 1.6, z - d / 2 + 1.6);
    },
  });
  cristo.grupo.position.set(0, 0, zC);
  cristo.grupo.userData.dinamico = true;   // fora da malha juntada: guarda as manchas escorridas (cor por vértice)
  scene.add(cristo.grupo);
  m.solidos.push(cristo.grupo.getObjectByName('cristoPedestal'));
  // colisão do pedestal: as quatro paredes (com os pilares), a da frente aberta na porta
  {
    const M = cristo.meia, e = 0.6, pl = cristo.porta.larg / 2;
    m.caixas.push(
      { x0: -M, x1: M, z0: zC - M, z1: zC - M + e },
      { x0: -M, x1: -M + e, z0: zC - M, z1: zC + M }, { x0: M - e, x1: M, z0: zC - M, z1: zC + M },
      { x0: -M, x1: -pl, z0: zC + M - e, z1: zC + M }, { x0: pl, x1: M, z0: zC + M - e, z1: zC + M },
    );
  }
  const holofote = new THREE.SpotLight(0xfff1d6, 650, 95, 0.5, 0.55, 1.3);
  holofote.position.set(0, 1, zC + 24);
  holofote.target.position.set(0, cristo.altura * 0.5, zC);
  scene.add(holofote, holofote.target);
  // a escadaria subindo para a estátua (decorativa, dos lados do pedestal)
  [-1, 1].forEach((l) => { for (let i = 0; i < 6; i++) bloco(3, 0.3 * (i + 1), 1, base, l * (cristo.meia + 2.2), 0.15 * (i + 1), zC + 3 - i, i === 0); });

  // --- acampamento do laboratório da Biovida -----------------------------------------------------
  const lonaMil = std({ color: 0x4a5040, roughness: 0.95, side: THREE.DoubleSide });
  const tendaMil = (x, z, w, d, giro, nome) => {
    const g = new THREE.Group();
    const teto = m.telhado(0, 0, 0, w, d, 0x4a5040);
    teto.position.y += 2.4;
    g.add(teto, m.box(w, 2.4, 0.06, lonaMil, 0, 1.2, -d / 2));
    [-1, 1].forEach((l) => g.add(m.box(0.06, 2.4, d, lonaMil, l * w / 2, 1.2, 0)));
    g.position.set(x, 0, z); g.rotation.y = giro;
    g.traverse((k) => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; m.solidos.push(k); } });
    scene.add(g);
    // colisão: as três paredes (a frente é aberta)
    const c = Math.cos(giro), s = Math.sin(giro);
    const ponto = (px, pz) => [x + px * c + pz * s, z - px * s + pz * c];
    const parede = (ax, az, bx, bz) => {
      const [x0, z0] = ponto(ax, az), [x1, z1] = ponto(bx, bz);
      m.caixas.push({ x0: Math.min(x0, x1) - 0.12, x1: Math.max(x0, x1) + 0.12, z0: Math.min(z0, z1) - 0.12, z1: Math.max(z0, z1) + 0.12 });
    };
    parede(-w / 2, -d / 2, w / 2, -d / 2); parede(-w / 2, -d / 2, -w / 2, d / 2); parede(w / 2, -d / 2, w / 2, d / 2);
    const [fx, fz] = ponto(0, d / 2 + 0.05);
    if (nome) m.letreiro(nome, fx, 2.7, fz, { larg: 2.2, fundo: '#0a1a0a', cor: '#b7ff3b', giroY: giro });
    m.ponto(...ponto(0, 0));
  };
  tendaMil(-14, -4, 6, 5, 0.5, 'BIOVIDA');
  tendaMil(14, -6, 6, 5, -0.4, 'G-7 / RESTRITO');
  tendaMil(-15, 12, 5, 4, 2.6, null);
  // mesa com o monitor verde, a antena e o gerador
  solida(2.4, 0.08, 1, mats.escuro, 0, 2, 0.8);
  [-1.1, 1.1].forEach((dx) => m.solto(new THREE.BoxGeometry(0.06, 0.8, 0.9), mats.escuro, dx, 0.4, 2));
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshBasicMaterial({ map: textoNaParede(['CEPA G-7', 'SINAL: 2%', 'TRANSMITIR?'], { fundo: '#04140a', cor: '#b7ff3b', fonte: 'bold 40px monospace', w: 256, h: 176, giro: 0 }) }));
  tela.position.set(0, 1.2, 1.7);
  scene.add(tela);
  m.luz(0xb7ff3b, 4, 6, 0, 1.4, 2.4);
  const torre = std({ color: 0x8a8e94, metalness: 0.7, roughness: 0.4 });
  for (let i = 0; i < 4; i++) bloco(0.08, 14, 0.08, torre, 6 + (i % 2) * 1.2, 7, 2 + Math.floor(i / 2) * 1.2, false);
  for (let y = 1; y < 14; y += 1.4) bloco(1.3, 0.05, 1.3, torre, 6.6, y, 2.6, false);
  m.solto(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2020 }), 6.6, 14.2, 2.6);
  m.circulo(6.6, 2.6, 1.1);
  solida(2.2, 1.4, 1.2, std({ color: 0x6a6a2a, metalness: 0.4 }), -6, 3, 0.7);   // gerador
  // caixas da Biovida espalhadas (cobertura)
  const caixaBio = new THREE.MeshStandardMaterial({ map: textoNaParede(['BIOVIDA', '☣ G-7'], { fundo: '#d8d4c8', cor: '#1a2a1a', fonte: 'bold 60px sans-serif', w: 256, h: 256, giro: 0 }), roughness: 0.8 });
  [[-4, 8], [4, 10], [-9, -10], [10, -14], [18, 6], [-19, 2], [2, 16]].forEach(([x, z]) => {
    solida(1.2, 1.2, 1.2, caixaBio, x, z);
    if (Math.random() < 0.5) solida(1.2, 1.2, 1.2, caixaBio, x + 1.3, z + 0.2);
    m.ponto(x + 1.5, z - 1.8);
  });

  // helicóptero caído (fuselagem, cauda partida e as pás tortas)
  const heli = new THREE.Group();
  const verde = std({ color: 0x3a4232, metalness: 0.4, roughness: 0.6 });
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 3.6, 4, 12), verde);
  corpo.rotation.z = Math.PI / 2;
  corpo.position.y = 1.3;
  heli.add(corpo);
  heli.add(m.box(0.9, 1.1, 0.2, new THREE.MeshStandardMaterial({ color: 0x1a2028, roughness: 0.1, metalness: 0.5 }), 2.6, 1.6, 0.9));
  const cauda = m.box(5, 0.5, 0.5, verde, -4.4, 1.8, 0);
  cauda.rotation.z = 0.25; cauda.rotation.y = 0.4;
  heli.add(cauda);
  for (let i = 0; i < 4; i++) { const pa = m.box(6, 0.05, 0.35, std({ color: 0x1a1a1a }), 0, 2.9 - (i % 2) * 0.6, 0); pa.rotation.set((Math.random() - 0.5) * 0.4, (i / 4) * Math.PI, (Math.random() - 0.5) * 0.5); heli.add(pa); }
  heli.position.set(15, 0, 14);
  heli.rotation.set(0, -0.6, 0.18);
  heli.traverse((k) => { if (k.isMesh) { k.castShadow = k.receiveShadow = true; m.solidos.push(k); } });
  scene.add(heli);
  m.circulo(15, 14, 2.4); m.circulo(12.4, 15.8, 1);
  m.fogo(13, 11);
  m.ponto(18, 17);

  // cristais vermelhos do G-7 brotando do chão (aceso por dentro)
  const cristal = new THREE.MeshStandardMaterial({ color: 0x5a0a10, emissive: 0xff2030, emissiveIntensity: 1.3, roughness: 0.2, metalness: 0.3, flatShading: true });
  [[-8, 2], [9, -2], [-3, -10], [4, 4], [-20, -14], [20, -16], [-12, 20], [8, 20]].forEach(([x, z], i) => {
    for (let k = 0; k < 4; k++) {
      const c = m.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.4 + Math.random() * 0.5, 0), cristal), false);
      c.position.set(x + (Math.random() - 0.5) * 1.4, 0.3 + Math.random() * 0.4, z + (Math.random() - 0.5) * 1.4);
      c.scale.y = 2 + Math.random() * 1.5;
      c.rotation.set((Math.random() - 0.5) * 0.8, Math.random() * 3, (Math.random() - 0.5) * 0.8);
      c.castShadow = false;
    }
    if (i < 3) m.luz(0xff2030, 6, 7, x, 1, z);
    m.circulo(x, z, 0.8);
  });

  // mirante: grade, a cidade, a Lagoa e o Pão de Açúcar lá embaixo
  m.grade([-half - 0.5, half + 0.5], [half + 0.5, half + 0.5]);
  m.grade([-half - 0.5, -half], [-half - 0.5, half + 0.5]);
  m.grade([half + 0.5, -half], [half + 0.5, half + 0.5]);
  const desce = (mesh, dy) => { mesh.position.y -= dy; return mesh; };
  desce(panorama(scene, {
    raio: 150, altura: 70, cor: '#120e1c', seed: 61, ordem: 0,
    desenhar: (ctx, W, H, r) => { silhueta.morros(ctx, W, H, r, { base: 0.14, amp: 0.28 }); silhueta.paoDeAcucar(ctx, W, H, 0.32, 1.3); },
  }), 60);
  desce(panorama(scene, {
    raio: 120, altura: 30, cor: '#09080f', seed: 63, ordem: 1,
    desenhar: (ctx, W, H, r) => silhueta.predios(ctx, W, H, r, { minH: 0.06, maxH: 0.3, janelas: 0.3, quebrados: 0.35, janelaCor: '#ffb070' }),
  }), 66);
  const baia = desce(mar(scene, { z0: 300, paradas: [[0, '#2a1830'], [0.5, '#140e20'], [1, '#06050a']], brilhoCor: '#ff9a8a', inclinacao: 0.1 }), 68);
  baia.position.z = 0;
  [[-half + 2, 10], [half - 2, 10], [-10, half - 2], [10, half - 2], [-half + 2, -10], [half - 2, -12]].forEach(([x, z], i) => m.poste(x, z, i % 3 === 1));
  m.marca(textoNaParede(['ELE TÁ AQUI EM CIMA'], { cor: '#ff5a4a', fonte: 'bold 48px sans-serif' }), -3.1, 1.9, zC + cristo.face + 0.01, 2.4, 0.8);
  m.ponto(-20, 20); m.ponto(20, 20); m.ponto(-20, -20); m.ponto(20, -20);

  // em volta do centro: quarteirões gerados no estilo do lugar (mapa grande e leve)
  espalhar(m, {
    area: [-20, 20, -16, 20], n: 16,
    itens: [
      [2, 1.4, (mm, x, z) => { const g = Math.random() * 3; barreira(mm, x, z, g); fitaZebrada(mm, [x + Math.cos(g) * 1.2, z - Math.sin(g) * 1.2], [x + Math.cos(g) * 3.2, z - Math.sin(g) * 3.2]); }],
      [2, 0.7, (mm, x, z) => botijoes(mm, x, z, 2 + Math.floor(Math.random() * 3))],
      [2, 1.1, (mm, x, z) => colchao(mm, x, z)],
      [2, 0.8, (mm, x, z) => malas(mm, x, z, 1 + Math.floor(Math.random() * 2))],
    ],
  });
  papeis(m, -20, 20, -16, 20, 40);

  bairro(m, TEMAS.corcovado, { nucleo: 25 });
  m.ceuNoturno({ lua: [-40, 65, -60], cores: { topo: '#160a26', horizonte: '#5a2a4e', brilho: '#ff7078' } });
  return m.finalizar({ fundo: 0x100a16, neblina: [22, 140], hemi: [0x6a5a8a, 0x140e10, 0.5], lua: [0xc0a8ff, 0.65] });
}
