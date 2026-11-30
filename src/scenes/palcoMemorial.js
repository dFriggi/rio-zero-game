// Palco do memorial: a Praça Mauá em 2041. Abre o prólogo, fecha todos os finais e é o fundo do menu.
// Solene, no pôr do sol: piso de placas de granito claro da praça; um espelho d'água comprido que reflete de
// verdade o céu, a chama eterna e a estátua de bronze do grupo (Rafael, Helena e Marcos, com o Caramelo sentado)
// numa ilha de pedra no meio da água; atrás, o muro de granito preto em V com nomes da cidade gravados e o obelisco
// com o aro de bronze (o "zero" do nome). Ao fundo, a Baía de Guanabara com a ponte Rio–Niterói, os morros de
// Niterói, navios e o Museu do Amanhã no píer. O elenco fica na frente do espelho (z de 0 a 1); o plano aberto olha
// do sul.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textura, rng, brilho, ceu, panorama, silhueta, mar, velas, flores, particulas, sol } from './palcos-visual.js';
import { criarPersonagem } from './palcos.js';
import { criarModeloCaramelo } from '../entities/Caramelo.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
function caixa(pai, w, h, d, mat, x, y, z, ry = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  b.position.set(x, y, z);
  b.rotation.y = ry;
  b.castShadow = b.receiveShadow = true;
  pai.add(b);
  return b;
}

