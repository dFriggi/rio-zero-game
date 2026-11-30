// Palcos das cutscenes (área 4): os cenários onde os personagens conversam (laboratório, garagem, memorial, base,
// Cristo e homenagem) e o elenco: o Humanoid com o look, o rosto e o figurino de cada personagem.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { concretoTexture, madeiraTexture } from '../world/textures.js';
import { material } from '../world/texturasDetalhe.js';
import { createHumanoid, comContorno, matFixo } from '../entities/Humanoid.js';
import { enfeitarBase, barrilComFogo, chamaFogueira, pisoGasto, cidadeEmRuinas } from './palcoBase.js';
import { garagem } from './palcoGaragem.js';
import { homenagem } from './palcoHomenagem.js';
import { memorial } from './palcoMemorial.js';
import { aliviarSombras } from '../core/qualidade.js';
import { criarCristo } from '../world/cristo.js';
import { textura, rng, brilho, ceu, panorama, silhueta, mar, particulas, sol, lua, estrelas, colunasFumaca, claraoFogo } from './palcos-visual.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });

function bloco(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function chao(scene, mat, tamanho = 40) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(tamanho, tamanho), mat);
  p.rotation.x = -Math.PI / 2;
  p.receiveShadow = true;
  scene.add(p);
}

// --- Looks do elenco --------------------------------------------
export const LOOKS = {
  rafael: { shirt: 0x2d3748, pants: 0x3b5998, hair: 0x2b1b12 },
  marcos: { skin: 0xc68642, shirt: 0x556b2f, pants: 0x3d3d3d, hair: 0x1a1a1a, calcado: 'coturno' },
  helena: { shirt: 0xf1f5f9, pants: 0x334155, hair: 0x5b3a29, skin: 0xf0c8a0, fecho: 'botoes' },
  zeca: { shirt: 0xf59e0b, pants: 0x1e293b, hair: 0x111111 },
  cida: { shirt: 0xdb2777, pants: 0x7c2d12, hair: 0xd1d5db, fecho: 'botoes', calcado: 'social' },
  vilela: { shirt: 0x1f2937, pants: 0x111827, hair: 0x9ca3af, fecho: 'botoes', calcado: 'social' },
};

