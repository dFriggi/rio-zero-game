// Tela de equipamento, no portão da base, antes de sair em missão: o Rafael leva duas armas e escolhe o acessório
// de cada encaixe (mira, cano, carregador, trilho) entre os que já achou pelos mapas. No meio, a arma gira numa
// vitrine 3D com os acessórios montados; embaixo, as barras mostram o que muda (verde melhora, vermelho piora).
//   const tela = new TelaEquipamento({ story, destino: 'Lapa', onSair(), onVoltar() }); tela.abrir();
// Sair grava a escolha em story.equipar(...). Esc volta, Enter sai.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { usarIdentidade } from './identidade.js';
import { ARMAS, PECAS, TODAS_AS_ARMAS } from '../data/armas.js';
import { ACESSORIOS, ENCAIXES, COMPATIVEIS, aplicarAcessorios } from '../data/acessorios.js';
import { Arma } from '../entities/Arma.js';
import { som } from '../core/Som.js';

const PAPEL = {
  besta: 'Quase muda. Um virote por vez',
  pistola: 'Leve e rápida de sacar',
  revolver: 'Seis tiros que derrubam',
  submetralhadora: 'Rajada curta, de perto',
  escopeta: 'Abre caminho no aperto',
  fuzil: 'Automático e firme',
  rifle: 'Um tiro, uma cabeça',
  facao: 'Silencioso e sem recarga',
};

// atributos (0..1) para as barras, a partir da ficha já com acessórios
const ATRIBUTOS = [
  ['Dano', (d) => (d.dano * (d.chumbos ?? 1)) / 110],
  ['Cadência', (d) => (1 / d.intervalo) / 13.5],
  ['Precisão', (d) => 1 - Math.min(1, (d.dispersao[0] * 0.6 + d.dispersao[1] * 0.4) / 0.08)],
  ['Recarga', (d) => (Number.isFinite(d.pente) ? Math.min(1, 0.6 / Math.max(0.3, d.recarga)) : 1)],
  ['Controle', (d) => 1 - Math.min(1, d.recuo / 0.12)],
  ['Silêncio', (d) => 1 - Math.min(1, d.ruido / 40)],
];

