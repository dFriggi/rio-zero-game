// Cena de história (área 4): personagens 3D num palco, câmera que dirige a cena (plano aberto, close, por cima
// do ombro, plano médio dos dois, close fechado e contra-plongée nas falas fortes, sempre em movimento lento),
// personagens que atuam (atuacao.js), caixa de diálogo, escolhas e dilemas. Segue o contrato de cena do Game: init/update/render/resize/dispose.
//
// Uso:
//   new CutsceneScene(game, { story, cenas: ['prologo_abertura'], onFinish }) // toca uma ou mais cenas
//   new CutsceneScene(game, { story, dilema: 3, onFinish })                    // dilema da fase 3
//   new CutsceneScene(game, { story, conversa: { fase: 3, quem: 'marcos' }, onFinish }) // conversa da base
// onFinish({ story, resultado }): resultado = { dilema, indice, opcao, recursos } quando era um dilema.
import * as THREE from 'three';
import { CENAS, DILEMAS, CONVERSAS, PERSONAGENS, FINAIS } from '../data/story.js';
import { StorySystem } from '../systems/StorySystem.js';
import { DialogueBox, rodarFalas } from '../ui/DialogueBox.js';
import { filtrarCanvas } from '../ui/identidade.js';
import { atuar, emocaoDaFala, sortearGesto } from './atuacao.js';
import { encenar } from './encenacao.js';
import { montarAcaoFinal } from './acaoFinal.js';
import { montarPalco, criarPersonagem } from './palcos.js';
import { criarModeloCaramelo, animarNoColo } from '../entities/Caramelo.js';
import { liberar } from './palcos-visual.js';
import { PosProcesso } from '../core/PosProcesso.js';
import { baixa } from '../core/qualidade.js';
import { som } from '../core/Som.js';
import { carregarIndice, prepararVozes, tocarVoz } from '../core/SomVoz.js';

const PLANO_ABERTO = { pos: new THREE.Vector3(0, 3.2, 9), look: new THREE.Vector3(0, 1.6, 0), fov: 50 };
// Close-up: câmera perto do rosto de quem fala, de 3/4, com lente mais fechada.
// Os giros (radianos, em relação ao olhar dele) são tentados em ordem até achar um sem ninguém na frente;
// negativo = outro lado do eixo. altura e olhaY são em relação ao centro da cabeça.
// A cabeça ocupa perto de 1/4 da altura do quadro no close, 2/5 no extremo e 1/3 no de baixo: nunca colado no
// rosto (de perto demais o rosto de blocos vira um quadriculado).
const CLOSE = {
  distancia: 3.3, giros: [0.55, 0.8, 1.05, -0.55, -0.8, -1.05], altura: 0.02, olhaY: -0.2, fov: 30,
  respiro: 0.35,     // espaço livre do lado para onde ele olha
  aproximar: 0.35,   // depois do corte a câmera chega um pouco mais perto, devagar
};
// variações do close: bem fechado (falas fortes) e de baixo para cima (quem ameaça)
const EXTREMO = { ...CLOSE, distancia: 3.0, fov: 24, altura: 0.0, olhaY: -0.12 };
const BAIXO = { ...CLOSE, distancia: 2.8, fov: 34, altura: -0.62, olhaY: 0.05 };
// Por cima do ombro: a câmera fica atrás de quem escuta (atras: as distâncias tentadas) e vai para o lado até a
// cabeça dele cair na beirada (cabeca: centro da cabeça a 80% da meia largura) e o corpo, a mochila e o que ele
// carrega não passarem do meio do quadro (corpo), com quem fala no terço do outro lado.
const OMBRO = { atras: [1.6, 2.0], altura: 0.14, fov: 30, cabeca: 0.8, corpo: -0.05, terco: 0.3, rostoY: 0.2, longe: 4.5 };
// Plano aberto: a câmera do palco chega até o elenco ocupar esta fração da largura, sem ficar a menos de "perto" m
const ABERTO = { ocupa: 0.72, margem: 1.6, perto: 4.8 };
// desfoque de profundidade em cada plano (0 = tudo nítido); o foco fica em quem fala
const DESFOQUE = { ombro: 1.3, sujo: 1.2, close: 0.55, extremo: 0.7, baixo: 0.5, triste: 0.55 };   // sujo: close com alguém na frente, na borda
// Luz de cinema: em cada plano, a chave vem de lado (do lado do rosto que fica longe da câmera), a contraluz vem de
// trás e do outro lado para recortar a silhueta, e o preenchimento fraco acompanha a câmera. A cor é o clima do palco.
// Nos planos fechados a luz ambiente do palco baixa (ambiente) para o rosto ganhar volume.
const CLIMA = {
  laboratorio: { chave: 0xdcecff, contra: 0xff3a30, fill: 0x5a78c8, nevoa: 0x7a9ab8 },   // branco frio e o vermelho do alarme
  garagem: { chave: 0xffb060, contra: 0x6a8cff, fill: 0x7a5a3a, nevoa: 0x9a7a52 }, // sódio laranja e a luz azul da rua
  base: { chave: 0xff9a50, contra: 0x86a6ff, fill: 0x5a4a7a, nevoa: 0x6a6480 }, // fogueira e lua
  homenagem: { chave: 0xffc890, contra: 0xffa0b8, fill: 0x7a6aa0, nevoa: 0xd8b090 }, // sol baixo dourado e céu rosa
  cristo: { chave: 0xc4ccff, contra: 0xffa25a, fill: 0x6a5a90, nevoa: 0xa8acd0 }, // madrugada fria e o nascer do sol atrás
  memorial: { chave: 0xffbe78, contra: 0x9ab0ff, fill: 0x7a5a7a, nevoa: 0xb8a090 }, // velas e o fim da tarde
};
// névoa em camadas atrás do elenco: manchas grandes e suaves em volta dele, até a parede mais próxima
const NEVOA = { n: 16, perto: 3.5, longe: 16, largura: [6, 11], opacidade: [0.22, 0.4] };
let nevoaTex = null;
function criarNevoaTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  let s = 97;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) {   // várias bolhas sobrepostas: borda irregular, como nuvem baixa
    const x = 64 + (r() - 0.5) * 50, y = 64 + (r() - 0.5) * 30, raio = 26 + r() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, raio);
    gr.addColorStop(0, 'rgba(255,255,255,0.32)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.compartilhada = true;   // liberar() troca de palco sem jogar fora
  return t;
}
// acabamento da imagem: cor de cada cena (sombra tingida com o preenchimento do clima, luz com a chave) e as
// faixas de cinema (2,39:1 numa tela 16:9: 12,8% em cima e embaixo)
// opção B (escolhida pelo Felipe): o filtro CSS da identidade sai das cutscenes e o mesmo visual lavado e escuro é
// feito aqui, com um pouco mais de cor (saturação 0,55 em vez de 0,35) para o tom de cada cena aparecer
const COR_CENA = { saturacao: 0.55, brilho: 0.82, contraste: 1.1, tom: 0.35 };
const FAIXA = 0.128;
const ESCALA_TELA_GRANDE = 0.75;   // resolução da cutscene na placa integrada com tela > 800 px de altura
// nos closes, o alto da cabeça (cabelo, chapéu) fica abaixo desta altura da tela (NDC: 1 é o topo), com a câmera
// já no fim da aproximação lenta: sobra respiro entre a cabeça e a faixa de cima
const TOPO_CABECA = 1 - 2 * FAIXA - 0.07;
const COM_RESPIRO = new Set(['close', 'extremo', 'baixo', 'triste']);
const LUZ = {
  fechado: { chave: 26, contra: 70, fill: 3, ambiente: 0.4 },
  aberto: { chave: 70, contra: 130, fill: 0, ambiente: 0.7 },
};
// movimento da câmera em cada plano: aproximação (m/s), giro em volta (rad/s) e tremor
const MOVIMENTO = {
  // chega: quanto ela pode se aproximar a partir do enquadramento inicial (metros)
  aberto: { dolly: 0.18, orbita: 0.02, tremor: 0, chega: 1.2 },
  close: { dolly: 0.05, orbita: 0.012, tremor: 0, chega: 0.35 },
  triste: { dolly: 0.08, orbita: 0, tremor: 0, chega: 0.6 },
  extremo: { dolly: 0.03, orbita: 0, tremor: 0.006, chega: 0.2 },
  baixo: { dolly: 0.04, orbita: 0.01, tremor: 0.004, chega: 0.3 },
  ombro: { dolly: 0.02, orbita: 0.015, tremor: 0, chega: 0.2 },
  medio: { dolly: 0.04, orbita: 0.02, tremor: 0, chega: 0.6 },
};

