// Base no Forte de Copacabana, andável em primeira pessoa (sem arma na mão).
// Quatro estações, cada uma com o seu responsável: Bancada do Zeca (armas), Enfermaria da Helena (vida),
// Comando do Marcos (defesa e saída em missão) e Cozinha da Dona Cida (cura entre as ondas).
// Chegue perto do responsável e aperte E. Cada nível comprado aparece na estação, e a base ganha mais civis
// andando conforme cresce. Segue o contrato de cena do Game: init/update/render/resize/dispose.
//   new BaseScene(game, { story, onMissao, onConversa(fase, quem) })
import * as THREE from 'three';
import { CameraRig } from '../core/CameraRig.js';
import { Player } from '../entities/Player.js';
import { PosProcesso } from '../core/PosProcesso.js';
import { Caramelo } from '../entities/Caramelo.js';
import { createHumanoid, animateHumanoid, compactarHumanoide } from '../entities/Humanoid.js';
import { montarPalco, criarPersonagem } from './palcos.js';
import { NIVEIS_BASE } from './palcoBase.js';
import { TelaEquipamento } from '../ui/Equipamento.js';
import { liberar } from './palcos-visual.js';
import { ESTACOES } from '../data/base.js';
import { PHASES } from '../data/phases.js';
import { CONVERSAS, PERSONAGENS } from '../data/story.js';
import { MenuEstacao } from '../ui/Menus.js';
import { usarIdentidade, FILTRO, filtrarCanvas } from '../ui/identidade.js';
import { som } from '../core/Som.js';

const LIMITES = { x0: -11.3, x1: 11.3, z0: -6.9, z1: 6 };
// portão da frente: chegar perto e apertar E abre o briefing da missão (o mapa do Rio)
const PORTAO = { x: 0, z: 6.2 };
const OBSTACULOS = [   // fogueira, barris, bancada do Zeca e toras; o resto vem do palco (palcoBase.js)
  { x: 0, z: -3.6, r: 1.3 }, { x: -5.6, z: -6, r: 0.6 }, { x: 7, z: -6, r: 0.6 }, { x: -6.4, z: -5.2, r: 0.5 }, { x: -6.6, z: -6.6, r: 0.5 },
  { x: 2.4, z: -7, r: 0.7 }, { x: 4.2, z: -7, r: 0.7 }, { x: -2.6, z: -2.7, r: 0.6 }, { x: 2.7, z: -2.7, r: 0.6 },
];

const CSS = `
.base-raiz { position: fixed; inset: 0; z-index: 10; pointer-events: none; font-family: var(--rz-texto); color: var(--rz-branco); }
.base-recursos { position: absolute; top: 16px; left: 16px; padding: 12px 16px; display: flex; gap: 18px;
  background: rgba(11, 11, 11, 0.64); border: 1px solid rgba(234, 234, 234, 0.08); border-radius: 3px;
  font-family: var(--rz-titulo); font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--rz-cinza-claro); }
.base-recursos b { display: block; margin-top: 4px; font-size: 20px; letter-spacing: 0.04em; color: var(--rz-branco); }
.base-titulo { position: absolute; top: 18%; left: 50%; transform: translateX(-50%); text-align: center; white-space: nowrap;
  font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(20px, 3vw, 30px); letter-spacing: 0.26em; text-transform: uppercase;
  text-shadow: 0 3px 20px rgba(0, 0, 0, 0.9); transition: opacity 600ms ease-out; }
.base-novo { display: block; margin-top: 14px; font-family: var(--rz-texto); font-style: normal; font-weight: 500; font-size: 14px; letter-spacing: 0.04em; text-transform: none; color: var(--rz-branco); }
.base-titulo small { display: block; margin-top: 10px; font-size: 12px; letter-spacing: 0.3em; color: var(--rz-verde); }
.base-aviso { position: absolute; left: 50%; bottom: 22%; transform: translateX(-50%); padding: 10px 16px; white-space: nowrap;
  background: rgba(11, 11, 11, 0.7); border: 1px solid rgba(183, 255, 59, 0.35); border-radius: 3px;
  font-family: var(--rz-titulo); font-size: 13px; letter-spacing: 0.12em; text-transform: uppercase; opacity: 0; transition: opacity 150ms ease-out; }
.base-aviso.base-on { opacity: 1; }
.base-aviso kbd { margin-right: 8px; padding: 1px 7px; border: 1px solid #3a3a3a; border-radius: 2px; background: #141414; font: inherit; color: var(--rz-verde); }
.base-travar { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
  background: rgba(11, 11, 11, 0.5); pointer-events: auto; cursor: pointer; }
.base-travar strong { font-family: var(--rz-titulo); font-size: 24px; letter-spacing: 0.26em; text-transform: uppercase; }
.base-travar span { font-size: 13px; color: var(--rz-cinza-claro); }
.base-oculto { display: none; }
`;
let cssInjetado = false;

