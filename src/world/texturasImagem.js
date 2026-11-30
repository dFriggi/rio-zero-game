// Texturas em arquivo de imagem (assets/texturas/), desenhadas pelo script ferramentas/gerar_texturas.py: as 18
// imagens da entrega 3 retrabalhadas para o visual do jogo, no tamanho do canvas que elas substituem (ou menor).
// O resto do jogo continua desenhando as texturas em canvas.
//
// As imagens carregam uma vez só, no começo (carregarImagens, em main.js), e todas as malhas dividem a mesma: cada
// uso é um clone da textura (outra repetição, mesma imagem na placa de vídeo). Quem pede uma textura antes da imagem
// chegar recebe a textura já pronta para usar; ela aparece sozinha quando a imagem termina de carregar.
//
// O relevo vem num mapa de altura em cinza ("_relevo.png"). Dele saem, aqui, o mapa normal (o relevo que reage à
// luz) e o de aspereza, com a mesma conta que o jogo fazia com as alturas do canvas.
import * as THREE from 'three';

const PASTA = new URL('../../assets/texturas/', import.meta.url);

// chave → arquivo, quantos metros uma imagem cobre no jogo e onde ela entra. Sem "onde": a imagem fica só no modo
// apresentação (tecla H), porque o jogo não tem a peça que ela cobria na entrega.
export const CATALOGO = {
  calcadao: { arquivo: 'calcadao.png', relevo: 'calcadao_relevo.png', metros: 2.5, nome: 'Calçadão de ondas', onde: 'chão da orla de Copacabana' },
  asfalto: { arquivo: 'asfalto.jpg', relevo: 'asfalto_relevo.png', metros: 4, nome: 'Asfalto', onde: 'ruas' },
  reboco: { arquivo: 'reboco.jpg', relevo: 'reboco_relevo.png', metros: 2, nome: 'Reboco', onde: 'prédios simples, Arcos da Lapa, muros' },
  concreto: { arquivo: 'concreto.jpg', relevo: 'concreto_relevo.png', metros: 4.3, nome: 'Concreto', onde: 'meio-fio, entulho, garagem' },
  madeira: { arquivo: 'madeira.jpg', metros: 1, nome: 'Madeira', onde: 'quiosques, móveis, coronhas' },
  telha: { arquivo: 'telha.jpg', relevo: 'telha_relevo.png', metros: 1.4, nome: 'Telha capa-canal', onde: 'telhado dos casarões' },
  tronco: { arquivo: 'tronco.jpg', relevo: 'tronco_relevo.png', metros: 1.2, nome: 'Tronco de coqueiro', onde: 'palmeiras' },
  jeans: { arquivo: 'jeans.jpg', relevo: 'jeans_relevo.png', metros: 0.5, nome: 'Jeans', onde: 'calças' },
  malha: { arquivo: 'malha.jpg', relevo: 'malha_relevo.png', metros: 0.5, nome: 'Malha', onde: 'camisas e jaquetas' },
  camisaRasgada: { arquivo: 'camisa_rasgada.png', relevo: 'camisa_rasgada_relevo.png', metros: 0.5, nome: 'Roupa encardida', onde: 'roupa dos zumbis' },
  areia: { arquivo: 'areia.jpg', metros: 3, nome: 'Areia' },
  lataria: { arquivo: 'lataria.jpg', metros: 2, nome: 'Lataria' },
  couro: { arquivo: 'couro.jpg', metros: 0.5, nome: 'Couro' },
  rostoRafael: { arquivo: 'rosto_rafael.png', metros: null, nome: 'Rosto do Rafael' },
  rostoZumbi: { arquivo: 'rosto_zumbi.png', metros: null, nome: 'Rosto do zumbi' },
  gradeUV: { arquivo: 'grade_uv.png', metros: null, nome: 'Grade UV' },
};

const IMAGENS = new Map();   // arquivo → HTMLImageElement
export function imagem(arquivo) {
  let img = IMAGENS.get(arquivo);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = new URL(arquivo, PASTA).href;
    IMAGENS.set(arquivo, img);
  }
  return img;
}
const pronta = (img) => img.complete && img.naturalWidth > 0;
// roda fazer() quando a imagem estiver pronta (na hora, se já estiver)
function quandoPronta(img, fazer) {
  if (pronta(img)) fazer();
  else img.addEventListener('load', fazer, { once: true });
}

