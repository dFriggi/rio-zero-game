// Briefing antes da missão: o mapa do Rio dominado, desenhado em código (canvas 2D), como uma carta tática.
// Uma vez, na carga: mar com linhas de profundidade, a costa do Rio (baía de Guanabara, Botafogo, Urca, as praias
// da Zona Sul, Niterói e as ilhas), o relevo com sombra e curvas de nível (Tijuca, Corcovado, Pão de Açúcar), ruas
// só onde é plano e as manchas de infecção em volta dos bairros tomados. A cada quadro: a infecção respira, as
// hordas (pontinhos) andam dentro das manchas, o Forte manda o pulso do rádio, a rota tracejada sai do Forte e o
// esquadrão anda por ela até o bairro da missão. A câmera começa na cidade inteira e aproxima no destino; aí entram
// o objetivo sorteado e o botão Partir (ou Enter).
//   new MapaRioScene(game, { story, fase, missao, onPartir(), onVoltar() })
import * as THREE from 'three';
import { MISSOES } from '../systems/Missao.js';
import { PHASES } from '../data/phases.js';
import { som } from '../core/Som.js';

// posições no mapa (0..1 do quadro), norte para cima: baía à direita, oceano embaixo
const BAIRROS = {
  1: { nome: 'Copacabana', x: 0.625, y: 0.735, r: 0.034 },
  2: { nome: 'Lapa', x: 0.618, y: 0.448, r: 0.024 },
  3: { nome: 'Santa Teresa', x: 0.582, y: 0.49, r: 0.026 },
  4: { nome: 'Maracanã', x: 0.45, y: 0.33, r: 0.036 },
  5: { nome: 'Pão de Açúcar', x: 0.695, y: 0.672, r: 0.021 },
  6: { nome: 'Cristo Redentor', x: 0.51, y: 0.585, r: 0.03 },
};
const FORTE = { x: 0.578, y: 0.794 };

// costa (do continente e de Niterói), lagoa e ilhas
const CONTINENTE = [[0, 0], [0.58, 0], [0.6, 0.1], [0.632, 0.2], [0.618, 0.3], [0.664, 0.36], [0.642, 0.42], [0.628, 0.5], [0.646, 0.56], [0.618, 0.6],
  [0.634, 0.64], [0.66, 0.646], [0.676, 0.66], [0.712, 0.664], [0.692, 0.686], [0.664, 0.69], [0.655, 0.71], [0.64, 0.745], [0.614, 0.776], [0.59, 0.79],
  [0.576, 0.802], [0.556, 0.792], [0.5, 0.8], [0.44, 0.806], [0.41, 0.8], [0.38, 0.82], [0.33, 0.832], [0.28, 0.85], [0.22, 0.86], [0, 0.88]];
const NITEROI = [[0.9, 0], [1, 0], [1, 0.78], [0.95, 0.73], [0.885, 0.68], [0.845, 0.6], [0.83, 0.5], [0.85, 0.4], [0.88, 0.3], [0.86, 0.18], [0.88, 0.08]];
const ILHAS = [[0.705, 0.085, 0.07, 0.035, 0.3], [0.52, 0.925, 0.012, 0.007, 0], [0.548, 0.94, 0.009, 0.005, 0.4], [0.76, 0.3, 0.012, 0.008, 0], [0.79, 0.2, 0.018, 0.01, 0.5]];
const LAGOA = [0.49, 0.722, 0.034, 0.024, 0.25];
// relevo: [x, y, raio x, raio y, giro, altura]
const MACICOS = [[0.36, 0.56, 0.15, 0.075, -0.35, 1], [0.505, 0.585, 0.045, 0.028, -0.5, 0.85], [0.3, 0.745, 0.04, 0.03, 0, 0.75],
  [0.402, 0.785, 0.02, 0.015, 0, 0.55], [0.565, 0.5, 0.03, 0.02, -0.4, 0.45], [0.7, 0.668, 0.012, 0.012, 0, 0.75], [0.681, 0.664, 0.01, 0.008, 0, 0.45],
  [0.97, 0.45, 0.04, 0.12, 0.2, 0.55], [0.93, 0.66, 0.03, 0.03, 0, 0.45], [0.2, 0.35, 0.12, 0.08, 0.2, 0.5]];
