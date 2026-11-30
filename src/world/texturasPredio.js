// Texturas da fachada dos prédios, desenhadas em canvas e guardadas em cache (todos os prédios dividem as mesmas).
// Referência de forma e desgaste: sobrados da Lapa e da Rua do Lavradio, prédios baixos de Copacabana.
//   parede   reboco pintado na escala real: o ladrilho tem 3 m de largura e 2 andares de altura (UV em metros,
//            uvMundo). Grão, retoque de tinta, faixa escura e escorrido descendo do friso, sujeira no pé.
//   janelas  atlas 4x2 (caixilho claro, cortina, persiana de enrolar, vidro quebrado, grade, madeira colonial),
//            com um segundo mapa só da luz que passa (janela acesa e TV).
//   marcas   atlas 4x2 com transparência: escorrido, mancha de umidade, reboco descascado mostrando o tijolo e
//            pichação abstrata (rabisco e letra bolha, sem palavra nenhuma).
//   gradil   ferro vazado recortado pelo alfa (sacada colonial e varanda moderna): 2 triângulos no lugar de barras.
//   ar       frente do ar-condicionado de janela; telha capa-canal do casarão.
//   pastilha cerâmica de 3 cm em faixas (prédio modernista de Copacabana) e cobogó vazado da área de serviço.
//   concreto  concreto aparente de fôrma de tábua, com furo de tirante e mancha de limo (Biovida, no Corcovado).
//   placa     atlas 4 x 1 de placas de aviso pregadas na parede (acesso restrito, risco biológico, Biovida, máscara).
import * as THREE from 'three';
import { texturaImagem, relevoDe } from './texturasImagem.js';

const rnd = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

// ruído de valor que fecha nas bordas (a textura repete sem emenda)
function ruido(W, H, cel, r) {
  const gw = Math.max(1, Math.round(W / cel)), gh = Math.max(1, Math.round(H / cel));
  const g = Array.from({ length: gw * gh }, r);
  const v = (a, b) => g[(((b % gh) + gh) % gh) * gw + (((a % gw) + gw) % gw)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = (x / W) * gw, fy = (y / H) * gh, ix = Math.floor(fx), iy = Math.floor(fy), tx = s(fx - ix), ty = s(fy - iy);
    const a = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * tx;
    const b = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * tx;
    return a + (b - a) * ty;
  };
}

function tela(W, H) { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }
function textura(c, { cor = true, repetir = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (cor) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// As texturas grandes são geradores (function*): cada yield é uma linha pronta. Assim o jogo pode adiantá-las
// em fatias curtas enquanto está parado (menu, prólogo) sem travar o quadro, e quem precisa delas na hora só
// termina o que faltou (drenar).
function drenar(it) {
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

// mapa normal (relevo) a partir das alturas 0..1
function* normalDePassos(alt, W, H, forca, fecha = true) {
  const c = tela(W, H), g = c.getContext('2d'), img = g.createImageData(W, H);
  const cl = (v, n) => (fecha ? ((v % n) + n) % n : Math.max(0, Math.min(n - 1, v)));
  const h = (x, y) => alt[cl(y, H) * W + cl(x, W)];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * forca, dy = (h(x, y + 1) - h(x, y - 1)) * forca, l = Math.hypot(dx, dy, 1), i = (y * W + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    yield;
  }
  g.putImageData(img, 0, 0);
  return textura(c, { cor: false, repetir: fecha });
}
const normalDe = (...a) => drenar(normalDePassos(...a));

// --- parede ---------------------------------------------------------------------------------------
// 512 x 1024: dois andares empilhados (cada um com a faixa escura em cima e a poeira no pé), escorridos diferentes
let PAREDE = null, paredeIt = null;
function parede() {
  if (PAREDE) return PAREDE;
  paredeIt ??= paredePassos();
  return drenar(paredeIt);
}
function* paredePassos() {
  const W = 512, H = 1024, A = H / 2, r = rnd(4242);
  const n1 = ruido(W, H, 160, r), n2 = ruido(W, H, 40, r), n3 = ruido(W, H, 8, r), retoque = ruido(W, H, 110, r);
  const esc = new Float32Array(W * H);
  for (let andar = 0; andar < 2; andar++) for (let k = 0; k < 10; k++) {   // escorrido: desce do friso, afinando
    const x0 = r() * W, larg = 6 + r() * 14, comp = A * (0.08 + r() * r() * 0.5), forca = 0.2 + r() * 0.4, fase = r() * 6;
    for (let y = 0; y < comp; y++) {
      const cx = x0 + Math.sin(y * 0.025 + fase) * 3, fade = Math.pow(1 - y / comp, 1.3) * forca, lw = larg * (1 - (y / comp) * 0.6);
      for (let dx = -Math.ceil(lw); dx <= Math.ceil(lw); dx++) {
        const x = (((Math.round(cx) + dx) % W) + W) % W, i = (andar * A + y) * W + x;
        const q = Math.max(0, 1 - (dx / lw) ** 2);
        esc[i] = Math.max(esc[i], q * q * fade);
      }
    }
  }
  const racha = new Uint8Array(W * H);
  for (let k = 0; k < 4; k++) {   // rachaduras finas descendo tortas
    let x = r() * W, y = r() * H;
    for (let i = 0; i < 90; i++) { x += (r() - 0.5) * 3.2; y += r() * 2; racha[(Math.floor(y) % H) * W + ((Math.floor(x) % W) + W) % W] = 1; }
  }
  const c = tela(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), alt = new Float32Array(W * H);
  for (let y = 0; y < H; y++, yield) for (let x = 0; x < W; x++) {
    const i = y * W + x, t = (y % A) / A;   // t: 0 logo abaixo do friso, 1 no pé do andar
    let v = 0.9 + (n1(x, y) - 0.5) * 0.16 + (n2(x, y) - 0.5) * 0.06 + (n3(x, y) - 0.5) * 0.04 + (r() - 0.5) * 0.035;
    if (retoque(x, y) > 0.66) v *= 1.04;   // retoque de tinta mais nova, com a borda marcada
    let sujo = esc[i] * 0.6 + Math.exp(-t / 0.045) * 0.3;
    if (t > 0.82) sujo += Math.pow((t - 0.82) / 0.18, 1.5) * (0.22 + n3(x, y) * 0.22);
    sujo = Math.min(0.85, sujo);
    let R = 238 * v * (1 - sujo) + 70 * sujo, G = 233 * v * (1 - sujo) + 73 * sujo, B = 224 * v * (1 - sujo) + 62 * sujo;
    let a = 0.5 + (n3(x, y) - 0.5) * 0.14 + (r() - 0.5) * 0.06;
    if (racha[i]) { R *= 0.5; G *= 0.5; B *= 0.5; a = 0.12; }
    img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = 255;
    alt[i] = a;
  }
  g.putImageData(img, 0, 0);
  PAREDE = { map: textura(c), normal: yield* normalDePassos(alt, W, H, 2.2) };
  return PAREDE;
}
const PAREDES = new Map();
// material da parede (um por cor); a peça precisa do uvMundo para a textura sair na escala certa
export function paredeMat(cor) {
  const k = new THREE.Color(cor).getHex();
  if (!PAREDES.has(k)) {
    const t = parede();
    PAREDES.set(k, new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.7, 0.7), color: k, roughness: 0.93 }));
  }
  return PAREDES.get(k);
}
// UV em metros numa caixa alinhada aos eixos: largura (3 m) por ladrilho e alturaAndar * 2 de altura, contando
// de yBase (o pé do térreo ou o piso do 1º andar). A textura continua de uma peça para a vizinha na mesma face.
export function uvMundo(malha, alturaAndar, yBase = 0, largura = 3) {
  const geo = malha.geometry, pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, p = malha.position;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + p.x, wy = pos.getY(i) + p.y, wz = pos.getZ(i) + p.z, nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    if (Math.abs(ny) > 0.5) uv.setXY(i, wx / largura, wz / largura);
    else uv.setXY(i, (nz > 0.5 ? wx : nz < -0.5 ? -wx : nx > 0.5 ? -wz : wz) / largura, (wy - yBase) / (alturaAndar * 2));
  }
  uv.needsUpdate = true;
  return malha;
}

