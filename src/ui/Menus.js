// Menu inicial e menu de pausa em HTML por cima do canvas (área 4), no visual da identidade (identidade.js).
// Teclado: ↑ ↓ (ou W S) escolhem, Enter ou Espaço confirmam, Esc volta. O mouse também funciona.
// Enquanto um menu está aberto, as teclas não chegam ao jogo nem à caixa de diálogo.
import { usarIdentidade, criarLogo } from './identidade.js';
import { PERSONAGENS } from '../data/story.js';
import { ESTACOES } from '../data/base.js';
import { som } from '../core/Som.js';

// Lista de controles mostrada nos dois menus.
export const CONTROLES = [
  ['WASD', 'Andar'],
  ['Mouse', 'Olhar e mirar'],
  ['Botão esquerdo', 'Atirar'],
  ['Botão direito', 'Mirar com precisão'],
  ['R', 'Recarregar'],
  ['Espaço', 'Pular'],
  ['Shift / C', 'Agachar (correndo: deslizar)'],
  ['1 a 8 / Q / Rodinha', 'Trocar de arma'],
  ['E', 'Interagir: pegar itens, soltar reféns, usar a base'],
  ['F', 'Lanterna'],
  ['M', 'Ligar e desligar o som'],
  ['Esc', 'Pausar'],
  ['Espaço / Enter', 'Avançar o diálogo'],
  ['1 a 9', 'Escolher uma resposta'],
];

// Créditos: só os nomes dos integrantes. Atualizar se o grupo mudar.
export const CREDITOS = [
  'Guilherme Pombo',
  'João Pedro Carneiro da Costa',
  'Davi Friggi',
  'Felipe Zanata',
  'João Pedro Navarro Okita',
  'João Pedro Soldera',
];