let carga = null;
// Carrega e decodifica todas as imagens (uma vez só). Uma imagem que falhar não trava o jogo: a textura fica sem
// desenho, e o aviso aparece no console.
export function carregarImagens() {
  carga ??= Promise.all(Object.values(CATALOGO).flatMap((c) => [c.arquivo, c.relevo].filter(Boolean)).map((arq) =>
    imagem(arq).decode().catch(() => console.warn(`textura não carregou: assets/texturas/${arq}`))));
  return carga;
}

// Texturas ainda sem desenho → cópias feitas delas. Cada cópia sobe para a placa pela própria versão, então quando
// o desenho chega todas são avisadas.
const ESPERANDO = new Map();
function esperar(base) { ESPERANDO.set(base, []); }
function avisar(base) {
  base.needsUpdate = true;
  for (const c of ESPERANDO.get(base) ?? []) c.needsUpdate = true;
  ESPERANDO.delete(base);
}

// textura-base de cada arquivo (em cache): os usos são cópias dela, com a repetição de cada um
const BASES = new Map();
export function texturaImagem(arquivo, { cor = true } = {}) {
  const k = `${arquivo}|${cor}`;
  if (!BASES.has(k)) {
    const img = imagem(arquivo);
    const t = new THREE.Texture(img);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (cor) t.colorSpace = THREE.SRGBColorSpace;
    t.name = arquivo;
    esperar(t);
    quandoPronta(img, () => avisar(t));
    BASES.set(k, t);
  }
  return BASES.get(k);
}

// uma cópia da textura com a repetição de quem usa (a imagem é a mesma, e a placa guarda uma vez só)
export function usoDe(textura, rx = 1, ry = rx) {
  const t = textura.clone();
  t.repeat.set(rx, ry);
  if (ESPERANDO.has(textura)) ESPERANDO.get(textura).push(t);
  else t.needsUpdate = true;
  return t;
}

// alturas 0..1 de um mapa de relevo (o canal vermelho do cinza)
function alturas(img) {
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, W, H).data;
  const alt = new Float32Array(W * H);
  for (let i = 0; i < alt.length; i++) alt[i] = d[i * 4] / 255;
  return { alt, W, H };
}

// Mapa normal e de aspereza a partir das alturas (0..1), desenhados em dois canvas do tamanho da imagem.
// A borda dá a volta (a textura se repete sem costura também no relevo).
export function mapasDeAltura(alt, W, H, forca, nc = document.createElement('canvas'), rc = document.createElement('canvas')) {
  nc.width = rc.width = W; nc.height = rc.height = H;
  const nctx = nc.getContext('2d'), rctx = rc.getContext('2d');
  const img = nctx.createImageData(W, H), rimg = rctx.createImageData(W, H);
  const h = (x, y) => alt[((y + H) % H) * W + ((x + W) % W)];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * forca, dy = (h(x, y + 1) - h(x, y - 1)) * forca;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * W + x) * 4;
      img.data[i] = (-dx / l * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
      img.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
      // aspereza (canal verde, como o three lê): onde é mais fundo (sulco, junta, rachadura) é mais fosco
      const v = Math.max(0, Math.min(255, (1.15 - alt[y * W + x] * 0.55) * 230));
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = v;
      rimg.data[i + 3] = 255;
    }
  }
  nctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { normal: nc, aspereza: rc };
}

// Mapa normal e de aspereza de um "_relevo.png" (em cache por arquivo e força). Antes de a imagem carregar, os dois
// são de 1 pixel (liso); quando ela chega, são desenhados e sobem para a placa.
const RELEVOS = new Map();
export function relevoDe(arquivo, forca = 2.5) {
  const k = `${arquivo}|${forca}`;
  if (!RELEVOS.has(k)) {
    const nc = document.createElement('canvas'), rc = document.createElement('canvas');
    nc.width = nc.height = rc.width = rc.height = 1;
    const normal = new THREE.CanvasTexture(nc), aspereza = new THREE.CanvasTexture(rc);
    for (const t of [normal, aspereza]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.name = arquivo; esperar(t); }
    const img = imagem(arquivo);
    quandoPronta(img, () => {
      const { alt, W, H } = alturas(img);
      mapasDeAltura(alt, W, H, forca, nc, rc);
      avisar(normal);
      avisar(aspereza);
    });
    RELEVOS.set(k, { normal, aspereza });
  }
  return RELEVOS.get(k);
}

// a cor média de uma imagem (modo apresentação: "sem textura" mostra só essa cor, para comparar)
export function corMedia(arquivo) {
  const img = imagem(arquivo);
  if (!pronta(img)) return new THREE.Color(0x808080);
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, 8, 8);
  const d = g.getImageData(0, 0, 8, 8).data;
  let r = 0, gg = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  return new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace);
}
