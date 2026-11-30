// Construtor de humanoides (Rafael, aliados, civis e zumbis), todo em código.
// Grupo hierárquico articulado com formas arredondadas: quadril, cintura e peito com cantos suaves, braços e
// pernas em cápsula, cotovelo e joelho, mão com quatro dedos e polegar, sapato com sola, e roupa em camadas
// (camisa, jaqueta aberta com lapelas, gola, cinto com fivela, bolsos, barra da calça).
// Zumbis (zumbi: true): corcunda, roupa rasgada, manga faltando, pele manchada, cabeça caída e manco.
// Camada de detalhe (ligada em todos; detalhe: false desliga), só somada por cima das peças de sempre: aba nos
// bolsos, o fecho da jaqueta (zíper com barra canelada ou botões), passantes e fivela vazada no cinto, bolsos e
// costura da calça e o calçado (tênis com cadarço e faixa, sapato social ou coturno de cano alto). Nos zumbis:
// dentes, unhas, camisa para fora com a barra em trapos, trapos da manga, ponta do cinto solta, pálpebra caída,
// tufos na falha do cabelo e, sorteados, o joelho furado e os dedos saindo do sapato. Custa umas 4 malhas a mais
// por zumbi. O que cada personagem do elenco carrega por cima (mochila, colete, crachá...) fica em palcos.js.
// As medidas gerais (altura, cabeça em y = 2,1, cubo do rosto de 0,44) são as de antes, para as câmeras e os
// rostos das cutscenes continuarem certos. As geometrias são compartilhadas entre todos (leve com muitos zumbis).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { material } from '../world/texturasDetalhe.js';
import { animarAndar } from './andar.js';

