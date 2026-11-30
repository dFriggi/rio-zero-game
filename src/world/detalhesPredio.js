// Fachada detalhada (estilo limpo): o prédio deixa de ser caixa. No térreo: pilastras nos cantos, rodapé, faixa
// moldurada sobre as portas, batentes, porta de enrolar recolhida e vitrines (algumas quebradas ou com tábua
// pregada). Nos andares: frisos com perfil entre um andar e outro, janelas com moldura saliente e peitoril nos
// quatro lados (vidro com caixilho claro, cortina, persiana de enrolar, grade, venezianas, tábuas, luz acesa, TV),
// varandas com gradil vazado ou peitoril de concreto (vaso, varal, cadeira) e ar-condicionado com grade e suporte.
// Em cima: cornija com perfil, mureta, caixa-d'água azul, casa de máquinas, antena e parabólica. Um cano descendo.
// Desgaste: escorrido embaixo de peitoril e ar-condicionado, mancha de umidade descendo do friso, reboco descascado
// mostrando o tijolo, pichação baixa no térreo e a fiação pendurada na frente, com o relógio de luz e um rolo de fio.
// Casarão de telhado (Santa Teresa, Lapa): estilo colonial no lugar da loja moderna. Janelão de madeira com arco no
// térreo, porta-janela em arco com sacada de ferro trabalhado em cada vão de cima, pilastras entre os vãos, cimalha
// e telhado de capa-canal com oitão; sem porta de enrolar, vitrine, ar-condicionado nem caixa-d'água no telhado.
// Sobrado eclético (estilo 'sobrado', a Lapa): 2 ou 3 andares com a cara da Rua do Lavradio. Cunhal rusticado nos
// cantos, portas de enrolar fechadas e grafitadas no térreo, porta-janela de madeira em cada vão com sacada de ferro
// (arco no último andar, verga reta com cornija e mísulas nos outros), às vezes uma varanda corrida no primeiro
// andar, pilastras com capitel, cimalha e a platibanda de balaústre escondendo o telhado, com frontão e medalhão.
// Modernista anos 50 (estilo 'modernista', Copacabana): cantos arredondados, frisos retos, sem cornija; em cada
// andar da frente, ou janela em fita de canto a canto sobre uma faixa de pastilha (com ar-condicionado pendurado),
// ou varanda corrida com peitoril de pastilha e portas de vidro; cobogó na área de serviço das laterais e a laje
// do teto saindo como um beiral fino.
// Art déco da Urca (estilo 'deco', Pão de Açúcar): quinas redondas que sobem acima da platibanda, três frisos finos
// no lugar de cada moldura (as linhas de velocidade), platibanda lisa com o escalonado no meio da frente e aletas
// verticais coloridas, janela com travessas horizontais e uma pala em cima, óculo redondo nas laterais.
// Concreto aparente (estilo 'bruto', Corcovado, a Biovida): tudo em concreto de fôrma de tábua, vigas grossas entre
// os andares, na frente uma janela em fita estreita sob um brise de concreto, nas laterais rasgos verticais, porta de
// aço no térreo, placas de aviso pregadas e limo escorrendo; platibanda cheia, sem moldura nenhuma.
// Referência de forma: sobrados da Lapa e da Rua do Lavradio, prédios baixos de Copacabana (Wikimedia Commons).
// Chamada pelo m.predio (kitMapa.js) quando o mapa é criado com { detalhe: true }. Tudo é visual (sem colisão),
// menos as pilastras. O detalhe fino mora nas texturas (texturasPredio.js), divididas por todos os prédios; as
// malhas repetem poucos materiais para o otimizarMapa.js juntar quase tudo.
import * as THREE from 'three';
import { celula, janelaMats, JANELA, marcasMat, MARCA, gradilMat, balaustreMat, planoGradil, GRADIL, arMat, telhaMat, uvMundo, pastilhaMat, cobogoMat, planoCobogo, concretoMat, placaMat } from './texturasPredio.js';

const CACHE = new Map();
function mat(cor, o = {}) {
  const k = `${cor}|${JSON.stringify(o)}`;
  if (!CACHE.has(k)) CACHE.set(k, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.85, ...o }));
  return CACHE.get(k);
}
// textura de ripas (veneziana e lâmina da porta de enrolar), pequena e nítida
let RIPAS = null;
function ripas() {
  if (RIPAS) return RIPAS;
  const c = document.createElement('canvas'); c.width = 16; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 16, 32);
  for (let y = 0; y < 32; y += 4) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, y, 16, 1); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, y + 1, 16, 1); }
  RIPAS = new THREE.CanvasTexture(c);
  RIPAS.colorSpace = THREE.SRGBColorSpace;
  RIPAS.wrapS = RIPAS.wrapT = THREE.RepeatWrapping;
  RIPAS.magFilter = THREE.NearestFilter;
  return RIPAS;
}
// material de ripas com repetição própria (lâmina da porta de enrolar fechada, cunhal rusticado); em cache
const RIPADOS = new Map();
function ripado(cor, repY, o = {}) {
  const k = `${cor}|${repY}|${JSON.stringify(o)}`;
  if (!RIPADOS.has(k)) {
    const t = ripas().clone(); t.repeat.set(1, repY); t.needsUpdate = true;
    RIPADOS.set(k, new THREE.MeshStandardMaterial({ color: cor, map: t, roughness: 0.75, ...o }));
  }
  return RIPADOS.get(k);
}
// geometrias em cache: todos os prédios dividem as mesmas peças do mesmo tamanho
const GEO = new Map();
const guardada = (k, fazer) => { if (!GEO.has(k)) GEO.set(k, fazer()); return GEO.get(k); };
const plano = (w, h) => guardada(`p|${w.toFixed(2)}|${h.toFixed(2)}`, () => new THREE.PlaneGeometry(w, h));
// plano que mostra uma célula de atlas (janelas 4x2, marcas 4x2)
const planoCelula = (w, h, i, tipo = 'j') => guardada(`c${tipo}|${w.toFixed(2)}|${h.toFixed(2)}|${i}`, () => celula(new THREE.PlaneGeometry(w, h), i));
// meia-lua de vidro em cima da porta em arco (bandeira), na célula do atlas
const bandeira = (raio, i) => guardada(`b|${raio.toFixed(2)}|${i}`, () => {
  const geo = new THREE.CircleGeometry(raio, 10, 0, Math.PI), uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setY(k, (uv.getY(k) - 0.5) * 2);
  return celula(geo, i);
});
// perfis de moldura (saída da parede, altura) puxados ao longo da face: friso, faixa do térreo, cornija e cimalha
const PERFIS = {
  friso: [[0, 0], [0.07, 0], [0.07, 0.03], [0.045, 0.06], [0.045, 0.1], [0.08, 0.13], [0.08, 0.16], [0, 0.16]],
  faixa: [[0, 0], [0.06, 0], [0.06, 0.05], [0.1, 0.09], [0.1, 0.26], [0.13, 0.29], [0.13, 0.34], [0, 0.34]],
  cornija: [[0, 0], [0.04, 0], [0.04, 0.06], [0.08, 0.1], [0.1, 0.16], [0.11, 0.2], [0.19, 0.24], [0.22, 0.3], [0.22, 0.38], [0, 0.38]],
  cimalha: [[0, 0], [0.06, 0], [0.06, 0.08], [0.14, 0.12], [0.18, 0.2], [0.2, 0.26], [0.34, 0.3], [0.4, 0.38], [0.4, 0.46], [0, 0.46]],
};
// comprimento ao longo de x, perfil saindo para +z, base em y = 0
const perfil = (nome, comp) => guardada(`m|${nome}|${comp.toFixed(2)}`, () => {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(PERFIS[nome].map(([o, y]) => new THREE.Vector2(-o, y))), { depth: comp, bevelEnabled: false });
  geo.rotateY(Math.PI / 2);
  geo.translate(-comp / 2, 0, 0);
  return geo;
});
// moldura saliente em volta de um vão (reto ou em arco): base do vão em y = 0, saindo 0,1 m da parede
const contorno = (w, h, dy, arco) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, dy); s.lineTo(w / 2, dy);
  if (arco) { s.lineTo(w / 2, dy + h - w / 2); s.absarc(0, dy + h - w / 2, w / 2, 0, Math.PI, false); }
  else { s.lineTo(w / 2, dy + h); s.lineTo(-w / 2, dy + h); }
  s.lineTo(-w / 2, dy);
  return s;
};
const moldura = (w, h, e, arco = false) => guardada(`f|${w.toFixed(2)}|${h.toFixed(2)}|${e}|${arco}`, () => {
  const fora = contorno(w + 2 * e, h + 2 * e, -e, arco);
  fora.holes.push(contorno(w, h, 0, arco));
  return new THREE.ExtrudeGeometry(fora, { depth: 0.1, bevelEnabled: false, curveSegments: 8 });
});