const TONS = { pele: [0xe0b48c, 0xc68642, 0x8d5524, 0xf1c27d, 0xa86f4c], roupa: [0x6a4a3a, 0x3a5a6a, 0x7a6a3a, 0x4a4a5a, 0x8a3a3a, 0x3a6a4a, 0xb8a888], calca: [0x2b3a67, 0x3a3a3a, 0x5a4a3a, 0x2a2a2a] };
const sorteio = (l) => l[Math.floor(Math.random() * l.length)];

export class BaseScene {
  constructor(game, opts = {}) {
    this.game = game;
    this.resolucaoDinamica = true;   // o Game baixa a resolução se o quadro pesar (Game._ajustarResolucao)
    this.opts = opts;
    this.story = opts.story;
  }

  init() {
    this.scene = new THREE.Scene();
    this.fx = montarPalco(this.scene, 'base', { nivel: this.story?.fasesConcluidas ?? 0 });   // a base cresce a cada bairro retomado
    this.obstaculos = [...OBSTACULOS, ...(this.fx.obstaculos ?? [])];
    som.estadoMusica('base');
    som.iniciarAmbiente('base');
    this._desfiltrar = filtrarCanvas(this.game.renderer.domElement, FILTRO.cena);
    this.rig = new CameraRig(this.game.aspect);
    this.scene.add(this.rig.camera);
    this.player = new Player(this.scene, { armas: [] });
    this.player.pos.set(0, 0, 3.2);
    this.rig.snap(this.player);
    this.estado = 'andando';
    this.world = {
      resolve: (p, r) => {
        p.x = Math.max(LIMITES.x0 + r, Math.min(LIMITES.x1 - r, p.x));
        p.z = Math.max(LIMITES.z0 + r, Math.min(LIMITES.z1 - r, p.z));
        for (const o of this.obstaculos) {
          const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1e-4, min = o.r + r;
          if (d < min) { p.x = o.x + (dx / d) * min; p.z = o.z + (dz / d) * min; }
        }
      },
    };
    this.ctx = { world: this.world, disparar: () => {}, aoPousar: (f) => this.rig.pousar(f * 0.15), aoDeslizar: () => {} };

    // responsáveis de cada estação
    this.responsaveis = Object.entries(ESTACOES).map(([id, e]) => {
      const p = compactarHumanoide(criarPersonagem(e.responsavel));   // peças paradas juntas por material: mesmo visual, menos desenhos
      p.position.set(e.pos[0], 0, e.pos[1]);
      p.rotation.y = Math.atan2(e.olha[0] - e.pos[0], e.olha[1] - e.pos[1]);
      p.userData.giroBase = p.rotation.y;
      this.scene.add(p);
      return { id, p, e };
    });

    this.caramelo = this.story.temFlag('caramelo') && !this.story.temFlag('caramelo_morto') ? new Caramelo(this.scene, 1.2, 5) : null;

    this.extras = new THREE.Group();
    this.scene.add(this.extras);
    this.montarMelhorias();
    this.civis = [];
    this.ajustarCivis();
    this.montarHud();
    this.canvas = this.game.renderer.domElement;
    this._clique = () => { if (this.estado === 'andando' && !this.game.input.travado) this.travar(); };
    this.canvas.addEventListener('click', this._clique);
  }

