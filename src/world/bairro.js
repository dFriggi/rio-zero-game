// Gerador de quarteirões para o anel em volta do centro de cada mapa (o centro é feito à mão).
// Divide a área em células de 15 m; cada célula livre vira um prédio onde dá para entrar, uma ruína (paredes
// baixas para se esconder), uma praça, um estacionamento ou uma tenda, sempre no estilo do lugar (TEMAS).
// Pula o que já está ocupado pelo centro (caixas e obstáculos do mapa) e marca pontos de spawn em cada célula.
// No estilo novo (mapa com detalhe): prédios mais altos, calçada com mobiliário na frente de cada um e um anel de
// ruas com meio-fio, faixa, bueiro e carros parados em volta do centro. ruas.evitarZ / ruas.evitarX: faixas onde
// o mapa já tem rua ou monumento feito à mão (a avenida de Copacabana, a rua e os Arcos da Lapa, o trilho do
// bonde); ruas.piso: 'asfalto' ou 'paralelepipedo'.
//   bairro(m, TEMAS.lapa, { nucleo: 26 })
import * as THREE from 'three';
import { std, textoNaParede } from './kitMapa.js';
import { palmeira } from '../scenes/palcos-visual.js';
import { material } from './texturasDetalhe.js';
import { bueiro, faixaPedestre } from './ruaRio.js';