// céu do pôr do sol como reflexo: o bronze e o granito polido brilham nas cores da tarde
const reflexoDoCeu = () => {
  const t = textura(256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    [[0, '#232a58'], [0.32, '#6a4a86'], [0.47, '#e0787a'], [0.5, '#ffb877'], [0.56, '#5a4050'], [1, '#1d1a26']].forEach(([p, c]) => g.addColorStop(p, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
};

// placas de granito claro da praça, em fiadas desencontradas
const pisoDaPraca = () => textura(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#5c5650';
  ctx.fillRect(0, 0, w, h);
  const r = rng(52);
  for (let fila = 0; fila < 8; fila++) {
    const desloca = fila % 2 ? 64 : 0;
    for (let col = -1; col < 4; col++) {
      const x = col * 128 + desloca, y = fila * 64;
      const tom = 176 + Math.floor(r() * 26);
      ctx.fillStyle = `rgb(${tom}, ${tom - 6}, ${tom - 14})`;
      ctx.fillRect(x + 2, y + 2, 124, 60);
      for (let i = 0; i < 70; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(90,84,78,0.25)' : 'rgba(255,250,240,0.2)'; ctx.fillRect(x + 2 + r() * 122, y + 2 + r() * 58, 2, 2); }
    }
  }
}, { repetir: true, rep: [11, 11] });

// nomes da cidade gravados no granito preto (inventados: ninguém do elenco), com a frase no alto de cada lado
const PRIMEIROS = ['ANA', 'JOÃO', 'MARIA', 'JOSÉ', 'ANTÔNIO', 'FRANCISCA', 'CARLOS', 'PAULO', 'LUCAS', 'JULIANA', 'MÁRCIA', 'PEDRO', 'RAIMUNDO', 'SANDRA',
  'FERNANDO', 'PATRÍCIA', 'RODRIGO', 'ALINE', 'DIEGO', 'TATIANE', 'WELLINGTON', 'JÉSSICA', 'VERA', 'EDSON', 'LUCIANA', 'THIAGO', 'CLÁUDIA', 'GABRIEL',
  'ROSÂNGELA', 'BRUNO', 'DENISE', 'ANDERSON', 'KELLY', 'RENATO', 'SÔNIA', 'JORGE', 'BEATRIZ', 'IVONE', 'SEBASTIÃO', 'LETÍCIA'];
const SOBRENOMES = ['SILVA', 'SANTOS', 'OLIVEIRA', 'SOUZA', 'RODRIGUES', 'FERREIRA', 'ALVES', 'PEREIRA', 'LIMA', 'GOMES', 'COSTA', 'RIBEIRO', 'MARTINS',
  'CARVALHO', 'ALMEIDA', 'LOPES', 'SOARES', 'FERNANDES', 'VIEIRA', 'BARBOSA', 'ROCHA', 'DIAS', 'NASCIMENTO', 'ANDRADE', 'MOREIRA', 'NUNES', 'MARQUES',
  'MACHADO', 'MENDES', 'FREITAS', 'CARDOSO', 'RAMOS', 'GONÇALVES', 'SANTANA', 'TEIXEIRA', 'MOURA'];
function muroDeNomes(frase, semente) {
  return textura(2048, 700, (ctx, w, h) => {
    ctx.fillStyle = '#16171c';
    ctx.fillRect(0, 0, w, h);
    const r = rng(semente);
    for (let i = 0; i < 9000; i++) { ctx.fillStyle = r() < 0.5 ? '#1f2027' : '#101116'; ctx.fillRect(r() * w, r() * h, 2, 2); }
    // letra gravada: sombra escura deslocada e a letra clara por cima
    const gravar = (texto, x, y, cor) => { ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillText(texto, x + 1.5, y + 1.5); ctx.fillStyle = cor; ctx.fillText(texto, x, y); };
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 46px Montserrat, sans-serif';
    gravar(frase.split('').join(' '), w / 2, 78, '#d9b878');
    ctx.fillStyle = 'rgba(217,184,120,0.5)';
    ctx.fillRect(w * 0.18, 118, w * 0.64, 3);
    ctx.font = '600 21px Montserrat, sans-serif';
    for (let col = 0; col < 7; col++) {
      for (let fila = 0; fila < 15; fila++) {
        const sobrenome = SOBRENOMES[Math.floor(r() * SOBRENOMES.length)];
        const nome = `${PRIMEIROS[Math.floor(r() * PRIMEIROS.length)]}${r() < 0.35 ? ` ${SOBRENOMES[Math.floor(r() * SOBRENOMES.length)]}` : ''} ${sobrenome}`;
        gravar(nome, 150 + col * 292, 168 + fila * 34, 'rgba(214,218,228,0.82)');
      }
    }
  });
}

// plaquinha de bronze do pedestal
const plaqueta = () => textura(512, 128, (ctx, w, h) => {
  ctx.fillStyle = '#5e4526';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#c9a463';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#e8cf95';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px Montserrat, sans-serif';
  ctx.fillText('OS NOVENTA DIAS', w / 2, h / 2 + 2, w - 60);
});

// A estátua: o elenco de verdade (com o figurino de cada um) virado em bronze e posado
function estatua(pai, bronze) {
  const g = new THREE.Group();
  const posar = (id, x, z, giro, pose) => {
    const p = criarPersonagem(id);
    p.position.set(x, 0, z);
    p.rotation.y = giro;
    pose(p.userData);
    g.add(p);
  };
  // Rafael apontando para o horizonte, a Helena com a mão no peito, o Marcos de braços cruzados
  posar('rafael', 0, 0.05, 0, (u) => { u.armR.rotation.x = -2.15; u.armR.rotation.z = -0.12; u.armR.userData.cotovelo.rotation.x = -0.12; u.armL.rotation.x = 0.06; u.head.rotation.x = -0.14; });
  posar('helena', -1.05, -0.2, 0.28, (u) => { u.armR.rotation.x = -1.1; u.armR.rotation.z = 0.5; u.armR.userData.cotovelo.rotation.x = -1.9; u.head.rotation.x = -0.08; });
  posar('marcos', 1.05, -0.2, -0.28, (u) => {
    u.armR.rotation.set(-0.9, 0, 0.7); u.armR.userData.cotovelo.rotation.x = -1.7;
    u.armL.rotation.set(-0.85, 0, -0.7); u.armL.userData.cotovelo.rotation.x = -1.7;
  });
  // o Caramelo sentado na frente, olhando para o Rafael
  const cao = criarModeloCaramelo();
  const uc = cao.userData;
  uc.corpo.rotation.x = -0.5;
  uc.corpo.position.y = 0.36;
  uc.patas[2].rotation.x = uc.patas[3].rotation.x = -1.2;
  uc.cabeca.rotation.x = -0.35;
  cao.position.set(0.42, 0, 0.62);
  cao.rotation.y = -0.5;
  g.add(cao);
  // bronze é um material só: a estátua inteira vira uma malha (o espelho d'água desenha a cena duas vezes, e as
  // centenas de peças dos três personagens pesavam)
  g.updateMatrixWorld(true);
  const pecas = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    for (const nome of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) geo.deleteAttribute(nome);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.clearGroups();
    pecas.push(geo);
  });
  const malha = new THREE.Mesh(mergeGeometries(pecas, false), bronze);
  pecas.forEach((p) => p.dispose());
  malha.castShadow = malha.receiveShadow = true;
  malha.scale.setScalar(1.1);
  pai.add(malha);
  return malha;
}

// Museu do Amanhã, estilizado: o corpo comprido e baixo no píer, a crista de lâminas em V e o balanço sobre a água
function museu(scene) {
  const g = new THREE.Group();
  const branco = std({ color: 0xe9e5dc, roughness: 0.6 }), vidro = std({ color: 0x2c3448, roughness: 0.2, metalness: 0.4 });
  caixa(g, 12, 0.6, 46, std({ color: 0x8f8a84 }), 0, -0.3, 0);                 // o píer
  caixa(g, 7, 2.6, 34, branco, 0, 1.3, 2);
  caixa(g, 7.1, 1.2, 30, vidro, 0, 1.1, 2.5);
  for (let i = 0; i < 17; i++) {
    const z = 17 - i * 2.2;
    [-1, 1].forEach((l) => {
      const lamina = caixa(g, 5, 0.18, 1.5, branco, l * 2.3, 3.5 + i * 0.03, z);
      lamina.rotation.z = -l * (0.42 + Math.sin(i * 0.6) * 0.08);
    });
  }
  const bico = caixa(g, 5.5, 0.35, 14, branco, 0, 3.2, -21);
  bico.rotation.x = -0.08;
  g.position.set(17, 0, -42);
  g.rotation.y = -0.18;
  scene.add(g);
}

// Os lados e as costas da praça, que aparecem nos closes (a câmera fica de costas para o muro): árvores copadas e
// o Edifício A Noite, a torre art déco da Praça Mauá, com as janelas acendendo no fim da tarde
function arredores(scene) {
  const r = rng(81);
  const casca = std({ color: 0x5a4430 }), folha = std({ color: 0x5c7c40, roughness: 0.9, flatShading: true });
  [[-12.5, 4], [-13, -3], [-12, -9.5], [12.5, 4], [13, -3], [12, -9.5]].forEach(([x, z]) => {
    const g = new THREE.Group();
    const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 2.8, 7), casca);
    tronco.position.y = 1.4;
    g.add(tronco);
    for (let i = 0; i < 4; i++) {
      const copa = new THREE.Mesh(new THREE.IcosahedronGeometry(1 + r() * 0.5, 0), folha);
      copa.position.set((r() - 0.5) * 1.5, 3.1 + r() * 0.9, (r() - 0.5) * 1.5);
      g.add(copa);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.position.set(x, 0, z);
    g.rotation.y = r() * 6;
    g.scale.setScalar(0.9 + r() * 0.3);
    scene.add(g);
  });
  // fachada: janelas em grade, algumas acesas (a mesma grade, só as acesas, vai no brilho)
  const acesas = new Set();
  const rj = rng(82);
  for (let i = 0; i < 16 * 32; i++) if (rj() < 0.22) acesas.add(i);
  const janelas = (soAcesas) => textura(256, 512, (ctx, w, h) => {
    ctx.fillStyle = soAcesas ? '#000000' : '#c4baa8';
    ctx.fillRect(0, 0, w, h);
    for (let fila = 0; fila < 32; fila++) for (let col = 0; col < 16; col++) {
      const acesa = acesas.has(fila * 16 + col);
      if (soAcesas && !acesa) continue;
      ctx.fillStyle = acesa ? '#ffd9a0' : '#3b3c46';
      ctx.fillRect(col * 16 + 4, fila * 16 + 4, 8, 9);
    }
  }, { repetir: true, rep: [1, 2] });
  const torre = std({ map: janelas(false), emissive: 0xffffff, emissiveMap: janelas(true), emissiveIntensity: 0.6, roughness: 0.8 });
  const topo = std({ color: 0xc4baa8, roughness: 0.8 });
  caixa(scene, 13, 46, 13, torre, 34, 23, 16, 0.4);
  caixa(scene, 9.5, 7, 9.5, torre, 34, 49.5, 16, 0.4);
  caixa(scene, 5.5, 4, 5.5, topo, 34, 55, 16, 0.4);
  caixa(scene, 0.4, 6, 0.4, topo, 34, 60, 16);
}

