// Palco da fuga do prólogo: a garagem subterrânea da Biovida, onde o Marcos se entocou no refúgio da segurança.
// Tem de parecer outro lugar que o laboratório de onde o Rafael e a Helena acabaram de sair: lá era branco, frio e
// limpo; aqui é concreto escuro, luz laranja de sódio com um tubo piscando, teto baixo cheio de cano, vagas
// pintadas de amarelo e mancha de óleo. No fundo, a rampa de saída com o portão de enrolar meio aberto e a luz azul
// da rua entrando; de um lado, a guarita da segurança com os monitores das câmeras e o armário de armas aberto; do
// outro, a van com a porta lateral aberta, o farol aceso iluminando o elenco e o pisca-alerta ligado. Na frente da
// rampa, a barricada que o Marcos montou (sacos de areia, barreira de concreto, fita zebrada, cancela quebrada) e
// um carro batido num pilar. O elenco fica no meio (x de -2,5 a 2,5); a câmera do plano aberto olha do sul.
import * as THREE from 'three';
import { concretoTexture } from '../world/textures.js';
import { listras } from '../world/kitMapa.js';
import { barreira, fitaZebrada, carroNovo, papeis, colchao } from '../world/ruaRio.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
function bloco(scene, w, h, d, mat, x, y, z, ry = 0) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  b.position.set(x, y, z);
  b.rotation.y = ry;
  b.castShadow = b.receiveShadow = true;
  scene.add(b);
  return b;
}
function texto(linhas, { fundo, cor, w = 256, h = 96, fonte = 'bold 40px sans-serif' }) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, w, h); }
  g.fillStyle = cor; g.font = fonte; g.textAlign = 'center'; g.textBaseline = 'middle';
  linhas.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (linhas.length - 1) / 2) * parseInt(fonte.match(/\d+/)[0], 10) * 1.1));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// tela de câmera de segurança: imagem granulada cinza-azulada, com a hora e o número da câmera