export const TEMAS = {
  copacabana: {
    paredes: [0xc9c1b4, 0x7fa89a, 0xc89890, 0x8ea0b0, 0xbfb39a], toldos: ['#8a2a24', '#2a5a4a', '#2a3a6a'],   // creme, verde-água, salmão, azul e areia
    nomes: ['PADARIA', 'BANCA', 'HOSTEL', 'BAR', 'ÓTICA', 'SORVETES', 'LAVANDERIA', null],
    mistura: { predio: 4, ruina: 1.5, praca: 2.5, estacionamento: 2 }, palmeiras: true, alturaMax: 4,
    pichacoes: ['FUJA PRO FORTE', 'G-7', 'O RIO RESISTE', 'CADÊ VOCÊS?'],
  },
  lapa: {
    paredes: [0x3f7fb8, 0xc89a3a, 0xc0607a, 0x3a8a70, 0xb8582e, 0x6a4a9a], toldos: ['#b7ff3b', '#e0b020', '#3a1a3a'],   // azul, ocre, rosa, verde-água, terracota e roxo
    nomes: ['BOTECO', 'SEBO', 'PENSÃO', 'TATTOO', 'ESTÚDIO', 'BAR', 'CHOPERIA', null],
    mistura: { predio: 5, ruina: 1.5, praca: 1.5, estacionamento: 1.5 }, bandeirinhas: true, alturaMax: 3,
    pichacoes: ['A LAPA NÃO DORME', 'SAMBA OU MORTE', 'ÚLTIMO BLOCO'],
  },
  santaTeresa: {
    paredes: [0xb89a3a, 0x3a5a8a, 0xa0506a, 0x6a9a6a, 0xc8b8a0, 0x8a5a3a], toldos: [null], telhado: 0x8a3a24,
    nomes: ['ATELIÊ', 'ARMAZÉM', 'PENSÃO', 'BAR', null, null],
    mistura: { predio: 4, ruina: 2, praca: 3.5, estacionamento: 0.8 }, arvores: 2, alturaMax: 1,
    pichacoes: ['O BONDE NÃO VOLTA', 'ARTE É RESISTÊNCIA'],
  },
  maracana: {
    paredes: [0xdcd8cc],
    mistura: { tenda: 4, ruina: 2, praca: 1.5, estacionamento: 2 }, pilhas: true,
    pichacoes: ['TRIAGEM', 'NÃO PASSE'],
  },
  paoDeAcucar: {
    paredes: [0xc8b07a, 0x8ab0a8, 0xc8a0a0, 0xa8b8c8], toldos: ['#2a5a4a', '#8a2a24'],   // amarelo, menta, rosa e azul de praia
    nomes: ['QUIOSQUE', 'MIRANTE', 'BILHETERIA', null],
    mistura: { predio: 1.5, ruina: 1, praca: 5, estacionamento: 0 }, pedras: true, palmeiras: true, arvores: 1, alturaMax: 1,
    pichacoes: ['DAQUI NINGUÉM DESCE'],
  },
  corcovado: {
    paredes: [0x8a8690, 0x4a5040, 0x6a6a72], toldos: [null], cristais: true,
    nomes: ['DEPÓSITO', 'BIOVIDA', 'SEGURANÇA', null],
    mistura: { predio: 2, tenda: 3, ruina: 2.5, praca: 1.5, estacionamento: 0.5 }, pilhas: true, alturaMax: 2,
    pichacoes: ['ELE TÁ AQUI EM CIMA', 'BIOVIDA MENTIU'],
  },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const escolha = (lista) => lista[Math.floor(Math.random() * lista.length)];
function sortear(mistura) {
  const itens = Object.entries(mistura).filter(([, p]) => p > 0);
  let r = Math.random() * itens.reduce((s, [, p]) => s + p, 0);
  for (const [k, p] of itens) { r -= p; if (r <= 0) return k; }
  return itens[0][0];
}

// anel de ruas em volta do centro (e as transversais entre as células de fora), com meio-fio, bueiros e carros
// parados. As ruas nunca se sobrepõem (a de z para antes do cruzamento) nem cobrem as que o mapa já tem (evitarZ).
function ruas(m, { anel, borda, cruzes, evitarZ = [], evitarX = [], piso = 'asfalto' }) {
  const LARG = 3.6, F = LARG / 2 + 0.3;
  const meioFio = std({ color: 0x8a857c, roughness: 0.9 });
  const livre = (z0, z1) => !evitarZ.some(([a, b]) => z1 > a && z0 < b);
  // de a até b, tirando os cortes [c0, c1]
  const partes = (a, b, cortes) => {
    const out = [];
    let ini = a;
    for (const [c0, c1] of [...cortes].sort((p, q) => p[0] - q[0])) { if (c1 <= ini || c0 >= b) continue; if (c0 > ini) out.push([ini, c0]); ini = Math.max(ini, c1); }
    if (b > ini) out.push([ini, b]);
    return out;
  };
  const trecho = (eixo, linha, a, b) => {
    const L = b - a, c = (a + b) / 2;
    if (L < 2) return;
    const rep = eixo === 'x' ? [L / 4, 1] : [1, L / 4];
    const asf = piso === 'paralelepipedo' ? material('paralelepipedo', { cor: 0x6e6860, repetir: rep.map((v) => v * 1.3), relevo: 1.6 }) : material('asfalto', { repetir: rep, aspereza: 0.92, relevo: 1.4 });
    m.chao(asf, eixo === 'x' ? { w: L, d: LARG, x: c, z: linha, y: 0.012 } : { w: LARG, d: L, x: linha, z: c, y: 0.012 });
    [-1, 1].forEach((l) => {
      if (eixo === 'x') m.bloco(L, 0.16, 0.3, meioFio, c, 0.08, linha + l * (LARG / 2 + 0.15), false);
      else m.bloco(0.3, 0.16, L, meioFio, linha + l * (LARG / 2 + 0.15), 0.08, c, false);
    });
    for (let t = a + 3; t < b - 3; t += 9) {
      if (Math.random() < 0.5) bueiro(m, eixo === 'x' ? t : linha + LARG / 2 - 0.5, eixo === 'x' ? linha + LARG / 2 - 0.5 : t);
      if (Math.random() < 0.4 && t + 6 < b) {
        const lado = Math.random() < 0.5 ? -1 : 1;
        const giro = (eixo === 'x' ? 0 : Math.PI / 2) + (Math.random() - 0.5) * 0.12 + (Math.random() < 0.5 ? Math.PI : 0);
        const [px, pz] = eixo === 'x' ? [t + 3, linha + lado * 0.85] : [linha + lado * 0.85, t + 3];
        if (livre(pz - 2.5, pz + 2.5) && m.livre(px, pz, 1.4)) m.carro(px, pz, giro, undefined, { ponto: false });
      }
    }
  };
  const evitar = evitarZ.map(([a, b]) => [a - 0.3, b + 0.3]);
  const evitarEmX = evitarX.map(([a, b]) => [a - 0.3, b + 0.3]);
  const livreX = (x0, x1) => !evitarX.some(([a, b]) => x1 > a && x0 < b);
  // o anel: norte e sul de ponta a ponta (parando na rua que já existe); leste e oeste param nos cruzamentos
  [-anel, anel].forEach((zl) => { if (livre(zl - LARG, zl + LARG)) partes(-borda, borda, evitarEmX).forEach(([a, b]) => trecho('x', zl, a, b)); });
  [-anel, anel].forEach((xl) => { if (livreX(xl - LARG, xl + LARG)) partes(-borda, borda, [[-anel - F, -anel + F], [anel - F, anel + F], ...evitar]).forEach(([a, b]) => trecho('z', xl, a, b)); });
  // transversais na faixa de fora, entre as células, com faixa de pedestre perto do anel
  for (const c of cruzes) {
    [[anel + F, borda], [-borda, -anel - F]].forEach(([a, b]) => {
      if (livreX(c - LARG, c + LARG)) {
        trecho('z', c, a, b);
        faixaPedestre(m, a > 0 ? a + 1.6 : b - 1.6, c - 1.35, c + 1.35, 2.6, 0.75, 'z');
      }
      if (livre(c - LARG, c + LARG)) trecho('x', c, a, b);
    });
  }
}

export function bairro(m, tema, { nucleo = 26, passo = 15, ruas: opRuas = null } = {}) {
  const half = m.half;
  const lim = half - 3;
  // retângulo [x0, x1, z0, z1] cruza algo que o mapa já tem?
  const ocupado = (x0, x1, z0, z1, folga = 1) => m.caixas.some((c) => c.x1 > x0 - folga && c.x0 < x1 + folga && c.z1 > z0 - folga && c.z0 < z1 + folga)
    || m.obstacles.some((o) => o.x + o.r > x0 - folga && o.x - o.r < x1 + folga && o.z + o.r > z0 - folga && o.z - o.r < z1 + folga);
  const n = Math.floor((lim * 2) / passo);
  const ini = -(n * passo) / 2 + passo / 2;
  const banco = std({ map: m.mats.madeira.map, color: 0x6a5642 });
  const cone = std({ color: 0xd8641e });
  const entulho = std({ color: 0x6f6a62 });
  const tijolo = std({ color: 0x7a4a3a });
  const caixaMat = std({ color: 0x5a6a4a });
  const cristal = new THREE.MeshStandardMaterial({ color: 0x5a0a10, emissive: 0xff2030, emissiveIntensity: 1.3, roughness: 0.2, flatShading: true });

  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const cx = ini + i * passo, cz = ini + j * passo;
    if (Math.abs(cx) < nucleo && Math.abs(cz) < nucleo) continue;      // o centro é feito à mão
    if (Math.hypot(cx, cz - 10) < 14) continue;                          // longe de onde o Rafael começa
    const area = passo - 4;
    const x0 = cx - area / 2, x1 = cx + area / 2, z0 = cz - area / 2, z1 = cz + area / 2;
    if (ocupado(x0, x1, z0, z1)) {
      // algo do mapa passa por aqui: só alguns detalhes soltos onde der
      if (!ocupado(cx - 1.5, cx + 1.5, cz - 1.5, cz + 1.5, 0.5)) m.lixo(cx, cz, 2);
      continue;
    }
    const tipo = sortear(tema.mistura);
    if (tipo === 'predio') {
      const w = Math.round(rnd(7, area)), d = Math.round(rnd(6, area - 1));
      const lados = ['s', 'n', 'l', 'o'].sort(() => Math.random() - 0.5);
      const portas = [{ lado: lados[0], pos: rnd(-0.25, 0.25), larg: rnd(1.6, 2.6) }];
      if (Math.random() < 0.6) portas.push({ lado: lados[1], pos: rnd(-0.2, 0.2), larg: 1.6 });
      const nome = escolha(tema.nomes ?? [null]);
      m.predio({
        x: cx, z: cz, w, d, h: 4, cor: escolha(tema.paredes), nome, portas,
        andares: m.detalhe ? 1 + Math.floor(Math.random() * (tema.alturaMax ?? 2)) : (Math.random() < 0.35 ? 2 : 1), toldo: escolha(tema.toldos ?? ['#8a2a24']), telhado: tema.telhado ?? null, luz: Math.random() < 0.6 ? 9 : 0,
        mobiliar: (x, z, ww, dd) => {
          // interior simples: mesas, uma prateleira encostada e lixo
          if (Math.random() < 0.7) m.mesa(x + rnd(-ww * 0.2, ww * 0.2), z + rnd(-dd * 0.15, dd * 0.15), { cadeiras: Math.random() < 0.6 });
          if (Math.random() < 0.6) m.solida(0.5, 1.8, dd * 0.5, std({ color: 0x5a5048 }), x - ww / 2 + 0.6, z, 0.9);
          if (Math.random() < 0.5) m.solida(ww * 0.4, 1, 0.6, m.mats.madeira, x + ww * 0.1, z - dd / 2 + 0.8);
        },
      });
      if (tema.pichacoes && Math.random() < 0.4) m.marca(textoNaParede([escolha(tema.pichacoes)], { cor: escolha(['#b7ff3b', '#e8e0c8', '#ff5a4a', '#ffd23a']), fonte: 'bold 56px sans-serif' }), cx + rnd(-w * 0.2, w * 0.2), 1.8, cz + d / 2 + 0.2, 3.2, 1.4);
    } else if (tipo === 'tenda') {
      m.tenda({ x: cx, z: cz, w: Math.round(rnd(6, area - 1)), d: Math.round(rnd(4.5, 7)), cor: escolha(tema.paredes), lado: escolha(['s', 'n', 'l', 'o']) });
    } else if (tipo === 'ruina') {
      // restos de paredes baixas (cobertura) com tijolo e entulho
      const k = 3 + Math.floor(Math.random() * 3);
      for (let q = 0; q < k; q++) {
        const horizontal = Math.random() < 0.5;
        const comp = rnd(2.5, 6), alt = rnd(0.9, 2.6);
        m.solida(horizontal ? comp : 0.4, alt, horizontal ? 0.4 : comp, Math.random() < 0.5 ? tijolo : std({ color: escolha(tema.paredes) }), cx + rnd(-area / 2 + 2, area / 2 - 2), cz + rnd(-area / 2 + 2, area / 2 - 2));
      }
      for (let q = 0; q < 6; q++) {
        const e = m.bloco(rnd(0.3, 0.9), rnd(0.15, 0.5), rnd(0.3, 0.9), entulho, cx + rnd(-4, 4), 0.15, cz + rnd(-4, 4), false);
        e.rotation.set(Math.random(), Math.random() * 3, Math.random());
      }
      if (tema.pilhas && Math.random() < 0.6) m.solida(1.2, 1.2, 1.2, caixaMat, cx + rnd(-3, 3), cz + rnd(-3, 3));
      if (Math.random() < 0.35) m.fogo(cx + rnd(-2, 2), cz + rnd(-2, 2));
    } else if (tipo === 'praca') {
      const arvores = 2 + Math.floor(Math.random() * 3) + (tema.arvores ?? 0);
      for (let q = 0; q < arvores; q++) {
        const ax = cx + rnd(-area / 2 + 1, area / 2 - 1), az = cz + rnd(-area / 2 + 1, area / 2 - 1);
        if (tema.palmeiras && Math.random() < 0.5) {
          const p = palmeira(rnd(5.5, 8), rnd(0.15, 0.35), Math.floor(Math.random() * 99));
          p.position.set(ax, 0, az);
          m.scene.add(p);
          m.circulo(ax, az, 0.4);
        } else m.arvore(ax, az, { altura: rnd(2.6, 4.2) });
      }
      if (tema.pedras) for (let q = 0; q < 3; q++) m.pedra(cx + rnd(-4, 4), cz + rnd(-4, 4), rnd(1, 2));
      // bancos e um poste
      for (let q = 0; q < 2; q++) {
        const bx = cx + rnd(-3, 3), bz = cz + rnd(-3, 3);
        m.solida(1.9, 0.5, 0.5, banco, bx, bz, 0.25);
      }
      if (Math.random() < 0.6) m.poste(cx + rnd(-3, 3), cz + rnd(-3, 3), Math.random() < 0.4);
      if (tema.cristais && Math.random() < 0.6) m.cristais(cx + rnd(-3, 3), cz + rnd(-3, 3), cristal);
      if (tema.bandeirinhas && Math.random() < 0.6) m.bandeirinhas([cx - area / 2, cz + rnd(-3, 3)], [cx + area / 2, cz + rnd(-3, 3)], 4.4);
    } else if (tipo === 'estacionamento') {
      const k = 2 + Math.floor(Math.random() * 3);
      for (let q = 0; q < k; q++) m.carro(cx + rnd(-3.5, 3.5), cz - area / 2 + 2 + q * 3, rnd(-0.4, 0.4) + (Math.random() < 0.5 ? 0 : Math.PI / 2), undefined, { ponto: false });
      for (let q = 0; q < 3; q++) { const c = m.solto(new THREE.ConeGeometry(0.22, 0.6, 8), cone, cx + rnd(-4, 4), 0.3, cz + rnd(-4, 4)); if (q % 2) { c.rotation.z = Math.PI / 2; c.position.y = 0.22; } }
    }
    // cada célula tem onde os zumbis começarem escondidos
    m.ponto(cx + rnd(-3, 3), cz + rnd(-3, 3));
    if (Math.random() < 0.5) m.lixo(cx + rnd(-area / 2, area / 2), cz + area / 2 + 0.8, 2);
  }
  if (m.detalhe && opRuas) {
    const linhas = Array.from({ length: n + 1 }, (_, k) => ini - passo / 2 + k * passo);
    const anel = Math.min(...linhas.filter((v) => v >= nucleo));
    ruas(m, { anel, borda: Math.max(...linhas), cruzes: linhas.filter((v) => Math.abs(v) < anel), ...opRuas });
  }
}