export class CutsceneScene {
  constructor(game, opts = {}) {
    this.game = game;
    this.opts = opts;
    this.story = opts.story ?? new StorySystem();
    this.fila = opts.cenas ? [...opts.cenas]
      : opts.dilema ? [{ dilema: opts.dilema }]
      : opts.conversa ? [{ conversa: opts.conversa }]
      : [];
  }

  init() {
    som.estadoMusica('cutscene');
    som.iniciarAmbiente('cutscene');
    this.vivo = true;
    this.resultado = null;
    this.scene = null;
    this.fx = null;
    this.personagens = {};
    this.falante = null;
    this.camera = new THREE.PerspectiveCamera(PLANO_ABERTO.fov, this.game.aspect, 0.1, 200);
    this.fovAlvo = PLANO_ABERTO.fov;
    this.fillAlvo = 0;
    this.look = PLANO_ABERTO.look.clone();
    this.alvo = { pos: PLANO_ABERTO.pos.clone(), look: PLANO_ABERTO.look.clone() };
    this.camera.position.copy(this.alvo.pos);
    this.box = new DialogueBox({ velocidade: this.opts.velocidade, tema: this.opts.tema });
    // cor da identidade: feita no acabamento da imagem (COR_CENA), então o canvas fica sem filtro CSS durante a
    // cutscene, mesmo que a cena de antes tenha deixado um; ao sair, volta o que estava
    this._desfiltrar = filtrarCanvas(this.game.renderer.domElement, 'none');
    this._resolucaoJogo = this.game.renderer.getPixelRatio();
    this._escalar();
    this.faixa = 0;
    this._montarVazio();
    this._rodar();
  }

  _montarVazio() {
    this.scene = new THREE.Scene();
  }

  // Aceita um id de cena (string), { dilema: n } ou { conversa: { fase, quem } }.
  _resolver(ref) {
    if (typeof ref === 'string') {
      const cena = CENAS[ref];
      if (!cena) throw new Error(`Cena não existe: ${ref}`);
      return { id: ref, ...cena };
    }
    if (ref.conversa) {
      // O tom (alto/baixo) é decidido agora, pelos medidores do momento. A flag marca que a conversa já tocou.
      const { fase, quem } = ref.conversa;
      const c = CONVERSAS[fase]?.[quem];
      if (!c) throw new Error(`Conversa não existe: fase ${fase}, ${quem}`);
      const tom = this.story.tom(quem, fase);
      return { id: `conversa_${fase}_${quem}`, palco: c.palco, falas: c[tom], tom, flag: `conversa_${fase}_${quem}` };
    }
    const d = DILEMAS[ref.dilema];
    if (!d) throw new Error(`Dilema não existe: ${ref.dilema}`);
    return {
      id: `dilema_${ref.dilema}`,
      titulo: d.titulo,
      palco: d.palco,
      falas: [
        ...(d.falas ?? [{ quem: d.quem, texto: d.texto }]),
        { escolha: { pergunta: d.pergunta, opcoes: d.opcoes, dilema: ref.dilema } },
      ],
    };
  }

  _montarPalco(cena) {
    if (this.scene) liberar(this.scene);
    this.scene = new THREE.Scene();
    this.fx = montarPalco(this.scene, cena.palco.cenario, { nivel: this.opts?.story?.fasesConcluidas ?? 0 });
    this.plano = this.fx.plano ?? PLANO_ABERTO;            // o palco pode ter o próprio plano aberto (ex.: o Cristo)
    // o trio de luz de cinema (criado já aqui, apagado: acender e apagar não recompila os materiais)
    this.clima = CLIMA[cena.palco.cenario] ?? CLIMA.laboratorio;
    this.fill = new THREE.PointLight(this.clima.fill, 0, 9, 2);   // preenchimento: acompanha a câmera
    this.chave = new THREE.PointLight(this.clima.chave, 0, 8, 2);
    this.contra = new THREE.PointLight(this.clima.contra, 0, 8, 2);
    this.scene.add(this.fill, this.chave, this.contra);
    this.ambientes = [];
    this.scene.traverse((o) => { if (o.isHemisphereLight || o.isAmbientLight) this.ambientes.push({ luz: o, base: o.intensity }); });
    this.luz = { chave: 0, contra: 0, ambiente: 1 };
    this.personagens = {};
    this.falante = null;
    this._cenario = null;   // o que pode tapar a câmera (_livre) é recolhido de novo no palco novo

    for (const { id, x, z } of cena.palco.personagens) {
      const p = criarPersonagem(id);
      p.position.set(x, 0, z);
      this.scene.add(p);
      this.personagens[id] = p;
    }
    // cada um olha para quem foi indicado em "olha" (um id, um ponto [x, z] do palco, ou nada: para a câmera)
    for (const { id, olha } of cena.palco.personagens) {
      const p = this.personagens[id];
      const alvo = Array.isArray(olha) ? { x: olha[0], z: olha[1] } : olha && this.personagens[olha]?.position;
      p.rotation.y = alvo ? Math.atan2(alvo.x - p.position.x, alvo.z - p.position.z) : 0;
    }
    // poses (sentado, encostado...) com o apoio no lugar e o cenário cheio em volta (encenacao.js); a pose
    // escrita no palco vale mais que a sorteada
    const poses = encenar(this.scene, cena.palco.cenario, this.personagens, cena.id ?? 'cena');
    for (const { id, pose } of cena.palco.personagens) if (pose) poses[id] = pose;
    // o Caramelo no colo de alguém (palco.cao = id de quem segura): deitado por cima dos antebraços, preso no tronco
    this.cao = null;
    const dono = cena.palco.cao && this.personagens[cena.palco.cao];
    if (dono) {
      const m = criarModeloCaramelo();
      m.scale.setScalar(0.78);
      m.position.set(-0.05, 0.44, 0.36);
      m.rotation.y = Math.PI / 2;
      dono.userData.tronco.add(m);
      this.cao = { mesh: m, latido: 0 };
      poses[cena.palco.cao] = 'colo';
    }
    this.atores = {};
    for (const [id, p] of Object.entries(this.personagens)) {
      this.atores[id] = { base: p.position.clone(), fase: Math.random() * 6.28, pose: poses[id], olharPara: null };
    }
    this._nevoa();
    // ação dos finais no Corcovado (acaoFinal.js): horda, o Vilela caído, sinal e amanhecer, guiados pelas falas
    this.acao = cena.acao ? montarAcaoFinal(this.scene, this.fx) : null;
    this.anteriorFalante = null;
    this.ultimoPlano = null;
    this.contaPlanos = 0;
    this._focar(null);
    this.camera.position.copy(this.alvo.pos);
    this.look.copy(this.alvo.look);
  }