const CSS = `
.eq-raiz { position: fixed; inset: 0; z-index: 30; display: grid; grid-template-rows: auto 1fr auto; gap: 18px; padding: 28px 32px 24px;
  background: radial-gradient(ellipse at 50% 40%, rgba(12, 14, 18, 0.95), rgba(5, 6, 9, 0.985) 75%); color: var(--rz-branco); font-family: var(--rz-texto);
  animation: eq-surge 220ms var(--rz-ease-out) both; }
.eq-raiz *, .eq-raiz *::before { box-sizing: border-box; }
.eq-raiz button { font: inherit; color: inherit; }
.eq-topo { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; }
.eq-rotulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 10px; letter-spacing: 0.3em; text-transform: uppercase; color: var(--rz-verde); }
.eq-topo h1 { margin: 6px 0 0; font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(24px, 3vw, 34px); letter-spacing: 0.14em; text-transform: uppercase; }
.eq-corpo { display: grid; grid-template-columns: minmax(230px, 290px) minmax(0, 1fr) minmax(250px, 320px); gap: 22px; min-height: 0; }
.eq-coluna { display: flex; flex-direction: column; gap: 8px; min-height: 0; overflow-y: auto; scrollbar-width: thin; animation: eq-sobe 260ms var(--rz-ease-out) both; }
.eq-coluna:nth-child(2) { animation-delay: 40ms; } .eq-coluna:nth-child(3) { animation-delay: 80ms; }
.eq-coluna > .eq-rotulo { margin-bottom: 4px; color: var(--rz-cinza-claro); }

/* arsenal */
.eq-arma { position: relative; display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; width: 100%; padding: 12px 14px 12px 16px; text-align: left; cursor: pointer;
  background: rgba(20, 21, 24, 0.82); border: 1px solid rgba(234, 234, 234, 0.07); border-radius: 3px; transition: background-color 140ms ease, border-color 140ms ease, transform 120ms ease-out; }
.eq-arma::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 8px; width: 2px; background: transparent; transition: background-color 140ms ease; }
.eq-arma b { font-family: var(--rz-titulo); font-weight: 700; font-size: 14px; letter-spacing: 0.02em; }
.eq-arma span { grid-column: 1; font-size: 11px; color: var(--rz-cinza-claro); }
.eq-arma i { grid-row: 1 / 3; grid-column: 2; align-self: center; min-width: 24px; height: 24px; display: grid; place-items: center; font-style: normal;
  font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; border: 1px solid rgba(234, 234, 234, 0.18); border-radius: 2px; color: transparent; }
.eq-arma.eq-foco { border-color: rgba(234, 234, 234, 0.22); background: rgba(30, 31, 35, 0.9); }
.eq-arma.eq-levando::before { background: var(--rz-verde); box-shadow: 0 0 8px rgba(183, 255, 59, 0.6); }
.eq-arma.eq-levando i { background: var(--rz-verde); border-color: var(--rz-verde); color: #0b0b0b; }
.eq-arma.eq-trancada { cursor: default; opacity: 0.5; }
.eq-arma.eq-trancada i { border-style: dashed; }
.eq-arma:active:not(.eq-trancada) { transform: scale(0.98); }
.eq-progresso { grid-column: 1; height: 3px; margin-top: 6px; background: rgba(234, 234, 234, 0.1); }
.eq-progresso em { display: block; height: 100%; background: #e8e0c8; }

/* vitrine */
.eq-vitrine { position: relative; display: flex; flex-direction: column; min-height: 0; }
.eq-palco { position: relative; flex: 1; min-height: 220px; border: 1px solid rgba(234, 234, 234, 0.06); border-radius: 3px; background-color: #0b0c0f;
  background-image: radial-gradient(ellipse at 50% 60%, rgba(183, 255, 59, 0.06), transparent 60%), repeating-linear-gradient(0deg, rgba(234, 234, 234, 0.025) 0 1px, transparent 1px 40px), repeating-linear-gradient(90deg, rgba(234, 234, 234, 0.025) 0 1px, transparent 1px 40px); cursor: grab; }
.eq-palco:active { cursor: grabbing; }
.eq-palco canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.eq-nome { position: absolute; left: 18px; top: 16px; pointer-events: none; }
.eq-nome h2 { margin: 4px 0 2px; font-family: var(--rz-titulo); font-weight: 700; font-size: 22px; letter-spacing: 0.04em; }
.eq-nome p { margin: 0; font-size: 12px; color: var(--rz-cinza-claro); }
.eq-alternar { position: absolute; left: 18px; bottom: 14px; cursor: pointer; padding: 8px 14px; font-family: var(--rz-titulo); font-weight: 700; font-size: 11px; letter-spacing: 0.14em;
  text-transform: uppercase; background: rgba(11, 11, 11, 0.7); border: 1px solid var(--rz-verde); border-radius: 2px; color: var(--rz-verde); transition: background-color 140ms ease, transform 120ms ease-out; }
.eq-alternar.eq-tirar { border-color: rgba(234, 234, 234, 0.25); color: var(--rz-branco); }
.eq-alternar:active { transform: scale(0.97); }
.eq-alternar:disabled { opacity: 0.35; cursor: default; transform: none; }
.eq-girar { position: absolute; right: 14px; bottom: 12px; font-size: 11px; color: #5e5e5e; pointer-events: none; }
.eq-barras { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 18px; margin-top: 14px; }
.eq-barra { display: grid; gap: 5px; font-size: 11px; color: var(--rz-cinza-claro); }
.eq-barra div { position: relative; height: 4px; background: rgba(234, 234, 234, 0.08); overflow: hidden; }
.eq-barra div i { position: absolute; inset: 0; transform-origin: left; transition: transform 220ms var(--rz-ease-out); }
.eq-barra .eq-base { background: var(--rz-branco); }
.eq-barra .eq-mais { background: var(--rz-verde); }
.eq-barra .eq-menos { background: #ff5a5a; }

/* encaixes */
.eq-encaixe { padding: 12px 14px; background: rgba(20, 21, 24, 0.82); border: 1px solid rgba(234, 234, 234, 0.07); border-radius: 3px; }
.eq-encaixe > .eq-rotulo { display: block; margin-bottom: 8px; color: var(--rz-cinza-claro); }
.eq-opcoes { display: flex; flex-wrap: wrap; gap: 6px; }
.eq-op { padding: 7px 10px; cursor: pointer; font-size: 12px; font-weight: 600; background: transparent; border: 1px solid rgba(234, 234, 234, 0.16); border-radius: 2px;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 120ms ease-out; }
.eq-op.eq-sel { background: rgba(183, 255, 59, 0.14); border-color: var(--rz-verde); color: var(--rz-verde); }
.eq-op:active:not(:disabled) { transform: scale(0.97); }
.eq-op:disabled { cursor: default; color: #4e4e4e; border-style: dashed; }
.eq-desc { min-height: 16px; margin: 8px 0 0; font-size: 11px; line-height: 1.45; color: var(--rz-cinza-claro); }
.eq-vazio { padding: 14px; font-size: 12px; color: var(--rz-cinza-claro); background: rgba(20, 21, 24, 0.6); border-radius: 3px; }

/* rodapé */
.eq-rodape { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding-top: 14px; border-top: 1px solid rgba(234, 234, 234, 0.07); }
.eq-levar { display: flex; gap: 10px; flex-wrap: wrap; font-size: 12px; color: var(--rz-cinza-claro); }
.eq-levar span { display: inline-flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid rgba(234, 234, 234, 0.1); border-radius: 2px; }
.eq-levar b { font-family: var(--rz-titulo); color: var(--rz-branco); }
.eq-levar kbd { font: 700 11px var(--rz-titulo); color: var(--rz-verde); }
.eq-botoes { display: flex; gap: 10px; }
.eq-botoes button { cursor: pointer; padding: 12px 22px; border: 1px solid rgba(234, 234, 234, 0.25); background: transparent; font-family: var(--rz-titulo); font-weight: 700;
  font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; transition: background-color 140ms ease, transform 120ms ease-out; }
.eq-botoes .eq-sair { background: var(--rz-verde); border-color: var(--rz-verde); color: #0b0b0b; }
.eq-botoes button:active { transform: scale(0.97); }
.eq-botoes button:disabled { opacity: 0.4; cursor: default; transform: none; }
@media (hover: hover) and (pointer: fine) {
  .eq-arma:not(.eq-trancada):hover { background: rgba(30, 31, 35, 0.9); }
  .eq-op:not(:disabled):not(.eq-sel):hover { border-color: rgba(234, 234, 234, 0.4); }
  .eq-botoes button:not(.eq-sair):hover { background: rgba(234, 234, 234, 0.06); }
  .eq-botoes .eq-sair:hover { background: #c8ff5a; }
}
@media (max-width: 900px) {
  .eq-raiz { padding: 18px 16px; overflow-y: auto; grid-template-rows: auto auto auto; }
  .eq-corpo { grid-template-columns: 1fr; }
  .eq-palco { min-height: 240px; }
  .eq-barras { grid-template-columns: repeat(2, 1fr); }
}
@keyframes eq-surge { from { opacity: 0; } }
@keyframes eq-sobe { from { opacity: 0; transform: translateY(8px); } }
@media (prefers-reduced-motion: reduce) { .eq-coluna { animation-name: eq-surge; } .eq-barra div i { transition: none; } }
`;