// navio de carga e veleiro, longe na baía
function navios(scene) {
  const casco = std({ color: 0x2a2632, roughness: 0.7 }), janela = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  [[-34, -120, 0.3, 1], [46, -150, -0.4, 0.8]].forEach(([x, z, giro, esc]) => {
    const g = new THREE.Group();
    caixa(g, 26, 2.4, 4.5, casco, 0, 0.6, 0);
    caixa(g, 4, 4, 4, casco, -9, 3.6, 0);
    [-4, 0, 4].forEach((dx) => caixa(g, 3.4, 2, 4, std({ color: [0x8a3a2a, 0x2f5a7a, 0x9a7a2a][(dx / 4 + 1) | 0] }), dx, 2.8, 0));
    [-1.2, 0, 1.2].forEach((dx) => caixa(g, 0.6, 0.4, 0.1, janela, -9 + dx, 4.6, 2.05));
    g.position.set(x, -0.6, z);
    g.rotation.y = giro;
    g.scale.setScalar(esc);
    scene.add(g);
  });
  const veleiro = new THREE.Group();
  caixa(veleiro, 4, 0.7, 1.3, std({ color: 0xe8e2d8 }), 0, 0.2, 0);
  const vela = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5.5, 3), std({ color: 0xf2ece2, side: THREE.DoubleSide }));
  vela.scale.z = 0.1;
  vela.position.set(0.2, 3.2, 0);
  veleiro.add(vela);
  veleiro.position.set(-12, -0.6, -70);
  veleiro.rotation.y = 0.6;
  scene.add(veleiro);
}