// Rosto para o close-up: sobrancelhas, nariz, boca (anima ao falar), orelhas e um traço marcante por personagem.
// Fica aqui, e não no Humanoid, porque só as cutscenes chegam tão perto. A área 5 pode trocar tudo pela arte final.
function detalharRosto(p, id) {
  const { head, mats } = p.userData;
  const matCor = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
  const add = (w, h, d, mat, x, y, z) => { const b = bloco(w, h, d, mat, x, y, z); head.add(b); return b; };
  const peleEscura = matCor(mats.skin.color.clone().multiplyScalar(0.82));
  const branco = matCor(0xf4f4f0, { roughness: 0.5 });
  const labio = matCor(0x7a2f2f);
  const armacao = matCor(0x15151a, { metalness: 0.4 });

  // olhos (branco atrás da pupila), sobrancelhas, nariz, orelhas, franja e costeletas
  // olhos e sobrancelhas ficam guardados para a cutscene fazer piscar e mudar a expressão (atuacao.js)
  const olhos = [-1, 1].map((l) => add(0.13, 0.085, 0.02, branco, l * 0.1, 0.02, 0.222));
  head.children.forEach((c) => { if (c.material === mats.eyes) olhos.push(c); });
  p.userData.olhos = olhos;
  p.userData.sobrancelhas = [];
  const sobr = (inc) => [-1, 1].forEach((l) => {
    const b = add(0.13, 0.03, 0.04, mats.hair, l * 0.1, 0.1, 0.226);
    b.rotation.z = l * inc;
    b.userData.y0 = b.position.y;
    b.userData.rz0 = b.rotation.z;
    p.userData.sobrancelhas.push(b);
  });
  add(0.06, 0.11, 0.08, peleEscura, 0, -0.04, 0.25);
  [-1, 1].forEach((l) => add(0.04, 0.1, 0.08, mats.skin, l * 0.24, 0, 0));
  add(0.48, 0.09, 0.06, mats.hair, 0, 0.19, 0.215);
  [-1, 1].forEach((l) => add(0.05, 0.18, 0.1, mats.hair, l * 0.245, 0.1, -0.05));
  const boca = add(0.14, 0.03, 0.025, labio, 0, -0.13, 0.224);
  p.userData.boca = boca;
  const barba = (cor, larg, alt, y) => add(larg, alt, 0.03, matCor(cor), 0, y, 0.213);
  const oculos = (cor = armacao) => [-1, 1].forEach((l) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 6, 16), cor);
    t.position.set(l * 0.1, 0.02, 0.25);
    head.add(t);
  });
  if (p.userData.detalhe) {
    // brilho no olho e linha dos cílios (piscam junto), ponta do nariz mais larga, dentro da orelha e o lábio
    // de baixo num tom entre a boca e a pele
    const cilios = matCor(0x1a1414);
    [-1, 1].forEach((l) => {
      olhos.push(add(0.02, 0.02, 0.006, branco, l * 0.1 + 0.018, 0.038, 0.244), add(0.14, 0.016, 0.014, cilios, l * 0.1, 0.066, 0.232));
      add(0.01, 0.06, 0.04, peleEscura, l * 0.262, -0.005, 0.008);
    });
    add(0.085, 0.035, 0.065, peleEscura, 0, -0.078, 0.252);
    add(0.09, 0.012, 0.012, matCor(mats.skin.color.clone().lerp(new THREE.Color(0x7a2f2f), 0.45)), 0, -0.15, 0.226);
  }
  // franja recortada: pontas de tamanhos diferentes saindo embaixo da franja, no mesmo plano dela
  const pontasDaFranja = (lista) => lista.forEach(([x, w, baixo]) => add(w, 0.155 - baixo, 0.058, mats.hair, x, (0.155 + baixo) / 2, 0.214));
  // mecha de cabelo arredondada, girada: [largura, altura, fundo, x, y, z, giro x, giro y, giro z]
  const mechas = (lista) => lista.forEach(([w, h, d, x, y, z, rx, ry, rz]) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.35), mats.hair);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    head.add(m);
  });

  switch (id) {
    case 'rafael':
      sobr(0.08);
      barba(mats.skin.color.clone().multiplyScalar(0.68), 0.42, 0.11, -0.145);     // barba por fazer
      // cabelo bagunçado: tufos por cima e a franja recortada
      if (p.userData.detalhe) {
        mechas([
          [0.18, 0.08, 0.2, -0.1, 0.325, 0.05, 0.1, 0.2, 0.12], [0.16, 0.07, 0.18, 0.1, 0.32, 0.08, 0.15, -0.3, -0.18],
          [0.2, 0.08, 0.18, 0.02, 0.33, -0.1, -0.1, 0.1, 0.05], [0.14, 0.06, 0.14, -0.15, 0.31, -0.14, -0.1, 0.4, 0.25],
          [0.14, 0.06, 0.14, 0.16, 0.305, -0.12, -0.1, -0.2, -0.3],
        ]);
        pontasDaFranja([[-0.19, 0.09, 0.125], [-0.09, 0.11, 0.118], [0.03, 0.08, 0.128], [0.13, 0.1, 0.122], [0.21, 0.06, 0.132]]);
        // cabelo com volume: tufos maiores por cima, camadas atrás, na nuca e por cima das orelhas, e mechas mais claras
        mechas([
          [0.2, 0.1, 0.16, -0.02, 0.355, 0.02, 0.25, 0.5, 0.2], [0.16, 0.09, 0.15, 0.15, 0.335, -0.02, 0.2, -0.6, -0.35], [0.15, 0.08, 0.14, -0.17, 0.33, -0.04, 0.1, 0.7, 0.4],
          [0.24, 0.13, 0.07, -0.11, 0.17, -0.245, 0.15, 0.1, 0.12], [0.24, 0.13, 0.07, 0.11, 0.15, -0.245, 0.1, -0.1, -0.1],
          [0.3, 0.09, 0.06, 0.0, 0.02, -0.235, -0.15, 0, 0.04], [0.06, 0.14, 0.13, -0.255, 0.19, -0.03, 0, 0, 0.12], [0.06, 0.13, 0.13, 0.255, 0.18, -0.04, 0, 0, -0.12],
        ]);
        const claro = matCor(mats.hair.color.clone().lerp(new THREE.Color(0x8a6a4a), 0.35));
        [[0.03, 0.025, 0.2, -0.04, 0.39, 0.02, 0.3, 0.3, 0.2], [0.03, 0.025, 0.18, 0.09, 0.37, -0.02, 0.2, -0.4, -0.25], [0.025, 0.02, 0.16, -0.15, 0.355, -0.06, 0.1, 0.6, 0.35]].forEach(([w, h, d, x, y, z, rx, ry, rz]) => {
          const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.35), claro);
          m.position.set(x, y, z); m.rotation.set(rx, ry, rz); head.add(m);
        });
        // barba rala de alguns dias (pontinhos) no queixo e no maxilar, olheira de cansaço e curativo na maçã do rosto
        const decalRosto = (chave, desenhar, w, h) => matFixo(`rosto:${chave}`, () => new THREE.MeshStandardMaterial({ map: texturaCanvas(`rosto:${chave}`, w, h, desenhar), transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        const rala = decalRosto('barbaRala', (ctx, w, h) => {
          for (let i = 0; i < 2600; i++) { const x = Math.random() * w, y = Math.random() * h, borda = Math.min(x, w - x, h - y) / 30; if (Math.random() > Math.min(1, borda)) continue; ctx.fillStyle = `rgba(30,22,16,${0.18 + Math.random() * 0.3})`; ctx.fillRect(x, y, 1, 1.6); }
        }, 256, 128);
        const plano = (mat, w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; head.add(m); return m; };
        plano(rala, 0.42, 0.17, 0, -0.165, 0.2305);
        [-1, 1].forEach((l) => plano(rala, 0.22, 0.17, l * 0.2215, -0.13, 0.08, l * Math.PI / 2));
        const olheira = decalRosto('olheira', (ctx, w, h) => { const q = ctx.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, w / 2); q.addColorStop(0, 'rgba(70,40,50,0.5)'); q.addColorStop(1, 'rgba(70,40,50,0)'); ctx.fillStyle = q; ctx.fillRect(0, 0, w, h); }, 32, 16);
        [-1, 1].forEach((l) => plano(olheira, 0.13, 0.045, l * 0.1, -0.043, 0.2212));
        add(0.085, 0.032, 0.008, matCor(0xd9b892, { roughness: 0.7 }), 0.175, -0.075, 0.232).rotation.z = 0.5;
        add(0.032, 0.024, 0.006, matCor(0xeadfcf, { roughness: 0.9 }), 0.175, -0.075, 0.2365).rotation.z = 0.5;
      }
      break;
    case 'marcos':
      sobr(0.28);                                                                  // sobrancelha franzida
      barba(0x1c1c1c, 0.46, 0.17, -0.12);
      add(0.16, 0.035, 0.04, matCor(0x1c1c1c), 0, -0.085, 0.226);                  // bigode
      add(0.025, 0.12, 0.03, matCor(0xd8b9a0), 0.12, 0.1, 0.228);                  // cicatriz na sobrancelha
      if (p.userData.detalhe) {
        // barba cheia: sobe pelos lados do rosto até as costeletas e cobre o queixo
        const pelos = matCor(0x1c1c1c);
        [-1, 1].forEach((l) => add(0.03, 0.2, 0.16, pelos, l * 0.215, -0.1, 0.12));
        add(0.34, 0.08, 0.05, pelos, 0, -0.24, 0.195);
        // fios da barba com alguns brancos, rugas de testa franzida e o ponto do rádio na orelha direita, com o
        // fio enrolado descendo até a gola
        const decal = (chave, w, h, desenhar) => matFixo(`rosto:${chave}`, () => new THREE.MeshStandardMaterial({
          map: texturaCanvas(`rosto:${chave}`, w, h, desenhar), transparent: true, depthWrite: false, roughness: 0.9,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        }));
        const fios = decal('barbaFios', 128, 64, (ctx, w, h) => {
          for (let i = 0; i < 450; i++) {
            const x = Math.random() * w, y = Math.random() * h, c = 3 + Math.random() * 4;
            ctx.strokeStyle = Math.random() < 0.04 ? 'rgba(170,170,165,0.55)' : (Math.random() < 0.5 ? 'rgba(60,56,50,0.7)' : 'rgba(8,8,8,0.7)');
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 2, y + c); ctx.stroke();
          }
        });
        const plano = (mat, w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; head.add(m); return m; };
        plano(fios, 0.44, 0.15, 0, -0.13, 0.2295);
        plano(fios, 0.32, 0.07, 0, -0.24, 0.2205);
        [-1, 1].forEach((l) => plano(fios, 0.15, 0.19, l * 0.2305, -0.1, 0.12, l * Math.PI / 2));
        const rugas = decal('rugasTesta', 64, 32, (ctx, w) => {
          ctx.strokeStyle = 'rgba(90,50,30,0.45)'; ctx.lineWidth = 1.5;
          [10, 17, 24].forEach((y, i) => { ctx.beginPath(); ctx.moveTo(8 + i * 3, y); ctx.quadraticCurveTo(w / 2, y - 3, w - 8 - i * 3, y); ctx.stroke(); });
          ctx.beginPath(); ctx.moveTo(w / 2 - 3, 6); ctx.lineTo(w / 2 - 2, 28); ctx.moveTo(w / 2 + 3, 6); ctx.lineTo(w / 2 + 2, 28); ctx.stroke();
        });
        plano(rugas, 0.2, 0.05, 0, 0.125, 0.2208);
        const fone = matCor(0x18181a, { roughness: 0.5 });
        add(0.03, 0.045, 0.035, fone, 0.268, -0.005, 0.02);
        const espiral = [];
        for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * Math.PI * 22; espiral.push(new THREE.Vector3(0.27 - t * 0.05 + Math.cos(a) * 0.011, -0.03 - t * 0.3, -t * 0.06 + Math.sin(a) * 0.011)); }
        head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(espiral), 240, 0.0035, 4, false), fone));
      }
      break;
    case 'helena':
      sobr(0.0);
      add(0.52, 0.78, 0.12, mats.hair, 0, -0.22, -0.2);                            // cabelo longo
      [-1, 1].forEach((l) => add(0.08, 0.5, 0.2, mats.hair, l * 0.265, -0.1, -0.05));
      oculos();
      if (p.userData.detalhe) {
        // franja recortada por cima dos óculos e uma presilha de casco de tartaruga
        pontasDaFranja([[-0.18, 0.1, 0.112], [-0.07, 0.11, 0.122], [0.05, 0.09, 0.128], [0.16, 0.1, 0.135]]);
        add(0.07, 0.022, 0.03, matCor(0x6a4a2a, { roughness: 0.5 }), 0.18, 0.175, 0.252).rotation.z = 0.3;
        // óculos de verdade: lente, ponte e as hastes indo até a orelha, por baixo do cabelo
        const vidro = matFixo('rosto:lente', () => new THREE.MeshStandardMaterial({ color: 0xcfe3ef, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.2, depthWrite: false }));
        [-1, 1].forEach((l) => {
          const lente = new THREE.Mesh(new THREE.CircleGeometry(0.068, 18), vidro);
          lente.position.set(l * 0.1, 0.02, 0.249);
          head.add(lente);
          add(0.06, 0.014, 0.014, armacao, l * 0.198, 0.03, 0.245);
          add(0.012, 0.012, 0.24, armacao, l * 0.229, 0.03, 0.125);
        });
        add(0.05, 0.012, 0.012, armacao, 0, 0.035, 0.252);
        // sardas no nariz e nas bochechas
        const decal = (chave, w, h, desenhar) => matFixo(`rosto:${chave}`, () => new THREE.MeshStandardMaterial({
          map: texturaCanvas(`rosto:${chave}`, w, h, desenhar), transparent: true, depthWrite: false, roughness: 0.9,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        }));
        const sardas = decal('sardas', 128, 32, (ctx, w, h) => {
          for (let i = 0; i < 60; i++) {
            const lado = i % 2 ? 1 : -1, x = w / 2 + lado * (8 + Math.random() * 44), y = 6 + Math.random() * (h - 12);
            ctx.fillStyle = `rgba(150,82,48,${0.35 + Math.random() * 0.3})`;
            ctx.beginPath(); ctx.arc(x, y, 0.8 + Math.random() * 1.2, 0, Math.PI * 2); ctx.fill();
          }
        });
        const plano = (mat, w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; head.add(m); return m; };
        plano(sardas, 0.36, 0.07, 0, -0.06, 0.2212);
        // cabelo comprido com fios, pontas desiguais embaixo, mechas claras e o lápis preso atrás da orelha
        const fios = decal('fiosCabelo', 64, 128, (ctx, w, h) => {
          for (let i = 0; i < 90; i++) {
            const x = Math.random() * w;
            ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(20,10,6,0.35)' : 'rgba(170,120,80,0.25)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 4, h * 0.3, x - 4, h * 0.6, x + (Math.random() - 0.5) * 6, h); ctx.stroke();
          }
        });
        plano(fios, 0.5, 0.76, 0, -0.22, -0.2605, Math.PI);
        [-1, 1].forEach((l) => plano(fios, 0.18, 0.48, l * 0.3055, -0.1, -0.05, l * Math.PI / 2));
        mechas([
          [0.11, 0.14, 0.1, -0.2, -0.62, -0.2, 0, 0, 0.12], [0.11, 0.18, 0.1, -0.09, -0.64, -0.21, 0, 0, -0.05], [0.12, 0.12, 0.1, 0.02, -0.61, -0.2, 0, 0, 0.04],
          [0.11, 0.17, 0.1, 0.12, -0.63, -0.21, 0, 0, -0.08], [0.09, 0.12, 0.1, 0.21, -0.6, -0.2, 0, 0, -0.15],
          [0.07, 0.14, 0.16, -0.265, -0.39, -0.06, 0, 0, 0.06], [0.07, 0.12, 0.16, 0.265, -0.38, -0.06, 0, 0, -0.06],
        ]);
        const claro = matCor(mats.hair.color.clone().lerp(new THREE.Color(0xb08050), 0.4));
        [[0.03, 0.5, 0.02, -0.1, -0.25, -0.266, 0, 0, 0.04], [0.025, 0.45, 0.02, 0.08, -0.22, -0.266, 0, 0, -0.03], [0.025, 0.4, 0.02, 0.18, -0.2, -0.266, 0, 0, 0.05]].forEach(([w, h, d, x, y, z, rx, ry, rz]) => {
          const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.008), claro);
          m.position.set(x, y, z); m.rotation.set(rx, ry, rz); head.add(m);
        });
        const lapis = new THREE.Group();
        lapis.position.set(0.312, 0.06, 0.02);
        lapis.rotation.set(Math.PI / 2 - 0.15, 0, 0);
        head.add(lapis);
        [[new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), matCor(0xf2c230, { roughness: 0.6 }), 0],
         [new THREE.ConeGeometry(0.012, 0.035, 6), matCor(0xe8c9a0), 0.1075],
         [new THREE.CylinderGeometry(0.0125, 0.0125, 0.02, 6), matCor(0xb0b4b8, { metalness: 0.6, roughness: 0.4 }), -0.095],
         [new THREE.CylinderGeometry(0.012, 0.012, 0.022, 6), matCor(0xe58a9a), -0.115]].forEach(([g, m, y]) => {
          const pedaco = new THREE.Mesh(g, m);
          pedaco.position.y = y;
          lapis.add(pedaco);
        });
      }
      break;
    case 'zeca': {
      sobr(-0.12);                                                                 // sobrancelhas "soltas"
      const bone = matCor(0xc62828);
      add(0.5, 0.13, 0.5, bone, 0, 0.3, 0);
      add(0.46, 0.03, 0.28, bone, 0, 0.25, 0.37);                                  // aba
      boca.scale.x = 1.35;                                                         // sorriso largo
      if (p.userData.detalhe) {
        // boné: botão em cima, escudo amarelo com o Z na frente, fita de ajuste com fivela atrás e o cabelo
        // escapando dos lados
        const preto = matCor(0x1a1a1a);
        add(0.06, 0.025, 0.06, bone, 0, 0.377, 0);
        add(0.13, 0.08, 0.008, matCor(0xfacc15, { roughness: 0.6 }), 0, 0.305, 0.253);
        add(0.07, 0.012, 0.004, preto, 0, 0.327, 0.258);
        add(0.07, 0.012, 0.004, preto, 0, 0.283, 0.258);
        add(0.081, 0.012, 0.004, preto, 0, 0.305, 0.258).rotation.z = 0.52;
        add(0.16, 0.035, 0.01, matCor(0x8a1c1c), 0, 0.275, -0.252);
        add(0.03, 0.03, 0.012, matCor(0xb0b0b8, { metalness: 0.6, roughness: 0.4 }), 0.05, 0.275, -0.256);
        [-1, 1].forEach((l) => add(0.05, 0.05, 0.14, mats.hair, l * 0.25, 0.215, -0.03));
        // boné desbotado de sol com a marca de suor na borda, e os óculos de solda por cima, com a tira por trás
        const decal = (chave, w, h, desenhar) => matFixo(`rosto:${chave}`, () => new THREE.MeshStandardMaterial({
          map: texturaCanvas(`rosto:${chave}`, w, h, desenhar), transparent: true, depthWrite: false, roughness: 0.9,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        }));
        const plano = (mat, w, h, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; head.add(m); return m; };
        const desbotado = decal('boneDesbotado', 128, 32, (ctx, w, h) => {
          for (let i = 0; i < 14; i++) {
            const x = Math.random() * w, y = Math.random() * h * 0.7, r = 6 + Math.random() * 14;
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,220,200,0.22)'); g.addColorStop(1, 'rgba(255,220,200,0)');
            ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
          }
          const g = ctx.createLinearGradient(0, h, 0, h * 0.55);
          g.addColorStop(0, 'rgba(70,30,20,0.5)'); g.addColorStop(1, 'rgba(70,30,20,0)');
          ctx.fillStyle = g; ctx.fillRect(0, h * 0.55, w, h * 0.45);
        });
        plano(desbotado, 0.5, 0.13, 0, 0.3, 0.2508);
        [-1, 1].forEach((l) => plano(desbotado, 0.5, 0.13, l * 0.2508, 0.3, 0, l * Math.PI / 2));
        plano(desbotado, 0.5, 0.13, 0, 0.3, -0.2508, Math.PI);
        const tira = matCor(0x2a2a2e, { roughness: 0.8 }), aro = matCor(0x6a6e72, { metalness: 0.6, roughness: 0.35 });
        [-1, 1].forEach((l) => add(0.012, 0.03, 0.5, tira, l * 0.257, 0.345, 0));
        add(0.5, 0.03, 0.012, tira, 0, 0.345, -0.257);
        const lenteSolda = matCor(0x1f3a2e, { metalness: 0.3, roughness: 0.15, emissive: 0x0a1a12 });
        [-1, 1].forEach((l) => {
          const g = new THREE.Group();
          g.position.set(l * 0.075, 0.39, 0.13);
          g.rotation.x = -1.2;
          head.add(g);
          const copo = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.04, 14), tira);
          const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.006, 14), lenteSolda);
          vidro.position.y = 0.021;
          const anel = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 6, 16), aro);
          anel.position.y = 0.022; anel.rotation.x = Math.PI / 2;
          g.add(copo, vidro, anel);
        });
        add(0.04, 0.014, 0.02, aro, 0, 0.395, 0.12);
        // graxa na bochecha e na testa, palito no canto da boca e os dentes do sorriso, com um de ouro
        const graxa = decal('graxaRosto', 64, 32, (ctx, w, h) => {
          ctx.strokeStyle = 'rgba(30,26,22,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(10, h * 0.6); ctx.quadraticCurveTo(w / 2, h * 0.35, w - 12, h * 0.5); ctx.stroke();
          ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, h * 0.8); ctx.lineTo(w - 20, h * 0.72); ctx.stroke();
        });
        plano(graxa, 0.11, 0.055, -0.15, -0.06, 0.2212);
        plano(graxa, 0.08, 0.04, 0.11, 0.175, 0.2212);
        const palito = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.09, 5), matCor(0xd8c08a, { roughness: 0.7 }));
        palito.position.set(0.12, -0.125, 0.245);
        palito.rotation.set(0.5, 0, 1.25);
        head.add(palito);
        const dentes = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.011, 0.004), branco);
        dentes.position.set(0, 0.006, 0.0135);
        const ouroDente = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.0115, 0.005), matCor(0xe0b040, { metalness: 0.8, roughness: 0.25 }));
        ouroDente.position.set(0.024, 0.006, 0.014);
        boca.add(dentes, ouroDente);
      }
      break;
    }
    case 'cida':
      sobr(-0.05);
      add(0.24, 0.24, 0.24, mats.hair, 0, 0.42, -0.08);                            // coque
      oculos(matCor(0x8a6a3b, { metalness: 0.5 }));
      if (p.userData.detalhe) {
        // elástico rosa na base do coque, o palito atravessado e os brincos de bolinha dourada
        add(0.26, 0.035, 0.26, matCor(0xdb2777), 0, 0.33, -0.08);
        const palito = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 6), matCor(0x8a5a2a, { roughness: 0.6 }));
        palito.position.set(0, 0.44, -0.08);
        palito.rotation.set(0.35, 0, 1.1);
        head.add(palito);
        const ouro = matCor(0xd8a838, { metalness: 0.7, roughness: 0.3 });
        [-1, 1].forEach((l) => {
          const brinco = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), ouro);
          brinco.position.set(l * 0.245, -0.075, 0.01);
          head.add(brinco);
        });
        // rugas de quem ri muito (pés de galinha e bigode chinês) e bochecha corada, num decalque só
        const rugas = matFixo('rosto:rugasCida', () => new THREE.MeshStandardMaterial({
          transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          map: texturaCanvas('rosto:rugasCida', 128, 88, (ctx, w, h) => {
            [-1, 1].forEach((l) => {
              const cx = w / 2 + l * w * 0.3;
              const g = ctx.createRadialGradient(cx, h * 0.6, 0, cx, h * 0.6, w * 0.13);
              g.addColorStop(0, 'rgba(220,90,100,0.35)'); g.addColorStop(1, 'rgba(220,90,100,0)');
              ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
              ctx.strokeStyle = 'rgba(110,60,45,0.5)'; ctx.lineWidth = 1.2;
              [-0.25, 0, 0.25].forEach((a) => {
                const x0 = w / 2 + l * w * 0.42, y0 = h * 0.3;
                ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + l * Math.cos(a) * 10, y0 + Math.sin(a) * 10); ctx.stroke();
              });
              ctx.beginPath(); ctx.moveTo(w / 2 + l * 12, h * 0.52); ctx.quadraticCurveTo(w / 2 + l * 22, h * 0.7, w / 2 + l * 19, h * 0.86); ctx.stroke();
            });
          }),
        }));
        const rosto = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.3), rugas);
        rosto.position.set(0, -0.06, 0.2211);
        head.add(rosto);
        // cordinha dourada dos óculos, passando por trás do pescoço
        const pontos = [[-0.18, 0.02, 0.24], [-0.235, -0.08, 0.17], [-0.23, -0.2, 0.03], [-0.12, -0.24, -0.16], [0, -0.25, -0.2], [0.12, -0.24, -0.16], [0.23, -0.2, 0.03], [0.235, -0.08, 0.17], [0.18, 0.02, 0.24]];
        head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 60, 0.0035, 4, false), ouro));
        // fios grisalhos soltos do coque, na nuca e nas têmporas, e mechas mais escuras no coque
        const grisalho = matCor(mats.hair.color.clone().multiplyScalar(0.75));
        [[-0.2, 0.17, 0.12, 1], [0.21, 0.16, 0.1, -1], [-0.08, 0.0, -0.24, 1], [0.1, -0.02, -0.24, -1]].forEach(([x, y, z, l]) => {
          const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), new THREE.Vector3(x + l * 0.03, y - 0.06, z + 0.01), new THREE.Vector3(x + l * 0.01, y - 0.12, z + 0.02)]);
          head.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 10, 0.006, 4, false), mats.hair));
        });
        [[-0.06, 0.42, 0.045], [0.05, 0.44, 0.045], [0.121, 0.42, -0.08]].forEach(([x, y, z], i) => add(i === 2 ? 0.004 : 0.02, 0.2, i === 2 ? 0.02 : 0.004, grisalho, x, y, z));
      }
      break;
    case 'vilela':
      sobr(0.2);
      if (p.userData.detalhe) {
        // óculos de aro dourado fino, com lente, ponte e hastes
        const aroDourado = matCor(0xc8a45a, { metalness: 0.75, roughness: 0.3 });
        const oculosVilela = new THREE.Group();
        const no = (m) => { head.remove(m); oculosVilela.add(m); return m; };
        [-1, 1].forEach((l) => {
          const t = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 6, 20), aroDourado);
          t.position.set(l * 0.1, 0.02, 0.25);
          oculosVilela.add(t);
          const lente = new THREE.Mesh(new THREE.CircleGeometry(0.068, 18), matFixo('rosto:lente', () => new THREE.MeshStandardMaterial({ color: 0xcfe3ef, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.2, depthWrite: false })));
          lente.position.set(l * 0.1, 0.02, 0.249);
          oculosVilela.add(lente);
          no(add(0.06, 0.008, 0.008, aroDourado, l * 0.198, 0.03, 0.245));
          no(add(0.008, 0.008, 0.24, aroDourado, l * 0.229, 0.03, 0.125));
        });
        no(add(0.05, 0.008, 0.008, aroDourado, 0, 0.035, 0.252));
        head.add(oculosVilela);
        p.userData.oculos = oculosVilela;
        // cabelo penteado para trás com pomada: riscos do pente e o brilho, por cima e na frente
        const pente = matFixo('rosto:penteado', () => new THREE.MeshStandardMaterial({
          transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          map: texturaCanvas('rosto:penteado', 128, 128, (ctx, w, h) => {
            for (let x = 2; x < w; x += 4 + Math.random() * 3) {
              ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(60,64,72,0.55)' : 'rgba(235,238,242,0.4)';
              ctx.lineWidth = 1.2;
              ctx.beginPath(); ctx.moveTo(x, 0); ctx.bezierCurveTo(x + 3, h * 0.35, x - 3, h * 0.65, x + 2, h); ctx.stroke();
            }
            const g = ctx.createLinearGradient(0, 0, w, 0);
            g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.18)'); g.addColorStop(0.7, 'rgba(255,255,255,0)');
            ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
          }),
        }));
        const topo = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.46), pente);
        topo.position.set(0, 0.3155, -0.005);
        topo.rotation.x = -Math.PI / 2;
        const frente = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.12), pente);
        frente.position.set(0, 0.235, 0.2405);
        head.add(topo, frente);
        // cavanhaque aparado com fios, bigode fino e a cara fechada
        barba(0x9ca3af, 0.12, 0.1, -0.2);
        add(0.13, 0.016, 0.02, matCor(0x9ca3af), 0, -0.095, 0.226);
        const fiosCavanhaque = matFixo('rosto:fiosCavanhaque', () => new THREE.MeshStandardMaterial({
          transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
          map: texturaCanvas('rosto:fiosCavanhaque', 32, 32, (ctx, w, h) => {
            for (let i = 0; i < 80; i++) { const x = Math.random() * w, y = Math.random() * h; ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(70,74,82,0.6)' : 'rgba(230,232,236,0.5)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 4); ctx.stroke(); }
          }),
        }));
        const cav = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.1), fiosCavanhaque);
        cav.position.set(0, -0.2, 0.2285);
        head.add(cav);
      } else {
        oculos();
        barba(0x9ca3af, 0.12, 0.1, -0.2);                                          // cavanhaque
      }
      boca.scale.x = 0.75;
      break;
    default:
      sobr(0.05);
  }
}