// frontão do sobrado: base reta e o alto em arco abatido (2,6 m x 0,9 m), e o medalhão redondo no meio
const frontao = () => guardada('frontao', () => {
  const R = (1.3 * 1.3 + 0.55 * 0.55) / 1.1, cy = 0.9 - R, a0 = Math.atan2(0.35 - cy, 1.3);
  const s = new THREE.Shape();
  s.moveTo(-1.3, 0); s.lineTo(1.3, 0); s.lineTo(1.3, 0.35); s.absarc(0, cy, R, a0, Math.PI - a0, false); s.lineTo(-1.3, 0);
  return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 10 });
});
const medalhao = () => guardada('medalhao', () => new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16).rotateX(Math.PI / 2));
const aro = () => guardada('aro', () => new THREE.TorusGeometry(0.25, 0.035, 4, 16));
const touceira = () => guardada('touceira', () => new THREE.IcosahedronGeometry(0.2, 0));
const quina = (alt) => guardada(`quina|${alt.toFixed(2)}`, () => new THREE.CylinderGeometry(0.36, 0.36, alt, 16));   // canto arredondado
const planoPlaca = (w, i) => guardada(`placa|${w.toFixed(2)}|${i}`, () => celula(new THREE.PlaneGeometry(w, w / 2), i, 4, 1));
const oculoAro = () => guardada('oculoAro', () => new THREE.TorusGeometry(0.42, 0.07, 6, 20));
const oculoVidro = () => guardada('oculoVidro', () => new THREE.CircleGeometry(0.42, 20));
const ACENTOS_DECO = [0x3a8a9a, 0xc8786a, 0x4a6aa0, 0xd8a84a, 0x6a9a6a];   // cor das aletas do escalonado
const PASTILHAS = [0x3a7aa0, 0x4a9a8a, 0xc87a6a, 0xd8b84a, 0x8a8a92, 0x6a8ab8];   // cor da pastilha (azul, verde, salmão, amarelo, cinza, anil)