// --- atlas de janelas -----------------------------------------------------------------------------
// celula(geo, i, colunas, linhas): o uv 0..1 da peça passa a cobrir só a célula i do atlas (contando da esquerda,
// de cima para baixo), com uma margem pequena para a mipmap não puxar a vizinha
export function celula(geo, i, colunas = 4, linhas = 2) {
  const uv = geo.attributes.uv, c = i % colunas, l = Math.floor(i / colunas), m = 0.012;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (c + m + uv.getX(k) * (1 - 2 * m)) / colunas, (linhas - 1 - l + m + uv.getY(k) * (1 - 2 * m)) / linhas);
  uv.needsUpdate = true;
  return geo;
}

function vidroDesenho(g, x, y, w, h, luz) {
  const gr = g.createLinearGradient(x, y, x + w * 0.6, y + h);
  if (luz) { gr.addColorStop(0, '#ffcf8a'); gr.addColorStop(1, '#b8743a'); g.fillStyle = gr; g.fillRect(x, y, w, h); return; }
  gr.addColorStop(0, '#2c3743'); gr.addColorStop(0.45, '#131a22'); gr.addColorStop(1, '#090c11');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = 'rgba(175, 195, 215, 0.12)';
  g.beginPath(); g.moveTo(x + w * 0.25, y); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.1, y + h); g.lineTo(x - w * 0.15, y + h); g.fill();
  g.restore();
}
function caixilhoDesenho(g, x, y, w, h, cols, linhas, cor, e, luz, cortes = null) {
  g.fillStyle = luz ? '#000' : cor;
  g.fillRect(x, y, w, e); g.fillRect(x, y + h - e, w, e); g.fillRect(x, y, e, h); g.fillRect(x + w - e, y, e, h);
  for (let c = 1; c < cols; c++) g.fillRect(x + (w * c) / cols - e / 2, y, e, h);
  const ys = cortes ?? Array.from({ length: linhas - 1 }, (_, k) => (k + 1) / linhas);
  for (const t of ys) g.fillRect(x, y + h * t - e * 0.4, w, e * 0.8);
  if (luz) return;
  g.fillStyle = 'rgba(0,0,0,0.25)';   // sombra embaixo de cada travessa
  for (const t of ys) g.fillRect(x + e, y + h * t + e * 0.4, w - 2 * e, 2);
  g.fillRect(x + e, y + e, w - 2 * e, 2);
}
function cortinaDesenho(g, x, y, w, h, cor, abertura, luz) {
  const n = 10, base = new THREE.Color(luz ? '#ffd9a0' : cor);
  const meio = w * abertura;
  const faixa = (x0, larg) => {
    for (let k = 0; k < n; k++) {
      const px = x0 + (larg * k) / n, gr = g.createLinearGradient(px, 0, px + larg / n, 0);
      const esc = base.clone().multiplyScalar(luz ? 0.55 : 0.6), cla = base.clone().multiplyScalar(luz ? 1 : 1.05);
      gr.addColorStop(0, `#${esc.getHexString()}`); gr.addColorStop(0.5, `#${cla.getHexString()}`); gr.addColorStop(1, `#${esc.getHexString()}`);
      g.fillStyle = gr; g.fillRect(px, y, larg / n + 1, h);
    }
  };
  if (meio > 0) { vidroDesenho(g, x + (w - meio) / 2, y, meio, h, luz); if (!luz) { g.fillStyle = 'rgba(40,30,20,0.6)'; g.fillRect(x + (w - meio) / 2, y, meio, h); } }
  faixa(x, (w - meio) / 2); faixa(x + (w + meio) / 2, (w - meio) / 2);
}
function persianaDesenho(g, x, y, w, h, luz, r) {
  if (luz) {   // só a luz que passa pelas frestas entre as ripas
    g.fillStyle = '#000'; g.fillRect(x, y, w, h);
    g.fillStyle = '#6a4420'; for (let yy = y + 8; yy < y + h; yy += 9) g.fillRect(x, yy, w, 1);
    return;
  }
  for (let yy = y; yy < y + h; yy += 9) {
    const v = 0.78 + r() * 0.08, sujo = (yy - y) / h * 0.12;
    g.fillStyle = `rgb(${(190 * (v - sujo)) | 0},${(192 * (v - sujo)) | 0},${(186 * (v - sujo)) | 0})`;
    g.fillRect(x, yy, w, 9);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, yy, w, 1);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, yy + 7, w, 2);
  }
  const gr = g.createLinearGradient(0, y, 0, y + h);   // sujeira escorrendo nas ripas
  gr.addColorStop(0, 'rgba(60,55,45,0.05)'); gr.addColorStop(1, 'rgba(60,55,45,0.3)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
// celulas: 0 vidro, 1 cortina vinho, 2 cortina bege aberta, 3 persiana 60%, 4 persiana fechada, 5 quebrada,
// 6 grade de segurança com cortina, 7 janela de madeira colonial (vidrinhos em cima, veneziana embaixo)
export const JANELA = { vidro: 0, cortina: 1, aberta: 2, persiana: 3, fechada: 4, quebrada: 5, grade: 6, madeira: 7 };
function desenharJanelas(luz) {
  const S = 256, c = tela(S * 4, S * 2), g = c.getContext('2d'), r = rnd(777);
  g.fillStyle = luz ? '#000' : '#1a1c20'; g.fillRect(0, 0, c.width, c.height);
  const branco = '#e6e3da', alu = '#a9aba7', e = 9;
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * S, y = Math.floor(i / 4) * S;
    g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip();
    if (i === 0) { vidroDesenho(g, x, y, S, S, luz); caixilhoDesenho(g, x, y, S, S, 3, 2, branco, e, luz, [0.34]); }
    if (i === 1) { cortinaDesenho(g, x, y, S, S, '#7a2632', 0, luz); caixilhoDesenho(g, x, y, S, S, 3, 2, branco, e, luz, [0.34]); }
    if (i === 2) { cortinaDesenho(g, x, y, S, S, '#cbb994', 0.3, luz); caixilhoDesenho(g, x, y, S, S, 2, 1, alu, e + 2, luz); }
    if (i === 3) {
      vidroDesenho(g, x, y, S, S, luz); caixilhoDesenho(g, x, y, S, S, 3, 1, branco, e, luz);
      persianaDesenho(g, x + e, y, S - 2 * e, S * 0.6, luz, r);
      g.fillStyle = luz ? '#000' : '#8e908a'; g.fillRect(x, y, S, 16);   // caixa da persiana
    }
    if (i === 4) {
      persianaDesenho(g, x, y, S, S, luz, r);
      g.fillStyle = luz ? '#000' : '#8e908a'; g.fillRect(x, y, S, 16);
      if (!luz) { g.save(); g.translate(x + S * 0.6, y + S * 0.7); g.rotate(0.08); g.fillStyle = '#9a9c96'; g.fillRect(-S * 0.4, 0, S * 0.8, 9); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(-S * 0.4, 9, S * 0.8, 3); g.restore(); }   // ripa torta
    }
    if (i === 5) {
      vidroDesenho(g, x, y, S, S, luz);
      if (!luz) {   // furos com cacos pontudos e trincas saindo
        [[0.3, 0.62, 48], [0.78, 0.24, 30]].forEach(([fx, fy, raio]) => {
          const cx = x + fx * S, cy = y + fy * S;
          g.fillStyle = '#030405'; g.beginPath();
          for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, rr = raio * (k % 2 ? 0.35 + r() * 0.3 : 0.8 + r() * 0.4); g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
          g.fill();
          g.strokeStyle = 'rgba(210, 225, 235, 0.55)'; g.lineWidth = 1.2;
          for (let k = 0; k < 9; k++) { const a = r() * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * raio * 0.7, cy + Math.sin(a) * raio * 0.7); g.lineTo(cx + Math.cos(a + (r() - 0.5) * 0.3) * raio * 2.6, cy + Math.sin(a) * raio * 2.6); g.stroke(); }
        });
      }
      caixilhoDesenho(g, x, y, S, S, 3, 2, branco, e, luz, [0.34]);
    }
    if (i === 6) {
      cortinaDesenho(g, x, y, S, S, '#a8323a', 0.15, luz);
      caixilhoDesenho(g, x, y, S, S, 2, 1, branco, e, luz);
      g.fillStyle = luz ? '#000' : '#eeece6';   // grade de segurança: barras e duas travessas com arco
      for (let k = 1; k < 10; k++) g.fillRect(x + (S * k) / 10 - 2.5, y, 5, S);
      [0.2, 0.8].forEach((t) => g.fillRect(x, y + S * t - 3, S, 6));
      g.strokeStyle = luz ? '#000' : '#eeece6'; g.lineWidth = 4;
      for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + (S * (k * 2 + 1)) / 10, y + S * 0.2, S / 10, 0, Math.PI); g.stroke(); }
    }
    if (i === 7) {
      const madeira = '#2f4d3c', em = 12;
      vidroDesenho(g, x, y, S, S * 0.42, luz);
      caixilhoDesenho(g, x, y, S, S * 0.42, 3, 2, madeira, em, luz);
      if (luz) { g.fillStyle = '#000'; g.fillRect(x, y + S * 0.42, S, S * 0.58); g.fillStyle = '#5a3a1a'; for (let yy = y + S * 0.45; yy < y + S; yy += 10) g.fillRect(x + em, yy, S - 2 * em, 1); }
      else {
        g.fillStyle = madeira; g.fillRect(x, y + S * 0.42, S, S * 0.58);
        for (let yy = y + S * 0.45; yy < y + S - em; yy += 10) {   // veneziana: palhetas inclinadas
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x + em, yy, S - 2 * em, 3);
          g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + em, yy + 7, S - 2 * em, 3);
        }
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + S / 2 - 2, y + S * 0.42, 4, S * 0.58);   // junta das duas folhas
        for (let k = 0; k < 70; k++) { g.fillStyle = r() < 0.5 ? 'rgba(120, 90, 60, 0.6)' : 'rgba(200, 200, 180, 0.25)'; g.fillRect(x + r() * S, y + r() * S, 2 + r() * 8, 1 + r() * 3); }   // tinta gasta
      }
    }
    if (!luz) { const gr = g.createLinearGradient(0, y, 0, y + S); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,36,30,0.18)'); g.fillStyle = gr; g.fillRect(x, y, S, S); }   // poeira
    g.restore();
  }
  return textura(c, { cor: true, repetir: false });
}
let JANELAS = null;
// materiais das janelas: normal, acesa (luz quente atrás da cortina) e TV (luz azulada)
export function janelaMats() {
  if (JANELAS) return JANELAS;
  const map = desenharJanelas(false), luz = desenharJanelas(true);
  JANELAS = {
    normal: new THREE.MeshStandardMaterial({ map, roughness: 0.35, metalness: 0.2 }),
    acesa: new THREE.MeshStandardMaterial({ map, emissiveMap: luz, emissive: 0xffb860, emissiveIntensity: 1, roughness: 0.4 }),
    tv: new THREE.MeshStandardMaterial({ map, emissiveMap: luz, emissive: 0x6a9aff, emissiveIntensity: 0.7, roughness: 0.4 }),
  };
  return JANELAS;
}