// Texturas pequenas desenhadas em canvas (crachá, tarja, xadrez), feitas uma vez e reaproveitadas
const TEXTURAS = new Map();
function texturaCanvas(chave, w, h, desenhar) {
  if (!TEXTURAS.has(chave)) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    desenhar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    TEXTURAS.set(chave, t);
  }
  return TEXTURAS.get(chave);
}
// crachá da Biovida: faixa verde com o nome, foto, linhas do nome e o código de barras
const cracha = () => texturaCanvas('cracha', 64, 96, (ctx, w, h) => {
  ctx.fillStyle = '#f2f2ee'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#b7ff3b'; ctx.fillRect(0, 0, w, 20);
  ctx.fillStyle = '#1a2410'; ctx.font = 'bold 11px Montserrat, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BIOVIDA', w / 2, 14);
  ctx.fillStyle = '#8a96a8'; ctx.fillRect(8, 28, 24, 30);
  ctx.fillStyle = '#5a6272'; ctx.fillRect(14, 33, 12, 12); ctx.fillRect(11, 47, 18, 11);   // silhueta na foto
  ctx.fillStyle = '#3a3f48'; [31, 39, 47].forEach((y, i) => ctx.fillRect(36, y, i === 2 ? 14 : 22, 4));
  ctx.fillStyle = '#111111'; for (let x = 8; x < 56; x += 3) ctx.fillRect(x, 70, x % 9 === 2 ? 2 : 1, 16);
});
// tarja de nome do colete
const tarja = (texto) => texturaCanvas(`tarja:${texto}`, 128, 32, (ctx, w, h) => {
  ctx.fillStyle = '#23271d'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d8d2c4'; ctx.font = 'bold 19px Montserrat, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(texto, w / 2, h / 2 + 1);
});
// xadrez de cozinha, vermelho e branco: rx por ry casas na peça
const xadrez = (rx, ry) => texturaCanvas(`xadrez:${rx}x${ry}`, 16 * rx, 16 * ry, (ctx, w, h) => {
  ctx.fillStyle = '#f4efe6'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(196, 38, 58, 0.55)';
  for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 8, h);
  for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 8);
});

// Roupa com história: decalques transparentes por cima da roupa do Humanoid (barro, rasgo, remendo, suor), em
// faixas de cilindro aberto presas nas articulações, para dobrar junto com o joelho e o cotovelo
function decalque(chave, desenhar, w = 128, h = 64) {
  return matFixo(`fig:decal:${chave}`, () => comContorno(new THREE.MeshStandardMaterial({
    map: texturaCanvas(`decal:${chave}`, w, h, desenhar), transparent: true, depthWrite: false, roughness: 0.95,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  })));
}
// manchas redondas e borradas dentro de uma caixa do canvas (frações de 0 a 1)
function manchas(ctx, w, h, cor, n, [x0, x1, y0, y1], raioMax = 0.07) {
  for (let i = 0; i < n; i++) {
    const x = (x0 + Math.random() * (x1 - x0)) * w, y = (y0 + Math.random() * (y1 - y0)) * h, r = 2 + Math.random() * w * raioMax;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor(0.5 + Math.random() * 0.35));
    g.addColorStop(1, cor(0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
const barro = (a) => `rgba(86,64,40,${a})`;
// barro na barra da calça: forte embaixo, subindo em respingos de altura desigual, com lascas secas mais claras
const barroBarra = () => decalque('barroBarra', (ctx, w, h) => {
  for (let x = 0; x < w; x += 2) {
    const topo = h * (0.4 + 0.22 * Math.sin(x * 0.19) * Math.sin(x * 0.053 + 1) + 0.12 * Math.random());
    const g = ctx.createLinearGradient(0, h, 0, topo);
    g.addColorStop(0, barro(0.9)); g.addColorStop(0.55, barro(0.55)); g.addColorStop(1, barro(0));
    ctx.fillStyle = g;
    ctx.fillRect(x, topo, 2, h - topo);
  }
  manchas(ctx, w, h, barro, 40, [0, 1, 0.15, 0.6], 0.025);
  ctx.fillStyle = 'rgba(150,122,86,0.55)';
  for (let i = 0; i < 70; i++) ctx.fillRect(Math.random() * w, h * (0.6 + Math.random() * 0.4), 2 + Math.random() * 3, 1 + Math.random() * 2);
}, 256, 64);
// mancha de quem se ajoelhou no chão
const manchaBarro = () => decalque('manchaBarro', (ctx, w, h) => {
  manchas(ctx, w, h, barro, 26, [0.2, 0.8, 0.25, 0.8], 0.08);
  manchas(ctx, w, h, (a) => `rgba(58,42,26,${a})`, 8, [0.3, 0.7, 0.4, 0.7], 0.05);
}, 96, 48);
// calça rasgada no joelho: borda de fio branco desfiado, a pele por dentro e fios atravessando o furo
const rasgoJoelho = (pele) => decalque(`rasgo:${pele}`, (ctx, w, h) => {
  const forma = (esc) => {
    ctx.beginPath();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, r = esc * (0.62 + 0.38 * Math.sin(i * 2.7) ** 2);
      ctx.lineTo(w / 2 + Math.cos(a) * r * w * 0.34, h / 2 + Math.sin(a) * r * h * 0.3);
    }
    ctx.closePath();
  };
  forma(1.15); ctx.fillStyle = '#d9d4c6'; ctx.fill();
  ctx.strokeStyle = 'rgba(228,223,208,0.9)'; ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2, x = w / 2 + Math.cos(a) * w * 0.38, y = h / 2 + Math.sin(a) * h * 0.33, c = 2 + Math.random() * 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * c, y + Math.sin(a) * c); ctx.stroke();
  }
  forma(0.9); ctx.fillStyle = pele; ctx.fill();
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.32);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,20,10,0.35)');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(236,232,218,0.95)'; ctx.lineWidth = 1.5;
  [0.4, 0.52, 0.63].forEach((t, i) => { ctx.beginPath(); ctx.moveTo(w * 0.2, h * t); ctx.quadraticCurveTo(w * 0.5, h * t + 3 - i, w * 0.8, h * t - 1); ctx.stroke(); });
}, 96, 64);
// remendo xadrez costurado com ponto aparente
const remendoCotovelo = () => decalque('remendo', (ctx, w, h) => {
  ctx.beginPath(); ctx.roundRect(4, 5, w - 9, h - 10, 6); ctx.fillStyle = '#7a3b2e'; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(25,22,20,0.4)';
  for (let x = 0; x < w; x += 12) ctx.fillRect(x, 0, 5, h);
  for (let y = 0; y < h; y += 12) ctx.fillRect(0, y, w, 5);
  ctx.fillStyle = 'rgba(230,200,140,0.35)';
  for (let x = 8; x < w; x += 12) ctx.fillRect(x, 0, 1, h);
  ctx.restore();
  ctx.setLineDash([3, 3]); ctx.strokeStyle = '#ddd3ba'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(8, 9, w - 17, h - 18, 4); ctx.stroke();
}, 64, 64);
const manchaSuor = () => decalque('suor', (ctx, w, h) => manchas(ctx, w, h, (a) => `rgba(96,82,54,${a * 0.45})`, 14, [0.3, 0.7, 0.2, 0.7], 0.22), 48, 64);
// fita silver tape amassada, nylon acolchoado do saco de dormir e a ponta enrolada em espiral
const fitaPrata = () => matFixo('fig:fitaPrata', () => comContorno(new THREE.MeshStandardMaterial({
  map: texturaCanvas('fitaPrata', 64, 16, (ctx, w, h) => {
    ctx.fillStyle = '#a9adb2'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) { ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(40,40,48,0.25)'; ctx.fillRect(Math.random() * w, 0, 1 + Math.random() * 2, h); }
    ctx.fillStyle = 'rgba(60,60,70,0.45)'; ctx.fillRect(0, h * 0.48, w, 1);
  }), metalness: 0.55, roughness: 0.45,
})));
const nylonSaco = () => matFixo('fig:nylonSaco', () => comContorno(new THREE.MeshStandardMaterial({
  map: texturaCanvas('nylonSaco', 128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#d4682a'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      const g = ctx.createLinearGradient(0, y, 0, y + 16);
      g.addColorStop(0, 'rgba(80,30,10,0.5)'); g.addColorStop(0.5, 'rgba(255,205,160,0.2)'); g.addColorStop(1, 'rgba(80,30,10,0.5)');
      ctx.fillStyle = g; ctx.fillRect(0, y, w, 16);
    }
    manchas(ctx, w, h, barro, 10, [0, 1, 0, 1], 0.05);
  }), roughness: 0.55,
})));
const pontaSaco = () => matFixo('fig:pontaSaco', () => comContorno(new THREE.MeshStandardMaterial({
  map: texturaCanvas('pontaSaco', 64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c25e24'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(70,26,8,0.75)'; ctx.lineWidth = 2; ctx.beginPath();
    for (let a = 0; a < Math.PI * 8; a += 0.1) { const r = (a / (Math.PI * 8)) * w * 0.48; ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); }
    ctx.stroke();
  }), roughness: 0.55,
})));

// a roupa de quem está fugindo há dias: barro na barra das duas pernas, um joelho rasgado e o outro sujo, coxa
// manchada, remendo no cotovelo, fita prata no pulso, relógio no outro e suor na camisa
// faixa de cilindro aberto em volta de um pedaço do corpo (θ = 0 é a frente, +z)
function faixa(mat, pai, r, h, y, t0 = 0, tl = Math.PI * 2) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16, 1, true, t0, tl), mat);
  m.position.y = y;
  pai.add(m);
  return m;
}
// plano de decalque preso numa peça
function plaquinha(mat, pai, w, h, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  pai.add(m);
  return m;
}

function roupaDaFuga(u, mats, malha, { rasgo, remendo, fita, relogio }) {
  const pele = `#${mats.skin.color.getHexString()}`;
  const perna = { esq: u.legL, dir: u.legR }, braco = { esq: u.armL, dir: u.armR };
  [u.legL, u.legR].forEach((p) => {
    const j = p.userData.joelho;
    faixa(barroBarra(), j, 0.132, 0.16, -0.26);
    if (p === perna[rasgo]) {
      faixa(rasgoJoelho(pele), j, 0.134, 0.15, -0.075, -0.8, 1.6);
      faixa(manchaBarro(), p, 0.151, 0.16, -0.24, -1.2, 2);
    } else faixa(manchaBarro(), j, 0.131, 0.15, -0.07, -0.9, 1.8);
  });
  faixa(remendoCotovelo(), braco[remendo], 0.111, 0.12, -0.26, Math.PI - 0.6, 1.2);
  const pulsoFita = braco[fita].userData.cotovelo;
  faixa(fitaPrata(), pulsoFita, 0.1, 0.05, -0.2);
  faixa(fitaPrata(), pulsoFita, 0.101, 0.03, -0.235, 0.4, 3.6);
  const cot = braco[relogio].userData.cotovelo, lado = Math.sign(braco[relogio].position.x) || 1;
  const pulseira = matFixo('fig:pulseira', () => comContorno(new THREE.MeshStandardMaterial({ color: 0x1d1d20, roughness: 0.7 })));
  faixa(pulseira, cot, 0.099, 0.032, -0.24);
  malha(new RoundedBoxGeometry(0.022, 0.05, 0.054, 2, 0.007), matFixo('fig:caixaRelogio', () => comContorno(new THREE.MeshStandardMaterial({ color: 0x3a3c40, metalness: 0.6, roughness: 0.35 }))), cot, lado * 0.1, -0.24, 0);
  malha(new THREE.BoxGeometry(0.004, 0.036, 0.04), matFixo('fig:visorRelogio', () => new THREE.MeshStandardMaterial({ color: 0x1a2a22, emissive: 0x6fbf8a, emissiveIntensity: 0.25, roughness: 0.2 })), cot, lado * 0.112, -0.24, 0);
  const suor = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.16), manchaSuor());
  suor.position.set(0, 0.68, 0.2075);
  u.tronco.add(suor);
}

// poeira de quem treina e reforça a muralha: sobe da barra em tom de terra seca
const poeira = (a) => `rgba(150,126,92,${a})`;
const poeiraBarra = () => decalque('poeiraBarra', (ctx, w, h) => {
  for (let x = 0; x < w; x += 2) {
    const topo = h * (0.35 + 0.25 * Math.sin(x * 0.13) * Math.sin(x * 0.041 + 2) + 0.1 * Math.random());
    const g = ctx.createLinearGradient(0, h, 0, topo);
    g.addColorStop(0, poeira(0.75)); g.addColorStop(1, poeira(0));
    ctx.fillStyle = g;
    ctx.fillRect(x, topo, 2, h - topo);
  }
  manchas(ctx, w, h, barro, 18, [0, 1, 0.5, 1], 0.02);
}, 256, 64);
// colete gasto: poeira embaixo, arranhões claros no tecido e marcas de suor
const desgasteColete = () => decalque('desgasteColete', (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, h, 0, h * 0.45);
  g.addColorStop(0, poeira(0.45)); g.addColorStop(1, poeira(0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(190,190,170,0.35)'; ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w, y = Math.random() * h, a = Math.random() * Math.PI, c = 3 + Math.random() * 10;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * c, y + Math.sin(a) * c); ctx.stroke();
  }
  manchas(ctx, w, h, (a) => `rgba(20,22,16,${a * 0.4})`, 8, [0.1, 0.9, 0.05, 0.5], 0.09);
}, 128, 96);
// atadura no antebraço: gaze cruzada, amarelada nas bordas
const atadura = () => decalque('atadura', (ctx, w, h) => {
  ctx.fillStyle = '#e9e4d6'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(150,140,120,0.45)'; ctx.lineWidth = 1;
  for (let x = -h; x < w; x += 9) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + h, h); ctx.stroke(); }
  for (let y = 0; y < h; y += 4) { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, y, w, 1); }
  manchas(ctx, w, h, (a) => `rgba(170,150,100,${a * 0.4})`, 6, [0, 1, 0, 1], 0.06);
}, 128, 32);
// tatuagem de rosa dos ventos, em tinta verde-escura já desbotada
const tatuagem = () => decalque('tatuagemRosa', (ctx, w, h) => {
  ctx.translate(w / 2, h / 2);
  ctx.strokeStyle = 'rgba(30,58,52,0.75)'; ctx.fillStyle = 'rgba(30,58,52,0.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, w * 0.3, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = i % 2 ? w * 0.22 : w * 0.42;
    ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.25) * w * 0.07, Math.sin(a - 0.25) * w * 0.07); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.25) * w * 0.07, Math.sin(a + 0.25) * w * 0.07); ctx.closePath();
    if (i % 2) ctx.stroke(); else ctx.fill();
  }
}, 64, 64);

