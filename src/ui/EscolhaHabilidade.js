// Escolha de habilidade ao derrubar um ninho (área 4), no visual da identidade (identidade.js).
// A área 1 decide QUAIS habilidades aparecem e o que cada uma faz; aqui ficam a tela, os nomes,
// as descrições e os ícones. Quem chama passa os ids e recebe de volta o id escolhido:
//   const id = await escolha.mostrar(['recarga_rapida', 'incendiaria', 'colete']);
// Teclado: ← → (ou A D) escolhem, Enter ou Espaço confirmam, 1 a 3 escolhem direto. O mouse também funciona.
// Enquanto a tela está aberta, as teclas não chegam ao jogo. Quem chama deve parar o combate até a promessa voltar.
import { usarIdentidade } from './identidade.js';

// Ícones de linha (24 x 24), no estilo dos ícones da prancha.
const ICONE = {
  flecha: 'M4 20 L18 6 M12 6 H18 V12',
  relogio: 'M12 21 A8 8 0 1 0 12.01 21 M12 9 V13 L15 15 M10 2 H14 M12 2 V5',
  alvo: 'M3 21 L21 3 M15 3 H21 V9 M12 7.5 A4.5 4.5 0 1 0 12.01 7.5',
  fogo: 'M12 22 C7 22 5 18.5 5 15.5 C5 11 9 9 9 5 C12 7 13 9 13 11 C14 10 15 9 15 7.5 C18 10 19 13 19 15.5 C19 19 16.5 22 12 22 Z',
  corrida: 'M4 6 L10 12 L4 18 M12 6 L18 12 L12 18',
  vida: 'M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z',
  colete: 'M8 3 L4 6 V20 H20 V6 L16 3 C15 5 13.5 6 12 6 C10.5 6 9 5 8 3 Z M4 11 H20',
};

// Habilidades temporárias (valem até o fim da fase): realistas e pequenas, para ajudar sem deixar fácil.
// Algumas têm custo. Os textos servem para qualquer arma (besta, pistola, escopeta, fuzil).
// PROPOSTA da área 4: os efeitos e os números são da área 1 e precisam bater com o que está escrito aqui.
// A área 1 pode mandar { id, nome, descricao, icone } para trocar o texto de uma ou criar outra.
export const HABILIDADES = {
  recarga_rapida: { nome: 'Recarga rápida', descricao: 'Você atira 15% mais rápido.', icone: 'relogio' },
  perfurante: { nome: 'Tiro perfurante', descricao: 'O tiro atravessa um zumbi e chega no de trás com metade da força.', icone: 'alvo' },
  incendiaria: { nome: 'Munição incendiária', descricao: 'Quem for atingido queima por 3 segundos. Em troca, a recarga fica 10% mais lenta.', icone: 'fogo' },
  folego: { nome: 'Fôlego', descricao: 'Você corre 10% mais rápido.', icone: 'corrida' },
  curativo: { nome: 'Curativo improvisado', descricao: 'Cura 25% da vida na hora. A vida máxima não muda.', icone: 'vida' },
  colete: { nome: 'Colete improvisado', descricao: 'Placas de revista por baixo da camisa: 15% menos dano, mas você fica 5% mais lento.', icone: 'colete' },
};

const CSS = `
.hab-raiz {
  position: fixed; inset: 0; z-index: 35; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 28px; padding: 24px; box-sizing: border-box; background: rgba(11, 11, 11, 0.72);
  font-family: var(--rz-texto); color: var(--rz-branco);
  transition: opacity 150ms ease-out;
}
.hab-raiz.hab-saindo { opacity: 0; pointer-events: none; }
.hab-topo { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; }
.hab-rotulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.3em; text-transform: uppercase; color: var(--rz-verde); }
.hab-titulo { margin: 0; font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(22px, 3vw, 30px); letter-spacing: 0.22em; text-transform: uppercase; }
.hab-cartas { display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; max-width: 980px; }
.hab-carta {
  position: relative; width: 260px; min-height: 220px; padding: 22px 20px 18px; box-sizing: border-box;
  display: flex; flex-direction: column; gap: 12px; text-align: left; cursor: pointer;
  font: inherit; color: inherit; background: rgba(15, 15, 15, 0.94);
  border: 1px solid rgba(234, 234, 234, 0.12); border-radius: 3px; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.5);
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.hab-carta::before {
  content: ''; position: absolute; left: -1px; top: -1px; bottom: -1px; width: 2px;
  background: var(--rz-verde); box-shadow: 0 0 10px rgba(183, 255, 59, 0.6); opacity: 0;
}
.hab-carta:focus { outline: none; }
.hab-carta.hab-sel { border-color: rgba(183, 255, 59, 0.75); background: linear-gradient(180deg, rgba(183, 255, 59, 0.1), rgba(15, 15, 15, 0.94) 60%); }
.hab-carta.hab-sel::before { opacity: 1; }
.hab-carta:active { transform: scale(0.98); }
.hab-carta.hab-escolhida { transform: scale(1.03); }
.hab-icone { width: 34px; height: 34px; fill: none; stroke: var(--rz-verde); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.hab-nome { font-family: var(--rz-titulo); font-weight: 700; font-size: 16px; letter-spacing: 0.14em; text-transform: uppercase; }
.hab-desc { margin: 0; font-size: 14px; line-height: 1.5; color: var(--rz-cinza-claro); flex: 1; }
.hab-tecla {
  align-self: flex-start; padding: 2px 7px; border-radius: 2px; border: 1px solid #3a3a3a; background: #141414;
  font-family: var(--rz-titulo); font-weight: 600; font-size: 11px; color: var(--rz-branco);
}
.hab-dica { font-family: var(--rz-titulo); font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #6e6e6e; }

/* entrada: as cartas sobem em cascata (aparece poucas vezes por fase) */
@keyframes hab-entra { from { opacity: 0; transform: translateY(14px); } }
@keyframes hab-surge { from { opacity: 0; } }
.hab-carta { animation: hab-entra 280ms cubic-bezier(0.23, 1, 0.32, 1) backwards; animation-delay: calc(var(--i) * 60ms); }
.hab-topo { animation: hab-surge 200ms ease-out backwards; }
@media (prefers-reduced-motion: reduce) {
  .hab-carta { animation-name: hab-surge; transition: none; }
  .hab-carta:active, .hab-carta.hab-escolhida { transform: none; }
}
`;