// --- atlas de marcas ------------------------------------------------------------------------------
// celulas: 0 escorrido curto (embaixo de peitoril e ar-condicionado), 1 mancha de umidade com escorrido longo,
// 2 e 3 reboco descascado com tijolo, 4 a 7 pichação (rabisco preto, letra bolha prata, rabisco vermelho, verde)
export const MARCA = { escorrido: 0, umidade: 1, descascado: 2, descascado2: 3, pichacao: 4 };
let MARCAS = null, marcasIt = null;
export function marcasMat() {
  if (MARCAS) return MARCAS;
  marcasIt ??= marcasPassos();
  return drenar(marcasIt);
}
function* marcasPassos() {
  const S = 256, W = S * 4, H = S * 2, r = rnd(9091);
  const c = tela(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), alt = new Float32Array(W * H).fill(0.7);
  const n = ruido(W, H, 24, r), nf = ruido(W, H, 6, r);
  const px = (x, y, R, G, B, A, h) => { const i = y * W + x; img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = A * 255; if (h != null) alt[i] = h; };
  const borda = (lx, ly) => Math.min(1, Math.min(lx, S - lx, ly, S - ly) / 18);   // nada encosta na borda da célula
  // escorridos
  for (let cel = 0; cel < 2; cel++) {
    const filetes = Array.from({ length: cel ? 7 : 8 }, () => ({ x: 30 + r() * (S - 60), w: 10 + r() * 18, len: S * (cel ? 0.5 + r() * 0.45 : 0.3 + r() * 0.6), f: 0.3 + r() * 0.4 }));
    for (let ly = 0; ly < S; ly++, yield) for (let lx = 0; lx < S; lx++) {
      let a = 0;
      for (const d of filetes) {
        const dx = Math.abs(lx - d.x - Math.sin(ly * 0.04 + d.x) * 2), lw = d.w * (1 - (ly / d.len) * 0.5);
        if (ly < d.len && dx < lw) { const q = 1 - (dx / lw) ** 2; a = Math.max(a, q * q * Math.pow(1 - ly / d.len, 1.2) * d.f); }
      }
      a = Math.max(a, Math.max(0, 1 - ly / 30) * 0.5);   // a faixa escura logo embaixo da peça
      if (cel === 1) {   // mancha de umidade: halo irregular com a linha mais escura na borda
        const m = (1 - Math.hypot((lx - S / 2) / (S * 0.42), ly / (S * 0.85))) + (n(lx + S, ly) - 0.5) * 0.5;
        if (m > 0) a = Math.max(a, Math.min(0.45, m * 1.4) + (m < 0.06 ? 0.2 : 0));
      }
      a *= Math.min(1, Math.min(lx, S - lx, S - ly) / 18) * (0.8 + nf(lx, ly) * 0.35);   // começa forte no alto, some nas outras bordas
      px(cel * S + lx, ly, 48, 52, 42, Math.min(0.6, a));
    }
  }
  // reboco descascado: emboço cinza em volta e o tijolo no meio, borda da tinta levantada e uma sombra fora
  for (let cel = 2; cel < 4; cel++) {
    const ox = (cel % 4) * S, sx = cel === 2 ? 0.42 : 0.46, sy = cel === 2 ? 0.36 : 0.24;
    const tons = Array.from({ length: 200 }, () => 0.75 + r() * 0.3);
    for (let ly = 0; ly < S; ly++, yield) for (let lx = 0; lx < S; lx++) {
      const m = 1 - Math.hypot((lx - S / 2) / (S * sx), (ly - S / 2) / (S * sy)) + (n(ox + lx, ly) - 0.5) * 0.7 + (nf(ox + lx, ly) - 0.5) * 0.12;
      const x = ox + lx;
      if (m < -0.04) continue;
      if (m < 0) { px(x, ly, 0, 0, 0, 0.28 * (1 + m / 0.04), 0.7); continue; }   // sombra da beirada
      if (m < 0.04) { px(x, ly, 226, 220, 208, 0.95, 0.85); continue; }          // tinta levantada
      if (m < 0.13 + nf(ox + lx, ly) * 0.06) { const v = 0.85 + nf(x, ly) * 0.2; px(x, ly, 150 * v, 146 * v, 136 * v, 1, 0.55); continue; }   // emboço
      const fila = Math.floor(ly / 13), off = fila % 2 ? 14 : 0, col = Math.floor((lx + off) / 28);
      const junta = ly % 13 < 2 || (lx + off) % 28 < 2;
      if (junta) { px(x, ly, 120, 112, 100, 1, 0.22); continue; }
      const t = tons[(col * 7 + fila * 13) % 200] * (0.88 + nf(x, ly) * 0.22);
      px(x, ly, 168 * t, 82 * t, 58 * t, 1, 0.38 + nf(x, ly) * 0.08);
    }
  }
  g.putImageData(img, 0, 0);
  // pichação: rabiscos de spray sem letra legível
  const rabisco = (cx, cy, larg, alt, cor, contorno) => {
    const tracos = [];
    let x = cx - larg / 2;
    const n = 4 + Math.floor(r() * 3), passo = larg / n;
    for (let k = 0; k < n; k++) {   // cada "letra": alta e pontuda, com perna e gancho
      const pts = [];
      for (let p = 0; p < 4; p++) pts.push([x + r() * passo * 0.9, cy + (p % 2 ? alt / 2 : -alt / 2) * (0.6 + r() * 0.4)]);
      tracos.push(pts);
      x += passo;
    }
    tracos.push([[cx - larg / 2, cy + alt * 0.62], [cx, cy + alt * 0.5 + r() * 10], [cx + larg / 2, cy + alt * 0.66]]);   // sublinhado
    const desenhar = (cor, lw) => {
      g.strokeStyle = cor; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'miter';
      g.shadowColor = cor; g.shadowBlur = 3;
      for (const pts of tracos) { g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }
      g.shadowBlur = 0;
    };
    if (contorno) desenhar(contorno, 13);
    desenhar(cor, 6);
  };
  const escorrer = (x0, y0, x1, cor) => { g.fillStyle = cor; for (let k = 0; k < 5; k++) { const x = x0 + r() * (x1 - x0); g.fillRect(x, y0, 2, 10 + r() * 30); } };
  // 4: rabisco preto
  rabisco(S * 0.5, S * 1.5, S * 0.8, S * 0.42, '#141414', null);
  // 5: letra bolha prata com contorno preto
  {
    const ox = S, cy = S * 1.5;
    g.lineWidth = 6; g.strokeStyle = '#111';
    for (let k = 0; k < 4; k++) {
      const cx = ox + S * (0.2 + k * 0.2), rx = S * (0.11 + r() * 0.03), ry = S * (0.16 + r() * 0.06);
      g.fillStyle = '#cfd3d6'; g.beginPath(); g.ellipse(cx, cy + (r() - 0.5) * 16, rx, ry, (r() - 0.5) * 0.4, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - rx * 0.2, cy - ry * 0.4); g.lineTo(cx + rx * 0.1, cy + ry * 0.3); g.stroke(); g.lineWidth = 6;
    }
    escorrer(ox + S * 0.15, cy + S * 0.18, ox + S * 0.85, '#111');
  }
  // 6: rabisco vermelho escorrendo
  rabisco(S * 2.5, S * 1.48, S * 0.78, S * 0.36, '#b8262a', null);
  escorrer(S * 2.18, S * 1.62, S * 2.82, '#b8262a');
  // 7: rabisco verde (a cor do Rio Zero) com contorno preto
  rabisco(S * 3.5, S * 1.5, S * 0.74, S * 0.38, '#b7ff3b', '#101010');
  // a tinta do spray não deixa relevo; o tijolo e a beirada deixam
  MARCAS = new THREE.MeshStandardMaterial({ map: textura(c, { repetir: false }), normalMap: yield* normalDePassos(alt, W, H, 3, false), transparent: true, alphaTest: 0.02, roughness: 0.95 });
  return MARCAS;
}