// o segurança: mangas dobradas mostrando o antebraço (tatuagem num, atadura no outro), relógio tático, coturno e
// calça com poeira, colete gasto na frente e nas costas
function roupaDoSeguranca(u, mats, malha, cor) {
  [u.armL, u.armR].forEach((b) => {
    const c = b.userData.cotovelo;
    malha(new THREE.CapsuleGeometry(0.103, 0.16, 3, 10), mats.skin, c, 0, -0.19, 0);
    malha(new THREE.CylinderGeometry(0.114, 0.11, 0.075, 12), mats.shirt, c, 0, -0.005, 0);
    malha(new THREE.CylinderGeometry(0.116, 0.116, 0.014, 12), cor('dobraManga', 0x434f24), c, 0, 0.03, 0);
  });
  faixa(tatuagem(), u.armR.userData.cotovelo, 0.104, 0.11, -0.16, Math.PI / 2 - 0.55, 1.1);
  faixa(atadura(), u.armL.userData.cotovelo, 0.106, 0.09, -0.15);
  const pulso = u.armL.userData.cotovelo;
  faixa(cor('pulseiraTatica', 0x23251f, { roughness: 0.85 }), pulso, 0.106, 0.038, -0.29);
  malha(new RoundedBoxGeometry(0.03, 0.062, 0.062, 2, 0.01), cor('caixaTatica', 0x1b1c1a, { roughness: 0.6 }), pulso, -0.105, -0.29, 0);
  malha(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 14), matFixo('fig:visorTatico', () => new THREE.MeshStandardMaterial({ color: 0x0f1512, emissive: 0xb7ff3b, emissiveIntensity: 0.18, roughness: 0.25 })), pulso, -0.122, -0.29, 0, [0, 0, Math.PI / 2]);
  [u.legL, u.legR].forEach((p) => {
    const j = p.userData.joelho;
    faixa(poeiraBarra(), j, 0.131, 0.11, -0.15);
    plaquinha(poeiraBarra(), j, 0.27, 0.16, 0, -0.3, 0.1505);
    [-1, 1].forEach((l) => plaquinha(poeiraBarra(), j, 0.29, 0.16, l * 0.1435, -0.3, 0, l * Math.PI / 2));
  });
  plaquinha(desgasteColete(), u.tronco, 0.58, 0.44, 0, 0.62, 0.2915);
  plaquinha(desgasteColete(), u.tronco, 0.58, 0.44, 0, 0.62, -0.2915, Math.PI);
}

// jaleco de quem trabalha no laboratório e na enfermaria: mancha de café, respingos de reagente, tinta de caneta
// vazando embaixo do bolso, o nome bordado e a barra suja de barro da fuga
const manchaCafe = () => decalque('cafe', (ctx, w, h) => {
  ctx.strokeStyle = 'rgba(120,80,40,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(w * 0.45, h * 0.45, w * 0.28, h * 0.25, 0.3, 0.3, Math.PI * 1.9); ctx.stroke();
  manchas(ctx, w, h, (a) => `rgba(140,96,52,${a * 0.5})`, 6, [0.25, 0.65, 0.25, 0.65], 0.12);
  manchas(ctx, w, h, (a) => `rgba(120,80,40,${a * 0.7})`, 7, [0.55, 0.95, 0.55, 0.95], 0.03);
}, 64, 64);
const reagente = () => decalque('reagente', (ctx, w, h) => {
  manchas(ctx, w, h, (a) => `rgba(190,180,60,${a * 0.55})`, 9, [0.1, 0.9, 0.1, 0.9], 0.07);
  manchas(ctx, w, h, (a) => `rgba(70,150,120,${a * 0.5})`, 5, [0.2, 0.8, 0.2, 0.8], 0.05);
}, 64, 64);
const tintaCaneta = () => decalque('tintaCaneta', (ctx, w, h) => {
  manchas(ctx, w, h, (a) => `rgba(40,60,160,${a * 0.7})`, 5, [0.35, 0.6, 0.0, 0.35], 0.08);
  ctx.strokeStyle = 'rgba(40,60,160,0.5)'; ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const x = w * (0.2 + Math.random() * 0.6), y = h * (0.3 + Math.random() * 0.6); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 6 - Math.random() * 12, y + 3); ctx.stroke(); }
}, 64, 48);
const nomeBordado = () => decalque('nomeHelena', (ctx, w, h) => {
  ctx.fillStyle = '#2a4ab0'; ctx.font = 'italic bold 30px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Dra. Helena', w / 2, h / 2 - 4);
  ctx.fillRect(w * 0.18, h - 9, w * 0.64, 3);
}, 256, 64);
const barroJaleco = () => decalque('barroJaleco', (ctx, w, h) => {
  for (let x = 0; x < w; x += 2) {
    const topo = h * (0.45 + 0.25 * Math.sin(x * 0.11) * Math.sin(x * 0.037 + 1) + 0.12 * Math.random());
    const g = ctx.createLinearGradient(0, h, 0, topo);
    g.addColorStop(0, barro(0.7)); g.addColorStop(1, barro(0));
    ctx.fillStyle = g;
    ctx.fillRect(x, topo, 2, h - topo);
  }
  manchas(ctx, w, h, barro, 16, [0, 1, 0.3, 0.8], 0.02);
}, 256, 48);

function jalecoUsado(u, malha, cor) {
  const t = u.tronco;
  plaquinha(manchaCafe(), t, 0.12, 0.12, 0.27, 0.13, 0.2415);
  plaquinha(reagente(), t, 0.13, 0.13, -0.17, 0.05, 0.2415);
  plaquinha(reagente(), t, 0.1, 0.1, 0.3, 0.42, 0.2305);
  plaquinha(tintaCaneta(), t, 0.1, 0.075, -0.26, 0.612, 0.2305);
  plaquinha(nomeBordado(), t, 0.17, 0.042, 0.245, 0.715, 0.2305);
  [-1, 1].forEach((l) => plaquinha(barroJaleco(), t, 0.3, 0.1, l * 0.23, -0.2, 0.2415));
  plaquinha(barroJaleco(), t, 0.78, 0.1, 0, -0.2, -0.2415, Math.PI);
  [u.legL, u.legR].forEach((p) => faixa(barroBarra(), p.userData.joelho, 0.132, 0.14, -0.27));
  // relógio pequeno de pulseira de couro no pulso esquerdo
  const pulso = u.armL.userData.cotovelo;
  faixa(cor('couroRelogio', 0x6a4426, { roughness: 0.7 }), pulso, 0.098, 0.024, -0.245);
  malha(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 16), cor('douradoRelogio', 0xd8b25a, { metalness: 0.8, roughness: 0.3 }), pulso, -0.1, -0.245, 0, [0, 0, Math.PI / 2]);
  malha(new THREE.CylinderGeometry(0.019, 0.019, 0.004, 16), cor('mostrador', 0xf4f1e8, { roughness: 0.4 }), pulso, -0.107, -0.245, 0, [0, 0, Math.PI / 2]);
}

// o mecânico da base: graxa na roupa (mão limpa na jaqueta, coxa onde ele esfrega a mão, joelho de quem deita
// embaixo de carro), manchas de óleo e a barra suja
const graxa = (a) => `rgba(28,24,20,${a})`;
const maoDeGraxa = () => decalque('maoGraxa', (ctx, w, h) => {
  ctx.fillStyle = graxa(0.6);
  ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.62, w * 0.2, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  [[-0.2, 0.28, -0.35], [-0.07, 0.2, -0.1], [0.07, 0.21, 0.08], [0.19, 0.27, 0.3]].forEach(([dx, y, a]) => {
    ctx.save(); ctx.translate(w * (0.5 + dx), h * (y + 0.12)); ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.045, h * 0.13, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  });
  ctx.save(); ctx.translate(w * 0.24, h * 0.62); ctx.rotate(-0.9);
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.05, h * 0.12, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
}, 64, 64);
const esfregaoGraxa = () => decalque('esfregaoGraxa', (ctx, w, h) => {
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = graxa(0.25 + Math.random() * 0.3); ctx.lineWidth = 4 + Math.random() * 6;
    const y = h * (0.2 + Math.random() * 0.6);
    ctx.beginPath(); ctx.moveTo(w * 0.15, y); ctx.lineTo(w * 0.85, y + (Math.random() - 0.5) * 10); ctx.stroke();
  }
}, 96, 64);
const oleo = () => decalque('oleo', (ctx, w, h) => manchas(ctx, w, h, graxa, 12, [0.1, 0.9, 0.1, 0.9], 0.08), 64, 64);

function roupaDeOficina(u) {
  const t = u.tronco;
  plaquinha(maoDeGraxa(), t, 0.12, 0.12, 0.25, 0.32, 0.2305);
  plaquinha(oleo(), t, 0.16, 0.16, -0.24, 0.66, 0.2305);
  plaquinha(oleo(), t, 0.2, 0.2, 0.15, 0.55, -0.2305, Math.PI);
  [u.legL, u.legR].forEach((p, i) => {
    faixa(esfregaoGraxa(), p, 0.151, 0.18, -0.2, (i ? 1 : -1) * 0.9 - 0.7, 1.4);
    faixa(oleo(), p.userData.joelho, 0.131, 0.16, -0.06, -0.9, 1.8);
    faixa(poeiraBarra(), p.userData.joelho, 0.132, 0.12, -0.27);
  });
  faixa(oleo(), u.armR.userData.cotovelo, 0.098, 0.14, -0.14, -1, 2);
}

// a cozinheira: farinha na mão e na manga, feijão e açafrão no avental, e o pano de prato listrado no ombro
const farinha = (a) => `rgba(246,242,232,${a})`;
const sujeiraCozinha = () => decalque('sujeiraCozinha', (ctx, w, h) => {
  manchas(ctx, w, h, (a) => `rgba(110,62,30,${a * 0.7})`, 7, [0.1, 0.9, 0.15, 0.85], 0.035);
  manchas(ctx, w, h, (a) => `rgba(230,170,30,${a * 0.6})`, 4, [0.2, 0.8, 0.2, 0.8], 0.06);
  ctx.fillStyle = farinha(0.7);
  [[0.3, 0.75], [0.72, 0.35]].forEach(([x, y]) => {
    ctx.save(); ctx.translate(w * x, h * y);
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.07, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();
    [-0.6, -0.2, 0.2, 0.6].forEach((a) => { ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, -h * 0.1, w * 0.016, h * 0.045, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); });
    ctx.restore();
  });
}, 128, 160);
const farinhaManga = () => decalque('farinhaManga', (ctx, w, h) => manchas(ctx, w, h, farinha, 30, [0, 1, 0.3, 1], 0.05), 128, 64);
const panoDePrato = () => matFixo('fig:panoDePrato', () => comContorno(new THREE.MeshStandardMaterial({ roughness: 0.95,
  map: texturaCanvas('panoDePrato', 64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f1ede4'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2f5fae';
    [0.08, 0.14, 0.86, 0.92].forEach((y) => ctx.fillRect(0, h * y, w, 4));
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h);
    manchas(ctx, w, h, (a) => `rgba(170,120,60,${a * 0.4})`, 5, [0.1, 0.9, 0.3, 0.7], 0.08);
  }) })));

function roupaDeCozinha(u, malha) {
  const t = u.tronco;
  plaquinha(sujeiraCozinha(), t, 0.5, 0.62, 0, 0.03, 0.2685);
  plaquinha(farinhaManga(), t, 0.3, 0.2, 0, 0.5, 0.2625);
  [u.armL, u.armR].forEach((b) => faixa(farinhaManga(), b.userData.cotovelo, 0.098, 0.18, -0.17));
  const pano = panoDePrato();
  malha(new RoundedBoxGeometry(0.15, 0.02, 0.44, 2, 0.008), pano, t, -0.27, 0.975, 0);
  malha(new RoundedBoxGeometry(0.15, 0.3, 0.016, 2, 0.006), pano, t, -0.27, 0.83, 0.228, [-0.06, 0, 0.04]);
  malha(new RoundedBoxGeometry(0.15, 0.26, 0.016, 2, 0.006), pano, t, -0.27, 0.85, -0.228, [0.06, 0, -0.03]);
}

// o terno do Vilela: risca de giz fina no paletó e nas mangas, e uns respingos verdes da G-7 no punho direito
const riscaDeGiz = () => decalque('riscaDeGiz', (ctx, w, h) => {
  ctx.fillStyle = 'rgba(205,208,220,0.22)';
  for (let x = 3; x < w; x += 9) ctx.fillRect(x, 0, 1, h);
}, 128, 64);
const respingoG7 = () => decalque('respingoG7', (ctx, w, h) => {
  manchas(ctx, w, h, (a) => `rgba(150,230,60,${a * 0.75})`, 10, [0.3, 0.7, 0.2, 0.8], 0.03);
}, 64, 32);

function ternoDoVilela(u) {
  const t = u.tronco;
  [-1, 1].forEach((l) => plaquinha(riscaDeGiz(), t, 0.29, 0.73, l * 0.23, 0.58, 0.2305));
  plaquinha(riscaDeGiz(), t, 0.77, 0.73, 0, 0.58, -0.2305, Math.PI);
  [-1, 1].forEach((l) => plaquinha(riscaDeGiz(), t, 0.41, 0.73, l * 0.3825, 0.58, 0, l * Math.PI / 2));
  [u.armL, u.armR].forEach((b) => {
    faixa(riscaDeGiz(), b, 0.107, 0.22, -0.2);
    faixa(riscaDeGiz(), b.userData.cotovelo, 0.097, 0.2, -0.15);
  });
  faixa(respingoG7(), u.armR.userData.cotovelo, 0.102, 0.05, -0.29, -0.8, 1.6);
}