const el = (c, t = 'div', txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; };

// Vitrine 3D: um renderizador pequeno só para a arma em foco, com reflexo de estúdio no metal
class Vitrine {
  constructor(palco) {
    this.palco = palco;
    this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.ACESFilmicToneMapping;
    palco.append(this.r.domElement);
    this.cena = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.r);
    this.cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    const chave = new THREE.DirectionalLight(0xfff2e0, 2.2); chave.position.set(-1.5, 2, 2);
    const recorte = new THREE.DirectionalLight(0xd8ffa0, 0.8); recorte.position.set(2, 0.5, -2);
    this.cena.add(chave, recorte, new THREE.HemisphereLight(0x8090a0, 0x101010, 0.6));
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    this.giro = 0.6; this.inclina = 0.15; this.auto = true;
    this.pivo = new THREE.Group();
    this.cena.add(this.pivo);
    // arrastar gira; solto, volta a girar sozinho devagar
    palco.addEventListener('pointerdown', (e) => { this.arrasto = { x: e.clientX, y: e.clientY, g: this.giro, i: this.inclina }; palco.setPointerCapture(e.pointerId); this.auto = false; });
    palco.addEventListener('pointermove', (e) => { if (!this.arrasto) return; this.giro = this.arrasto.g + (e.clientX - this.arrasto.x) * 0.01; this.inclina = Math.max(-0.6, Math.min(0.8, this.arrasto.i + (e.clientY - this.arrasto.y) * 0.006)); });
    const soltar = () => { this.arrasto = null; clearTimeout(this._volta); this._volta = setTimeout(() => { this.auto = true; }, 1800); };
    palco.addEventListener('pointerup', soltar);
    palco.addEventListener('pointercancel', soltar);
    this._tamanho();
    this._obs = new ResizeObserver(() => this._tamanho());
    this._obs.observe(palco);
    this._t0 = performance.now();
    const laco = () => { this._raf = requestAnimationFrame(laco); this._desenhar(); };
    laco();
  }

  mostrar(id, montagem) {
    this.pivo.clear();
    const arma = new Arma(id, montagem);
    const m = arma.modelo;
    m.position.set(0, 0, 0); m.rotation.set(0, 0, 0);
    m.traverse((o) => { if (o.userData.mao || o === arma.feixe || o.isPointLight || o === arma.clarao) o.visible = false; });
    // centraliza e enquadra pelo tamanho do que ficou visível
    const caixa = new THREE.Box3();
    m.updateMatrixWorld(true);
    m.traverse((o) => { if (o.isMesh && !this._escondido(o)) caixa.expandByObject(o); });
    const c = caixa.getCenter(new THREE.Vector3()), t = caixa.getSize(new THREE.Vector3());
    m.position.sub(c);
    this.pivo.add(m);
    this.raio = Math.max(t.x, t.y, t.z) * 0.62 + 0.02;
  }

  _escondido(o) { for (let p = o; p; p = p.parent) if (!p.visible) return true; return false; }

  _tamanho() {
    const w = this.palco.clientWidth, h = this.palco.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  _desenhar() {
    const t = (performance.now() - this._t0) / 1000;
    if (this.auto) this.giro += 0.004;
    const d = (this.raio ?? 0.4) / Math.tan((this.cam.fov * Math.PI) / 360) * (this.cam.aspect < 1.2 ? 1.25 : 1);
    this.cam.position.set(Math.sin(this.giro) * d * Math.cos(this.inclina), Math.sin(this.inclina) * d + Math.sin(t * 0.8) * 0.004, Math.cos(this.giro) * d * Math.cos(this.inclina));
    this.cam.lookAt(0, 0, 0);
    this.r.render(this.cena, this.cam);
  }

  destruir() {
    cancelAnimationFrame(this._raf);
    this._obs.disconnect();
    this.cena.environment?.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
  }
}