// Contorno de luz (fresnel): as bordas do corpo acendem no tom do céu, então o personagem se destaca no escuro
// sem nenhuma luz a mais, e o lado virado para a câmera ganha um preenchimento leve (rosto legível com a lua
// atrás). Vale para todo material de personagem (o programa de shader é um só).
export function comContorno(m, forca = 0.5) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float rzFrente = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
  float rzRim = 1.0 - rzFrente;
  totalEmissiveRadiance += vec3(0.42, 0.48, 0.72) * pow(rzRim, 2.6) * ${forca.toFixed(2)};
  // preenchimento do lado da câmera: rosto e roupa legíveis mesmo com a lua atrás do personagem
  totalEmissiveRadiance += diffuseColor.rgb * (0.05 + 0.16 * rzFrente);`);
  };
  m.customProgramCacheKey = () => `rz-contorno-${forca.toFixed(2)}`;
  return m;
}
// tons muito escuros sobem um pouco (roupa preta vira mancha preta à noite)
const legivel = (hex) => { const c = new THREE.Color(hex); const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; if (l < 0.03) c.multiplyScalar(Math.min(3, 0.03 / Math.max(l, 0.004))); return c; };
const std = (color, o = {}) => comContorno(new THREE.MeshStandardMaterial({ color: legivel(color), roughness: 0.82, metalness: 0.02, ...o }));
const escurecer = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// materiais divididos entre todos os zumbis do mesmo tipo (criar material novo a cada zumbi faz a placa
// montar tudo de novo no primeiro desenho e engasga a onda). Não são liberados quando um zumbi sai.
const MATS = new Map();
export function matFixo(chave, fazer) {
  if (!MATS.has(chave)) { const m = fazer(); if (m.userData) m.userData.fixo = true; MATS.set(chave, m); }
  return MATS.get(chave);
}

// cache de geometrias: a mesma forma é criada uma vez só
const GEO = new Map();
const geo = (chave, fazer) => { if (!GEO.has(chave)) GEO.set(chave, fazer()); return GEO.get(chave); };
const arred = (w, h, d, r = 0.05) => geo(`r${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const caps = (r, l) => geo(`c${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 3, 10));
const caixa = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));

function peca(g, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.peca = true;
  return m;
}

// Junta as peças paradas de cada articulação numa malha só por material (um zumbi cai de ~60 para ~25 desenhos).
// As articulações (pivôs, joelho, cotovelo, cabeça, tronco) continuam separadas e animam igual; enfeites que
// animam sozinhos (visuaisZumbi.js) não são peças e ficam de fora. A geometria juntada fica no cache.
export function compactarHumanoide(g) {
  const nos = [];
  g.traverse((o) => { if (o.children.some((c) => c.isMesh && c.userData.peca)) nos.push(o); });
  for (const no of nos) {
    const grupos = new Map();
    for (const c of no.children) {
      if (!c.isMesh || !c.userData.peca) continue;
      if (!grupos.has(c.material)) grupos.set(c.material, []);
      grupos.get(c.material).push(c);
    }
    for (const [mat, pecas] of grupos) {
      if (pecas.length < 2) continue;
      const chave = 'j' + pecas.map((p) => { p.updateMatrix(); return p.geometry.uuid + p.matrix.elements.map((v) => v.toFixed(3)).join(','); }).join('|');
      const merged = geo(chave, () => mergeGeometries(pecas.map((p) => { const gg = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone(); gg.applyMatrix4(p.matrix); return gg; }), false));
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      pecas.forEach((p) => no.remove(p));
      no.add(m);
    }
  }
  return g;
}

export function createHumanoid(o = {}) {
  const {
    skin = 0xe0b48c, shirt = 0x4a5568, pants = 0x2b3a67, shoes = 0x1a1a1a,
    hair = 0x2b1b12, eyes = 0x111111, scale = 1, armsForward = false, zumbi = armsForward,
    jaqueta = !armsForward,      // jaqueta aberta por cima da camisa (pessoas); os zumbis só de camisa
    cache = null,                // zumbis: nome do tipo; os materiais que não mudam são divididos entre todos
    pelePropria = false,         // a pele muda sozinha (explosivo, Vilela): não divide
    detalhe = true,              // camada extra de detalhe (false: só as peças de sempre)
    rasgos = null,               // zumbi com detalhe: { joelho, dedos } = -1, 0 ou 1 (qual perna); sem isso, sorteia
    fecho = 'ziper',             // jaqueta: 'ziper' (com barra canelada e botão de pressão nos bolsos) ou 'botoes'
    calcado = 'tenis',           // pessoas: 'tenis', 'social' ou 'coturno'
  } = o;
  // camisa e olhos são sempre de cada um (piscam com o tiro, brilham queimando, acendem antes do golpe)
  const fixo = (nome, fazer) => (cache && !(nome === 'skin' && pelePropria) ? matFixo(`${cache}:${nome}`, fazer) : fazer());

  const mats = {
    // pele, camisa e calça com textura e relevo (trama do tecido, jeans; nos zumbis, pele podre e roupa encardida)
    // zumbi: relevo forte na pele (feridas, veias) e no tecido rasgado; pessoas com relevo leve
    skin: fixo('skin', () => comContorno(material(zumbi ? 'peleZumbi' : 'pele', { cor: legivel(skin), repetir: [1, 1], aspereza: zumbi ? 0.9 : 0.72, relevo: zumbi ? 0.7 : 0.35 }))),
    shirt: comContorno(material(zumbi ? 'encardido' : 'tecido', { cor: legivel(shirt), repetir: [2, 2], aspereza: 0.95, relevo: zumbi ? 0.6 : 0.5 })),
    pants: fixo('pants', () => comContorno(material('jeans', { cor: legivel(pants), repetir: [2, 2], aspereza: 0.95, relevo: 0.5 }))),
    shoes: fixo('shoes', () => std(shoes, { roughness: 0.55 })),
    hair: fixo('hair', () => std(hair, { roughness: 0.95 })),
    // olhos dos zumbis com um brilho fraco o tempo todo (acendem forte antes do golpe)
    eyes: std(eyes, zumbi ? { emissive: eyes, emissiveIntensity: 0.6 } : {}),
    sola: fixo('sola', () => std(0x2a2622)), detalhe: fixo('detalhe', () => std(escurecer(shirt, 0.7))), cinto: fixo('cinto', () => std(0x3a2a1e, { roughness: 0.5 })),
    calcaEscura: fixo('calcaEscura', () => std(escurecer(pants, 0.72))), ferida: fixo('ferida', () => std(escurecer(skin, 0.55), { roughness: 0.95 })),
    camisa: fixo('camisa', () => std(jaqueta ? 0xd8d2c4 : shirt)), metal: fixo('metal', () => std(0xb8a468, { metalness: 0.25, roughness: 0.6 })),
    boca: fixo('boca', () => std(0x1a0f0f)),
    ...(detalhe && !zumbi ? { cadarco: fixo('cadarco', () => std(calcado === 'coturno' ? 0x5a4632 : 0xd8d2c4)) } : {}),
    ...(detalhe && zumbi ? { dente: fixo('dente', () => std(0xc9bc8a, { roughness: 0.5 })) } : {}),
  };
  const g = new THREE.Group();
  // rasgos sorteados do zumbi (camada de detalhe): joelho da calça furado e sapato aberto, cada um numa perna.
  // Só escolhas fechadas (qual perna), para a malha juntada de cada combinação ficar no cache.
  const umLado = () => (Math.random() < 0.5 ? -1 : 1);
  const rasgo = zumbi && detalhe ? (rasgos ?? { joelho: Math.random() < 0.5 ? umLado() : 0, dedos: Math.random() < 0.4 ? umLado() : 0 }) : null;

  // perna: coxa → joelho (pivô) → canela → sapato arredondado com sola
  const leg = (x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.95, 0);
    pivot.add(peca(caps(0.145, 0.24), mats.pants, 0, -0.22, 0));
    const joelho = new THREE.Group();
    joelho.position.y = -0.45;
    joelho.add(
      peca(caps(0.125, 0.24), mats.pants, 0, -0.2, 0),
      peca(arred(0.27, 0.06, 0.28, 0.02), mats.calcaEscura, 0, -0.38, 0),
      peca(arred(0.28, 0.13, 0.42, 0.05), mats.shoes, 0, -0.44, 0.05),
      peca(arred(0.3, 0.04, 0.44, 0.015), mats.sola, 0, -0.505, 0.05),
    );
    if (detalhe) {
      const fora = Math.sign(x);
      // costura do lado de fora da calça e calcanhar de borracha. Na coxa, só nas pessoas: no zumbi seria um
      // desenho a mais por perna (a cor escura da calça não está nesse pedaço), e são trinta zumbis na tela
      if (!zumbi) pivot.add(peca(caixa(0.014, 0.34, 0.014), mats.calcaEscura, fora * 0.142, -0.22, 0));
      const social = !zumbi && calcado === 'social', coturno = !zumbi && calcado === 'coturno';
      joelho.add(peca(caixa(0.014, 0.26, 0.014), mats.calcaEscura, fora * 0.122, -0.2, 0));
      if (!social) joelho.add(peca(caixa(0.07, 0.07, 0.02), mats.sola, 0, -0.41, -0.165));
      if (rasgo?.dedos === fora) {
        // sapato aberto na frente (a borda escura do rasgo) com os dedos para fora
        joelho.add(peca(caixa(0.24, 0.075, 0.02), mats.sola, 0, -0.465, 0.255));
        [-0.08, -0.028, 0.024, 0.074].forEach((dx, i) => joelho.add(peca(caixa(i === 3 ? 0.04 : 0.048, 0.048, 0.06), mats.skin, dx, -0.47, 0.275)));
      } else if (social) {
        // sapato social: a vira costurada em cima da sola e a linha da biqueira
        joelho.add(peca(arred(0.29, 0.022, 0.43, 0.008), mats.sola, 0, -0.476, 0.05), peca(caixa(0.22, 0.012, 0.014), mats.sola, 0, -0.374, 0.175));
      } else {
        joelho.add(peca(arred(0.29, 0.06, 0.11, 0.025), mats.sola, 0, -0.47, 0.215));   // biqueira
      }
      if (!zumbi && calcado === 'tenis') {
        // tênis: dois laços do cadarço (o resto some embaixo da barra) e a faixa dos lados
        [0.165, 0.2].forEach((z) => joelho.add(peca(caixa(0.1, 0.014, 0.022), mats.cadarco, 0, -0.372, z)));
        [-1, 1].forEach((l) => joelho.add(peca(caixa(0.01, 0.035, 0.22), mats.cadarco, l * 0.142, -0.445, 0.05)));
      }
      if (coturno) {
        // coturno: cano por cima da barra da calça, borda acolchoada e o cadarço subindo pela frente do cano
        joelho.add(peca(arred(0.285, 0.2, 0.3, 0.05), mats.shoes, 0, -0.31, 0), peca(arred(0.295, 0.035, 0.315, 0.015), mats.sola, 0, -0.205, 0));
        [-0.38, -0.33, -0.28, -0.235].forEach((y) => joelho.add(peca(caixa(0.11, 0.012, 0.012), mats.cadarco, 0, y, 0.152)));
        joelho.add(peca(caixa(0.1, 0.014, 0.022), mats.cadarco, 0, -0.372, 0.18));
      }
      if (rasgo?.joelho === fora) {
        // calça furada no joelho: a pele aparece num furo torto, com fiapos do tecido em cima e embaixo
        const furo = peca(arred(0.15, 0.11, 0.03, 0.012), mats.ferida, -0.01, -0.1, 0.112);
        furo.rotation.z = 0.12;
        joelho.add(furo, peca(caixa(0.07, 0.05, 0.03), mats.ferida, 0.05, -0.155, 0.11));
        [[-0.05, -0.04], [0.02, -0.035], [-0.03, -0.16], [0.075, -0.19]].forEach(([dx, dy]) => joelho.add(peca(caixa(0.022, 0.04, 0.012), mats.pants, dx, dy, 0.124)));
      }
    }
    pivot.add(joelho);
    pivot.userData.joelho = joelho;
    g.add(pivot);
    return pivot;
  };

  // mão: palma arredondada, quatro dedos e o polegar
  const mao = (lado) => {
    const m = new THREE.Group();
    m.add(peca(arred(0.15, 0.12, 0.16, 0.035), mats.skin, 0, 0, 0));
    for (let i = 0; i < 4; i++) m.add(peca(caps(0.019, 0.07), mats.skin, 0, -0.1, -0.055 + i * 0.037));
    const polegar = peca(caps(0.022, 0.06), mats.skin, -lado * 0.075, -0.04, 0.05);
    polegar.rotation.z = lado * 0.5;
    m.add(polegar);
    return m;
  };

  // braço: ombro (pivô) → braço → cotovelo (pivô) → antebraço → punho → mão
  const arm = (x, semManga = false) => {
    const lado = Math.sign(x);
    const roupa = semManga ? mats.skin : jaqueta ? mats.shirt : mats.shirt;
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.74, 0);
    pivot.add(peca(arred(0.25, 0.17, 0.27, 0.07), semManga ? mats.ferida : mats.shirt, 0, -0.02, 0));
    pivot.add(peca(caps(0.105, 0.22), roupa, 0, -0.2, 0));
    if (semManga && detalhe) {
      // trapos da manga arrancada, pendurados embaixo do ombro
      [[0.018, 0.1, 0.09, lado * 0.112, -0.13, 0, lado * 0.12], [0.08, 0.075, 0.018, 0.01, -0.12, 0.112, -0.1], [0.09, 0.11, 0.018, -0.01, -0.14, -0.112, 0.15]].forEach(([w, h, d, px, py, pz, rz]) => {
        const t = peca(caixa(w, h, d), mats.shirt, px, py, pz);
        t.rotation.z = rz;
        pivot.add(t);
      });
    }
    const cotovelo = new THREE.Group();
    cotovelo.position.y = -0.38;
    cotovelo.add(peca(caps(0.095, 0.2), roupa, 0, -0.15, 0));
    cotovelo.add(peca(caps(0.1, 0.02), semManga ? mats.ferida : mats.detalhe, 0, -0.29, 0));
    const m = mao(lado);
    m.position.y = -0.38;
    cotovelo.add(m);
    // zumbi: unhas compridas e escuras, presas nas costas da ponta dos dedos e passando um pouco da ponta.
    // Ficam no antebraço, e não na mão, para juntar com a mesma cor que o punho já usa (um desenho a menos)
    if (zumbi && detalhe) for (let i = 0; i < 4; i++) cotovelo.add(peca(caixa(0.016, 0.05, 0.028), mats.ferida, lado * 0.012, -0.542, -0.055 + i * 0.037));
    pivot.add(cotovelo);
    pivot.userData.cotovelo = cotovelo;
    g.add(pivot);
    return pivot;
  };

  // tronco: quadril, cinto com fivela, cintura, peito, gola e, nas pessoas, a jaqueta aberta com lapelas
  const tronco = new THREE.Group();
  tronco.position.y = 0.95;
  const camisa = jaqueta ? mats.camisa : mats.shirt;
  tronco.add(
    peca(arred(0.66, 0.24, 0.38, 0.08), mats.pants, 0, 0.07, 0),
    peca(arred(0.68, 0.07, 0.4, 0.03), mats.cinto, 0, 0.2, 0),
    peca(caixa(0.09, 0.06, 0.02), mats.metal, 0, 0.2, 0.205),
    peca(arred(0.62, 0.32, 0.37, 0.09), camisa, 0, 0.38, 0),
  );
  const peito = peca(arred(0.74, 0.44, 0.41, 0.1), camisa, 0, 0.72, 0);
  tronco.add(peito);
  if (jaqueta) {
    // jaqueta: dois painéis da frente (aberta no meio), costas, lapelas e bolsos
    [-1, 1].forEach((l) => {
      tronco.add(peca(arred(0.3, 0.74, 0.06, 0.025), mats.shirt, l * 0.23, 0.58, 0.2));
      const lapela = peca(caixa(0.1, 0.24, 0.02), mats.detalhe, l * 0.13, 0.82, 0.235);
      lapela.rotation.z = l * 0.35;
      tronco.add(lapela, peca(arred(0.13, 0.11, 0.02, 0.01), mats.detalhe, l * 0.24, 0.42, 0.235));
    });
    tronco.add(peca(arred(0.78, 0.74, 0.06, 0.025), mats.shirt, 0, 0.58, -0.2));
    // laterais da jaqueta, ligando a frente às costas: sem elas a camisa clara aparecia inteira de lado
    [-1, 1].forEach((l) => tronco.add(peca(arred(0.04, 0.74, 0.42, 0.015), mats.shirt, l * 0.362, 0.58, 0)));
    // ombros da jaqueta, do lado da gola até o braço: fecham o vão de cima, onde a camisa também aparecia
    [-1, 1].forEach((l) => tronco.add(peca(arred(0.2, 0.04, 0.44, 0.015), mats.shirt, l * 0.285, 0.94, 0)));
    tronco.add(peca(arred(0.42, 0.08, 0.36, 0.03), mats.detalhe, 0, 0.96, -0.02));   // gola
    if (detalhe) {
      // aba nos bolsos e o fecho: zíper aberto nas duas bordas, com botão de pressão nos bolsos e barra canelada
      // embaixo (jaqueta), ou três botões na borda da frente esquerda (paletó, jaleco, casaco de lã)
      [-1, 1].forEach((l) => tronco.add(peca(arred(0.15, 0.05, 0.022, 0.01), mats.shirt, l * 0.24, 0.47, 0.25)));
      if (fecho === 'botoes') {
        [0.32, 0.46, 0.6].forEach((y) => tronco.add(peca(caixa(0.026, 0.026, 0.01), mats.detalhe, -0.11, y, 0.235)));
      } else {
        [-1, 1].forEach((l) => tronco.add(
          peca(caixa(0.014, 0.7, 0.012), mats.metal, l * 0.086, 0.58, 0.232),
          peca(caixa(0.022, 0.022, 0.008), mats.metal, l * 0.24, 0.462, 0.264),
          peca(arred(0.31, 0.045, 0.075, 0.02), mats.detalhe, l * 0.23, 0.23, 0.2),
          peca(arred(0.05, 0.045, 0.43, 0.02), mats.detalhe, l * 0.362, 0.23, 0),
        ));
        tronco.add(
          peca(caixa(0.022, 0.05, 0.008), mats.metal, -0.086, 0.27, 0.242),            // puxador do zíper
          peca(arred(0.8, 0.045, 0.075, 0.02), mats.detalhe, 0, 0.23, -0.2),
        );
      }
    }
  } else {
    tronco.add(peca(arred(0.36, 0.06, 0.3, 0.02), mats.detalhe, 0, 0.95, 0.02));
    tronco.add(peca(arred(0.15, 0.13, 0.02, 0.01), mats.detalhe, -0.2, 0.74, 0.21));
  }
  if (zumbi) {
    // rasgos na camisa (pele escura aparecendo) e manchas, sem sangue
    [[0.18, 0.62, 0.212, 0.16, 0.12], [-0.24, 0.42, 0.192, 0.12, 0.1], [0.05, 0.36, -0.192, 0.2, 0.14], [-0.1, 0.85, 0.208, 0.1, 0.06]].forEach(([x, y, z, w, h]) => {
      tronco.add(peca(caixa(w, h, 0.02), mats.ferida, x, y, z));
    });
    if (detalhe && !jaqueta) {
      // camisa para fora da calça: a barra cobre o cinto e acaba em pedaços rasgados de largura e comprimento
      // diferentes, na frente e atrás (o chefe de paletó fica sem). [x, largura, comprimento, giro, frente/costas]
      tronco.add(peca(arred(0.64, 0.07, 0.45, 0.03), mats.shirt, 0, 0.25, 0));
      [[-0.25, 0.1, 0.17, 0.1, 1], [-0.15, 0.12, 0.09, -0.05, 1], [-0.03, 0.09, 0.2, 0.06, 1], [0.08, 0.13, 0.12, -0.08, 1], [0.21, 0.1, 0.22, 0.12, 1],
        [-0.2, 0.14, 0.13, 0.06, -1], [-0.05, 0.11, 0.2, -0.1, -1], [0.1, 0.12, 0.1, 0.04, -1], [0.23, 0.09, 0.17, -0.12, -1]].forEach(([x, w, h, rz, lado]) => {
        const t = peca(caixa(w, h, 0.024), mats.shirt, x, 0.24 - h / 2, lado * 0.212);
        t.rotation.z = rz;
        tronco.add(t);
      });
      const ponta = peca(caixa(0.05, 0.13, 0.016), mats.cinto, -0.13, 0.13, 0.21);
      ponta.rotation.z = 0.25;
      tronco.add(ponta);
    }
  }
  if (detalhe && !zumbi) {
    // passantes e fivela vazada no cinto; boca dos bolsos da frente e bolsos de trás na calça (no zumbi a
    // camisa para fora cobre o cinto)
    [[-0.27, 1], [-0.12, 1], [0.12, 1], [0.27, 1], [-0.15, -1], [0.15, -1]].forEach(([x, lado]) => tronco.add(peca(caixa(0.03, 0.09, 0.014), mats.calcaEscura, x, 0.2, lado * 0.205)));
    tronco.add(peca(caixa(0.05, 0.026, 0.01), mats.cinto, 0, 0.2, 0.216));
    [-1, 1].forEach((l) => {
      const fenda = peca(caixa(0.014, 0.12, 0.012), mats.calcaEscura, l * 0.22, 0.09, 0.19);
      fenda.rotation.z = l * 0.45;
      tronco.add(fenda, peca(arred(0.14, 0.13, 0.02, 0.01), mats.calcaEscura, l * 0.15, 0.06, -0.192));
    });
  }
  const torso = peito;   // compatibilidade: as cutscenes "respiram" mexendo no torso

  const neck = peca(caps(0.085, 0.08), mats.skin, 0, 1.97, 0);

  const head = new THREE.Group();
  head.position.y = 2.1;
  const skull = peca(arred(0.44, 0.46, 0.44, 0.15), mats.skin);
  const queixo = peca(arred(0.36, 0.1, 0.38, 0.04), mats.skin, 0, -0.23, 0.02);
  const hairTop = peca(arred(0.49, 0.17, 0.49, 0.07), mats.hair, 0, 0.23, -0.005);
  const hairBack = peca(arred(0.49, 0.32, 0.12, 0.05), mats.hair, 0, 0.07, -0.19);
  const eyeL = peca(caixa(0.07, 0.07, 0.04), mats.eyes, -0.1, 0.02, 0.222);
  const eyeR = peca(caixa(0.07, 0.07, 0.04), mats.eyes, 0.1, 0.02, 0.222);
  head.add(skull, queixo, hairTop, hairBack, eyeL, eyeR);
  if (zumbi) {
    // olheiras fundas, nariz, orelhas, boca aberta, falha no cabelo e mancha na testa
    [-0.1, 0.1].forEach((x) => head.add(peca(caixa(0.11, 0.04, 0.02), mats.ferida, x, 0.07, 0.222)));
    head.add(peca(arred(0.06, 0.1, 0.07, 0.02), mats.ferida, 0, -0.04, 0.24));
    [-1, 1].forEach((l) => head.add(peca(arred(0.05, 0.11, 0.08, 0.02), mats.skin, l * 0.235, 0, 0)));
    head.add(peca(caixa(0.16, 0.08, 0.02), mats.boca, 0.02, -0.13, 0.222));
    head.add(peca(caixa(0.12, 0.08, 0.02), mats.ferida, 0.12, 0.16, 0.222));
    hairTop.scale.x = 0.7;
    hairTop.position.x = -0.07;
    if (detalhe) {
      // dentes tortos (falta um em cima), pálpebra caída num olho e tufos soltos na falha do cabelo
      [-0.04, -0.01, 0.05, 0.08].forEach((x) => head.add(peca(caixa(0.026, 0.03, 0.012), mats.dente, x, -0.103, 0.236)));
      [-0.025, 0.035, 0.065].forEach((x) => head.add(peca(caixa(0.024, 0.024, 0.012), mats.dente, x, -0.158, 0.236)));
      head.add(peca(caixa(0.085, 0.035, 0.02), mats.skin, 0.1, 0.045, 0.235));
      const tufo = peca(arred(0.07, 0.05, 0.08, 0.02), mats.hair, 0.16, 0.215, 0.06);
      tufo.rotation.z = -0.3;
      const fio = peca(caixa(0.025, 0.1, 0.025), mats.hair, 0.19, 0.215, -0.06);
      fio.rotation.z = -0.5;
      head.add(tufo, fio);
    }
  }

  g.add(tronco, neck, head);
  const legL = leg(-0.17), legR = leg(0.17);
  const armL = arm(-0.47), armR = arm(0.47, zumbi);   // o zumbi perdeu a manga direita

  if (zumbi) {
    tronco.rotation.x = 0.16;
    head.position.z = 0.1;
    head.rotation.x = 0.18;
    neck.position.z = 0.06;
  }
  if (armsForward) { armL.rotation.x = -1.2; armR.rotation.x = -0.75; }

  g.scale.setScalar(scale);
  g.userData = {
    armL, armR, legL, legR, head, neck, torso, tronco, mats, armsForward, zumbi, detalhe, aiming: false,
    phase: Math.random() * 6.28, manco: zumbi ? 0.5 + Math.random() * 0.5 : 0,
  };
  return g;
}

// move01: 0 = parado, 1 = andando
// Andar, correr e ficar parado: andar.js (passo pela velocidade de verdade, quadril e ombros, jeito de cada zumbi)
export function animateHumanoid(g, t, move01) {
  animarAndar(g, t, move01);
}

// Libera só os materiais: as geometrias ficam no cache e são reaproveitadas pelos próximos personagens.
export function disposeObject(obj) {
  const compartilhadas = new Set(GEO.values());
  obj.traverse((c) => {
    if (c.geometry && !compartilhadas.has(c.geometry) && !c.geometry.userData.compartilhada) c.geometry.dispose();   // compartilhada: dividida entre zumbis
    if (c.material) (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => { if (!m.userData.fixo) m.dispose(); });
  });
}