// Figurino (camada de detalhe): o que cada um carrega por cima da roupa do Humanoid. Os materiais ficam guardados
// (matFixo): cada cutscene monta o elenco de novo e não precisa compilar tudo outra vez.
function figurino(p, id) {
  const u = p.userData;
  const { tronco, mats } = u;
  const malha = (geo, mat, pai, x, y, z, [rx, ry, rz] = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  };
  // peça de cantos arredondados, presa no tronco (ou em outro pedaço do corpo)
  const peca = (w, h, d, mat, x, y, z, rz = 0, pai = tronco, rx = 0) => malha(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.3), mat, pai, x, y, z, [rx, 0, rz]);
  const cil = (r, h, mat, x, y, z, giro = [0, 0, 0], pai = tronco) => malha(new THREE.CylinderGeometry(r, r, h, 10), mat, pai, x, y, z, giro);
  const cor = (chave, c, o = {}) => matFixo(`fig:${chave}`, () => comContorno(new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o })));
  const pano = (chave, c) => matFixo(`fig:${chave}`, () => comContorno(material('tecido', { cor: c, repetir: [2, 2], aspereza: 0.95, relevo: 0.5 })));
  // plaquinha com a textura só na frente (crachá, tarja de nome)
  const placa = (w, h, mapa, x, y, z, rz = 0) => {
    const lado = cor('placaLado', 0xe8e8e4);
    const frente = matFixo(`fig:placa:${mapa.uuid}`, () => comContorno(new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.55 })));
    return malha(new THREE.BoxGeometry(w, h, 0.006), [lado, lado, lado, lado, frente, lado], tronco, x, y, z, [0, 0, rz]);
  };
  const brilho = (chave, c, emissivo, intensidade) => matFixo(`fig:${chave}`, () => new THREE.MeshStandardMaterial({ color: c, emissive: emissivo, emissiveIntensity: intensidade, metalness: 0.4, roughness: 0.4 }));
  switch (id) {
    case 'rafael': {
      // mochila de lona: corpo, tampa, bolso da frente com duas tiras, bolsos dos lados, alças com fivela e a
      // tira do peito com o engate no meio
      const lona = pano('lona', 0x4a5236), lonaEscura = pano('lonaEscura', 0x343a26);
      const fita = cor('fita', 0x232326, { roughness: 0.7 }), fivela = cor('fivela', 0x55575c, { roughness: 0.45, metalness: 0.3 });
      peca(0.5, 0.56, 0.2, lona, 0, 0.6, -0.34);
      peca(0.52, 0.1, 0.22, lonaEscura, 0, 0.87, -0.345);
      peca(0.36, 0.22, 0.06, lonaEscura, 0, 0.48, -0.465);
      [-1, 1].forEach((l) => {
        peca(0.03, 0.3, 0.014, fita, l * 0.11, 0.56, -0.5);
        peca(0.06, 0.2, 0.14, lonaEscura, l * 0.27, 0.46, -0.34);
        peca(0.075, 0.035, 0.46, fita, l * 0.24, 0.955, 0);                        // alça por cima do ombro
        peca(0.07, 0.4, 0.022, fita, l * 0.25, 0.75, 0.245, l * 0.12);             // alça na frente
        peca(0.08, 0.035, 0.03, fivela, l * 0.275, 0.55, 0.252);
        peca(0.045, 0.2, 0.02, fita, l * 0.32, 0.46, 0.24, l * 0.5);               // ponta da alça, indo para trás
      });
      peca(0.5, 0.03, 0.018, fita, 0, 0.72, 0.256);
      peca(0.06, 0.04, 0.025, fivela, 0, 0.72, 0.262);
      roupaDaFuga(u, mats, malha, { rasgo: 'esq', remendo: 'esq', fita: 'esq', relogio: 'dir' });
      // lanterna presa na alça esquerda, com anéis de borracha e a lente com um brilho fraco
      const corpoLanterna = cor('lanterna', 0x2a2c30, { roughness: 0.4, metalness: 0.5 }), borracha = cor('borracha', 0x151515, { roughness: 0.9 });
      cil(0.03, 0.17, corpoLanterna, -0.255, 0.8, 0.29);
      cil(0.037, 0.045, corpoLanterna, -0.255, 0.905, 0.29);
      cil(0.03, 0.006, brilho('lente', 0xcfd8e0, 0x8a96a0, 0.15), -0.255, 0.929, 0.29);
      [0.74, 0.77].forEach((y) => cil(0.032, 0.012, borracha, -0.255, y, 0.29));
      peca(0.04, 0.07, 0.03, fita, -0.25, 0.8, 0.262);
      // saco de dormir laranja enrolado embaixo da mochila, preso por duas tiras
      malha(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 14), [nylonSaco(), pontaSaco(), pontaSaco()], tronco, 0, 0.215, -0.36, [0, 0, Math.PI / 2]);
      [-0.14, 0.14].forEach((x) => malha(new THREE.CylinderGeometry(0.104, 0.104, 0.03, 14), fita, tronco, x, 0.215, -0.36, [0, 0, Math.PI / 2]));
      // garrafa de alumínio no bolso do lado, com rótulo e tampa azul
      cil(0.036, 0.22, cor('garrafa', 0x6a8fa8, { roughness: 0.3, metalness: 0.6 }), 0.3, 0.56, -0.34);
      cil(0.037, 0.07, cor('rotulo', 0xd9d2c0), 0.3, 0.6, -0.34);
      cil(0.024, 0.035, cor('tampa', 0x2d6cdf, { roughness: 0.5 }), 0.3, 0.686, -0.34);
      // arco recurvo atravessado nas costas (empunhadura enrolada, corda e a tira que prende na mochila) e a
      // aljava de couro com as flechas saindo por cima do ombro direito: os dois formam um X atrás
      const madeira = cor('arco', 0x9a6a3a, { roughness: 0.55 }), couro = cor('aljava', 0x5a3a22, { roughness: 0.7 }), couroEscuro = cor('couroEscuro', 0x3a2414, { roughness: 0.8 });
      const arco = new THREE.Group();
      arco.position.set(-0.04, 0.82, -0.585);
      arco.rotation.z = 0.42;
      tronco.add(arco);
      const pontos = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 10 - 1, a = Math.abs(t);
        pontos.push(new THREE.Vector3(0.11 * (1 - t * t) + (0.05 * Math.max(0, a - 0.72) ** 2) / 0.08, 0.55 * t, 0));
      }
      malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 40, 0.022, 8, false), madeira, arco, 0, 0, 0);
      malha(new THREE.CylinderGeometry(0.03, 0.03, 0.13, 8), couroEscuro, arco, 0.11, 0, 0);
      malha(new THREE.CylinderGeometry(0.005, 0.005, 1.1, 4), cor('corda', 0xd9d2bc), arco, 0.049, 0, 0);
      peca(0.035, 0.03, 0.15, fita, 0.06, 0.865, -0.52);
      const aljava = malha(new THREE.CylinderGeometry(0.055, 0.046, 0.5, 12), couro, tronco, 0.21, 0.98, -0.5, [0.15, 0, -0.38]);
      malha(new THREE.TorusGeometry(0.056, 0.01, 6, 14), couroEscuro, aljava, 0, 0.25, 0, [Math.PI / 2, 0, 0]);
      malha(new THREE.TorusGeometry(0.051, 0.008, 6, 14), couroEscuro, aljava, 0, -0.1, 0, [Math.PI / 2, 0, 0]);
      const haste = cor('haste', 0x8a6a42, { roughness: 0.6 }), penaVermelha = cor('penaVermelha', 0xb8402e), penaClara = cor('penaClara', 0xe8e0cc);
      [[0.02, 0.015, 0], [-0.018, 0.02, 0.1], [0, -0.02, -0.08], [-0.02, -0.015, 0.05]].forEach(([x, z, inc], i) => {
        const flecha = new THREE.Group();
        flecha.position.set(x, 0.25, z);
        flecha.rotation.set(inc * 0.5, 0, inc);
        aljava.add(flecha);
        malha(new THREE.CylinderGeometry(0.0055, 0.0055, 0.2, 5), haste, flecha, 0, 0.06 + i * 0.012, 0);
        [0, 2.09, 4.19].forEach((a) => malha(new THREE.BoxGeometry(0.003, 0.07, 0.022), i % 2 ? penaVermelha : penaClara, flecha, Math.sin(a) * 0.012, 0.12 + i * 0.012, Math.cos(a) * 0.012, [0, a, 0]));
      });
      break;
    }
    case 'marcos': {
      // colete da segurança: placas da frente e das costas, alças nos ombros, faixas dos lados, três porta-
      // carregadores com tampa, o rádio com antena e luz acesa e a tarja SEGURANÇA. Coldre na coxa e joelheiras
      const colete = pano('colete', 0x30362a), coleteClaro = pano('coleteClaro', 0x3d4434), preto = cor('preto', 0x1b1c1e, { roughness: 0.6 });
      [1, -1].forEach((f) => peca(0.6, 0.46, 0.07, colete, 0, 0.62, f * 0.255));
      [-1, 1].forEach((l) => {
        peca(0.12, 0.04, 0.52, colete, l * 0.2, 0.955, 0);
        [1, -1].forEach((f) => peca(0.12, 0.12, 0.04, colete, l * 0.2, 0.9, f * 0.24));
        peca(0.03, 0.22, 0.46, colete, l * 0.355, 0.5, 0);
      });
      [-0.17, 0, 0.17].forEach((x) => {
        peca(0.14, 0.15, 0.06, coleteClaro, x, 0.47, 0.31);
        peca(0.145, 0.045, 0.07, colete, x, 0.54, 0.315);
      });
      peca(0.08, 0.13, 0.05, coleteClaro, -0.2, 0.74, 0.31);
      peca(0.065, 0.14, 0.04, preto, -0.2, 0.8, 0.312);
      cil(0.008, 0.16, preto, -0.215, 0.94, 0.312);
      malha(new THREE.BoxGeometry(0.014, 0.014, 0.006), brilho('ledRadio', 0x111111, 0xb7ff3b, 1.4), tronco, -0.185, 0.85, 0.334);
      placa(0.2, 0.05, tarja('SEGURANÇA'), 0.13, 0.79, 0.293);
      const coxa = u.legR;
      peca(0.07, 0.2, 0.15, preto, 0.18, -0.24, 0.02, 0, coxa);
      peca(0.045, 0.1, 0.07, preto, 0.18, -0.1, 0, 0, coxa);                       // cabo da pistola
      malha(new THREE.TorusGeometry(0.149, 0.012, 6, 20), preto, coxa, 0, -0.3, 0, [Math.PI / 2, 0, 0]);
      [u.legL, u.legR].forEach((perna) => peca(0.18, 0.15, 0.06, preto, 0, -0.04, 0.115, 0, perna.userData.joelho));
      roupaDoSeguranca(u, mats, malha, cor);
      // cassetete na cintura, do lado esquerdo, com o cabo de borracha canelado e o passador do cinto
      const cassetete = malha(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 10), preto, tronco, -0.375, 0.08, 0.06, [0, 0, -0.08]);
      [0.15, 0.17, 0.19, 0.21].forEach((y) => malha(new THREE.CylinderGeometry(0.024, 0.024, 0.01, 10), cor('borrachaCassetete', 0x2a2a2c, { roughness: 0.95 }), cassetete, 0, y, 0));
      malha(new THREE.TorusGeometry(0.03, 0.008, 6, 12), preto, tronco, -0.365, 0.2, 0.06, [Math.PI / 2, 0, 0]);
      // chaveiro de mosquetão na frente do cinto, com três chaves penduradas
      const aco = cor('aco', 0xa8acb0, { metalness: 0.75, roughness: 0.3 }), latao = cor('latao', 0xc9a24a, { metalness: 0.7, roughness: 0.35 });
      malha(new THREE.TorusGeometry(0.026, 0.005, 6, 14), aco, tronco, 0.22, 0.15, 0.215);
      [[-0.012, 0.25, aco], [0.004, -0.05, latao], [0.016, -0.3, aco]].forEach(([x, rz, m]) => {
        const chave = malha(new THREE.BoxGeometry(0.016, 0.05, 0.004), m, tronco, 0.22 + x, 0.105, 0.222, [0, 0, rz]);
        malha(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 10), m, chave, 0, 0.03, 0, [Math.PI / 2, 0, 0]);
      });
      // lanterna tática na alça direita do colete
      const corpoTatica = cor('lanternaTatica', 0x1e1f21, { roughness: 0.45, metalness: 0.5 });
      cil(0.025, 0.12, corpoTatica, 0.22, 0.89, 0.29);
      cil(0.031, 0.035, corpoTatica, 0.22, 0.965, 0.29);
      cil(0.025, 0.005, brilho('lente', 0xcfd8e0, 0x8a96a0, 0.15), 0.22, 0.984, 0.29);
      break;
    }
    case 'helena': {
      // jaleco: abas compridas na frente e atrás, bolsos de baixo e mais um botão; bolso do peito com duas
      // canetas; crachá da Biovida no cordão verde
      const cordao = cor('cordao', 0x6fbf2a);
      [-1, 1].forEach((l) => {
        peca(0.3, 0.48, 0.08, mats.shirt, l * 0.23, -0.01, 0.2);
        peca(0.15, 0.13, 0.02, mats.detalhe, l * 0.24, -0.08, 0.245);
        peca(0.016, 0.265, 0.006, cordao, l * 0.035, 0.77, 0.211, -l * 0.19, tronco, -0.1);
      });
      peca(0.78, 0.48, 0.08, mats.shirt, 0, -0.01, -0.2);
      malha(new THREE.BoxGeometry(0.026, 0.026, 0.01), mats.detalhe, tronco, -0.11, 0.12, 0.245);
      peca(0.11, 0.1, 0.016, mats.detalhe, -0.26, 0.7, 0.236);
      cil(0.011, 0.09, cor('canetaAzul', 0x2a4ab0, { roughness: 0.4 }), -0.285, 0.755, 0.241);
      cil(0.011, 0.085, cor('canetaPreta', 0x1a1a1a, { roughness: 0.4 }), -0.255, 0.752, 0.241);
      malha(new THREE.BoxGeometry(0.02, 0.02, 0.008), mats.metal, tronco, 0, 0.625, 0.216);
      placa(0.075, 0.11, cracha(), 0, 0.56, 0.214);
      jalecoUsado(u, malha, cor);
      // estetoscópio no pescoço: o tubo contorna a gola, uma ponta desce com o diafragma e a outra com as olivas
      const tubo = cor('tuboEstetoscopio', 0x26282c, { roughness: 0.5 }), metal = cor('metalEstetoscopio', 0xc8ccd0, { metalness: 0.8, roughness: 0.25 });
      const caminho = (pts) => malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 48, 0.009, 6, false), tubo, tronco, 0, 0, 0);
      caminho([[-0.13, 0.6, 0.258], [-0.16, 0.78, 0.252], [-0.21, 0.93, 0.15], [-0.2, 1.0, -0.06], [0, 1.0, -0.23], [0.2, 1.0, -0.06], [0.21, 0.93, 0.15], [0.17, 0.8, 0.252], [0.15, 0.7, 0.258]]);
      cil(0.032, 0.016, metal, -0.13, 0.575, 0.262, [Math.PI / 2, 0, 0]);
      cil(0.026, 0.006, cor('diafragma', 0x1a1a1c, { roughness: 0.6 }), -0.13, 0.575, 0.272, [Math.PI / 2, 0, 0]);
      [-1, 1].forEach((l) => {
        malha(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6), metal, tronco, 0.15 + l * 0.022, 0.645, 0.262, [0, 0, l * 0.18]);
        malha(new THREE.SphereGeometry(0.012, 8, 6), cor('oliva', 0x1a1a1c), tronco, 0.15 + l * 0.034, 0.585, 0.262);
      });
      // frascos de amostra no bolso direito, com o líquido verde brilhando de leve, e as luvas azuis saindo do esquerdo
      const vidro = matFixo('fig:vidroFrasco', () => new THREE.MeshStandardMaterial({ color: 0xdfeee8, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
      const liquido = brilho('amostra', 0x5fd38a, 0x3fae6a, 0.5), tampa = cor('tampaFrasco', 0x2d6cdf, { roughness: 0.5 });
      [[0.19, 0.0], [0.235, 0.015], [0.28, -0.005]].forEach(([x, y]) => {
        cil(0.013, 0.075, vidro, x, y, 0.248);
        cil(0.01, 0.045, liquido, x, y - 0.012, 0.248);
        cil(0.014, 0.016, tampa, x, y + 0.045, 0.248);
      });
      const luva = cor('luvaAzul', 0x3b82f6, { roughness: 0.55 });
      peca(0.07, 0.05, 0.03, luva, -0.23, -0.005, 0.25, 0.25);
      [[-0.26, 0.035, 0.4], [-0.24, 0.04, 0.15], [-0.215, 0.035, -0.1]].forEach(([x, y, rz]) => peca(0.018, 0.06, 0.018, luva, x, y, 0.252, rz));
      break;
    }
    case 'zeca': {
      // pochete atravessada no peito (alça do ombro direito até a cintura; a bolsa, com zíper amarelo, fica
      // embaixo, do lado esquerdo) e o cordão de ouro com a medalha
      const giro = -0.7;
      peca(0.05, 0.85, 0.02, cor('alcaPochete', 0x2a2a30), -0.025, 0.625, 0.268, giro);
      peca(0.12, 0.26, 0.08, pano('pochete', 0x1c1c22), -0.122, 0.51, 0.295, giro);
      peca(0.008, 0.22, 0.006, cor('ziperPochete', 0xfacc15, { roughness: 0.5 }), -0.099, 0.491, 0.337, giro);
      const ouro = cor('ouro', 0xd8a838, { metalness: 0.8, roughness: 0.3 });
      [-1, 1].forEach((l) => malha(new THREE.BoxGeometry(0.009, 0.16, 0.009), ouro, tronco, l * 0.028, 0.81, 0.208, [-0.12, 0, -l * 0.3]));
      cil(0.03, 0.01, ouro, 0, 0.725, 0.213, [Math.PI / 2, 0, 0]);
      roupaDeOficina(u);
      // chave inglesa enfiada no cinto, chave de fenda no bolso da jaqueta, estopa vermelha pendurada no bolso de
      // trás e um rolo de fio de cobre preso no passador
      const aco = cor('aco', 0xa8acb0, { metalness: 0.75, roughness: 0.3 });
      const inglesa = new THREE.Group();
      inglesa.position.set(-0.26, 0.12, 0.238);
      inglesa.rotation.z = 0.12;
      tronco.add(inglesa);
      peca(0.032, 0.22, 0.014, aco, 0, 0, 0, 0, inglesa);
      peca(0.085, 0.045, 0.016, aco, 0, 0.125, 0, 0, inglesa);
      [-1, 1].forEach((l) => peca(0.022, 0.05, 0.016, aco, l * 0.03, 0.165, 0, 0, inglesa));
      malha(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), aco, inglesa, 0, 0.11, 0.01, [Math.PI / 2, 0, 0]);
      cil(0.014, 0.08, cor('cabFenda', 0xfacc15, { roughness: 0.5 }), 0.29, 0.5, 0.248);
      cil(0.015, 0.018, cor('preto', 0x1b1c1e, { roughness: 0.6 }), 0.29, 0.468, 0.248);
      const estopa = pano('estopa', 0xb02a2a);
      peca(0.13, 0.2, 0.02, estopa, 0.17, 0.02, -0.222, 0.08);
      peca(0.07, 0.12, 0.02, estopa, 0.21, -0.1, -0.226, -0.15);
      const cobre = cor('cobre', 0xc8743a, { metalness: 0.85, roughness: 0.3 });
      [0, 0.012, -0.01].forEach((d, i) => malha(new THREE.TorusGeometry(0.075 + d, 0.008, 6, 20), cobre, tronco, -0.12 + i * 0.006, 0.08 + i * 0.004, -0.235, [0, 0, i * 0.3]));
      break;
    }
    case 'cida': {
      // avental de cozinha xadrez: peitilho, saia até o meio da coxa, bolso vermelho, alças do pescoço e a faixa
      // da cintura com o laço atrás
      const fitaAvental = cor('fitaAvental', 0xf4efe6);
      const avental = (chave, rx, ry) => matFixo(`fig:avental:${chave}`, () => comContorno(new THREE.MeshStandardMaterial({ map: xadrez(rx, ry), roughness: 0.9 })));
      peca(0.32, 0.46, 0.02, avental('peito', 4, 6), 0, 0.59, 0.252);
      peca(0.52, 0.66, 0.02, avental('saia', 6, 8), 0, 0.03, 0.258);
      peca(0.22, 0.12, 0.012, cor('bolsoAvental', 0xc0303c), 0, -0.04, 0.272);
      [-1, 1].forEach((l) => {
        peca(0.03, 0.14, 0.012, fitaAvental, l * 0.125, 0.885, 0.203, l * 0.37, tronco, -0.3);
        peca(0.08, 0.05, 0.03, fitaAvental, l * 0.05, 0.36, -0.245, l * 0.5);
      });
      peca(0.68, 0.035, 0.43, fitaAvental, 0, 0.36, 0);
      roupaDeCozinha(u, malha);
      // colher de pau no bolso do avental, caderninho da despensa preso na faixa e as pulseiras coloridas
      const pau = cor('colherPau', 0xb88a52, { roughness: 0.7 });
      malha(new THREE.CylinderGeometry(0.009, 0.011, 0.3, 8), pau, tronco, 0.06, 0.08, 0.267, [0, 0, -0.08]);
      const concha = malha(new THREE.SphereGeometry(0.032, 12, 8), pau, tronco, 0.072, 0.25, 0.267, [0, 0, -0.08]);
      concha.scale.set(1, 1.4, 0.45);
      peca(0.085, 0.115, 0.016, cor('capaCaderno', 0x2f6f4f, { roughness: 0.8 }), -0.2, 0.33, 0.29, 0.12);
      peca(0.075, 0.105, 0.012, cor('folhas', 0xf2ecd8), -0.2, 0.33, 0.285, 0.12);
      cil(0.006, 0.12, cor('lapisCida', 0xf2c230), -0.16, 0.36, 0.3, [0, 0, 0.12]);
      ['pulseiraRosa', 'pulseiraOuro', 'pulseiraVerde'].forEach((chave, i) => malha(new THREE.TorusGeometry(0.106, 0.007, 6, 18), cor(chave, [0xdb2777, 0xd8a838, 0x2f9f6a][i], i === 1 ? { metalness: 0.8, roughness: 0.3 } : {}), u.armR.userData.cotovelo, 0, -0.26 + i * 0.02, 0, [Math.PI / 2 + (i - 1) * 0.15, 0, 0]));
      break;
    }
    case 'vilela': {
      // gravata vinho com nó e ponta, crachá da Biovida preso no bolso do peito, lenço no bolso e o broche verde
      // na lapela
      const gravata = pano('gravata', 0x6a1a26);
      // colete do terno por baixo do paletó, com dois botões aparecendo embaixo da gravata
      peca(0.17, 0.36, 0.016, pano('coleteTerno', 0x262c38), 0, 0.55, 0.208);
      [0.42, 0.385].forEach((y) => malha(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10), mats.metal, tronco, 0, y, 0.218, [Math.PI / 2, 0, 0]));
      peca(0.05, 0.045, 0.03, gravata, 0, 0.84, 0.222);
      peca(0.07, 0.34, 0.012, gravata, 0, 0.64, 0.222);
      malha(new THREE.BoxGeometry(0.05, 0.05, 0.012), gravata, tronco, 0, 0.47, 0.222, [0, 0, Math.PI / 4]);
      peca(0.11, 0.015, 0.01, mats.detalhe, -0.26, 0.755, 0.234);
      peca(0.07, 0.03, 0.012, cor('lenco', 0xf2f2ee), -0.27, 0.775, 0.234);
      malha(new THREE.BoxGeometry(0.02, 0.02, 0.008), mats.metal, tronco, -0.25, 0.73, 0.24);
      placa(0.075, 0.11, cracha(), -0.25, 0.665, 0.238);
      cil(0.013, 0.008, brilho('broche', 0x2a4a0a, 0xb7ff3b, 0.5), 0.12, 0.84, 0.249, [Math.PI / 2, 0, 0]);
      ternoDoVilela(u);
      // prendedor de gravata, abotoaduras e relógio de ouro, e a caneta injetora da G-7 saindo do bolso de baixo
      const ouro = cor('ouro', 0xd8a838, { metalness: 0.8, roughness: 0.3 });
      peca(0.075, 0.009, 0.008, ouro, 0, 0.62, 0.231);
      [u.armL, u.armR].forEach((b) => {
        const lado = Math.sign(b.position.x);
        malha(new THREE.BoxGeometry(0.012, 0.022, 0.022), ouro, b.userData.cotovelo, lado * 0.104, -0.29, 0.03);
      });
      const pulso = u.armL.userData.cotovelo;
      faixa(ouro, pulso, 0.098, 0.022, -0.245);
      malha(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 18), ouro, pulso, -0.1, -0.245, 0, [0, 0, Math.PI / 2]);
      malha(new THREE.CylinderGeometry(0.021, 0.021, 0.004, 18), cor('mostradorPreto', 0x101418, { roughness: 0.3 }), pulso, -0.107, -0.245, 0, [0, 0, Math.PI / 2]);
      const injetora = new THREE.Group();
      injetora.position.set(0.27, 0.52, 0.247);
      injetora.rotation.z = -0.15;
      tronco.add(injetora);
      malha(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 12), cor('injetora', 0xdde2e8, { metalness: 0.4, roughness: 0.3 }), injetora, 0, 0, 0);
      malha(new THREE.CylinderGeometry(0.0155, 0.0155, 0.035, 12), brilho('g7', 0x5fd38a, 0xb7ff3b, 0.9), injetora, 0, 0.02, 0);
      malha(new THREE.CylinderGeometry(0.017, 0.017, 0.03, 12), cor('tampaInjetora', 0x6a1a26, { roughness: 0.5 }), injetora, 0, 0.075, 0);
      break;
    }
  }
}