export class TelaEquipamento {
  constructor({ story, destino = '', onSair, onVoltar }) {
    this.story = story;
    this.destino = destino;
    this.onSair = onSair;
    this.onVoltar = onVoltar;
    const eq = story.equipamento();
    this.levar = eq.map((a) => a.id);
    // montagem de todas as armas (a escolha fica guardada mesmo das que não vão agora)
    this.montagem = {};
    for (const id of story.arsenal()) this.montagem[id] = story.montagemDe(id);
    this.foco = this.levar[0];
  }

  abrir() {
    usarIdentidade();
    let css = document.getElementById('eq-css');
    if (!css) { css = el('', 'style'); css.id = 'eq-css'; document.head.append(css); }
    css.textContent = CSS;
    const r = this.raiz = el('eq-raiz');
    const topo = el('eq-topo');
    const tit = el('');
    tit.append(el('eq-rotulo', 'span', `Portão da base · próxima missão: ${this.destino}`), el('', 'h1', 'Equipamento'));
    topo.append(tit, el('eq-rotulo', 'span', 'Leve duas armas'));
    const corpo = el('eq-corpo');
    this.colArsenal = el('eq-coluna');
    const colVitrine = el('eq-coluna eq-vitrine');
    this.palco = el('eq-palco');
    this.nomeEl = el('eq-nome');
    this.btAlternar = el('eq-alternar', 'button');
    this.btAlternar.type = 'button';
    this.btAlternar.addEventListener('pointerdown', (e) => e.stopPropagation());   // não começa a girar a vitrine
    this.btAlternar.addEventListener('click', () => this._alternar(this.foco));
    this.palco.append(this.nomeEl, this.btAlternar, el('eq-girar', 'span', 'Arraste para girar'));
    this.barrasEl = el('eq-barras');
    colVitrine.append(this.palco, this.barrasEl);
    this.colEncaixes = el('eq-coluna');
    corpo.append(this.colArsenal, colVitrine, this.colEncaixes);
    const rodape = el('eq-rodape');
    this.levarEl = el('eq-levar');
    const botoes = el('eq-botoes');
    this.btVoltar = el('', 'button', 'Voltar');
    this.btSair = el('eq-sair', 'button', 'Sair em missão');
    [this.btVoltar, this.btSair].forEach((b) => { b.type = 'button'; botoes.append(b); });
    this.btVoltar.addEventListener('click', () => this.voltar());
    this.btSair.addEventListener('click', () => this.sair());
    rodape.append(this.levarEl, botoes);
    r.append(topo, corpo, rodape);
    document.body.append(r);
    this.vitrine = new Vitrine(this.palco);
    this._tecla = (e) => {
      if (e.code === 'Escape') { e.preventDefault(); this.voltar(); }
      else if (e.code === 'Enter') { e.preventDefault(); this.sair(); }
    };
    window.addEventListener('keydown', this._tecla);
    this._desenhar();
  }