  travar() {
    try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* sem trava: mostra "clique para andar" */ }
  }

  // objetos que aparecem nas estações conforme o nível (a base cresce à vista)
  montarMelhorias() {
    liberar(this.extras);
    this.extras.clear();
    const n = this.story.estacoes;
    const obst = [];   // as melhorias também batem: o Rafael e os civis desviam das macas, mesas e do alvo
    const m = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
    const b = (w, h, d, mat, x, y, z) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); k.position.set(x, y, z); k.castShadow = true; this.extras.add(k); return k; };
    const aco = m(0x2b2d33, { metalness: 0.6 }), madeira = m(0x6b4a30), branco = m(0xe8e4da), saco = m(0x6b6250), verde = m(0x3a5a3a);
    for (let i = 0; i < n.bancada; i++) {           // armas penduradas e caixas de munição
      b(0.7, 0.08, 0.06, aco, 2.2 + i * 0.9, 1.25, -8.78);
      b(0.5, 0.35, 0.35, verde, 2.0 + i * 0.8, 0.18, -8.3);
    }
    for (let i = 0; i < n.enfermaria; i++) {        // macas
      b(0.8, 0.1, 1.9, branco, 9.6 - i * 1.1, 0.55, 2.2);
      obst.push({ x: 9.6 - i * 1.1, z: 1.75, r: 0.5 }, { x: 9.6 - i * 1.1, z: 2.65, r: 0.5 });
      [-0.3, 0.3].forEach((dx) => b(0.05, 0.5, 0.05, aco, 9.6 - i * 1.1 + dx, 0.25, 2.2));
    }
    for (let i = 0; i < n.muralha; i++) {           // mais sacos de areia e um alvo de treino
      for (let x = -12; x <= 12; x += 1) b(0.88, 0.34, 0.52, saco, x, 0.17 + i * 0.34, -9.7);
      if (i === 1) { b(0.6, 0.6, 0.05, m(0xd8d0b8), -9.5, 1.4, 4.5); b(0.06, 1.1, 0.06, madeira, -9.5, 0.55, 4.5); obst.push({ x: -9.5, z: 4.5, r: 0.3 }); }
    }
    for (let i = 0; i < n.cozinha; i++) {           // mesas e panelas
      b(1.6, 0.08, 0.8, madeira, -4.2 - i * 1.9, 0.75, 0.8);
      obst.push({ x: -4.2 - i * 1.9 - 0.45, z: 0.8, r: 0.5 }, { x: -4.2 - i * 1.9 + 0.45, z: 0.8, r: 0.5 });
      [-0.7, 0.7].forEach((dx) => b(0.06, 0.75, 0.06, madeira, -4.2 - i * 1.9 + dx, 0.37, 0.8));
      const panela = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.22, 12), aco);
      panela.position.set(-4.2 - i * 1.9, 0.9, 0.8);
      this.extras.add(panela);
    }
    this.obstaculos = [...OBSTACULOS, ...(this.fx.obstaculos ?? []), ...obst];
  }

  // quantos civis andam pela base: cresce com as melhorias, as fases vencidas e a Reconquista
  ajustarCivis() {
    const total = Object.values(this.story.estacoes).reduce((a, b) => a + b, 0);
    const alvo = Math.min(14, 2 + total + this.story.fasesConcluidas * 2 + Math.floor(this.story.reconquista / 8));
    while (this.civis.length < alvo) {
      const p = compactarHumanoide(createHumanoid({
        skin: sorteio(TONS.pele), shirt: sorteio(TONS.roupa), pants: sorteio(TONS.calca), hair: sorteio([0x1a1a1a, 0x3b2a1a, 0x8a8a8a, 0x5a3a20]), jaqueta: Math.random() < 0.4,
        fecho: sorteio(['ziper', 'botoes']), calcado: sorteio(['tenis', 'tenis', 'social', 'coturno']),
      }));   // ~79 malhas por civil: as peças paradas de cada articulação viram uma por material
      p.position.set(-9 + Math.random() * 18, 0, -1.5 + Math.random() * 3);   // longe de onde o Rafael chega
      this.scene.add(p);
      this.civis.push({ p, alvo: this._pontoLivre(), espera: Math.random() * 3, vel: 0.9 + Math.random() * 0.6 });
    }
  }

  _pontoLivre() {
    const v = new THREE.Vector3(LIMITES.x0 + 1 + Math.random() * (LIMITES.x1 - LIMITES.x0 - 2), 0, -1.5 + Math.random() * 7);
    this.world.resolve(v, 0.5);
    return v;
  }

  montarHud() {
    usarIdentidade();
    if (!cssInjetado) { const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); cssInjetado = true; }
    const el = (c, t = 'div', txt) => { const e = document.createElement(t); e.className = c; if (txt !== undefined) e.textContent = txt; return e; };
    this.raiz = el('base-raiz');
    this.recursosEl = el('base-recursos');
    this.titulo = el('base-titulo');
    this.titulo.innerHTML = `Forte de Copacabana<small>Base · Dia ${[3, 14, 29, 45, 66, 89][Math.max(0, this.story.fasesConcluidas - 1)] ?? 1}</small>`;
    // a base cresceu desde a última visita: conta o que tem de novo
    const nivel = Math.min(NIVEIS_BASE.length - 1, this.story.fasesConcluidas);
    const novo = nivel > 0 && !this.story.temFlag(`base_nivel_${nivel}`);
    if (novo) {
      this.story.setFlag(`base_nivel_${nivel}`);
      const n = el('base-novo', 'em', `O abrigo cresceu · ${NIVEIS_BASE[nivel]}`);
      this.titulo.append(n);
    }
    setTimeout(() => { this.titulo.style.opacity = '0'; }, novo ? 6000 : 3200);
    this.aviso = el('base-aviso');
    this.travarEl = el('base-travar base-oculto');
    this.travarEl.append(el('', 'strong', 'Clique para andar'), el('', 'span', 'WASD anda · mouse olha · E fala com quem cuida da estação'));
    this.travarEl.addEventListener('click', () => this.travar());
    this.raiz.append(this.recursosEl, this.titulo, this.aviso, this.travarEl);
    document.body.append(this.raiz);
    this._atualizarRecursos();
  }

  _atualizarRecursos() {
    const r = this.story.recursos;
    this.recursosEl.innerHTML = `<span>Sucata<b>${r.sucata}</b></span><span>Suprimentos<b>${r.suprimentos}</b></span><span>Reconquista<b>${this.story.reconquista.toFixed(1)}%</b></span><span>Pontos<b>${this.story.placar().pontos.toLocaleString('pt-BR')}</b></span>`;
  }

  // conversa da base disponível com o Marcos ou a Helena nesta visita (uma vez por fase)
  _conversa(quem) {
    const fase = Math.max(1, this.story.fasesConcluidas);
    if (!['marcos', 'helena'].includes(quem) || !CONVERSAS[fase]?.[quem]) return null;
    return this.story.temFlag(`conversa_${fase}_${quem}`) ? null : { fase, quem };
  }

  // portão: antes de sair, escolhe as duas armas e os acessórios (ui/Equipamento.js)
  abrirEquipamento() {
    this.estado = 'menu';
    if (document.pointerLockElement) document.exitPointerLock();
    this.equip = new TelaEquipamento({
      story: this.story,
      destino: PHASES[Math.min(5, this.story.fasesConcluidas)].nome,
      onSair: () => { this.equip = null; this.opts.onMissao?.(); },
      onVoltar: () => { this.equip = null; this.estado = 'andando'; this.travar(); },
    });
    this.equip.abrir();
  }

  abrirEstacao(id) {
    this.estado = 'menu';
    if (document.pointerLockElement) document.exitPointerLock();
    const e = ESTACOES[id];
    const conversa = this._conversa(e.responsavel);
    this.menu = new MenuEstacao({
      id, story: this.story, conversa,
      onComprar: () => { this.montarMelhorias(); this.ajustarCivis(); this._atualizarRecursos(); this.abrirEstacao(id); },
      onConversar: () => { this.menu = null; this.opts.onConversa?.(conversa.fase, conversa.quem); },
      onMissao: null,   // a saída agora é pelo portão da frente
      onFechar: () => { this.menu = null; this.estado = 'andando'; this.travar(); },
    });
    this.menu.abrir();
  }

  update(dt, t) {
    const input = this.game.input;
    this.fx?.atualizar(t);
    const travado = input.travado;
    this.travarEl.classList.toggle('base-oculto', travado || this.estado !== 'andando');

    let perto = null;
    if (this.estado === 'andando' && travado) {
      this.player.update(dt, input, this.ctx);
      som.passos(this.player, this.player.pos, this.player.noChao, 'terra', dt);
      let melhor = 2.6;
      for (const r of this.responsaveis) {
        const d = Math.hypot(r.p.position.x - this.player.pos.x, r.p.position.z - this.player.pos.z);
        if (d < melhor) { melhor = d; perto = r; }
      }
      if (perto && input.wasPressed('KeyE')) this.abrirEstacao(perto.id);
      this.noPortao = !perto && Math.hypot(PORTAO.x - this.player.pos.x, PORTAO.z - this.player.pos.z) < 2.3;
      if (this.noPortao && input.wasPressed('KeyE')) { this.abrirEquipamento(); return; }
    } else this.noPortao = false;
    // Caramelo: segue o Rafael; perto dele (sem estação mais perto), E faz carinho
    let cao = false;
    if (this.caramelo) {
      this.caramelo.update(dt, t, { player: this.player, zombies: [], world: this.world });
      cao = !perto && Math.hypot(this.caramelo.pos.x - this.player.pos.x, this.caramelo.pos.z - this.player.pos.z) < 1.8;
      if (cao && this.estado === 'andando' && input.wasPressed('KeyE')) { this.caramelo.latido = 0.8; this.carinhoT = 1.6; }
    }
    this.carinhoT = Math.max(0, (this.carinhoT ?? 0) - dt);
    this.aviso.classList.toggle('base-on', (!!perto || cao || this.noPortao || this.carinhoT > 0) && this.estado === 'andando');
    if (this.noPortao) this.aviso.innerHTML = `<kbd>E</kbd>Sair em missão · ${PHASES[Math.min(5, this.story.fasesConcluidas)].nome}`;
    else if (perto) this.aviso.innerHTML = `<kbd>E</kbd>${PERSONAGENS[perto.e.responsavel].nome} · ${perto.e.nome}`;
    else if (this.carinhoT > 0) this.aviso.innerHTML = 'Caramelo abana o rabo';
    else if (cao) this.aviso.innerHTML = '<kbd>E</kbd>Fazer carinho no Caramelo';

    // responsáveis: respiram e viram para o Rafael quando ele chega perto
    for (const r of this.responsaveis) {
      const p = r.p;
      animateHumanoid(p, t, 0);
      const dx = this.player.pos.x - p.position.x, dz = this.player.pos.z - p.position.z;
      const alvo = Math.hypot(dx, dz) < 4 ? Math.atan2(dx, dz) : p.userData.giroBase;
      let diff = alvo - p.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      p.rotation.y += diff * (1 - Math.exp(-4 * dt));
    }
    // civis andando entre pontos, com pausas
    for (const c of this.civis) {
      const p = c.p.position;
      if (c.espera > 0) { c.espera -= dt; animateHumanoid(c.p, t, 0); continue; }
      const dx = c.alvo.x - p.x, dz = c.alvo.z - p.z, d = Math.hypot(dx, dz);
      if (d < 0.4) { c.alvo = this._pontoLivre(); c.espera = 1 + Math.random() * 4; continue; }
      p.x += (dx / d) * c.vel * dt;
      p.z += (dz / d) * c.vel * dt;
      this.world.resolve(p, 0.45);
      c.p.rotation.y = Math.atan2(dx, dz);
      animateHumanoid(c.p, t, c.vel / 1.5);
    }
    this.rig.update(this.player, dt);
  }

  render(renderer) {
    this.pos ??= new PosProcesso(renderer, this.scene, this.rig.active, { grao: 0, vinheta: 0.45 });
    this.pos.render(this.rig.active);
    som.ouvir(this.rig.active);
  }

  resize(aspect) {
    this.pos?.resize();
    this.rig.resize(aspect);
  }

  dispose() {
    som.pararAmbiente();
    this.pos?.dispose();
    this.menu?.destruir();
    if (this.equip && !this.equip.fechada) this.equip.fechar();
    this.canvas?.removeEventListener('click', this._clique);
    if (document.pointerLockElement) document.exitPointerLock();
    this.raiz?.remove();
    this._desfiltrar?.();
    if (this.scene) liberar(this.scene);
  }
}