// sorteio repetível por prédio (o mesmo prédio sai igual se o mapa for montado de novo com a mesma semente)
function semente(n) { let s = Math.floor(Math.abs(n) * 1000) % 2147483646 + 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

const ACENTOS = [0x3a6a5a, 0x7a3a2a, 0x2a4a6a, 0xe2dccd, 0x6a5a3a, 0x8a2a3a];

// parede: o material das paredes do prédio (para o oitão do casarão sair igual)
// estilo: 'moderno' (o padrão), 'sobrado' (Lapa), 'modernista' (Copacabana), 'deco' (Urca, Pão de Açúcar) ou 'bruto'
// (concreto aparente, Corcovado); com telhado, é sempre o casarão
export function detalharPredio(m, { x, z, w, d, h, andares, alto, portas, cor, janelas = true, telhado = null, parede = null, estilo = 'moderno' }) {
  const colonial = telhado != null;
  const sobrado = !colonial && estilo === 'sobrado';
  const antigo = colonial || sobrado;
  const modernista = !colonial && estilo === 'modernista';
  const deco = !colonial && estilo === 'deco';
  const bruto = !colonial && estilo === 'bruto';
  const r = semente(x * 31.7 + z * 17.3 + w);
  const corParede = new THREE.Color(cor ?? 0xc9c1b4);
  const lum = corParede.r * 0.3 + corParede.g * 0.59 + corParede.b * 0.11;
  const friso = mat(sobrado ? 0xe6dcc6 : modernista || deco ? 0xece8de : bruto ? 0x8e8a82 : lum > 0.5 ? corParede.clone().multiplyScalar(0.72).getHex() : 0xe2dccd);   // o sobrado tem a moldura sempre creme
  const rodape = mat(corParede.clone().multiplyScalar(0.5).getHex());
  const moldDura = mat(0x2b2a28, { roughness: 0.6 });
  const vidro = mat(0x0b0e12, { roughness: 0.12, metalness: 0.55 });
  const quebrado = mat(0x3a4852, { roughness: 0.3, metalness: 0.4 });
  const tabua = mat(0x7a5a3c, { roughness: 1 });
  const ferro = mat(0x24262b, { metalness: 0.6, roughness: 0.5 });
  const concreto = mat(0x8e897f);
  const aco = mat(0x5e6268, { metalness: 0.6, roughness: 0.45 });
  const acesa = mat(0x2a2010, { emissive: 0xffb860, emissiveIntensity: 0.7 });
  const cabo = mat(0x141414, { roughness: 0.6 });
  const veneziana = new THREE.MeshStandardMaterial({ color: ACENTOS[Math.floor(r() * ACENTOS.length)], map: ripas(), roughness: 0.8 });
  const lamina = new THREE.MeshStandardMaterial({ color: 0x8a8e94, map: ripas(), metalness: 0.4, roughness: 0.6 });
  const JM = janelaMats(), marcas = marcasMat(), gradil = gradilMat();
  const conc = bruto ? concretoMat(cor ?? 0x9a968e) : null;
  const deConcreto = (b) => uvMundo(b, 1.5, 0);   // tábua de fôrma na escala certa, alinhada com a parede
  const H = alto * andares, topo = h + 0.3 + H;
  const yCoroa = topo;   // deco: onde a platibanda começa (sobre a laje do térreo, se não tem andar)

  // as quatro faces: normal para fora, direção ao longo (a mesma do m.predio: x no norte/sul, z no leste/oeste)
  const FACES = {
    s: { n: [0, 1], t: [1, 0], c: [x, z + d / 2], comp: w, giro: 0 },
    n: { n: [0, -1], t: [1, 0], c: [x, z - d / 2], comp: w, giro: Math.PI },
    l: { n: [1, 0], t: [0, 1], c: [x + w / 2, z], comp: d, giro: Math.PI / 2 },
    o: { n: [-1, 0], t: [0, 1], c: [x - w / 2, z], comp: d, giro: -Math.PI / 2 },
  };
  const ponto = (f, u, off) => [f.c[0] + f.t[0] * u + f.n[0] * off, f.c[1] + f.t[1] * u + f.n[1] * off];
  // caixa encostada na face: larg ao longo da face, alt, prof para fora; u ao longo, y, off = distância da face
  const peca = (f, larg, alt, prof, material, u, y, off) => {
    const [px, pz] = ponto(f, u, off);
    const b = m.bloco(larg, alt, prof, material, px, y, pz, false);
    b.rotation.y = f.giro;
    return b;
  };
  // geometria pronta virada para fora da face (perfil, moldura, plano); sombra só nas peças com volume
  const pecaGeo = (f, geo, material, u, y, off, sombra = true) => {
    const [px, pz] = ponto(f, u, off);
    const k = new THREE.Mesh(geo, material);
    k.position.set(px, y, pz);
    k.rotation.y = f.giro;
    k.castShadow = sombra;
    k.receiveShadow = true;
    m.scene.add(k);
    return k;
  };
  const vidroNa = (f, larg, alt, material, u, y, off) => pecaGeo(f, plano(larg, alt), material, u, y, off, false);
  // marca do atlas (escorrido, descascado, pichação) colada 1,2 cm fora da parede
  const marca = (f, i, larg, alt, u, y, off) => pecaGeo(f, planoCelula(larg, alt, i, 'm'), marcas, u, y, off + 0.012, false);
  const solta = (geo, material, f, u, y, off) => {
    const [px, pz] = ponto(f, u, off);
    const k = new THREE.Mesh(geo, material);
    k.position.set(px, y, pz);
    k.castShadow = k.receiveShadow = true;
    m.scene.add(k);
    return k;
  };
  const vaos = (id) => portas.filter((p) => p.lado === id)
    .map((p) => [p.pos * FACES[id].comp - p.larg / 2, p.pos * FACES[id].comp + p.larg / 2]).sort((a, b) => a[0] - b[0]);
  const trechos = (id) => {
    const L = FACES[id].comp, out = [];
    let ini = -L / 2;
    for (const [a, b] of vaos(id)) { if (a - ini > 0.05) out.push([(ini + a) / 2, a - ini]); ini = b; }
    if (L / 2 - ini > 0.05) out.push([(ini + L / 2) / 2, L / 2 - ini]);
    return out;
  };
  const tabuas = (f, u, y, larg, alt, off) => {
    for (let k = 0; k < 3; k++) {
      const t = peca(f, larg + 0.2, 0.16, 0.04, tabua, u + (r() - 0.5) * 0.1, y - alt * 0.3 + k * alt * 0.3, off);
      t.rotation.z = (r() - 0.5) * 0.35;
    }
  };
  // vidro de janela: célula do atlas (o caixilho, a cortina e a persiana estão desenhados nela)
  const vidroJanela = (f, larg, alt, u, y, off, { colonial: col = false, chance = 1 } = {}) => {
    const t = r();
    let i, material = JM.normal;
    if (col) { i = JANELA.madeira; if (t < 0.22 * chance) material = JM.acesa; }
    else if (t < 0.13 * chance) { i = [JANELA.cortina, JANELA.aberta, JANELA.grade, JANELA.vidro][Math.floor(r() * 4)]; material = JM.acesa; }
    else if (t < 0.18 * chance) { i = JANELA.cortina; material = JM.tv; }
    else if (t < 0.28) i = JANELA.quebrada;
    else i = [JANELA.vidro, JANELA.vidro, JANELA.cortina, JANELA.aberta, JANELA.persiana, JANELA.persiana, JANELA.fechada, JANELA.grade][Math.floor(r() * 8)];
    return pecaGeo(f, planoCelula(larg, alt, i), material, u, y, off, false);
  };

  // --- térreo ------------------------------------------------------------------------------------
  const E = 0.175;   // a face de fora da parede do térreo
  const cunhal = sobrado ? ripado(0xe6dcc6, Math.round((topo + 0.25) / 1.2) / 2) : bruto ? conc : friso;   // no sobrado, rusticado (sulco a cada 30 cm)
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => {
    const p = m.solida(0.5, topo + 0.25, 0.5, cunhal, x + sx * (w / 2 + 0.08), z + sz * (d / 2 + 0.08));
    if (bruto) deConcreto(p);
    if (!modernista && !deco) return;
    p.visible = false;   // no modernista e no deco a quina é redonda: a caixa fica só para a colisão e o tiro
    const qa = deco ? yCoroa + 1.25 : topo + 0.25;   // no deco ela passa da platibanda
    const q = new THREE.Mesh(quina(qa), friso);
    q.position.set(p.position.x, qa / 2, p.position.z);
    q.castShadow = q.receiveShadow = true;
    m.scene.add(q);
  });
  const pastilha = pastilhaMat(PASTILHAS[Math.floor(r() * PASTILHAS.length)]);
  const emPastilha = (b) => uvMundo(b, 0.25, 0, 0.5);   // só nas peças da frente (sem giro)
  // deco: três frisos finos e retos, um sobre o outro (as linhas de velocidade)
  const linhas = (f, y, off, comp = f.comp + 0.46) => { for (let k = 0; k < 3; k++) peca(f, comp, 0.07, 0.06, friso, 0, y + k * 0.15, off + 0.03); };
  let pichacoes = 0;
  for (const [id, f] of Object.entries(FACES)) {
    for (const [u, l] of trechos(id)) {
      peca(f, l, 0.42, 0.08, rodape, u, 0.21, E + 0.04);
      if (l > 1.1 && r() < 0.35) { const ml = Math.min(l - 0.3, 0.7 + r() * 0.8), ma = 0.4 + r() * 0.3; marca(f, MARCA.descascado + (r() < 0.5 ? 1 : 0), ml, ma, u + (r() - 0.5) * (l - ml) * 0.8, 0.43 + ma / 2, E); }   // reboco caído no pé
      const livre = id !== 's' || l < 1.9;   // na frente, os trechos largos têm vitrine
      if (livre && l > 1.3 && pichacoes < 3 && r() < 0.5) {
        const pl = Math.min(l - 0.4, 1.3 + r() * 0.9);
        marca(f, MARCA.pichacao + Math.floor(r() * 4), pl, pl * 0.5, u + (r() - 0.5) * (l - pl) * 0.6, 1.15 + r() * 0.45, E);
        pichacoes++;
      }
    }
    if (modernista) peca(f, f.comp + 0.46, 0.3, 0.1, friso, 0, 2.78, E + 0.05);   // faixa reta
    else if (deco) linhas(f, 2.62, E);
    else if (bruto) deConcreto(peca(f, f.comp + 0.46, 0.5, 0.22, conc, 0, 2.86, E + 0.11));   // viga
    if (bruto) for (const [u, l] of trechos(id)) if (id !== 's' && l > 1.6 && r() < 0.45) placa(f, u + (r() - 0.5) * (l - 1.2) * 0.6, 1.75, E);
    else pecaGeo(f, perfil('faixa', f.comp + 0.46), friso, 0, 2.61, E);   // faixa moldurada sobre as portas
    for (const [a, b] of vaos(id)) {
      const u = (a + b) / 2, l = b - a;
      [a - 0.07, b + 0.07].forEach((uu) => peca(f, 0.14, 2.6, 0.12, friso, uu, 1.3, E + 0.06));   // batentes
      if (colonial) { peca(f, l + 0.42, 0.18, 0.14, friso, u, 2.68, E + 0.07); peca(f, 0.2, 0.26, 0.16, friso, u, 2.68, E + 0.08); }   // verga e a pedra de fecho
      else if (id === 's' || r() < 0.5) {
        peca(f, l + 0.24, 0.3, 0.26, ferro, u, 2.45, E + 0.13);   // rolo da porta de enrolar
        const lam = peca(f, l, 0.24, 0.03, lamina, u, 2.18, E + 0.03);   // a ponta da lâmina, bem acima da cabeça
        lam.castShadow = false;
      }
    }
  }
  // vitrines nos trechos de parede da frente (no casarão, janelão de madeira em arco)
  for (const [u, l] of trechos('s')) {
    if (colonial) { if (l >= 1.6) janelao(FACES.s, u, Math.min(1.3, l - 0.6)); continue; }
    if (sobrado) { portasFechadas(FACES.s, u, l); continue; }
    if (bruto) { portaAco(FACES.s, u, l); continue; }
    if (l < 1.9) continue;
    const f = FACES.s, vl = l - 0.8, vy = 1.45, va = 1.5;
    peca(f, vl + 0.16, 0.1, 0.1, moldDura, u, vy + va / 2 + 0.05, E + 0.04);
    peca(f, vl + 0.24, 0.12, 0.2, friso, u, vy - va / 2 - 0.06, E + 0.09);
    [-1, 1].forEach((sx) => peca(f, 0.08, va, 0.1, moldDura, u + sx * (vl / 2 + 0.04), vy, E + 0.04));
    const e = r();
    vidroNa(f, vl, va, e < 0.25 ? quebrado : vidro, u, vy, E + 0.012);
    if (e >= 0.25 && e < 0.5) tabuas(f, u, vy, vl, va, E + 0.05);
    else if (vl > 2.2) peca(f, 0.06, va, 0.06, moldDura, u, vy, E + 0.04);
  }
  if (deco) for (const id of ['l', 'o', 'n']) for (const [u, l] of trechos(id)) if (l > 2.4 && r() < 0.6) oculo(FACES[id], u, 1.75, E);
  fiacao();
  if (deco && andares === 0) coroaDeco(E + 0.03);

  // --- andares ------------------------------------------------------------------------------------
  if (andares > 0) {
    const base = h + 0.3, F = 0.15;   // F: a face de fora do bloco dos andares
    for (let a = 1; a < andares; a++) for (const f of Object.values(FACES)) {
      if (modernista) peca(f, f.comp + 0.46, 0.14, 0.07, friso, 0, base + a * alto, F + 0.035);   // a laje aparecendo, reta
      else if (deco) linhas(f, base + a * alto - 0.15, F);
      else if (bruto) deConcreto(peca(f, f.comp + 0.46, 0.4, 0.16, conc, 0, base + a * alto, F + 0.08));   // viga do piso
      else pecaGeo(f, perfil('friso', f.comp + 0.46), friso, 0, base + a * alto - 0.08, F);
    }
    const fita = r() < 0.5;   // modernista: janela em fita ou varanda corrida, igual em todos os andares
    const grade = r() < 0.5;
    const comVaranda = r() < 0.6 ? (r() < 0.5 ? 0 : 1) : -1;   // colunas pares, ímpares ou nenhuma com varanda
    const corrida = sobrado && r() < 0.5;   // sobrado: varanda corrida no primeiro andar, de canto a canto
    if (corrida) balcao(FACES.s, 0, base, w - 0.5, 0.55, Math.max(2, Math.floor(w / 2.6)) + 1);
    if (janelas) for (const [id, f] of Object.entries(FACES)) {
      const frente = id === 's';
      const n = frente ? Math.max(2, Math.floor(f.comp / 2.6)) : Math.max(1, Math.floor(f.comp / 3.4));
      if (frente && modernista) { for (let a = 0; a < andares; a++) andarModernista(f, base + a * alto, fita); continue; }
      if (modernista && r() < 0.7) cobogo(f, n, base, H);
      if (bruto) { for (let a = 0; a < andares; a++) frente ? fitaBruta(f, base + a * alto) : rasgos(f, n, base + a * alto); continue; }
      for (let a = 0; a < andares; a++) for (let i = 0; i < n; i++) {
        const u = -f.comp / 2 + (i + 0.5) * (f.comp / n), y0 = base + a * alto;
        if (frente && colonial) sacada(f, u, y0);
        else if (frente && sobrado) vaoSobrado(f, u, y0, a, a === 0 && corrida);
        else if (frente && deco) janelaDeco(f, u, y0 + alto * 0.52);
        else if (deco && r() < 0.45) oculo(f, u, y0 + alto * 0.55, F);
        else if (frente && comVaranda >= 0 && i % 2 === comVaranda && r() > 0.1) varanda(f, u, y0, grade);
        else janela(f, u, y0 + alto * 0.52, frente ? 1.2 : 0.95, frente ? 1.45 : 1.15, frente);
      }
      // entre as janelas: pilastra (casarão), mancha de umidade descendo do friso e reboco descascado
      const vao = f.comp / n - (frente ? 1.5 : 1.15);
      for (let a = 0; a < andares; a++) for (let i = 0; i <= n; i++) {
        const u = -f.comp / 2 + (i * f.comp) / n, y0 = base + a * alto, borda = i === 0 || i === n;
        const uu = borda ? u - Math.sign(u) * 0.5 : u, larg = borda ? 0.6 : Math.min(1.1, vao);
        if (frente && antigo && !borda) {
          peca(f, 0.26, alto - 0.1, 0.07, friso, u, y0 + alto / 2, F + 0.035);
          if (sobrado) peca(f, 0.38, 0.14, 0.13, friso, u, y0 + alto - 0.17, F + 0.065);   // capitel
        }
        if (larg < 0.35) continue;
        if (r() < 0.3) { const ma = 1.4 + r() * 1.0; marca(f, MARCA.umidade, larg * 0.9, ma, uu, y0 + alto - 0.1 - ma / 2, F); }
        else if (r() < (antigo ? 0.32 : 0.16)) { const ml = larg * (0.6 + r() * 0.4), ma = 0.45 + r() * 0.45; marca(f, MARCA.descascado + (r() < 0.5 ? 1 : 0), ml, ma, uu, y0 + 0.5 + r() * (alto - 1.4), F); }
      }
    }
    // telhado: mureta, caixa-d'água, casa de máquinas, antena, parabólica (o casarão tem telhado de barro e cimalha)
    const yr = topo + 0.25;
    if (colonial) {
      for (const f of Object.values(FACES)) pecaGeo(f, perfil('cimalha', f.comp + 1.1), friso, 0, topo - 0.4, F);
      telhadoCasarao(yr);
      return;
    }
    if (sobrado) {
      for (const f of Object.values(FACES)) pecaGeo(f, perfil('cimalha', f.comp + 1.1), friso, 0, topo - 0.4, F);
      platibanda(yr);
      return;
    }
    if (deco) coroaDeco(0.31);   // rente à borda da laje de cima, que fica escondida atrás
    else if (bruto) for (const f of Object.values(FACES)) {   // platibanda cheia de concreto, escondendo a borda da laje
      deConcreto(peca(f, f.comp + 0.6, 1.15, 0.2, conc, 0, topo + 0.575, 0.2));
      if (r() < 0.6) { const ma = 1.2 + r() * 1.2; marca(f, MARCA.umidade, 1 + r() * 1.5, ma, (r() - 0.5) * f.comp * 0.7, topo - ma / 2 + 0.1, 0.15); }
    }
    else for (const f of Object.values(FACES)) {
      if (modernista) peca(f, f.comp + 1.0, 0.2, 0.5, friso, 0, topo - 0.05, F + 0.25);   // laje do teto saindo como beiral
      else pecaGeo(f, perfil('cornija', f.comp + 0.76), friso, 0, topo - 0.38, F);
      peca(f, f.comp + 0.6, 0.55, 0.14, friso, 0, yr + 0.27, 0.23);
    }
    if (r() < 0.85) {
      const cx = x + w * 0.22, cz = z - d * 0.18;
      m.bloco(1.5, 0.3, 1.5, concreto, cx, yr + 0.15, cz, false);
      const caixa = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 1.05, 16), mat(0x2a5f9a, { roughness: 0.5 }));
      caixa.position.set(cx, yr + 0.82, cz);
      const tampa = new THREE.Mesh(new THREE.CylinderGeometry(0.67, 0.67, 0.1, 16), mat(0x3a72ae, { roughness: 0.5 }));
      tampa.position.set(cx, yr + 1.38, cz);
      [caixa, tampa].forEach((k) => { k.castShadow = true; m.scene.add(k); });
    }
    if (w > 7 && r() < 0.7) {
      const cx = x - w * 0.25, cz = z - d * 0.15;
      m.bloco(2.2, 2.2, 2.2, friso, cx, yr + 1.1, cz, false);
      m.bloco(0.8, 1.7, 0.05, moldDura, cx, yr + 0.85, cz + 1.12, false);
    }
    if (r() < 0.6) {
      const ax = x + w * 0.36, az = z + d * 0.22;
      m.bloco(0.05, 3.2, 0.05, ferro, ax, yr + 1.6, az, false);
      [2.4, 2.9, 3.3].forEach((y, k) => m.bloco(1.2 - k * 0.3, 0.03, 0.03, ferro, ax, yr + y, az, false));
    }
    if (r() < 0.45) {
      const prato = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.32), mat(0xd8d8d0, { side: THREE.DoubleSide, roughness: 0.6 }));
      prato.position.set(x - w * 0.34, yr + 0.9, z + d * 0.28);
      prato.rotation.x = -1.1;
      prato.castShadow = true;
      m.scene.add(prato);
      m.bloco(0.06, 0.8, 0.06, ferro, x - w * 0.34, yr + 0.4, z + d * 0.28, false);
    }
    // cano descendo pela lateral
    const cano = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, topo, 8), mat(0x5a5650, { roughness: 0.7 }));
    cano.position.set(x + w / 2 + 0.24, topo / 2, z + d / 2 - 0.9);
    m.scene.add(cano);
  }

  // concreto: janela em fita estreita de canto a canto, sob um brise grosso, com montante de ferro a cada 1,1 m
  function fitaBruta(f, y0) {
    const F = 0.15, U = f.comp - 1.2, yc = y0 + 1.9, ja = 0.8, k = Math.max(2, Math.round(U / 1.1)), cw = U / k;
    deConcreto(peca(f, U + 0.4, 0.16, 0.6, conc, 0, yc + ja / 2 + 0.08, F + 0.3));      // brise
    deConcreto(peca(f, U + 0.1, 0.1, 0.26, conc, 0, yc - ja / 2 - 0.05, F + 0.13));     // peitoril
    [-1, 1].forEach((sx) => deConcreto(peca(f, 0.18, ja, 0.28, conc, sx * (U / 2 + 0.09), yc, F + 0.14)));
    for (let i = 0; i < k; i++) {
      const u = -U / 2 + (i + 0.5) * cw, t = r();
      vidroNa(f, cw, ja, t < 0.18 ? quebrado : t < 0.24 ? acesa : vidro, u, yc, F + 0.012);
      if (t > 0.9) tabuas(f, u, yc, cw - 0.2, ja, F + 0.05);
      if (i > 0) peca(f, 0.05, ja, 0.05, ferro, -U / 2 + i * cw, yc, F + 0.04);
      if (r() < 0.35) { const ma = 0.8 + r() * 1.2; marca(f, MARCA.escorrido, cw * 0.7, ma, u, yc - ja / 2 - 0.1 - ma / 2, F); }   // limo do peitoril
    }
    if (r() < 0.5) marca(f, MARCA.umidade, Math.min(U, 2.4), 1.2, (r() - 0.5) * U * 0.6, y0 + 0.75, F);
  }

  // concreto: rasgos verticais estreitos nas laterais (às vezes a parede fica cega) e uma placa aqui e ali
  function rasgos(f, n, y0) {
    const F = 0.15;
    for (let i = 0; i < n + 1; i++) {
      const u = -f.comp / 2 + (i + 0.5) * (f.comp / (n + 1));
      if (r() < 0.3) { if (r() < 0.3) placa(f, u, y0 + 1.6, F); continue; }
      const t = r();
      vidroNa(f, 0.32, 1.7, t < 0.15 ? quebrado : t < 0.2 ? acesa : vidro, u, y0 + 1.55, F + 0.012);
      [-1, 1].forEach((sx) => deConcreto(peca(f, 0.12, 1.7, 0.2, conc, u + sx * 0.22, y0 + 1.55, F + 0.1)));
      deConcreto(peca(f, 0.56, 0.12, 0.24, conc, u, y0 + 2.46, F + 0.12));
      if (r() < 0.5) { const ma = 0.9 + r(); marca(f, MARCA.escorrido, 0.4, ma, u, y0 + 0.68 - ma / 2, F); }
    }
  }

  // porta de aço cega num trecho de parede da frente, com a placa ao lado
  function portaAco(f, u, l) {
    if (l < 1.4) return;
    const pl = Math.min(1.5, l - 0.5), pu = u - (l - pl) * 0.2;
    peca(f, pl + 0.2, 2.3, 0.08, conc, pu, 1.15, E + 0.04);   // marco
    peca(f, pl, 2.15, 0.06, aco, pu, 1.1, E + 0.08);
    [0.45, 1.1, 1.75].forEach((y) => peca(f, pl - 0.1, 0.04, 0.03, ferro, pu, y, E + 0.12));   // reforços
    peca(f, 0.08, 0.22, 0.08, ferro, pu + pl / 2 - 0.2, 1.05, E + 0.13);                      // trinco
    if (l - pl > 1) placa(f, pu + pl / 2 + 0.5 + (l - pl - 1) / 2, 1.7, E);
    else placa(f, pu, 2.0, E + 0.06, 0.6);
  }

  function placa(f, u, y, off, larg = 0.7) {
    pecaGeo(f, planoPlaca(larg, Math.floor(r() * 4)), placaMat(), u, y, off + 0.02, false);
  }

  // platibanda do deco, da cor da parede: lisa, com os três frisos; na frente, o escalonado no meio com as aletas.
  // Fo: a face de fora da platibanda
  function coroaDeco(Fo) {
    const y = yCoroa, alt = 0.95, pared = parede ?? mat(corParede.getHex()), F = Fo - 0.03;
    for (const f of Object.values(FACES)) {
      uvMundo(peca(f, f.comp + 2 * Fo, alt, 0.16, pared, 0, y + alt / 2, Fo - 0.08), alto, 0);
      linhas(f, y + 0.18, F, f.comp + 2 * Fo + 0.04);
      peca(f, f.comp + 2 * Fo + 0.06, 0.08, 0.24, friso, 0, y + alt + 0.04, Fo - 0.08);   // capa
    }
    const f = FACES.s;
    if (f.comp < 6) return;
    const cw = Math.min(4.6, f.comp * 0.42), acento = mat(ACENTOS_DECO[Math.floor(r() * ACENTOS_DECO.length)]);
    let yy = y + alt;
    for (const [l, a] of [[cw, 0.55], [cw * 0.68, 0.45], [cw * 0.36, 0.4]]) {
      uvMundo(peca(f, l, a, 0.34, pared, 0, yy + a / 2, F + 0.03), alto, 0);
      peca(f, l + 0.1, 0.07, 0.38, friso, 0, yy + a + 0.035, F + 0.03);
      yy += a + 0.07;
    }
    for (const k of [-1, 0, 1]) peca(f, 0.12, yy - y - 0.25, 0.12, acento, k * cw * 0.17, (y + 0.15 + yy - 0.1) / 2, F + 0.26);   // aletas
    [-1, 1].forEach((sx) => peca(f, 0.1, 0.55, 0.1, acento, sx * (cw / 2 - 0.25), y + alt + 0.28, F + 0.25));
  }

  // janela deco: moldura lisa, duas travessas horizontais no vidro e uma pala fina em cima
  function janelaDeco(f, u, yc) {
    const F = 0.15, jw = 1.4, jh = 1.45, vw = jw - 0.16, vh = jh - 0.16;
    pecaGeo(f, moldura(vw, vh, 0.08), friso, u, yc - vh / 2, F);
    vidroJanela(f, vw, vh, u, yc, F + 0.03);
    [-1, 1].forEach((k) => peca(f, vw, 0.04, 0.04, friso, u, yc + k * vh / 6, F + 0.06));
    peca(f, jw + 0.5, 0.07, 0.4, friso, u, yc + jh / 2 + 0.2, F + 0.2);   // pala
    peca(f, jw + 0.2, 0.08, 0.16, friso, u, yc - jh / 2 - 0.04, F + 0.08);   // peitoril
    if (r() < 0.25) arCondicionado(f, u + 0.1, yc - jh / 2 - 0.42, F);
    else if (r() < 0.45) { const ma = 0.8 + r() * 0.7; marca(f, MARCA.escorrido, jw * 0.8, ma, u, yc - jh / 2 - 0.08 - ma / 2, F); }
  }

  // óculo: janela redonda de vidro com aro saliente
  function oculo(f, u, yc, F) {
    pecaGeo(f, oculoVidro(), r() < 0.2 ? quebrado : vidro, u, yc, F + 0.012, false);
    pecaGeo(f, oculoAro(), friso, u, yc, F + 0.03);
  }

  // andar da frente do modernista: janela em fita sobre a faixa de pastilha, ou varanda corrida
  function andarModernista(f, y0, fita) {
    const F = 0.15, L = f.comp, U = L - 0.8;
    if (fita) {
      emPastilha(peca(f, L + 0.1, 0.95, 0.03, pastilha, 0, y0 + 0.475, F + 0.015));
      const k = Math.max(2, Math.round(U / 1.3)), cw = U / k, yc = y0 + 1.7;
      pecaGeo(f, moldura(U, 1.5, 0.07), friso, 0, y0 + 0.95, F);
      for (let i = 0; i < k; i++) {
        const u = -U / 2 + (i + 0.5) * cw;
        vidroJanela(f, cw, 1.5, u, yc, F + 0.03);
        if (i > 0) peca(f, 0.06, 1.5, 0.05, friso, -U / 2 + i * cw, yc, F + 0.06);   // montante entre um apartamento e outro
        if (r() < 0.3) arCondicionado(f, u + (r() - 0.5) * 0.3, y0 + 0.5, F + 0.03);
        else if (r() < 0.35) marca(f, MARCA.escorrido, cw * 0.6, 0.85, u, y0 + 0.5, F + 0.03);
      }
      peca(f, U + 0.14, 0.06, 0.14, friso, 0, y0 + 0.92, F + 0.07);   // peitoril contínuo
      return;
    }
    const prof = 1.0, k = Math.max(2, Math.round(U / 1.2)), cw = U / k;
    pecaGeo(f, moldura(U, 2.0, 0.06), friso, 0, y0 + 0.12, F);
    for (let i = 0; i < k; i++) {
      const u = -U / 2 + (i + 0.5) * cw;
      vidroJanela(f, cw, 2.0, u, y0 + 1.12, F + 0.03, { chance: 1.4 });
      if (i > 0) peca(f, 0.06, 2.0, 0.05, friso, -U / 2 + i * cw, y0 + 1.12, F + 0.06);
    }
    peca(f, U + 0.3, 0.14, prof, friso, 0, y0 + 0.07, F + prof / 2);                     // laje da varanda
    emPastilha(peca(f, U + 0.3, 1.0, 0.08, pastilha, 0, y0 + 0.57, F + prof - 0.04));    // peitoril de pastilha
    peca(f, U + 0.36, 0.06, 0.14, friso, 0, y0 + 1.1, F + prof - 0.04);                   // capa do peitoril
    [-1, 1].forEach((sx) => peca(f, 0.08, 1.0, prof, friso, sx * (U / 2 + 0.11), y0 + 0.57, F + prof / 2));
    if (r() < 0.5) marca(f, MARCA.umidade, Math.min(U, 2), 1.0, (r() - 0.5) * U * 0.6, y0 - 0.55, F);   // a laje pinga
    if (r() < 0.5) {   // vaso de planta num canto
      const u = (r() < 0.5 ? -1 : 1) * (U / 2 - 0.35);
      solta(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 10), mat(0x8a4a2a), f, u, y0 + 0.29, F + prof - 0.3);
      solta(touceira(), mat(0x3a6a2e, { flatShading: true }), f, u, y0 + 0.6, F + prof - 0.3).scale.set(1.4, 1.8, 1.4);
    }
  }

  // cobogó da área de serviço numa lateral, entre a última janela e a quina, com o fundo escuro atrás
  function cobogo(f, n, base, H) {
    const F = 0.15, borda = -f.comp / 2 + (n - 0.5) * (f.comp / n) + 0.58, livre = f.comp / 2 - 0.32 - borda;
    if (livre < 0.6) return;
    const larg = Math.min(1.2, livre), u = borda + larg / 2, alt = H - 0.3;
    peca(f, larg, alt, 0.02, mat(0x16181c), u, base + alt / 2, F + 0.01);
    pecaGeo(f, planoCobogo(larg, alt), cobogoMat(0xece8de), u, base + alt / 2, F + 0.07, false);
    [-1, 1].forEach((sx) => peca(f, 0.06, alt, 0.1, friso, u + sx * (larg / 2 + 0.03), base + alt / 2, F + 0.05));
  }

  // portas de enrolar abaixadas nos trechos de parede da frente do sobrado (a loja fechou), grafitadas
  function portasFechadas(f, u, l) {
    if (l < 1.3) return;
    const k = l > 3.6 ? 2 : 1, pw = Math.min(2.4, (l - 0.5) / k - 0.2);
    const lam = ripado([0x8a8e94, 0x4a6a5a, 0x4a5a7a, 0x8a6a4a][Math.floor(r() * 4)], 8, { metalness: 0.4, roughness: 0.6 });
    for (let j = 0; j < k; j++) {
      const uu = u + (k === 2 ? (j - 0.5) * (l / 2) : 0);
      peca(f, pw, 2.3, 0.04, lam, uu, 1.17, E + 0.02);
      peca(f, pw + 0.2, 0.28, 0.24, ferro, uu, 2.46, E + 0.12);   // rolo
      [-1, 1].forEach((sx) => peca(f, 0.05, 2.3, 0.07, ferro, uu + sx * (pw / 2 + 0.025), 1.17, E + 0.035));   // guias
      peca(f, 0.16, 0.05, 0.05, ferro, uu, 0.12, E + 0.06);   // puxador do cadeado
      if (r() < 0.85) marca(f, MARCA.pichacao + Math.floor(r() * 4), pw * 0.9, pw * 0.45, uu + (r() - 0.5) * 0.2, 0.8 + r() * 0.7, E + 0.045);
    }
  }

  // vão do sobrado: porta-janela de madeira com venezianas, moldura em arco no último andar e reta com cornija e
  // mísulas nos outros; sacada própria, a não ser que o andar tenha a varanda corrida
  function vaoSobrado(f, u, y0, a, semBalcao) {
    const F = 0.15, vw = 0.9, vh = 2.05, vb = y0 + 0.08, arco = a === andares - 1;
    pecaGeo(f, moldura(vw, vh, 0.09, arco), friso, u, vb, F);
    if (arco) {
      vidroJanela(f, vw, vh - vw / 2, u, vb + (vh - vw / 2) / 2, F + 0.03, { colonial: true });
      pecaGeo(f, bandeira(vw / 2, JANELA.vidro), JM.normal, u, vb + vh - vw / 2, F + 0.03, false);
      peca(f, 0.16, 0.22, 0.13, friso, u, vb + vh + 0.05, F + 0.065);   // pedra de fecho
    } else {
      vidroJanela(f, vw, vh, u, vb + vh / 2, F + 0.03, { colonial: true });
      pecaGeo(f, perfil('friso', vw + 0.56), friso, u, vb + vh + 0.09, F);   // cornija sobre a verga
      [-1, 1].forEach((sx) => peca(f, 0.1, 0.24, 0.13, friso, u + sx * (vw / 2 + 0.17), vb + vh - 0.03, F + 0.065));   // mísulas
    }
    if (r() < 0.7) [-1, 1].forEach((sx) => peca(f, 0.46, arco ? 1.6 : 1.96, 0.04, veneziana, u + sx * 0.76, vb + (arco ? 0.8 : 0.98), F + 0.05));
    if (!semBalcao) balcao(f, u, y0, 1.3, 0.42, 2);
  }

  // balcão de ferro trabalhado sobre mãos-francesas (sacada de um vão ou varanda corrida)
  function balcao(f, u, y0, sw, prof, nConsoles) {
    const F = 0.15;
    peca(f, sw, 0.1, prof, concreto, u, y0 + 0.05, F + prof / 2);
    for (let k = 0; k < nConsoles; k++) peca(f, 0.1, 0.22, prof * 0.7, friso, u - sw / 2 + 0.15 + (k * (sw - 0.3)) / Math.max(1, nConsoles - 1), y0 - 0.12, F + prof * 0.35);
    peca(f, sw, 0.04, 0.05, ferro, u, y0 + 0.97, F + prof - 0.02);
    pecaGeo(f, planoGradil(sw, 0.86, GRADIL.colonial), gradil, u, y0 + 0.53, F + prof - 0.02, false);
    [-1, 1].forEach((sx) => {
      const lado = pecaGeo(f, planoGradil(prof, 0.86, GRADIL.colonial), gradil, u + sx * (sw / 2 - 0.02), y0 + 0.53, F + prof / 2, false);
      lado.rotation.y = f.giro + Math.PI / 2;
      peca(f, 0.04, 0.04, prof, ferro, u + sx * (sw / 2 - 0.02), y0 + 0.97, F + prof / 2);
    });
    if (r() < 0.3) solta(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 10), mat(0x8a4a2a), f, u + sw / 2 - 0.25, y0 + 0.22, F + prof - 0.18);
    if (r() < 0.4) marca(f, MARCA.umidade, Math.min(sw, 1.4) * 0.85, 1.1 + r() * 0.6, u, y0 - 0.25 - 0.6, F);
  }

  // platibanda do sobrado: na frente, balaústre entre pedestais com o frontão e o medalhão no meio; nos outros
  // lados, mureta cheia (o telhado fica escondido). Uma touceira de mato nascendo na cimalha.
  function platibanda(yr) {
    const F = 0.15, f = FACES.s, n = Math.max(2, Math.floor(f.comp / 2.6)), L = f.comp + 0.3;
    peca(f, L, 0.14, 0.3, friso, 0, yr + 0.07, F + 0.12);                                  // base
    pecaGeo(f, planoGradil(L, 0.66, GRADIL.balaustre), balaustreMat(0xe6dcc6), 0, yr + 0.47, F + 0.12, false);
    peca(f, L + 0.1, 0.14, 0.34, friso, 0, yr + 0.87, F + 0.12);                          // corrimão de massa
    for (let i = 0; i <= n; i++) {
      const u = Math.max(-L / 2 + 0.2, Math.min(L / 2 - 0.2, -f.comp / 2 + (i * f.comp) / n));
      peca(f, 0.36, 1.06, 0.38, friso, u, yr + 0.53, F + 0.12);                          // pedestal
      peca(f, 0.44, 0.08, 0.46, friso, u, yr + 1.1, F + 0.12);
    }
    if (f.comp >= 7) {
      pecaGeo(f, frontao(), friso, 0, yr + 0.94, F + 0.05);
      pecaGeo(f, medalhao(), mat(new THREE.Color(cor).multiplyScalar(0.9).getHex()), 0, yr + 1.38, F + 0.22);
      pecaGeo(f, aro(), friso, 0, yr + 1.38, F + 0.23);
    }
    for (const id of ['n', 'l', 'o']) { const g = FACES[id]; peca(g, g.comp + 0.3, 0.92, 0.18, friso, 0, yr + 0.46, F + 0.09); }
    for (let k = 0; k < 3; k++) if (r() < 0.55) {
      const g = Object.values(FACES)[Math.floor(r() * 4)];
      const t = solta(touceira(), mat(0x3a6a2e, { flatShading: true }), g, (r() - 0.5) * g.comp * 0.8, topo + 0.02, F + 0.3);
      t.scale.set(1 + r() * 0.6, 0.7 + r() * 0.5, 1);
    }
  }

  function janela(f, u, yc, jw, jh, frente) {
    const F = 0.15, vw = jw - 0.16, vh = jh - 0.16;
    pecaGeo(f, moldura(vw, vh, 0.08), friso, u, yc - vh / 2, F);   // moldura saliente: o vidro fica 7 cm para dentro
    vidroJanela(f, vw, vh, u, yc, F + 0.03);
    peca(f, jw + 0.24, 0.08, 0.22, friso, u, yc - jh / 2 - 0.04, F + 0.11);   // peitoril
    const q = r();
    if (q < 0.16) tabuas(f, u, yc, jw - 0.2, jh, F + 0.12);
    else if (q < 0.34) [-1, 1].forEach((sx) => peca(f, jw * 0.48, jh, 0.04, veneziana, u + sx * (jw * 0.74 + 0.02), yc, F + 0.05));   // venezianas abertas
    else if (q < 0.4) peca(f, jw - 0.1, jh - 0.1, 0.04, veneziana, u, yc, F + 0.1);   // fechada
    const ar = frente && !colonial && q >= 0.16 && r() < 0.35;
    if (ar) arCondicionado(f, u + 0.1, yc - jh / 2 - 0.42, F);
    else if (r() < 0.5) { const ma = 0.9 + r() * 0.8; marca(f, MARCA.escorrido, jw * 0.85, ma, u + (r() - 0.5) * 0.2, yc - jh / 2 - 0.08 - ma / 2, F); }   // escorrido do peitoril
  }

  // ar-condicionado de janela: caixa, frente com aleta e grade, mão-francesa embaixo e o escorrido da água
  function arCondicionado(f, u, y, F) {
    peca(f, 0.75, 0.45, 0.4, mat(0xc8c4b8, { metalness: 0.3, roughness: 0.6 }), u, y, F + 0.2);
    pecaGeo(f, plano(0.73, 0.43), arMat(), u, y, F + 0.402, false);
    [-0.28, 0.28].forEach((du) => {
      peca(f, 0.04, 0.04, 0.42, ferro, u + du, y - 0.245, F + 0.21);
      peca(f, 0.04, 0.32, 0.04, ferro, u + du, y - 0.39, F + 0.02);
    });
    if (r() < 0.75) marca(f, MARCA.escorrido, 0.45, 0.8 + r() * 0.5, u + 0.22, y - 0.27 - 0.5, F);
  }

  // janelão do casarão: moldura em arco, vidrinhos em cima e veneziana embaixo (no atlas) ou folhas de veneziana
  function janelao(f, u, larg) {
    const vy0 = 0.38, va = 2.0;
    pecaGeo(f, moldura(larg, va, 0.1, true), friso, u, vy0, E);
    vidroJanela(f, larg, va - larg / 2, u, vy0 + (va - larg / 2) / 2, E + 0.03, { colonial: true });
    pecaGeo(f, bandeira(larg / 2, JANELA.vidro), JM.normal, u, vy0 + va - larg / 2, E + 0.03, false);
    if (r() < 0.35) peca(f, larg - 0.08, va - larg / 2 - 0.08, 0.04, veneziana, u, vy0 + (va - larg / 2) / 2, E + 0.1);
    peca(f, larg + 0.3, 0.1, 0.2, friso, u, vy0 - 0.08, E + 0.1);
    peca(f, 0.18, 0.24, 0.14, friso, u, vy0 + va + 0.06, E + 0.07);   // pedra de fecho do arco
  }

  // sacada do casarão: porta-janela em arco, balcão raso de ferro trabalhado sobre mãos-francesas, venezianas abertas
  function sacada(f, u, y0) {
    const F = 0.15, sw = 1.3, prof = 0.42, vw = 0.9, vh = 2.05, vb = y0 + 0.08;
    pecaGeo(f, moldura(vw, vh, 0.09, true), friso, u, vb, F);
    vidroJanela(f, vw, vh - vw / 2, u, vb + (vh - vw / 2) / 2, F + 0.03, { colonial: true });
    pecaGeo(f, bandeira(vw / 2, JANELA.vidro), JM.normal, u, vb + vh - vw / 2, F + 0.03, false);
    peca(f, 0.16, 0.22, 0.13, friso, u, vb + vh + 0.05, F + 0.065);   // pedra de fecho
    [-1, 1].forEach((sx) => peca(f, 0.46, 1.6, 0.04, veneziana, u + sx * 0.76, vb + 0.8, F + 0.05));
    peca(f, sw, 0.1, prof, concreto, u, y0 + 0.05, F + prof / 2);
    [-0.5, 0.5].forEach((du) => peca(f, 0.1, 0.22, 0.3, friso, u + du, y0 - 0.12, F + 0.15));   // mãos-francesas
    peca(f, sw, 0.04, 0.05, ferro, u, y0 + 0.97, F + prof - 0.02);
    pecaGeo(f, planoGradil(sw, 0.86, GRADIL.colonial), gradil, u, y0 + 0.53, F + prof - 0.02, false);
    [-1, 1].forEach((sx) => {
      const lado = pecaGeo(f, planoGradil(prof, 0.86, GRADIL.colonial), gradil, u + sx * (sw / 2 - 0.02), y0 + 0.53, F + prof / 2, false);
      lado.rotation.y = f.giro + Math.PI / 2;
      peca(f, 0.04, 0.04, prof, ferro, u + sx * (sw / 2 - 0.02), y0 + 0.97, F + prof / 2);
    });
    if (r() < 0.3) solta(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 10), mat(0x8a4a2a), f, u + 0.4, y0 + 0.22, F + prof - 0.18);
    if (r() < 0.4) marca(f, MARCA.umidade, 1.1, 1.1 + r() * 0.6, u, y0 - 0.25 - 0.6, F);   // a laje da sacada pinga
  }

  // grade: gradil de ferro (sorteado por prédio, lá nos andares); senão, peitoril de concreto
  function varanda(f, u, y0, grade) {
    const F = 0.15, vw = 2.1, prof = 0.95;
    pecaGeo(f, moldura(0.94, 2.0, 0.08), friso, u, y0 + 0.12, F);   // porta de vidro
    vidroJanela(f, 0.94, 2.0, u, y0 + 1.12, F + 0.03, { chance: 1.4 });
    peca(f, vw, 0.14, prof, concreto, u, y0 + 0.07, F + prof / 2);   // laje da varanda
    if (r() < 0.5) marca(f, MARCA.umidade, vw * 0.8, 1.2 + r() * 0.8, u, y0 - 0.1 - 0.7, F);
    if (grade) {
      peca(f, vw, 0.05, 0.05, ferro, u, y0 + 1.05, F + prof - 0.03);
      pecaGeo(f, planoGradil(vw, 0.9, GRADIL.moderno), gradil, u, y0 + 0.6, F + prof - 0.03, false);
      [-1, 1].forEach((sx) => {
        peca(f, 0.05, 0.05, prof, ferro, u + sx * (vw / 2 - 0.03), y0 + 1.05, F + prof / 2);
        const lado = pecaGeo(f, planoGradil(prof, 0.9, GRADIL.moderno), gradil, u + sx * (vw / 2 - 0.03), y0 + 0.6, F + prof / 2, false);
        lado.rotation.y = f.giro + Math.PI / 2;
      });
    } else {
      peca(f, vw, 0.95, 0.1, friso, u, y0 + 0.62, F + prof - 0.05);
      [-1, 1].forEach((sx) => peca(f, 0.1, 0.95, prof, friso, u + sx * (vw / 2 - 0.05), y0 + 0.62, F + prof / 2));
    }
    const q = r();
    if (q < 0.35) {   // vaso de planta
      solta(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 10), mat(0x8a4a2a), f, u - vw / 2 + 0.35, y0 + 0.29, F + prof - 0.28);
      const folha = solta(new THREE.IcosahedronGeometry(0.28, 0), mat(0x3a6a2e, { flatShading: true }), f, u - vw / 2 + 0.35, y0 + 0.62, F + prof - 0.28);
      folha.scale.y = 1.2;
    } else if (q < 0.6) {   // roupa no varal
      peca(f, vw - 0.2, 0.015, 0.015, ferro, u, y0 + 1.75, F + prof - 0.2);
      [0x8a3a3a, 0x3a5a8a, 0xd8d0b8].forEach((c, k) => { if (r() < 0.75) peca(f, 0.4, 0.55, 0.01, mat(c, { side: THREE.DoubleSide }), u - 0.6 + k * 0.6, y0 + 1.45, F + prof - 0.2); });
    } else if (q < 0.75) {   // cadeira de plástico
      peca(f, 0.42, 0.04, 0.42, mat(0xe8e4dc, { roughness: 0.6 }), u + 0.45, y0 + 0.58, F + prof - 0.35);
      peca(f, 0.42, 0.45, 0.04, mat(0xe8e4dc, { roughness: 0.6 }), u + 0.45, y0 + 0.8, F + 0.3);
    }
  }

  // fiação na frente, logo abaixo da laje: dois fios caindo entre os ganchos, um descendo para o relógio de luz
  // e o rolo de fio sobrando (o "gato") pendurado na pilastra do outro canto
  function fiacao() {
    const f = FACES.s, y = Math.min(h - 0.35, 3.7), off = E + 0.07, L = f.comp + 0.5;
    const n = Math.max(2, Math.round(L / 3));
    const v3 = (u, yy, o) => { const [px, pz] = ponto(f, u, o); return new THREE.Vector3(px, yy, pz); };
    const fio = (pts, segs) => {
      const k = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, 0.013, 3, false), cabo);
      m.scene.add(k);
    };
    for (let c = 0; c < 2; c++) {
      const pts = [], yc = y + c * 0.08, oc = off + c * 0.04;
      for (let k = 0; k <= n; k++) {
        const u = -L / 2 + (k * L) / n;
        pts.push(v3(u, yc, oc));
        if (k < n) pts.push(v3(u + L / n / 2, yc - 0.12 - r() * 0.18 - c * 0.06, oc + 0.03));
      }
      if (c === 1) {   // desce para o relógio de luz perto do canto esquerdo
        pts.unshift(v3(-L / 2 + 0.7, yc - 0.12, oc - 0.02));
        pts.unshift(v3(-L / 2 + 0.7, y - 0.25, off - 0.03));
      }
      fio(pts, n * 8 + (c ? 4 : 0));
    }
    peca(f, 0.3, 0.38, 0.14, mat(0x6a6a64, { roughness: 0.6, metalness: 0.3 }), -L / 2 + 0.7, y - 0.45, E + 0.07);   // relógio de luz
    peca(f, 0.18, 0.1, 0.02, vidro, -L / 2 + 0.7, y - 0.4, E + 0.15);
    const rolo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 3, 12), cabo);
    const [px, pz] = ponto(f, L / 2 - 0.25, E + 0.24);
    rolo.position.set(px, y - 0.32, pz);
    rolo.rotation.set(0.25, f.giro, 0.15);
    m.scene.add(rolo);
  }

  // telhado de capa-canal em duas águas (cumeeira ao longo de x), com o oitão de parede nos lados, a cumeeira de
  // telha e a testeira branca na beira. As mesmas medidas do m.telhado antigo.
  function telhadoCasarao(y) {
    const W = w + 0.8, D = d + 0.8, hr = D * 0.52, rampa = Math.hypot(D / 2, hr);
    const tri = (pos, uv, a, b, c, ua, ub, uc, normal) => {
      const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
      if (n.dot(normal) < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
      for (const p of [a, b, c]) pos.push(p.x, p.y, p.z);
      for (const q of [ua, ub, uc]) uv.push(q[0], q[1]);
    };
    const malha = (pos, uv, material) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      return m.add(new THREE.Mesh(geo, material), false);
    };
    const V = (a, b, c) => new THREE.Vector3(a, b, c);
    const pos = [], uv = [];
    for (const s of [1, -1]) {   // as duas águas: uv em metros (1 ladrilho = 1,4 m), v subindo da beira para a cumeeira
      const a = V(x - W / 2, y, z + s * D / 2), b = V(x + W / 2, y, z + s * D / 2), c = V(x + W / 2, y + hr, z), e = V(x - W / 2, y + hr, z);
      const ua = [0, 0], ub = [W / 1.4, 0], uc = [W / 1.4, rampa / 1.4], ue = [0, rampa / 1.4], nn = V(0, 1, s);
      tri(pos, uv, a, b, c, ua, ub, uc, nn);
      tri(pos, uv, a, c, e, ua, uc, ue, nn);
    }
    malha(pos, uv, telhaMat(telhado));
    // oitões: a parede sobe até a água do telhado (a textura segue a do bloco dos andares)
    if (parede) {
      const zb = d / 2 + 0.15, yb = y - 0.25, ya = y + hr * (1 - zb / (D / 2));
      const op = [], ou = [];
      const U = (zz, yy) => [zz / 3, (yy - (h + 0.3)) / (alto * 2)];
      for (const s of [1, -1]) {
        const xx = x + s * (w / 2 + 0.15), nn = V(s, 0, 0);
        const p1 = V(xx, yb, z - zb), p2 = V(xx, yb, z + zb), p3 = V(xx, ya, z + zb), p4 = V(xx, y + hr, z), p5 = V(xx, ya, z - zb);
        const u = (p) => U(-s * (p.z - z), p.y);
        tri(op, ou, p1, p2, p3, u(p1), u(p2), u(p3), nn);
        tri(op, ou, p1, p3, p4, u(p1), u(p3), u(p4), nn);
        tri(op, ou, p1, p4, p5, u(p1), u(p4), u(p5), nn);
      }
      malha(op, ou, parede);
    }
    const cumeeira = m.bloco(W + 0.04, 0.16, 0.16, mat(new THREE.Color(telhado).multiplyScalar(0.85).getHex(), { roughness: 0.9 }), x, y + hr - 0.03, z, false);
    cumeeira.rotation.x = Math.PI / 4;
    [1, -1].forEach((s) => m.bloco(W, 0.1, 0.05, mat(0xe2dccd), x, y - 0.03, z + s * (D / 2 + 0.02), false));   // testeira
  }
}
