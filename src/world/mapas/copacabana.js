// Fase 1 – Copacabana à noite: um quarteirão da orla com prédios onde dá para entrar (lanchonete, farmácia,
// portaria de hotel), carros e quiosques como cobertura, e barricadas na borda. Fora da área jogável, a cidade
// continua em quarteirões de pouco detalhe (só volume e algumas janelas acesas) em vez de um muro.
// Estilo modernista dos anos 50 nos prédios altos (detalhe: true), com fachada detalhada, rua cheia (ônibus, táxi, orelhão,
// lixeira laranja, placa azul, semáforo, mesa de boteco, barreira do exército, o que sobrou da fuga) e amendoeiras.
import * as THREE from 'three';
import { calcadaoTexture, concretoTexture, madeiraTexture, relevoDaTextura } from '../textures.js';
import { palmeira } from '../../scenes/palcos-visual.js';
import { material } from '../texturasDetalhe.js';
import { criarMapa, std, textoNaParede } from '../kitMapa.js';
import { bairro, TEMAS } from '../bairro.js';
import { onibus, orelhao, lixeira, placaRua, semaforo, mesaBar, pilhaCadeiras, botijoes, barreira, fitaZebrada, malas, colchao, carrinho, papeis, bueiro, faixaPedestre } from '../ruaRio.js';

