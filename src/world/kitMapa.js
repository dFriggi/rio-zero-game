// Kit para montar os mapas das fases: as peças que todos usam (prédios onde dá para entrar, carros, postes,
// fogo, lixo, pichações, céu de noite, barricadas e a cidade em baixa definição em volta) e a "física" simples
// (limites, círculos, caixas, malhas que param tiros e bloqueiam a visão dos zumbis, pontos de spawn).
//   const m = criarMapa(scene, half, { detalhe });  ...peças...;  return m.finalizar();
// detalhe: true em todos os mapas (fachada no estilo de cada bairro, carros, amendoeiras); false é o modo simples,
// usado só em peça pequena sem fachada (a capela do Corcovado) e na vitrine de testes (dev/vitrine.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { madeiraTexture, fachadaTexture } from './textures.js';
import { addStreetLamp, addFogo } from './lights.js';
import { brilho } from '../scenes/palcos-visual.js';
import { material } from './texturasDetalhe.js';
import { aliviarSombras } from '../core/qualidade.js';
import { juntarMalhas, criarLuzesProximas } from './otimizarMapa.js';
import { listaDeLuzes, assarChao, cupulaDoCeu } from './iluminacaoAssada.js';
import { detalharPredio } from './detalhesPredio.js';
import { paredeMat, uvMundo, concretoMat } from './texturasPredio.js';
import { carroNovo, amendoeira, oiti, calcada as calcadaRio } from './ruaRio.js';
import { criarPedra } from './pedra.js';
import { criarConteiner, criarSacos } from './barricada.js';
import { criarCadeiraBar, criarCadeiraPlastico, criarMesaMadeira, AMARELO } from './moveis.js';
import { geoMonteLixo, materialLixo } from './lixo.js';

export const std = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...opts });

// Nenhum texto fica solto no ar: cada escrito tem um suporte de verdade desenhado por trás.
//   'papel'   cartaz colado com fita nos cantos (cor do papel = fundo)
//   'lencol'  lençol claro pintado à mão, amarrado nos cantos (para tinta escura)
//   'papelao' papelão pardo com fita (tinta clara)
//   'lona'    lona escura presa com fita (tinta verde ou vermelha)
//   'tabua'   placa de madeira com moldura e parafusos (cor da tábua = fundo)
//   'nenhum'  só o fundo liso (telas, caixas, rótulos impressos: o objeto já é o suporte)
// Sem suporte dado: com fundo fica liso ('nenhum'); sem fundo escolhe pelo contraste com a cor da tinta.
function claro(cor) {
  const n = parseInt(cor.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 150;
}
function sementeDe(txt) { let h = 7; for (const ch of txt) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296); }

export function escolherSuporte({ fundo, cor, suporte, linhas }) {
  if (suporte) return suporte;
  if (fundo) return 'nenhum';   // fundo próprio: placa, tela ou anúncio que já é um objeto
  if (!claro(cor)) return 'lencol';
  return /^#(b7ff3b|ff5a4a)/i.test(cor) ? 'lona' : (sementeDe(linhas.join())() < 0.5 ? 'papelao' : 'lona');
}

export function pintarSuporte(g, w, h, tipo, fundo, rnd) {
  if (tipo === 'nenhum') { if (fundo) { g.fillStyle = fundo; g.fillRect(0, 0, w, h); } return; }   // tela, letreiro: o objeto já é o suporte
  const m = Math.round(Math.min(w, h) * 0.06);   // margem: o suporte não encosta na borda (a borda fica rasgada)
  const borda = () => {
    g.beginPath();
    const pts = [];
    for (let x = m; x <= w - m; x += w / 14) pts.push([x, m + (rnd() - 0.5) * m * 0.7]);
    for (let y = m; y <= h - m; y += h / 6) pts.push([w - m + (rnd() - 0.5) * m * 0.7, y]);
    for (let x = w - m; x >= m; x -= w / 14) pts.push([x, h - m + (rnd() - 0.5) * m * 0.7]);
    for (let y = h - m; y >= m; y -= h / 6) pts.push([m + (rnd() - 0.5) * m * 0.7, y]);
    pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };
  const manchas = (cor, n, raio) => {
    g.save(); borda(); g.clip();
    for (let k = 0; k < n; k++) { g.fillStyle = cor; g.globalAlpha = 0.04 + rnd() * 0.06; g.beginPath(); g.arc(rnd() * w, rnd() * h, raio * (0.4 + rnd()), 0, 6.3); g.fill(); }
    g.restore();
  };
  const fita = (x, y, giro) => {
    g.save(); g.translate(x, y); g.rotate(giro);
    g.fillStyle = 'rgba(196, 190, 170, 0.92)'; g.fillRect(-w * 0.07, -h * 0.035, w * 0.14, h * 0.07);
    g.fillStyle = 'rgba(255, 255, 255, 0.18)'; g.fillRect(-w * 0.07, -h * 0.035, w * 0.14, h * 0.015);
    g.restore();
  };
  const cantos = (f) => { f(m * 1.6, m * 1.6, -0.7); f(w - m * 1.6, m * 1.6, 0.7); f(m * 1.6, h - m * 1.6, 0.7); f(w - m * 1.6, h - m * 1.6, -0.7); };
  const no = (x, y) => {   // amarração do lençol: um nó com a ponta da corda
    g.fillStyle = '#6a5a40'; g.beginPath(); g.arc(x, y, m * 0.5, 0, 6.3); g.fill();
    g.strokeStyle = '#6a5a40'; g.lineWidth = m * 0.25; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x < w / 2 ? -m : m), y - m * 0.9); g.stroke();
  };
  const base = { papel: fundo ?? '#e4ddca', lencol: '#d6cfbc', papelao: '#86684a', lona: '#2b302b', tabua: fundo ?? '#5a4230' }[tipo] ?? '#d6cfbc';
  g.save();
  borda(); g.fillStyle = base; g.fill();
  if (tipo === 'lencol') {
    // dobras do pano
    g.save(); borda(); g.clip();
    for (let k = 0; k < 7; k++) { const x = rnd() * w; const gr = g.createLinearGradient(x - 18, 0, x + 18, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - 18, 0, 36, h); }
    g.restore();
    manchas('#5a4a30', 6, h * 0.12);
    [[m, m], [w - m, m]].forEach(([x, y]) => no(x, y));
  } else if (tipo === 'papelao') {
    g.save(); borda(); g.clip(); g.strokeStyle = 'rgba(60, 40, 20, 0.18)'; g.lineWidth = 2;
    for (let y = m; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 2); g.stroke(); }
    g.restore();
    manchas('#3a2a18', 5, h * 0.14);
    cantos(fita);
  } else if (tipo === 'lona') {
    manchas('#000', 4, h * 0.2);
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = m * 0.3; borda(); g.stroke();
    cantos((x, y) => { g.fillStyle = '#9a9a92'; g.beginPath(); g.arc(x, y, m * 0.45, 0, 6.3); g.fill(); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x, y, m * 0.22, 0, 6.3); g.fill(); });   // ilhoses
  } else if (tipo === 'tabua') {
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = m * 0.9; borda(); g.stroke();
    cantos((x, y) => { g.fillStyle = '#8a8a82'; g.beginPath(); g.arc(x, y, m * 0.35, 0, 6.3); g.fill(); g.strokeStyle = '#3a3a36'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - m * 0.25, y); g.lineTo(x + m * 0.25, y); g.stroke(); });   // parafusos
  } else {
    manchas('#6a5a3a', 4, h * 0.1);
    cantos(fita);
  }
  g.restore();
}

