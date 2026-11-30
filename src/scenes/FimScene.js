// Fim da campanha: depois das cenas do final, o memorial da Praça Mauá ao fundo e o placar da campanha inteira
// por cima (pontos somados dos recordes, estrelas, abates, Reconquista e o placar de cada fase).
// Daqui o jogador começa uma campanha nova ou volta ao menu. "Continuar" num save terminado também cai aqui.
//
// Uso:
//   game.changeScene(new FimScene(game, { story, onNovaCampanha, onMenu }))
import * as THREE from 'three';
import { Hud } from '../ui/Hud.js';
import { montarPalco } from './palcos.js';
import { liberar } from './palcos-visual.js';
import { PHASES } from '../data/phases.js';
import { som } from '../core/Som.js';
import { PERSONAGENS } from '../data/story.js';
import { CREDITOS } from '../ui/Menus.js';

// Agradecimento (texto aprovado em 25/11): entra logo depois das cenas do final, antes do placar. Os nomes são os dos
// Créditos do menu, em ordem alfabética. Enter, Espaço ou clique seguem para o placar.
const AGRADECIMENTO = {
  titulo: 'Obrigado por jogar Rio Zero.',
  texto: 'Foram noventa dias pra tomar o Rio de volta, e você não largou nenhum.',
  rodape: 'Computação Gráfica · UNIFESP · 2026',
};
const CSS_AGRADECIMENTO = `
.fim-obrigado { position: fixed; inset: 0; z-index: 45; display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 24px 16px; box-sizing: border-box; text-align: center; cursor: pointer; font-family: var(--rz-texto); color: var(--rz-branco);
  background: radial-gradient(ellipse at 50% 45%, rgba(11, 11, 11, 0.72) 0%, rgba(11, 11, 11, 0.96) 70%); animation: fim-surge 900ms ease-out backwards; }
.fim-obrigado > * { animation: fim-sobe 700ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.fim-obrigado h1 { margin: 0; font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(28px, 5vw, 46px); letter-spacing: 0.02em; text-wrap: balance; }
.fim-obrigado p { margin: 14px 0 0; max-width: 520px; font-size: 16px; line-height: 1.5; color: var(--rz-cinza-claro); text-wrap: pretty; }
.fim-obrigado .fim-linha { width: 64px; height: 2px; margin: 30px 0 26px; background: var(--rz-verde); box-shadow: 0 0 12px rgba(183, 255, 59, 0.6); }
.fim-obrigado .fim-rotulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.32em; text-transform: uppercase; color: var(--rz-verde); }
.fim-obrigado ul { list-style: none; margin: 16px 0 0; padding: 0; display: grid; gap: 9px; }
.fim-obrigado li { font-family: var(--rz-titulo); font-weight: 500; font-size: 19px; }
.fim-obrigado small { margin-top: 30px; font-size: 12px; letter-spacing: 0.14em; color: var(--rz-cinza-claro); }
.fim-obrigado .fim-dica { margin-top: 26px; font-size: 12px; color: var(--rz-cinza-claro); opacity: 0.7; }
.fim-obrigado.fim-saindo { opacity: 0; transition: opacity 400ms ease-out; pointer-events: none; }
@keyframes fim-surge { from { opacity: 0; } }
@keyframes fim-sobe { from { opacity: 0; transform: translateY(10px); } }
@media (prefers-reduced-motion: reduce) { .fim-obrigado, .fim-obrigado > * { animation: none; } }
`;

// "Por que esse final": o medidor de cada um, se passou da marca e de onde vieram os pontos (StorySystem.motivosDoFinal)
const sinal = (v) => (v > 0 ? `+${v}` : `−${Math.abs(v)}`);
function porqueDoFinal(story) {
  const m = story.motivosDoFinal();
  return ['marcos', 'helena'].map((id) => {
    const x = m[id];
    const base = id === 'marcos' ? 'Comando e base' : 'Enfermaria e base';
    const partes = [['Dilemas', x.dilemas], ['Prólogo', x.prologo], [base, x.base], ['Fases', x.fases]].filter(([, v]) => v).map(([n, v]) => `${n} ${sinal(v)}`);
    return { nome: PERSONAGENS[id].nome, cor: PERSONAGENS[id].cor, valor: Math.round(x.valor), limite: m.limite, vive: x.nivel === 'alto', partes: partes.length ? partes : ['sem escolhas por ele'] };
  });
}

// nome de cada final na tela do placar (FINAIS em data/story.js)
export const NOMES_FINAIS = {
  verdadeiro: 'Final verdadeiro',
  marcos_morre: 'Final do Marcos',
  helena_morre: 'Final da Helena',
  amargo: 'Final amargo',
};

