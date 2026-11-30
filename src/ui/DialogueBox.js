// Caixa de diálogo em HTML por cima do canvas (área 4).
// Temas: 'rio-zero' (a identidade do jogo, padrão), 'minimalista', 'hq' e 'terminal'. Troque com box.definirTema(nome).
// Avançar: Espaço, Enter ou clique. Escolhas: teclas 1 a 9 ou clique.
import { PERSONAGENS } from '../data/story.js';
import { usarIdentidade } from './identidade.js';

export const TEMAS = ['rio-zero', 'minimalista', 'hq', 'terminal'];

const CSS = `
.dlg-raiz {
  position: fixed; inset: 0; z-index: 30; pointer-events: none;
  --dlg-fonte: system-ui, 'Segoe UI', sans-serif; --dlg-bg: rgba(10, 12, 20, 0.84); --dlg-texto: #f1f5f9;
  --dlg-borda: 1px solid rgba(255, 255, 255, 0.18); --dlg-raio: 14px; --dlg-sombra: 0 10px 40px rgba(0, 0, 0, 0.5);
  --dlg-nome-bg: transparent; --dlg-nome-cor: var(--dlg-cor, #fff); --dlg-nome-pad: 0; --dlg-nome-caixa: none;
  --dlg-opcao-bg: rgba(10, 12, 20, 0.88); --dlg-opcao-hover: rgba(40, 48, 80, 0.95);
  font-family: var(--dlg-fonte);
}
.dlg-tema-hq {
  --dlg-fonte: 'Comic Sans MS', 'Chalkboard SE', 'Marker Felt', cursive; --dlg-bg: #fffbe6; --dlg-texto: #141414;
  --dlg-borda: 5px solid #141414; --dlg-raio: 10px; --dlg-sombra: 7px 7px 0 #141414;
  --dlg-nome-bg: var(--dlg-cor, #fff); --dlg-nome-cor: #141414; --dlg-nome-pad: 2px 12px; --dlg-nome-caixa: 3px solid #141414;
  --dlg-opcao-bg: #fffbe6; --dlg-opcao-hover: #ffe27a;
}
.dlg-tema-terminal {
  --dlg-fonte: 'Consolas', 'Courier New', monospace; --dlg-bg: rgba(2, 20, 10, 0.9); --dlg-texto: #b7f7d0;
  --dlg-borda: 2px solid #34d399; --dlg-raio: 3px; --dlg-sombra: 0 0 26px rgba(52, 211, 153, 0.35);
  --dlg-nome-bg: transparent; --dlg-nome-cor: #fbbf24; --dlg-nome-pad: 0; --dlg-nome-caixa: none;
  --dlg-opcao-bg: rgba(2, 20, 10, 0.92); --dlg-opcao-hover: rgba(10, 60, 30, 0.95);
}
/* Identidade do jogo (identidade.js): painel quase preto, cantos quase retos, nome em caixa alta com o
   quadradinho na cor do personagem, escolhas em linhas com borda fina e a escolhida em verde. */
.dlg-tema-rio-zero {
  --dlg-fonte: var(--rz-texto); --dlg-bg: rgba(13, 13, 13, 0.92); --dlg-texto: var(--rz-branco);
  --dlg-borda: 1px solid rgba(234, 234, 234, 0.1); --dlg-raio: 3px; --dlg-sombra: 0 18px 50px rgba(0, 0, 0, 0.55);
  --dlg-nome-bg: transparent; --dlg-nome-cor: var(--rz-branco); --dlg-nome-pad: 0; --dlg-nome-caixa: none;
  --dlg-opcao-bg: transparent; --dlg-opcao-hover: transparent;
}
.dlg-tema-rio-zero .dlg-caixa { padding: 18px 28px 24px; }
.dlg-tema-rio-zero .dlg-nome {
  display: inline-flex; align-items: center; gap: 10px; margin-bottom: 10px;
  font-family: var(--rz-titulo); font-weight: 700; font-size: 13px; letter-spacing: 0.26em; text-transform: uppercase;
}
.dlg-tema-rio-zero .dlg-nome::before { content: ''; width: 7px; height: 7px; background: var(--dlg-cor, #fff); }
.dlg-tema-rio-zero .dlg-nome.dlg-oculto { display: none; }
.dlg-tema-rio-zero .dlg-texto { font-weight: 500; font-size: 20px; line-height: 1.5; }
.dlg-tema-rio-zero .dlg-ambiente .dlg-texto { color: var(--rz-cinza-claro); }
.dlg-tema-rio-zero .dlg-seta { color: var(--rz-verde); font-size: 11px; }
.dlg-tema-rio-zero .dlg-titulo {
  font-family: var(--rz-titulo); font-weight: 700; font-size: 30px; letter-spacing: 0.3em; text-transform: uppercase;
  color: var(--rz-branco); text-shadow: 0 4px 24px rgba(0, 0, 0, 0.85);
}
.dlg-tema-rio-zero .dlg-titulo::after {
  content: ''; display: block; width: 48px; height: 2px; margin: 18px auto 0;
  background: var(--rz-verde); box-shadow: 0 0 10px rgba(183, 255, 59, 0.6);
  transform: scaleX(0.2); transition: transform 300ms ease-out;
}
/* o título surge de um leve desfoque (entrada lenta, saída rápida), com a linha crescendo */
.dlg-tema-rio-zero .dlg-titulo { filter: blur(8px); transform: scale(1.05); transition: opacity 400ms ease-out, filter 400ms ease-out, transform 400ms ease-out; }
.dlg-tema-rio-zero .dlg-titulo.dlg-visivel {
  filter: blur(0); transform: scale(1);
  transition: opacity 500ms var(--rz-ease-out), filter 600ms var(--rz-ease-out), transform 800ms var(--rz-ease-out);
}
.dlg-tema-rio-zero .dlg-titulo.dlg-visivel::after { transform: scaleX(1); transition: transform 600ms var(--rz-ease-out) 200ms; }
@media (prefers-reduced-motion: reduce) {
  .dlg-tema-rio-zero .dlg-titulo, .dlg-tema-rio-zero .dlg-titulo.dlg-visivel { filter: none; transform: none; }
}
.dlg-tema-rio-zero .dlg-escolhas {
  gap: 8px; padding: 22px 22px 18px; background: rgba(13, 13, 13, 0.94);
  border: 1px solid rgba(234, 234, 234, 0.1); border-radius: 3px; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
}
.dlg-tema-rio-zero .dlg-pergunta {
  padding: 0 0 10px; background: none; border: 0; box-shadow: none; text-align: left;
  font-weight: 600; font-size: 19px; line-height: 1.4;
}
.dlg-tema-rio-zero .dlg-pergunta::before {
  content: 'Escolha'; display: block; margin-bottom: 10px; font-family: var(--rz-titulo); font-weight: 700;
  font-size: 12px; letter-spacing: 0.28em; text-transform: uppercase; color: var(--rz-verde);
}
.dlg-tema-rio-zero .dlg-opcao {
  position: relative; align-items: center; gap: 14px; padding: 13px 16px; font-size: 16px; font-weight: 500;
  border: 1px solid rgba(234, 234, 234, 0.14); border-radius: 2px; box-shadow: none;
  transition: transform 160ms cubic-bezier(0.23, 1, 0.32, 1);
}
.dlg-tema-rio-zero .dlg-opcao::before {
  content: ''; position: absolute; left: -1px; top: -1px; bottom: -1px; width: 2px; background: var(--rz-verde); opacity: 0;
}
.dlg-tema-rio-zero .dlg-opcao:active { transform: scale(0.98); }
@media (hover: hover) and (pointer: fine) {
  .dlg-tema-rio-zero .dlg-opcao:hover { border-color: rgba(183, 255, 59, 0.7); background: linear-gradient(90deg, rgba(183, 255, 59, 0.12), rgba(183, 255, 59, 0) 75%); }
  .dlg-tema-rio-zero .dlg-opcao:hover::before { opacity: 1; }
  .dlg-tema-rio-zero .dlg-opcao:hover .dlg-seta-op { color: var(--rz-verde); }
}
.dlg-tema-rio-zero .dlg-num {
  min-width: 22px; padding: 2px 6px; text-align: center; opacity: 1; border: 1px solid #3a3a3a; border-radius: 2px;
  background: #141414; font-family: var(--rz-titulo); font-weight: 600; font-size: 11px; color: var(--rz-branco);
}
.dlg-tema-rio-zero .dlg-num::after { content: none; }
.dlg-tema-rio-zero .dlg-seta-op { display: inline; color: var(--rz-cinza-claro); font-size: 20px; line-height: 1; }
@media (prefers-reduced-motion: reduce) { .dlg-tema-rio-zero .dlg-opcao, .dlg-tema-rio-zero .dlg-opcao:active { transition: none; transform: none; } }
.dlg-vinheta { position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(0, 0, 0, 0.5) 100%); }
.dlg-caixa {
  position: absolute; left: 50%; bottom: 5%; transform: translateX(-50%); box-sizing: border-box;
  width: min(920px, 92vw); min-height: 132px; padding: 16px 26px 24px; cursor: pointer; pointer-events: auto;
  background: var(--dlg-bg); color: var(--dlg-texto); border: var(--dlg-borda); border-radius: var(--dlg-raio); box-shadow: var(--dlg-sombra);
}
.dlg-nome {
  display: inline-block; margin-bottom: 8px; font-weight: 800; font-size: 20px; letter-spacing: 0.5px;
  color: var(--dlg-nome-cor); background: var(--dlg-nome-bg); padding: var(--dlg-nome-pad); border: var(--dlg-nome-caixa);
}
.dlg-tema-terminal .dlg-nome { text-transform: uppercase; }
.dlg-tema-terminal .dlg-nome::before { content: '> '; }
.dlg-texto { font-size: 22px; line-height: 1.45; min-height: 3em; }
.dlg-ambiente .dlg-texto { font-style: italic; opacity: 0.92; }
.dlg-seta { position: absolute; right: 22px; bottom: 10px; opacity: 0; animation: dlg-pisca 1s infinite; }
.dlg-pronto .dlg-seta { opacity: 1; }
.dlg-titulo {
  position: absolute; top: 30%; width: 100%; text-align: center; font-size: 44px; font-weight: 800;
  color: #fff; text-shadow: 0 4px 18px rgba(0, 0, 0, 0.9); opacity: 0; transition: opacity 0.6s;
}
.dlg-tema-hq .dlg-titulo { color: #ffe27a; -webkit-text-stroke: 2px #141414; text-shadow: 5px 5px 0 #141414; }
.dlg-tema-terminal .dlg-titulo { color: #34d399; text-transform: uppercase; letter-spacing: 4px; }
.dlg-visivel { opacity: 1; }
.dlg-escolhas {
  position: absolute; left: 50%; top: 34%; transform: translateX(-50%); width: min(820px, 92vw);
  display: flex; flex-direction: column; gap: 12px; pointer-events: auto;
}
.dlg-pergunta, .dlg-opcao {
  box-sizing: border-box; padding: 14px 20px; font: inherit; font-size: 21px; text-align: left;
  color: var(--dlg-texto); background: var(--dlg-opcao-bg); border: var(--dlg-borda); border-radius: var(--dlg-raio); box-shadow: var(--dlg-sombra);
}
.dlg-pergunta { font-weight: 800; text-align: center; }
.dlg-opcao { display: flex; align-items: baseline; gap: 10px; cursor: pointer; }
.dlg-num { opacity: 0.75; }
.dlg-num::after { content: '.'; }
.dlg-seta-op { display: none; margin-left: auto; }
.dlg-opcao:hover { background: var(--dlg-opcao-hover); }
.dlg-oculto { display: none; }
@keyframes dlg-pisca { 50% { opacity: 0.25; } }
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
  e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export class DialogueBox {
  // velocidade: letras por segundo. Infinity mostra o texto inteiro de uma vez (usado nos testes).
  constructor({ parent = document.body, velocidade = 45, tema = 'rio-zero' } = {}) {
    injetarCss();
    this.velocidade = velocidade;
    this.raiz = el('dlg-raiz');
    this.titulo = el('dlg-titulo');
    this.caixa = el('dlg-caixa dlg-oculto');
    this.nome = el('dlg-nome');
    this.texto = el('dlg-texto');
    this.seta = el('dlg-seta');
    this.seta.textContent = '▼';
    this.caixa.append(this.nome, this.texto, this.seta);
    this.escolhas = el('dlg-escolhas dlg-oculto');
    this.vinheta = el('dlg-vinheta');
    this.raiz.append(this.vinheta, this.titulo, this.caixa, this.escolhas);
    parent.append(this.raiz);
    this._limpezas = new Set();
    this.definirTema(tema);
  }

  definirTema(tema) {
    if (!TEMAS.includes(tema)) throw new Error(`Tema desconhecido: ${tema}`);
    this.tema = tema;
    this.raiz.className = `dlg-raiz dlg-tema-${tema}`;
  }

  get _instantaneo() {
    return !Number.isFinite(this.velocidade);
  }

  // Título da cena (ex.: "Dia 1 – Laboratório Biovida")
  async mostrarTitulo(texto, ms = 2400) {
    this.titulo.textContent = texto;
    this.titulo.classList.add('dlg-visivel');
    await new Promise((r) => setTimeout(r, this._instantaneo ? 0 : ms));
    this.titulo.classList.remove('dlg-visivel');
    await new Promise((r) => setTimeout(r, this._instantaneo ? 0 : 600));
  }

  // Mostra uma fala e espera o jogador avançar.
  async mostrarFala(fala, personagens = PERSONAGENS) {
    const p = personagens[fala.quem] ?? { nome: '', cor: '#e2e8f0' };
    this.escolhas.classList.add('dlg-oculto');
    this.caixa.classList.remove('dlg-oculto', 'dlg-pronto');
    this.caixa.classList.toggle('dlg-ambiente', fala.quem === 'sistema' || fala.quem === 'narradora');
    this.caixa.style.setProperty('--dlg-cor', p.cor);
    this.nome.textContent = p.nome;
    this.nome.classList.toggle('dlg-oculto', !p.nome);

    let digitando = true;
    const fim = this._digitar(fala.texto).then(() => {
      digitando = false;
      this.caixa.classList.add('dlg-pronto');
    });

    await new Promise((resolve) => {
      const tratar = (e) => {
        if (e.type === 'keydown' && (e.repeat || (e.code !== 'Space' && e.code !== 'Enter'))) return;
        e.preventDefault?.();
        if (digitando) { this._pular?.(); return; }
        limpar();
        resolve();
      };
      const limpar = () => {
        window.removeEventListener('keydown', tratar);
        this.caixa.removeEventListener('click', tratar);
        this._limpezas.delete(limpar);
      };
      window.addEventListener('keydown', tratar);
      this.caixa.addEventListener('click', tratar);
      this._limpezas.add(limpar);
    });
    await fim;
  }

  _digitar(texto) {
    return new Promise((resolve) => {
      if (this._instantaneo) { this.texto.textContent = texto; resolve(); return; }
      let i = 0;
      const timer = setInterval(() => {
        i += 1;
        this.texto.textContent = texto.slice(0, i);
        if (i >= texto.length) { clearInterval(timer); resolve(); }
      }, 1000 / this.velocidade);
      this._pular = () => {
        clearInterval(timer);
        this.texto.textContent = texto;
        resolve();
      };
    });
  }

  // Mostra a pergunta e as opções. Devolve o índice escolhido (0, 1, 2...).
  mostrarEscolha({ pergunta, opcoes }) {
    this.caixa.classList.add('dlg-oculto');
    this.escolhas.classList.remove('dlg-oculto');
    this.escolhas.textContent = '';
    const q = el('dlg-pergunta');
    q.textContent = pergunta;
    this.escolhas.append(q);

    return new Promise((resolve) => {
      const escolher = (i) => {
        limpar();
        this.escolhas.classList.add('dlg-oculto');
        resolve(i);
      };
      const teclas = (e) => {
        const i = Number(e.code.replace('Digit', '').replace('Numpad', '')) - 1;
        if (Number.isInteger(i) && i >= 0 && i < opcoes.length) escolher(i);
      };
      const limpar = () => {
        window.removeEventListener('keydown', teclas);
        this._limpezas.delete(limpar);
      };
      opcoes.forEach((op, i) => {
        const b = el('dlg-opcao', 'button');
        b.append(el('dlg-num', 'span', String(i + 1)), el('dlg-op-texto', 'span', op.texto), el('dlg-seta-op', 'span', '›'));
        b.addEventListener('click', () => escolher(i));
        this.escolhas.append(b);
      });
      window.addEventListener('keydown', teclas);
      this._limpezas.add(limpar);
    });
  }

  ocultar() {
    this.caixa.classList.add('dlg-oculto');
    this.escolhas.classList.add('dlg-oculto');
  }

  destruir() {
    this._limpezas.forEach((fn) => fn());
    this.raiz.remove();
  }
}

// Toca uma lista de falas (e escolhas) em sequência.
//  aoFalar(fala)                    chamado quando uma fala aparece (a cutscene usa para focar a câmera)
//  aoEscolher(opcao, escolha, i)    chamado depois de uma escolha (aplica os efeitos nos medidores)
//  aoAvancar(fala)                  chamado quando o jogador passa a fala (a cutscene para a voz)
export async function rodarFalas(box, falas, { personagens = PERSONAGENS, aoFalar, aoEscolher, aoAvancar } = {}) {
  for (const fala of falas) {
    if (fala.escolha) {
      const i = await box.mostrarEscolha(fala.escolha);
      const opcao = fala.escolha.opcoes[i];
      await aoEscolher?.(opcao, fala.escolha, i);
      if (opcao.resposta) await rodarFalas(box, opcao.resposta, { personagens, aoFalar, aoAvancar });
    } else {
      aoFalar?.(fala);
      await box.mostrarFala(fala, personagens);
      aoAvancar?.(fala);
    }
  }
  box.ocultar();
}