// Textura de parede escrita à mão (pichação, cartaz, faixa), desenhada num canvas, já no suporte (veja acima).
export function textoNaParede(linhas, { fundo = null, cor = '#d8d0b8', fonte = 'bold 44px sans-serif', w = 512, h = 256, giro = -0.06, suporte } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const tipo = escolherSuporte({ fundo, cor, suporte, linhas });
  pintarSuporte(g, w, h, tipo, fundo, sementeDe(linhas.join() + tipo));
  g.translate(w / 2, h / 2);
  g.rotate(giro);
  g.fillStyle = cor;
  // texto encolhe para caber dentro do suporte
  const px = parseInt(fonte.match(/\d+/)[0], 10);
  g.font = fonte;
  const larg = Math.max(...linhas.map((l) => g.measureText(l).width));
  const k = Math.min(1, (w * 0.78) / larg, (h * 0.74) / (linhas.length * px * 1.15));
  g.font = fonte.replace(/\d+px/, `${Math.floor(px * k)}px`);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  linhas.forEach((l, i) => g.fillText(l, 0, (i - (linhas.length - 1) / 2) * (px * k * 1.15)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Textura de listras (toldos, bandeirinhas, faixas)
export function listras(cores, n = 8, w = 64, h = 8) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = cores[i % cores.length]; g.fillRect(i * (w / n), 0, w / n, h); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --- tenda de lona: texturas e peças (em cache) ------------------------------------------------------------
// Parede: um módulo de 3 m × 2,6 m que se repete em metros (uvMundo): costura dupla a cada 1,5 m, bainha de
// reforço com ilhoses em cima, janela de tela com a aba enrolada e as tiras, saia escura de barro, escorrido,
// remendo e um rasgo. Teto: costuras da cumeeira ao beiral, poças de chuva secas e folhas. Acessórios num atlas
// 2×2: corda, aço da estaca, juta do saco de areia e o alumínio dos postes.
const LONA = new Map();
function texLona(chave, w, h, desenhar) {
  if (!LONA.has(chave)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    desenhar(c.getContext('2d'), w, h, sementeDe(chave));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    LONA.set(chave, t);
  }
  return LONA.get(chave);
}
const tom = (cor, k) => `#${new THREE.Color(cor).multiplyScalar(k).getHexString()}`;
// fundo de lona: cor desbotada em manchas e a trama fina
function fundoLona(g, w, h, cor, r) {
  g.fillStyle = tom(cor, 1); g.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,250,235' : '40,36,28'},${0.03 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 60, 10 + r() * 40, r() * 3, 0, 7); g.fill(); }
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(0,0,0,${0.025 + r() * 0.03})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.02})`; g.fillRect(x, 0, 1, h); }
}
const costura = (g, x, h, cor) => {
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(x - 2, 0, 4, h);
  g.fillStyle = tom(cor, 1.08); g.fillRect(x + 2, 0, 3, h);
  g.fillStyle = 'rgba(30,28,22,0.45)'; for (let y = 0; y < h; y += 6) { g.fillRect(x - 6, y, 1, 3); g.fillRect(x + 6, y, 1, 3); }
};
function texParedeTenda(cor) {
  return texLona(`paredeTenda|${cor}`, 512, 448, (g, w, h, r) => {
    const pm = h / 2.6, Y = (y) => h - y * pm;                 // y em metros, do chão
    fundoLona(g, w, h, cor, r);
    // rugas da lona esticada: faixas de sombra e luz que descem da bainha e vincos em diagonal nos cantos
    for (let k = 0; k < 9; k++) {
      const x = r() * w, lw = 10 + r() * 26, gr = g.createLinearGradient(x - lw, 0, x + lw, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(${r() < 0.5 ? '0,0,0' : '255,250,235'},${0.06 + r() * 0.06})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - lw, 0, lw * 2, h * (0.4 + r() * 0.5));
    }
    [[0, 1], [512, -1], [256, 1], [256, -1]].forEach(([x0, sx]) => { for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(0,0,0,0.1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, 24 + k * 14); g.quadraticCurveTo(x0 + sx * 30, 60 + k * 20, x0 + sx * (60 + k * 22), 110 + k * 30); g.stroke(); } });
    [0, 256, 512].forEach((x) => costura(g, x, h, cor));
    // saia de barro: lona mais escura, respingos e o encardido subindo
    g.fillStyle = tom(cor, 0.62); g.fillRect(0, Y(0.3), w, 0.3 * pm);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, Y(0.3), w, 3);
    const su = g.createLinearGradient(0, Y(0.9), 0, Y(0.3));
    su.addColorStop(0, 'rgba(70,56,38,0)'); su.addColorStop(1, 'rgba(70,56,38,0.45)');
    g.fillStyle = su; g.fillRect(0, Y(0.9), w, 0.6 * pm);
    for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(${60 + r() * 30},${46 + r() * 16},30,${0.15 + r() * 0.4})`; g.fillRect(r() * w, Y(Math.pow(r(), 1.8) * 0.85), 1 + r() * 3, 1 + r() * 3); }
    // bainha de reforço em cima, com os ilhoses
    g.fillStyle = tom(cor, 0.82); g.fillRect(0, 0, w, 20);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 20, w, 2);
    for (let x = 32; x < w; x += 64) { g.strokeStyle = '#8c8e92'; g.lineWidth = 3; g.beginPath(); g.arc(x, 10, 5, 0, 7); g.stroke(); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x, 10, 2.5, 0, 7); g.fill(); }
    // janela de tela na metade da esquerda, com a aba enrolada em cima e as duas tiras
    const jx0 = 50, jx1 = 206, jy0 = Y(1.85), jy1 = Y(1.12);
    g.fillStyle = tom(cor, 0.72); g.fillRect(jx0 - 6, jy0 - 4, jx1 - jx0 + 12, jy1 - jy0 + 10);
    g.fillStyle = '#101214'; g.fillRect(jx0, jy0, jx1 - jx0, jy1 - jy0);
    g.fillStyle = 'rgba(110,116,120,0.28)';
    for (let x = jx0; x < jx1; x += 4) g.fillRect(x, jy0, 1, jy1 - jy0);
    for (let y = jy0; y < jy1; y += 4) g.fillRect(jx0, y, jx1 - jx0, 1);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(jx0, jy0, jx1 - jx0, (jy1 - jy0) * 0.4);
    const rolo = g.createLinearGradient(0, jy0 - 24, 0, jy0 - 2);
    rolo.addColorStop(0, tom(cor, 0.7)); rolo.addColorStop(0.45, tom(cor, 1.12)); rolo.addColorStop(1, tom(cor, 0.55));
    g.fillStyle = rolo; g.fillRect(jx0 - 8, jy0 - 24, jx1 - jx0 + 16, 22);
    [jx0 + 30, jx1 - 36].forEach((x) => {
      g.fillStyle = '#34342e'; g.fillRect(x, jy0 - 30, 7, 46);
      g.strokeStyle = '#8a8c90'; g.lineWidth = 2; g.strokeRect(x - 1, jy0 + 6, 9, 7);
    });
    // escorrido da bainha para baixo
    for (let k = 0; k < 28; k++) {
      const x = r() * w, l = (0.4 + r() * 1.2) * pm;
      const gr = g.createLinearGradient(0, 22, 0, 22 + l);
      gr.addColorStop(0, `rgba(58,48,34,${0.18 + r() * 0.2})`); gr.addColorStop(1, 'rgba(58,48,34,0)');
      g.fillStyle = gr; g.fillRect(x, 22, 2 + r() * 5, l);
    }
    // remendo costurado e um rasgo pequeno, na metade da direita
    g.fillStyle = tom(cor, 0.9); g.fillRect(330, Y(1.6), 80, 0.42 * pm);
    g.strokeStyle = 'rgba(30,28,22,0.55)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.strokeRect(333, Y(1.6) + 3, 74, 0.42 * pm - 6); g.setLineDash([]);
    g.strokeStyle = '#141412'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(452, Y(0.95)); g.lineTo(470, Y(0.88)); g.lineTo(466, Y(0.72)); g.stroke();
  });
}
function texTetoTenda(cor) {
  return texLona(`tetoTenda|${cor}`, 512, 256, (g, w, h, r) => {
    fundoLona(g, w, h, new THREE.Color(cor).multiplyScalar(0.9), r);
    [0, 256, 512].forEach((x) => costura(g, x, h, new THREE.Color(cor).multiplyScalar(0.9)));
    // marcas de poça seca (anéis de barro) e manchas de chuva
    for (let k = 0; k < 7; k++) {
      const x = r() * w, y = r() * h, rr = 14 + r() * 34;
      g.fillStyle = `rgba(70,60,42,${0.05 + r() * 0.06})`; g.beginPath(); g.ellipse(x, y, rr * 1.6, rr, 0, 0, 7); g.fill();
      g.strokeStyle = `rgba(60,50,34,${0.08 + r() * 0.1})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, rr * 1.6, rr, 0, 0, 7); g.stroke();
    }
    // folhas e gravetos caídos
    for (let k = 0; k < 14; k++) {
      g.fillStyle = r() < 0.5 ? `rgba(70,${62 + r() * 18},40,0.55)` : `rgba(${88 + r() * 20},66,40,0.55)`;
      g.save(); g.translate(r() * w, r() * h); g.rotate(r() * 6.28); g.beginPath(); g.ellipse(0, 0, 3 + r() * 3, 1.5 + r() * 1.2, 0, 0, 7); g.fill(); g.restore();
    }
    for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgba(50,38,26,0.45)'; g.lineWidth = 1.5; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + 14 + r() * 20, y + (r() - 0.5) * 12); g.stroke(); }
  });
}
// atlas 2×2 dos acessórios: 0 corda, 1 aço, 2 juta, 3 alumínio
function texAcessoriosTenda() {
  return texLona('acessoriosTenda', 128, 128, (g, w, h, r) => {
    const cel = [['#b5a47e', '#7a6a4c'], ['#55585c', '#2c2e30'], ['#8a7856', '#5a4c34'], ['#8c9096', '#5c6066']];
    cel.forEach(([a, b], i) => {
      const x0 = (i % 2) * 64, y0 = Math.floor(i / 2) * 64;
      g.fillStyle = a; g.fillRect(x0, y0, 64, 64);
      g.fillStyle = b;
      if (i === 0) for (let y = 0; y < 64; y += 5) { g.save(); g.translate(x0, y0 + y); g.fillRect(0, 0, 64, 2); g.restore(); }
      else if (i === 2) { for (let y = 0; y < 64; y += 3) g.fillRect(x0, y0 + y, 64, 1); for (let x = 0; x < 64; x += 3) g.fillRect(x0 + x, y0, 1, 64); }
      else for (let k = 0; k < 30; k++) g.fillRect(x0 + r() * 60, y0 + r() * 60, 2 + r() * 5, 1);
    });
  });
}
// uv de uma peça para dentro da célula i do atlas 2×2
function naCelula(geo, i) {
  const uv = geo.attributes.uv, cu = (i % 2) * 0.5, cv = 0.5 - Math.floor(i / 2) * 0.5;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, cu + 0.05 + Math.min(1, Math.max(0, uv.getX(k))) * 0.4, cv + 0.05 + Math.min(1, Math.max(0, uv.getY(k))) * 0.4);
  return geo;
}
function matsTenda(cor) {
  const k = `matsTenda|${cor}`;
  if (!LONA.has(k)) LONA.set(k, {
    parede: new THREE.MeshStandardMaterial({ map: texParedeTenda(cor), roughness: 0.95 }),
    teto: new THREE.MeshStandardMaterial({ map: texTetoTenda(cor), roughness: 0.95, side: THREE.DoubleSide }),
    acessorio: LONA.get('matAcessorioTenda') ?? LONA.set('matAcessorioTenda', new THREE.MeshStandardMaterial({ map: texAcessoriosTenda(), roughness: 0.8, metalness: 0.1 })).get('matAcessorioTenda'),
  });
  return LONA.get(k);
}
// cilindro de a até b (corda, poste)
function segmento(a, b, raio, lados = 4) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const c = new THREE.CylinderGeometry(raio, raio, L, lados, 1, true);
  c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  c.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return c;
}
// lona da tenda (teto com a barriga entre os arcos, empenas, sanefa do beiral, rolo da porta) e os acessórios
// (cordas, estacas, postes da porta, ponteiras, sacos de areia), em coordenadas locais; em cache pelo tamanho
const GEO_TENDA = new Map();
function geoTenda(w, d, h, lado, porta) {
  const k = `${w}|${d}|${h}|${lado}|${porta}`;
  if (GEO_TENDA.has(k)) return GEO_TENDA.get(k);
  const hr = d * 0.3, aba = 0.25, meia = d / 2 + aba, L = w + 0.4;
  const yBeiral = h - (hr * aba) / (d / 2), cume = h + hr;
  const lona = [], aces = [];
  const caiu = (geo) => (geo.index ? geo.toNonIndexed() : geo);
  // duas águas: grade com a barriga da lona entre os arcos (um arco a cada ~2 m)
  const nx = Math.max(4, Math.round(L / 0.9)), ns = 4, arcos = Math.max(2, Math.round(L / 2));
  const queda = Math.hypot(meia, cume - yBeiral);
  [-1, 1].forEach((s) => {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= ns; j++) for (let i = 0; i <= nx; i++) {
      const x = -L / 2 + (L * i) / nx, t = j / ns;
      const barriga = 0.14 * Math.sin(Math.PI * t) * Math.abs(Math.sin((Math.PI * arcos * (x + L / 2)) / L));
      pos.push(x, cume - (cume - yBeiral) * t - barriga, s * meia * t);
      uv.push(x / 3, (t * queda) / 1.5);
    }
    for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1;
      if (s > 0) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c);
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    gg.setIndex(idx); gg.computeVertexNormals();
    lona.push(caiu(gg));
    // sanefa pendurada no beiral
    const sa = new THREE.PlaneGeometry(L, 0.18);
    sa.translate(0, yBeiral - 0.09, s * meia);
    lona.push(caiu(sa));
  });
  // empenas (os triângulos das pontas)
  [-1, 1].forEach((s) => {
    const gg = new THREE.BufferGeometry(), x = s * (w / 2 + 0.045);
    const za = (s * d) / 2;   // ordem dos vértices: a normal aponta para fora (a luz assada lê a normal)
    gg.setAttribute('position', new THREE.Float32BufferAttribute([x, h, za, x, h, -za, x, cume, 0], 3));
    gg.setAttribute('uv', new THREE.Float32BufferAttribute([za / 3, 0, -za / 3, 0, 0, hr / 1.5], 2));
    gg.computeVertexNormals();
    lona.push(gg);
  });
  // a porta: posição ao longo da parede (a) e para fora (o), no lado escolhido
  const lugar = {
    s: (a, o) => [a, d / 2 + o, 0], n: (a, o) => [-a, -d / 2 - o, Math.PI],
    l: (a, o) => [w / 2 + o, -a, Math.PI / 2], o: (a, o) => [-w / 2 - o, a, -Math.PI / 2],
  }[lado];
  const naPorta = (geo, a, y, o) => { const [px, pz, giro] = lugar(a, o); geo.rotateY(giro); geo.translate(px, y, pz); return geo; };
  const rolo = new THREE.CylinderGeometry(0.085, 0.085, porta + 0.2, 8, 1);
  rolo.rotateZ(Math.PI / 2);
  lona.push(caiu(naPorta(rolo, 0, h - 0.2, 0.11)));
  [-porta / 2 + 0.25, porta / 2 - 0.25].forEach((a) => aces.push(caiu(naCelula(naPorta(new THREE.BoxGeometry(0.05, 0.4, 0.012), a, h - 0.42, 0.2), 1))));
  [-porta / 2, porta / 2].forEach((a) => aces.push(caiu(naCelula(naPorta(new THREE.CylinderGeometry(0.035, 0.035, h + 0.1, 6, 1, true), a, (h + 0.1) / 2, 0.07), 3))));
  // sacos de areia segurando a lona ao lado da porta
  [[porta / 2 + 0.45, 0.12, 0.3, 0.2], [porta / 2 + 0.5, 0.33, 0.32, -0.3], [-porta / 2 - 0.5, 0.12, 0.34, 0.5]].forEach(([a, y, o, gi]) => {
    const sc = new THREE.SphereGeometry(0.5, 8, 4); sc.scale(0.62, 0.24, 0.36); sc.rotateY(gi);
    aces.push(caiu(naCelula(naPorta(sc, a, y, o), 2)));
  });
  // cordas de espia com as estacas: nos lados compridos e nas pontas (menos na frente da porta)
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const espia = (topo, chao, giroX, giroZ) => {
    aces.push(caiu(naCelula(segmento(topo, chao, 0.012), 0)));
    const e = new THREE.BoxGeometry(0.04, 0.3, 0.04); e.rotateX(giroX); e.rotateZ(giroZ); e.translate(chao.x, 0.09, chao.z);
    aces.push(caiu(naCelula(e, 1)));
  };
  const n = Math.max(2, Math.round(L / 2.2));
  [-1, 1].forEach((s) => {
    const ladoPorta = (s > 0 && lado === 's') || (s < 0 && lado === 'n');
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + 0.5 + ((L - 1) * i) / (n - 1);
      if (ladoPorta && Math.abs(x) < porta / 2 + 0.4) continue;
      espia(V(x, yBeiral + 0.02, s * (meia - 0.02)), V(x, 0.02, s * (meia + 0.85)), s * 0.35, 0);
    }
    if (!((s > 0 && lado === 'l') || (s < 0 && lado === 'o'))) espia(V(s * L / 2, cume - 0.12, 0), V(s * (L / 2 + 1.0), 0.02, 0), 0, -s * 0.35);
    // ponteira do poste da cumeeira furando a lona
    aces.push(caiu(naCelula(segmento(V(s * (w / 2 - 0.1), cume - 0.1, 0), V(s * (w / 2 - 0.1), cume + 0.16, 0), 0.03, 6), 3)));
  });
  const geo = { lona: mergeGeometries(lona), aces: mergeGeometries(aces) };
  GEO_TENDA.set(k, geo);
  return geo;
}

export function criarMapa(scene, half, { detalhe = false } = {}) {
  const m = { scene, half, detalhe, obstacles: [], caixas: [], solidos: [], lamps: [], fogos: [], pontos: [] };
  const { obstacles, caixas, solidos, lamps, fogos, pontos } = m;

  m.add = (mesh, solido = true) => { mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); if (solido) solidos.push(mesh); return mesh; };
  m.box = (w, h, d, mat, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); b.position.set(x, y, z); return b; };
  m.bloco = (w, h, d, mat, x, y, z, solido = true) => m.add(m.box(w, h, d, mat, x, y, z), solido);
  // caixa com colisão (planta baixa)
  m.solida = (w, h, d, mat, x, z, y = h / 2) => {
    caixas.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
    return m.bloco(w, h, d, mat, x, y, z);
  };
  // peça solta (sem colisão nem bloqueio de tiro)
  m.solto = (geo, mat, px, py, pz) => { const k = new THREE.Mesh(geo, mat); k.position.set(px, py, pz); k.castShadow = k.receiveShadow = true; scene.add(k); return k; };
  m.circulo = (x, z, r) => obstacles.push({ x, z, r });
  // lugar livre para uma peça de rua: dentro da arena, longe de caixas, obstáculos e de onde o Rafael começa
  m.livre = (x, z, r = 0.6) => Math.abs(x) < half - r && Math.abs(z) < half - r && Math.hypot(x, z - 10) > 3.5
    && !caixas.some((c) => x + r > c.x0 && x - r < c.x1 && z + r > c.z0 && z - r < c.z1)
    && !obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r);
  m.ponto = (x, z) => pontos.push({ x, z });

  // chão plano com material e tamanho (sai um pouco da arena para a borda não aparecer)
  m.chao = (mat, { w = half * 2 + 60, d = w, x = 0, z = 0, y = 0 } = {}) => {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    c.rotation.x = -Math.PI / 2;
    c.position.set(x, y, z);
    c.receiveShadow = true;
    c.userData.chao = true;   // recebe o mapa de luz e de oclusão assados
    scene.add(c);
    return c;
  };

  // móveis comuns
  const madeira = std({ map: madeiraTexture(), color: 0x7a5a40 });
  const escuro = std({ color: 0x24262a, metalness: 0.3 });
  m.mats = { madeira, escuro, inox: std({ color: 0xb8bcc2, metalness: 0.8, roughness: 0.3 }) };
  // cadeira de madeira curvada com palhinha (moveis.js); com outro material, a de plástico na cor dele
  m.cadeira = (cx, cz, giro, mat = madeira, { caida = Math.random() < 0.3 } = {}) => {
    const g = mat === madeira ? criarCadeiraBar({ caida }) : criarCadeiraPlastico(mat.color ? mat.color.getHex() : AMARELO, { caida });
    g.position.set(cx, 0, cz);
    g.rotation.y = giro;
    scene.add(g);
    return g;
  };
  // mesa de bar: tampo de tábuas no pé de ferro fundido; a colisão é a mesma caixa de 1,1 × 0,8 m
  m.mesa = (mx, mz, { mat = madeira, cadeiras = true } = {}) => {
    caixas.push({ x0: mx - 0.55, x1: mx + 0.55, z0: mz - 0.4, z1: mz + 0.4 });
    m.add(criarMesaMadeira()).position.set(mx, 0, mz);
    if (cadeiras) { m.cadeira(mx - 0.75, mz, Math.PI / 2, mat); m.cadeira(mx + 0.75, mz, -Math.PI / 2, mat); }
  };
  m.quadro = (linhas, px, py, pz, larg, alt, fundo, corTexto, giroY = 0) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * alt / larg);
    const g = c.getContext('2d'); g.fillStyle = fundo; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = corTexto; g.font = 'bold 22px sans-serif';
    linhas.forEach((l, i) => g.fillText(l, 14, 34 + i * 28));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const q = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    q.position.set(px, py, pz); q.rotation.y = giroY; scene.add(q); return q;
  };
  // pichação ou cartaz numa parede (plano virado para giroY)
  m.marca = (t, x, y, z, w, h, giroY = 0) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }));
    q.position.set(x, y, z);
    q.rotation.y = giroY;
    scene.add(q);
    return q;
  };

  // --- prédio onde dá para entrar ---------------------------------------------------------
  // portas: [{ lado: 'n'|'s'|'l'|'o', pos (-0.5..0.5), larg }]. A fachada detalhada fica no lado sul (+z).
  // mobiliar(x, z, w, d, h): monta o interior. andares: quantos andares fechados por cima (0 = só o térreo).
  // estilo (só no detalhado): 'moderno', 'sobrado', 'modernista', 'deco' ou 'bruto'; o padrão vem do mapa
  // (m.estiloPredio: a Lapa usa 'sobrado', Copacabana 'modernista', o Pão de Açúcar 'deco', o Corcovado 'bruto').
  const paredePadrao = material('reboco', { cor: 0xc9c1b4, repetir: [3, 1.4], relevo: 1.6 });
  m.predio = ({ x, z, w, d, h = 4, portas, cor = null, nome, mobiliar, andares = 1, toldo = '#8a2a24', piso = 0xb8b0a2, luz = 11, janelas = true, telhado = null, detalhe = m.detalhe, calcada = true, estilo = m.estiloPredio }) => {
    // com detalhe a parede é reboco pintado com escorrido e poeira, na escala de verdade (uvMundo: a textura
    // não estica no bloco alto); no modo simples, reboco gasto com tijolo aparecendo
    const bruto = detalhe && estilo === 'bruto' && !telhado;   // concreto aparente: a parede inteira é de concreto
    const mat = bruto ? concretoMat(cor ?? 0x9a968e)
      : detalhe
      ? paredeMat(cor == null ? 0xc9c1b4 : new THREE.Color(cor).multiplyScalar(1.3))
      : cor == null ? paredePadrao : material('reboco', { cor: new THREE.Color(cor).multiplyScalar(1.45), repetir: [3, 1.4], relevo: 1.6 });
    const emMetros = (b, yBase = 0, andar = h) => (bruto ? uvMundo(b, 1.5, 0) : detalhe ? uvMundo(b, andar, yBase) : b);
    const matPiso = material('ceramica', { cor: piso, repetir: [w / 2.2, d / 2.2], aspereza: 0.45, relevo: 0.8 });
    const esp = 0.35;
    const lado = (id, comprimento, trecho, verga) => {
      const cortes = portas.filter((p) => p.lado === id)
        .map((p) => [p.pos * comprimento - p.larg / 2, p.pos * comprimento + p.larg / 2]).sort((a, b) => a[0] - b[0]);
      let ini = -comprimento / 2;
      for (const [a, b] of cortes) {
        if (a - ini > 0.05) trecho((ini + a) / 2, a - ini);
        verga((a + b) / 2, b - a);
        ini = b;
      }
      if (comprimento / 2 - ini > 0.05) trecho((ini + comprimento / 2) / 2, comprimento / 2 - ini);
    };
    const yv = 2.6 + (h - 2.6) / 2;
    const { bloco, solida } = m;
    lado('n', w, (c, l) => emMetros(solida(l, h, esp, mat, x + c, z - d / 2)), (c, l) => emMetros(bloco(l, h - 2.6, esp, mat, x + c, yv, z - d / 2)));
    lado('s', w, (c, l) => emMetros(solida(l, h, esp, mat, x + c, z + d / 2)), (c, l) => emMetros(bloco(l, h - 2.6, esp, mat, x + c, yv, z + d / 2)));
    lado('o', d, (c, l) => emMetros(solida(esp, h, l, mat, x - w / 2, z + c)), (c, l) => emMetros(bloco(esp, h - 2.6, l, mat, x - w / 2, yv, z + c)));
    lado('l', d, (c, l) => emMetros(solida(esp, h, l, mat, x + w / 2, z + c)), (c, l) => emMetros(bloco(esp, h - 2.6, l, mat, x + w / 2, yv, z + c)));
    bloco(w, 0.3, d, std({ color: 0x3c3a38 }), x, h + 0.15, z);              // laje

    // andares fechados por cima, com fachada virada para a rua (sul)
    const alto = 3.4;
    if (andares > 0) {
      const H = alto * andares;
      emMetros(bloco(w + 0.3, H, d + 0.3, mat, x, h + 0.3 + H / 2, z), h + 0.3, alto);
      bloco(w + 0.6, 0.25, d + 0.6, std({ color: 0x55504a }), x, h + 0.3 + H + 0.12, z);   // platibanda
      bloco(w + 0.5, 0.14, 0.5, std({ color: 0x6a645c }), x, h + 0.36, z + d / 2 + 0.25);   // marquise
      if (telhado && !detalhe) m.telhado(x, h + 0.3 + H + 0.25, z, w + 0.8, d + 0.8, telhado);   // no detalhado, o casarão ganha telha de capa-canal
      if (janelas && !detalhe) {
        const moldura = std({ color: 0x2b2a28, roughness: 0.6 });
        const vidroEscuro = std({ color: 0x0b0e12, roughness: 0.15, metalness: 0.5 });
        const vidroAceso = new THREE.MeshStandardMaterial({ color: 0x2a2010, emissive: 0xffb860, emissiveIntensity: 0.9 });
        const nJan = Math.max(2, Math.floor(w / 2.6));
        for (let a = 0; a < andares; a++) for (let i = 0; i < nJan; i++) {
          const jx = x - w / 2 + (i + 0.5) * (w / nJan);
          const jy = h + 0.3 + alto * a + alto * 0.52;
          const fz = z + d / 2 + 0.16;
          bloco(1.2, 1.45, 0.08, moldura, jx, jy, fz, false);
          const vidro = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.27), Math.random() < 0.25 ? vidroAceso : vidroEscuro);
          vidro.position.set(jx, jy, fz + 0.045);
          scene.add(vidro);
          bloco(1.02, 0.05, 0.04, moldura, jx, jy, fz + 0.06, false);
          bloco(1.4, 0.08, 0.22, std({ color: 0x77716a }), jx, jy - 0.78, fz + 0.08, false);
          if ((i + a) % 2 === 1) {
            const ac = bloco(0.75, 0.45, 0.38, std({ color: 0xb8b4ac, metalness: 0.3 }), jx + 0.1, jy - 1.15, fz + 0.24, false);
            for (let k = 0; k < 4; k++) bloco(0.6, 0.02, 0.02, moldura, ac.position.x, ac.position.y - 0.15 + k * 0.09, ac.position.z + 0.2, false);
          }
        }
      }
    }
    if (detalhe) detalharPredio(m, { x, z, w, d, h, andares, alto, portas, cor: cor ?? 0xc9c1b4, janelas, telhado, parede: mat, estilo });
    // toldo listrado sobre cada porta da frente
    if (toldo) {
      const t = listras(['#e8e0cc', toldo]);
      portas.filter((p) => p.lado === 's').forEach((p) => {
        const tl = bloco(p.larg + 1, 0.06, 1.3, std({ map: t, roughness: 0.85 }), x + p.pos * w, 2.95, z + d / 2 + 0.62, false);
        tl.rotation.x = 0.32;
      });
    }
    const chaoDentro = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4), matPiso);
    chaoDentro.rotation.x = -Math.PI / 2;
    chaoDentro.position.set(x, 0.015, z);
    chaoDentro.receiveShadow = true;
    chaoDentro.userData.chao = true;
    scene.add(chaoDentro);
    // luz fraca lá dentro, piscando (a lanterna faz falta)
    if (luz) {
      const l = new THREE.PointLight(0xffd9a0, luz, Math.max(w, d) * 1.1, 2);
      l.position.set(x, h - 0.6, z);
      l.userData = { base: luz, falha: true };
      scene.add(l);
      lamps.push(l);
    }
    mobiliar?.(x, z, w, d, h);
    pontos.push({ x: x + w * 0.25, z: z - d * 0.3 }, { x: x - w * 0.3, z: z + d * 0.25 }, { x: x + w * 0.05, z: z + d * 0.05 });
    if (nome) m.letreiro(nome, x, h - 0.3, z + d / 2 + 0.2);
    if (detalhe && calcada) calcadaRio(m, x, z, w, d, nome);   // lixeira, botijões, mesas de boteco na frente
  };

  // telhado de duas águas (casarões): prisma triangular com a cumeeira ao longo de x
  m.telhado = (x, y, z, w, d, cor = 0x8a3a24) => {
    const r = d / Math.sqrt(3);
    const geo = new THREE.CylinderGeometry(r, r, w, 3);
    geo.rotateZ(Math.PI / 2);
    geo.rotateX(-Math.PI / 2);
    const t = m.bloco(1, 1, 1, std({ color: cor, roughness: 0.8, flatShading: true }), x, y + r * 0.3, z, false);
    t.geometry = geo;
    t.scale.set(1, 0.6, 1);
    return t;
  };
  // grade de metal (mirantes, cercas): só visual, a colisão é a borda da arena
  m.grade = (a, b, { altura = 1.1, cor = 0x2a2c30 } = {}) => {
    const mat = std({ color: cor, metalness: 0.6, roughness: 0.4 });
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), giro = Math.atan2(dx, dz);
    [altura, altura * 0.5].forEach((y) => { const c = m.bloco(0.06, 0.06, L, mat, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, false); c.rotation.y = giro; });
    for (let i = 0; i <= L; i += 1.6) m.bloco(0.07, altura, 0.07, mat, a[0] + dx * (i / L), altura / 2, a[1] + dz * (i / L), false);
  };
  // tenda de lona onde dá para entrar (hospital de campanha, acampamento): três paredes inteiras e uma com a porta
  // Paredes de lona com textura em metros (cada parede é uma caixa de colisão); teto de duas águas com a barriga
  // da lona, sanefa, empenas, o rolo da porta aberta, cordas de espia com estacas, postes e sacos de areia
  // (geoTenda, em cache pelo tamanho). Três materiais em cache: parede e teto por cor, acessórios único.
  m.tenda = ({ x, z, w, d, cor = 0xdcd8cc, lado = 's', luz = 6 }) => {
    const h = 2.6, esp = 0.08, porta = 1.8, mats = matsTenda(cor);
    const parede = (id, comp, f) => {
      if (id !== lado) { f(0, comp); return; }
      const resto = (comp - porta) / 2;
      f(-(porta + resto) / 2, resto); f((porta + resto) / 2, resto);
    };
    const lona = (malha) => uvMundo(malha, h / 2, 0, 3);
    parede('n', w, (c, l) => lona(m.solida(l, h, esp, mats.parede, x + c, z - d / 2)));
    parede('s', w, (c, l) => lona(m.solida(l, h, esp, mats.parede, x + c, z + d / 2)));
    parede('o', d, (c, l) => lona(m.solida(esp, h, l, mats.parede, x - w / 2, z + c)));
    parede('l', d, (c, l) => lona(m.solida(esp, h, l, mats.parede, x + w / 2, z + c)));
    const geo = geoTenda(w, d, h, lado, porta);
    const teto = m.add(new THREE.Mesh(geo.lona, mats.teto), true);    // o teto para tiro e a visão
    teto.position.set(x, 0, z);
    m.add(new THREE.Mesh(geo.aces, mats.acessorio), false).position.set(x, 0, z);
    if (luz) m.luz(0xe8f4ff, luz, Math.max(w, d), x, h - 0.4, z, true);
    m.ponto(x, z);
  };
  // cristais do G-7 brotando do chão
  m.cristais = (x, z, mat) => {
    for (let k = 0; k < 4; k++) {
      const c = m.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.4 + Math.random() * 0.5, 0), mat), false);
      c.position.set(x + (Math.random() - 0.5) * 1.4, 0.3 + Math.random() * 0.4, z + (Math.random() - 0.5) * 1.4);
      c.scale.y = 2 + Math.random() * 1.5;
      c.rotation.set((Math.random() - 0.5) * 0.8, Math.random() * 3, (Math.random() - 0.5) * 0.8);
      c.castShadow = false;
    }
    obstacles.push({ x, z, r: 0.8 });
  };
  // pedra grande de granito (cobertura irregular): forma, textura e escala em pedra.js
  m.pedra = (x, z, r, cor = 0x5a5650, forma) => {
    const p = m.add(criarPedra(r, cor, forma));
    p.position.x = x; p.position.z = z;
    obstacles.push({ x, z, r: r * 0.85 });
    return p;
  };

  m.letreiro = (nome, x, y, z, { fundo = '#1a1a1a', cor = '#e8d9b0', larg = 3.2, giroY = 0, brilho: luzLetreiro = 0x332a18 } = {}) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 48;
    const g = c.getContext('2d');
    g.fillStyle = fundo; g.fillRect(0, 0, 256, 48);
    g.fillStyle = cor; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.fillText(nome, 128, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * 0.19), new THREE.MeshStandardMaterial({ map: t, emissive: luzLetreiro, emissiveMap: t }));
    placa.position.set(x, y, z);
    placa.rotation.y = giroY;
    scene.add(placa);
    return placa;
  };

  // --- cobertura e cenário de rua -------------------------------------------------------------
  const carroCores = [0x5a2a2a, 0x2a3a5a, 0x4a4a42, 0x6a5a2a, 0x2f2f2f];
  m.carroCores = carroCores;
  m.carro = (x, z, giro, cor = carroCores[Math.floor(Math.random() * carroCores.length)], { ponto = true, taxi = Math.random() < 0.2 } = {}) => {
    if (m.detalhe) return carroNovo(m, x, z, giro, cor, { ponto, taxi });
    // modo simples: o sedã dos anos 70/80 (mesmo tamanho e mesma caixa de colisão de 4,2 × 1,9 m)
    const g = carroNovo(m, x, z, giro, cor, { tipo: 'antigo', taxi, ponto: false });
    if (ponto) pontos.push({ x: x + 1.5, z: z - 2.5 });
    return g;
  };
  m.fogo = (x, z) => { fogos.push(addFogo(scene, x, z)); obstacles.push({ x, z, r: 0.5 }); };
  // poste: o colonial de ferro fundido na Lapa (Centro), em Copacabana e na Urca (a orla); o de concreto nos outros
  m.poste = (x, z, falha = false, estilo = m.estiloPoste ?? (['sobrado', 'modernista', 'deco'].includes(m.estiloPredio) ? 'colonial' : 'concreto')) => {
    const l = addStreetLamp(scene, x, z, estilo); l.userData.falha = falha; lamps.push(l); return l;
  };
  // luz colorida sem poste (neon, palco, letreiro)
  m.luz = (cor, intensidade, alcance, x, y, z, falha = false) => {
    const l = new THREE.PointLight(cor, intensidade, alcance, 2);
    l.position.set(x, y, z);
    l.userData = { base: intensidade, falha };
    scene.add(l);
    lamps.push(l);
    return l;
  };

  // monte de lixo (sacos, papelão, garrafa, latinha) com o entulho a 2 m em x: uma malha, sem colisão
  m.lixo = (x, z, n = 3, r = Math.random) => {
    const k = new THREE.Mesh(geoMonteLixo(n, r), materialLixo());
    k.position.set(x, 0, z);
    k.castShadow = k.receiveShadow = true;
    m.add(k, false);
    return k;
  };
  // árvore de rua: com detalhe é a amendoeira; quem pede cores próprias (a mata escura de Santa Teresa) e o
  // modo simples ganham o oiti, de copa redonda (ruaRio.js). Colisão: círculo de 0,3 (amendoeira) ou 0,35 (oiti).
  m.arvore = (x, z, { cores, altura = 3 } = {}) => {
    if (m.detalhe && !cores) return amendoeira(m, x, z, { altura: altura + 0.6 });
    return oiti(m, x, z, { cores, altura });
  };
  // fios caídos entre pontos [x, z] na altura y
  m.fios = (topos, y = 5.2, cor = 0x0a0a0a) => {
    const fio = new THREE.LineBasicMaterial({ color: cor });
    for (let i = 0; i < topos.length - 1; i++) {
      const [ax, az] = topos[i], [bx, bz] = topos[i + 1];
      const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(ax, y, az), new THREE.Vector3((ax + bx) / 2, y - 1.1, (az + bz) / 2), new THREE.Vector3(bx, y, bz));
      [0, 0.25].forEach((dy) => {
        const pts = curva.getPoints(16).map((p) => p.add(new THREE.Vector3(0, dy, 0)));
        scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fio));
      });
    }
  };
  // varal de bandeirinhas (ou lâmpadas) entre dois pontos
  m.bandeirinhas = (a, b, y = 4.2, cores = ['#b7ff3b', '#ff5a7a', '#ffd23a', '#3ab0ff', '#ff8a2a'], lampadas = false) => {
    const curva = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], y, a[1]), new THREE.Vector3((a[0] + b[0]) / 2, y - 0.9, (a[1] + b[1]) / 2), new THREE.Vector3(b[0], y, b[1]));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curva.getPoints(20)), new THREE.LineBasicMaterial({ color: 0x1a1a1a })));
    const n = Math.floor(curva.getLength() / 0.55);
    const geo = lampadas ? new THREE.SphereGeometry(0.07, 6, 4) : new THREE.PlaneGeometry(0.3, 0.38);
    const grupos = cores.map((c) => new THREE.InstancedMesh(geo, lampadas
      ? new THREE.MeshBasicMaterial({ color: c })
      : new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 }), Math.ceil(n / cores.length) + 1));
    grupos.forEach((g) => { g.count = 0; scene.add(g); });
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
    const giro = Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2;
    for (let i = 1; i < n; i++) {
      const p = curva.getPoint(i / n);
      if (!lampadas) p.y -= 0.2;
      q.setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.4, giro, 0));
      const g = grupos[i % cores.length];
      g.setMatrixAt(g.count++, mt.compose(p, q, s));
    }
  };

  // --- céu, borda e cidade ao longe ---------------------------------------------------------
  // céu em degradê (cores: topo, horizonte, brilho da lua); a neblina usa a cor do horizonte
  m.ceuNoturno = ({ lua = [-60, 70, -110], estrelas = 300, cores = {} } = {}) => {
    const c = { topo: '#0d1a3a', horizonte: '#34386a', brilho: '#9fb4ff', ...cores };
    scene.add(cupulaDoCeu({ ...c, lua: lua ?? [-60, 70, -110] }));
    m.horizonte = c.horizonte;
    if (lua) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 14), new THREE.MeshBasicMaterial({ color: 0xdfe6ff, fog: false }));
      l.position.set(...lua);
      const halo = brilho(0x9fb4ff, 40, 0.5);
      halo.position.copy(l.position);
      scene.add(l, halo);
    }
    const ceu = new Float32Array(estrelas * 3);
    for (let i = 0; i < estrelas; i++) {
      const a = Math.random() * Math.PI * 2, e = 0.25 + Math.random() * 1.2;
      ceu.set([Math.cos(a) * Math.cos(e) * 150, Math.sin(e) * 150, Math.sin(a) * Math.cos(e) * 150], i * 3);
    }
    scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(ceu, 3)),
      new THREE.PointsMaterial({ color: 0xcfd8ff, size: 0.5, fog: false })));
  };
  // barricadas na borda da área (contêineres, carros e sacos de areia), com um lado opcionalmente livre
  // peças das barricadas da borda (barricada.js): contêiner (6 × 2,6 × 2,4) e muro de sacos de areia (4 × 1,1 × 1,2)
  const pousar = (k, x, z, giro) => { k.position.set(x, 0, z); k.rotation.y = giro; return m.add(k); };
  m.conteiner = (x, z, giro = 0, cor) => pousar(criarConteiner(cor), x, z, giro);
  m.sacos = (x, z, giro = 0, forma) => pousar(criarSacos(forma), x, z, giro);
  m.barricadas = ({ lados = ['n', 's', 'l', 'o'], passo = 5 } = {}) => {
    const borda = (x, z, giro) => {
      const r = Math.random(), g = giro + (Math.random() - 0.5) * 0.3;
      if (m.detalhe && r >= 0.4 && r < 0.7) { carroNovo(m, x, z, g, carroCores[Math.floor(r * 10) % 5], { ponto: false }); return; }
      if (r < 0.4) m.conteiner(x, z, g);
      else if (r < 0.7) m.bloco(4.2, 1.3, 1.9, std({ color: carroCores[Math.floor(r * 10) % 5] }), x, 0.65, z).rotation.y = g;
      else m.sacos(x, z, g);
    };
    for (let k = -half; k <= half; k += passo) {
      if (lados.includes('n')) borda(k, -half - 1.2, 0);
      if (lados.includes('s')) borda(k, half + 1.2, 0);
      if (lados.includes('o')) borda(-half - 1.2, k, Math.PI / 2);
      if (lados.includes('l')) borda(half + 1.2, k, Math.PI / 2);
    }
  };
  // quarteirões de fora: só volume, poucas janelas acesas, somem na neblina
  m.cidadeDeFora = ({ n = 48, dist = 10, faixa = 18, hMin = 8, hMax = 34, cor = 0x23252c, janelaCor = 0xffc070, y = 0, angulos = null } = {}) => {
    const fachada = fachadaTexture();
    const escuro = std({ color: cor });
    for (let i = 0; i < n; i++) {
      const a = angulos ? angulos[0] + (i / n) * (angulos[1] - angulos[0]) : (i / n) * Math.PI * 2;
      // a arena é quadrada: conta a distância até a borda naquela direção (nas quinas é √2 maior), senão o
      // prédio de fundo, que não tem colisão, entra no canto do mapa e dá para atravessar
      const borda = half / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const r = borda + dist + Math.random() * faixa;
      const w = 7 + Math.random() * 6, h = hMin + Math.random() * (hMax - hMin);
      const mat = Math.random() < 0.6 ? escuro : (() => { const t = fachada.clone(); t.needsUpdate = true; t.repeat.set(w / 5, h / 7); return std({ map: t, color: 0x5c5a58 }); })();
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
      b.position.set(Math.cos(a) * r, y + h / 2, Math.sin(a) * r);
      b.rotation.y = -a;
      scene.add(b);
      if (Math.random() < 0.5) {
        const jan = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.3), new THREE.MeshBasicMaterial({ color: janelaCor }));
        jan.position.set(b.position.x - Math.cos(a) * (w / 2 + 0.02), y + 3 + Math.random() * (h - 5), b.position.z - Math.sin(a) * (w / 2 + 0.02));
        jan.lookAt(0, jan.position.y, 0);
        scene.add(jan);
      }
    }
  };

  // Mantém a posição dentro da arena e fora dos obstáculos (círculos e caixas)
  m.resolve = (pos, radius) => {
    pos.x = Math.max(-half + radius, Math.min(half - radius, pos.x));
    pos.z = Math.max(-half + radius, Math.min(half - radius, pos.z));
    for (const o of obstacles) {
      let dx = pos.x - o.x;
      const dz = pos.z - o.z;
      if (Math.abs(dx) < 1e-4 && Math.abs(dz) < 1e-4) dx = 1;
      const d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min) { pos.x = o.x + (dx / d) * min; pos.z = o.z + (dz / d) * min; }
    }
    for (const c of caixas) {
      const px = Math.max(c.x0, Math.min(c.x1, pos.x));
      const pz = Math.max(c.z0, Math.min(c.z1, pos.z));
      const dx = pos.x - px, dz = pos.z - pz;
      const d = Math.hypot(dx, dz);
      if (d >= radius) continue;
      if (d < 1e-5) {
        // centro dentro da caixa: sai pelo lado mais perto
        const saidas = [[c.x0 - radius - pos.x, 0], [c.x1 + radius - pos.x, 0], [0, c.z0 - radius - pos.z], [0, c.z1 + radius - pos.z]];
        saidas.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
        pos.x += saidas[0][0]; pos.z += saidas[0][1];
      } else {
        pos.x = px + (dx / d) * radius;
        pos.z = pz + (dz / d) * radius;
      }
    }
  };

  // Pontos de objetivo e de zumbi só onde o Rafael chega: um ponto que caiu dentro de um volume sólido
  // (prédio fechado, muro, carro) é empurrado para fora pelo lado mais perto; se ainda ficar preso, sai da lista.
  const preso = (q, r) => Math.abs(q.x) > half - r || Math.abs(q.z) > half - r
    || caixas.some((c) => q.x + r > c.x0 && q.x - r < c.x1 && q.z + r > c.z0 && q.z - r < c.z1)
    || obstacles.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < o.r + r);
  // Onde o Rafael consegue chegar andando: grade de 0,4 m com as caixas e os círculos de colisão engordados pelo
  // raio dele, inundada a partir do começo (0, 10). Ponto fora da área inundada (prédio sem porta, sala fechada,
  // vão entre muros) não serve para objetivo, ninho nem extração.
  const RAIO = 0.45, PASSO = 0.4;
  const andavel = () => {
    const n = Math.ceil((half * 2) / PASSO), cel = (v) => Math.floor((v + half) / PASSO);
    const fechado = new Uint8Array(n * n);
    const marcar = (x0, x1, z0, z1, dentro) => {
      for (let i = Math.max(0, cel(x0)); i <= Math.min(n - 1, cel(x1)); i++) {
        for (let k = Math.max(0, cel(z0)); k <= Math.min(n - 1, cel(z1)); k++) {
          if (dentro(-half + (i + 0.5) * PASSO, -half + (k + 0.5) * PASSO)) fechado[k * n + i] = 1;
        }
      }
    };
    for (const c of caixas) marcar(c.x0 - RAIO, c.x1 + RAIO, c.z0 - RAIO, c.z1 + RAIO, (x, z) => x > c.x0 - RAIO && x < c.x1 + RAIO && z > c.z0 - RAIO && z < c.z1 + RAIO);
    for (const o of obstacles) { const r = o.r + RAIO; marcar(o.x - r, o.x + r, o.z - r, o.z + r, (x, z) => Math.hypot(x - o.x, z - o.z) < r); }
    for (let i = 0; i < n; i++) { fechado[i] = fechado[(n - 1) * n + i] = fechado[i * n] = fechado[i * n + n - 1] = 1; }   // borda do mapa
    // começo: a célula livre mais perto de (0, 10)
    let ini = -1, melhor = Infinity;
    const ci = cel(0), ck = cel(10);
    for (let i = 0; i < n * n; i++) {
      if (fechado[i]) continue;
      const d = (i % n - ci) ** 2 + (Math.floor(i / n) - ck) ** 2;
      if (d < melhor) { melhor = d; ini = i; }
    }
    const chega = new Uint8Array(n * n);
    if (ini < 0) return () => true;
    const fila = [ini];
    chega[ini] = 1;
    while (fila.length) {
      const i = fila.pop(), x = i % n;
      for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) {
        if (j >= 0 && j < n * n && !fechado[j] && !chega[j]) { chega[j] = 1; fila.push(j); }
      }
    }
    // o ponto vale se ele ou uma célula colada nele (o ponto pode cair na beira de uma colisão) foi inundada
    return (p) => {
      const i = cel(p.x), k = cel(p.z);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const ii = i + a, kk = k + b;
        if (ii >= 0 && kk >= 0 && ii < n && kk < n && chega[kk * n + ii]) return true;
      }
      return false;
    };
  };
  const pontosAlcancaveis = () => {
    const alcanca = andavel();
    const ok = [];
    for (const q of pontos) {
      const p = { x: q.x, z: q.z };
      if (preso(p, 0.5)) m.resolve(p, 0.7);
      if (!preso(p, 0.5) && alcanca(p) && !ok.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 0.8)) ok.push(p);
    }
    m.pontosDescartados = pontos.length - ok.length;
    m.alcanca = alcanca;
    return ok;
  };

  // ambiente: { fundo, neblina: [perto, longe], hemi: [céu, chão, intensidade], lua: [cor, intensidade] }
  // no fim: sombra só nos objetos grandes, luzes viram dados seguidos por poucas luzes reais, malhas juntadas
  m.finalizar = (ambiente = {}) => {
    scene.updateMatrixWorld(true);
    aliviarSombras(scene);
    const luzes = criarLuzesProximas(scene);
    const lista = listaDeLuzes(luzes.virtuais);
    const chaos = [];
    // todo plano grande deitado no chão (calçadão, asfalto, gramado, pisos) recebe o mapa de luz
    scene.traverse((o) => {
      if (!o.isMesh || o.geometry.type !== 'PlaneGeometry' || o.parent !== scene) return;
      const p = o.geometry.parameters;
      const deitado = Math.abs(o.rotation.x + Math.PI / 2) < 0.01 && Math.abs(o.rotation.z) < 0.01 && Math.abs(o.rotation.y) < 0.01 && o.position.y < 0.1;
      if (o.userData.chao || (deitado && p.width * p.height > 30 && !o.material.transparent)) { o.userData.chao = true; chaos.push(o); }
    });
    assarChao(chaos, lista, caixas, obstacles, half + 30);
    const stats = juntarMalhas(scene, solidos, lista);
    if (m.horizonte) ambiente = { ...ambiente, fundo: new THREE.Color(m.horizonte).getHex() };
    return { half, obstacles, caixas, lamps, fogos, solidos, pontos: pontosAlcancaveis(), pontosDescartados: m.pontosDescartados, alcanca: m.alcanca, resolve: m.resolve, ambiente, luzes, stats };
  };
  return m;
}