const NOMES = [['Baía de Guanabara', 0.75, 0.3, 1.1], ['Oceano Atlântico', 0.38, 0.93, 1.3], ['Niterói', 0.94, 0.56, 1], ['Floresta da Tijuca', 0.33, 0.52, 0.9],
  ['Lagoa', 0.49, 0.724, 0.75], ['Ipanema', 0.5, 0.785, 0.75], ['Leblon', 0.43, 0.792, 0.7], ['Centro', 0.6, 0.38, 0.8], ['Botafogo', 0.61, 0.615, 0.7],
  ['Tijuca', 0.47, 0.44, 0.75], ['São Conrado', 0.31, 0.82, 0.65], ['Ilha do Governador', 0.705, 0.085, 0.7]];

const CSS = `
.mapa-raiz { position: fixed; inset: 0; z-index: 20; background: #05070a; font-family: var(--rz-texto); color: var(--rz-branco); overflow: hidden; }
.mapa-raiz canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.mapa-topo { position: absolute; top: 28px; left: 32px; font-family: var(--rz-titulo); font-size: 11px; letter-spacing: 0.3em; text-transform: uppercase; color: var(--rz-cinza-claro); }
.mapa-topo b { display: block; margin-top: 6px; font-size: 22px; letter-spacing: 0.08em; color: var(--rz-branco); }
.mapa-medidor { display: block; width: 220px; height: 4px; margin-top: 12px; background: rgba(200, 40, 58, 0.55); }
.mapa-medidor i { display: block; height: 100%; background: var(--rz-verde); box-shadow: 0 0 8px rgba(183, 255, 59, 0.6); }
.mapa-painel { position: absolute; right: 32px; bottom: 32px; width: min(380px, calc(100% - 64px)); padding: 22px 24px; background: rgba(9, 10, 12, 0.88);
  border: 1px solid rgba(234, 234, 234, 0.08); box-shadow: inset 2px 0 0 var(--rz-verde); opacity: 0; transform: translateY(12px);
  transition: opacity 260ms cubic-bezier(0.23, 1, 0.32, 1), transform 260ms cubic-bezier(0.23, 1, 0.32, 1); }
.mapa-painel.mapa-visivel { opacity: 1; transform: none; }
.mapa-painel small { font-family: var(--rz-titulo); font-size: 10px; letter-spacing: 0.28em; text-transform: uppercase; color: var(--rz-verde); }
.mapa-painel h2 { margin: 8px 0 4px; font-family: var(--rz-titulo); font-size: 26px; letter-spacing: 0.04em; }
.mapa-painel h3 { margin: 14px 0 6px; font-family: var(--rz-titulo); font-size: 14px; color: #ffd23a; letter-spacing: 0.06em; }
.mapa-painel p { margin: 0; font-size: 13px; line-height: 1.5; color: var(--rz-cinza-claro); }
.mapa-dados { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 14px; border-top: 1px solid rgba(234, 234, 234, 0.08); }
.mapa-dados span { padding-top: 10px; font-size: 11px; color: var(--rz-cinza-claro); }
.mapa-dados b { display: block; margin-top: 3px; font-family: var(--rz-titulo); font-size: 15px; color: var(--rz-branco); font-variant-numeric: tabular-nums; }
.mapa-botoes { display: flex; gap: 10px; margin-top: 18px; }
.mapa-botoes button { cursor: pointer; padding: 11px 20px; border: 1px solid rgba(234, 234, 234, 0.25); background: transparent; color: var(--rz-branco);
  font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; transition: transform 120ms ease-out; }
.mapa-botoes button.mapa-partir { background: var(--rz-verde); border-color: var(--rz-verde); color: #0b0b0b; }
.mapa-botoes button:active { transform: scale(0.97); }
.mapa-legenda { position: absolute; left: 32px; bottom: 32px; display: grid; gap: 6px; font-size: 12px; color: var(--rz-cinza-claro); }
.mapa-legenda i { display: inline-block; width: 10px; height: 10px; margin-right: 8px; vertical-align: -1px; }
@media (prefers-reduced-motion: reduce) { .mapa-painel { transform: none; } }
`;

// ruído de valor (determinístico) para relevo e bordas das manchas
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function ruido(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, o = 4) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * ruido(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }

