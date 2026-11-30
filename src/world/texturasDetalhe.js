// Texturas com relevo: cor + mapa normal (o relevo que reage à luz) + aspereza.
// Asfalto, reboco, jeans, tecido (malha) e roupa encardida vêm de imagem (assets/texturas, desenhadas por
// ferramentas/gerar_texturas.py): a cor do arquivo e o relevo do mapa de altura "_relevo.png". As outras são
// desenhadas aqui em canvas: cada uma pinta um mapa de altura em tons de cinza, e o normal e a aspereza saem dele.
// Ficam em cache: a mesma textura é reaproveitada por todas as malhas.
//   material('reboco', { cor, repetir: [x, y] })  devolve um MeshStandardMaterial pronto
import * as THREE from 'three';
import { texturaImagem, relevoDe, mapasDeAltura, usoDe } from './texturasImagem.js';

const CACHE = new Map();
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

// ruído suave em grade (valor), bom para manchas e variação
function ruido(W, H, celula, r) {
  const gw = Math.ceil(W / celula) + 2, gh = Math.ceil(H / celula) + 2;
  const g = Array.from({ length: gw * gh }, r);
  return (x, y) => {
    const fx = x / celula, fy = y / celula, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const s = (t) => t * t * (3 - 2 * t);
    const v = (a, b) => g[(b % gh) * gw + (a % gw)];
    const a = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * s(tx);
    const b = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * s(tx);
    return a + (b - a) * s(ty);
  };
}

// desenhar(ctxCor, alturas[], W, H, r): pinta a cor no canvas e escreve a altura (0..1) por pixel
function gerar(chave, W, H, desenhar, forca = 2.5) {
  if (CACHE.has(chave)) return CACHE.get(chave);
  const r = rnd(chave.length * 7919 + 13);
  const cor = document.createElement('canvas');
  cor.width = W; cor.height = H;
  const ctx = cor.getContext('2d');
  const alt = new Float32Array(W * H).fill(0.5);
  desenhar(ctx, alt, W, H, r);
  const { normal: nc, aspereza: rc } = mapasDeAltura(alt, W, H, forca);
  const tCor = new THREE.CanvasTexture(cor);
  tCor.colorSpace = THREE.SRGBColorSpace;
  const tNorm = new THREE.CanvasTexture(nc);
  const tAsp = new THREE.CanvasTexture(rc);
  for (const t of [tCor, tNorm, tAsp]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  const par = { cor: tCor, normal: tNorm, aspereza: tAsp };
  CACHE.set(chave, par);
  return par;
}

// pinta pixel a pixel a partir de uma função (x, y) → [r, g, b, altura]
function pixels(ctx, alt, W, H, f) {
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const [cr, cg, cb, a] = f(x, y);
    const i = (y * W + x) * 4;
    img.data[i] = cr; img.data[i + 1] = cg; img.data[i + 2] = cb; img.data[i + 3] = 255;
    alt[y * W + x] = a;
  }
  ctx.putImageData(img, 0, 0);
}