  _desenhar() {
    this._arsenal();
    this._encaixes();
    this._barras();
    this._levar();
    const def = ARMAS[this.foco];
    this.nomeEl.innerHTML = '';
    const levando = this.levar.indexOf(this.foco);
    this.nomeEl.append(el('eq-rotulo', 'span', levando >= 0 ? `Arma ${levando + 1}` : 'Fica na base'), el('', 'h2', def.nome), el('', 'p', PAPEL[this.foco] ?? ''));
    this.btAlternar.textContent = levando >= 0 ? 'Deixar na base' : 'Levar esta';
    this.btAlternar.classList.toggle('eq-tirar', levando >= 0);
    this.btAlternar.disabled = levando >= 0 && this.levar.length < 2;
    if (this._mostrando !== this._chave()) { this._mostrando = this._chave(); this.vitrine.mostrar(this.foco, this.montagem[this.foco]); }
  }

  _chave() { return this.foco + JSON.stringify(this.montagem[this.foco] ?? {}); }

  _arsenal() {
    const c = this.colArsenal;
    c.textContent = '';
    c.append(el('eq-rotulo', 'span', 'Arsenal'));
    const tem = this.story.arsenal();
    for (const id of TODAS_AS_ARMAS) {
      const livre = tem.includes(id);
      const b = el('eq-arma', 'button');
      b.type = 'button';
      const i = this.levar.indexOf(id);
      b.classList.toggle('eq-levando', i >= 0);
      b.classList.toggle('eq-foco', id === this.foco);
      b.classList.toggle('eq-trancada', !livre);
      b.append(el('', 'b', ARMAS[id].nome), el('', 'i', i >= 0 ? String(i + 1) : ''));
      if (livre) b.append(el('', 'span', PAPEL[id]));
      else {
        const n = this.story.pecas[id] ?? 0, total = PECAS[id] ?? 1;
        b.append(el('', 'span', `Peças ${n} / ${total} · nas missões secundárias`));
        const pr = el('eq-progresso'); const f = el('', 'em'); f.style.width = `${(n / total) * 100}%`; pr.append(f); b.append(pr);
        b.disabled = true;
      }
      b.addEventListener('click', () => this._clicarArma(id));
      c.append(b);
    }
  }

  // clicar na lista põe a arma na vitrine (e já leva, se ainda cabe); clicar de novo, ou no botão da vitrine,
  // leva ou deixa na base. São duas no máximo: levar uma terceira tira a escolhida há mais tempo.
  _clicarArma(id) {
    som.ui('mover');
    if (this.foco !== id) { this.foco = id; if (this.levar.length < 2 && !this.levar.includes(id)) this.levar.push(id); this._desenhar(); }
    else this._alternar(id);
  }

  _alternar(id) {
    if (this.levar.includes(id)) { if (this.levar.length > 1) this.levar = this.levar.filter((x) => x !== id); }
    else { this.levar.push(id); if (this.levar.length > 2) this.levar.shift(); }
    som.ui('mover');
    this._desenhar();
  }