let cssInjetado = false;
function injetarCss() {
  usarIdentidade();
  if (cssInjetado) return;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
  cssInjetado = true;
}

function el(classe, tag = 'div', texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function icone(nome) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'hab-icone');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', ICONE[nome] ?? ICONE.flecha);
  svg.append(p);
  return svg;
}

// Aceita um id ('fogo') ou um objeto ({ id, nome, descricao, icone }) e completa com os textos de HABILIDADES.
function resolver(item) {
  const id = typeof item === 'string' ? item : item.id;
  const base = HABILIDADES[id] ?? { nome: id, descricao: '', icone: 'flecha' };
  return { id, ...base, ...(typeof item === 'string' ? {} : item) };
}

export class EscolhaHabilidade {
  constructor({ parent = document.body } = {}) {
    this.parent = parent;
    this.raiz = null;
  }

  get aberta() {
    return !!this.raiz;
  }

  // Mostra as opções e devolve (promessa) o id escolhido.
  mostrar(itens) {
    injetarCss();
    this.fechar();
    const opcoes = itens.map(resolver);
    const raiz = el('hab-raiz');
    raiz.setAttribute('role', 'dialog');
    raiz.setAttribute('aria-label', 'Escolha uma habilidade');
    const topo = el('hab-topo');
    topo.append(el('hab-rotulo', 'span', 'Ninho destruído'), el('hab-titulo', 'h2', 'Escolha uma habilidade'));
    const cartas = el('hab-cartas');
    const botoes = opcoes.map((op, i) => {
      const b = el('hab-carta', 'button');
      b.type = 'button';
      b.style.setProperty('--i', i);
      b.append(icone(op.icone), el('hab-nome', 'span', op.nome), el('hab-desc', 'p', op.descricao), el('hab-tecla', 'kbd', String(i + 1)));
      cartas.append(b);
      return b;
    });
    raiz.append(topo, cartas, el('hab-dica', 'span', '← → escolher · Enter confirmar'));
    this.parent.append(raiz);
    this.raiz = raiz;

    return new Promise((resolve) => {
      let sel = 0;
      const marcar = (i) => {
        sel = i;
        botoes.forEach((b, j) => b.classList.toggle('hab-sel', j === i));
        botoes[i].focus({ preventScroll: true });
      };
      let escolhido = false;
      const escolher = (i) => {
        if (escolhido) return;
        escolhido = true;
        marcar(i);
        botoes[i].classList.add('hab-escolhida');
        this._soltarTeclas();
        // um instante com a carta destacada e a tela some rápido
        setTimeout(() => {
          raiz.classList.add('hab-saindo');
          setTimeout(() => { if (this.raiz === raiz) this.fechar(); resolve(opcoes[i].id); }, 150);
        }, 140);
      };
      const tecla = (e) => {
        e.stopImmediatePropagation();
        const c = e.code;
        const n = Number(c.replace('Digit', '').replace('Numpad', '')) - 1;
        if (c === 'ArrowLeft' || c === 'KeyA') marcar((sel - 1 + botoes.length) % botoes.length);
        else if (c === 'ArrowRight' || c === 'KeyD') marcar((sel + 1) % botoes.length);
        else if ((c === 'Enter' || c === 'NumpadEnter' || c === 'Space') && !e.repeat) escolher(sel);
        else if (Number.isInteger(n) && n >= 0 && n < botoes.length && !e.repeat) escolher(n);
        else return;
        e.preventDefault();
      };
      const soltar = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); } };
      botoes.forEach((b, i) => {
        b.addEventListener('click', () => escolher(i));
        b.addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) marcar(i); });
      });
      window.addEventListener('keydown', tecla, true);
      window.addEventListener('keyup', soltar, true);
      this._soltarTeclas = () => {
        window.removeEventListener('keydown', tecla, true);
        window.removeEventListener('keyup', soltar, true);
      };
      marcar(0);
    });
  }

  // Fecha sem escolher (por exemplo, se a cena trocar). A promessa pendente não volta.
  fechar() {
    this._soltarTeclas?.();
    this._soltarTeclas = null;
    this.raiz?.remove();
    this.raiz = null;
  }
}