const GERADORES = {
  // reboco pintado (estilo limpo): quase liso, com o escorrido cinza da chuva descendo e duas rachaduras finas
  pintado: () => gerar('pintado', 256, 256, (ctx, alt, W, H, r) => {
    const n1 = ruido(W, H, 64, r), n2 = ruido(W, H, 16, r), risco = ruido(W, H, 6, r);
    pixels(ctx, alt, W, H, (x, y) => {
      const v = 0.92 + n1(x, y) * 0.06 + n2(x, y) * 0.025;
      const esc = Math.max(0, risco(x, y * 0.05) - 0.62) * (1 - y / H) * 0.9;   // escorrido: mais forte em cima
      const k = v * (1 - esc);
      return [238 * k, 234 * k, 226 * k, 0.55 + n2(x, y) * 0.04];
    });
    ctx.strokeStyle = 'rgba(70, 64, 58, 0.35)';
    ctx.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
      let x = r() * W, y = r() * H * 0.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 0; i < 8; i++) { x += (r() - 0.5) * 14; y += r() * 12; ctx.lineTo(x, y); const p = Math.floor(y) * W + Math.floor(x); if (p >= 0 && p < alt.length) alt[p] = 0.2; }
      ctx.stroke();
    }
  }),
  // calçada de cimento (estilo limpo): placas de 1 m com junta funda e o tom mudando um pouco de placa para placa
  cimentado: () => gerar('cimentado', 256, 256, (ctx, alt, W, H, r) => {
    const n = ruido(W, H, 24, r), grao = ruido(W, H, 3, r);
    const tons = [r(), r(), r(), r()];
    pixels(ctx, alt, W, H, (x, y) => {
      if (x % 128 < 2 || y % 128 < 2) return [92, 90, 86, 0.15];
      const v = 0.84 + tons[(x >= 128 ? 1 : 0) + (y >= 128 ? 2 : 0)] * 0.08 + n(x, y) * 0.05 + grao(x, y) * 0.03;
      return [196 * v, 192 * v, 184 * v, 0.55 + grao(x, y) * 0.05];
    });
  }),
  // paralelepípedo: pedras arredondadas em fileiras desencontradas, com terra nas juntas
  paralelepipedo: () => gerar('paralelepipedo', 256, 256, (ctx, alt, W, H, r) => {
    const n = ruido(W, H, 6, r), tons = Array.from({ length: 256 }, () => 0.7 + r() * 0.3);
    pixels(ctx, alt, W, H, (x, y) => {
      const fila = Math.floor(y / 21), off = fila % 2 ? 16 : 0, col = Math.floor((x + off) / 32);
      const u = ((x + off) % 32) / 32, v = (y % 21) / 21;
      const borda = Math.min(u, 1 - u, v, 1 - v);
      if (borda < 0.07) return [52, 46, 38, 0.1];
      const k = tons[(col * 7 + fila * 13) % 256] * (0.85 + n(x, y) * 0.15);
      return [128 * k, 122 * k, 112 * k, 0.35 + Math.min(1, borda * 5) * 0.35];
    });
  }, 3),
  // granito: grão salpicado claro e escuro, veios e manchas de líquen
  granito: () => gerar('granito', 256, 256, (ctx, alt, W, H, r) => {
    const n = ruido(W, H, 40, r), veio = ruido(W, H, 14, r);
    pixels(ctx, alt, W, H, (x, y) => {
      const g = r();
      let v = 0.62 + n(x, y) * 0.25 + (g < 0.08 ? -0.25 : g > 0.94 ? 0.2 : 0);
      if (Math.abs(veio(x, y) - 0.5) < 0.015) v -= 0.18;
      const liquen = n(x, y) > 0.78 ? 0.85 : 1;
      return [200 * v, 196 * v * (liquen < 1 ? 1.02 : 1), 188 * v * liquen, 0.5 + (g - 0.5) * 0.15 + n(x, y) * 0.2];
    });
  }, 2.2),
  // cerâmica de piso com rejunte sujo
  ceramica: () => gerar('ceramica', 256, 256, (ctx, alt, W, H, r) => {
    const n = ruido(W, H, 16, r), sujo = ruido(W, H, 40, r);
    const tons = Array.from({ length: 64 }, () => 0.85 + r() * 0.15);
    pixels(ctx, alt, W, H, (x, y) => {
      const t = 32, rej = x % t < 2 || y % t < 2;
      const v = tons[(Math.floor(x / t) + Math.floor(y / t) * 8) % 64] * (0.92 + n(x, y) * 0.08) * (1 - sujo(x, y) * 0.25);
      return rej ? [70, 66, 60, 0.2] : [205 * v, 198 * v, 186 * v, 0.62];
    });
  }),
  // pele: variação de tom suave e poros
  pele: () => gerar('pele', 128, 128, (ctx, alt, W, H, r) => {
    const n = ruido(W, H, 22, r);
    pixels(ctx, alt, W, H, (x, y) => {
      const v = 0.92 + n(x, y) * 0.08;
      return [245 * v, 238 * v, 232 * v, 0.5 + (r() - 0.5) * 0.08];
    });
  }, 1.2),
  // pele de zumbi: manchas escuras, veias e feridas secas
  // pele de zumbi: manchada, com veias escuras em rede (onde o ruído cruza o meio), hematomas roxos, manchas
  // amareladas de pele morta e feridas fundas e escuras (sem sangue)
  peleZumbi: () => gerar('peleZumbi', 256, 256, (ctx, alt, W, H, r) => {
    const n = ruido(W, H, 40, r), fino = ruido(W, H, 6, r), m = ruido(W, H, 30, r);
    const veia1 = ruido(W, H, 26, r), veia2 = ruido(W, H, 11, r), roxo = ruido(W, H, 52, r), morta = ruido(W, H, 34, r);
    pixels(ctx, alt, W, H, (x, y) => {
      const v = 0.8 + n(x, y) * 0.16 + fino(x, y) * 0.06;
      const f = Math.max(0, Math.min(1, (m(x, y) - 0.76) * 9));
      const vg = Math.max(0, 1 - Math.abs(veia1(x, y) - 0.5) * 26) * 0.75 + Math.max(0, 1 - Math.abs(veia2(x, y) - 0.5) * 30) * 0.4;
      const ve = Math.min(1, vg);
      const hem = Math.max(0, Math.min(1, (roxo(x, y) - 0.66) * 4));
      const am = Math.max(0, Math.min(1, (morta(x, y) - 0.7) * 5));
      let cr = 225 * v, cg = 235 * v, cb = 215 * v;
      cr *= 1 - hem * 0.12; cg *= 1 - hem * 0.32; cb *= 1 + hem * 0.08;
      cr *= 1 + am * 0.06; cg *= 1 - am * 0.04; cb *= 1 - am * 0.35;
      cr *= 1 - ve * 0.42; cg *= 1 - ve * 0.5; cb *= 1 - ve * 0.22;
      cr *= 1 - f * 0.5; cg *= 1 - f * 0.62; cb *= 1 - f * 0.55;
      return [Math.min(255, cr), Math.min(255, cg), Math.min(255, cb), 0.55 - f * 0.3 + ve * 0.06 + n(x, y) * 0.08 + fino(x, y) * 0.03];
    });
  }, 2.2),
  // pelo curto de cachorro: fios finos e alongados (ruído esticado na vertical), com relevo
  peloCao: () => gerar('peloCao', 128, 128, (ctx, alt, W, H, r) => {
    const fio = ruido(W, H, 9, r), largo = ruido(W, H, 36, r), fino = ruido(W, H, 3, r);
    pixels(ctx, alt, W, H, (x, y) => {
      const f = fio(x * 1.7, y * 0.8), v = 0.86 + f * 0.1 + largo(x, y) * 0.08 + fino(x, y) * 0.05;
      return [240 * v, 236 * v, 228 * v, 0.35 + f * 0.4 + fino(x, y) * 0.1];
    });
  }, 1.6),
};

