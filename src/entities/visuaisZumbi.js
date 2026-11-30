// Visual extra de cada tipo de zumbi, montado em cima do humanoide (createHumanoid): fantasia do folião,
// pescoço inchado do cuspidor, placas do torcedor, barriga de gás do explosivo, cristais do alfa e o visual
// dos chefes. decorarZumbi devolve { animar(t, z) } para o brilho que pulsa (ou null).
// Tudo que fica na cabeça conta como cabeça para o tiro (a peça é filha de userData.head).
import * as THREE from 'three';
import { listras } from '../world/kitMapa.js';
import { matFixo, comContorno } from './Humanoid.js';
import { vestirPersonagem } from '../scenes/palcos.js';

const std = (color, o = {}) => comContorno(new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o }));
const brilho = (color, intensidade = 1.2) => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: intensidade, roughness: 0.4 });
// enfeite que não muda: material dividido entre todos os zumbis (chave pela cor e pelas opções)
const fixo = (cor, o = {}) => matFixo(`v:${cor}:${JSON.stringify(o)}`, () => std(cor, o));
const malha = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };

const CARNAVAL = [0xd03a8a, 0xffd23a, 0x3ab0ff, 0xb7ff3b, 0xff8a2a, 0x8a3aff];

// estampa florida desbotada da camisa de praia (hibisco e folha), com a sujeira por cima; uma para todos
let estampaTurista = null;
function texturaTurista() {
  if (estampaTurista) return estampaTurista;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e86a8a'; ctx.fillRect(0, 0, 128, 128);
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < 9; i++) {
    const x = r() * 128, y = r() * 128;
    ctx.fillStyle = 'rgba(70,140,90,0.75)';
    for (const a of [0.4, 2.2, 4.1]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a + r()); ctx.beginPath(); ctx.ellipse(13, 0, 13, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = i % 2 ? 'rgba(255,236,200,0.85)' : 'rgba(255,200,70,0.85)';
    for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 6, 4, a, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(190,40,60,0.9)'; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  // desbotado de sol e sujeira de rua por cima
  for (let i = 0; i < 26; i++) {
    const x = r() * 128, y = r() * 128, rr = 6 + r() * 18, g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    const claro = i % 3 === 0;
    g.addColorStop(0, claro ? 'rgba(255,240,230,0.25)' : 'rgba(60,46,32,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  estampaTurista = new THREE.CanvasTexture(c);
  estampaTurista.colorSpace = THREE.SRGBColorSpace;
  estampaTurista.wrapS = estampaTurista.wrapT = THREE.RepeatWrapping;
  estampaTurista.repeat.set(2, 2);
  return estampaTurista;
}

// geometrias do turista, feitas uma vez e divididas por todos
let GEO_TURISTA = null, contaTurista = 0;
function geoTurista() {
  GEO_TURISTA ??= {
    canela: new THREE.CapsuleGeometry(0.128, 0.2, 3, 10), bainha: new THREE.CylinderGeometry(0.155, 0.15, 0.08, 12),
    grao: new THREE.BoxGeometry(0.03, 0.02, 0.006), pulseira: new THREE.TorusGeometry(0.1, 0.009, 6, 16),
    lenteOculos: new THREE.BoxGeometry(0.12, 0.07, 0.02), ponte: new THREE.BoxGeometry(0.05, 0.015, 0.015),
    corpoCamera: new THREE.BoxGeometry(0.16, 0.1, 0.06), objetiva: new THREE.CylinderGeometry(0.035, 0.038, 0.06, 12),
    vidro: new THREE.CylinderGeometry(0.028, 0.028, 0.004, 12), tira: new THREE.BoxGeometry(0.025, 0.38, 0.012),
  };
  Object.values(GEO_TURISTA).forEach((g) => { g.userData.compartilhada = true; });   // disposeObject não libera
  return GEO_TURISTA;
}
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

const DECORAR = {
  // caminhante: o turista que não voltou da praia. Camisa florida desbotada, bermuda (canela de fora, com areia),
  // pulseira do hotel, óculos escuros esquecidos no alto da cabeça e a câmera pendurada no pescoço
  turista(g) {
    const u = g.userData;
    u.mats.shirt.map = texturaTurista();
    u.mats.shirt.color.setHex(0xffffff);
    u.mats.shirt.needsUpdate = true;
    // tudo aqui é parado (preso a uma articulação): vira peça e o compactarHumanoide junta com o resto por material.
    // Geometrias divididas entre todos os turistas e a areia em 3 arranjos fixos, para a junção sair do cache.
    const G = geoTurista();
    const peca = (m) => { m.userData.peca = true; return m; };
    const r = rnd(1 + (contaTurista++ % 3) * 7919);
    const areia = fixo(0xd8c08a, { roughness: 1 });
    [u.legL, u.legR].forEach((perna) => {
      const j = perna.userData.joelho;
      j.add(peca(malha(G.canela, u.mats.skin, 0, -0.2, 0)));
      j.add(peca(malha(G.bainha, u.mats.pants, 0, 0.0, 0)));
      for (let i = 0; i < 5; i++) j.add(peca(malha(G.grao, areia, (r() - 0.5) * 0.16, -0.3 + r() * 0.12, 0.128)));
    });
    const pulseira = peca(malha(G.pulseira, fixo(0x2fb3e0, { roughness: 0.5 }), 0, -0.25, 0));
    pulseira.rotation.x = Math.PI / 2;
    u.armL.userData.cotovelo.add(pulseira);
    const preto = fixo(0x141416, { roughness: 0.3, metalness: 0.4 });
    const oculos = new THREE.Group();
    oculos.position.set(0, 0.32, 0.17);
    oculos.rotation.x = -0.5;
    [-1, 1].forEach((l) => oculos.add(peca(malha(G.lenteOculos, preto, l * 0.085, 0, 0))));
    oculos.add(peca(malha(G.ponte, preto, 0, 0.02, 0)));
    u.head.add(oculos);
    const camera = new THREE.Group();
    camera.position.set(0.06, 0.62, 0.245);
    camera.rotation.z = 0.1;
    u.tronco.add(camera);
    camera.add(peca(malha(G.corpoCamera, fixo(0x2a2a2e, { roughness: 0.6 }), 0, 0, 0)));
    camera.add(peca(malha(G.objetiva, preto, 0.02, 0, 0.055)));
    camera.add(peca(malha(G.vidro, fixo(0x5a7a9a, { roughness: 0.1, metalness: 0.5 }), 0.02, 0, 0.087)));
    camera.children.slice(-2).forEach((m) => { m.rotation.x = Math.PI / 2; });
    const alca = fixo(0x3a2a1e, { roughness: 0.8 });
    [-1, 1].forEach((l) => {
      const tira = peca(malha(G.tira, alca, l * 0.1, 0.8, 0.215));
      tira.rotation.z = l * -0.25;
      u.tronco.add(tira);
    });
    return null;
  },
  foliao(g) {
    const u = g.userData;
    const cor = CARNAVAL[Math.floor(Math.random() * CARNAVAL.length)];
    u.mats.shirt.color.setHex(cor);
    // cocar de penas (leque atrás da cabeça), máscara com brilho e colar de flores
    const penas = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const p = malha(new THREE.PlaneGeometry(0.09, 0.42), fixo(CARNAVAL[(i + 2) % CARNAVAL.length], { side: THREE.DoubleSide, emissive: CARNAVAL[(i + 2) % CARNAVAL.length], emissiveIntensity: 0.15 }), 0, 0.2, 0);
      p.rotation.z = (i - 3) * 0.32;
      p.position.x = Math.sin((i - 3) * 0.32) * -0.2;
      p.geometry.translate(0, 0.2, 0);
      penas.add(p);
    }
    penas.position.set(0, 0.18, -0.16);
    penas.rotation.x = -0.3;
    if (Math.random() < 0.6) u.head.add(penas);
    u.head.add(malha(new THREE.BoxGeometry(0.46, 0.1, 0.03), fixo(0x1a1a1a, { metalness: 0.8, roughness: 0.2, emissive: cor, emissiveIntensity: 0.25 }), 0, 0.03, 0.232));
    const colar = malha(new THREE.TorusGeometry(0.24, 0.05, 6, 14), fixo(CARNAVAL[(CARNAVAL.indexOf(cor) + 1) % CARNAVAL.length], { roughness: 0.9 }), 0, 1.0, 0.03);
    colar.rotation.x = Math.PI / 2 - 0.2;
    u.tronco.add(colar);
    // serpentina enrolada no braço
    const serp = malha(new THREE.TorusGeometry(0.13, 0.015, 4, 12), fixo(0xffd23a), 0, -0.25, 0);
    serp.rotation.x = Math.PI / 2;
    u.armL.add(serp);
    return null;
  },

  cuspidor(g) {
    const u = g.userData;
    const papo = matFixo('v:papo', () => { const m = brilho(0x6a9a2a, 0.15); m.color.setHex(0x8aa84a); return m; });
    // papo inchado embaixo do queixo e no pescoço, bolhas verdes acesas
    const inch = malha(new THREE.SphereGeometry(0.24, 14, 10), papo, 0, -0.27, 0.08);
    inch.scale.set(1.2, 0.8, 1);
    u.head.add(inch);
    const bolha = brilho(0x9aff3a, 0.9);
    const bolhas = [];
    [[-0.15, -0.25, 0.22, 0.05], [0.12, -0.3, 0.22, 0.06], [0.2, -0.18, 0.12, 0.04], [-0.05, -0.35, 0.2, 0.045], [0.23, 0.05, 0.12, 0.035]].forEach(([x, y, z, r]) => {
      const b = malha(new THREE.SphereGeometry(r, 8, 6), bolha, x, y, z);
      u.head.add(b);
      bolhas.push(b);
    });
    // boca que acende antes de cuspir
    const boca = malha(new THREE.BoxGeometry(0.18, 0.08, 0.03), brilho(0x9aff3a, 0.2), 0.02, -0.13, 0.226);
    u.head.add(boca);
    return {
      animar(t, z) {
        const prep = z.acao === 'cuspindo' ? 1 : 0;
        boca.material.emissiveIntensity = 0.2 + prep * (2 + Math.sin(t * 40));
        bolha.emissiveIntensity = 0.6 + Math.sin(t * 3 + z.mesh.userData.phase) * 0.3 + prep;
        inch.scale.y = 0.8 + prep * 0.25 + Math.sin(t * 2) * 0.03;
      },
    };
  },

  torcedor(g) {
    const u = g.userData;
    // camisa listrada rasgada, placas de metal no peito e nos ombros (tampa de bueiro e lata)
    const t = matFixo('v:listraTorcida', () => { const tx = listras(['#1a1a1a', '#8a1a1a'], 8, 64, 8); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return { map: tx }; }).map;
    u.mats.shirt.map = t;
    u.mats.shirt.needsUpdate = true;
    const metal = fixo(0x4a4c50, { metalness: 0.8, roughness: 0.45 });
    const tampa = malha(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 16), metal, 0, 0.72, 0.24);
    tampa.rotation.x = Math.PI / 2;
    u.tronco.add(tampa);
    for (let i = 0; i < 6; i++) { const r = malha(new THREE.BoxGeometry(0.4, 0.015, 0.02), fixo(0x2a2a2a, { metalness: 0.8 }), 0, 0.6 + i * 0.045, 0.27); u.tronco.add(r); }
    [-1, 1].forEach((l) => {
      const ombro = malha(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), metal, l * 0.38, 0.92, 0);
      ombro.scale.set(1.2, 0.7, 1.1);
      u.tronco.add(ombro);
    });
    u.tronco.add(malha(new THREE.BoxGeometry(0.7, 0.3, 0.06), metal, 0, 0.4, 0.22));
    // faixa de torcida na cabeça
    u.head.add(malha(new THREE.BoxGeometry(0.47, 0.07, 0.47), fixo(0xe8e4dc), 0, 0.12, 0));
    return null;
  },

  explosivo(g) {
    const u = g.userData;
    const pele = u.mats.skin;
    // barriga de gás com bolhas laranja que pulsam
    const barriga = malha(new THREE.SphereGeometry(0.48, 18, 14), pele, 0, 0.55, 0.12);
    barriga.scale.set(1, 1.05, 0.95);
    u.tronco.add(barriga);
    const bolhaMat = brilho(0xff7a20, 1);
    const bolhas = [];
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 1.6 - 0.8, y = 0.3 + Math.random() * 0.5;
      const b = malha(new THREE.SphereGeometry(0.05 + Math.random() * 0.05, 8, 6), bolhaMat, Math.sin(a) * 0.48, y, 0.12 + Math.cos(a) * 0.44);
      u.tronco.add(b);
      bolhas.push(b);
    }
    [-1, 1].forEach((l) => u.head.add(malha(new THREE.SphereGeometry(0.06, 8, 6), bolhaMat, l * 0.14, 0.12, 0.2)));
    return {
      animar(t, z) {
        const pavio = z.acao === 'pavio';
        const pulso = pavio ? (Math.sin(t * 38) > 0 ? 3 : 0.5) : 0.8 + Math.sin(t * 4 + z.mesh.userData.phase) * 0.4;
        bolhaMat.emissiveIntensity = pulso;
        const inch = pavio ? 1 + (1 - z.acaoT / z.def.explosao.pavio) * 0.25 : 1 + Math.sin(t * 2.2) * 0.03;
        barriga.scale.set(inch, inch * 1.05, inch * 0.95);
        pele.emissive.setHex(pavio && Math.sin(t * 38) > 0 ? 0x5a1a00 : 0x000000);
      },
    };
  },

  alfa(g) {
    const u = g.userData;
    // cristais vermelhos saindo das costas e dos ombros; olhos sempre acesos
    const cristal = brilho(0xff2030, 1.3);
    cristal.color.setHex(0x5a0a10);
    cristal.flatShading = true;
    for (let i = 0; i < 9; i++) {
      const c = malha(new THREE.OctahedronGeometry(0.1 + Math.random() * 0.08, 0), cristal, (Math.random() - 0.5) * 0.55, 0.45 + Math.random() * 0.5, -0.24);
      c.scale.y = 2.2 + Math.random() * 1.5;
      c.rotation.set(-0.5 - Math.random() * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.6);
      u.tronco.add(c);
    }
    u.mats.eyes.emissive.setHex(0xff2020);
    u.mats.eyes.emissiveIntensity = 1.5;
    return {
      animar(t, z) {
        cristal.emissiveIntensity = 1 + Math.sin(t * 5) * 0.3 + (z.acao === 'gritando' ? 2 : 0);
        if (z.preparo <= 0) { u.mats.eyes.emissive.setHex(0xff2020); u.mats.eyes.emissiveIntensity = 1.5; }
      },
    };
  },

  mestreSala(g) {
    const u = g.userData;
    // terno branco de cetim, chapéu panamá, faixa dourada e o bastão com a bandeira do bloco
    u.mats.shirt.color.setHex(0xf4f0e4);
    u.mats.shirt.roughness = 0.35;
    const chapeu = new THREE.Group();
    chapeu.add(malha(new THREE.CylinderGeometry(0.42, 0.42, 0.025, 20), std(0xf0ece0)), malha(new THREE.CylinderGeometry(0.24, 0.26, 0.22, 16), std(0xf0ece0), 0, 0.11, 0));
    chapeu.add(malha(new THREE.CylinderGeometry(0.262, 0.262, 0.05, 16), std(0x1a1a1a), 0, 0.04, 0));
    chapeu.position.y = 0.27;
    chapeu.rotation.z = 0.12;
    u.head.add(chapeu);
    const faixa = malha(new THREE.BoxGeometry(0.09, 0.95, 0.43), std(0xd8a838, { metalness: 0.7, roughness: 0.3 }), 0, 0.62, 0);
    faixa.rotation.z = 0.7;
    u.tronco.add(faixa);
    const bastao = new THREE.Group();
    bastao.add(malha(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 8), std(0xd8a838, { metalness: 0.8, roughness: 0.25 }), 0, 0, 0));
    bastao.add(malha(new THREE.SphereGeometry(0.07, 10, 8), brilho(0xffd23a, 0.8), 0, 0.96, 0));
    const bandeira = malha(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshStandardMaterial({ map: listras(['#d03a8a', '#ffd23a', '#3ab0ff'], 3, 48, 8), side: THREE.DoubleSide }), 0.36, 0.65, 0);
    bastao.add(bandeira);
    bastao.position.set(0, -0.55, 0.2);
    bastao.rotation.x = Math.PI / 2;
    u.armR.add(bastao);
    u.bastao = bastao;
    return null;
  },

  capitao(g) {
    const u = g.userData;
    DECORAR.torcedor(g);
    // braçadeira de capitão, megafone na mão e a bandeira da torcida nas costas como capa
    const metal = std(0x4a4c50, { metalness: 0.8, roughness: 0.45 });
    u.armL.add(malha(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 12), std(0xffd23a), 0, -0.18, 0));
    const mega = new THREE.Group();
    mega.add(malha(new THREE.CylinderGeometry(0.06, 0.2, 0.45, 14, 1, true), std(0xe8e4dc, { side: THREE.DoubleSide })));
    mega.add(malha(new THREE.BoxGeometry(0.06, 0.16, 0.06), std(0x1a1a1a), 0, -0.25, 0.06));
    mega.position.set(0, -0.6, 0.15);
    mega.rotation.x = Math.PI / 2;
    u.armR.add(mega);
    const capa = malha(new THREE.PlaneGeometry(0.9, 1.2, 4, 6), new THREE.MeshStandardMaterial({ map: listras(['#1a1a1a', '#8a1a1a'], 4, 64, 8), side: THREE.DoubleSide, roughness: 0.9 }), 0, 0.4, -0.26);
    capa.rotation.x = 0.12;
    u.tronco.add(capa);
    u.tronco.add(malha(new THREE.BoxGeometry(0.85, 0.06, 0.5), metal, 0, 1.02, 0));
    u.capa = capa;
    return {
      animar(t) { capa.rotation.x = 0.12 + Math.sin(t * 3) * 0.08; },
    };
  },

  vilela(g) {
    const u = g.userData;
    // o mesmo Vilela das cutscenes: rosto, óculos dourados, cabelo penteado, terno de risca de giz, gravata,
    // crachá e a caneta da G-7 no bolso. Na mão, a seringa vazia
    vestirPersonagem(g, 'vilela');
    const oculos = u.oculos ?? new THREE.Group();
    const seringa = malha(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0xff3040, emissive: 0xff2030, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }), 0, -0.62, 0.05);
    u.armR.add(seringa);
    // cristais (aparecem na fase 2 e acendem na fase 3)
    const cristal = brilho(0xff2030, 0);
    cristal.color.setHex(0x5a0a10);
    cristal.flatShading = true;
    const cristais = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const c = malha(new THREE.OctahedronGeometry(0.09 + Math.random() * 0.09, 0), cristal, (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.7, -0.25 + (Math.random() < 0.3 ? 0.45 : 0));
      c.scale.y = 2 + Math.random() * 2;
      c.rotation.set(-0.5 - Math.random() * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.8);
      cristais.add(c);
    }
    cristais.visible = false;
    u.tronco.add(cristais);
    return {
      // fase do chefe: 0 humano, 1 Paciente Zero, 2 Alfa
      mudarFase(f) {
        cristais.visible = f >= 1;
        oculos.visible = f === 0;
        u.mats.skin.color.setHex(f === 0 ? 0xe0b48c : f === 1 ? 0x8a9a88 : 0x6a6a7a);
        u.mats.eyes.emissive.setHex(f === 0 ? 0x000000 : 0xff2020);
        u.mats.eyes.emissiveIntensity = f === 0 ? 0 : 1.8;
        u.mats.shirt.color.setHex(f === 0 ? 0x1f2937 : 0x33302c);
      },
      animar(t, z) {
        cristal.emissiveIntensity = z.faseChefe === 2 ? 2.4 + Math.sin(t * 6) * 0.8 : z.faseChefe === 1 ? 0.9 : 0;
        if (z.faseChefe > 0 && z.preparo <= 0) { u.mats.eyes.emissive.setHex(0xff2020); u.mats.eyes.emissiveIntensity = 1.8; }
      },
    };
  },
};

export function decorarZumbi(g, visual) {
  const f = DECORAR[visual];
  return f ? f(g) : null;
}