// As texturas de prédio que toda fase usa, para adiantar em fatias (core/preaquecer.js). Cada item devolve o
// gerador em andamento (o mesmo que parede() e marcasMat() terminariam) ou null se já está pronta.
export const TEXTURAS_PARA_ADIANTAR = [
  () => (PAREDE ? null : (paredeIt ??= paredePassos())),
  () => (MARCAS ? null : (marcasIt ??= marcasPassos())),
];

// --- gradil vazado --------------------------------------------------------------------------------
// 512 x 384, três faixas que repetem na horizontal (1 ladrilho = 1,6 m de largura x 0,9 m de altura):
// o colonial (barras, volutas em C e anel), o moderno (barras retas) e o balaústre de platibanda (sobrado)
export const GRADIL = { colonial: 0, moderno: 1, balaustre: 2 };
let GRADE = null, VAZADO = null;
function vazado() {
  if (VAZADO) return VAZADO;
  const W = 512, H = 384, c = tela(W, H), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = '#fff';
  // colonial
  g.fillRect(0, 3, W, 9); g.fillRect(0, 114, W, 9); g.fillRect(0, 60, W, 4);
  for (let x = 0; x < W; x += 32) g.fillRect(x, 0, 5, 128);
  g.lineWidth = 3;
  for (let x = 0; x < W; x += 32) {
    const cx = x + 18;
    g.beginPath(); g.arc(cx, 26, 9, Math.PI * 0.5, Math.PI * 1.9); g.stroke();
    g.beginPath(); g.arc(cx, 46, 9, Math.PI * 1.5, Math.PI * 0.9); g.stroke();
    g.beginPath(); g.arc(cx, 89, 13, 0, Math.PI * 2); g.stroke();
  }
  // moderno
  g.fillRect(0, 128, W, 11); g.fillRect(0, 244, W, 8);
  for (let x = 0; x < W; x += 21) g.fillRect(x, 128, 4, 128);
  // balaústre: vaso torneado (pé, bojo, pescoço e capitel), um a cada 20 cm
  for (let x = 32; x < W; x += 64) {
    const perfil = [[0, 15], [10, 15], [12, 9], [30, 11], [52, 19], [70, 15], [86, 6], [100, 7], [108, 13], [118, 15], [128, 15]];
    g.beginPath();
    perfil.forEach(([y, l], i) => (i ? g.lineTo(x + l, 256 + y) : g.moveTo(x + l, 256 + y)));
    [...perfil].reverse().forEach(([y, l]) => g.lineTo(x - l, 256 + y));
    g.fill();
  }
  VAZADO = textura(c, { cor: true });
  VAZADO.wrapT = THREE.ClampToEdgeWrapping;
  return VAZADO;
}
export function gradilMat() {
  if (!GRADE) GRADE = new THREE.MeshStandardMaterial({ map: vazado(), color: 0x26282d, metalness: 0.5, roughness: 0.55, alphaTest: 0.5, side: THREE.DoubleSide });
  return GRADE;
}
// balaústre de massa, na cor das molduras
const BALAUSTRES = new Map();
export function balaustreMat(cor) {
  const k = new THREE.Color(cor).getHex();
  if (!BALAUSTRES.has(k)) BALAUSTRES.set(k, new THREE.MeshStandardMaterial({ map: vazado(), color: k, roughness: 0.9, alphaTest: 0.5, side: THREE.DoubleSide }));
  return BALAUSTRES.get(k);
}
// plano do gradil com o uv repetindo na largura (a barra não estica)
const PLANOS = new Map();
export function planoGradil(larg, alt, faixa) {
  const k = `${larg.toFixed(2)}|${alt.toFixed(2)}|${faixa}`;
  if (!PLANOS.has(k)) {
    const geo = new THREE.PlaneGeometry(larg, alt), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * larg) / 1.6, (2 - faixa + uv.getY(i) * 0.98 + 0.01) / 3);
    PLANOS.set(k, geo);
  }
  return PLANOS.get(k);
}