  // Névoa em camadas: manchas grandes e suaves numa roda em volta do elenco, cada uma entre 3,5 m e a parede
  // daquele lado, na cor do clima. Só aparece a que fica atrás do que a câmera olha (update), então o fundo ganha
  // profundidade em qualquer plano sem velar o rosto. Sorteio próprio: não mexe no Math.random da atuação.
  _nevoa() {
    nevoaTex ??= criarNevoaTex();
    const atores = Object.values(this.personagens);
    const centro = new THREE.Vector3();
    atores.forEach((p) => centro.add(p.position));
    centro.divideScalar(Math.max(1, atores.length)).setY(1.4);
    const solidos = this.scene.children.filter((o) => !atores.includes(o));
    const rc = new THREE.Raycaster();
    rc.camera = this.camera;
    rc.far = NEVOA.longe;
    let s = 1234567;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    this.nevoas = [];
    for (let i = 0; i < NEVOA.n; i++) {
      const a = (i / NEVOA.n) * Math.PI * 2 + r() * 0.4;
      const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      rc.set(centro, dir);
      const parede = rc.intersectObjects(solidos, true).find((h) => h.object.isMesh && !h.object.material?.transparent);
      const max = parede ? parede.distance - 0.4 : NEVOA.longe;
      if (max < NEVOA.perto) continue;
      const d = NEVOA.perto + r() * (max - NEVOA.perto);
      const w = NEVOA.largura[0] + r() * (NEVOA.largura[1] - NEVOA.largura[0]);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: nevoaTex, color: this.clima.nevoa, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      sp.scale.set(w, w * 0.45, 1);
      sp.position.copy(centro).addScaledVector(dir, d).setY(0.7 + r() * 1.6);
      sp.material.rotation = (r() - 0.5) * 0.3;
      sp.renderOrder = -1;
      this.scene.add(sp);
      this.nevoas.push({ sp, base: sp.position.clone(), forca: NEVOA.opacidade[0] + r() * (NEVOA.opacidade[1] - NEVOA.opacidade[0]), fase: r() * 6.28 });
    }
  }

  // Direção de cada fala: quem atua como (emoção do texto, gesto, para onde olha) e qual plano a câmera usa.
  _dirigir(fala) {
    const quem = fala.quem;
    const p = quem && this.personagens[quem];
    const emocao = emocaoDaFala(fala.texto);
    const ouvinteId = p ? this._ouvinte(quem) : null;
    if (this.cao && /caramelo/i.test(fala.texto ?? '')) this.cao.latido = 1.2;   // ouviu o nome: late e abana
    this._fala = fala.texto ? { quem: fala.quem, texto: fala.texto, lidos: 0, ultima: -1 } : null;
    for (const [id, e] of Object.entries(this.atores)) {
      e.fala = id === quem;
      e.ouvindo = !!p && id !== quem;
      e.emocaoDoOutro = emocao;
      if (e.ouvindo) e.olharPara = p.position;
    }
    if (p) {
      const e = this.atores[quem];
      e.emocao = emocao;
      e.gesto = sortearGesto(emocao);
      e.t0 = this.tempo ?? 0;
      e.olharPara = ouvinteId ? this.personagens[ouvinteId].position : null;
    }
    // escolha do plano
    let tipo;
    const n = this.contaPlanos++;
    if (!p) tipo = 'aberto';
    else if (emocao === 'forte') tipo = ['marcos', 'vilela'].includes(quem) && Math.random() < 0.6 ? 'baixo' : Math.random() < 0.55 ? 'extremo' : 'close';
    else if (emocao === 'triste') tipo = 'triste';
    else if (emocao === 'pergunta' && ouvinteId) tipo = 'ombro';
    else if (quem === this.anteriorFalante) tipo = this.ultimoPlano === 'medio' ? 'close' : ouvinteId ? 'medio' : 'close';
    else if (ouvinteId && n % 3 === 2) tipo = 'medio';
    else tipo = this.ultimoPlano === 'ombro' || !ouvinteId ? 'close' : 'ombro';
    this._enquadrar(tipo, quem, ouvinteId);
    if (p) this.anteriorFalante = quem;
  }

  // Deixas de ação de uma fala (finais do Corcovado): a horda e o sinal vão para o acaoFinal; aqui ficam quem anda,
  // quem sai do palco, o plano fixo e o tremor
  _agir(acao, quem) {
    this.acao?.cue(acao);
    for (const [id, [x, z]] of Object.entries(acao.mover ?? {})) {
      const e = this.atores[id];
      if (!e) continue;
      e.pose = 'pe';
      const para = new THREE.Vector3(x, 0, z);
      e.caminho = { de: e.base.clone(), para, t: 0, dur: Math.max(0.6, e.base.distanceTo(para) / 1.5) };
    }
    for (const id of acao.some ?? []) {
      const p = this.personagens[id];
      if (!p) continue;
      p.visible = false;
      delete this.personagens[id];
      delete this.atores[id];
      if (this.falante === id) this.falante = null;
      if (this.anteriorFalante === id) this.anteriorFalante = null;
    }
    const plano = acao.plano && this.acao?.planos[acao.plano];
    // alguém sai andando e a fala não pediu plano: abre, para ver quem anda (o close ficaria nas costas dele)
    if (!plano && acao.mover) { this._enquadrar('aberto', null, null); if (this.personagens[quem]) this.falante = quem; }
    if (plano) {
      this.alvo.pos.copy(plano.pos);
      this.alvo.look.copy(plano.look);
      this.fovAlvo = plano.fov;
      this.camera.position.copy(plano.pos);
      this.look.copy(plano.look);
      this.camera.fov = plano.fov;
      this.camera.updateProjectionMatrix();
      this.mov = { ...MOVIMENTO.aberto, dolly: 0.12 };
      this.distInicial = plano.pos.distanceTo(plano.look);
      this.desfoqueAlvo = this.desfoque = 0;
      this.fillAlvo = LUZ.aberto.fill;
      this._acender('aberto', null, true);
      this.ultimoPlano = 'aberto';
      if (this.personagens[quem]) this.falante = quem;   // a boca continua mexendo no plano fixo
    }
    if (acao.tremor) this.mov = { ...(this.mov ?? MOVIMENTO.aberto), tremor: acao.tremor };
  }