export function copacabana(scene, half = 26) {
  const m = criarMapa(scene, half, { detalhe: true });
  m.estiloPredio = 'modernista';   // prédios dos anos 50: pastilha, janela em fita, varanda corrida, quina redonda
  const { add, bloco, solida, obstacles, caixas, pontos, carroCores } = m;

  // chão: calçada de cimento na cidade, o calçadão de ondas só na orla e a avenida no meio
  const lado = half * 2 + 60;
  m.chao(material('cimentado', { cor: 0x9a968e, repetir: [lado / 2, lado / 2], aspereza: 0.9, relevo: 0.8 }), { w: lado, d: lado });
  const ondas = calcadaoTexture(1);
  ondas.repeat.set(lado / 2.5, 17.2 / 2.5);
  m.chao(std({ map: ondas, normalMap: relevoDaTextura(ondas), color: 0x8a8a8a }), { w: lado, d: 17.2, z: 8.75 + 8.6, y: 0.006 });
  const asfalto = new THREE.Mesh(new THREE.PlaneGeometry(half * 2 + 60, 9), material('asfalto', { repetir: [(half * 2 + 60) / 4, 2.2], aspereza: 0.92, relevo: 1.4 }));
  asfalto.rotation.x = -Math.PI / 2;
  asfalto.position.set(0, 0.01, 4);
  asfalto.receiveShadow = true;
  scene.add(asfalto);
  for (let x = -half - 20; x < half + 20; x += 4) {
    const faixa = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.18), std({ color: 0xb9b39a }));
    faixa.rotation.x = -Math.PI / 2;
    faixa.position.set(x, 0.02, 4);
    scene.add(faixa);
  }

  // --- interiores ----------------------------------------------------------------------------
  function mobiliar(nome, x, z, w, d, h) {
    const madeira = std({ map: madeiraTexture(), color: 0x7a5a40 });
    const inox = std({ color: 0xb8bcc2, metalness: 0.8, roughness: 0.3 });
    const escuro = std({ color: 0x24262a, metalness: 0.3 });
    const solto = (geo, m, px, py, pz) => { const k = new THREE.Mesh(geo, m); k.position.set(px, py, pz); k.castShadow = k.receiveShadow = true; scene.add(k); return k; };
    // mesa e cadeiras de bar do kit (moveis.js): tampo de tábuas no pé de ferro e cadeiras de madeira curvada
    const cadeira = (cx, cz, giro) => m.cadeira(cx, cz, giro);
    const mesa = (mx, mz) => m.mesa(mx, mz);
    const quadro = (linhas, px, py, pz, larg, alt, fundo, corTexto) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * alt / larg);
      const g = c.getContext('2d'); g.fillStyle = fundo; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = corTexto; g.font = 'bold 22px sans-serif';
      linhas.forEach((l, i) => g.fillText(l, 14, 34 + i * 28));
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
      m.position.set(px, py, pz); scene.add(m); return m;
    };
    if (nome === 'LANCHONETE') {
      solida(w * 0.5, 1.05, 0.7, madeira, x - w * 0.12, z - d * 0.22);                 // balcão
      solto(new THREE.BoxGeometry(w * 0.52, 0.05, 0.8), inox, x - w * 0.12, 1.08, z - d * 0.22);
      for (let i = 0; i < 4; i++) solto(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 12), std({ color: 0x8a2a24 }), x - w * 0.3 + i * 0.8, 0.75, z - d * 0.22 + 0.7).add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), inox).translateY(-0.36));
      // geladeira com porta de vidro (luz fria lá dentro)
      solida(0.9, 1.95, 0.7, std({ color: 0xd8d8d4, metalness: 0.2 }), x + w / 2 - 0.65, z - d / 2 + 0.6);
      const vidro = solto(new THREE.PlaneGeometry(0.7, 1.5), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x2a6a8a, emissiveIntensity: 0.9, transparent: true, opacity: 0.7 }), x + w / 2 - 0.65, 1.05, z - d / 2 + 0.96);
      vidro.castShadow = false;
      for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) solto(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 8), std({ color: [0xc0392b, 0x2a7a3a, 0xe0b020][(k + j) % 3] }), x + w / 2 - 0.9 + j * 0.16, 0.55 + k * 0.45, z - d / 2 + 0.75);
      solto(new THREE.BoxGeometry(1.2, 0.08, 0.6), escuro, x - w * 0.35, 1.12, z - d / 2 + 0.45);   // chapa
      mesa(x + w * 0.15, z + d * 0.15); mesa(x - w * 0.25, z + d * 0.22);
      quadro(['CARDÁPIO', 'PF ........ 18', 'X-TUDO .... 22', 'CALDO DE CANA 6', 'AÇAÍ ...... 12'], x - w * 0.15, 2.3, z - d / 2 + 0.19, 1.6, 1.1, '#1a1a1a', '#e8d9a0');
    } else if (nome === 'FARMÁCIA') {
      // prateleiras cheias de caixinhas (uma malha só para todas)
      const caixas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.2, 0.1), std({ roughness: 0.6 }), 360);
      const m4 = new THREE.Matrix4(), cor = new THREE.Color();
      let n = 0;
      [[x - w / 2 + 0.35, Math.PI / 2], [x + w / 2 - 0.35, -Math.PI / 2]].forEach(([px, giro]) => {
        solida(0.45, 2.1, d * 0.7, std({ color: 0xe8e6e0 }), px, z - d * 0.05, 1.05);
        for (let prat = 0; prat < 5; prat++) for (let k = 0; k < 18; k++) {
          if (Math.random() < 0.25 || n >= 360) continue;   // prateleiras saqueadas: faltam caixas
          m4.makeRotationY(giro + (Math.random() - 0.5) * 0.3);
          m4.setPosition(px + (giro > 0 ? 0.26 : -0.26), 0.3 + prat * 0.42, z - d * 0.38 + k * (d * 0.66 / 18));
          caixas.setMatrixAt(n, m4);
          caixas.setColorAt(n, cor.setHSL(Math.random(), 0.5, 0.6));
          n++;
        }
      });
      caixas.count = n;
      caixas.castShadow = true;
      scene.add(caixas);
      solida(w * 0.45, 1, 0.6, std({ color: 0xe8e6e0 }), x, z - d / 2 + 1.1);
      solto(new THREE.BoxGeometry(0.4, 0.25, 0.35), escuro, x - 0.6, 1.13, z - d / 2 + 1.1);   // caixa registradora
      // cruz verde de neon na fachada
      const neon = new THREE.MeshStandardMaterial({ color: 0x0a1a05, emissive: 0xb7ff3b, emissiveIntensity: 1.4 });
      solto(new THREE.BoxGeometry(0.7, 0.22, 0.06), neon, x + w / 2 - 1, h - 0.5, z + d / 2 + 0.22);
      solto(new THREE.BoxGeometry(0.22, 0.7, 0.06), neon, x + w / 2 - 1, h - 0.5, z + d / 2 + 0.22);
      for (let i = 0; i < 10; i++) solto(new THREE.BoxGeometry(0.16, 0.2, 0.1), std({ color: new THREE.Color().setHSL(Math.random(), 0.5, 0.6) }), x + (Math.random() - 0.5) * w * 0.5, 0.05, z + (Math.random() - 0.3) * d * 0.5).rotation.set(Math.PI / 2, Math.random() * 3, 0);
    } else if (nome === 'HOTEL') {
      solida(w * 0.5, 1.1, 0.8, madeira, x, z - d / 2 + 1.2);                            // recepção
      solto(new THREE.BoxGeometry(w * 0.52, 0.06, 0.9), std({ color: 0x2a2420, metalness: 0.3, roughness: 0.3 }), x, 1.13, z - d / 2 + 1.2);
      const painel = solto(new THREE.BoxGeometry(1.6, 1, 0.05), madeira, x, 2, z - d / 2 + 0.2);
      for (let i = 0; i < 12; i++) solto(new THREE.BoxGeometry(0.05, 0.08, 0.03), std({ color: 0xc8a048, metalness: 0.8 }), painel.position.x - 0.6 + (i % 6) * 0.24, 1.8 + Math.floor(i / 6) * 0.35, painel.position.z + 0.05);
      // porta do elevador
      [-0.4, 0.4].forEach((dx) => solto(new THREE.BoxGeometry(0.78, 2.3, 0.05), inox, x + w / 2 - 1.5 + dx, 1.15, z - d / 2 + 0.2));
      const sofa = std({ color: 0x5a2a2a, roughness: 0.95 });
      solida(2, 0.45, 0.85, sofa, x - w / 2 + 1.6, z + d / 2 - 1.4, 0.23);
      solto(new THREE.BoxGeometry(2, 0.55, 0.2), sofa, x - w / 2 + 1.6, 0.7, z + d / 2 - 1.05);
      solto(new THREE.CylinderGeometry(0.25, 0.2, 0.5, 12), std({ color: 0x6a4a30 }), x + w / 2 - 0.8, 0.25, z + d / 2 - 0.8);
      for (let k = 0; k < 4; k++) solto(new THREE.IcosahedronGeometry(0.35 - k * 0.05, 0), std({ color: 0x2a5a2a, flatShading: true }), x + w / 2 - 0.8 + (Math.random() - 0.5) * 0.3, 0.7 + k * 0.25, z + d / 2 - 0.8);
      const tapete = solto(new THREE.PlaneGeometry(3, 2), std({ color: 0x6a1a1a, roughness: 1 }), x, 0.03, z + 0.2);
      tapete.rotation.x = -Math.PI / 2;
    }
  }
  const predio = (o) => m.predio({ ...o, calcada: false, toldo: o.cor ? '#2a5a4a' : '#8a2a24', piso: o.nome === 'HOTEL' ? 0x8a6a5a : 0xb8b0a2, mobiliar: (x, z, w, d, h) => mobiliar(o.nome, x, z, w, d, h) });

  predio({ x: -15, z: -13, w: 11, d: 8, andares: 3, nome: 'LANCHONETE', portas: [{ lado: 's', pos: 0.2, larg: 2.4 }, { lado: 'l', pos: -0.2, larg: 1.6 }] });
  predio({ x: 14, z: -14, w: 9, d: 9, andares: 4, cor: 0x7fa89a, nome: 'FARMÁCIA', portas: [{ lado: 's', pos: -0.2, larg: 2.2 }, { lado: 'o', pos: 0.25, larg: 1.6 }] });
  predio({ x: 0, z: -20, w: 10, d: 7, h: 5, andares: 6, cor: 0xc89890, nome: 'HOTEL', portas: [{ lado: 's', pos: 0, larg: 3 }] });

  // --- cobertura: ônibus parado, carros (dois táxis), quiosques, guarda-sóis ----------------
  onibus(m, 12.8, 3.6, 0.05);
  [[-8, 3, 0.1], [4, 6.4, -0.2], [21.5, 6.6, 0.35], [-20, 5.5, 1.5], [-2, 7, 0.3]].forEach(([x, z, giro], i) => m.carro(x, z, giro, carroCores[i % carroCores.length], { taxi: i === 0 || i === 3 }));

  const woodMat = std({ map: madeiraTexture(), roughness: 0.8 });
  const roofMat = std({ color: 0x7a2420, roughness: 0.7 });
  [[-6, 16], [9, 15], [20, 18]].forEach(([x, z]) => {
    bloco(3, 2.4, 3, woodMat, x, 1.2, z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.2, 4), roofMat);
    roof.position.set(x, 3, z);
    roof.rotation.y = Math.PI / 4;
    add(roof);
    obstacles.push({ x, z, r: 2.1 });
    pontos.push({ x: x + 2.5, z: z + 2.5 });
  });
  [[-14, 19], [2, 20], [14, 11]].forEach(([x, z], i) => {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), std({ color: 0xaaaaaa })), false).position.set(x, 1.3, z);
    add(new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.6, 12), std({ color: [0x8a7a2a, 0x2a6a4a, 0x7a2a2a][i] })), false).position.set(x, 2.8, z);
  });

  // fogo em barris (luz quente que dança)
  [[-4, -6], [8, 9], [-18, 13], [20, -4]].forEach(([x, z]) => m.fogo(x, z));

  // postes: alguns falham
  [[-half + 3, -2], [half - 3, -2], [-10, 9], [10, 9], [-half + 3, 20], [half - 3, 20]].forEach(([x, z], i) => m.poste(x, z, i % 2 === 1));

  // --- detalhes: meio-fio, poças, lixo, entulho, mobiliário urbano, palmeiras, pichações -----
  const meioFio = concretoTexture(12, 1);
  const pedra = std({ map: meioFio, normalMap: relevoDaTextura(meioFio), color: 0x7a7670 });
  [-0.7, 8.7].forEach((z) => bloco(half * 2, 0.16, 0.35, pedra, 0, 0.08, z, false));

  const poca = std({ color: 0x0c0f14, roughness: 0.06, metalness: 0.7 });
  [[-11, 5, 3.2, 1.6], [4, 2.5, 2.4, 1.1], [15, 6.5, 2, 1.4], [-3, -9, 2.2, 1.2], [9, 17, 1.8, 1], [-17, 1, 1.6, 1.2]].forEach(([x, z, w, d]) => {
    const p = new THREE.Mesh(new THREE.CircleGeometry(1, 20), poca);
    p.rotation.x = -Math.PI / 2;
    p.scale.set(w, d, 1);
    p.position.set(x, 0.025, z);
    p.receiveShadow = true;
    scene.add(p);
  });

  // sacos de lixo e entulho perto das paredes
  const sacoLixo = std({ color: 0x14161a, roughness: 0.35 });
  const entulho = std({ map: concretoTexture(1, 1), color: 0x6f6a62 });
  [[-20, -8], [-9, -8.6], [9, -9], [19, -8.5], [-6, -16], [6, -16.5], [-22, 12], [22, 13]].forEach(([x, z], i) => {
    for (let k = 0; k < 3 + (i % 3); k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), sacoLixo);
      s.scale.set(1, 0.75, 0.9);
      s.position.set(x + (Math.random() - 0.5) * 1.6, 0.3, z + (Math.random() - 0.5) * 1.2);
      s.rotation.y = Math.random() * 3;
      add(s, false);
    }
    for (let k = 0; k < 5; k++) {
      const e = bloco(0.2 + Math.random() * 0.5, 0.1 + Math.random() * 0.3, 0.2 + Math.random() * 0.5, entulho, x + 2 + (Math.random() - 0.5) * 2, 0.1, z + (Math.random() - 0.5) * 1.5, false);
      e.rotation.set(Math.random(), Math.random() * 3, Math.random());
    }
  });

  // bancos, ponto de ônibus e banca de jornal (com colisão)
  const ferro = std({ color: 0x24262b, metalness: 0.6, roughness: 0.5 });
  const madeiraBanco = std({ map: madeiraTexture(), color: 0x6a5642 });
  const banco = (x, z, giro) => {
    const b = new THREE.Group();
    b.add(box(1.9, 0.08, 0.5, madeiraBanco, 0, 0.5, 0), box(1.9, 0.42, 0.07, madeiraBanco, 0, 0.82, -0.22));
    [-0.8, 0.8].forEach((dx) => b.add(box(0.08, 0.5, 0.5, ferro, dx, 0.25, 0)));
    b.position.set(x, 0, z);
    b.rotation.y = giro;
    b.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(b);
    caixas.push({ x0: x - 1, x1: x + 1, z0: z - 0.4, z1: z + 0.4 });
  };
  function box(w, h, d, m, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; }
  banco(-12, 10.2, Math.PI);
  banco(12, 10.2, Math.PI);
  banco(-2, 13.5, 0.2);

  const ponto = new THREE.Group();
  ponto.add(box(4, 0.1, 1.6, std({ color: 0x2c3036, metalness: 0.4 }), 0, 2.6, 0));
  [-1.9, 1.9].forEach((dx) => ponto.add(box(0.1, 2.6, 0.1, ferro, dx, 1.3, -0.6)));
  const vidro = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2), new THREE.MeshStandardMaterial({ color: 0x6a8090, transparent: true, opacity: 0.25, roughness: 0.1 }));
  vidro.position.set(0, 1.4, -0.65);
  ponto.add(vidro);
  const anuncio = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.8), new THREE.MeshStandardMaterial({
    map: textoNaParede(['FIQUE', 'EM CASA'], { fundo: '#2a3a2a', cor: '#cfe8a0', fonte: 'bold 64px sans-serif', w: 256, h: 384, giro: 0 }),
    emissive: 0x223322, roughness: 0.4,
  }));
  anuncio.position.set(1.4, 1.4, -0.62);
  ponto.add(anuncio);
  ponto.position.set(-6, 0, 10.4);
  ponto.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  scene.add(ponto);
  caixas.push({ x0: -8, x1: -4, z0: 9.6, z1: 10 });

  const banca = solida(2.6, 2.4, 1.8, std({ color: 0x2f4a3a, metalness: 0.3 }), 21, 12);
  banca.material = banca.material.clone();
  const capas = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshStandardMaterial({
    map: textoNaParede(['O DIA', 'CEPA G-7: NÃO SAIA', 'DE CASA'], { fundo: '#d8d2c0', cor: '#222', fonte: 'bold 40px sans-serif', giro: 0 }), roughness: 0.8,
  }));
  capas.position.set(21, 1.4, 12.92);
  scene.add(capas);

  // bicicletas caídas e cones
  const pneu = std({ color: 0x121212, roughness: 0.6 });
  [[-15, 7.5, 0.4], [7, 12, -1.1]].forEach(([x, z, giro]) => {
    const b = new THREE.Group();
    [-0.55, 0.55].forEach((dx) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.035, 6, 18), pneu); r.position.set(dx, 0.04, 0); r.rotation.x = Math.PI / 2; b.add(r); });
    const quadro = box(1.1, 0.04, 0.04, std({ color: 0x8a2a2a, metalness: 0.5 }), 0, 0.05, 0);
    b.add(quadro);
    b.position.set(x, 0, z);
    b.rotation.y = giro;
    scene.add(b);
  });
  const cone = std({ color: 0xd8641e });
  [[-1, 1], [1.5, 1.6], [-19, -1], [17, 0.5], [3, -6]].forEach(([x, z], i) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 10), cone);
    c.position.set(x, 0.3, z);
    if (i % 2) { c.rotation.z = Math.PI / 2; c.position.y = 0.22; }
    add(c, false);
  });

  // palmeiras do lado da praia
  [[-24, 23, 7], [-12, 24, 8.5], [3, 24, 7.5], [16, 23.5, 8], [24, 22, 6.5]].forEach(([x, z, a], i) => {
    const p = palmeira(a, 0.2 + (i % 3) * 0.08, i + 3);
    p.position.set(x, 0, z);
    p.rotation.y = i * 1.3;
    scene.add(p);
    obstacles.push({ x, z, r: 0.4 });
  });

  // pichações, cartazes de desaparecidos e janelas quebradas nas paredes de fora dos prédios
  const marcas = [
    { t: textoNaParede(['O RIO', 'RESISTE'], { cor: '#b7ff3b', fonte: 'bold 70px sans-serif' }), x: -18, z: -8.8, w: 3.6, h: 1.8 },
    { t: textoNaParede(['FUJA PRO', 'FORTE'], { cor: '#e8e0c8', fonte: 'bold 64px sans-serif', giro: 0.05 }), x: 16.5, z: -9.3, w: 3.4, h: 1.7 },
    { t: textoNaParede(['G-7 = VILELA?'], { cor: '#ff5a4a', fonte: 'bold 58px sans-serif' }), x: 3, z: -16.4, w: 3.6, h: 1.4 },
    { t: textoNaParede(['DESAPARECIDA', '', 'ANA, 7 ANOS', 'LEME'], { fundo: '#e8e2d0', cor: '#222', fonte: 'bold 30px sans-serif', w: 256, h: 320, giro: 0.03, suporte: 'papel' }), x: -11, z: -8.8, w: 0.7, h: 0.9 },
    { t: textoNaParede(['PROCURA-SE', '', 'SEU JORGE', 'PORTEIRO'], { fundo: '#ddd6c2', cor: '#222', fonte: 'bold 30px sans-serif', w: 256, h: 320, giro: -0.04, suporte: 'papel' }), x: -3.6, z: -16.4, w: 0.7, h: 0.9 },
  ];
  marcas.forEach(({ t, x, z, w, h }) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }));
    m.position.set(x, 1.7 + Math.random() * 0.3, z + 0.21);
    scene.add(m);
  });
  // fios entre os postes (caem em curva) e árvores na calçada
  const fio = new THREE.LineBasicMaterial({ color: 0x0a0a0a });
  const topos = [[-half + 3, -2], [-10, 9], [10, 9], [half - 3, -2]];
  for (let i = 0; i < topos.length - 1; i++) {
    const [ax, az] = topos[i], [bx, bz] = topos[i + 1];
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax, 5.2, az), new THREE.Vector3((ax + bx) / 2, 4.1, (az + bz) / 2), new THREE.Vector3(bx, 5.2, bz));
    [0, 0.25].forEach((dy) => {
      const pts = curva.getPoints(16).map((p) => p.add(new THREE.Vector3(0, dy, 0)));
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fio));
    });
  }
  [[-22, -2.5], [-4, -2.5], [6, -2.5], [23, 9.5], [-23, 9.5]].forEach(([x, z]) => m.arvore(x, z, { altura: 3.2 }));

  // --- rua cheia: o que faz a orla parecer abandonada às pressas -----------------------------
  faixaPedestre(m, -9.5, -0.2, 8.2, 3, 0.9);
  faixaPedestre(m, 9.5, -0.2, 8.2, 3, 0.9);
  [[-18, -0.1], [-4, 8], [11.5, -0.1], [21, 8]].forEach(([x, z]) => bueiro(m, x, z));
  semaforo(m, -9.4, -1.0, -Math.PI / 2);
  semaforo(m, 9.6, 9.8, 0.4, { caido: true });
  placaRua(m, -8.6, -1.3, 'R. SANTA CLARA');
  placaRua(m, 8.7, -1.3, 'R. FIGUEIREDO MAGALHÃES');
  placaRua(m, -3.6, 9.5, 'AV. ATLÂNTICA', Math.PI);
  orelhao(m, -7.6, -7.4, 0);
  orelhao(m, 16.6, 10.9, Math.PI);
  [[-12, -1.3], [1.5, -1.3], [16, -1.3], [-16, 9.7], [5, 9.7], [18.5, 9.7]].forEach(([x, z]) => lixeira(m, x, z));
  // mesas de boteco na frente da lanchonete, botijões no canto
  mesaBar(m, -16.5, -5.6);
  mesaBar(m, -12.8, -5.0, { cor: 0xe0b020 });
  pilhaCadeiras(m, -19.2, -9.6);
  botijoes(m, -10.3, -9.6, 4);
  // barreira do exército atravessando a praça do hotel (com vãos para passar) e fita zebrada
  [[-6.5, -11.5, 0], [-2.4, -11.5, 0], [3.2, -11.5, 0], [7.2, -11.6, 0.2]].forEach(([x, z, g]) => barreira(m, x, z, Math.PI / 2 + g));
  fitaZebrada(m, [-5.4, -11.5], [-3.5, -11.5]);
  fitaZebrada(m, [4.3, -11.5], [6.1, -11.6]);
  // o que ficou para trás na fuga
  malas(m, 2.5, 1.6, 3);
  malas(m, -6.5, 12.6, 2);
  colchao(m, -21.5, 7);
  colchao(m, 6, -7.4);
  carrinho(m, 15.5, 7.6);
  carrinho(m, -11, 12.5);
  papeis(m, -26, 26, -9, 9, 90);
  papeis(m, -26, 26, 9, 24, 40);

  // em volta do centro: quarteirões gerados no estilo do lugar (mapa grande e leve)
  bairro(m, TEMAS.copacabana, { nucleo: 27, ruas: { evitarZ: [[-0.6, 8.6]] } });
  m.ceuNoturno({ cores: { topo: '#0c1838', horizonte: '#3a4a7a', brilho: '#a8c0ff' } });

  m.barricadas();
  m.cidadeDeFora();
  return m.finalizar({ hemi: [0x5a6a9a, 0x3a3028, 0.6], lua: [0xa8c0ff, 0.9] });
}