// --- frente do ar-condicionado --------------------------------------------------------------------
let AR = null;
export function arMat() {
  if (AR) return AR;
  const W = 128, H = 80, c = tela(W, H), g = c.getContext('2d'), r = rnd(31);
  g.fillStyle = '#d6d2c6'; g.fillRect(0, 0, W, H);
  for (let y = 8; y < H * 0.55; y += 5) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(6, y, W - 12, 2); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(6, y + 2, W - 12, 1); }   // aletas
  for (let y = H * 0.6; y < H - 6; y += 4) for (let x = 8; x < W - 30; x += 4) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, y, 2, 2); }   // grade da entrada de ar
  g.fillStyle = '#bdb8aa'; g.fillRect(W - 26, H * 0.62, 18, 12);   // painel de botões
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(70,60,40,0)'); gr.addColorStop(1, 'rgba(70,60,40,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(120, 70, 30, 0.45)'; for (let k = 0; k < 4; k++) g.fillRect(W - 18 + r() * 10, H * 0.7, 2, H * 0.3);   // ferrugem escorrendo
  AR = new THREE.MeshStandardMaterial({ map: textura(c, { repetir: false }), roughness: 0.7, metalness: 0.15 });
  return AR;
}

// --- telha capa-canal ------------------------------------------------------------------------------
// 256 x 256 = 1,4 m x 1,4 m de telhado: fileiras de telha com a sombra da ponta de cima, tom variando e limo. Vem de
// imagem (assets/texturas/telha.jpg e o relevo telha_relevo.png, desenhadas por ferramentas/gerar_texturas.py).
let TELHA = null;
const TELHAS = new Map();
export function telhaMat(cor) {
  TELHA ??= { map: texturaImagem('telha.jpg'), normal: relevoDe('telha_relevo.png', 3).normal };
  const k = new THREE.Color(cor).getHex();
  // a textura já tem a cor de barro; a cor do telhado só puxa um pouco o tom
  if (!TELHAS.has(k)) TELHAS.set(k, new THREE.MeshStandardMaterial({ map: TELHA.map, normalMap: TELHA.normal, color: new THREE.Color(0xffffff).lerp(new THREE.Color(k), 0.2), roughness: 0.88, side: THREE.DoubleSide }));
  return TELHAS.get(k);
}