  // quem escuta: quem falou antes (se ainda está no palco), senão o mais perto
  _ouvinte(quem) {
    const ant = this.anteriorFalante;
    if (ant && ant !== quem && this.personagens[ant]) return ant;
    const p = this.personagens[quem];
    let melhor = null, d = Infinity;
    for (const [id, q] of Object.entries(this.personagens)) {
      if (id === quem) continue;
      const dd = q.position.distanceTo(p.position);
      if (dd < d) { d = dd; melhor = id; }
    }
    return melhor;
  }

  _enquadrar(tipo, quem, ouvinteId) {
    const p = quem && this.personagens[quem];
    let plano;
    // dois longe um do outro: o plano médio dos dois sairia aberto demais; por cima do ombro fica melhor
    if (tipo === 'medio' && this._cabeca(p).distanceTo(this._cabeca(this.personagens[ouvinteId])) > 3.4) tipo = 'ombro';
    if (tipo === 'ombro') {
      plano = this._planoOmbro(this.personagens[ouvinteId], p);
      if (!plano) tipo = 'close';   // alguém no caminho ou os dois colados: vira close
    }
    if (tipo === 'medio') {
      plano = this._planoMedio(p, this.personagens[ouvinteId]);
      const outro = this.personagens[ouvinteId];
      if (!this._livre(plano.pos, this._cabeca(p), [p, outro]) || !this._livre(plano.pos, this._cabeca(outro), [p, outro])) tipo = 'close';
    }
    if (!p || tipo === 'aberto') plano = this._planoAberto();
    else if (tipo === 'ombro' || tipo === 'medio') { /* já calculado */ }
    else {
      const cfg = tipo === 'extremo' ? EXTREMO : tipo === 'baixo' ? BAIXO : CLOSE;
      plano = this._planoDoRosto(p, cfg, this.atores[quem]?.olharPara);
      plano.fov = cfg.fov;
      if (!plano.livre) plano = this._planoFrontal(p);   // todo ângulo tampado: plano médio de frente, do lado da plateia
      if (!plano) { tipo = 'aberto'; plano = this._planoAberto(); }
    }
    if (p && COM_RESPIRO.has(tipo)) this._respiro(plano, p, MOVIMENTO[tipo] ?? MOVIMENTO.close);
    // com quem fala é sempre corte seco (menos de um plano aberto para ele mesmo)
    const cortar = this.ultimoPlano !== null && (tipo !== 'aberto' || (!!p && this.ultimoPlano !== 'aberto'));
    this.alvo.pos.copy(plano.pos);
    this.alvo.look.copy(plano.look);
    this.fovAlvo = plano.fov;
    this.fillAlvo = tipo === 'aberto' ? LUZ.aberto.fill : LUZ.fechado.fill;
    this._acender(tipo, p, cortar);
    this.mov = MOVIMENTO[tipo] ?? MOVIMENTO.close;
    this.distInicial = plano.pos.distanceTo(plano.look);
    this.falante = p ? quem : null;
    this.desfoqueAlvo = DESFOQUE[tipo] ?? (plano.sujo ? DESFOQUE.sujo : 0);
    if (cortar) {
      this.camera.position.copy(plano.pos);
      this.look.copy(plano.look);
      this.camera.fov = plano.fov;
      this.camera.updateProjectionMatrix();
      this.desfoque = this.desfoqueAlvo;   // no corte o foco já entra certo
    }
    this.ultimoPlano = tipo;
  }

  // Posiciona a chave e a contraluz para o plano (ver CLIMA). Fechado: em volta do rosto de quem fala; aberto: em
  // volta do elenco, mais longe e mais forte. No corte a luz já entra certa; deslizando, ela acende devagar.
  _acender(tipo, p, cortar) {
    const fechado = !!p && tipo !== 'aberto';
    const ps = Object.values(this.personagens);
    if (!ps.length) { this.luzAlvo = { chave: 0, contra: 0, ambiente: 1 }; return; }
    const L = fechado ? LUZ.fechado : LUZ.aberto;
    let alvo, frente, escala;
    if (fechado) {
      alvo = this._cabeca(p);
      frente = new THREE.Vector3(Math.sin(p.rotation.y), 0, Math.cos(p.rotation.y));
      escala = 1;
    } else {
      alvo = new THREE.Vector3();
      ps.forEach((q) => alvo.add(q.position));
      alvo.multiplyScalar(1 / ps.length);
      alvo.y = 1.6;
      frente = this.alvo.pos.clone().sub(alvo).setY(0).normalize();
      escala = 2.6;
    }
    const c = this.alvo.pos.clone().sub(alvo).setY(0).normalize();   // de quem fala para a câmera
    const lado = new THREE.Vector3(c.z, 0, -c.x);
    const s = Math.sign(frente.dot(lado)) || 1;                       // o lado do rosto longe da câmera
    this.chave.position.copy(alvo).addScaledVector(c, 0.5 * escala).addScaledVector(lado, s * 1.9 * escala);
    this.chave.position.y += 0.9 * escala;
    this.contra.position.copy(alvo).addScaledVector(c, -1.0 * escala).addScaledVector(lado, -s * 1.5 * escala);
    this.contra.position.y += 1.0 * escala;
    this.chave.distance = this.contra.distance = fechado ? 3.6 : 9;   // no close, só o personagem (o fundo não estoura)
    this.luzAlvo = { chave: L.chave, contra: L.contra, ambiente: L.ambiente };
    if (cortar) Object.assign(this.luz, this.luzAlvo);
  }

  // A câmera em "de" enxerga o ponto "ate"? Ninguém (fora os de "ignorar") com o corpo, a mochila ou o que
  // carrega no caminho, e nada do cenário no meio nem em volta da câmera. O raio vai nos dois sentidos: de trás
  // para a frente ele também pega a parede quando a câmera ficaria dentro dela.
  // folga: ninguém (fora os ignorados) a menos disso da câmera, na frente dela (tamparia meio quadro sem cobrir o rosto)
  _livre(de, ate, ignorar = [], folga = 0) {
    const dir = ate.clone().sub(de);
    const dist = dir.length();
    dir.normalize();
    if (folga) {
      for (const q of Object.values(this.personagens)) {
        if (ignorar.includes(q)) continue;
        const dx = q.position.x - de.x, dz = q.position.z - de.z;
        if (Math.hypot(dx, dz) < folga && dx * dir.x + dz * dir.z > -0.3) return false;
      }
    }
    const rc = this._raycaster ??= new THREE.Raycaster();
    rc.camera = this.camera;   // os brilhos (sprites) precisam da câmera para o teste
    const tapa = (hits) => hits.some((h) => tapaVista(h.object));
    // gente: a câmera não pode nascer dentro de ninguém, e três raios (no rosto e um palmo para cada lado) passam livres
    const gente = Object.values(this.personagens).filter((q) => !ignorar.includes(q));
    const caixa = new THREE.Box3();
    if (gente.some((q) => caixa.setFromObject(q).containsPoint(de))) return false;
    const lateral = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
    for (const folga of [0, 0.16, -0.16]) {
      const alvo = ate.clone().addScaledVector(lateral, folga);
      rc.set(de, alvo.clone().sub(de).normalize());
      rc.far = dist - 0.3;
      if (tapa(rc.intersectObjects(gente, true))) return false;
    }
    this._cenario ??= this.scene.children.filter((o) => !Object.values(this.personagens).includes(o));
    rc.set(de, dir);
    rc.far = dist - 0.35;
    if (tapa(rc.intersectObjects(this._cenario, true))) return false;
    rc.set(ate.clone().addScaledVector(dir, -0.35), dir.clone().negate());
    rc.far = dist - 0.35;
    return !tapa(rc.intersectObjects(this._cenario, true));
  }

