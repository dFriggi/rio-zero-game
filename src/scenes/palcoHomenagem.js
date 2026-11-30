// Palco da homenagem ao Caramelo: o alto da muralha do Forte de Copacabana ao amanhecer, de frente para o mar.
// Tem de ser outro lugar que a base da noite anterior (a fogueira da despedida): aqui é céu de madrugada clareando,
// mar com o brilho do sol nascendo, a praia e o Pão de Açúcar ao longe, piso de pedra da esplanada e a muralha com
// um canhão antigo. No meio, num canteiro de grama, a cova dele: monte de terra com pedras em volta, a cruz de
// tábua que o Zeca fez com o nome pintado, a coleira vermelha pendurada, a tigela com o feijão da Dona Cida, a
// bolinha de tênis, flores e velas. O elenco fica em volta da cova (centro em 0, -1,4); o plano aberto olha do sul.
import * as THREE from 'three';
import { concretoTexture, madeiraTexture } from '../world/textures.js';
import { rng, ceu, panorama, silhueta, mar, velas, flores, particulas, sol } from './palcos-visual.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
function peca(scene, geo, mat, x, y, z, [rx, ry, rz] = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  return m;
}
const caixa = (scene, w, h, d, mat, x, y, z, giro) => peca(scene, new THREE.BoxGeometry(w, h, d), mat, x, y, z, giro);