const CAMERA = { raio: 13, altura: 3.2, giro: -0.25, velocidade: 0.035, olhar: new THREE.Vector3(0, 2.6, -3), fov: 46 };

export class FimScene {
  constructor(game, opts = {}) {
    this.game = game;
    this.opts = opts;
  }

  init() {
    this.scene = new THREE.Scene();
    this.fx = montarPalco(this.scene, 'memorial');
    som.estadoMusica('menu');
    som.iniciarAmbiente('menu');
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, this.game.aspect, 0.1, 400);
    this._posicionar(0);

    if (this.opts.agradecer) this._agradecer();
    else this._placar();
  }

  _agradecer() {
    if (!document.getElementById('fim-obrigado-css')) {
      const st = document.createElement('style');
      st.id = 'fim-obrigado-css';
      st.textContent = CSS_AGRADECIMENTO;
      document.head.append(st);
    }
    const tela = document.createElement('div');
    tela.className = 'fim-obrigado';
    const item = (tag, texto, cls = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (texto) e.textContent = texto; return e; };
    const nomes = item('ul');
    [...CREDITOS].sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach((n) => nomes.append(item('li', n)));
    const partes = [item('h1', AGRADECIMENTO.titulo), item('p', AGRADECIMENTO.texto), item('div', '', 'fim-linha'), item('span', 'Feito por', 'fim-rotulo'), nomes,
      item('small', AGRADECIMENTO.rodape), item('span', 'Enter ou clique para ver o placar', 'fim-dica')];
    partes.forEach((e, i) => e.style.setProperty('--atraso', `${300 + i * 260}ms`));
    tela.append(...partes);
    tela.addEventListener('click', () => this._seguir());
    document.body.append(tela);
    this.obrigado = tela;
    this.obrigadoT = 0;
  }

  // sai do agradecimento para o placar (só depois de um instante, para o Enter da última fala não pular a tela)
  _seguir() {
    if (!this.obrigado || this.obrigadoT < 1.2) return;
    const tela = this.obrigado;
    this.obrigado = null;
    tela.classList.add('fim-saindo');
    setTimeout(() => tela.remove(), 450);
    this._placar();
  }

  _placar() {
    const story = this.opts.story;
    const p = story.placar();
    const parcial = p.reconquista < 60;
    this.hud = new Hud();
    this.hud.raiz.classList.add('hud-so-resultado');
    this.hud.showResult({
      tipo: 'vitoria',
      rotulo: `Fim da campanha · ${NOMES_FINAIS[story.final] ?? 'Dia 90'}`,
      titulo: parcial ? 'A cidade pela metade' : 'O Rio ainda é nosso',
      estrelas: Math.round(p.estrelas / PHASES.length),
      motivo: 'Quem chega a 60 volta do Corcovado. Nos dilemas, quem você apoia ganha 6 e o outro perde 3; cada nível da estação dele na base soma 2.',
      porque: porqueDoFinal(story),
      reconquista: { ganho: p.reconquista, max: 100, sub: parcial ? 'abaixo de 60% a transmissão não chegou a todos' : 'da cidade reconquistada em 90 dias' },
      stats: [
        { nome: 'Pontos', valor: p.pontos, destaque: true },
        { nome: 'Estrelas', valor: p.estrelas },
        { nome: 'Abates', valor: p.abates },
      ],
      fases: PHASES.map((f) => ({ nome: f.nome, pontos: story.recordes[f.id]?.pontos ?? 0, estrelas: story.recordes[f.id]?.estrelas ?? 0 })),
      botoes: [
        { texto: 'Nova campanha', principal: true, acao: () => this.opts.onNovaCampanha?.() },
        { texto: 'Menu inicial', acao: () => this.opts.onMenu?.() },
      ],
      dica: '<b>Enter</b> volta ao menu',
    });
  }

  _posicionar(t) {
    const a = CAMERA.giro + Math.sin(t * CAMERA.velocidade * Math.PI * 2) * 0.12;
    this.camera.position.set(Math.sin(a) * CAMERA.raio, CAMERA.altura, Math.cos(a) * CAMERA.raio);
    this.camera.lookAt(CAMERA.olhar);
  }

  update(dt, t) {
    this.fx?.atualizar(t);
    this._posicionar(t);
    if (this.obrigado) {
      this.obrigadoT += dt;
      if (this.game.input.wasPressed('Enter') || this.game.input.wasPressed('Space')) this._seguir();
      return;
    }
    if (this.game.input.wasPressed('Enter')) this.opts.onMenu?.();
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.obrigado?.remove();
    this.hud?.destruir();
    if (this.scene) liberar(this.scene);
  }
}