// Veste num humanoide já montado o rosto e o figurino de um personagem do elenco (o chefe Vilela da luta final
// usa o mesmo Vilela das cutscenes)
export function vestirPersonagem(p, id) {
  detalharRosto(p, id);
  if (p.userData.detalhe) figurino(p, id);
}

export function criarPersonagem(id, extra = {}) {
  const look = LOOKS[id];
  if (!look) throw new Error(`Personagem sem look no palco: ${id}`);
  const p = createHumanoid({ ...look, ...extra });
  detalharRosto(p, id);
  if (p.userData.detalhe) figurino(p, id);
  return p;
}

// --- Cenários --------------------------------------------------------------------------------
function laboratorio(scene) {
  scene.background = new THREE.Color(0x0d1117);
  scene.fog = new THREE.Fog(0x0d1117, 14, 42);
  chao(scene, std({ map: concretoTexture(8, 8), color: 0xbfc7d1 }));

  const parede = std({ map: concretoTexture(6, 1), color: 0x9aa5b1 });
  scene.add(bloco(26, 6, 0.5, parede, 0, 3, -7));
  scene.add(bloco(0.5, 6, 16, parede, -13, 3, 0));
  scene.add(bloco(0.5, 6, 16, parede, 13, 3, 0));

  const mesa = std({ color: 0xdfe6ee, metalness: 0.3, roughness: 0.4 });
  scene.add(bloco(3.4, 0.9, 1.4, mesa, -7, 0.45, -4.5));
  scene.add(bloco(3.4, 0.9, 1.4, mesa, 7, 0.45, -4.5));

  // tanque com líquido verde brilhante
  const tanque = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 3.2, 20),
    std({ color: 0x38d97a, emissive: 0x1a9d52, emissiveIntensity: 0.9, transparent: true, opacity: 0.55 })
  );
  tanque.position.set(-10, 1.6, -3);
  scene.add(tanque);
  const luzTanque = new THREE.PointLight(0x38d97a, 25, 10, 2);
  luzTanque.position.set(-10, 2, -2);
  scene.add(luzTanque);

  // luz fria do teto + luz vermelha de alarme
  const teto = new THREE.PointLight(0xcfe8ff, 70, 28, 2);
  teto.position.set(0, 5.5, 1);
  scene.add(teto);
  const alarme = new THREE.PointLight(0xff2a2a, 80, 20, 2);
  alarme.position.set(-9, 4.2, -5);
  scene.add(alarme);
  const lampada = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 12), std({ color: 0xff3333, emissive: 0xff1111, emissiveIntensity: 2 }));
  lampada.position.copy(alarme.position);
  scene.add(lampada);

  const lab = laboratorioCheio(scene);
  return {
    atualizar(t) {
      alarme.intensity = 15 + 85 * Math.max(0, Math.sin(t * 5));
      teto.intensity = 62 + Math.sin(t * 23) * 8 * (Math.sin(t * 1.3) > 0.8 ? 1 : 0.2);
      lab.atualizar(t);
    },
  };
}