// imagem → [cor, relevo, força do relevo] (a mesma força que o canvas usava)
const DE_IMAGEM = {
  asfalto: ['asfalto.jpg', 'asfalto_relevo.png', 3],
  reboco: ['reboco.jpg', 'reboco_relevo.png', 2.5],
  jeans: ['jeans.jpg', 'jeans_relevo.png', 1.8],
  tecido: ['malha.jpg', 'malha_relevo.png', 1.6],
  encardido: ['camisa_rasgada.png', 'camisa_rasgada_relevo.png', 1.8],
};
function deImagem(chave) {
  if (!CACHE.has(chave)) {
    const [arquivo, relevo, forca] = DE_IMAGEM[chave];
    CACHE.set(chave, { cor: texturaImagem(arquivo), ...relevoDe(relevo, forca), arquivo });
  }
  return CACHE.get(chave);
}

export function texturas(nome) {
  return DE_IMAGEM[nome] ? deImagem(nome) : GERADORES[nome]();
}

// Material com a textura e o relevo; cor tinge a textura. repetir: quantas vezes ela se repete na peça.
export function material(nome, { cor = 0xffffff, repetir = [1, 1], aspereza = 0.85, relevo = 1, ...resto } = {}) {
  const t = texturas(nome);
  const [mapa, norm, asp] = [t.cor, t.normal, t.aspereza].map((x) => usoDe(x, ...repetir));
  // roughness multiplica o mapa de aspereza (0,6 a 1): o brilho varia na superfície sem nenhum polígono a mais
  return new THREE.MeshStandardMaterial({ map: mapa, normalMap: norm, roughnessMap: asp, normalScale: new THREE.Vector2(relevo, relevo), color: cor, roughness: Math.min(1, aspereza * 1.08), ...resto });
}
