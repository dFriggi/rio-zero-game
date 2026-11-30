// Fase 4 – Maracanã: o estádio virou hospital de campanha e caiu. O jogador luta na metade do gramado perto
// do gol norte: tendas brancas onde dá para entrar (triagem, enfermaria, depósito), macas e caixas de remédio,
// placas de publicidade que servem de cobertura baixa, os bancos de reservas e o túnel dos jogadores.
// Em volta, a arquibancada inteira em degraus com a cobertura em anel, e dois refletores ainda acesos.
// Estilo novo (detalhe): carros com perfil, e o gramado cheio do que o hospital largou (barreiras com fita,
// colchões, malas, botijões, carrinhos e papéis), sempre em lugar livre.
import * as THREE from 'three';
import { criarMapa, std, textoNaParede } from '../kitMapa.js';
import { espalhar, barreira, fitaZebrada, colchao, malas, botijoes, carrinho, papeis, lixeira } from '../ruaRio.js';
import { bairro, TEMAS } from '../bairro.js';
import { textura } from '../../scenes/palcos-visual.js';

// gramado com faixas de corte e as linhas do campo (o centro do campo fica em z = +26). É o desenho do campo
// inteiro, sem repetir; o capim de perto vem do detalheGrama, que se repete por cima (gramaDePerto).
function gramado(half) {
  const S = 2048, metros = half * 2 + 20, px = S / metros;
  return textura(S, S, (ctx) => {
    for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? '#24401f' : '#2b4a24'; ctx.fillRect(0, (i * S) / 16, S, S / 16); }
    // manchas de capim mais seco e mais verde, para o campo não ficar liso
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * S, y = Math.random() * S, rr = 20 + Math.random() * 90;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, Math.random() < 0.5 ? 'rgba(90,96,40,0.22)' : 'rgba(20,52,18,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    const r = (n) => n * px, c = S / 2, zGol = c - r(half);   // linha do fundo no norte da arena
    ctx.strokeStyle = 'rgba(230,230,220,0.75)';
    ctx.lineWidth = r(0.12);
    ctx.strokeRect(c - r(34), zGol, r(68), r(80));                             // linha lateral e de fundo
    ctx.strokeRect(c - r(20.16), zGol, r(40.32), r(16.5));                     // grande área
    ctx.strokeRect(c - r(9.16), zGol, r(18.32), r(5.5));                       // pequena área
    ctx.beginPath(); ctx.arc(c, zGol + r(11), r(9.15), 0.65, Math.PI - 0.65); ctx.stroke();   // meia-lua
    ctx.beginPath(); ctx.arc(c, zGol + r(52.5), r(9.15), 0, Math.PI * 2); ctx.stroke();       // círculo central
    ctx.beginPath(); ctx.moveTo(0, zGol + r(52.5)); ctx.lineTo(S, zGol + r(52.5)); ctx.stroke();
    ctx.fillStyle = 'rgba(230,230,220,0.75)';
    ctx.beginPath(); ctx.arc(c, zGol + r(11), r(0.2), 0, 7); ctx.fill();
    // terra e marcas de pneu onde montaram o hospital
    ctx.fillStyle = 'rgba(60,45,30,0.5)';
    for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse(Math.random() * S, Math.random() * S, 40 + Math.random() * 120, 20 + Math.random() * 60, Math.random() * 3, 0, 7); ctx.fill(); }
  });
}

// capim de perto: folhas curtas em tons claros e escuros em volta do cinza médio (o shader multiplica por 2,
// então o cinza médio não muda a cor do campo, só soma o capim). Repete a cada METROS_CAPIM.
const METROS_CAPIM = 1.6;
function detalheGrama() {
  return textura(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * w, y = Math.random() * h, l = 3 + Math.random() * 7, a = -Math.PI / 2 + (Math.random() - 0.5) * 1.1;
      const v = Math.random();
      ctx.strokeStyle = v < 0.45 ? `rgba(40,52,30,${0.35 + Math.random() * 0.4})` : v < 0.9 ? `rgba(190,215,150,${0.25 + Math.random() * 0.35})` : `rgba(200,180,120,${0.3 + Math.random() * 0.3})`;
      ctx.lineWidth = 0.8 + Math.random() * 1.2;
      // desenha de novo nas bordas para a emenda da repetição não aparecer
      for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); ctx.stroke();
      }
    }
  }, { repetir: true });
}