  _cabeca(p) {
    const v = new THREE.Vector3();
    p.updateMatrixWorld(true);
    return p.userData.head.getWorldPosition(v);
  }

  // Por cima do ombro de quem escuta, olhando para o rosto de quem fala. A cabeça e o ombro de quem escuta ficam
  // só na beirada do quadro (e desfocados, DESFOQUE.ombro); quem fala fica no terço do outro lado.
  // Devolve null se não dá (os dois colados, longe demais ou alguém no caminho): quem chamou usa um close.
  _planoOmbro(ouvinte, falante) {
    const hL = this._cabeca(ouvinte), hS = this._cabeca(falante);
    const d = hS.clone().sub(hL).setY(0);
    if (d.length() < 1 || d.length() > OMBRO.longe) return null;   // longe demais, quem fala sairia pequeno
    d.normalize();
    const lado = new THREE.Vector3(d.z, 0, -d.x);
    if (lado.z < 0) lado.negate();   // do lado da plateia
    const tanV = Math.tan(THREE.MathUtils.degToRad(OMBRO.fov / 2));
    const tanH = tanV * this.camera.aspect;
    const rumo = (de, para) => Math.atan2(para.x - de.x, para.z - de.z);
    // na tela, um ponto no rumo r com a câmera olhando no rumo t fica em x = tan(t - r) / tanH (positivo = direita)
    for (const atras of OMBRO.atras) for (let s = 0.15; s <= 2.6; s += 0.05) {
      const pos = hL.clone().addScaledVector(d, -atras).addScaledVector(lado, s);
      pos.y = hL.y + OMBRO.altura;
      const rL = rumo(pos, hL), rS = rumo(pos, hS);
      const sinal = Math.sign(Math.sin(rS - rL)) || 1;            // de que lado do quadro quem escuta cai
      const t = rS + Math.atan(-sinal * OMBRO.terco * tanH);     // quem fala no terço do outro lado
      // mira: no rumo calculado, na distância de quem fala, com o rosto acima do meio (a caixa de diálogo fica embaixo)
      const dist = Math.hypot(hS.x - pos.x, hS.z - pos.z);
      const look = new THREE.Vector3(pos.x + Math.sin(t) * dist, hS.y - OMBRO.rostoY * dist * tanV, pos.z + Math.cos(t) * dist);
      // quem escuta: a cabeça na beirada e o corpo (com mochila e o que carrega) sem passar do meio
      const cam = this._camTeste(pos, look, OMBRO.fov);
      const v = this._naTela(cam, ouvinte);
      const borda = sinal > 0 ? v.x0 : -v.x1;   // a borda de dentro dele, medida do centro para o lado dele
      if (v.atras || sinal * hL.clone().project(cam).x < OMBRO.cabeca) continue;
      if (borda < OMBRO.corpo) continue;        // o corpo dele ainda passa do meio: mais para o lado
      if (!this._livre(pos, hS, [ouvinte, falante]) || this._tampaQuadro(cam, pos, hS, [ouvinte, falante])) continue;
      return { pos, look, fov: OMBRO.fov };
    }
    return null;
  }

  // Plano médio de quem fala visto do lado da plateia, na direção da câmera do plano aberto (o palco é montado
  // para essa direção ficar livre). Quem estiver na frente fica desfocado (sujo). null se nem assim dá.
  _planoFrontal(p) {
    const base = this.plano ?? PLANO_ABERTO;
    const rosto = this._cabeca(p);
    const volta = base.pos.clone().sub(base.look).setY(0).normalize();
    for (const dist of [4.2, 3.2]) {
      const pos = rosto.clone().addScaledVector(volta, dist);
      pos.y = rosto.y + 0.25;
      const look = rosto.clone();
      look.y -= 0.3;
      const cam = this._camTeste(pos, look, 34);
      if (this._livre(pos, rosto, [p]) && !this._tampaQuadro(cam, pos, rosto, [p], 0.35)) return { pos, look, fov: 34, livre: true, sujo: true };
    }
    return null;
  }

  // câmera de teste para medir o que cada enquadramento mostra
  // Respiro acima da cabeça nos closes: a câmera se aproxima devagar durante a fala (MOVIMENTO.chega) e a cabeça
  // cresce para cima do quadro; se no fim da aproximação o alto da cabeça passaria de TOPO_CABECA (encostando na
  // faixa), a mira sobe o necessário. Só a mira vertical muda: posição, lente e lado ficam os mesmos.
  _respiro(plano, p, mov) {
    p.updateMatrixWorld(true);
    const caixa = (this._caixaCabeca ??= new THREE.Box3()).setFromObject(p.userData.head);
    const topo = new THREE.Vector3((caixa.min.x + caixa.max.x) / 2, caixa.max.y, (caixa.min.z + caixa.max.z) / 2);
    const tanV = Math.tan(THREE.MathUtils.degToRad(plano.fov / 2));
    for (let i = 0; i < 12; i++) {
      const dir = plano.look.clone().sub(plano.pos).normalize();
      const fim = plano.pos.clone().addScaledVector(dir, mov.chega ?? 0);
      const y = topo.clone().project(this._camTeste(fim, plano.look, plano.fov)).y;
      if (y <= TOPO_CABECA) return;
      // NDC para metros na distância da mira (um pouco a mais, para fechar em poucas voltas)
      plano.look.y += (y - TOPO_CABECA) * tanV * fim.distanceTo(plano.look) * 1.1;
    }
  }

  _camTeste(pos, look, fov) {
    const c = this._cam ??= new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
    c.fov = fov;
    c.aspect = this.camera.aspect;
    c.updateProjectionMatrix();
    c.position.copy(pos);
    c.lookAt(look);
    c.updateMatrixWorld(true);
    return c;
  }