function telaCamera(n) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 40 + Math.random() * 60 + (Math.floor(i / 4 / 128) % 2 ? 8 : 0);
    img.data[i] = v * 0.7; img.data[i + 1] = v * 0.85; img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(20,24,30,0.65)'; g.fillRect(28, 40, 26, 40); g.fillRect(70, 52, 34, 28);   // silhuetas no corredor
  g.fillStyle = '#e8f0ff'; g.font = 'bold 10px monospace';
  g.fillText(`CAM 0${n}`, 4, 12); g.fillText('03:12:47', 74, 12);
  g.fillStyle = '#ff3a3a'; g.fillRect(118, 4, 6, 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function garagem(scene) {
  scene.background = new THREE.Color(0x080706);
  scene.fog = new THREE.Fog(0x080706, 11, 32);
  const m = { scene, solidos: [], caixas: [], obstacles: [], circulo() {}, ponto() {}, livre: () => true };   // para usar o kit de rua
  // preenchimento quente bem fraco (o concreto não some no preto) e uma luz de frente baixa para os rostos
  scene.add(new THREE.HemisphereLight(0x8a6a48, 0x141210, 0.7));
  const frente = new THREE.DirectionalLight(0xffd8a8, 0.55);
  frente.position.set(-2, 2.6, 8);
  scene.add(frente);

  // --- piso, vagas e óleo -------------------------------------------------------------------------------
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), std({ map: concretoTexture(10, 8), color: 0x6e6a62 }));
  piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  scene.add(piso);
  const amarelo = std({ color: 0xc8a020, roughness: 0.7 });
  for (let x = -10.5; x <= 10.5; x += 3) {
    [[-5.5, 4.5], [5.6, 4.2]].forEach(([z, comp]) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.12, comp), amarelo);
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, 0.006, z);
      scene.add(f);
    });
  }
  const oleo = std({ color: 0x0c0b0a, roughness: 0.15, metalness: 0.6 });
  [[-4, -5, 1.4], [3.2, -6, 1], [-8, 5, 1.2], [1, 4.4, 0.9], [9, -1, 1.6]].forEach(([x, z, r]) => {
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 18), oleo);
    p.rotation.x = -Math.PI / 2;
    p.scale.y = 0.6;
    p.position.set(x, 0.008, z);
    scene.add(p);
  });
  papeis(m, -9, 9, -7, 6, 26);

  // --- teto baixo: laje, vigas, canos e as luminárias de sódio -----------------------------------------------
  const concreto = std({ map: concretoTexture(6, 2), color: 0x5a5852 });
  bloco(scene, 40, 0.3, 30, concreto, 0, 3.75, 0);
  for (let x = -12; x <= 12; x += 4) bloco(scene, 0.4, 0.45, 30, concreto, x, 3.4, 0);
  const cano = (r, cor, y, z) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 40, 10), std({ color: cor, metalness: 0.4, roughness: 0.5 })); c.rotation.z = Math.PI / 2; c.position.set(0, y, z); scene.add(c); };
  cano(0.09, 0x9a2a20, 3.25, -2.5);   // sprinkler
  cano(0.06, 0x7a7a76, 3.3, -3.1);
  cano(0.14, 0x4a4c50, 3.2, 1.8);
  const lampadas = [];
  [[-6, -2], [0, -4.5], [6, -2], [-3, 3.5], [4, 3.5]].forEach(([x, z], i) => {
    const corpo = bloco(scene, 1.3, 0.08, 0.28, std({ color: 0x2a2a28, emissive: 0xffa040, emissiveIntensity: 1.6 }), x, 3.18, z);
    const l = new THREE.PointLight(0xffa040, 60, 15, 2);
    l.position.set(x, 2.95, z);
    scene.add(l);
    lampadas.push({ l, corpo, base: 60, falha: i === 2 });
  });

  // --- pilares com a faixa zebrada embaixo e o andar pintado ----------------------------------------------------
  const zebra = listras(['#d8b020', '#141414'], 8, 64, 8);
  zebra.wrapS = zebra.wrapT = THREE.RepeatWrapping;
  zebra.rotation = Math.PI / 4;
  const faixa = std({ map: zebra, roughness: 0.7 });
  const andar = std({ map: texto(['G2'], { fundo: '#5a5852', cor: '#d8b020', w: 128, h: 128, fonte: 'bold 80px sans-serif' }) });
  [[-5, -5.2], [5, -5.2], [-5, 3.6], [5, 3.6]].forEach(([x, z], i) => {
    bloco(scene, 0.72, 3.6, 0.72, concreto, x, 1.8, z);
    bloco(scene, 0.74, 0.8, 0.74, faixa, x, 0.4, z);
    if (i === 1) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), andar); p.position.set(x, 1.9, z + 0.371); scene.add(p); }
  });

  // --- fundo: parede com a boca da rampa, o portão de enrolar meio aberto e a rua azul lá fora -------------------
  const parede = std({ map: concretoTexture(8, 1), color: 0x6a6660 });
  bloco(scene, 15, 3.6, 0.4, parede, -10, 1.8, -9);
  bloco(scene, 15, 3.6, 0.4, parede, 10, 1.8, -9);
  bloco(scene, 5.2, 1.0, 0.4, parede, 0, 3.1, -9);
  const lamina = std({ map: listras(['#8a8e94', '#6a6e74'], 16, 8, 64), metalness: 0.4, roughness: 0.6 });
  bloco(scene, 5, 0.8, 0.12, lamina, 0, 2.2, -8.95);   // o portão meio baixado
  const rampa = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), std({ map: concretoTexture(2, 3), color: 0x4a4844 }));
  rampa.rotation.x = -Math.PI / 2 + 0.22;
  rampa.position.set(0, 0.85, -13);
  scene.add(rampa);
  const rua = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), new THREE.MeshBasicMaterial({ color: 0x24345a, fog: false }));
  rua.position.set(0, 2.2, -16.5);
  scene.add(rua);
  const luzRua = new THREE.PointLight(0x6a8aff, 30, 16, 2);
  luzRua.position.set(0, 2.6, -12);
  scene.add(luzRua);
  [-3.5, 3.5].forEach((x) => bloco(scene, 0.4, 3.6, 6, parede, x, 1.8, -12));   // as paredes da rampa
  const saida = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.4), new THREE.MeshStandardMaterial({ map: texto(['SAÍDA'], { fundo: '#0a3a1a', cor: '#9aff8a', w: 192, h: 64, fonte: 'bold 44px sans-serif' }), emissive: 0x2aaa4a, emissiveIntensity: 0.9 }));
  saida.position.set(0, 2.85, -8.78);
  scene.add(saida);
  const marca = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.7), std({ map: texto(['BIOVIDA  ·  GARAGEM G2'], { fundo: '#1a1c20', cor: '#d8d4c8', w: 512, h: 96, fonte: 'bold 44px sans-serif' }) }));
  marca.position.set(-9, 2.4, -8.78);
  scene.add(marca);

  // --- guarita da segurança: cabine com vidro, monitores das câmeras, mesa e o armário de armas aberto ------------
  const guarita = new THREE.Group();
  const branco = std({ color: 0xb8b4aa });
  [[-1.3, 0], [1.3, 0]].forEach(([x]) => bloco(guarita, 0.12, 2.4, 2.2, branco, x, 1.2, 0));
  bloco(guarita, 2.72, 2.4, 0.12, branco, 0, 1.2, -1.1);
  bloco(guarita, 2.72, 0.12, 2.32, branco, 0, 2.46, 0);
  bloco(guarita, 2.6, 1.0, 0.12, branco, 0, 0.5, 1.1);
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.2), new THREE.MeshStandardMaterial({ color: 0x6a8a9a, transparent: true, opacity: 0.25, roughness: 0.1 }));
  vidro.position.set(0, 1.6, 1.1);
  guarita.add(vidro);
  bloco(guarita, 2.2, 0.08, 0.7, std({ color: 0x4a3a2a }), 0, 0.95, 0.5);   // mesa
  for (let i = 0; i < 3; i++) {
    bloco(guarita, 0.55, 0.42, 0.08, std({ color: 0x151515 }), -0.65 + i * 0.65, 1.3, 0.25);
    const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ map: telaCamera(i + 1), emissive: 0xffffff, emissiveMap: telaCamera(i + 1), emissiveIntensity: 0.8 }));
    tela.position.set(-0.65 + i * 0.65, 1.3, 0.295);
    guarita.add(tela);
  }
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.32), std({ map: texto(['SEGURANÇA'], { fundo: '#1a2a4a', cor: '#e8e4dc', w: 256, h: 56, fonte: 'bold 36px sans-serif' }) }));
  placa.position.set(0, 2.25, 1.17);
  guarita.add(placa);
  const luzMonitor = new THREE.PointLight(0x8ab0ff, 6, 4, 2);
  luzMonitor.position.set(0, 1.5, 0.7);
  guarita.add(luzMonitor);
  guarita.position.set(-8.6, 0, -3.4);
  guarita.rotation.y = 0.35;
  scene.add(guarita);
  // armário de armas aberto ao lado, com o que sobrou dentro
  const armario = new THREE.Group();
  bloco(armario, 1.1, 2, 0.5, std({ color: 0x3a4030, metalness: 0.4 }), 0, 1, 0);
  const porta = bloco(armario, 0.55, 1.9, 0.05, std({ color: 0x4a5040, metalness: 0.4 }), 0.75, 1, 0.45, -1.1);
  porta.castShadow = true;
  [[-0.25, 1.4], [0.15, 1.35]].forEach(([x, y]) => bloco(armario, 0.08, 0.9, 0.05, std({ color: 0x151515 }), x, y, 0.22));
  for (let i = 0; i < 3; i++) bloco(armario, 0.35, 0.18, 0.25, std({ color: 0x5a6a3a }), -0.3 + (i % 2) * 0.4, 0.12 + Math.floor(i / 2) * 0.18, 0.5);
  armario.position.set(-6.2, 0, -6.4);
  armario.rotation.y = 0.2;
  scene.add(armario);

  // --- a van do Marcos: porta lateral aberta, farol aceso e o pisca-alerta ----------------------------------------
  const van = new THREE.Group();
  const lata = std({ color: 0xb8b4aa, metalness: 0.3, roughness: 0.5 });
  bloco(van, 4.8, 1.75, 2.0, lata, 0, 1.25, 0);
  bloco(van, 1.1, 1.1, 1.96, lata, 2.65, 0.85, 0);
  bloco(van, 0.05, 0.6, 1.7, std({ color: 0x101418, metalness: 0.5, roughness: 0.1 }), 3.18, 1.35, 0);   // para-brisa
  bloco(van, 1.3, 1.3, 0.05, std({ color: 0x050505 }), 0.2, 1.15, 1.0);   // a porta aberta mostra o escuro de dentro
  bloco(van, 1.3, 1.4, 0.06, lata, -0.9, 1.2, 1.05);                      // a porta correu para trás
  bloco(van, 4.85, 0.22, 2.05, std({ color: 0x2a5a8a }), 0, 0.85, 0);     // faixa
  const roda = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16);
  [[-1.6, 0.95], [1.9, 0.95], [-1.6, -0.95], [1.9, -0.95]].forEach(([x, z]) => { const r = new THREE.Mesh(roda, std({ color: 0x141414 })); r.rotation.x = Math.PI / 2; r.position.set(x, 0.4, z); van.add(r); });
  const farol = std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 2 });
  [-0.65, 0.65].forEach((z) => bloco(van, 0.06, 0.18, 0.32, farol, 3.21, 0.85, z));
  const pisca = std({ color: 0x5a3a00, emissive: 0xffa020, emissiveIntensity: 0 });
  [[3.21, 0.92], [3.21, -0.92], [-2.41, 0.92], [-2.41, -0.92]].forEach(([x, z]) => bloco(van, 0.06, 0.12, 0.14, pisca, x, 1.0, z));
  van.position.set(7.6, 0, -2.6);
  van.rotation.y = Math.PI + 0.32;   // a frente virada para o meio, o farol batendo no elenco
  scene.add(van);
  // o farol risca o chão na frente do elenco e só lambe as pernas: mirado no peito, ele estourava o jaleco
  // branco da Helena (o branco satura bem antes da pele e da roupa escura dos outros)
  const luzFarol = new THREE.SpotLight(0xffe8c8, 38, 20, 0.6, 0.85, 2);
  luzFarol.position.set(4.4, 0.95, -1.4);
  luzFarol.target.position.set(-1.2, 0.1, 0.6);
  scene.add(luzFarol, luzFarol.target);

  // --- a barricada do Marcos na boca da rampa e o carro batido no pilar -------------------------------------------
  const saco = std({ color: 0x8a7a5a, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const lado = i < 5 ? -1 : 1, k = i < 5 ? i : i - 5;
    const s = bloco(scene, 0.85, 0.32, 0.5, saco, lado * (1.9 + (k % 3) * 0.82), 0.16 + Math.floor(k / 3) * 0.3, -7.6 + (k % 2) * 0.1, (Math.random() - 0.5) * 0.2);
    s.scale.y = 0.9 + Math.random() * 0.2;
  }
  barreira(m, 3.4, -6.6, Math.PI / 2 + 0.3, 2);
  fitaZebrada(m, [-5, -5.2], [-2.2, -7.3]);
  fitaZebrada(m, [5, -5.2], [2.4, -7.2]);
  const cancela = new THREE.Group();
  bloco(cancela, 0.3, 1.1, 0.3, std({ color: 0xd8d0b8 }), 0, 0.55, 0);
  const braco = bloco(cancela, 3, 0.09, 0.09, std({ map: listras(['#c82020', '#e8e4dc'], 6, 64, 8) }), 1.4, 1.0, 0);
  braco.rotation.z = -0.5;   // quebrada, caída
  cancela.position.set(-2.8, 0, -8.2);
  scene.add(cancela);
  carroNovo(m, 6.4, 4.6, 0.9, 0x4a5a6a, { estado: 'batido', ponto: false });
  const cheia = garagemCheia(scene, m);

  return {
    // plano aberto desta cena: puxado para mostrar a van e a rampa atrás do elenco
    plano: { pos: new THREE.Vector3(-1.2, 2.5, 8.6), look: new THREE.Vector3(0.6, 1.4, -2.5), fov: 54 },
    atualizar(t) {
      for (const L of lampadas) {
        let k = 0.94 + Math.sin(t * 13 + L.base) * 0.04;
        if (L.falha && (Math.sin(t * 2.1) + Math.sin(t * 17) * 0.5 > 0.9)) k = 0.08;
        L.l.intensity = L.base * k;
        L.corpo.material.emissiveIntensity = 1.6 * k;
      }
      pisca.emissiveIntensity = Math.sin(t * 6) > 0 ? 1.6 : 0;
      luzRua.intensity = 26 + Math.sin(t * 0.7) * 4;
      cheia.atualizar(t);
    },
  };
}