export function memorial(scene) {
  scene.fog = new THREE.Fog(0xe0907a, 55, 200);
  ceu(scene, {
    paradas: [[0, '#1b2350'], [0.4, '#5a3d78'], [0.72, '#d9707a'], [0.9, '#ffaa6a'], [1, '#ffd49a']],
    sol: { dir: [-30, 6, -70], cor: 0xffa860, tamanho: 64 },
  });
  // ao fundo: os morros de Niterói do outro lado da baía, a ponte Rio–Niterói no horizonte e os prédios do Centro
  // dos lados
  panorama(scene, {
    raio: 160, altura: 36, cor: '#8b6a8f', seed: 61, ordem: 0,
    desenhar: (ctx, W, H, r) => {
      ctx.save(); ctx.beginPath(); ctx.rect(W * 0.2, 0, W * 0.6, H); ctx.clip();
      silhueta.morros(ctx, W, H, r, { base: 0.05, amp: 0.16 });
      ctx.restore();
    },
  });
  panorama(scene, {
    raio: 130, altura: 20, cor: '#4a3858', seed: 62, ordem: 1,
    desenhar: (ctx, W, H) => {
      const x0 = W * 0.36, x1 = W * 0.64, meio = (x0 + x1) / 2;
      const deck = (x) => H * (1 - 0.075 - 0.035 * Math.max(0, 1 - Math.abs(x - meio) / (W * 0.035)));
      ctx.beginPath();
      ctx.moveTo(x0, deck(x0));
      for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, deck(x));
      for (let x = x1; x >= x0; x -= 4) ctx.lineTo(x, deck(x) + 4);
      ctx.closePath();
      ctx.fill();
      for (let x = x0 + 8; x < x1; x += 16) ctx.fillRect(x, deck(x), 2, H - deck(x));
    },
  });
  panorama(scene, {
    raio: 100, altura: 28, cor: '#33284a', seed: 63, ordem: 2,
    desenhar: (ctx, W, H, r) => {
      [[0, 0.22], [0.78, 1]].forEach(([a, b]) => {
        ctx.save(); ctx.beginPath(); ctx.rect(W * a, 0, W * (b - a), H); ctx.clip();
        silhueta.predios(ctx, W, H, r, { minH: 0.12, maxH: 0.5, janelas: 0.1 });
        ctx.restore();
      });
    },
  });
  const agua = mar(scene, { z0: -12.5, paradas: [[0, '#ffc89a'], [0.25, '#d97a7e'], [0.65, '#4a4276'], [1, '#262a58']], brilhoCor: '#ffd8a8', inclinacao: -0.3 });
  agua.position.y = -1;
  navios(scene);
  museu(scene);
  arredores(scene);

  // luz: o sol baixo sobre a baía, preenchimento frio de frente e o céu
  scene.add(new THREE.HemisphereLight(0xffc8a8, 0x2c2a48, 0.7));
  sol(scene, 0xffa060, 2.6, [-26, 9, -16]);
  const fria = new THREE.DirectionalLight(0x8ca4ff, 0.5);
  fria.position.set(8, 6, 18);
  scene.add(fria);

  // a praça e o cais com o guarda-corpo
  const ch = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), std({ map: pisoDaPraca(), roughness: 0.7 }));
  ch.rotation.x = -Math.PI / 2;
  ch.position.z = 32.5;
  ch.receiveShadow = true;
  scene.add(ch);
  const granitoClaro = std({ color: 0xb9b2a8, roughness: 0.6 }), ferro = std({ color: 0x24262c, metalness: 0.6, roughness: 0.45 });
  caixa(scene, 90, 1.2, 0.8, granitoClaro, 0, -0.55, -12.5);
  caixa(scene, 90, 0.06, 0.06, ferro, 0, 1.02, -12.3);
  for (let x = -44; x <= 44; x += 1.6) caixa(scene, 0.06, 1, 0.06, ferro, x, 0.5, -12.3);

  const reflexo = reflexoDoCeu();
  const granitoPreto = std({ color: 0x1a1b20, roughness: 0.22, metalness: 0.15, envMap: reflexo, envMapIntensity: 0.9 });
  const bronze = std({ color: 0x8d6a40, roughness: 0.38, metalness: 0.75, envMap: reflexo, envMapIntensity: 1.2 });
  const bronzeAceso = std({ color: 0xb0894f, roughness: 0.3, metalness: 0.7, envMap: reflexo, emissive: 0xff9a40, emissiveIntensity: 0.35 });

  // o muro em V com os nomes, aberto para a praça, e o obelisco com o aro
  [[-1, 'AOS QUE FICARAM', 41], [1, 'PELO CAMINHO', 42]].forEach(([l, frase, semente]) => {
    // as letras claras brilham de leve sozinhas (emissiveMap), para os nomes aparecerem com o céu escurecendo
    const mapa = muroDeNomes(frase, semente);
    const nomes = std({ map: mapa, roughness: 0.25, metalness: 0.15, envMap: reflexo, envMapIntensity: 0.7, emissive: 0xffffff, emissiveMap: mapa, emissiveIntensity: 0.22 });
    caixa(scene, 9.4, 3.2, 0.5, [granitoPreto, granitoPreto, granitoPreto, granitoPreto, nomes, granitoPreto], l * 4.6, 1.6, -7.45, -l * 0.183);
    caixa(scene, 9.5, 0.1, 0.56, bronze, l * 4.6, 3.25, -7.45, -l * 0.183);
  });
  caixa(scene, 1.6, 7.6, 1.0, granitoPreto, 0, 3.8, -8.0);
  caixa(scene, 1.9, 0.5, 1.3, granitoPreto, 0, 0.25, -8.0);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 10, 40), bronzeAceso);
  aro.position.set(0, 6.0, -7.46);
  scene.add(aro);

  // o espelho d'água: borda de granito claro, a água que reflete e a ilha com a estátua e a plaquinha
  const borda = granitoClaro;
  caixa(scene, 15, 0.3, 0.35, borda, 0, 0.15, -2.98);
  caixa(scene, 15, 0.3, 0.35, borda, 0, 0.15, -6.82);
  [-1, 1].forEach((l) => caixa(scene, 0.35, 0.3, 3.5, borda, l * 7.33, 0.15, -4.9));
  const espelho = new Reflector(new THREE.PlaneGeometry(14.3, 3.5), { clipBias: 0.003, textureWidth: 640, textureHeight: 160, color: 0x8a8f9c });
  espelho.rotation.x = -Math.PI / 2;
  espelho.position.set(0, 0.2, -4.9);
  scene.add(espelho);
  // quem está na frente do espelho (o elenco da cutscene) nunca aparece no reflexo vindo da plateia: some só
  // enquanto o espelho desenha a cena dele, o que poupa umas 450 peças por quadro
  const refletir = espelho.onBeforeRender;
  espelho.onBeforeRender = (renderer, cena, camera) => {
    const ocultos = cena.children.filter((o) => o.visible && o.userData?.armL && o.position.z > -2.8);
    ocultos.forEach((o) => { o.visible = false; });
    refletir.call(espelho, renderer, cena, camera);
    ocultos.forEach((o) => { o.visible = true; });
  };
  caixa(scene, 3.0, 1.05, 1.5, granitoPreto, 0, 0.52, -4.9);
  caixa(scene, 3.3, 0.14, 1.8, granitoPreto, 0, 1.11, -4.9);
  caixa(scene, 1.3, 0.32, 0.02, std({ map: plaqueta(), roughness: 0.4, metalness: 0.6, envMap: reflexo }), 0, 0.62, -4.14);
  const grupo = estatua(scene, bronze);
  grupo.position.set(0, 1.18, -4.95);

  // a chama eterna na frente do espelho, numa bacia de bronze
  caixa(scene, 0.9, 0.55, 0.9, granitoPreto, 0, 0.27, -2.3);
  const bacia = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.32, 0.34, 20), bronze);
  bacia.position.set(0, 0.72, -2.3);
  bacia.castShadow = true;
  scene.add(bacia);
  const chama = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.85, 8), new THREE.MeshBasicMaterial({ color: 0xffa83a }));
  chama.position.set(0, 1.3, -2.3);
  const chamaMiolo = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
  chamaMiolo.position.set(0, 1.15, -2.3);
  const luzChama = new THREE.PointLight(0xff9a3d, 30, 14, 2);
  luzChama.position.set(0, 1.6, -2.0);
  const brilhoChama = brilho(0xff9a3d, 2.6, 0.55);
  brilhoChama.position.set(0, 1.35, -2.3);
  scene.add(chama, chamaMiolo, luzChama, brilhoChama);

  // velas em cima da borda da frente, flores no chão e as coroas de flores nos cantos
  const r = rng(71);
  const posVelas = [];
  for (let i = 0; i < 20; i++) {
    const x = (i < 10 ? -6.9 : 1.3) + (i % 10) * 0.58 + (r() - 0.5) * 0.16;
    posVelas.push([x, 0.3, -2.98 + (r() - 0.5) * 0.14]);
  }
  for (let i = 0; i < 6; i++) posVelas.push([-5.5 + r() * 11, 0, -2.45 + r() * 0.3]);
  const velasUpd = velas(scene, posVelas.filter(([x, , z]) => Math.abs(x) > 0.75 || z < -2.9));
  flores(scene, [
    { x: -4.2, z: -2.55, w: 5, d: 0.3, n: 26 },
    { x: 4.2, z: -2.55, w: 5, d: 0.3, n: 26 },
  ]);
  const madeira = std({ color: 0x4a3426 }), coroa = std({ color: 0xc0485a, roughness: 0.9 });
  [-1, 1].forEach((l) => {
    const g = new THREE.Group();
    [-0.28, 0.28].forEach((dx) => caixa(g, 0.05, 1.15, 0.05, madeira, dx, 0.57, 0));
    const anel = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 8, 18), coroa);
    anel.position.y = 1.25;
    anel.castShadow = true;
    g.add(anel);
    caixa(g, 0.5, 0.12, 0.01, std({ color: 0xf0ead8 }), 0, 1.0, 0.04);
    g.position.set(l * 6.4, 0, -2.25);
    g.rotation.y = -l * 0.3;
    scene.add(g);
  });

  // bancos de granito e postes finos nos lados da praça (a cabeça acesa, sem luz de verdade: o pôr do sol ilumina)
  const lampada = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  [-1, 1].forEach((l) => {
    caixa(scene, 2.2, 0.45, 0.6, granitoClaro, l * 8.4, 0.23, 2.2, l * 0.35);
    [-9, -1].forEach((z) => {
      caixa(scene, 0.1, 4.2, 0.1, ferro, l * 10, 2.1, z);
      caixa(scene, 0.5, 0.16, 0.3, lampada, l * 10, 4.2, z);
    });
  });

  // brasas subindo da chama
  const brasas = particulas(scene, { n: 40, caixa: [1.4, 3.5, 1.4], centro: [0, 1.1, -2.3], cor: 0xffb060, subida: 0.55, deriva: 0.2, opacidade: 0.85, tamanho: 0.05 });

  return {
    // alto o bastante para ver o espelho d'água refletindo e, por cima do muro, a baía com a ponte e o museu
    plano: { pos: new THREE.Vector3(0, 4.6, 11.5), look: new THREE.Vector3(0, 1.8, -5), fov: 46 },
    atualizar(t) {
      luzChama.intensity = 27 + Math.sin(t * 13) * 4 + Math.sin(t * 31) * 2;
      chama.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 11) * 0.14, 1);
      chamaMiolo.scale.y = 1 + Math.sin(t * 14) * 0.18;
      brilhoChama.scale.setScalar(2.5 + Math.sin(t * 12) * 0.25);
      velasUpd(t);
      brasas(t);
    },
  };
}