// contorno suave: curvas passando pelos pontos médios
function caminho(g, pts, S) {
  g.beginPath();
  const m = (i) => { const a = pts[i % pts.length], b = pts[(i + 1) % pts.length]; return [(a[0] + b[0]) / 2 * S, (a[1] + b[1]) / 2 * S]; };
  g.moveTo(...m(0));
  for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length]; g.quadraticCurveTo(p[0] * S, p[1] * S, ...m(i)); }
  g.closePath();
}
function terra(g, S) {
  caminho(g, CONTINENTE, S); g.fill(); caminho(g, NITEROI, S); g.fill();
  ILHAS.forEach(([x, y, rx, ry, a]) => { g.beginPath(); g.ellipse(x * S, y * S, rx * S, ry * S, a, 0, 7); g.fill(); });
}
function terraClip(g, S) {
  g.beginPath();
  const add = (pts) => {
    const m = (i) => { const a = pts[i % pts.length], b = pts[(i + 1) % pts.length]; return [(a[0] + b[0]) / 2 * S, (a[1] + b[1]) / 2 * S]; };
    g.moveTo(...m(0));
    for (let i = 1; i <= pts.length; i++) { const p = pts[i % pts.length]; g.quadraticCurveTo(p[0] * S, p[1] * S, ...m(i)); }
    g.closePath();
  };
  add(CONTINENTE); add(NITEROI);
  ILHAS.forEach(([x, y, rx, ry, a]) => { g.moveTo((x + rx * Math.cos(a)) * S, (y + rx * Math.sin(a)) * S); g.ellipse(x * S, y * S, rx * S, ry * S, a, 0, 7); });
  g.clip();
}

export class MapaRioScene {
  constructor(game, opts) {
    this.game = game;
    this.opts = opts;
  }

  init() {
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera();
    som.estadoMusica('cutscene');
    let css = document.getElementById('mapa-css');
    if (!css) { css = document.createElement('style'); css.id = 'mapa-css'; document.head.append(css); }
    css.textContent = CSS;
    const { story, fase, missao } = this.opts;
    this.alvo = BAIRROS[fase];
    this.feitas = story?.fasesConcluidas ?? 0;
    this.t = 0;
    this.raiz = document.createElement('div');
    this.raiz.className = 'mapa-raiz';
    this.canvas = document.createElement('canvas');
    const info = MISSOES[missao];
    const pct = Math.round(story?.reconquista ?? 0);
    const km = (Math.hypot(this.alvo.x - FORTE.x, this.alvo.y - FORTE.y) * 26).toFixed(1).replace('.', ',');   // o quadro tem uns 26 km
    const ameaca = ['Baixa', 'Média', 'Alta', 'Alta', 'Muito alta', 'Extrema'][fase - 1] ?? 'Alta';
    this.raiz.innerHTML = `
      <div class="mapa-topo">Rio de Janeiro · carta da Defesa Civil<b>${100 - pct}% da cidade tomada</b><span class="mapa-medidor"><i style="width:${pct}%"></i></span></div>
      <div class="mapa-legenda"><span><i style="background:#c8283a"></i>Tomado pelos infectados</span><span><i style="background:#b7ff3b"></i>Reconquistado</span><span><i style="background:#e8e0c8;border-radius:50%"></i>Forte de Copacabana (base)</span></div>
      <div class="mapa-painel"><small>Missão ${fase} · ${info.nome}</small><h2>${this.alvo.nome}</h2><p>${PHASES.find((f) => f.id === fase)?.briefing ?? 'Bairro tomado. O esquadrão entra, cumpre o objetivo e sai pela extração.'}</p>
        <h3>${info.titulo}</h3><p>${info.texto}</p>
        <div class="mapa-dados"><span>Distância<b>${km} km</b></span><span>Ameaça<b>${ameaca}</b></span><span>Ninhos<b>${PHASES.find((f) => f.id === fase)?.ninhos ?? (fase === 1 ? 3 : 4)}</b></span></div>
        <div class="mapa-botoes"><button type="button" class="mapa-partir">Partir</button><button type="button" class="mapa-voltar">Voltar à base</button></div></div>`;
    this.raiz.prepend(this.canvas);
    document.body.append(this.raiz);
    this.painel = this.raiz.querySelector('.mapa-painel');
    this.raiz.querySelector('.mapa-partir').addEventListener('click', () => this.partir());
    this.raiz.querySelector('.mapa-voltar').addEventListener('click', () => this.opts.onVoltar?.());
    if (document.pointerLockElement) document.exitPointerLock();
    this._tamanho();
    this._terreno = this._desenharTerreno();
    this._infeccao = this._desenharInfeccao();
    this._hordas = this._criarHordas();
  }

  partir() {
    if (this.saiu) return;
    this.saiu = true;
    som.ui('confirmar');
    this.opts.onPartir?.();
  }

  _tamanho() {
    const d = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = innerWidth * d;
    this.canvas.height = innerHeight * d;
    this._moldura = null;
  }