  _encaixes() {
    const c = this.colEncaixes;
    c.textContent = '';
    c.append(el('eq-rotulo', 'span', 'Acessórios'));
    const compat = COMPATIVEIS[this.foco] ?? [];
    if (!compat.length) { c.append(el('eq-vazio', 'p', this.foco === 'facao' ? 'O facão não leva acessório.' : 'Esta arma não leva acessório.')); return; }
    const m = (this.montagem[this.foco] ??= {});
    for (const [enc, nome] of Object.entries(ENCAIXES)) {
      const opcoes = compat.filter((id) => ACESSORIOS[id].encaixe === enc);
      if (!opcoes.length) continue;
      const caixa = el('eq-encaixe');
      const lista = el('eq-opcoes');
      const desc = el('eq-desc', 'p', m[enc] ? ACESSORIOS[m[enc]].texto : 'Nada encaixado.');
      const botao = (texto, id, tem) => {
        const b = el(`eq-op${(m[enc] ?? null) === id ? ' eq-sel' : ''}`, 'button', tem ? texto : '? ? ?');
        b.type = 'button';
        b.disabled = !tem;
        if (!tem) b.title = 'Ainda não achado. Procure nos mapas';
        b.addEventListener('click', () => { som.ui('mover'); if (id) m[enc] = id; else delete m[enc]; this._desenhar(); });
        if (id) b.addEventListener('pointerenter', () => { desc.textContent = tem ? ACESSORIOS[id].texto : 'Ainda não achado. Procure jogado pelos mapas.'; });
        b.addEventListener('pointerleave', () => { desc.textContent = m[enc] ? ACESSORIOS[m[enc]].texto : 'Nada encaixado.'; });
        lista.append(b);
      };
      botao('Nenhum', null, true);
      for (const id of opcoes) botao(ACESSORIOS[id].nome, id, this.story.acessorios.has(id));
      caixa.append(el('eq-rotulo', 'span', nome), lista, desc);
      c.append(caixa);
    }
  }

  _barras() {
    const base = ARMAS[this.foco], com = aplicarAcessorios(base, this.montagem[this.foco]);
    const c = this.barrasEl;
    c.textContent = '';
    for (const [nome, f] of ATRIBUTOS) {
      const a = Math.max(0.04, Math.min(1, f(base))), b = Math.max(0.04, Math.min(1, f(com)));
      const linha = el('eq-barra');
      const barra = el('');
      const fundo = el('eq-base', 'i'), dif = el(b >= a ? 'eq-mais' : 'eq-menos', 'i');
      // a parte comum em branco; o que o acessório soma (verde) ou tira (vermelho) por cima
      fundo.style.transform = `scaleX(${Math.min(a, b)})`;
      dif.style.transform = `scaleX(${Math.max(a, b)})`;
      dif.style.zIndex = 0; fundo.style.zIndex = 1;
      barra.append(dif, fundo);
      linha.append(el('', 'span', nome), barra);
      c.append(linha);
    }
  }

  _levar() {
    const c = this.levarEl;
    c.textContent = '';
    this.levar.forEach((id, i) => {
      const s = el('', 'span');
      const n = Object.keys(this.montagem[id] ?? {}).length;
      s.append(el('', 'kbd', String(i + 1)), el('', 'b', ARMAS[id].nome));
      if (n) s.append(document.createTextNode(`+ ${n} acessório${n > 1 ? 's' : ''}`));
      c.append(s);
    });
    if (this.levar.length < 2) c.append(el('', 'span', 'Escolha mais uma arma'));
    this.btSair.disabled = this.levar.length < 1;
  }

  sair() {
    if (!this.levar.length || this.fechada) return;
    this.story.equipar(this.levar, this.montagem);
    som.ui('confirmar');
    this.fechar();
    this.onSair?.();
  }

  voltar() {
    if (this.fechada) return;
    this.story.equipar(this.levar, this.montagem);   // a escolha fica guardada mesmo voltando
    this.fechar();
    this.onVoltar?.();
  }

  fechar() {
    this.fechada = true;
    window.removeEventListener('keydown', this._tecla);
    this.vitrine.destruir();
    this.raiz.remove();
  }
}