// --- pastilha ------------------------------------------------------------------------------------
// 256 x 256 = 0,5 m x 0,5 m: 16 x 16 pastilhas de 3 cm com rejunte claro, tom variando, umas encardidas e umas
// caídas. Clara, para a cor do prédio tingir (uvMundo(malha, 0.25, y, 0.5) põe na escala).
let PASTILHA = null;
const PASTILHAS = new Map();
export function pastilhaMat(cor) {
  if (!PASTILHA) {
    const W = 256, r = rnd(2718), c = tela(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), alt = new Float32Array(W * W);
    const sujo = ruido(W, W, 64, r), tons = Array.from({ length: 256 }, () => 0.86 + r() * 0.16), caiu = Array.from({ length: 256 }, () => r() < 0.012);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const tx = x % 16, ty = y % 16, id = Math.floor(y / 16) * 16 + Math.floor(x / 16), i = y * W + x;
      let R, G, B, h;
      if (tx < 2 || ty < 2) { R = 206; G = 202; B = 192; h = 0.25; }   // rejunte
      else if (caiu[id]) { R = 120; G = 116; B = 106; h = 0.15; }      // pastilha caída: o emboço aparece
      else {
        const borda = tx === 2 || ty === 2 || tx === 15 || ty === 15;
        const v = tons[id] * (1 - Math.max(0, sujo(x, y) - 0.6) * 0.5) * (borda ? 0.93 : 1);
        R = 240 * v; G = 238 * v; B = 232 * v; h = borda ? 0.6 : 0.75;
      }
      img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = 255; alt[i] = h;
    }
    g.putImageData(img, 0, 0);
    PASTILHA = { map: textura(c), normal: normalDe(alt, W, W, 2) };
  }
  const k = new THREE.Color(cor).getHex();
  if (!PASTILHAS.has(k)) PASTILHAS.set(k, new THREE.MeshStandardMaterial({ map: PASTILHA.map, normalMap: PASTILHA.normal, color: k, roughness: 0.35, metalness: 0.05 }));
  return PASTILHAS.get(k);
}