// o nome pintado à mão na tábua da cruz (letra branca meio falhada, com escorrido)
function nomeNaTabua() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 52;
  const g = c.getContext('2d');
  g.fillStyle = '#7a5434'; g.fillRect(0, 0, 256, 52);
  const r = rng(31);
  g.strokeStyle = 'rgba(40, 24, 12, 0.35)';
  for (let i = 0; i < 9; i++) { g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(0, 6 + i * 5 + r() * 3); g.lineTo(256, 4 + i * 5 + r() * 4); g.stroke(); }
  g.fillStyle = '#f2ece0'; g.font = 'bold 34px "Segoe Print", "Comic Sans MS", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('CARAMELO', 128, 28);
  g.fillRect(70, 38, 2, 9); g.fillRect(150, 39, 2, 7);   // tinta escorrida
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function homenagem(scene) {
  scene.fog = new THREE.Fog(0xe6a98c, 40, 170);
  ceu(scene, {
    paradas: [[0, '#1f2a4e'], [0.42, '#6b5d8f'], [0.78, '#f0a27c'], [1, '#ffd9a2']],
    sol: { dir: [14, 5, -70], cor: 0xffc27a, tamanho: 64 },
  });
  // ao longe: morros e o Pão de Açúcar de um lado, os prédios da praia baixinhos do mesmo lado; o mar aberto no meio
  panorama(scene, {
    raio: 120, altura: 34, cor: '#7a6584', seed: 21, ordem: 0,
    desenhar: (ctx, W, H, r) => {
      ctx.save(); ctx.beginPath(); ctx.rect(W * 0.08, 0, W * 0.34, H); ctx.clip();
      silhueta.morros(ctx, W, H, r, { base: 0.1, amp: 0.22 });
      silhueta.paoDeAcucar(ctx, W, H, 0.3, 1.05);
      ctx.restore();
    },
  });
  panorama(scene, {
    raio: 96, altura: 22, cor: '#4d3f63', seed: 9, ordem: 1,
    desenhar: (ctx, W, H, r) => {
      ctx.save(); ctx.beginPath(); ctx.rect(W * 0.12, 0, W * 0.26, H); ctx.clip();
      silhueta.predios(ctx, W, H, r, { minH: 0.08, maxH: 0.26, janelas: 0.04 });
      ctx.restore();
    },
  });
  mar(scene, { z0: -4, paradas: [[0, '#ffd4a6'], [0.22, '#e4927e'], [0.65, '#5b5f8f'], [1, '#2e3a66']], brilhoCor: '#ffe2b8', inclinacao: 0.25 });

  // luz: o sol nascendo atrás da muralha (contraluz quente), preenchimento frio de frente e o céu
  scene.add(new THREE.HemisphereLight(0xffcfaa, 0x3a3452, 0.8));
  sol(scene, 0xffb57a, 2.4, [9, 7, -18]);
  const fria = new THREE.DirectionalLight(0xa9b7ff, 0.6);
  fria.position.set(4, 6, 14);
  scene.add(fria);

  // esplanada de pedra, a muralha com a capa e o canhão antigo virado para o mar
  const piso = std({ map: concretoTexture(18, 18), color: 0xb7ac9e, roughness: 0.8 });
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), piso);
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  scene.add(chao);
  const pedra = std({ map: concretoTexture(10, 1), color: 0xc9bfb2 });
  caixa(scene, 40, 1.0, 0.6, pedra, 0, 0.5, -3.6);
  caixa(scene, 40.4, 0.12, 0.78, std({ color: 0xdcd3c6, roughness: 0.7 }), 0, 1.06, -3.6);
  const ferro = std({ color: 0x2b2d31, metalness: 0.6, roughness: 0.45 }), madeira = std({ map: madeiraTexture(), color: 0x5a4030 });
  caixa(scene, 0.7, 0.34, 1.3, madeira, 4.4, 0.45, -2.5);
  [-1, 1].forEach((l) => [-0.35, 0.4].forEach((dz) => peca(scene, new THREE.CylinderGeometry(0.3, 0.3, 0.1, 16), madeira, 4.4 + l * 0.4, 0.3, -2.5 + dz, [0, 0, Math.PI / 2])));
  peca(scene, new THREE.CylinderGeometry(0.13, 0.2, 2.1, 16), ferro, 4.4, 0.8, -3.0, [Math.PI / 2 - 0.12, 0, 0]);
  peca(scene, new THREE.TorusGeometry(0.15, 0.03, 6, 16), ferro, 4.4, 0.92, -3.98, [0.12, 0, 0]);

  // canteiro de grama com meio-fio de pedra
  peca(scene, new THREE.PlaneGeometry(3.2, 2.6), std({ color: 0x4f6b3c, roughness: 0.95 }), 0, 0.006, -1.4, [-Math.PI / 2, 0, 0]);
  const meioFio = std({ color: 0xa79d90 });
  caixa(scene, 3.3, 0.1, 0.1, meioFio, 0, 0.05, -0.1);
  caixa(scene, 3.3, 0.1, 0.1, meioFio, 0, 0.05, -2.7);
  [-1, 1].forEach((l) => caixa(scene, 0.1, 0.1, 2.7, meioFio, l * 1.65, 0.05, -1.4));

  // a cova: monte de terra comprido, pedras em volta
  const terra = std({ color: 0x5b4030, roughness: 1 });
  const monte = peca(scene, new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), terra, 0, 0, -1.35);
  monte.scale.set(0.78, 0.32, 1.15);
  const pedrinha = std({ color: 0x8f8a84, roughness: 0.9 });
  const r = rng(17);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const s = 0.05 + r() * 0.035;
    peca(scene, new THREE.DodecahedronGeometry(s, 0), pedrinha, Math.cos(a) * 0.44, s * 0.6, -1.35 + Math.sin(a) * 0.63, [r() * 3, r() * 3, 0]);
  }

  // a cruz de tábua com o nome, a coleira vermelha pendurada nela e a plaquinha dourada
  const tabua = std({ map: madeiraTexture(), color: 0x8a6040 });
  caixa(scene, 0.09, 1.05, 0.05, tabua, 0, 0.52, -2.1);
  const nome = std({ map: nomeNaTabua(), roughness: 0.8 });
  peca(scene, new THREE.BoxGeometry(0.66, 0.13, 0.05), [tabua, tabua, tabua, tabua, nome, tabua], 0, 0.74, -2.06);
  peca(scene, new THREE.TorusGeometry(0.1, 0.022, 8, 18), std({ color: 0x8a1e1e, roughness: 0.6 }), 0, 0.58, -2.08, [Math.PI / 2 - 0.4, 0, 0.1]);
  peca(scene, new THREE.CylinderGeometry(0.026, 0.026, 0.006, 14), std({ color: 0xd8a838, metalness: 0.7, roughness: 0.3 }), 0.01, 0.49, -1.985, [Math.PI / 2, 0, 0]);

  // a tigela de inox com o feijão e a bolinha de tênis gasta, no pé da cova
  const inox = std({ color: 0xb9bec4, metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide });
  peca(scene, new THREE.CylinderGeometry(0.13, 0.1, 0.07, 20, 1, true), inox, 0.42, 0.035, -0.62);
  peca(scene, new THREE.CylinderGeometry(0.1, 0.1, 0.006, 20), inox, 0.42, 0.003, -0.62);
  peca(scene, new THREE.CylinderGeometry(0.115, 0.115, 0.012, 20), std({ color: 0x3a2418, roughness: 0.7 }), 0.42, 0.05, -0.62);
  peca(scene, new THREE.SphereGeometry(0.05, 14, 10), std({ color: 0xc4dc4a, roughness: 0.95 }), -0.4, 0.05, -0.66);

  flores(scene, [
    { x: -0.42, z: -2.05, w: 0.36, d: 0.3, n: 9 },
    { x: 0.42, z: -2.05, w: 0.36, d: 0.3, n: 9 },
    { x: -0.05, z: -0.72, w: 0.3, d: 0.14, n: 5 },
  ]);
  const velasUpd = velas(scene, [[-0.62, 0, -1.55], [0.64, 0, -1.3], [-0.52, 0, -0.88], [0.6, 0, -0.95], [-0.28, 0, -2.3], [0.3, 0, -2.3]]);
  const luzVelas = new THREE.PointLight(0xffa850, 5, 3.6, 2);
  luzVelas.position.set(0, 0.45, -1.4);
  scene.add(luzVelas);

  // maresia subindo devagar contra a luz
  const maresia = particulas(scene, { n: 36, caixa: [18, 5, 10], centro: [0, 0.5, -2], cor: 0xffe4c4, tamanho: 0.04, subida: 0.06, deriva: 0.3, opacidade: 0.3 });

  return {
    plano: { pos: new THREE.Vector3(3.0, 2.3, 6.3), look: new THREE.Vector3(0, 0.9, -1.4), fov: 44 },
    atualizar(t) {
      velasUpd(t);
      luzVelas.intensity = 4.6 + Math.sin(t * 11) * 0.5 + Math.sin(t * 27) * 0.3;
      maresia(t);
    },
  };
}