// O laboratório da Biovida cheio: luminárias de tubo no teto (uma piscando, uma apagada), janela de observação para
// o corredor, prateleiras com frascos, placas de risco, bancadas com monitores, microscópio e tubos de ensaio,
// geladeira de amostras, canos subindo do tanque, carrinho, cadeira caída, papéis e cabos no chão. Tudo depois do
// alarme: coisa derrubada e tela ainda ligada. Uma luz a mais só (o brilho dos monitores); o resto é emissivo.
function laboratorioCheio(scene) {
  const add = (...o) => { o.forEach((m) => scene.add(m)); return o[0]; };
  const metal = std({ color: 0x8a949e, metalness: 0.6, roughness: 0.4 });
  const escuro = std({ color: 0x1c2128, roughness: 0.6 });
  const branco = std({ color: 0xd8dee6, roughness: 0.5 });
  const brilhoMat = (cor, f = 1.6) => std({ color: cor, emissive: cor, emissiveIntensity: f });

  // teto baixo escuro com as luminárias de tubo
  add(bloco(26, 0.2, 16, escuro, 0, 6.1, 0));
  const tubos = [];
  [[-6, -3], [0, -3], [6, -3], [-6, 1.5], [0, 1.5], [6, 1.5]].forEach(([x, z], i) => {
    add(bloco(2.6, 0.1, 0.4, metal, x, 5.5, z));
    const tubo = add(bloco(2.4, 0.06, 0.12, brilhoMat(0xe8f4ff, i === 4 ? 0 : 2.2), x, 5.43, z));
    tubos.push({ m: tubo.material, pisca: i === 2 });
    [-1, 1].forEach((l) => add(bloco(0.02, 0.6, 0.02, metal, x + l, 5.8, z)));   // os cabos que seguram
  });

  // janela de observação no fundo, com o corredor esverdeado atrás e a grade da moldura
  add(new THREE.Mesh(new THREE.PlaneGeometry(7, 2.2), new THREE.MeshBasicMaterial({ color: 0x0f3a36 })));
  scene.children.at(-1).position.set(2.5, 3.1, -6.74);
  for (let i = 0; i <= 4; i++) add(bloco(0.08, 2.3, 0.1, metal, -1 + i * 1.75, 3.1, -6.7));
  [1.95, 4.25].forEach((y) => add(bloco(7.1, 0.1, 0.12, metal, 2.5, y, -6.7)));

  // placas: risco biológico e o nome do laboratório
  const placa = (linhas, fundo, cor, w, h, x, y, z, ry = 0) => {
    const tex = textura(256, 128, (g, W, H) => {
      g.fillStyle = fundo; g.fillRect(0, 0, W, H);
      g.fillStyle = cor; g.font = 'bold 30px sans-serif'; g.textAlign = 'center';
      linhas.forEach((l, i) => g.fillText(l, W / 2, H / 2 + 10 + (i - (linhas.length - 1) / 2) * 34));
    });
    const m = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), std({ map: tex, roughness: 0.6 })));
    m.position.set(x, y, z);
    m.rotation.y = ry;
  };
  placa(['⚠ RISCO', 'BIOLÓGICO'], '#e8b81a', '#111', 1.3, 0.65, -4.2, 3.4, -6.74);
  placa(['BIOVIDA', 'LAB 3 · G-7'], '#1a222c', '#dfe8f2', 2, 1, 8.5, 4.2, -6.74);
  placa(['ACESSO', 'RESTRITO'], '#a01c1c', '#fff', 1, 0.5, 12.74, 3, -2, -Math.PI / 2);

  // prateleiras na parede do fundo com frascos (alguns acesos, verde da G-7 e âmbar)
  const vidro = (cor, acende) => std({ color: cor, emissive: acende ? cor : 0x000000, emissiveIntensity: 0.9, transparent: true, opacity: 0.8, roughness: 0.2 });
  [[-9.5, 2.2], [-9.5, 3.1], [-6.6, 2.6]].forEach(([x, y], k) => {
    add(bloco(2.6, 0.06, 0.4, metal, x, y, -6.55));
    for (let i = 0; i < 6; i++) {
      const f = add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24 + (i % 3) * 0.06, 8), vidro([0x38d97a, 0xffb040, 0x9ad0ff][(i + k) % 3], (i + k) % 2 === 0)));
      f.position.set(x - 1.1 + i * 0.42, y + 0.16, -6.55);
    }
  });

  // bancadas: monitores com gráfico verde, microscópio, estante de tubos de ensaio, papéis
  const tela = textura(128, 80, (g, W, H) => {
    g.fillStyle = '#04140c'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#3cff8a'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x < W; x += 4) g.lineTo(x, H * 0.55 + Math.sin(x * 0.2) * 10 + (x > 70 ? -18 : 0));
    g.stroke();
    g.fillStyle = '#ff4040'; g.font = 'bold 12px monospace'; g.fillText('G-7 CONTENÇÃO: FALHA', 6, 14);
  });
  const telaMat = std({ map: tela, emissive: 0xffffff, emissiveMap: tela, emissiveIntensity: 1.1 });
  [[-7, -4.5], [7, -4.5]].forEach(([x, z], k) => {
    [-0.9, 0.5].forEach((dx, i) => {
      add(bloco(0.9, 0.58, 0.06, escuro, x + dx, 1.32, z - 0.35));
      const t = add(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.5), telaMat));
      t.position.set(x + dx, 1.32, z - 0.31);
      add(bloco(0.08, 0.3, 0.08, escuro, x + dx, 0.98, z - 0.4));
    });
    // microscópio: base, coluna e o tubo inclinado
    add(bloco(0.3, 0.06, 0.35, branco, x + 1.3, 0.93, z + 0.1), bloco(0.08, 0.4, 0.1, branco, x + 1.3, 1.15, z));
    const ocular = add(bloco(0.08, 0.3, 0.08, escuro, x + 1.3, 1.36, z + 0.08));
    ocular.rotation.x = 0.5;
    // estante com tubos de ensaio coloridos
    add(bloco(0.6, 0.12, 0.18, metal, x - 1.5, 0.96, z + 0.35));
    for (let i = 0; i < 6; i++) add(bloco(0.04, 0.2, 0.04, vidro([0x38d97a, 0xff6040, 0x9ad0ff][i % 3], i % 2), x - 1.75 + i * 0.1, 1.08, z + 0.35));
    // papéis espalhados em cima
    for (let i = 0; i < 4; i++) { const p = add(bloco(0.3, 0.005, 0.4, std({ color: 0xeef0f2 }), x - 0.5 + i * 0.3, 0.905, z + 0.3)); p.rotation.y = (i - 1.5) * 0.4 + k; }
  });
  const luzTelas = add(new THREE.PointLight(0x5aff9a, 7, 5, 2));
  luzTelas.position.set(7, 1.6, -3.6);

  // geladeira de amostras com porta de vidro e luz fria por dentro
  add(bloco(1.6, 2.4, 0.9, branco, 11, 1.2, -5.6));
  add(bloco(1.4, 2.1, 0.04, brilhoMat(0x9ad8ff, 0.7), 11, 1.25, -5.13));
  for (let y = 0.6; y < 2.2; y += 0.5) add(bloco(1.4, 0.03, 0.7, metal, 11, y, -5.6));

  // canos saindo do tanque para o teto e um segundo tanque menor, apagado
  [[-10.6, -3.2], [-9.4, -3.2]].forEach(([x, z]) => add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.9, 8), metal)).position.set(x, 4.6, z));
  const tanque2 = add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 16), std({ color: 0x2a5a48, transparent: true, opacity: 0.5, roughness: 0.15 })));
  tanque2.position.set(-11.6, 1.1, -0.6);

  // chão depois da correria: cadeira caída, carrinho, papéis, cabo e vidro quebrado
  const cadeira = new THREE.Group();
  cadeira.add(bloco(0.5, 0.06, 0.5, escuro, 0, 0.5, 0), bloco(0.5, 0.5, 0.06, escuro, 0, 0.78, -0.22), bloco(0.06, 0.5, 0.06, metal, 0, 0.25, 0));
  cadeira.position.set(3.6, 0.26, -1.8);
  cadeira.rotation.set(0, 0.6, Math.PI / 2);
  add(cadeira);
  const carrinho = new THREE.Group();
  [0.15, 0.75].forEach((y) => carrinho.add(bloco(1, 0.05, 0.6, metal, 0, y, 0)));
  [[-0.45, -0.25], [0.45, -0.25], [-0.45, 0.25], [0.45, 0.25]].forEach(([x, z]) => carrinho.add(bloco(0.04, 0.75, 0.04, metal, x, 0.4, z)));
  carrinho.add(bloco(0.4, 0.25, 0.3, branco, -0.2, 0.9, 0), bloco(0.2, 0.3, 0.2, vidro(0x38d97a, true), 0.25, 0.92, 0));
  carrinho.position.set(-4.5, 0, -2.6);
  carrinho.rotation.y = 0.3;
  add(carrinho);
  const r = rng(71);
  for (let i = 0; i < 18; i++) {
    const p = add(bloco(0.28, 0.004, 0.36, std({ color: i % 4 ? 0xe6e9ee : 0xf2e6b0 }), -8 + r() * 16, 0.004, -5 + r() * 7));
    p.rotation.y = r() * 6.28;
  }
  for (let i = 0; i < 10; i++) {
    const v = add(bloco(0.08 + r() * 0.1, 0.01, 0.06 + r() * 0.08, std({ color: 0xbfe8ff, transparent: true, opacity: 0.7, roughness: 0.1 }), -9.5 + r() * 2, 0.01, -1.5 + r() * 2.5));
    v.rotation.y = r() * 6.28;
  }
  for (let i = 0; i < 6; i++) {   // cabo do carrinho até a bancada, em gomos
    const c = add(bloco(0.95, 0.04, 0.04, escuro, -5.6 + i * 0.25, 0.02, -3.2 - i * 0.22));
    c.rotation.y = 0.75 + Math.sin(i) * 0.3;
  }

  return {
    atualizar(t) {
      for (const tb of tubos) if (tb.pisca) tb.m.emissiveIntensity = Math.sin(t * 9) + Math.sin(t * 23) > 1.2 ? 0.2 : 2.2;
      luzTelas.intensity = 6.5 + Math.sin(t * 13) * 0.6;
    },
  };
}

// Texturas próprias dos cenários
const terraBatida = () => textura(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#7a6246';
  ctx.fillRect(0, 0, w, h);
  const r = rng(33);
  for (let i = 0; i < 2600; i++) { ctx.fillStyle = ['#6b5539', '#8a7152', '#5e4a32', '#947b5a'][i % 4]; ctx.fillRect(r() * w, r() * h, 2 + r() * 2, 2); }
  ctx.strokeStyle = 'rgba(40,30,20,0.35)';
  ctx.lineWidth = 6;
  for (const y of [70, 92]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(80, y + 14, 170, y - 14, w, y + 4); ctx.stroke(); }
}, { repetir: true, rep: [70, 70] });

function mureta(scene, z, largura, mat, capa) {
  scene.add(bloco(largura, 0.9, 0.5, mat, 0, 0.45, z));
  scene.add(bloco(largura, 0.12, 0.72, capa, 0, 0.96, z));
  for (let x = -largura / 2 + 1.5; x < largura / 2; x += 6) scene.add(bloco(0.55, 1.3, 0.7, capa, x, 0.65, z));
}

function barril(scene, x, z, fogo = false) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.1, 14), std({ color: fogo ? 0x4a3a30 : 0x5a3b22, metalness: fogo ? 0.5 : 0.1 }));
  b.position.set(x, 0.55, z);
  b.castShadow = true;
  scene.add(b);
  if (!fogo) return null;
  const chama = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.8, 8), new THREE.MeshBasicMaterial({ color: 0xff8a2a }));
  chama.position.set(x, 1.5, z);
  const luz = new THREE.PointLight(0xff7a2a, 22, 11, 2);
  luz.position.set(x, 1.9, z);
  const g = brilho(0xff8a3d, 2.4, 0.55);
  g.position.set(x, 1.6, z);
  scene.add(chama, luz, g);
  return { chama, luz, g };
}

function base(scene, { nivel = 0 } = {}) {
  // anoitecer com lua (escolhido pelo Felipe em 23/11): o luar azul contra o fogo laranja das fogueiras, dos
  // barris e dos lampiões; o resto de pôr do sol fica só na faixa do horizonte
  const C = {
    neblina: 0x2c3050, ceu: [[0, '#0c1532'], [0.42, '#1f2c5a'], [0.74, '#45466e'], [0.9, '#8a5260'], [1, '#c8704a']],
    longe: '#3a3554', perto: '#1d1a2e', hemi: [0x5a74e0, 0x342818, 0.7], lua: [0x7896ff, 2.4], estrelas: 0.6,
  };
  scene.fog = new THREE.Fog(C.neblina, 36, 150);
  const dirLua = [0.5, 0.42, -0.76];   // alta, à direita do fundo: banha o portão e a muralha da esquerda
  ceu(scene, { paradas: C.ceu });
  lua(scene, { dir: dirLua, tamanho: 9 });
  estrelas(scene, { brilhoMax: C.estrelas });
  // em volta: o mar atrás da fogueira (-z, u perto de 0,5) e Copacabana na frente, depois do portão (+z, u perto
  // de 0); a orla de Ipanema baixa e longe à esquerda. u do panorama: x = sen(2πu)·R, z = cos(2πu)·R
  const focos = [0.02, 0.11, 0.19, 0.8, 0.9];   // onde a cidade queima
  const navio = 0.56;   // um navio pegando fogo no mar
  const faixa = (ctx, W, H, u0, u1, fn) => {   // desenha só entre u0 e u1 (pode passar de 1, dá a volta)
    for (const k of [-1, 0]) { ctx.save(); ctx.beginPath(); ctx.rect((u0 + k) * W, 0, (u1 - u0) * W, H); ctx.clip(); fn(); ctx.restore(); }
  };
  panorama(scene, {
    raio: 118, altura: 44, cor: C.longe, seed: 31, ordem: 0,
    desenhar: (ctx, W, H, r) => {
      faixa(ctx, W, H, 0.6, 1.3, () => silhueta.morros(ctx, W, H, r, { base: 0.16, amp: 0.22 }));   // os morros atrás da cidade
      faixa(ctx, W, H, 0.4, 0.5, () => silhueta.morros(ctx, W, H, r, { base: 0.0, amp: 0.07 }));   // ilhas baixas no mar
      [...focos, navio].forEach((u) => claraoFogo(ctx, W, H, u, { larg: 60, alt: 0.3, forca: 0.45 }));
      ctx.fillStyle = C.longe;
      faixa(ctx, W, H, 0.64, 1.3, () => silhueta.predios(ctx, W, H, r, { minH: 0.1, maxH: 0.38, quebrados: 0.3, janelas: 0.015, janelaCor: '#e8803a' }));
      // o navio: casco e a ponte de comando recortados contra o clarão
      const cx = navio * W;
      ctx.beginPath(); ctx.moveTo(cx - 46, H - 6); ctx.lineTo(cx + 52, H - 6); ctx.lineTo(cx + 40, H); ctx.lineTo(cx - 40, H); ctx.closePath(); ctx.fill();
      ctx.fillRect(cx - 40, H - 11, 70, 6); ctx.fillRect(cx + 8, H - 22, 16, 12); ctx.fillRect(cx + 13, H - 30, 4, 9);
    },
  });
  panorama(scene, {
    raio: 86, altura: 32, cor: C.perto, seed: 44, ordem: 1,
    desenhar: (ctx, W, H, r) => {
      faixa(ctx, W, H, 0.7, 1.27, () => silhueta.predios(ctx, W, H, r, { minH: 0.12, maxH: 0.55, janelas: 0.03, janelaCor: '#ff9a4a', quebrados: 0.35 }));
      focos.forEach((u) => claraoFogo(ctx, W, H, u + 0.012, { larg: 40, alt: 0.22, forca: 0.3 }));
    },
  });
  mar(scene, { z0: -20, paradas: [[0, '#8a88a8'], [0.2, '#56669a'], [1, '#34447a']], brilhoCor: '#d8e0ff', inclinacao: 0.5 });   // o luar no mar
  cidadeEmRuinas(scene, { faixas: [[-0.2, 0.22]] });   // os prédios de verdade mais perto, depois do portão
  // fumaça clara de baixo (o fogo acende) e azulada em cima (a lua)
  const fumaca = colunasFumaca(scene, [...focos, navio].map((u, i) => ({ u, raio: u === navio ? 110 : 100, altura: 48 + (i % 3) * 9, larg: 13 + (i % 2) * 4, vel: 0.01 + (i % 3) * 0.003 })), {
    baixo: 0x7a4632, alto: 0x3c4260, opacidade: 0.92, vento: [0.9, 0, 0.2], baforadas: 14,
  });

  scene.add(new THREE.HemisphereLight(...C.hemi));
  sol(scene, C.lua[0], C.lua[1], dirLua.map((v) => v * 40));   // a luz da lua faz a sombra

  // chão de terra batida com uma laje de concreto onde a equipe se reúne
  const terra = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), std({ map: terraBatida(), roughness: 1 }));
  terra.rotation.x = -Math.PI / 2;
  terra.receiveShadow = true;
  scene.add(terra);
  const laje = bloco(26, 0.06, 15, pisoGasto(), 0, 0.03, -1);   // concreto gasto: juntas, trincas, caminhos batidos, fuligem e poças
  scene.add(laje);

  // torre de vigia com holofote que varre a base
  const madeira = std({ map: madeiraTexture() });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => scene.add(bloco(0.25, 6.5, 0.25, madeira, -7.5 + a * 1.1, 3.25, -12 + b * 1.1)));
  scene.add(bloco(3, 0.2, 3, madeira, -7.5, 6.5, -12));
  // cabine: pilares do piso ao telhado, guarda-corpo de tábua e telhado de quatro águas por cima da laje
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => scene.add(bloco(0.16, 1.62, 0.16, madeira, -7.5 + a * 1.38, 7.41, -12 + b * 1.38)));
  [[0, 1.38, 3, 0.1], [0, -1.38, 3, 0.1], [1.38, 0, 0.1, 3], [-1.38, 0, 0.1, 3]].forEach(([dx, dz, w, d]) => {
    scene.add(bloco(w, 0.5, d, madeira, -7.5 + dx, 6.88, -12 + dz));   // tábuas até a cintura
    scene.add(bloco(w + 0.06, 0.08, d + 0.06, madeira, -7.5 + dx, 7.62, -12 + dz));   // corrimão
  });
  const zinco = std({ color: 0x3a3f46, metalness: 0.5, roughness: 0.6 });
  scene.add(bloco(3.4, 0.12, 3.4, zinco, -7.5, 8.22, -12));
  const cumeeira = new THREE.Mesh(new THREE.ConeGeometry(2.45, 0.7, 4), zinco);
  cumeeira.rotation.y = Math.PI / 4;
  cumeeira.position.set(-7.5, 8.63, -12);
  cumeeira.castShadow = true;
  scene.add(cumeeira);
  const holofote = new THREE.SpotLight(0xfff0d0, 260, 50, 0.32, 0.5, 1.4);
  holofote.position.set(-7.5, 7.3, -11.0);
  scene.add(holofote, holofote.target);
  const farol = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.12, 14), new THREE.MeshBasicMaterial({ color: 0xfff6d8 }));
  farol.rotation.x = Math.PI / 2;
  farol.position.set(-7.5, 7.3, -10.95);
  const carcaca = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.45, 14, 1, true), std({ color: 0x24262a, metalness: 0.5, side: THREE.DoubleSide }));
  carcaca.rotation.x = Math.PI / 2;
  carcaca.position.set(-7.5, 7.3, -11.2);
  const fg = brilho(0xfff0c0, 0.9, 0.45);
  fg.position.copy(holofote.position);
  scene.add(farol, carcaca, fg);

  // fogueira com pedras, toras e brasas
  const pedras = std({ color: 0x57534e, roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const p = bloco(0.4, 0.28, 0.36, pedras, Math.cos(a) * 0.95, 0.14, -3.6 + Math.sin(a) * 0.95);
    p.rotation.y = a;
    scene.add(p);
  }
  const tora = std({ color: 0x3a2618, roughness: 1 });
  [0, 1.05, 2.1].forEach((a) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.3, 8), tora);
    t.position.set(0, 0.2, -3.6);
    t.rotation.set(Math.PI / 2 - 0.35, 0, a);
    t.castShadow = true;
    scene.add(t);
  });
  chamaFogueira(scene, 0, -3.6);
  const brasa = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0.85 }));
  brasa.rotation.x = -Math.PI / 2;
  brasa.position.set(0, 0.075, -3.6);
  const luzFogo = new THREE.PointLight(0xff8a3d, 52, 16, 2);
  luzFogo.position.set(0, 1.3, -3.2);
  const brFogo = brilho(0xff8a3d, 2.2, 0.4);
  brFogo.position.set(0, 0.9, -3.6);
  scene.add(brasa, luzFogo, brFogo);
  [-2.6, 2.7].forEach((x, i) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 10), tora);
    t.rotation.z = Math.PI / 2;
    t.rotation.y = i ? -0.3 : 0.3;
    t.position.set(x, 0.28, -2.7);
    t.castShadow = true;
    scene.add(t);
  });

  // barris (dois com fogo), caixas, gerador e bancada de armas do Zeca
  const barris = [barrilComFogo(scene, -5.6, -6), barrilComFogo(scene, 7, -6)];
  barril(scene, -6.4, -5.2); barril(scene, -6.6, -6.6);
  const caixa = std({ map: madeiraTexture() });
  scene.add(bloco(1.4, 1.2, 1.4, caixa, 11.4, 0.6, -7.6), bloco(1.1, 1, 1.1, caixa, 11.6, 1.7, -7.5), bloco(1.3, 0.9, 1.3, caixa, 10, 0.45, -8.4));
  const gerador = bloco(1.6, 1.0, 0.9, std({ color: 0x4d5a3c, metalness: 0.4 }), 0.4, 0.5, -8.6);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  led.position.set(1.0, 0.85, -8.1);
  scene.add(gerador, led);
  const bancada = std({ color: 0x4a3524 });
  scene.add(bloco(2.8, 0.12, 1, bancada, 3.3, 0.95, -7), bloco(0.12, 0.95, 0.12, bancada, 2.1, 0.47, -7), bloco(0.12, 0.95, 0.12, bancada, 4.5, 0.47, -7));
  scene.add(bloco(1.1, 0.07, 0.07, std({ color: 0x2a2a2e, metalness: 0.7 }), 3.0, 1.05, -7), bloco(0.5, 0.07, 0.12, std({ color: 0x2a2a2e, metalness: 0.7 }), 3.9, 1.05, -6.9));

  // varal de lâmpadas entre dois postes
  const aco = std({ color: 0x2b2d33 });
  [-10, 10].forEach((x) => scene.add(bloco(0.15, 5, 0.15, aco, x, 2.5, -2)));
  const lampadas = [];
  const fio = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const x = -10 + u * 20, y = 4.9 - Math.sin(u * Math.PI) * 1.1;
    fio.push(x, y, -2);
    if (i > 0 && i < 16) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
      l.position.set(x, y - 0.12, -2);
      const g = brilho(0xffc980, 0.34, 0.4);   // halo pequeno: o desfocado grande cobria a cena
      g.position.copy(l.position);
      scene.add(l, g);
      lampadas.push(g);
    }
  }
  const fg2 = new THREE.BufferGeometry();
  fg2.setAttribute('position', new THREE.Float32BufferAttribute(fio, 3));
  scene.add(new THREE.Line(fg2, new THREE.LineBasicMaterial({ color: 0x111111 })));

  // fagulhas miúdas perto do fogo e quase nada de poeira no ar (as bolas grandes de antes pareciam lente desfocada)
  const fagulhas = particulas(scene, { n: 36, caixa: [1.4, 4.5, 1.4], centro: [0, 0, -3.6], cor: 0xffa040, subida: 1.2, deriva: 0.25, opacidade: 0.9, tamanho: 0.025 });
  const poeira = particulas(scene, { n: 18, caixa: [24, 5, 16], centro: [0, 0, -2], cor: 0xc8d0e8, subida: 0.05, deriva: 0.5, opacidade: 0.1, tamanho: 0.02 });

  const enfeites = enfeitarBase(scene, nivel);
  return {
    obstaculos: enfeites.obstaculos,
    // plano aberto das cutscenes por dentro do portão: a muralha da frente (z 7,6) fica atrás da câmera
    plano: { pos: new THREE.Vector3(0, 3.1, 6.2), look: new THREE.Vector3(0, 1.45, 0), fov: 54 },
    atualizar(t) {
      enfeites.atualizar(t);
      luzFogo.intensity = 48 + Math.sin(t * 13) * 5 + Math.sin(t * 29) * 3;
      brasa.material.opacity = 0.75 + Math.sin(t * 5) * 0.1;
      brFogo.scale.setScalar(2.2 + Math.sin(t * 12) * 0.2);
      fumaca(t);
      barris.forEach((b, i) => { b.luz.intensity = 20 + Math.sin(t * 10 + i * 3) * 3; });
      holofote.target.position.set(Math.sin(t * 0.35) * 9, 0, 1 + Math.cos(t * 0.35) * 2);
      led.material.color.setHex(Math.sin(t * 4) > 0 ? 0xff2a2a : 0x551010);
      lampadas.forEach((g, i) => { g.material.opacity = 0.36 + Math.sin(t * 2 + i) * 0.04; });
      fagulhas(t);
      poeira(t);
    },
  };
}