// --- cobogó --------------------------------------------------------------------------------------
// 128 x 128 = um bloco de 0,4 m: moldura quadrada e um anel no meio, o resto vazado (alfa). Repete nos dois sentidos.
let COBOGO = null;
const COBOGOS = new Map();
export function cobogoMat(cor) {
  if (!COBOGO) {
    const c = tela(128, 128), g = c.getContext('2d');
    g.strokeStyle = '#fff'; g.fillStyle = '#fff';
    g.lineWidth = 12; g.strokeRect(6, 6, 116, 116);
    g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 42, 0, Math.PI * 2); g.stroke();
    [[12, 12], [116, 12], [12, 116], [116, 116]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); });   // cantos cheios
    COBOGO = textura(c);
  }
  const k = new THREE.Color(cor).getHex();
  if (!COBOGOS.has(k)) COBOGOS.set(k, new THREE.MeshStandardMaterial({ map: COBOGO, color: k, roughness: 0.9, alphaTest: 0.5, side: THREE.DoubleSide }));
  return COBOGOS.get(k);
}
// plano de cobogó com o uv em blocos de 0,4 m
const PLANOS_COBOGO = new Map();
export function planoCobogo(larg, alt) {
  const k = `${larg.toFixed(2)}|${alt.toFixed(2)}`;
  if (!PLANOS_COBOGO.has(k)) {
    const geo = new THREE.PlaneGeometry(larg, alt), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * larg) / 0.4, (uv.getY(i) * alt) / 0.4);
    PLANOS_COBOGO.set(k, geo);
  }
  return PLANOS_COBOGO.get(k);
}

