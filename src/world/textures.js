// Texturas simples. O calçadão, o concreto e a madeira vêm de imagem (assets/texturas, desenhadas por
// ferramentas/gerar_texturas.py); a fachada com janelas acesas continua em canvas.
import * as THREE from 'three';
import { texturaImagem, relevoDe, usoDe } from './texturasImagem.js';

function canvasTexture(size, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// uma cópia da imagem com a repetição pedida. O mapa normal do relevo (quando há), com a mesma repetição, sai de
// relevoDaTextura(t), para quem quiser o relevo na peça: { map: t, normalMap: relevoDaTextura(t) }
const RELEVO = new WeakMap();
function deImagem(arquivo, relevo, forca, repeatX, repeatY) {
  const t = usoDe(texturaImagem(arquivo), repeatX, repeatY);
  if (relevo) RELEVO.set(t, () => usoDe(relevoDe(relevo, forca).normal, t.repeat.x, t.repeat.y));
  return t;
}
export const relevoDaTextura = (t) => RELEVO.get(t)?.() ?? null;

// 1) Calçadão de Copacabana: pedrinhas portuguesas em ondas pretas e brancas
export function calcadaoTexture(repeat = 6) {
  return deImagem('calcadao.png', 'calcadao_relevo.png', 2.5, repeat, repeat);
}

// 2) Concreto (meio-fio, muretas, entulho): blocos com a junta escura na borda
export function concretoTexture(repeatX = 8, repeatY = 1) {
  return deImagem('concreto.jpg', 'concreto_relevo.png', 2, repeatX, repeatY);
}

// 3) Madeira (quiosques, móveis, coronhas): veio horizontal em S, fibras e nós
export function madeiraTexture() {
  return deImagem('madeira.jpg', null, 0, 1, 1);
}

// 4) Fachada com janelas acesas (prédios ao fundo)
export function fachadaTexture(repeatX = 1, repeatY = 1) {
  return canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#1d2438';
    ctx.fillRect(0, 0, s, s);
    const cols = 4, rows = 6, w = s / cols, h = s / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = Math.random() > 0.55 ? '#ffd98a' : '#2c3550';
        ctx.fillRect(c * w + 6, r * h + 6, w - 12, h - 12);
      }
    }
  }, repeatX, repeatY);
}