// Alto do Corcovado ao amanhecer, no Dia 90: a plataforma aos pés do Cristo, a antena da transmissão à
// esquerda (com o console onde a Helena trabalha), o alto da escadaria à direita (onde o Marcos segura) e
// a cidade lá embaixo. O plano aberto é de baixo para cima, para o Cristo caber inteiro atrás deles.
function cristo(scene) {
  scene.fog = new THREE.Fog(0x6f6a86, 40, 150);
  ceu(scene, {
    paradas: [[0, '#10142c'], [0.42, '#35395e'], [0.76, '#9c6a80'], [1, '#f2a76a']],
    sol: { dir: [26, 5, -70], cor: 0xffa860, tamanho: 60 },
  });
  // a cidade e a baía ficam lá embaixo: as camadas descem para parecer que o palco está no alto do morro
  const baixar = (m, dy) => { m.position.y -= dy; return m; };
  baixar(panorama(scene, {
    raio: 120, altura: 40, cor: '#6c5a86', seed: 21, ordem: 0,
    // u = 0.42 põe o Pão de Açúcar à direita do quadro, longe dos personagens
    desenhar: (ctx, W, H, r) => { silhueta.morros(ctx, W, H, r, { base: 0.12, amp: 0.22 }); silhueta.paoDeAcucar(ctx, W, H, 0.42, 1.2); },
  }), 6);
  baixar(panorama(scene, {
    raio: 92, altura: 30, cor: '#3d3159', seed: 23, ordem: 1,
    desenhar: (ctx, W, H, r) => silhueta.predios(ctx, W, H, r, { minH: 0.08, maxH: 0.3, janelas: 0.1, quebrados: 0.2, janelaCor: '#ffcf8a' }),
  }), 10);
  baixar(mar(scene, { z0: -30, paradas: [[0, '#f0a06e'], [0.3, '#9a5c7e'], [1, '#2c2a52']], inclinacao: 0.35 }), 14);

  scene.add(new THREE.HemisphereLight(0x9aa6d8, 0x2a2238, 0.7));
  sol(scene, 0xffa868, 2.4, [14, 10, -26], 22);       // contraluz do amanhecer, atrás do Cristo
  const frente = new THREE.DirectionalLight(0xc4ceff, 0.6);
  frente.position.set(-6, 7, 16);
  scene.add(frente);

  // plataforma de pedra e a mureta do mirante
  // a plataforma tem o vão da escadaria à direita (x > 6,5, entre os corrimãos): por ali a horda sobe nos finais
  const pedra = std({ map: concretoTexture(6, 6), color: 0xa9a3ad });
  const VAO = { x: 6.5, z0: -1.9, z1: 2.7 };
  scene.add(bloco(VAO.x + 14, 0.4, 36, pedra, (VAO.x - 14) / 2, -0.2, -8));
  scene.add(bloco(14 - VAO.x, 0.4, VAO.z0 + 26, pedra, (14 + VAO.x) / 2, -0.2, (VAO.z0 - 26) / 2));
  scene.add(bloco(14 - VAO.x, 0.4, 10 - VAO.z1, pedra, (14 + VAO.x) / 2, -0.2, (10 + VAO.z1) / 2));
  const capa = std({ color: 0xcbc5cf, roughness: 0.6 });
  const muro = std({ map: concretoTexture(6, 1), color: 0x9c96a3 });
  // mureta dos lados; a da direita abre no vão da escadaria
  const trecho = (x, z0, z1) => {
    const m = new THREE.Group();
    m.add(bloco(0.5, 0.9, z1 - z0, muro, 0, 0.45, 0), bloco(0.72, 0.12, z1 - z0, capa, 0, 0.96, 0));
    m.position.set(x, 0, (z0 + z1) / 2);
    scene.add(m);
  };
  trecho(-13.6, -25, 9);
  trecho(13.6, -25, VAO.z0);
  trecho(13.6, VAO.z1, 9);
  mureta(scene, -25.8, 28, muro, capa);

  // o Cristo (o mesmo modelo do mapa, cristo.js), no terraço de trás, com a porta de bronze fechada. Na escala
  // 0,78 (30 m) ele cabe inteiro no plano aberto de baixo para cima; o terraço fica atrás da mureta.
  const cristo = criarCristo({ escala: 0.78, portaFechada: true });
  cristo.grupo.position.set(0, 0, -30.5);
  scene.add(cristo.grupo, bloco(18, 1, 12, pedra, 0, -0.5, -31));
  const holofoteCristo = new THREE.SpotLight(0xfff1d6, 420, 80, 0.36, 0.6, 1.4);
  holofoteCristo.position.set(0, 2, -8);
  holofoteCristo.target.position.set(0, cristo.altura * 0.6, -30.5);
  scene.add(holofoteCristo, holofoteCristo.target);

  // antena da transmissão (treliça) e o console com a tela verde
  const aco = std({ color: 0x3a3d45, metalness: 0.6, roughness: 0.45 });
  const antena = new THREE.Group();
  const alturaAntena = 13;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => {
    const perna = bloco(0.16, alturaAntena, 0.16, aco, a * 0.7, alturaAntena / 2, b * 0.7);
    perna.rotation.z = -a * 0.035;
    perna.rotation.x = b * 0.035;
    antena.add(perna);
  });
  for (let y = 1.2; y < alturaAntena; y += 1.6) {
    const s = 0.7 - (y / alturaAntena) * 0.42;
    antena.add(bloco(s * 2 + 0.1, 0.08, 0.08, aco, 0, y, s), bloco(s * 2 + 0.1, 0.08, 0.08, aco, 0, y, -s));
    antena.add(bloco(0.08, 0.08, s * 2 + 0.1, aco, s, y, 0), bloco(0.08, 0.08, s * 2 + 0.1, aco, -s, y, 0));
  }
  [-1, 1].forEach((l) => antena.add(bloco(0.9, 0.9, 0.12, aco, l * 0.45, alturaAntena - 2.5, 0.4)));   // pratos
  const farol = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0xff3030 }));
  farol.position.set(0, alturaAntena + 0.2, 0);
  const farolBrilho = brilho(0xff3030, 1.6, 0.8);
  farolBrilho.position.copy(farol.position);
  antena.add(farol, farolBrilho);
  antena.position.set(-8.5, 0, -8);
  scene.add(antena);

  scene.add(bloco(1.8, 1.05, 0.9, aco, -5.2, 0.52, -3.4));
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.62), new THREE.MeshBasicMaterial({ color: 0xb7ff3b }));
  tela.position.set(-5.2, 1.35, -3.1);
  tela.rotation.x = -0.35;
  scene.add(tela, bloco(1.5, 0.08, 0.5, aco, -5.2, 1.05, -3.2));
  const luzTela = new THREE.PointLight(0xb7ff3b, 9, 6, 2);
  luzTela.position.set(-5.2, 1.6, -2.4);
  scene.add(luzTela);
  // cabos da antena até o console
  [0.12, -0.12].forEach((dz) => scene.add(bloco(3.4, 0.06, 0.06, std({ color: 0x15161a }), -6.9, 0.04, -5.6 + dz)));

  // alto da escadaria, descendo para a direita, com corrimão
  // degraus maciços (o vão da plataforma deixa ver a escadaria descendo o morro)
  for (let i = 0; i < 15; i++) { const h = 3 + i * 0.32; scene.add(bloco(1, h, 4.4, pedra, 7 + i * 0.95, -i * 0.32 - h / 2, 0.4)); }
  [-1.9, 2.7].forEach((dz) => {
    for (let i = 0; i < 9; i += 2) scene.add(bloco(0.1, 1, 0.1, aco, 6.8 + i * 0.95, 0.5 - i * 0.32, 0.4 + dz));
    const corrimao = bloco(9, 0.08, 0.08, aco, 10.6, 0.65 - 1.4, 0.4 + dz);
    corrimao.rotation.z = -Math.atan(0.32 / 0.95);
    scene.add(corrimao);
  });
  const fresta = new THREE.PointLight(0xffb070, 14, 9, 2);   // luz quente subindo da escadaria
  fresta.position.set(8, 0.6, 0.4);
  scene.add(fresta);

  // caixotes e um gerador improvisado da operação
  const caixa = std({ map: madeiraTexture(), color: 0x8c7a62 });
  scene.add(bloco(1.2, 1, 1.2, caixa, -9.8, 0.5, -1.5), bloco(0.9, 0.8, 0.9, caixa, -9.6, 1.4, -1.6), bloco(1.4, 0.9, 1, aco, 9.8, 0.45, -6));

  const nevoa = particulas(scene, { n: 90, caixa: [30, 7, 26], centro: [0, 0, -6], cor: 0xc8c6e8, tamanho: 0.12, subida: 0.12, deriva: 0.7, opacidade: 0.45 });

  return {
    plano: { pos: new THREE.Vector3(0, 1, 9), look: new THREE.Vector3(0, 4.5, -10), fov: 55 },
    // peças que a ação dos finais mexe (acaoFinal.js): a tela do console mostra o sinal e a luz dela muda de cor
    tela, luzTela,
    atualizar(t) {
      const pisca = Math.sin(t * 3.2) > 0.6;
      farol.material.color.setHex(pisca ? 0xff3030 : 0x501010);
      farolBrilho.material.opacity = pisca ? 0.8 : 0.1;
      luzTela.intensity = 8 + Math.sin(t * 17) * 1.2 + Math.sin(t * 5) * 0.8;
      fresta.intensity = 13 + Math.sin(t * 7) * 2;
      nevoa(t);
    },
  };
}

const PALCOS = { laboratorio, garagem, memorial, base, cristo, homenagem };

// Monta o cenário na scene e devolve { atualizar(t), plano? }. opts vai para o palco (a base usa { nivel }). plano troca o plano aberto da cutscene.
export function montarPalco(scene, cenario, opts = {}) {
  const f = PALCOS[cenario];
  if (!f) throw new Error(`Cenário desconhecido: ${cenario}`);
  const fx = f(scene, opts);
  scene.updateMatrixWorld(true);
  aliviarSombras(scene);
  return fx;
}