// O canto do Marcos e o fundo mais cheio: colchão e saco de dormir junto da guarita, a luminária de obra que ele
// puxou (a única luz nova), quadro de força com os LEDs, tubo frio na parede do fundo, estante com caixas e latas,
// tambores, cones, o giroflex laranja em cima da barreira, um carro parado numa vaga e um tubo pendurado pelo fio.
function garagemCheia(scene, m) {
  const metal = std({ color: 0x6a6e72, metalness: 0.5, roughness: 0.5 });
  const brilha = (cor, f) => std({ color: cor, emissive: cor, emissiveIntensity: f });

  // canto do Marcos: colchão no chão, saco de dormir, caixa de isopor, garrafas e a luminária de obra no tripé
  colchao(m, -6.6, -0.4, 0.4);
  const saco = bloco(scene, 0.8, 0.14, 1.8, std({ color: 0x2a4a3a, roughness: 1 }), -6.5, 0.32, -0.3, 0.5);
  saco.scale.x = 0.9;
  bloco(scene, 0.5, 0.36, 0.34, std({ color: 0xd8d8d0 }), -5.4, 0.18, 0.9, 0.2);
  [[-5.2, 1.3], [-5.0, 1.2], [-5.35, 1.45]].forEach(([x, z], i) => {
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.28, 8), std({ color: [0x2a5a2a, 0x6a4a1a, 0x9ac8e8][i], roughness: 0.2, transparent: true, opacity: 0.85 }));
    g.position.set(x, 0.14, z);
    if (i === 2) { g.rotation.z = Math.PI / 2; g.position.y = 0.05; }
    scene.add(g);
  });
  const obra = new THREE.Group();
  [0, 2.09, 4.19].forEach((a) => { const perna = bloco(obra, 0.03, 1.6, 0.03, metal, Math.sin(a) * 0.3, 0.78, Math.cos(a) * 0.3); perna.rotation.set(Math.cos(a) * -0.18, 0, Math.sin(a) * 0.18); });
  bloco(obra, 0.03, 0.5, 0.03, metal, 0, 1.75, 0);
  bloco(obra, 0.34, 0.26, 0.12, std({ color: 0xd8a020 }), 0, 2.0, 0.04);
  bloco(obra, 0.28, 0.2, 0.02, brilha(0xfff2d0, 2.4), 0, 2.0, 0.11);
  obra.position.set(-4.6, 0, -1.6);
  obra.rotation.y = -0.9;
  scene.add(obra);
  const luzObra = new THREE.PointLight(0xffe2b0, 10, 6, 2);
  luzObra.position.set(-4.85, 2.0, -1.35);
  scene.add(luzObra);

  // fundo: quadro de força com os LEDs, tubo fluorescente frio na parede, extintor e a placa de vaga
  bloco(scene, 0.9, 1.2, 0.18, std({ color: 0x8a8a80, metalness: 0.3 }), 5.6, 1.6, -8.72);
  const leds = [];
  for (let i = 0; i < 6; i++) leds.push(bloco(scene, 0.05, 0.05, 0.02, brilha(i % 3 ? 0x40ff60 : 0xff3020, 2), 5.35 + (i % 3) * 0.12, 1.95 - Math.floor(i / 3) * 0.12, -8.62).material);
  bloco(scene, 0.06, 2.4, 0.06, std({ color: 0x2a2a2a }), 5.9, 2.6, -8.72);   // eletroduto subindo
  bloco(scene, 2.2, 0.1, 0.1, brilha(0xdcecff, 1.8), 10.5, 2.9, -8.75);
  bloco(scene, 2.2, 0.1, 0.1, brilha(0xdcecff, 1.8), -10.5, 2.9, -8.75);
  const extintor = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 12), std({ color: 0xc81a1a, roughness: 0.4 }));
  extintor.position.set(-4.3, 0.9, -8.7);
  scene.add(extintor);

  // estante de aço com caixas de papelão e latas de tinta, e tambores de óleo do outro lado
  const estante = new THREE.Group();
  [-0.9, 0.9].forEach((x) => [-0.22, 0.22].forEach((z) => bloco(estante, 0.05, 2.2, 0.05, metal, x, 1.1, z)));
  [0.3, 1.0, 1.7].forEach((y, k) => {
    bloco(estante, 1.85, 0.04, 0.5, metal, 0, y, 0);
    for (let i = 0; i < 3; i++) if ((i + k) % 4 !== 3) bloco(estante, 0.45, 0.35 + ((i * 7 + k) % 3) * 0.06, 0.4, std({ color: [0x8a6a42, 0x9a7a4a, 0x7a5a3a][(i + k) % 3], roughness: 1 }), -0.6 + i * 0.6, y + 0.2, 0);
  });
  estante.position.set(-12, 0, -8.4);
  scene.add(estante);
  const tambor = new THREE.CylinderGeometry(0.3, 0.3, 0.9, 14);
  [[11.2, -7.6, 0x2a4a7a], [11.9, -7.2, 0x7a2a1a], [11.5, -6.5, 0x2a4a7a]].forEach(([x, z, cor]) => {
    const t = new THREE.Mesh(tambor, std({ color: cor, metalness: 0.3, roughness: 0.6 }));
    t.position.set(x, 0.45, z);
    t.castShadow = t.receiveShadow = true;
    scene.add(t);
  });

  // cones na frente da rampa, o giroflex em cima da barreira e um carro parado numa vaga lá atrás
  const laranja = std({ color: 0xe85a10, roughness: 0.6 });
  const faixaCone = std({ color: 0xe8e8e0, roughness: 0.5 });
  [[-1.4, -6.6], [1.6, -6.4], [4.2, -5.2], [-4.2, -6.6]].forEach(([x, z], i) => {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.6, 12), laranja));
    c.children[0].position.y = 0.3;
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.08, 12), faixaCone);
    f.position.y = 0.34;
    c.add(f, bloco(c, 0.4, 0.03, 0.4, laranja, 0, 0.015, 0));
    c.position.set(x, 0, z);
    if (i === 3) { c.rotation.z = Math.PI / 2; c.position.y = 0.2; }
    scene.add(c);
  });
  const giro = brilha(0xff7a10, 0);
  const cupula = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 12), giro);
  cupula.position.set(3.4, 1.02, -6.6);
  scene.add(cupula);
  carroNovo(m, -9.8, -6.3, Math.PI / 2, 0x7a1e1e, { tipo: 'hatch', estado: 'normal', ponto: false });

  // tubo fluorescente caído, pendurado num fio só, com um piscar de mau contato
  const fio = bloco(scene, 0.015, 0.5, 0.015, std({ color: 0x111111 }), -2.2, 3.35, -4.6);
  fio.castShadow = false;
  const tuboMat = brilha(0xdcecff, 1.4);
  const tubo = bloco(scene, 1.2, 0.06, 0.06, tuboMat, -1.75, 2.75, -4.6);
  tubo.rotation.z = -0.7;

  return {
    atualizar(t) {
      giro.emissiveIntensity = Math.max(0, Math.sin(t * 7)) * 2.4;
      tuboMat.emissiveIntensity = Math.sin(t * 5.3) + Math.sin(t * 19) * 0.6 > 1.1 ? 1.6 : 0.1;
      leds.forEach((l, i) => { if (i % 3 === 0) l.emissiveIntensity = Math.sin(t * 3 + i) > 0 ? 2 : 0.3; });
      luzObra.intensity = 9.6 + Math.sin(t * 31) * 0.3;
    },
  };
}