  // a carta inteira, desenhada uma vez (S x S)
  _desenharTerreno() {
    const S = 1800, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    // mar: azul quase preto, mais claro perto da costa
    const mar = g.createRadialGradient(0.62 * S, 0.62 * S, 0, 0.62 * S, 0.62 * S, 0.9 * S);
    mar.addColorStop(0, '#0d1a28'); mar.addColorStop(1, '#060b12');
    g.fillStyle = mar; g.fillRect(0, 0, S, S);
    // linhas de profundidade: a costa engordada várias vezes, cada vez mais apagada (a terra cobre o miolo)
    for (let k = 6; k >= 1; k--) {
      g.strokeStyle = `rgba(90, 140, 180, ${0.05 + (6 - k) * 0.012})`; g.lineWidth = k * 16; g.lineJoin = 'round';
      caminho(g, CONTINENTE, S); g.stroke(); caminho(g, NITEROI, S); g.stroke();
    }
    // altura do terreno numa grade baixa (os maciços com ruído por cima), só onde é terra
    const N = 420, mc = document.createElement('canvas'); mc.width = mc.height = N;
    const mg = mc.getContext('2d'); mg.fillStyle = '#fff'; terra(mg, N);
    mg.globalCompositeOperation = 'destination-out'; mg.beginPath(); mg.ellipse(LAGOA[0] * N, LAGOA[1] * N, LAGOA[2] * N, LAGOA[3] * N, LAGOA[4], 0, 7); mg.fill();
    const mask = mg.getImageData(0, 0, N, N).data;
    const alt = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i / N, y = j / N;
      let h = 0;
      for (const [mx, my, rx, ry, a, amp] of MACICOS) {
        const dx = x - mx, dy = y - my, ca = Math.cos(a), sa = Math.sin(a);
        const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
        h += amp * Math.exp(-(u * u + v * v) * 1.6);
      }
      h = h * (0.55 + 0.6 * fbm(x * 14, y * 14, 5)) + fbm(x * 40, y * 40, 3) * 0.04;
      alt[j * N + i] = mask[(j * N + i) * 4 + 3] > 127 ? h : -1;
    }
    // sombra do relevo (luz vindo do noroeste) e curvas de nível
    const rc = document.createElement('canvas'); rc.width = rc.height = N;
    const rg = rc.getContext('2d'), img = rg.createImageData(N, N), px = img.data;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
      const k = j * N + i, h = alt[k];
      if (h < 0) continue;
      const dx = alt[k + 1] - alt[k - 1], dy = alt[k + N] - alt[k - N];
      const luz = Math.max(0, Math.min(1, 0.55 - (dx + dy) * 9));
      const cota = Math.floor(h * 9);
      const curva = h > 0.08 && (Math.floor(alt[k + 1] * 9) !== cota || Math.floor(alt[k + N] * 9) !== cota);
      const verde = Math.min(1, h * 1.6);
      let r = 22 + luz * 26, gg = 25 + luz * 28 + verde * 12, b = 30 + luz * 20;
      if (curva) { r += 30; gg += 38; b += 28; }
      px[k * 4] = r; px[k * 4 + 1] = gg; px[k * 4 + 2] = b; px[k * 4 + 3] = 255;
    }
    rg.putImageData(img, 0, 0);
    g.save(); terraClip(g, S);
    g.fillStyle = '#16191f'; g.fillRect(0, 0, S, S);
    g.drawImage(rc, 0, 0, S, S);
    // ruas: blocos de quadras com direção própria em cada pedaço plano da cidade
    g.strokeStyle = 'rgba(200, 210, 220, 0.075)'; g.lineWidth = 1.2;
    const altura = (x, y) => (x < 0 || y < 0 || x >= 1 || y >= 1 ? -1 : alt[Math.floor(y * N) * N + Math.floor(x * N)]);
    for (let q = 0; q < 26; q++) {
      const qx = 0.05 + hash(q, 1) * 0.85, qy = 0.04 + hash(q, 2) * 0.82, giro = hash(q, 3) * 1.6, passo = 0.006 + hash(q, 4) * 0.004, raio = 0.06 + hash(q, 5) * 0.06;
      for (let k = -raio; k <= raio; k += passo) for (const eixo of [0, 1]) {
        g.beginPath();
        let fora = true;
        for (let s = -raio; s <= raio; s += passo / 2) {
          const a = eixo ? k : s, b = eixo ? s : k;
          const x = qx + a * Math.cos(giro) - b * Math.sin(giro), y = qy + a * Math.sin(giro) + b * Math.cos(giro);
          const h = altura(x, y), ok = h >= 0 && h < 0.16 && Math.hypot(a, b) < raio;
          if (ok && fora) g.moveTo(x * S, y * S); else if (ok) g.lineTo(x * S, y * S);
          fora = !ok;
        }
        g.stroke();
      }
    }
    // avenidas: Atlântica na beira da praia, Av. Brasil para o norte, Aterro do Flamengo, Radial Oeste, Vieira Souto
    g.strokeStyle = 'rgba(232, 224, 200, 0.18)'; g.lineWidth = 2.4;
    [[[0.576, 0.79], [0.61, 0.772], [0.64, 0.74], [0.652, 0.712]], [[0.62, 0.38], [0.58, 0.3], [0.56, 0.18], [0.5, 0.06], [0.42, 0]],
      [[0.64, 0.42], [0.628, 0.5], [0.64, 0.56], [0.62, 0.6]], [[0.62, 0.42], [0.55, 0.4], [0.47, 0.35], [0.38, 0.32], [0.2, 0.3]],
      [[0.556, 0.79], [0.5, 0.797], [0.44, 0.8]]].forEach((l) => { g.beginPath(); l.forEach(([x, y], i) => (i ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S))); g.stroke(); });
    g.restore();
    // a Lagoa por cima
    g.fillStyle = '#0c1824'; g.beginPath(); g.ellipse(LAGOA[0] * S, LAGOA[1] * S, LAGOA[2] * S, LAGOA[3] * S, LAGOA[4], 0, 7); g.fill();
    // linha de costa clara
    g.strokeStyle = 'rgba(160, 190, 210, 0.45)'; g.lineWidth = 2;
    caminho(g, CONTINENTE, S); g.stroke(); caminho(g, NITEROI, S); g.stroke();
    ILHAS.forEach(([x, y, rx, ry, a]) => { g.beginPath(); g.ellipse(x * S, y * S, rx * S, ry * S, a, 0, 7); g.stroke(); });
    g.beginPath(); g.ellipse(LAGOA[0] * S, LAGOA[1] * S, LAGOA[2] * S, LAGOA[3] * S, LAGOA[4], 0, 7); g.stroke();
    // marcos: Maracanã (anel), Cristo (cruz no alto), bondinho do Pão de Açúcar
    g.strokeStyle = 'rgba(232, 224, 200, 0.55)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(0.45 * S, 0.33 * S, 0.011 * S, 0.008 * S, 0, 0, 7); g.stroke();
    g.fillStyle = 'rgba(232, 224, 200, 0.75)'; g.fillRect(0.508 * S - 2, 0.578 * S - 9, 4, 18); g.fillRect(0.508 * S - 8, 0.578 * S - 4, 16, 4);
    g.setLineDash([5, 5]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0.662 * S, 0.652 * S); g.lineTo(0.681 * S, 0.664 * S); g.lineTo(0.7 * S, 0.668 * S); g.stroke(); g.setLineDash([]);
    // grade tática com letras e números
    g.strokeStyle = 'rgba(183, 255, 59, 0.06)'; g.lineWidth = 1;
    g.font = `600 ${S * 0.008}px "Space Grotesk", sans-serif`; g.fillStyle = 'rgba(183, 255, 59, 0.28)';
    for (let i = 1; i < 10; i++) {
      g.beginPath(); g.moveTo(i * S / 10, 0); g.lineTo(i * S / 10, S); g.stroke();
      g.beginPath(); g.moveTo(0, i * S / 10); g.lineTo(S, i * S / 10); g.stroke();
    }
    for (let i = 0; i < 10; i++) { g.fillText('ABCDEFGHIJ'[i], i * S / 10 + 6, S * 0.012); g.fillText(String(i + 1), 6, i * S / 10 + S * 0.022); }
    // nomes dos lugares (fracos, em itálico); os bairros das missões vêm por cima, a cada quadro
    g.textAlign = 'center';
    for (const [nome, x, y, k] of NOMES) {
      const agua = /Baía|Oceano/.test(nome);
      g.font = `italic 500 ${S * 0.0085 * k}px "Montserrat", sans-serif`;
      g.fillStyle = agua ? 'rgba(120, 160, 190, 0.45)' : 'rgba(234, 234, 234, 0.32)';
      g.fillText(agua ? nome.toUpperCase().split('').join(' ') : nome, x * S, y * S);
    }
    return c;
  }

  // manchas de infecção (vermelho, borda irregular) nos bairros tomados e verde nos retomados
  _desenharInfeccao() {
    const S = 900, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    g.save(); terraClip(g, S);
    // fundo vermelho fraco: a cidade toda está tomada, menos o que já foi retomado
    g.fillStyle = 'rgba(160, 20, 36, 0.13)'; g.fillRect(0, 0, S, S);
    const mancha = (b, cor, escala) => {
      g.beginPath();
      for (let a = 0; a <= 64; a++) {
        const ang = (a / 64) * Math.PI * 2, r = b.r * escala * (0.75 + 0.55 * fbm(Math.cos(ang) * 2 + b.x * 30, Math.sin(ang) * 2 + b.y * 30, 4));
        const x = (b.x + Math.cos(ang) * r) * S, y = (b.y + Math.sin(ang) * r) * S;
        if (a) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      g.fillStyle = cor; g.fill();
    };
    for (const [n, b] of Object.entries(BAIRROS)) {
      if (+n <= this.feitas) {
        g.globalCompositeOperation = 'destination-out'; mancha(b, '#000', 2.4);
        g.globalCompositeOperation = 'source-over'; mancha(b, 'rgba(183, 255, 59, 0.18)', 2.2);
      } else { mancha(b, 'rgba(200, 30, 48, 0.22)', 2.6); mancha(b, 'rgba(220, 40, 58, 0.3)', 1.5); }
    }
    // em volta do Forte a área é segura
    g.globalCompositeOperation = 'destination-out'; mancha({ x: FORTE.x, y: FORTE.y, r: 0.02 }, '#000', 1);
    g.restore();
    return c;
  }

  // hordas: pontinhos que vagam dentro das manchas dos bairros tomados
  _criarHordas() {
    const l = [];
    for (const [n, b] of Object.entries(BAIRROS)) {
      if (+n <= this.feitas) continue;
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * b.r * 1.9;
        l.push({ b, x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, dir: Math.random() * 6.28, v: 0.0016 + Math.random() * 0.002 });
      }
    }
    return l;
  }

  update(dt) {
    this.t += dt;
    if (this.t > 2.6 && !this.painel.classList.contains('mapa-visivel')) { this.painel.classList.add('mapa-visivel'); som.stinger('novo'); }
    if (this.game.input.wasPressed('Enter') && this.t > 1) this.partir();
    for (const h of this._hordas) {
      h.dir += (Math.random() - 0.5) * 2.4 * dt;
      h.x += Math.cos(h.dir) * h.v * dt; h.y += Math.sin(h.dir) * h.v * dt;
      if (Math.hypot(h.x - h.b.x, h.y - h.b.y) > h.b.r * 2) h.dir = Math.atan2(h.b.y - h.y, h.b.x - h.x);   // volta para dentro
    }
    this._desenhar();
  }

  // vinheta, linhas de varredura e grão, no tamanho da tela (refeito só quando a tela muda)
  _desenharMoldura(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.75)');
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    // grão: pontinhos claros e escuros espalhados
    for (let i = 0; i < (W * H) / 90; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)'; g.fillRect(Math.random() * W, Math.random() * H, 1, 1); }
    return c;
  }

  // Enquadramento final do briefing: o pedaço da tela livre (fora do painel e da barra do topo), o zoom em que
  // o destino e o Forte cabem juntos nele e o ponto da carta que fica no meio. Se os dois não cabem nem no zoom
  // mais aberto, o destino ganha: ele fica sempre dentro da área livre, com folga.
  _enquadrar(W, H, d) {
    const chave = `${W}x${H}`;
    if (this._quadro?.chave === chave) return this._quadro.f;
    const painel = W > 700 * d ? (380 + 64) * d : 0;
    const x0 = 24 * d, x1 = W - painel - 24 * d, y0 = 80 * d, y1 = H - (painel ? 32 : 300) * d;
    const aw = x1 - x0, ah = y1 - y0, sx = (x0 + x1) / 2, sy = (y0 + y1) / 2;
    const a = this.alvo;
    const dx = Math.abs(a.x - FORTE.x) + a.r * 2, dy = Math.abs(a.y - FORTE.y) + a.r * 2;
    const max = Math.max(W, H) * 1.8, min = Math.max(W, H) * 1.0;
    const lado = Math.max(min, Math.min(max, (aw * 0.8) / dx, (ah * 0.8) / dy));
    // centro entre os dois, puxado para o destino; depois o destino é empurrado para dentro da área livre
    let x = a.x * 0.55 + FORTE.x * 0.45, y = a.y * 0.55 + FORTE.y * 0.45;
    const folgaX = Math.min(aw / 2, aw / 2 - a.r * lado - 40 * d) / lado, folgaY = Math.min(ah / 2, ah / 2 - a.r * lado - 40 * d) / lado;
    x = Math.max(a.x - folgaX, Math.min(a.x + folgaX, x));
    y = Math.max(a.y - folgaY, Math.min(a.y + folgaY, y));
    const f = { lado, x, y, sx, sy };
    this._quadro = { chave, f };
    return f;
  }

  _desenhar() {
    const c = this.canvas, g = c.getContext('2d'), W = c.width, H = c.height, t = this.t;
    const d = W / innerWidth;
    // câmera do mapa: da cidade inteira até perto do bairro (ease-in-out forte)
    const u = Math.min(1, Math.max(0, (t - 0.4) / 2.2));
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const f = this._enquadrar(W, H, d);
    const lado = Math.max(W, H) * 1.05 + (f.lado - Math.max(W, H) * 1.05) * e;
    const cx = 0.56 + (f.x - 0.56) * e, cy = 0.55 + (f.y - 0.55) * e;
    const sx = W / 2 + (f.sx - W / 2) * e, sy = H / 2 + (f.sy - H / 2) * e;
    const ox = sx - cx * lado, oy = sy - cy * lado;
    const P = (x, y) => [ox + x * lado, oy + y * lado];
    g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);
    g.drawImage(this._terreno, ox, oy, lado, lado);
    // infecção respirando
    g.globalAlpha = 0.85 + Math.sin(t * 1.6) * 0.15;
    g.drawImage(this._infeccao, ox, oy, lado, lado);
    g.globalAlpha = 1;
    // hordas
    g.fillStyle = 'rgba(255, 70, 86, 0.85)';
    const pr = Math.max(1.5 * d, lado * 0.0011);
    for (const h of this._hordas) { const [x, y] = P(h.x, h.y); g.fillRect(x - pr / 2, y - pr / 2, pr, pr); }
    // bairros das missões
    for (const [n, b] of Object.entries(BAIRROS)) {
      const id = +n, livre = id <= this.feitas, alvo = b === this.alvo;
      const [x, y] = P(b.x, b.y), r = b.r * lado;
      if (alvo) {
        // mira em cantoneiras sobre o destino e anel que se abre
        const k = (t * 0.7) % 1, q = r * 1.5, l = q * 0.4;
        g.beginPath(); g.arc(x, y, r * (1 + k * 1.6), 0, 7); g.strokeStyle = `rgba(255, 90, 106, ${0.9 * (1 - k)})`; g.lineWidth = 2 * d; g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2 * d;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => { g.beginPath(); g.moveTo(x + sx * q, y + sy * (q - l)); g.lineTo(x + sx * q, y + sy * q); g.lineTo(x + sx * (q - l), y + sy * q); g.stroke(); });
      }
      g.beginPath(); g.arc(x, y, Math.max(4 * d, r * 0.18), 0, 7);
      g.fillStyle = livre ? '#b7ff3b' : alvo ? '#ff5a6a' : 'rgba(220, 50, 70, 0.9)'; g.fill();
      // nome numa etiqueta escura (nunca solto em cima do mapa)
      const fs = Math.min(15 * d, Math.max(11 * d, lado * 0.0075));
      g.font = `700 ${fs}px "Space Grotesk", sans-serif`;
      g.textAlign = 'center';
      const txt = b.nome.toUpperCase(), larg = g.measureText(txt).width + fs;
      const ey = y - r * 1.5 - fs * 1.9;
      g.fillStyle = 'rgba(5, 7, 10, 0.8)'; g.fillRect(x - larg / 2, ey, larg, fs * 1.5);
      g.fillStyle = livre ? '#b7ff3b' : alvo ? '#ff5a6a' : 'rgba(200, 40, 58, 0.9)'; g.fillRect(x - larg / 2, ey, 2 * d, fs * 1.5);
      g.fillStyle = livre ? '#b7ff3b' : alvo ? '#ffffff' : 'rgba(234, 234, 234, 0.8)';
      g.fillText(txt, x, ey + fs * 1.08);
      if (livre) { g.font = `600 ${fs * 0.7}px "Space Grotesk", sans-serif`; g.fillText('RETOMADO', x, y + r * 0.18 + fs * 1.4); }
    }
    // Forte: pulso do rádio
    const [fx, fy] = P(FORTE.x, FORTE.y), [ax, ay] = P(this.alvo.x, this.alvo.y);
    for (let i = 0; i < 2; i++) {
      const k = (t * 0.5 + i * 0.5) % 1;
      g.beginPath(); g.arc(fx, fy, (8 + k * 60) * d, 0, 7); g.strokeStyle = `rgba(232, 224, 200, ${0.5 * (1 - k)})`; g.lineWidth = 1.5 * d; g.stroke();
    }
    // rota tracejada que vai sendo desenhada e o esquadrão andando nela
    const prog = Math.min(1, Math.max(0, (t - 1.2) / 1.6));
    const mx = (fx + ax) / 2 + (ay - fy) * 0.25, my = (fy + ay) / 2 - (ax - fx) * 0.25;
    const ponto = (s) => { const a = (1 - s) ** 2, b = 2 * (1 - s) * s, cc = s * s; return [a * fx + b * mx + cc * ax, a * fy + b * my + cc * ay]; };
    g.setLineDash([10 * d, 8 * d]); g.lineDashOffset = -t * 30 * d;
    g.strokeStyle = '#b7ff3b'; g.lineWidth = 2.5 * d; g.shadowColor = 'rgba(183, 255, 59, 0.6)'; g.shadowBlur = 8 * d;
    g.beginPath(); g.moveTo(fx, fy);
    for (let i = 1; i <= 40 * prog; i++) g.lineTo(...ponto(i / 40));
    g.stroke(); g.setLineDash([]); g.shadowBlur = 0;
    if (prog >= 1) {
      const s = ((t - 2.8) * 0.18) % 1, [sx, sy] = ponto(s), [nx, ny] = ponto(Math.min(1, s + 0.01));
      g.save(); g.translate(sx, sy); g.rotate(Math.atan2(ny - sy, nx - sx));
      g.fillStyle = '#b7ff3b'; g.beginPath(); g.moveTo(9 * d, 0); g.lineTo(-6 * d, -6 * d); g.lineTo(-3 * d, 0); g.lineTo(-6 * d, 6 * d); g.closePath(); g.fill();
      g.restore();
    }
    g.beginPath(); g.arc(fx, fy, 7 * d, 0, 7); g.fillStyle = '#e8e0c8'; g.fill();
    g.beginPath(); g.arc(fx, fy, 3 * d, 0, 7); g.fillStyle = '#05070a'; g.fill();
    g.font = `700 ${12 * d}px "Space Grotesk", sans-serif`;
    g.textAlign = 'center';
    g.fillStyle = '#e8e0c8'; g.fillText('FORTE · BASE', fx, fy + 24 * d);
    // rosa dos ventos e escala, fixas na tela
    const rx = W - 60 * d, ry = 70 * d;
    g.strokeStyle = 'rgba(234, 234, 234, 0.4)'; g.lineWidth = 1 * d;
    g.beginPath(); g.arc(rx, ry, 22 * d, 0, 7); g.stroke();
    g.fillStyle = '#b7ff3b'; g.beginPath(); g.moveTo(rx, ry - 20 * d); g.lineTo(rx + 5 * d, ry); g.lineTo(rx - 5 * d, ry); g.closePath(); g.fill();
    g.fillStyle = 'rgba(234, 234, 234, 0.4)'; g.beginPath(); g.moveTo(rx, ry + 20 * d); g.lineTo(rx + 5 * d, ry); g.lineTo(rx - 5 * d, ry); g.closePath(); g.fill();
    g.font = `700 ${11 * d}px "Space Grotesk", sans-serif`; g.fillStyle = '#e8e0c8'; g.fillText('N', rx, ry - 28 * d);
    const kmPx = lado / 26, ex = W - 60 * d - kmPx * 2, eyy = 118 * d;
    g.fillStyle = 'rgba(234, 234, 234, 0.6)'; g.fillRect(ex, eyy, kmPx * 2, 2 * d); g.fillRect(ex, eyy - 4 * d, 1 * d, 6 * d); g.fillRect(ex + kmPx * 2, eyy - 4 * d, 1 * d, 6 * d);
    g.font = `500 ${10 * d}px "Montserrat", sans-serif`; g.fillText('2 km', ex + kmPx, eyy + 14 * d);
    // moldura por cima de tudo
    if (!this._moldura || this._moldura.width !== W || this._moldura.height !== H) this._moldura = this._desenharMoldura(W, H);
    g.drawImage(this._moldura, 0, 0);
  }

  render(r) { r.render(this.scene, this.cam); }
  resize() { this._tamanho(); }
  dispose() { this.raiz?.remove(); }
}