// --- concreto aparente ---------------------------------------------------------------------------
// 512 x 512 = 3 m x 3 m (uvMundo(malha, 1.5, 0)): tábuas de 18,75 cm deitadas, com veio, emenda e junta de topo
// desencontrada, furo de tirante a cada 60 x 75 cm, manchas grandes e limo esverdeado escorrendo.
let CONCRETO = null;
const CONCRETOS = new Map();
function concreto() {
  if (CONCRETO) return CONCRETO;
  const W = 512, T = 32, r = rnd(9091), c = tela(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), alt = new Float32Array(W * W);
  const n1 = ruido(W, W, 128, r), n2 = ruido(W, W, 24, r), n3 = ruido(W, W, 6, r), lim = ruido(W, W, 40, r);
  const linhas = W / T, tom = [], fase = [], juntas = [];
  for (let l = 0; l < linhas; l++) {
    tom.push((r() - 0.5) * 0.05); fase.push(r() * 50);
    const j = []; let x = r() * 200; while (x < W) { j.push(Math.floor(x)); x += 170 + r() * 180; } juntas.push(j);
  }
  const limo = Array.from({ length: 16 }, () => [r() * W, 6 + r() * 18, 0.4 + r() * 0.6]);   // x, largura, força
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const l = Math.floor(y / T), ty = y % T, i = y * W + x;
    const veio = Math.sin(x * 0.045 + fase[l] + n3(x, y) * 3) * 0.5 + Math.sin(x * 0.17 + fase[l] * 2) * 0.25;
    let v = 0.8 + tom[l] + (n1(x, y) - 0.5) * 0.16 + (n2(x, y) - 0.5) * 0.06 + veio * 0.012, h = 0.6 + veio * 0.03;
    if (ty < 2) { v -= 0.08; h = 0.4; }                                              // emenda entre tábuas
    if (juntas[l].some((jx) => Math.abs(x - jx) < 1)) { v -= 0.04; h = 0.5; }         // junta de topo
    const fx = ((x + (l % 8 < 4 ? 0 : 51)) % 102) - 51, fy = (y % 128) - 64;            // furo de tirante
    const df = Math.hypot(fx, fy);
    if (df < 3.5) { v = 0.3; h = 0.15; } else if (df < 6) { v -= 0.05; h = 0.5; }
    let gv = 0;
    for (const [lx, lw, lf] of limo) { const dx = Math.abs(x - lx); if (dx < lw) gv = Math.max(gv, (1 - dx / lw) * lf * (lim(x, y) * 0.8 + 0.2) * (1 - y / W * 0.6)); }
    v *= 1 - gv * 0.38;
    const R = v * 228 * (1 - gv * 0.12), G = v * 230, B = v * 228 * (1 - gv * 0.2);
    img.data[i * 4] = R; img.data[i * 4 + 1] = G; img.data[i * 4 + 2] = B; img.data[i * 4 + 3] = 255; alt[i] = h;
  }
  g.putImageData(img, 0, 0);
  CONCRETO = { map: textura(c), normal: normalDe(alt, W, W, 2.4) };
  return CONCRETO;
}
export function concretoMat(cor = 0x9a968e) {
  const k = new THREE.Color(0xd8d8d4).lerp(new THREE.Color(cor), 0.22).getHex();
  if (!CONCRETOS.has(k)) {
    const t = concreto();
    CONCRETOS.set(k, new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.8, 0.8), color: k, roughness: 0.95 }));
  }
  return CONCRETOS.get(k);
}

// --- placas de aviso -----------------------------------------------------------------------------
// 1024 x 128: quatro placas de 2:1 (célula i com celula(geo, i, 4, 1)), com sujeira e ferrugem nos parafusos
let PLACA = null;
export function placaMat() {
  if (PLACA) return PLACA;
  const S = 256, c = tela(S * 4, 128), g = c.getContext('2d'), r = rnd(5150);
  const texto = (t, x, y, tam, cor) => { g.fillStyle = cor; g.font = `bold ${tam}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const placa = (i, fundo, borda, desenho) => {
    const x = i * S;
    g.fillStyle = fundo; g.fillRect(x + 4, 4, S - 8, 120);
    g.strokeStyle = borda; g.lineWidth = 6; g.strokeRect(x + 12, 12, S - 24, 104);
    desenho(x);
  };
  placa(0, '#ece8e0', '#b8261e', (x) => { texto('ACESSO', x + 128, 46, 36, '#b8261e'); texto('RESTRITO', x + 128, 84, 36, '#b8261e'); });
  placa(1, '#e8c020', '#141414', (x) => {
    g.fillStyle = '#141414';
    for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k * Math.PI * 2) / 3; g.beginPath(); g.arc(x + 60 + Math.cos(a) * 14, 64 + Math.sin(a) * 14, 15, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#e8c020'; g.beginPath(); g.arc(x + 60, 64, 7, 0, Math.PI * 2); g.fill();
    texto('RISCO', x + 165, 48, 30, '#141414'); texto('BIOLÓGICO', x + 165, 82, 26, '#141414');
  });
  placa(2, '#1e4a52', '#d8e4e0', (x) => { texto('BIOVIDA', x + 128, 52, 42, '#e8f0ec'); texto('LABORATÓRIO 2', x + 128, 90, 20, '#9ac8c0'); });
  placa(3, '#ece8e0', '#2a5aa0', (x) => { g.fillStyle = '#2a5aa0'; g.fillRect(x + 12, 12, S - 24, 34); texto('OBRIGATÓRIO', x + 128, 30, 22, '#ece8e0'); texto('USE MÁSCARA', x + 128, 82, 30, '#2a5aa0'); });
  const sujo = ruido(S * 4, 128, 20, r), img = g.getImageData(0, 0, S * 4, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < S * 4; x++) {
    const i = (y * S * 4 + x) * 4, f = 1 - Math.max(0, sujo(x, y) - 0.45) * 0.55 - (y / 128) * 0.12;
    img.data[i] *= f; img.data[i + 1] *= f; img.data[i + 2] *= f;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 4; i++) for (const [px, py] of [[20, 20], [S - 20, 20], [20, 108], [S - 20, 108]]) {   // parafuso e ferrugem escorrendo
    const gr = g.createLinearGradient(0, py, 0, py + 30); gr.addColorStop(0, 'rgba(120,60,20,0.7)'); gr.addColorStop(1, 'rgba(120,60,20,0)');
    g.fillStyle = gr; g.fillRect(i * S + px - 3, py, 6, 30 * r());
    g.fillStyle = '#5a5248'; g.beginPath(); g.arc(i * S + px, py, 4, 0, Math.PI * 2); g.fill();
  }
  PLACA = new THREE.MeshStandardMaterial({ map: textura(c, { repetir: false }), roughness: 0.6, metalness: 0.2 });
  return PLACA;
}