const CSS = `
.menu-raiz {
  position: fixed; inset: 0; z-index: 40; box-sizing: border-box;
  font-family: var(--rz-texto); color: var(--rz-branco);
  --menu-ease: cubic-bezier(0.23, 1, 0.32, 1);
}
.menu-raiz *, .menu-raiz *::before { box-sizing: border-box; }
.menu-oculto { display: none !important; }

/* Rótulos da identidade: caixa alta, letras espaçadas */
.menu-rotulo {
  margin: 0; font-family: var(--rz-titulo); font-weight: 500; font-size: 12px;
  letter-spacing: 0.32em; text-transform: uppercase; color: var(--rz-cinza-claro);
}

/* Menu inicial: coluna à esquerda, com o cenário escuro aparecendo à direita */
.menu-inicial {
  display: flex; align-items: center;
  background:
    linear-gradient(90deg, rgba(11, 11, 11, 0.94) 0%, rgba(11, 11, 11, 0.74) 34%, rgba(11, 11, 11, 0) 66%),
    radial-gradient(ellipse at 68% 45%, rgba(11, 11, 11, 0) 38%, rgba(11, 11, 11, 0.65) 100%);
}
.menu-coluna { margin-left: clamp(28px, 8vw, 128px); width: min(420px, 88vw); display: flex; flex-direction: column; gap: 34px; }
.menu-marca { display: flex; flex-direction: column; gap: 16px; }
.menu-rodape { display: flex; flex-direction: column; gap: 12px; }
.menu-rodape .menu-rotulo { font-size: 11px; color: #6e6e6e; }
.menu-teclas { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12px; color: #6e6e6e; }

/* Pausa: caixa no centro, com o jogo congelado atrás */
.menu-estacao { display: flex; align-items: center; justify-content: center; background: rgba(4, 6, 12, 0.5); }
.menu-recursos { margin: 0; padding-left: 20px; display: flex; gap: 18px; font-family: var(--rz-titulo); font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase; color: var(--rz-cinza-claro); }
.menu-recursos b { color: var(--rz-branco); font-weight: 700; }
.menu-nivel { margin: 0; padding-left: 20px; font-size: 13px; color: var(--rz-cinza-claro); }
.menu-pausa {
  display: flex; align-items: center; justify-content: center;
  background: rgba(11, 11, 11, 0.62); backdrop-filter: blur(4px) saturate(0.5);
}
.menu-caixa {
  width: min(380px, 90vw); padding: 24px 18px 18px; display: flex; flex-direction: column; gap: 18px;
  background: rgba(15, 15, 15, 0.95); border: 1px solid rgba(234, 234, 234, 0.09); border-radius: 3px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.6);
}
.menu-titulo {
  margin: 0; padding-left: 20px; display: flex; align-items: center; gap: 12px;
  font-family: var(--rz-titulo); font-weight: 700; font-size: 14px; letter-spacing: 0.3em; text-transform: uppercase;
}
.menu-titulo::before { content: ''; width: 7px; height: 7px; background: var(--rz-verde); box-shadow: 0 0 8px rgba(183, 255, 59, 0.7); }
.menu-titulo-rz::before { display: none; }
.menu-titulo-rz .rz-logo { width: auto !important; height: 34px; }

/* Botões: o selecionado (teclado ou mouse) ganha a barra verde e o brilho, sem animação.
   A seleção é uma classe e não :focus, porque :focus não acende enquanto a página não tem o foco da janela. */
.menu-lista { display: flex; flex-direction: column; gap: 2px; }
.menu-botao {
  position: relative; display: flex; align-items: baseline; gap: 12px; width: 100%;
  padding: 13px 16px 13px 20px; border: 0; border-radius: 2px; background: transparent;
  font-family: var(--rz-titulo); font-weight: 500; font-size: 15px; letter-spacing: 0.16em; text-transform: uppercase;
  color: var(--rz-cinza-claro); text-align: left; cursor: pointer;
  transition: transform 160ms var(--menu-ease);
}
.menu-botao::before {
  content: ''; position: absolute; left: 0; top: 9px; bottom: 9px; width: 2px;
  background: var(--rz-verde); box-shadow: 0 0 10px rgba(183, 255, 59, 0.6); opacity: 0;
}
.menu-botao:focus { outline: none; }
.menu-botao:focus-visible { box-shadow: inset 0 0 0 1px rgba(234, 234, 234, 0.16); }
.menu-botao.menu-sel { color: var(--rz-branco); background: linear-gradient(90deg, rgba(183, 255, 59, 0.16), rgba(183, 255, 59, 0.03) 70%, rgba(183, 255, 59, 0)); }
.menu-botao.menu-sel::before { opacity: 1; }
.menu-botao:active { transform: scale(0.97); }
.menu-botao:disabled { color: #4a4a4a; cursor: default; }
.menu-botao:disabled:active { transform: none; }
.menu-dica { font-family: var(--rz-texto); font-weight: 500; font-size: 11px; letter-spacing: 0.02em; text-transform: none; color: #5a5a5a; }

/* Telas de Controles e Créditos */
.menu-painel { display: flex; flex-direction: column; gap: 14px; }
.menu-painel h3 {
  margin: 0; padding-left: 20px; font-family: var(--rz-titulo); font-weight: 700; font-size: 13px;
  letter-spacing: 0.26em; text-transform: uppercase; color: var(--rz-branco);
}
.menu-tabela {
  display: grid; grid-template-columns: max-content 1fr; gap: 11px 18px; margin: 0; padding: 18px 20px;
  background: rgba(20, 20, 20, 0.84); border: 1px solid rgba(234, 234, 234, 0.08); border-radius: 3px; font-size: 13px;
}
.menu-pausa .menu-tabela { padding: 4px 20px 6px; background: transparent; border: 0; }
.menu-tabela dt { font-weight: 600; color: var(--rz-branco); }
.menu-tabela dd { margin: 0; color: var(--rz-cinza-claro); }
.menu-nomes { grid-template-columns: 1fr; list-style: none; }
.menu-nomes li { font-weight: 600; color: var(--rz-branco); }
kbd.menu-tecla {
  display: inline-block; padding: 2px 6px; border-radius: 2px; border: 1px solid #3a3a3a; background: #141414;
  font-family: var(--rz-titulo); font-weight: 500; font-size: 11px; letter-spacing: 0.06em; color: var(--rz-branco);
}

/* Primeira entrada do menu inicial: os itens aparecem em cascata (só uma vez) */
@keyframes menu-entra { from { opacity: 0; transform: translateY(10px); } }
@keyframes menu-surge { from { opacity: 0; } }
.menu-entrada .menu-anima { animation: menu-entra 360ms var(--menu-ease) both; animation-delay: calc(var(--i) * 50ms); }
@media (prefers-reduced-motion: reduce) {
  .menu-entrada .menu-anima { animation-name: menu-surge; }
  .menu-botao, .menu-botao:active { transition: none; transform: none; }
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

function tabela(linhas, teclas = false) {
  const dl = el('menu-tabela', 'dl');
  for (const [a, b] of linhas) {
    const dt = el('', 'dt');
    if (teclas) a.split(' / ').forEach((t, i) => { if (i) dt.append(' / '); dt.append(el('menu-tecla', 'kbd', t)); });
    else dt.textContent = a;
    dl.append(dt, el('', 'dd', b));
  }
  return dl;
}

function listaNomes(nomes) {
  const ul = el('menu-tabela menu-nomes', 'ul');
  for (const n of nomes) ul.append(el('', 'li', n));
  return ul;
}

// Base dos dois menus: telas com uma lista de botões e navegação pelo teclado.
class Menu {
  constructor(classe, parent) {
    injetarCss();
    this.raiz = el(`menu-raiz ${classe} menu-oculto`);
    parent.append(this.raiz);
    this.telas = {};
    this.atual = null;
    this.aberto = false;
    this._tecla = (e) => this._aoTeclar(e);
    this._soltar = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); } };
  }

  // itens: [{ texto, acao, desativado?, dica? }]. Devolve o elemento da tela, para quem quiser enfeitar.
  _criarTela(nome, conteudo, itens, onde) {
    const tela = el('menu-painel');
    tela.append(...conteudo);
    const lista = el('menu-lista');
    const botoes = itens.map(({ texto, acao, desativado, dica }) => {
      const b = el('menu-botao', 'button', texto);
      b.type = 'button';
      b.disabled = !!desativado;
      if (dica) b.append(el('menu-dica', 'span', dica));
      b.addEventListener('click', () => { if (!b.disabled) acao(); });
      // só quando o mouse se mexe de verdade: se o menu abre embaixo do cursor parado, a seleção não pula
      b.addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) this._selecionar(b); });
      b.addEventListener('focus', () => this._marcar(b));   // Tab também move a seleção
      lista.append(b);
      return b;
    });
    tela.append(lista);
    onde.append(tela);
    this.telas[nome] = { tela, botoes };
    return tela;
  }

  mostrarTela(nome) {
    for (const [n, t] of Object.entries(this.telas)) t.tela.classList.toggle('menu-oculto', n !== nome);
    this.atual = nome;
    // ao voltar para uma tela, a seleção continua onde estava (ex.: em "Controles")
    this._selecionar(this._selecionado ?? this.telas[nome].botoes.find((b) => !b.disabled));
  }

  get _selecionado() {
    return this.telas[this.atual]?.botoes.find((b) => b.classList.contains('menu-sel'));
  }

  _marcar(botao) {
    if (!botao || botao.disabled) return;
    this.telas[this.atual]?.botoes.forEach((b) => b.classList.toggle('menu-sel', b === botao));
  }

  _selecionar(botao) {
    if (!botao || botao.disabled) return;
    if (botao !== this._selecionado && this.aberto) som.ui('mover');
    this._marcar(botao);
    botao.focus({ preventScroll: true });
  }

  abrir(tela = 'principal') {
    if (!this.aberto) {
      this.aberto = true;
      this.raiz.classList.remove('menu-oculto');
      window.addEventListener('keydown', this._tecla, true);
      window.addEventListener('keyup', this._soltar, true);
    }
    this.mostrarTela(tela);
  }

  fechar() {
    if (!this.aberto) return;
    this.aberto = false;
    this.raiz.classList.add('menu-oculto');
    window.removeEventListener('keydown', this._tecla, true);
    window.removeEventListener('keyup', this._soltar, true);
    document.activeElement?.blur?.();
  }

  destruir() {
    this.fechar();
    this.raiz.remove();
  }

  // Esc numa tela interna volta para a principal; na principal, cada menu decide (_escPrincipal).
  _voltar() {
    if (this.atual !== 'principal') this.mostrarTela('principal');
    else this._escPrincipal?.();
  }

  _mover(passo) {
    const ativos = this.telas[this.atual].botoes.filter((b) => !b.disabled);
    if (!ativos.length) return;
    const i = ativos.indexOf(this._selecionado);
    this._selecionar(ativos[(i + passo + ativos.length) % ativos.length]);
  }

  _aoTeclar(e) {
    e.stopImmediatePropagation();   // nada chega ao jogo enquanto o menu está aberto
    const c = e.code;
    if (c === 'ArrowUp' || c === 'KeyW') this._mover(-1);
    else if (c === 'ArrowDown' || c === 'KeyS') this._mover(1);
    else if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') {
      if (!e.repeat) { som.ui('confirmar'); this._selecionado?.click(); }
    } else if (c === 'Escape') {
      if (!e.repeat) { som.ui('voltar'); this._voltar(); }
    } else return;  // Tab e o resto seguem o comportamento normal do navegador
    e.preventDefault();
  }
}

// Menu inicial. Fica aberto até alguém chamar destruir() (a MenuScene faz isso ao trocar de cena).
//   podeContinuar: se existe jogo salvo (área 3). Sem save, "Continuar" aparece desativado.
export class MenuInicial extends Menu {
  // resumo: texto do jogo salvo (aparece embaixo do Continuar). onSalvarArquivo / onCarregarArquivo: o save
  // como arquivo no computador (o botão de salvar só aparece quando existe jogo salvo).
  constructor({ podeContinuar = false, resumo = '', onNovaCampanha, onContinuar, onSalvarArquivo, onCarregarArquivo, parent = document.body } = {}) {
    super('menu-inicial', parent);
    const coluna = el('menu-coluna');
    this.raiz.append(coluna);

    // a logo fica fixa; só a lista embaixo dela troca entre as telas
    const logo = criarLogo({ largura: 'clamp(220px, 27vw, 360px)' });
    const lema = el('menu-rotulo', 'p', 'Reconquiste o que ainda é seu');
    const marca = el('menu-marca');
    marca.append(logo, lema);
    coluna.append(marca);

    // mesma ordem da identidade: Continuar primeiro (sem save, a seleção começa em Novo jogo)
    this._criarTela('principal', [], [
      { texto: 'Continuar', acao: () => onContinuar?.(), desativado: !podeContinuar, dica: podeContinuar ? resumo : 'nenhum jogo salvo' },
      { texto: 'Novo jogo', acao: () => onNovaCampanha?.(), dica: podeContinuar ? 'começa do zero no lugar do jogo salvo' : '' },
      ...(onCarregarArquivo ? [{ texto: 'Carregar do computador', acao: () => onCarregarArquivo(), dica: 'abre um arquivo de save (.json)' }] : []),
      ...(onSalvarArquivo && podeContinuar ? [{ texto: 'Salvar no computador', acao: () => onSalvarArquivo(), dica: 'baixa o jogo salvo como arquivo' }] : []),
      { texto: 'Controles', acao: () => this.mostrarTela('controles') },
      { texto: 'Créditos', acao: () => this.mostrarTela('creditos') },
    ], coluna);
    this._criarTela('controles', [el('', 'h3', 'Controles'), tabela(CONTROLES, true)], [
      { texto: 'Voltar', acao: () => this.mostrarTela('principal') },
    ], coluna);
    this._criarTela('creditos', [el('', 'h3', 'Créditos'), listaNomes(CREDITOS), el('menu-rotulo', 'p', 'Computação Gráfica · UNIFESP · 2026')], [
      { texto: 'Voltar', acao: () => this.mostrarTela('principal') },
    ], coluna);

    const rodape = el('menu-rodape');
    const teclas = el('menu-teclas');
    teclas.innerHTML = '<span><kbd class="menu-tecla">↑</kbd> <kbd class="menu-tecla">↓</kbd> escolher</span>'
      + '<span><kbd class="menu-tecla">Enter</kbd> confirmar</span><span><kbd class="menu-tecla">Esc</kbd> voltar</span>';
    rodape.append(teclas, el('menu-rotulo', 'p', 'O Rio ainda é nosso.'));
    coluna.append(rodape);

    // cascata na primeira vez: logo, lema, cada botão e o rodapé (o último a terminar encerra)
    [logo, lema, ...this.telas.principal.botoes, rodape].forEach((e, i) => {
      e.classList.add('menu-anima');
      e.style.setProperty('--i', i);
    });
    this.raiz.classList.add('menu-entrada');
    rodape.addEventListener('animationend', () => this.raiz.classList.remove('menu-entrada'), { once: true });
  }
}

// Menu de pausa. Depois de ativar(), Esc abre e fecha, e o jogo congela enquanto ele está aberto.
// Também abre sozinho se a aba perde o foco no meio da partida.
//   game: o Game. Pausar = parar o laço de animação; continuar = game.start() (o dt volta limitado a 0,05).
//   onReiniciar, onSair: chamados depois que o jogo volta a rodar, para quem chamou trocar de cena.
//   travarMouse: em primeira pessoa, o Esc do navegador solta o mouse sem avisar a página; então a pausa abre
//   quando o mouse é solto (se podePausar() deixar) e "Continuar" trava o mouse de novo no canvas do jogo.
export class MenuPausa extends Menu {
  constructor({ game, onReiniciar, onSair, travarMouse = true, podePausar = () => true, parent = document.body } = {}) {
    super('menu-pausa', parent);
    this.game = game;
    this.ativo = false;
    this.travarMouse = travarMouse;
    this.podePausar = podePausar;
    const caixa = el('menu-caixa');
    this.raiz.append(caixa);

    // título da pausa com o monograma RZ da identidade
    const titulo = el('menu-titulo menu-titulo-rz', 'h2');
    titulo.append(criarLogo({ versao: 'rz' }), 'Pausado');
    this._criarTela('principal', [titulo], [
      { texto: 'Continuar', acao: () => this.continuar() },
      { texto: 'Reiniciar fase', acao: () => { this.continuar(); onReiniciar?.(); } },
      { texto: 'Controles', acao: () => this.mostrarTela('controles') },
      { texto: 'Sair para o menu', acao: () => { this.fechar(); onSair?.(); } },
    ], caixa);
    this._criarTela('controles', [el('menu-titulo', 'h2', 'Controles'), tabela(CONTROLES, true)], [
      { texto: 'Voltar', acao: () => this.mostrarTela('principal') },
    ], caixa);
    this._escPrincipal = () => this.continuar();

    this._esc = (e) => {
      // no modo apresentação da fase (tecla H), o Esc fecha o painel em vez de pausar
      if (this.aberto || e.code !== 'Escape' || e.repeat || document.body.classList.contains('modo-apresentacao')) return;
      e.stopImmediatePropagation();
      this.abrir();
    };
    this._sumiu = () => { if (document.hidden && !this.aberto) this.abrir(); };
    this._mouseSolto = () => {
      if (this.travarMouse && !document.pointerLockElement && !this.aberto && this.podePausar()) this.abrir();
    };
  }

  // Fecha e volta a travar o mouse (precisa vir de um clique ou tecla, como manda o navegador).
  continuar() {
    this.fechar();
    if (!this.travarMouse) return;
    try { this.game?.renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch { /* sem trava: a arena mostra "clique para jogar" */ }
  }

  // Liga a pausa (chamar quando a partida começa) e desliga (quando sai da arena).
  ativar() {
    if (this.ativo) return;
    this.ativo = true;
    window.addEventListener('keydown', this._esc, true);
    document.addEventListener('visibilitychange', this._sumiu);
    document.addEventListener('pointerlockchange', this._mouseSolto);
  }

  desativar() {
    this.fechar();
    this.ativo = false;
    window.removeEventListener('keydown', this._esc, true);
    document.removeEventListener('visibilitychange', this._sumiu);
    document.removeEventListener('pointerlockchange', this._mouseSolto);
  }

  abrir(tela) {
    if (!this.ativo) return;
    const jaAberto = this.aberto;
    super.abrir(tela);
    if (!jaAberto) this.game?.renderer.setAnimationLoop(null);
  }

  fechar() {
    if (!this.aberto) return;
    super.fechar();
    this.game?.start();
  }

  destruir() {
    this.desativar();
    super.destruir();
  }
}

// Menu de uma estação da base: melhorias com custo, conversa com o responsável e (no Comando) sair em missão.
// Abre um novo a cada visita (os recursos mudam). onComprar(id) é chamado depois de pagar e subir o nível.
export class MenuEstacao extends Menu {
  constructor({ id, story, conversa = null, onComprar, onConversar, onMissao, onFechar, parent = document.body } = {}) {
    super('menu-pausa menu-estacao', parent);
    const est = ESTACOES[id];
    const nivel = story.estacoes[id] ?? 0;
    const caixa = el('menu-caixa');
    this.raiz.append(caixa);
    const titulo = el('menu-titulo', 'h2', est.nome);
    const recursos = el('menu-recursos', 'p');
    recursos.innerHTML = `Sucata <b>${story.recursos.sucata}</b> Suprimentos <b>${story.recursos.suprimentos}</b>`;
    const info = el('menu-nivel', 'p', `${PERSONAGENS[est.responsavel]?.nome ?? ''} · nível ${nivel} de ${est.niveis.length}`);
    const prox = est.niveis[nivel];
    const custoTxt = (c) => Object.entries(c).map(([k, v]) => `${v} de ${k}`).join(' + ');
    const itens = [];
    if (prox) {
      itens.push({
        texto: prox.texto, dica: `${prox.efeito} · ${custoTxt(prox.custo)}`, desativado: !story.podePagar(prox.custo),
        acao: () => { if (story.pagar(prox.custo)) { story.registrar(est.evento); this.destruir(); onComprar?.(id); } },
      });
    } else {
      itens.push({ texto: 'Tudo melhorado', desativado: true });
    }
    if (conversa) itens.push({ texto: `Conversar com ${PERSONAGENS[est.responsavel].nome}`, acao: () => { this.destruir(); onConversar?.(); } });
    if (onMissao) itens.push({ texto: 'Sair em missão', acao: () => { this.destruir(); onMissao(); } });
    itens.push({ texto: 'Voltar', acao: () => { this.destruir(); onFechar?.(); } });
    this._criarTela('principal', [titulo, recursos, info], itens, caixa);
    this._escPrincipal = () => { this.destruir(); onFechar?.(); };
  }
}