// Depois do m.finalizar (que troca o material do chão pelo assado), soma o capim repetido por cima do desenho do
// campo: duas leituras em escalas diferentes para a repetição não formar grade.
function gramaDePerto(scene, mapaCampo, metros) {
  const det = detalheGrama();
  scene.traverse((o) => {
    if (!o.isMesh || o.material?.map !== mapaCampo) return;
    const mat = o.material;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.capim = { value: det };
      sh.fragmentShader = 'uniform sampler2D capim;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 uvCapim = vMapUv * ${(metros / METROS_CAPIM).toFixed(1)};
        diffuseColor.rgb *= texture2D(capim, uvCapim).rgb * 2.0 * mix(0.85, 1.15, texture2D(capim, uvCapim * 0.13 + 0.37).g);`);
    };
    mat.customProgramCacheKey = () => 'gramaDePerto';
    mat.needsUpdate = true;
  });
}

export function maracana(scene, half = 28) {
  const m = criarMapa(scene, half, { detalhe: true });
  const { bloco, solida, mats } = m;

  const mapaCampo = gramado(half);
  m.chao(new THREE.MeshStandardMaterial({ map: mapaCampo, roughness: 0.95 }), { w: half * 2 + 20 });
  m.chao(std({ color: 0x3a3530 }), { w: 260, y: -0.02 });   // pista em volta (vira escuridão)

  // --- gol norte com rede ---------------------------------------------------------------------
  const branco = std({ color: 0xe8e8e0, metalness: 0.3, roughness: 0.4 });
  const zG = -half + 1;
  [-3.66, 3.66].forEach((x) => { bloco(0.12, 2.44, 0.12, branco, x, 1.22, zG); m.circulo(x, zG, 0.2); });
  bloco(7.44, 0.12, 0.12, branco, 0, 2.44, zG);
  const rede = new THREE.MeshBasicMaterial({ color: 0xd8d8d0, wireframe: true, transparent: true, opacity: 0.35 });
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 2.4, 24, 8), rede);
  fundo.position.set(0, 1.2, zG - 1.6); fundo.rotation.x = -0.3;
  scene.add(fundo);

  // --- placas de publicidade (cobertura baixa) e bancos de reservas -------------------------
  const anuncios = [['BIOVIDA', '#0a2a1a', '#b7ff3b'], ['GUARANÁ RIO', '#2a1a0a', '#ffd23a'], ['FIQUE EM CASA', '#1a1a2a', '#e8e0c8'], ['DEFESA CIVIL 199', '#2a0a0a', '#ff8a6a']];
  // atrás do gol, com o vão do gol livre
  for (let i = 0; i < 9; i++) {
    const px = -half + 3 + i * 6.2;
    if (Math.abs(px) < 5) continue;
    const [txt, f, c] = anuncios[i % 4];
    solida(5.4, 0.95, 0.25, new THREE.MeshStandardMaterial({ map: textoNaParede([txt], { fundo: f, cor: c, fonte: 'bold 70px sans-serif', w: 512, h: 96, giro: 0 }), emissive: 0x111111 }), px, -half + 0.4, 0.48);
  }
  [-1, 1].forEach((l) => {
    for (let i = 0; i < 4; i++) solida(0.25, 0.95, 4.6, std({ color: 0x1a1a24 }), l * (half - 2.4), -12 + i * 7, 0.48);
  });
  // bancos de reservas: concha de acrílico com cadeiras
  [-10, 10].forEach((x) => {
    const acrilico = new THREE.MeshStandardMaterial({ color: 0x9ab0c0, transparent: true, opacity: 0.35, roughness: 0.1, side: THREE.DoubleSide });
    const concha = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 6, 16, 1, true, 0, Math.PI), acrilico);
    concha.rotation.z = Math.PI / 2; concha.rotation.y = Math.PI / 2;
    concha.position.set(x, 0.8, half - 1.4);
    scene.add(concha);
    for (let i = 0; i < 6; i++) m.cadeira(x - 2.5 + i, half - 1.2, Math.PI, std({ color: 0x2a4a9a }));
    m.caixas.push({ x0: x - 3, x1: x + 3, z0: half - 2.4, z1: half });
    m.ponto(x, half - 3.5);
  });

  // --- hospital de campanha: tendas onde dá para entrar ------------------------------------
  const ferro = std({ color: 0x5a5e64, metalness: 0.6 });
  const maca = (x, z, giro) => {
    const g = new THREE.Group();
    g.add(m.box(0.7, 0.08, 1.9, std({ color: 0x6a7a8a }), 0, 0.62, 0), m.box(0.65, 0.1, 1.8, std({ color: 0xe8e4dc }), 0, 0.71, 0));
    [[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]].forEach(([a, b]) => g.add(m.box(0.04, 0.6, 0.04, ferro, a, 0.3, b)));
    g.position.set(x, 0, z); g.rotation.y = giro;
    if (Math.random() < 0.3) { g.rotation.z = 1.4; g.position.y = 0.3; }
    scene.add(g);
  };
  const soro = (x, z) => {
    m.solto(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 6), ferro, x, 0.95, z);
    m.solto(new THREE.BoxGeometry(0.14, 0.22, 0.05), new THREE.MeshStandardMaterial({ color: 0xc8e0e8, transparent: true, opacity: 0.7 }), x + 0.12, 1.7, z);
  };
  const caixaRemedio = std({ color: 0xe8e4d8 });
  // a tenda é a do kit (m.tenda, refeita no retrabalho de 18/11): aqui só entram a cruz, o nome e o que tem dentro
  const cruz = new THREE.MeshStandardMaterial({ color: 0xb02020, emissive: 0x300808 });
  const tenda = ({ x, z, w, d, nome, dentro }) => {
    m.tenda({ x, z, w, d, cor: 0xdcd8cc, lado: 's', luz: 8 });
    // cruz vermelha e nome na frente, ao lado da porta (a porta fica no meio da parede sul)
    const xc = x + w / 4 + 0.45, zf = z + d / 2 + 0.06;
    m.solto(new THREE.BoxGeometry(1.0, 0.3, 0.03), cruz, xc, 1.5, zf);
    m.solto(new THREE.BoxGeometry(0.3, 1.0, 0.03), cruz, xc, 1.5, zf);
    if (nome) m.letreiro(nome, x - w / 4 - 0.45, 1.9, zf, { larg: Math.min(2.4, w / 2 - 1.4), fundo: '#e8e4dc', cor: '#2a2a2a', brilho: 0x000000 });
    dentro(x, z, w, d);
    m.ponto(x - w * 0.25, z); m.ponto(x + w * 0.25, z - d * 0.2);
  };
  tenda({ x: -14, z: -10, w: 10, d: 6, nome: 'TRIAGEM', dentro: (x, z, w, d) => {
    for (let i = 0; i < 4; i++) { maca(x - w / 2 + 1.4 + i * 2.3, z - d / 2 + 1.3, 0); soro(x - w / 2 + 2 + i * 2.3, z - d / 2 + 0.6); }
    m.mesa(x + w * 0.25, z + d * 0.15, { cadeiras: false });
  } });
  tenda({ x: 13, z: -9, w: 9, d: 7, nome: 'ENFERMARIA', dentro: (x, z, w, d) => {
    for (let i = 0; i < 3; i++) { maca(x - w / 2 + 1.2, z - d / 2 + 1.2 + i * 2.2, Math.PI / 2); maca(x + w / 2 - 1.2, z - d / 2 + 1.2 + i * 2.2, Math.PI / 2); }
    soro(x, z - 1);
  } });
  tenda({ x: -1, z: -17, w: 8, d: 5, nome: 'FARMÁCIA', dentro: (x, z, w, d) => {
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) solida(0.8, 0.5, 0.6, caixaRemedio, x - w / 2 + 1 + i * 1.9, z - d / 2 + 0.6, 0.25 + k * 0.5);
  } });
  // caixas e macas soltas no campo, a ambulância e o carro da Defesa Civil
  [[-4, 0], [6, 2], [-20, 4], [19, 6], [2, -6]].forEach(([x, z]) => {
    solida(1.2, 0.9, 1.2, std({ color: 0x5a6a4a }), x, z, 0.45);
    if (Math.random() < 0.6) solida(0.8, 0.6, 0.8, caixaRemedio, x + 0.2, z + 0.1, 1.2);
    m.ponto(x + 2, z - 1.5);
  });
  [[-8, 12, 0.4], [9, 14, -1], [16, 18, 0.3]].forEach(([x, z, g]) => maca(x, z, g));
  // ambulância: o carro branco com a faixa vermelha e o giroflex aceso no teto
  const amb = m.carro(-19, 16, 0.3, 0xe8e8e8, { taxi: false });
  amb.add(m.box(4.3, 0.16, 1.8, std({ color: 0xc02020 }), 0, 0.72, 0));
  amb.add(m.box(0.5, 0.12, 0.3, std({ color: 0x5a0a0a, emissive: 0xff2020, emissiveIntensity: 1.2 }), -0.2, 1.52, 0));
  m.carro(20, -18, 1.4, 0xd86a1e);

  // túnel dos jogadores no sul (entrada escura com a luz vermelha de emergência)
  const concreto = std({ color: 0x4a4a4e });
  [-2.6, 2.6].forEach((dx) => bloco(0.6, 3, 8, concreto, dx, 1.5, half + 3.5));
  bloco(5.8, 0.5, 8, concreto, 0, 3.25, half + 3.5);
  m.luz(0xff2a2a, 10, 8, 0, 2.6, half + 2, true);

  // --- arquibancada: degraus em volta (um torno só), cobertura em anel e refletores -----------
  const perfil = [];
  let r = half * 1.5, y = 0;   // começa fora dos cantos da arena
  perfil.push(new THREE.Vector2(r, -0.5), new THREE.Vector2(r, 2.2));
  y = 2.2;
  for (let i = 0; i < 28; i++) { perfil.push(new THREE.Vector2(r, y), new THREE.Vector2(r + 1.6, y)); r += 1.6; y += 0.9; perfil.push(new THREE.Vector2(r, y)); }
  perfil.push(new THREE.Vector2(r + 2, y), new THREE.Vector2(r + 2, -0.5));
  const assentos = textura(512, 64, (ctx, w, h) => {
    const cores = ['#2a4a9a', '#c8a020', '#e8e4dc', '#2a7a3a'];
    for (let i = 0; i < 64; i++) { ctx.fillStyle = cores[Math.floor(i / 16) % 4]; ctx.fillRect(i * 8, 0, 7, h); }
  }, { repetir: true, rep: [24, 1] });
  const arquibancada = new THREE.Mesh(new THREE.LatheGeometry(perfil, 96), new THREE.MeshStandardMaterial({ map: assentos, color: 0x5a5a60, roughness: 0.9, side: THREE.DoubleSide }));
  arquibancada.scale.set(1.15, 1, 1);
  arquibancada.receiveShadow = true;
  scene.add(arquibancada);
  const anel = new THREE.Mesh(new THREE.RingGeometry(r - 22, r + 4, 96, 1), std({ color: 0xc8c8c4, side: THREE.DoubleSide, roughness: 0.7 }));
  anel.rotation.x = -Math.PI / 2;
  anel.scale.set(1.15, 1, 1);
  anel.position.set(0, y + 8, 0);
  scene.add(anel);
  // placar
  const placar = new THREE.Mesh(new THREE.PlaneGeometry(18, 5), new THREE.MeshBasicMaterial({ map: textoNaParede(['RIO 0 x 0 G-7', 'JOGO SUSPENSO'], { fundo: '#0a0a0a', cor: '#ffb040', fonte: 'bold 60px monospace', w: 1024, h: 288, giro: 0 }) }));
  placar.position.set(0, 30, -half - 34);
  scene.add(placar);
  // refletores: torres com painéis; dois ainda ligados (um falhando)
  const painel = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
  const apagado = std({ color: 0x2a2a2e });
  [[-48, -56], [48, -56], [-48, 56], [48, 56]].forEach(([x, z], i) => {
    const ligado = i < 2;
    for (let k = 0; k < 6; k++) bloco(1.2, 0.8, 0.3, ligado ? painel : apagado, x + (k % 3 - 1) * 1.3, 38 + Math.floor(k / 3) * 0.9, z, false);
    if (ligado) {
      const s = new THREE.SpotLight(0xfff2d8, 900, 120, 0.5, 0.6, 1.2);
      s.position.set(x, 38, z);
      s.target.position.set(x * 0.2, 0, z * 0.1);
      scene.add(s, s.target);
      s.userData = { base: 900, falha: i === 1 };
      m.lamps.push(s);
    }
  });
  m.ponto(-half + 4, half - 4); m.ponto(half - 4, half - 4); m.ponto(-half + 4, -half + 6); m.ponto(half - 4, -half + 6);

  // em volta do centro: quarteirões gerados no estilo do lugar (mapa grande e leve)
  espalhar(m, {
    area: [-26, 26, -26, 26], n: 22,
    itens: [
      [2, 1.4, (mm, x, z) => { const g = Math.random() * 3; barreira(mm, x, z, g); fitaZebrada(mm, [x + Math.cos(g) * 1.2, z - Math.sin(g) * 1.2], [x + Math.cos(g) * 3.2, z - Math.sin(g) * 3.2]); }],
      [3, 1.1, (mm, x, z) => colchao(mm, x, z)],
      [2, 0.8, (mm, x, z) => malas(mm, x, z, 1 + Math.floor(Math.random() * 3))],
      [1.5, 0.7, (mm, x, z) => botijoes(mm, x, z, 2 + Math.floor(Math.random() * 3))],
      [1, 0.7, (mm, x, z) => carrinho(mm, x, z)],
      [1, 0.4, (mm, x, z) => lixeira(mm, x, z)],
    ],
  });
  papeis(m, -26, 26, -26, 26, 70);

  bairro(m, TEMAS.maracana, { nucleo: 29 });
  m.ceuNoturno({ lua: [30, 80, -100], estrelas: 200, cores: { topo: '#0a0e24', horizonte: '#30344e', brilho: '#fff0c8' } });
  const mundo = m.finalizar({ fundo: 0x0a0c14, neblina: [24, 120], hemi: [0x4a5070, 0x10140c, 0.45], lua: [0x9fb4ff, 0.5] });
  gramaDePerto(scene, mapaCampo, half * 2 + 20);
  return mundo;
}