  // onde um personagem aparece na tela: o retângulo (x0..x1, y0..y1, de -1 a 1) que cobre as caixas de cada peça
  // do corpo projetadas (mais justo que a caixa do corpo inteiro) e a área dele dentro do quadro (fração);
  // atras = a câmera está grudada ou dentro dele
  _naTela(cam, q) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, atras = false;
    const v = new THREE.Vector3();
    q.traverseVisible((o) => {
      if (atras || !o.isMesh) return;
      const g = o.geometry;
      if (!g.boundingBox) g.computeBoundingBox();
      const b = g.boundingBox;
      const pts = [];
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
        pts.push(v.applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse).clone());
      }
      const naFrente = pts.filter((c) => c.z < -0.15).length;
      if (!naFrente) return;                          // a peça inteira atrás da câmera: não aparece
      if (naFrente < 8) { atras = true; return; }     // a peça atravessa a câmera: grudado
      for (const c of pts) {
        c.applyMatrix4(cam.projectionMatrix);
        x0 = Math.min(x0, c.x); x1 = Math.max(x1, c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y);
      }
    });
    if (atras) return { atras: true, area: 1, x0: -1, x1: 1, y0: -1, y1: 1 };
    if (x0 === Infinity) return { atras: false, area: 0, x0: 2, x1: -2, y0: 2, y1: -2 };   // todo atrás da câmera: retângulo vazio
    const w = Math.max(0, Math.min(1, x1) - Math.max(-1, x0)), h = Math.max(0, Math.min(1, y1) - Math.max(-1, y0));
    return { atras: false, area: (w * h) / 4, x0, x1, y0, y1 };
  }

  // alguém (fora os ignorados) entre a câmera e o rosto tampando: encobre o rosto (com meio metro de folga em volta)
  // ou cobre mais que o limite (fração do quadro)
  _tampaQuadro(cam, pos, rosto, ignorar, limite = 0.15) {
    const ate = pos.distanceTo(rosto);
    const r = rosto.clone().project(cam);
    const folga = 0.5 / (ate * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));   // meio metro em volta do rosto, na tela
    return Object.values(this.personagens).some((q) => {
      if (ignorar.includes(q) || this._cabeca(q).distanceTo(pos) > ate + 0.3) return false;   // só quem está na frente
      const v = this._naTela(cam, q);
      if (v.area > limite) return true;
      return v.x0 < r.x + folga / cam.aspect && v.x1 > r.x - folga / cam.aspect && v.y0 < r.y + folga && v.y1 > r.y - folga;
    });
  }




  // Plano aberto: a câmera do palco (ou a padrão) avança na direção do elenco até ele ocupar boa parte do quadro,
  // mantendo o ângulo e a composição que o palco escolheu (o elenco continua no mesmo lugar da tela, só maior).
  _planoAberto() {
    const base = this.plano ?? PLANO_ABERTO;
    const ps = Object.values(this.personagens);
    if (!ps.length) return { pos: base.pos.clone(), look: base.look.clone(), fov: base.fov };
    const centro = new THREE.Vector3();
    ps.forEach((p) => centro.add(p.position));
    centro.multiplyScalar(1 / ps.length);
    centro.y = 1.3;
    const dir = base.look.clone().sub(base.pos).normalize();
    const direita = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    let min = Infinity, max = -Infinity;
    for (const p of ps) {
      const x = p.position.clone().sub(centro).dot(direita);
      min = Math.min(min, x);
      max = Math.max(max, x);
    }
    const tanH = Math.tan(THREE.MathUtils.degToRad(base.fov / 2)) * this.camera.aspect;
    const precisa = (max - min + ABERTO.margem) / (2 * tanH * ABERTO.ocupa);
    const atual = base.pos.distanceTo(centro);
    const dist = Math.min(atual, Math.max(ABERTO.perto, precisa));
    const pos = centro.clone().add(base.pos.clone().sub(centro).multiplyScalar(dist / atual));
    const look = pos.clone().addScaledVector(dir, base.pos.distanceTo(base.look));
    return { pos, look, fov: base.fov };
  }

  // plano médio dos dois, de lado, do lado da plateia
  _planoMedio(a, b) {
    const hA = this._cabeca(a), hB = this._cabeca(b);
    const meio = hA.clone().add(hB).multiplyScalar(0.5);
    const eixo = hB.clone().sub(hA).setY(0);
    const dist = Math.max(2.8, eixo.length() * 1.15 + 1.8);
    eixo.normalize();
    const perp = new THREE.Vector3(eixo.z, 0, -eixo.x);
    if (perp.z < 0) perp.negate();
    const pos = meio.clone().addScaledVector(perp, dist);
    pos.y = meio.y - 0.15;
    const look = meio.clone();
    look.y -= 0.35;
    return { pos, look, fov: 40 };
  }

  // Close-up em quem fala; sem personagem no palco (narração, sistema) volta ao plano aberto.
  // Troca de um personagem para outro é corte seco (plano e contraplano); do plano aberto, a câmera desliza.
  _focar(quem) {
    const p = quem && this.personagens[quem];
    const anterior = this.falante;
    this.falante = p ? quem : null;
    if (!p) {
      const plano = this._planoAberto();
      this.distInicial = plano.pos.distanceTo(plano.look);
      this.desfoqueAlvo = this.desfoque = 0;
      this.alvo.pos.copy(plano.pos);
      this.alvo.look.copy(plano.look);
      this.fovAlvo = plano.fov;
      this.fillAlvo = 0;
      this._acender('aberto', null, true);
      return;
    }
    if (quem === anterior) return;

    const plano = this._planoDoRosto(p);
    this.alvo.pos.copy(plano.pos);
    this.alvo.look.copy(plano.look);
    this.fovAlvo = CLOSE.fov;
    this.fillAlvo = 7;
    if (anterior) {
      this.camera.position.copy(plano.pos).addScaledVector(plano.dir, CLOSE.aproximar);
      this.look.copy(plano.look);
      this.camera.fov = CLOSE.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  _planoDoRosto(p, cfg = CLOSE, olharPara = null) {
    const rosto = new THREE.Vector3();
    p.updateMatrixWorld(true);
    p.userData.head.getWorldPosition(rosto);

    // frente: para onde ele vai ficar virado (ele gira devagar para quem escuta)
    // (sentado ou encostado, o corpo fica preso e só a cabeça vira, até 0,9 rad: atuacao.js)
    let ang = p.rotation.y;
    if (olharPara) {
      const alvo = Math.atan2(olharPara.x - p.position.x, olharPara.z - p.position.z);
      const id = Object.keys(this.personagens).find((k) => this.personagens[k] === p);
      const preso = ['sentado', 'encostado'].includes(this.atores?.[id]?.pose);
      const dif = Math.atan2(Math.sin(alvo - ang), Math.cos(alvo - ang));
      ang += preso ? Math.max(-0.9, Math.min(0.9, dif)) : dif;
    }
    const frente = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));
    // Fica do lado da plateia (+z), como no plano aberto: o fundo atrás do rosto é o cenário montado
    // e a conversa não inverte de lado (regra dos 180°). Se ele olha reto para a frente ou para o fundo,
    // gira para o centro do palco.
    const lado = new THREE.Vector3(frente.z, 0, -frente.x);
    if (Math.abs(lado.z) > 0.1 ? lado.z < 0 : lado.x * p.position.x > 0) lado.negate();

    // cada giro na distância certa; se todos estão tampados (gente ou cenário no caminho), tenta de novo mais perto
    // e depois mais alto, por cima de quem está na frente (o último já olha de cima). Nada livre: livre = false (quem chamou usa o plano aberto).
    let escolhido = null;
    const perfil = [1.35, -1.35];   // de perfil: só se nenhum 3/4 der
    // o último é o close "sujo": alguém na frente pode ocupar a borda (até 35% do quadro, longe do rosto) e fica desfocado
    const tentativas = [[1, 0, cfg.giros], [0.8, 0, cfg.giros], [0.85, 0.5, cfg.giros], [0.9, 1.0, cfg.giros], [0.9, 0, perfil], [1, 0, cfg.giros, 0.35], [0.75, 0, [0.3, -0.3, 0.55, -0.55], 0.35]];
    procura: for (const [perto, subir, giros, sujo] of tentativas) {
      for (const a of giros) {
        const dir = frente.clone().multiplyScalar(Math.cos(a)).addScaledVector(lado, Math.sin(a));
        const pos = rosto.clone().addScaledVector(dir, cfg.distancia * perto);
        pos.y += cfg.altura + subir;
        const plano = { pos, dir, livre: true, sujo: !!sujo };
        if (this._livre(pos, rosto, [p], sujo ? 0 : 1.3) && !this._tampaQuadro(this._camTeste(pos, rosto, cfg.fov), pos, rosto, [p], sujo)) {
          escolhido = plano;
          break procura;
        }
        escolhido ??= { ...plano, livre: false };
      }
    }

    // O ponto de mira vai um pouco à frente do rosto (espaço do lado para onde ele olha)
    // e um pouco abaixo, para o rosto ficar acima da caixa de diálogo.
    const respiro = cfg.respiro * Math.min(1, this.camera.aspect);
    escolhido.look = rosto.clone().addScaledVector(frente, respiro);
    escolhido.look.y += cfg.olhaY;
    return escolhido;
  }

  // quem narra: a Helena se ela vive no final escolhido, senão a Dona Cida; antes do final ninguém sabe (null)
  _narradora() {
    const f = FINAIS[this.story.final];
    return f ? (f.requer.helena === 'alto' ? 'helena' : 'cida') : null;
  }

  // para a voz que estiver tocando (o jogador passou a fala, a cena acabou ou fechou)
  _calar() {
    this.voz?.parar();
    this.voz = null;
  }

  async _rodar() {
    await carregarIndice();   // índice das vozes (assets/vozes/indice.json); sem ele, tudo fica só no texto
    while (this.fila.length && this.vivo) {
      const cena = this._resolver(this.fila.shift());
      const narradora = this._narradora();
      prepararVozes(cena.falas, narradora);   // baixa as vozes da cena enquanto o título aparece
      this._montarPalco(cena);
      if (cena.titulo) await this.box.mostrarTitulo(cena.titulo);
      if (!this.vivo) return;

      await rodarFalas(this.box, cena.falas, {
        personagens: PERSONAGENS,
        aoFalar: (fala) => {
          this._calar();
          this._dirigir(fala);
          if (fala.acao) this._agir(fala.acao, fala.quem);
          this.voz = tocarVoz(fala, narradora);
          if (this.voz && this._fala) this._fala.voz = true;   // com voz de verdade, sem murmúrio
          if (fala.efeitos) this.story.aplicarEfeitos(fala.efeitos, `cena:${cena.id}`);
        },
        aoEscolher: (opcao, escolha, indice) => {
          if (escolha.dilema) {
            this.story.escolherDilema(escolha.dilema, indice);
            this.resultado = { dilema: escolha.dilema, indice, opcao, recursos: opcao.recursos ?? {} };
          } else {
            this.story.aplicarEfeitos(opcao.efeitos, `cena:${cena.id}`);
          }
          if (opcao.flag) this.story.setFlag(opcao.flag);
        },
        aoAvancar: () => this._calar(),
      });
      this._calar();
      if (!this.vivo) return;
      if (cena.flag) this.story.setFlag(cena.flag);
      if (cena.proxima) this.fila.unshift(cena.proxima);
    }
    if (this.vivo) this.opts.onFinish?.({ story: this.story, resultado: this.resultado });
  }

  update(dt, t) {
    this.fx?.atualizar(t);

    this.tempo = t;
    const k = 1 - Math.exp(-4 * dt);
    // a câmera nunca fica parada: aproxima devagar e gira em volta do que enquadra
    const m = this.mov ?? MOVIMENTO.aberto;
    const ate = this.alvo.look.clone().sub(this.alvo.pos);
    if (ate.length() > (this.distInicial ?? 99) - (m.chega ?? 0.5)) this.alvo.pos.addScaledVector(ate.normalize(), m.dolly * dt);
    if (m.orbita) {
      const rel = this.alvo.pos.clone().sub(this.alvo.look);
      rel.applyAxisAngle(new THREE.Vector3(0, 1, 0), m.orbita * dt);
      this.alvo.pos.copy(this.alvo.look).add(rel);
    }
    const deriva = this.falante ? 0.03 : 0.1;
    const ax = this.alvo.pos.x + Math.sin(t * 0.45) * deriva;
    const ay = this.alvo.pos.y + Math.sin(t * 0.33) * deriva * 0.5;
    this.camera.position.x += (ax - this.camera.position.x) * k;
    this.camera.position.y += (ay - this.camera.position.y) * k;
    this.camera.position.z += (this.alvo.pos.z - this.camera.position.z) * k;
    if (m.tremor) { this.camera.position.x += (Math.random() - 0.5) * m.tremor; this.camera.position.y += (Math.random() - 0.5) * m.tremor; }
    this.look.lerp(this.alvo.look, k);
    this.camera.lookAt(this.look);
    if (Math.abs(this.camera.fov - this.fovAlvo) > 0.01) {
      this.camera.fov += (this.fovAlvo - this.camera.fov) * k;
      this.camera.updateProjectionMatrix();
    }
    // desfoque de profundidade: foco no rosto de quem fala
    this.desfoque = (this.desfoque ?? 0) + ((this.desfoqueAlvo ?? 0) - (this.desfoque ?? 0)) * k;
    const quemFoca = this.falante && this.personagens[this.falante];
    this.focoDist = quemFoca ? this.camera.position.distanceTo(this._cabeca(quemFoca)) : this.camera.position.distanceTo(this.look);
    if (this.luzAlvo) {
      for (const n of ['chave', 'contra', 'ambiente']) this.luz[n] += (this.luzAlvo[n] - this.luz[n]) * k;
      this.chave.intensity = this.luz.chave;
      this.contra.intensity = this.luz.contra;
      for (const a of this.ambientes) a.luz.intensity = a.base * this.luz.ambiente;
    }
    this.faixa += (FAIXA - this.faixa) * (1 - Math.exp(-3 * dt));   // as faixas de cinema entram em ~1 s no começo
    if (this.nevoas) {
      // a névoa só fica onde está atrás do ponto que a câmera olha; a que estiver na frente some devagar
      const frente = this.camera.getWorldDirection(this._frenteCam ??= new THREE.Vector3());
      for (const n of this.nevoas) {
        n.sp.position.set(n.base.x + Math.sin(t * 0.07 + n.fase) * 0.6, n.base.y + Math.sin(t * 0.11 + n.fase) * 0.12, n.base.z + Math.cos(t * 0.05 + n.fase) * 0.6);
        const atras = n.sp.position.clone().sub(this.look).dot(frente);
        const alvo = n.forca * THREE.MathUtils.smoothstep(atras, 0.5, 2.5);
        n.sp.material.opacity += (alvo - n.sp.material.opacity) * k;
        n.sp.visible = n.sp.material.opacity > 0.005;
      }
    }
    if (this.fill) {
      this.fill.intensity += (this.fillAlvo - this.fill.intensity) * k;
      this.fill.position.set(this.camera.position.x, this.camera.position.y + 0.5, this.camera.position.z);
    }
    // a boca se mexe enquanto o texto aparece e para quando a fala termina; com voz, acompanha o volume do áudio
    const digitando = this.falante && !this.box.caixa.classList.contains('dlg-pronto') && !this.box.caixa.classList.contains('dlg-oculto');
    const voz = this.voz;
    const falando = voz ? voz.tocando : digitando;
    if (voz) this.nivelVoz = Math.max(voz.nivel() * 7, (this.nivelVoz ?? 0) * Math.exp(-14 * dt));   // abre rápido, fecha suave

    for (const [id, p] of Object.entries(this.personagens)) {
      const u = p.userData;
      const fala = id === this.falante;
      // andando até um ponto (deixa "mover" dos finais): a base vai junto e ele olha para onde vai
      const anda = this.atores?.[id]?.caminho;
      if (anda) {
        const e = this.atores[id];
        anda.t += dt;
        const k = Math.min(1, anda.t / anda.dur), s = k * k * (3 - 2 * k);
        e.base.lerpVectors(anda.de, anda.para, s);
        // olha para onde vai e, ao chegar, continua virado para aquele lado (o Marcos fica de frente para a escada)
        e.olharPara = anda.olhar ??= anda.para.clone().addScaledVector(anda.para.clone().sub(anda.de).setY(0).normalize(), 3);
        if (k >= 1) e.caminho = null;
      }
      // cada um atua: quem fala gesticula conforme a emoção; quem escuta reage (atuacao.js)
      atuar(p, this.atores?.[id] ?? {}, t, dt, fala && falando);
      if (anda && this.atores[id].caminho) {
        // passada: pernas e braços alternando (por cima da pose de pé da atuação)
        const f = Math.sin(anda.t * 7.5);
        u.legL.rotation.x = f * 0.55; u.legR.rotation.x = -f * 0.55;
        u.legL.userData.joelho.rotation.x = Math.max(0, -f) * 0.6; u.legR.userData.joelho.rotation.x = Math.max(0, f) * 0.6;
        u.armL.rotation.x = -f * 0.4; u.armR.rotation.x = f * 0.4;
      }
      u.tronco.position.y = 0.95 + Math.sin(t * 1.6 + (this.atores?.[id]?.fase ?? 0)) * 0.006;
      u.torso.scale.y = 1 + Math.sin(t * 1.8) * 0.01;
      if (u.boca) {
        u.boca.scale.y = !(fala && falando) ? 0.6
          : voz ? 0.45 + Math.min(1, this.nivelVoz) * 1.75
          : 0.5 + Math.abs(Math.sin(t * 13)) * 1.6;
      }
    }
    this.acao?.update(dt, t);
    this._murmurar(t);
    // o Caramelo no colo vira a cabeça para quem está falando
    if (this.cao) {
      const c = this.cao;
      c.latido = Math.max(0, c.latido - dt);
      let olhar = 0;
      const quem = this.falante && this.personagens[this.falante];
      if (quem) {
        const rosto = this._cabeca(quem);
        c.mesh.updateWorldMatrix(true, false);
        const v = c.mesh.worldToLocal(rosto);
        olhar = Math.max(-1.1, Math.min(1.1, Math.atan2(v.x, v.z)));
      }
      animarNoColo(c.mesh, t, { olhar, latido: c.latido });
    }
  }

  // Murmúrio de quem fala (som.murmurio), só nas falas sem voz gravada: uma sílaba de boca fechada a cada vogal que aparece no texto, no máximo
  // umas sete por segundo (o ritmo da fala de verdade), e a última com a entonação da frase. Pular a digitação corta.
  _murmurar(t) {
    const m = this._fala;
    const c = this.box?.caixa;
    if (!m || m.voz || !c || c.classList.contains('dlg-pronto') || c.classList.contains('dlg-oculto')) return;
    const escrito = this.box.texto.textContent;
    if (!m.texto.startsWith(escrito)) return;   // a caixa ainda mostra a fala anterior
    while (m.lidos < escrito.length) {
      const letra = escrito[m.lidos++];
      if (!/[aeiouáéíóúâêôãõà]/i.test(letra) || t - m.ultima < 0.13) continue;
      m.ultima = t;
      const fim = m.texto.length - m.lidos < 4;
      som.murmurio(m.quem, { fim, pergunta: fim && /\?\s*$/.test(m.texto), forte: m.texto.includes('!') });
    }
  }

  render(renderer) {
    this.pos ??= new PosProcesso(renderer, this.scene, this.camera, { brilho: 0.45, profundidade: true, cor: true });
    this.pos.passeCena.scene = this.scene;   // o palco troca entre as cenas
    this.pos.focar(this.focoDist ?? 5, this.desfoque ?? 0);
    this.pos.corDaCena({ ...COR_CENA, sombra: this.clima?.fill ?? 0xffffff, luz: this.clima?.chave ?? 0xffffff, faixa: this.faixa });
    this.pos.render(this.camera);
  }

  // placa integrada em tela grande (1080p): a cutscene desenha a 75% da resolução e o navegador estica.
  // Mediu 43 -> 26 ms na garagem e na base. Ao sair volta a resolução do jogo (dispose).
  _escalar() {
    const r = this.game.renderer, jogo = this._resolucaoJogo;
    const alvo = baixa() && window.innerHeight * jogo > 800 ? jogo * ESCALA_TELA_GRANDE : jogo;
    if (r.getPixelRatio() !== alvo) r.setPixelRatio(alvo);
  }

  resize(aspect) {
    this._escalar();
    this.pos?.resize();
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this._calar();
    this.pos?.dispose();
    this.vivo = false;
    this.box?.destruir();
    this._desfiltrar?.();
    if (this._resolucaoJogo) this.game.renderer.setPixelRatio(this._resolucaoJogo);
    if (this.scene) liberar(this.scene);
  }
}

// coisas que não tapam a vista: brilhos, partículas, vidro e névoa (transparentes e fracos), linhas
function tapaVista(o) {
  if (!o.isMesh) return false;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  if (!m || !m.visible || !o.visible) return false;
  if (m.transparent && m.opacity < 0.6) return false;
  if (m.blending === THREE.AdditiveBlending) return false;
  return true;
}
