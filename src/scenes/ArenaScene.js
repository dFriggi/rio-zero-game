// Cena de combate em primeira pessoa: o mapa de uma fase com a missão (objetivo e extração, ou a luta final),
// armas com recarga, habilidades dos ninhos destruídos e o peso do combate (parada no impacto, tremor).
// O mouse fica travado na tela (pointer lock): sem ele o jogo espera com o aviso "clique para jogar".
import * as THREE from 'three';
import { ModoApresentacao } from './apresentacao.js';
import { buildArena } from '../world/Arena.js';
import { setupLights, updateLights, criarLanterna, criarLuzDaArma } from '../world/lights.js';
import { animateHumanoid } from '../entities/Humanoid.js';
import { CameraRig } from '../core/CameraRig.js';
import { Player } from '../entities/Player.js';
import { Zombie } from '../entities/Zombie.js';
import { Caramelo } from '../entities/Caramelo.js';
import { Projectile, zumbiDe } from '../entities/Projectile.js';
import { disposeObject } from '../entities/Humanoid.js';
import { WaveSystem } from '../systems/WaveSystem.js';
import { SkillSystem } from '../systems/SkillSystem.js';
import { Efeitos } from '../systems/Efeitos.js';
import { Ameacas } from '../systems/Ameacas.js';
import { Pressao } from '../systems/Pressao.js';
import { Missao } from '../systems/Missao.js';
import { poseDaAcao, zerarPose } from '../entities/comportamentos.js';
import { calcularDesempenho, reconquistaDaFase, estrelas } from '../systems/ReconquistaSystem.js';
import { Hud } from '../ui/Hud.js';
import { PosProcesso } from '../core/PosProcesso.js';
import { HABILIDADES } from '../ui/EscolhaHabilidade.js';
import { TODAS_AS_ARMAS } from '../data/armas.js';
import { bonusDaBase, recompensa } from '../data/base.js';
import { ZOMBIES } from '../data/zombies.js';
import { som } from '../core/Som.js';
import { criarPersonagem } from './palcos.js';
import { FALAS_FASE } from '../data/story.js';
import { carregarIndice, prepararVozes, tocarVoz, duracaoDaFala } from '../core/SomVoz.js';

// estados em que a câmera é a da cena (apresentação, Caramelo, finalização), não a do Rafael
const CENAS_DA_FASE = ['apresentando', 'sacrificio', 'finalizacao', 'resgateCao'];
// tempo de uma legenda na tela: um respiro mais o tempo de ler
const DURACAO_FALA = (texto) => 1.1 + texto.length * 0.045;
import { baixa } from '../core/qualidade.js';

// chão de cada mapa para o som dos passos
const CHAO = { copacabana: 'pedra', lapa: 'pedra', santaTeresa: 'pedra', maracana: 'grama', paoDeAcucar: 'pedra', corcovado: 'pedra' };

const ray = new THREE.Raycaster();
const _dir = new THREE.Vector3();
const _origem = new THREE.Vector3();

export class ArenaScene {
  // opts.story: o StorySystem da campanha; o Rafael entra com as duas armas escolhidas no portão (story.equipamento()).
  constructor(game, phase, opts = {}) {
    this.game = game;
    this.resolucaoDinamica = true;   // o Game baixa a resolução se o quadro pesar (Game._ajustarResolucao)
    this.phase = phase;
    this.opts = opts;
  }

  init() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e18);
    this.scene.fog = new THREE.Fog(0x0b0e18, 16, 62);

    this.world = buildArena(this.scene, this.phase.arena.half, this.phase.arena.cenario);
    this.lights = setupLights(this.scene);
    // cada mapa ajusta o céu, a neblina e as luzes gerais
    const amb = this.world.ambiente ?? {};
    if (amb.fundo != null) { this.scene.background.setHex(amb.fundo); this.scene.fog.color.setHex(amb.fundo); }
    if (amb.neblina) [this.scene.fog.near, this.scene.fog.far] = amb.neblina;
    // o cenário é pré-iluminado (luz assada): a luz do céu entra mais forte para preencher as sombras
    if (amb.hemi) { this.lights.hemi.color.setHex(amb.hemi[0]); this.lights.hemi.groundColor.setHex(amb.hemi[1]); this.lights.hemi.intensity = amb.hemi[2] * 2.4; }
    // luz do céu mais clara (lavanda) e o chão devolvendo um pouco de luz quente: lê bem sem deixar de ser noite
    this.lights.hemi.color.lerp(new THREE.Color(0xb8c0e8), 0.55);
    this.lights.hemi.groundColor.lerp(new THREE.Color(0x6a5a48), 0.6);
    if (!amb.hemi) this.lights.hemi.intensity *= 2.4;
    if (amb.lua) { this.lights.sun.color.setHex(amb.lua[0]); this.lights.sun.intensity = amb.lua[1]; }
    // noite fechada: o céu e a lua quase não iluminam, a neblina chega perto e o que se vê é o que a lanterna
    // e os postes mostram (as poças de luz dos postes ficam). ?claro volta a luz de antes, para teste.
    if (!new URLSearchParams(location.search).has('claro')) {
      this.lights.hemi.intensity *= 0.32;
      this.lights.sun.intensity *= 0.45;
      if (this.lights.preenche) this.lights.preenche.intensity *= 0.25;
      this.scene.fog.near *= 0.45;
      this.scene.fog.far *= 0.55;
    }
    this.rig = new CameraRig(this.game.aspect);
    this.apresentacao = new ModoApresentacao(this);   // tecla H: jogo parado e o painel das entregas 2 e 3
    this.scene.add(this.rig.camera);
    // ?armas=todas leva o arsenal inteiro, para teste
    const todas = new URLSearchParams(location.search).get('armas') === 'todas';
    const armas = todas ? TODAS_AS_ARMAS : this.opts.story?.equipamento();   // as duas escolhidas no portão, com os acessórios
    this.player = new Player(this.scene, armas ? { armas } : {});
    // melhorias da base: vida (enfermaria), defesa (comando) e cura a cada habilidade ganha (cozinha)
    this.bonus = bonusDaBase(this.opts.story?.estacoes ?? {});
    this.player.maxHp = this.player.hp = this.bonus.vidaMaxima;
    this.player.mods.danoRecebido *= this.bonus.danoRecebido;

    // Caramelo: anda junto se já foi resgatado (e ainda está vivo); na fase do resgate, está amarrado
    const story = this.opts.story;
    const teste = new URLSearchParams(location.search).has('caramelo');
    this.caramelo = null;
    if ((story?.temFlag('caramelo') && !story.temFlag('caramelo_morto')) || teste) this.caramelo = new Caramelo(this.scene, 1.5, 11.5);
    else if (this.phase.resgate && !story?.temFlag('caramelo')) this.caramelo = new Caramelo(this.scene, this.phase.resgate.x, this.phase.resgate.z, 'preso');
    this.esperaSacrificio = 0;
    // a arma na mão fica numa cena só dela, desenhada por cima do cenário (PosProcesso.vista), com luz própria:
    // céu e chão fracos da noite, a luz de leitura e o clarão do tiro. A câmera dela copia a do Rafael.
    this.vista = new THREE.Scene();
    this.camVista = new THREE.PerspectiveCamera(70, this.game.aspect, 0.01, 20);
    this.vista.add(this.camVista, new THREE.HemisphereLight(0x7a8ab0, 0x2a241e, 0.85));
    const lua = new THREE.DirectionalLight(0xb0c4ff, 0.7);
    lua.position.set(-18, 30, 12);
    this.vista.add(lua);
    this.player.armas.forEach((a) => this.prenderArma(a.modelo));
    this.rig.snap(this.player);
    this.lanterna = criarLanterna(this.rig.camera);
    this.luzArma = criarLuzDaArma(this.camVista);
    // o clarão do tiro ainda acende o cenário em volta (a luz do modelo da arma só pega na arma)
    this.luzTiro = new THREE.PointLight(0xffc070, 0, 7, 2);
    this.luzTiro.userData.fixa = true;
    this.luzTiro.position.set(0.15, -0.05, -0.9);
    this.rig.camera.add(this.luzTiro);

    // percepção dos zumbis: linha de visão (paredes e carros tapam) e o grito que chama os vizinhos
    const de = new THREE.Vector3(), para = new THREE.Vector3(), visao = new THREE.Raycaster();
    this.sentidos = {
      ve: (z) => {
        de.set(z.pos.x, 1.7, z.pos.z);
        para.set(this.player.pos.x, this.player.pos.y + this.player.alturaOlho, this.player.pos.z);
        const d = de.distanceTo(para);
        visao.set(de, para.sub(de).normalize());
        visao.far = d;
        return visao.intersectObjects(this.world.solidos, false).length === 0;
      },
      alertar: (pos, raio) => {
        for (const o of this.vivos) if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) < raio) o.cacar();
      },
    };
    // tipos de zumbi já apresentados (a apresentação só aparece na primeira vez)
    // guardado na campanha (flag visto_<tipo>): uma campanha nova apresenta todos de novo. Sem campanha, sempre apresenta
    const st = this.opts.story;
    this.vistos = new Set(st ? [...st.flags].filter((f) => f.startsWith('visto_')).map((f) => f.slice(6)) : []);
    if (new URLSearchParams(location.search).has('apresentar')) this.vistos.clear();

    this.zombies = [];
    this.projectiles = [];
    this.kills = 0;
    this.score = 0;
    this.time = 0;
    this.combo = 0;
    this.comboT = 0;
    this.state = 'playing'; // playing | escolhendo | apresentando | sacrificio | finalizacao | won | lost | painel (tecla H)
    this.skills = new SkillSystem();
    this.fx = new Efeitos(this.scene);
    this.ameacas = new Ameacas(this.scene, this.fx);
    // luz da apresentação criada logo (luz nova no meio do jogo faz recompilar)
    this.luzIntro = new THREE.PointLight(0xc8d8ff, 0, 16, 1.6);
    this.luzIntro.userData.fixa = true;
    this.scene.add(this.luzIntro);
    this.ultimoAbate = 0;
    this.filaIntro = [];
    // som: música da arena (as camadas sobem com a tensão) e o ambiente do mapa
    som.estadoMusica('arena');
    som.iniciarAmbiente(this.phase.arena.cenario ?? 'copacabana', this.world);
    this.chao = CHAO[this.phase.arena.cenario] ?? 'pedra';
    this.desdeTiro = 99;

    this.waves = new WaveSystem(this.phase.waves, {
      spawn: (type, waveIdx, reforco) => this.spawnZombie(type, waveIdx, reforco),
    });

    this.ctx = {
      world: this.world,
      disparar: (player, arma) => this.disparar(arma),
      aoDeslizar: () => { this.rig.tremer(0.04); som.deslize(); },
      aoPousar: (forca) => { this.rig.pousar(forca * 0.18); if (forca > 0.2) som.pouso(forca); },
    };

    this.preaquecer();
    this.pressao = new Pressao(this);   // reforços perto, sustos, agarrão, munição contada
    this.missao = new Missao(this, this.opts.missao);   // objetivo sorteado, ninhos e extração
    this.hud = new Hud();
    this.hud.hideResult();
    // vozes das legendas (o Caramelo amarrado, o Vilela no Cristo): carregam já, para o roteiro saber quanto dura cada fala
    carregarIndice().then(() => prepararVozes(Object.values(FALAS_FASE).flat()));
    // o banner da fase aparece já na carga (os shaders compilam em paralelo) e fica até o jogo começar
    this.hud.showBanner(`Fase ${this.phase.id} – ${this.phase.nome}`, this.carregando ? 60000 : 2500, this.carregando ? 'Carregando o mapa' : '');
    this.hud.aoClicarParaJogar(() => this.travar());
    this.canvas = this.game.renderer.domElement;
    this._clique = () => { if (this.state === 'playing' && !this.game.input.travado) this.travar(); };
    this.canvas.addEventListener('click', this._clique);
  }

  // Carga da fase: monta um zumbi de cada tipo que pode aparecer (grupos da fase, chefes, o chefe final e quem eles
// chamam), escondido,
  // e manda a placa compilar os materiais agora. Eles ficam invisíveis na cena para os programas de shader e as
  // geometrias juntadas continuarem no cache: na hora da horda ou do chefe, criar um zumbi não engasga mais.
  preaquecer() {
    const tipos = new Set();
    const juntar = (t) => {
      if (tipos.has(t) || !ZOMBIES[t]) return;
      tipos.add(t);
      const d = ZOMBIES[t];
      (d.invocar?.tipos ?? []).forEach(juntar);
      (d.bloco?.tipos ?? []).forEach(juntar);
      if (d.explosao?.filhotes) juntar('explosivo');
      if (d.fases) ['alfa', 'foliao', 'caminhante'].forEach(juntar);
    };
    this.phase.waves.forEach((w) => Object.keys(w).forEach(juntar));
    if (this.phase.chefeFinal) juntar(this.phase.chefeFinal);
    juntar('caminhante');   // o zumbi grande do sacrifício do Caramelo
    const cam = this.rig.camera;
    this.modelosAquecidos = [...tipos].map((t, i) => {
      const z = new Zombie(this.scene, t, this.player.pos.x + (i - tipos.size / 2) * 1.5, this.player.pos.z - 6);
      z.usarSombra(true);
      return z;
    });
    this.scene.updateMatrixWorld(true);
    cam.updateMatrixWorld();
    this.game.renderer.compile(this.scene, cam);
    // o navegador só termina de montar o shader (e sobe as texturas) no primeiro desenho de verdade:
    // desenha uma vez aqui, na carga, com os zumbis na frente da câmera e fazendo sombra
    // pelo mesmo caminho do jogo (o acabamento de imagem desenha num alvo em espaço linear: shader diferente)
    this.pos ??= new PosProcesso(this.game.renderer, this.scene, cam, { grao: 0, vinheta: 0.45 });
    this.pos.vista(this.vista, this.camVista);   // a arma também compila agora
    // No jogo, a placa compila os shaders em paralelo (compileAsync) e as texturas sobem aos poucos, sem travar a
    // tela; o jogo começa quando tudo está pronto. Nos testes automáticos (?teste) fica tudo na hora, como antes.
    const q = new URLSearchParams(location.search);
    if (q.has('teste') && !q.has('cargaAsync')) { this.aquecido(cam); return; }
    this.carregando = true;
    Promise.resolve().then(() => this.aquecer(cam));   // depois do init: a missão (ninhos, refém) já está na cena
  }

  async aquecer(cam) {
    const R = this.game.renderer;
    try {
      await R.compileAsync(this.scene, cam);
      await R.compileAsync(this.vista, this.camVista);
    } catch { /* sem compileAsync: o desenho de aquecimento compila */ }
    if (this.state === 'fim') return;
    // texturas: sobe algumas por quadro (cada uma tem o seu tamanho; para quando a fatia do quadro acaba)
    const texturas = new Set();
    const juntar = (o) => (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      if (m) for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture) texturas.add(v);
    });
    this.scene.traverse((o) => o.material && juntar(o));
    this.vista.traverse((o) => o.material && juntar(o));
    const fila = [...texturas];
    while (fila.length) {
      const fim = performance.now() + 12;
      while (fila.length && performance.now() < fim) R.initTexture(fila.shift());
      await new Promise((ok) => requestAnimationFrame(ok));
      if (this.state === 'fim') return;
    }
    this.aquecido(cam);
    this.carregando = false;
    this.hud.showBanner(`Fase ${this.phase.id} – ${this.phase.nome}`, 2500);
  }

  aquecido(cam) {
    this.pos.render(cam);
    this.modelosAquecidos.forEach((z) => { z.mesh.visible = false; z.mesh.position.y = -50; });
  }

  // Sombra só nos 5 zumbis mais perto (e nos chefes); os longe ou fora da tela animam a cada 3 quadros.
  gerenciarZumbis(dt) {
    this._quadroZ = (this._quadroZ ?? 0) - dt;
    const cam = this.rig.camera;
    cam.updateMatrixWorld();
    this._frustum ??= new THREE.Frustum();
    this._mtx ??= new THREE.Matrix4();
    this._esfera ??= new THREE.Sphere();
    this._frustum.setFromProjectionMatrix(this._mtx.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const p = this.player.pos;
    const vivos = this.vivos;
    for (const z of vivos) {
      z._d = Math.hypot(z.pos.x - p.x, z.pos.z - p.z);
      this._esfera.center.set(z.pos.x, 1.2 * z.mesh.scale.x, z.pos.z);
      this._esfera.radius = 1.4 * z.mesh.scale.x;
      const naTela = this._frustum.intersectsSphere(this._esfera);
      z.animarCada = naTela && z._d < 15 ? 1 : 3;
    }
    if (this._quadroZ > 0) return;
    this._quadroZ = 0.25;
    const max = baixa() ? 2 : 5;
    vivos.sort((a, b) => a._d - b._d).forEach((z, i) => z.usarSombra(z.def.chefe || i < max));
  }

  reiniciar() { this.game.changeScene(new ArenaScene(this.game, this.phase, this.opts)); }

  // Modo apresentação (src/scenes/apresentacao.js): solta o ponteiro, esconde o HUD e abre o painel. Ao voltar, a
  // tela de "clique para jogar" aparece e o próximo clique trava o ponteiro de novo.
  alternarApresentacao() {
    if (this.state === 'painel') {
      this.apresentacao.fechar();
      this.state = 'playing';
      this.hud.raiz.style.display = '';
      return;
    }
    this.state = 'painel';
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud.raiz.style.display = 'none';
    this.apresentacao.abrir();
  }

  ehChefe(tipo) { return !!ZOMBIES[tipo]?.chefe; }

  travar() {
    try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* o navegador pode recusar sem um clique */ }
  }

  // Zumbis começam escondidos nos pontos do mapa (prédios, atrás de carros e quiosques), longe do Rafael.
  // opts.pos: lugar escolhido (chefe final); opts.esperar: não caça nem se apresenta (a Missao cuida disso)
  spawnZombie(type, waveIdx, reforco = false, { pos = null, esperar = false } = {}) {
    const chefe = ZOMBIES[type]?.chefe;
    const dist = (p) => Math.hypot(p.x - this.player.pos.x, p.z - this.player.pos.z);
    let p;
    if (pos) p = pos;
    else if (chefe) {
      // o chefe entra entre 12 e 24 m do Rafael, no ponto mais perto do meio do mapa (aberto, longe das bordas)
      const faixa = this.world.pontos.filter((q) => dist(q) > 12 && dist(q) < 24).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
      p = faixa[0] ?? { x: 0, z: -this.world.half + 5 };
    } else if (reforco && (p = this.pressao.pontoPerto())) {
      // reforço: surge perto, de preferência atrás e fora da vista
    } else {
      const livres = this.world.pontos.filter((q) => dist(q) > 14);
      p = livres[Math.floor(Math.random() * livres.length)] ?? { x: 0, z: -this.world.half + 3 };
    }
    const z = new Zombie(this.scene, type, p.x + (Math.random() - 0.5) * 2.4, p.z + (Math.random() - 0.5) * 2.4, chefe ? 1 : 1 + 0.15 * waveIdx);
    this.world.resolve(z.pos, z.radius);
    this.zombies.push(z);
    if (esperar) return z;
    if (chefe) z.cacar();
    else if (reforco) this.pressao.chegou(z);
    if (!this.vistos.has(type)) this.apresentar(z, chefe ? 'chefe' : 'novo');
    return z;
  }

  // Zumbis que aparecem no meio da luta (grito do alfa, bloco do chefe, filhotes do Inchado)
  invocar(pos, tipos, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 2;
      const z = new Zombie(this.scene, tipos[i % tipos.length], pos.x + Math.cos(a) * r, pos.z + Math.sin(a) * r, 1 + 0.15 * Math.max(0, this.waves.index));
      this.world.resolve(z.pos, z.radius);
      z.cacar();
      z.atordoado = 0.9;   // levanta do chão antes de atacar (dá tempo de reagir)
      this.zombies.push(z);
      this.fx.queda(z.pos);
      if (!this.vistos.has(z.type)) this.apresentar(z, 'novo');
    }
    this.waves.totalEnemies += n;
  }

  // O que os zumbis pediram neste quadro: ataques à distância, explosões, horda, tremores
  processarEventos() {
    for (const z of [...this.zombies]) {
      if (!z.eventos.length) continue;
      const evs = z.eventos.splice(0);
      for (const e of evs) {
        switch (e.tipo) {
          case 'cuspe': this.ameacas.cuspe(e.de, e.alvo, e.cfg); som.cuspe(e.de); break;
          case 'onda': this.ameacas.onda(e.pos, e.cfg); som.onda(e.pos); break;
          case 'espinhos': e.alvos.forEach((a) => { this.ameacas.espinho(a.x, a.z, e.cfg); som.espinhoAviso({ x: a.x, y: 0.3, z: a.z }, e.cfg.atraso); }); break;
          case 'invocar': this.invocar(e.pos, e.tipos, e.n); break;
          case 'explosao': this.explodir(e.pos, e.cfg, e.fonte); break;
          case 'empurrar': this.empurrar(e.dir, e.forca); break;
          case 'tremor': this.rig.tremer(e.forca); break;
          case 'batida': this.rig.tremer(e.forca); this.fx.queda(e.pos); som.batida(e.pos); break;
          case 'grito': this.rig.tremer(0.05); for (const o of this.vivos) if (Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < 18) o.cacar(); break;
          case 'pavio': this.fx.faiscas({ x: e.pos.x, y: 1.6, z: e.pos.z }); som.pavio(e.pos, z.def.explosao.pavio); break;
          case 'confete': if (Math.random() < 0.5) this.fx._emitir({ x: e.pos.x, y: 1.4, z: e.pos.z }, 3, [0xff3a7a, 0xffd23a, 0x3ab0ff, 0xb7ff3b][Math.floor(Math.random() * 4)], { forca: 5, subida: 2, vida: 0.7, espalha: 0.4 }); break;
          case 'faseChefe': this.apresentar(z, 'fase'); som.transformacao(z.pos); break;
          default:
        }
      }
    }
  }

  empurrar(dir, forca) {
    const p = this.player;
    p.vel.x += dir.x * forca;
    p.vel.z += dir.z * forca;
    p.vel.y = Math.max(p.vel.y, 3.2);
    p.noChao = false;
    this.rig.tremer(0.2);
  }

  // Explosão: machuca o Rafael e os zumbis em volta (derrubar um explosivo no meio do grupo é tática)
  explodir(pos, cfg, fonte) {
    this.ameacas.clarao(pos, cfg.raio);
    som.explosao(pos, cfg.raio);
    this.rig.tremer(0.3);
    this.fx.parar(0.05);
    if (fonte && !fonte.abatido) { fonte.abatido = true; this.kills++; }
    const p = this.player;
    const dp = Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z);
    if (dp < cfg.raio && p.alive) {
      p.takeDamage(cfg.dano * (1 - (dp / cfg.raio) * 0.6), pos);
      this.empurrar({ x: (p.pos.x - pos.x) / (dp || 1), z: (p.pos.z - pos.z) / (dp || 1) }, 7 * (1 - dp / cfg.raio));
    }
    for (const z of this.vivos) {
      if (z === fonte) continue;
      const d = Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z);
      if (d > cfg.raio) continue;
      const dir = { x: (z.pos.x - pos.x) / (d || 1), z: (z.pos.z - pos.z) / (d || 1) };
      if (z.hit(cfg.dano * 1.6 * (1 - (d / cfg.raio) * 0.5), dir, { forca: 6, cabeca: true })) { z.abatido = true; this.contarAbate(z, false); }
    }
    for (const z of this.vivos) if (Math.hypot(z.pos.x - pos.x, z.pos.z - pos.z) < 20) z.ouvir(pos);
    if (cfg.filhotes) this.invocar(pos, ['explosivo'], cfg.filhotes);
  }

  // Apresentação do zumbi novo: a câmera gira em volta dele com o cartão de nome. Espaço, Enter ou clique pulam.
  // modo: 'novo' (tipo novo, câmera gira em volta), 'chefe' (câmera baixa, ele grita) ou 'fase' (o chefe muda)
  apresentar(z, modo = 'novo') {
    if (modo !== 'fase') {
      this.vistos.add(z.type);   // já na fila conta como visto: um cartão por tipo
      this.opts.story?.setFlag(`visto_${z.type}`);
    }
    if (this.intro) { this.filaIntro.push([z, modo]); return; }
    som.stinger(modo === 'chefe' ? 'chefe' : 'novo');
    som.abaixarMusica(modo === 'chefe' ? -8 : -5, modo === 'chefe' ? 4 : 2.5);
    this.state = 'apresentando';
    this.intro = { z, t: 0, modo, giro: Math.random() * Math.PI * 2, dur: modo === 'chefe' ? 5.4 : modo === 'fase' ? 2.9 : 4.2, tremor: 0 };
    // chefe com falas (o Vilela): as legendas tocam com a câmera nele e o grito vem depois da última
    const falas = modo === 'chefe' && FALAS_FASE[`${z.type}_apresentacao`];
    if (falas) {
      this.intro.roteiro = this.roteiro(falas, 0.6);
      this.intro.grito = this.intro.roteiro.at(-1).ate + 0.2;
      this.intro.dur = this.intro.grito + 2.4;
      som.abaixarMusica(-8, this.intro.dur);   // a música fica baixa enquanto ele fala
    }
    this.camIntro = new THREE.PerspectiveCamera(modo === 'chefe' ? 50 : 42, this.game.aspect, 0.05, 400);
    // luz de recorte só durante a apresentação (fria, de lado), para o zumbi não sumir no escuro
    this.luzIntro.intensity = modo === 'chefe' ? 40 : 22;
    const d = z.def;
    if (modo === 'chefe') {
      // de frente para o Rafael ou, se tiver coisa no meio (caixa, poste), para o lado mais perto com a vista livre
      const olhar = Math.atan2(this.player.pos.x - z.pos.x, this.player.pos.z - z.pos.z), sz = z.mesh.scale.x;
      const peito = new THREE.Vector3(z.pos.x, 1.6 * sz, z.pos.z);
      const angs = [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, Math.PI].map((a) => olhar + a);
      const r0 = 2.2 * sz + 4.5;
      const lugares = angs.map((a) => new THREE.Vector3(z.pos.x + Math.sin(a) * r0 + Math.cos(a) * 1.1 * sz, 0.7, z.pos.z + Math.cos(a) * r0 - Math.sin(a) * 1.1 * sz));
      z.mesh.rotation.y = angs[lugares.indexOf(this._lugarLivre(peito, lugares, [z.mesh], true))];   // a câmera da apresentação fica na frente dele
      this.hud.apresentar(d.nome, d.apresentacao, d.titulo ?? 'Chefe', { chefe: true });
    } else if (modo === 'fase') {
      const f = d.fases[z.faseNova];
      this.hud.apresentar(f.nome, f.texto ?? '', f.rotulo, { chefe: true });
    } else {
      this.hud.apresentar(d.nome, d.apresentacao);
    }
  }

  _atualizarApresentacao(dt, t, input) {
    const it = this.intro;
    it.t += dt;
    const z = it.z, s = z.mesh.scale.x;
    const cam = this.camIntro;
    if (it.modo === 'chefe') {
      // câmera baixa na frente dele, chegando devagar e olhando para cima; no meio, ele grita e a tela treme
      const f = { x: Math.sin(z.mesh.rotation.y), z: Math.cos(z.mesh.rotation.y) };
      const r = 2.2 * s + 4.5 - Math.min(it.roteiro ? it.t * 4.5 / (it.dur - 1) : it.t, 4.5) * 0.55;
      cam.position.set(z.pos.x + f.x * r + f.z * 1.1 * s, 0.7, z.pos.z + f.z * r - f.x * 1.1 * s);
      cam.lookAt(z.pos.x, 1.9 * s, z.pos.z);
      const gritando = it.roteiro ? it.t > it.grito && it.t < it.grito + 1.9 : it.t > 1.5 && it.t < 3.4;
      if (gritando && !it.rugiu) { it.rugiu = true; it.tremor = 0.18; this.fx.queda(z.pos); som.zumbi(z.type, 'grito', z.pos, s); }
      const antes = z.acao;
      z.acao = gritando ? 'chamando' : null;
      zerarPose(z);
      animateHumanoid(z.mesh, t, 0);
      poseDaAcao(z, t);
      z.visual?.animar?.(t, z);
      z.acao = antes;
    } else if (it.modo === 'fase') {
      // a transformação acontece de verdade (o chefe continua rodando o comportamento, invulnerável)
      z.update(dt, t, this.player, this.zombies, this.world, this.sentidos);
      const a = it.giro + it.t * 0.35;
      cam.position.set(z.pos.x + Math.sin(a) * 4.2 * s, 1.3 * s, z.pos.z + Math.cos(a) * 4.2 * s);
      cam.lookAt(z.pos.x, 1.7 * s, z.pos.z);
      it.tremor = Math.max(it.tremor, 0.04);
    } else {
      const a = it.giro + it.t * 0.5;
      const r = (3.4 - Math.min(it.t, 3) * 0.25) * Math.max(1, s * 0.9);
      cam.position.set(z.pos.x + Math.sin(a) * r, 1.75 * Math.max(1, s * 0.85), z.pos.z + Math.cos(a) * r);
      cam.lookAt(z.pos.x, 1.65 * s, z.pos.z);
      zerarPose(z);
      animateHumanoid(z.mesh, t, 0);
      z.visual?.animar?.(t, z);
    }
    const sx = Math.sin(it.giro), sz = Math.cos(it.giro);
    this.luzIntro.position.set(z.pos.x + sx * 2.5 * s, 2.6 * s, z.pos.z + sz * 2.5 * s);
    if (it.tremor > 0) {
      cam.position.x += (Math.random() - 0.5) * it.tremor;
      cam.position.y += (Math.random() - 0.5) * it.tremor;
      it.tremor = Math.max(0, it.tremor - dt * 0.4);
    }
    if (it.roteiro) this._legendar(it);
    const pulou = it.t > 0.4 && (input.wasPressed('Space') || input.wasPressed('Enter') || input.mouseClicked(0));
    // com falas, pular passa para a próxima fala; depois da última, fecha
    const prox = pulou && it.roteiro?.find((f) => f.de > it.t + 0.05);
    if (prox) it.t = prox.de;
    else if (it.t > it.dur || pulou) {
      this.hud.fecharApresentacao();
      this.intro = null;
      this.state = 'playing';
      this.luzIntro.intensity = 0;
      const prox = this.filaIntro.shift();
      if (prox) this.apresentar(...prox);
    }
  }

  get vivos() {
    return this.zombies.filter((z) => !z.morto);
  }

  async escolherHabilidade() {
    if (this.bonus.curaPorOnda) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.bonus.curaPorOnda);
      this.hud.showBanner(`Marmita da Dona Cida: +${this.bonus.curaPorOnda} de vida`, 1600);
    }
    const opcoes = this.skills.sortear(3);
    if (!opcoes.length) return;
    this.state = 'escolhendo';
    const id = await this.hud.escolherHabilidade(opcoes);
    if (this.state !== 'escolhendo') return;   // a cena mudou enquanto escolhia
    this.skills.aplicar(id, this.player);
    som.ui('habilidade');
    this.hud.showBanner(HABILIDADES[id]?.nome ?? id, 1400);
    this.state = 'playing';
  }

  disparar(arma) {
    const def = arma.def;
    som.tiro(arma.silenciada ? 'silenciada' : arma.id);
    this.desdeTiro = 0;
    const p = this.player;
    const cam = this.rig.camera;
    const esp = arma.dispersao(p.mirando, Math.hypot(p.vel.x, p.vel.z) > 1, !p.noChao);
    this.rig.recuo(def.recuo * (p.mirando ? 0.6 : 1), (Math.random() - 0.5) * def.recuo * 0.6);
    p.pitch = Math.min(1.45, p.pitch + def.recuo * 0.2);   // parte do recuo fica: o jogador corrige com o mouse
    this.rig.tremer(def.recuo * 0.6);
    const ruido = def.ruido;   // o silenciador já entra na ficha (data/acessorios.js)
    for (const z of this.vivos) if (Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < ruido) z.ouvir(p.pos);   // barulho do tiro
    this.missao.barulho(p.pos, ruido);
    cam.updateMatrixWorld();
    const origem = cam.getWorldPosition(_origem).clone();
    const boca = arma.boca.getWorldPosition(new THREE.Vector3());
    const alvos = [...this.vivos.map((z) => z.mesh), ...this.world.solidos, ...this.missao.alvosNinhos];
    if (def.tipo === 'corpo') { this.golpear(def, origem); return; }

    for (let i = 0; i < (def.chumbos ?? 1); i++) {
      cam.getWorldDirection(_dir);
      _dir.x += (Math.random() - 0.5) * 2 * esp;
      _dir.y += (Math.random() - 0.5) * 2 * esp;
      _dir.z += (Math.random() - 0.5) * 2 * esp;
      _dir.normalize();
      if (def.tipo === 'projetil') {
        // o virote sai da ponta da besta, mas mira no que está sob a cruz da tela (senão voa paralelo, ao lado)
        ray.set(origem, _dir);
        ray.far = 90;
        const sob = ray.intersectObjects(alvos, true)[0];
        const ponto = sob && sob.distance > 1.5 ? sob.point : origem.clone().addScaledVector(_dir, 60);
        ponto.y += 0.5 * def.gravidade * (boca.distanceTo(ponto) / def.velocidade) ** 2;   // compensa a queda
        const voo = ponto.sub(boca).normalize();
        const pr = new Projectile(this.scene, boca, voo, { velocidade: def.velocidade, gravidade: def.gravidade, dano: def.dano });
        pr.def = def;
        this.projectiles.push(pr);
        continue;
      }
      ray.set(origem, _dir);
      ray.far = def.alcance;
      const hits = ray.intersectObjects(alvos, true);
      let fim = origem.clone().addScaledVector(_dir, def.alcance);
      let dano = def.dano;
      const atingidos = new Set();
      for (const h of hits) {
        const z = zumbiDe(h.object);
        if (!z) {
          if (h.object.userData.ninho) this.missao.ferirNinho(h.object.userData.ninho, dano, h.point);
          else this.fx.faiscas(h.point);
          fim = h.point;
          break;
        }
        if (z.morto || atingidos.has(z)) continue;
        atingidos.add(z);
        this.acertar(z, h, dano, _dir, def);
        fim = h.point;
        if (!p.mods.perfura || atingidos.size >= 2) break;
        dano *= 0.5;   // tiro perfurante: o de trás leva metade
      }
      this.fx.rastro(boca, fim);
    }
  }

  // Facão: acerta o zumbi mais perto na frente (cone de ~40 graus) dentro do alcance.
  golpear(def, origem) {
    const p = this.player;
    const f = p.direcao(new THREE.Vector3());
    let melhor = null, melhorD = def.alcance;
    for (const z of this.vivos) {
      const dx = z.pos.x - p.pos.x, dz = z.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > melhorD + z.radius) continue;
      if ((dx * f.x + dz * f.z) / (d || 1) < Math.cos(0.7)) continue;
      melhor = z; melhorD = d;
    }
    if (!melhor) return;
    const cabeca = p.pitch > 0.05 && melhorD < 1.6;
    const ponto = new THREE.Vector3(melhor.pos.x, cabeca ? 2.1 : 1.4, melhor.pos.z);
    this.acertar(melhor, { object: cabeca ? melhor.mesh.userData.head : melhor.mesh, point: ponto }, def.dano, f, def);
    this.rig.tremer(0.08);
  }

  acertar(z, hit, dano, dir, def) {
    const cabeca = z.ehCabeca(hit.object);
    z.blindou = false;
    const morreu = z.hit(dano * (cabeca ? def.cabeca : 1), dir, { forca: def.empurrao * (cabeca ? 1.3 : 1), queimar: this.player.mods.queima, cabeca });
    som.acerto({ pos: hit.point, cabeca, morte: morreu, combo: this.comboT > 0 ? this.combo + 1 : 1, blindado: z.blindou || z.invulneravel });
    if (!morreu && Math.random() < 0.3) som.zumbi(z.type, 'dor', z.pos, z.mesh.scale.x);
    if (z.blindou || z.invulneravel) this.fx.faiscas(hit.point);   // bateu na placa: faísca em vez de impacto
    else this.fx.acertoZumbi(hit.point, cabeca);
    if (morreu) z.abatido = true;
    this.hud.acerto({ morte: morreu, cabeca });
    if (morreu) this.contarAbate(z, cabeca);
  }

  contarAbate(z, cabeca) {
    this.kills++;
    this.ultimoAbate = 0;
    this.avisouUltimos = false;
    this.combo = this.comboT > 0 ? this.combo + 1 : 1;
    this.comboT = 2.5;
    const ganho = Math.round(z.def.score * (1 + 0.1 * (this.combo - 1))) + (cabeca ? 5 : 0);
    this.score += ganho;
    this.hud.abate({ nome: z.def.nome, pontos: ganho, cabeca, chefe: !!z.def.chefe });
    this.fx.parar(cabeca ? 0.06 : 0.035);
    this.rig.tremer(cabeca ? 0.1 : 0.05);
    if (this.combo > 1) this.hud.combo(this.combo);
  }

  update(dtReal, t) {
    // a cena com legendas fechou (acabou ou o jogador pulou): a voz que estava no ar para junto
    if (this.vozFase && !this.intro?.roteiro) this._calarFala();
    if (this.carregando) return;   // shaders e texturas ainda subindo (aquecer): o tempo da fase não corre
    const input = this.game.input;
    if (this.state === 'won' && this.opts.onVitoria && input.wasPressed('Enter')) {
      this.opts.onVitoria(this.resultado);
      return;
    }
    if (this.state === 'lost' && input.wasPressed('KeyR')) {
      this.reiniciar();
      return;
    }
    // modo apresentação (H, ou Esc para sair): o jogo fica parado e só o painel e as câmeras dele andam
    if (input.wasPressed('KeyH') && (this.state === 'playing' || this.state === 'painel')) this.alternarApresentacao();
    else if (this.state === 'painel' && input.wasPressed('Escape')) this.alternarApresentacao();
    if (this.state === 'painel') { this.apresentacao.update(dtReal, input); return; }
    const travado = input.travado;
    this.hud.setTravado(travado || this.state !== 'playing');
    const dt = this.fx.escalaTempo(dtReal);
    if (input.wasPressed('KeyF')) this.lanterna.visible = !this.lanterna.visible;

    if (this.state === 'apresentando') {
      this._atualizarApresentacao(dtReal, t, input);
    } else if (this.state === 'sacrificio') {
      this._atualizarSacrificio(dtReal, t);
    } else if (this.state === 'resgateCao') {
      this._atualizarResgateCao(dtReal, t);
    } else if (this.state === 'finalizacao') {
      this._atualizarFinalizacao(dtReal, t);
    } else if (this.state === 'playing' && travado) {
      this.time += dt;
      this.comboT -= dt;
      this.player.update(dt, input, this.ctx);
      this.zombies.forEach((z) => z.update(dt, t, this.player, this.zombies, this.world, this.sentidos));
      this.processarEventos();
      this.gerenciarZumbis(dt);
      // quem morreu queimando (munição incendiária) também conta como abate
      for (const z of this.zombies) if (z.morreuQueimado && !z.abatido) { z.abatido = true; this.contarAbate(z, false); }
      for (const g of this.ameacas.update(dt, this.player, this.world.solidos)) if (g.tipo === 'onda') this.empurrar(g.dir, 6);
      if (this.player.ultimoDano) this.levouDano();
      this.atualizarCaramelo(dt, t, input);
      this.pressao.update(dt, t);
      this.missao.update(dt, t, input);
      this.updateProjectiles(dt);
      this.waves.update(dt);
      this.atualizarSom(dt);
      this.chamarUltimos(dt);
      this.checkEnd();
    } else if (this.state === 'won' || this.state === 'lost') {
      this.player.update(dt, input, this.ctx);   // queda ao morrer
      this.zombies.forEach((z) => z.update(dt, t, this.player, this.zombies, this.world));
    }

    // zumbis que terminaram de cair saem levantando poeira
    for (const z of this.zombies.filter((o) => o.removivel)) { this.fx.queda(z.pos); this.soltarVirotes(z); z.remove(); }
    this.zombies = this.zombies.filter((z) => !z.removivel);
    for (const z of this.zombies) if (z.queimando > 0 && !z.morto && Math.random() < 0.4) this.fx.brasas(_origem.set(z.pos.x, 1.4, z.pos.z));

    this.fx.update(dt);
    updateLights(this.lights, this.world.lamps, t, this.world.fogos);
    // só as luzes perto da câmera acendem de verdade; a sombra da lua segue o Rafael (mapa grande, mesmo custo)
    const cam = CENAS_DA_FASE.includes(this.state) ? this.camIntro : this.rig.active;
    this.world.luzes?.atualizar(cam.position, dtReal);
    this.seguirSombra();
    this.rig.update(this.player, dtReal);
    const p = this.player;
    const andando = p.noChao ? Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 7.5) : 0;
    p.armas.forEach((a, i) => { a.modelo.visible = i === p.slot && p.alive && !a.escondida; });
    this.hud.luneta(p.arma.escondida);
    p.arma.animar(dtReal, { mirando: p.mirando, balanco: this.rig.balanco, andando, olharX: input.mouse.dx, olharY: input.mouse.dy });
    this.luzArma.intensity += ((p.mirando ? 0.6 : 1.3) - this.luzArma.intensity) * Math.min(1, dtReal * 10);
    this.luzTiro.intensity = p.arma.luzClarao.intensity * 0.8;

    const chefe = this.zombies.find((z) => z.def.chefe && !z.morto);
    const fc = chefe?.def.fases?.[chefe.faseChefe];
    if (chefe) this.hud.chefe(fc ? fc.nome : chefe.def.nome, chefe.hp / chefe.hpMax, fc ? fc.rotulo : chefe.def.titulo);
    else this.hud.chefe(null);
    this.hud.setHp(p.hp, p.maxHp);
    this.hud.setScore(this.score);
    this.hud.setMunicao(p.arma);
    this.hud.setArmas(p.armas, p.slot);
    this.atualizarBussola();
    this.hud.setEstado({ caramelo: this.caramelo && ['seguindo', 'atacando'].includes(this.caramelo.estado) ? this.caramelo.estado : null, habilidades: [...this.skills.pegas] });
    this.hud.mira(p.arma.dispersao(p.mirando, andando > 0.1, !p.noChao), p.mirando);
  }

  atualizarCaramelo(dt, t, input) {
    const c = this.caramelo;
    if (!c) return;
    c.update(dt, t, { player: this.player, zombies: this.vivos, world: this.world });
    if (c.abate) { this.contarAbate(c.abate, false); c.abate = null; }
    // resgate: chegar perto dele, amarrado, abre a cena curta em que o Rafael solta (resgatarCao)
    this._avisoCaramelo = null;
    if (c.estado === 'preso' && Math.hypot(c.pos.x - this.player.pos.x, c.pos.z - this.player.pos.z) < 3) { this.resgatarCao(); return; }
    // sacrifício (fase 5): alguns segundos depois de o mapa encher
    if (this.phase.sacrificioCaramelo && !this.sacrificou && ['seguindo', 'atacando'].includes(c.estado)
      && this.waves.index === this.waves.total - 1 && this.waves.state === 'active') {
      this.esperaSacrificio += dt;
      // depois de uns segundos, ou antes se a onda estiver acabando (para a cena nunca ser pulada)
      if (this.esperaSacrificio > 6 || this.vivos.length <= 3) this.sacrificar();
    }
  }

  // Roteiro de legendas: cada fala ganha o seu começo e fim (em segundos da cena), uma depois da outra.
  // Com voz gravada, a fala dura pelo menos o áudio dela (o tempo de leitura sozinho cortava o fim da voz).
  roteiro(falas, inicio = 0.5, pausa = 0.25) {
    let t = inicio;
    return falas.map((f) => {
      const r = { ...f, de: t, ate: t + Math.max(DURACAO_FALA(f.texto), (duracaoDaFala(f) ?? 0) + 0.2) };
      t = r.ate + pausa;
      return r;
    });
  }

  // mostra a legenda da fala que está no ar (it.roteiro, no tempo it.t); só mexe no HUD quando ela muda
  _legendar(it) {
    const i = it.roteiro.findIndex((f) => it.t >= f.de && it.t < f.ate);
    if (i === it.falaAtual) return;
    it.falaAtual = i;
    this.hud.legenda(it.roteiro[i]?.quem, it.roteiro[i]?.texto);
    // a voz da fala entra com a legenda (a música já está abaixada pela cena inteira)
    this._calarFala();
    if (it.roteiro[i]) this.vozFase = tocarVoz(it.roteiro[i], null, { abaixarMusica: false });
  }

  _calarFala() {
    this.vozFase?.parar();
    this.vozFase = null;
  }

  // Câmera das cenas: o primeiro dos lugares candidatos com a vista livre até o alvo (móvel, poste, cone e parede
  // não podem ficar no meio; quem está em cena, em ignorar, não conta). Sem nenhum livre, fica o menos tapado.
  // bordas: confere também o quadro inteiro, com a lente das cenas: as peças pequenas (cone, banco, poste baixo)
  // pela esfera de cada uma dentro do quadro, até 2 m atrás do alvo, pesada pelo tamanho na tela; as grandes (parede,
  // prédio) por raios da câmera para os cantos e as beiradas da imagem. O chão não conta.
  _lugarLivre(alvo, candidatos, ignorar = [], bordas = false) {
    this._raio ??= new THREE.Raycaster();
    this._raio.camera = this.rig.active;   // os sprites (placas, esporos) pedem a câmera para o teste
    const dir = new THREE.Vector3();
    const deCena = (o) => { for (let p = o; p; p = p.parent) if (ignorar.includes(p)) return true; return false; };
    // só entra no teste o que está ao alcance (o raio contra a cena inteira custava caro); as matrizes são
    // atualizadas antes, para a cena valer mesmo quando abre antes do próximo quadro
    this.scene.updateMatrixWorld();
    const alcance = Math.max(...candidatos.map((c) => c.distanceTo(alvo))) + 1.5;
    const perto = [], grandes = [], pequenas = [];
    this.scene.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry || deCena(o)) return;
      if (o.isInstancedMesh) { perto.push(o); grandes.push(o); return; }
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const e = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
      if (e.center.distanceTo(alvo) - e.radius >= alcance) return;
      perto.push(o);
      if (e.radius >= 1.2) grandes.push(o);
      else if (e.center.y > 0.12) pequenas.push(e);   // as rentes ao chão (manchas, tampas) não tapam
    });
    const bate = (de, d, far, lista = perto) => {
      this._raio.set(de, d);
      this._raio.far = far;
      return this._raio.intersectObjects(lista, false).some((h) => h.point.y > 0.1);
    };
    const olho = new THREE.PerspectiveCamera(42, this.game.aspect || 1.78, 0.05, 1);
    const ty = Math.tan(THREE.MathUtils.degToRad(21)), tx = ty * olho.aspect;
    const quadro = new THREE.Frustum(), m = new THREE.Matrix4();
    let melhor = candidatos[0], menos = Infinity;
    for (const c of candidatos) {
      dir.subVectors(c, alvo);
      const d = dir.length();
      let tapado = bate(alvo, dir.normalize(), d + 0.3) ? 100 : 0;   // um respiro atrás da câmera também
      if (bordas && tapado < menos) {
        olho.position.copy(c);
        olho.lookAt(alvo);   // a câmera olha para o -z
        olho.far = d + 2;   // o que fica logo atrás do alvo também suja o quadro
        olho.updateMatrixWorld();
        olho.updateProjectionMatrix();
        quadro.setFromProjectionMatrix(m.multiplyMatrices(olho.projectionMatrix, olho.matrixWorldInverse));
        // peças pequenas no quadro, antes do alvo ou logo atrás: quanto maior na tela, pior
        for (const e of pequenas) if (quadro.intersectsSphere(e)) tapado += Math.ceil(8 * e.radius / Math.max(0.3, e.center.distanceTo(c)));
        const frente = new THREE.Vector3(0, 0, -1).applyQuaternion(olho.quaternion);
        const dirX = new THREE.Vector3(1, 0, 0).applyQuaternion(olho.quaternion), dirY = new THREE.Vector3(0, 1, 0).applyQuaternion(olho.quaternion);
        const cantos = [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9], [-0.9, 0], [0.9, 0]];
        for (const [u, v] of cantos) {
          if (tapado >= menos) break;   // já perde para um candidato anterior
          // as pequenas já contaram pela esfera; aqui só parede, prédio e o resto grande
          if (bate(c, frente.clone().addScaledVector(dirX, u * tx).addScaledVector(dirY, v * ty).normalize(), d * 0.85, grandes)) tapado++;
        }
      }
      if (!tapado) return c;
      if (tapado < menos) { menos = tapado; melhor = c; }
    }
    return melhor;
  }

  // Santa Teresa: o cachorro amarrado no casarão do Vilela. Cena curta com as faixas de cinema (uns 6 s):
  //   0 a 2,2 s   câmera baixa, na altura dele: encolhido junto do poste, cabeça baixa, chorando
  //   2,2 s       corte para os olhos do Rafael, que chega mais perto e se abaixa
  //   3,6 s       a corda cai, ele late e vem até a câmera; a fala do Rafael acompanha
  resgatarCao() {
    const c = this.caramelo, p = this.player;
    const dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1;
    const dir = { x: dx / d, z: dz / d };
    c.mesh.rotation.y = Math.atan2(dx, dz);   // virado para o Rafael
    p.yaw = Math.atan2(dir.x, dir.z);         // e o Rafael para ele (a cena termina olhando o cachorro)
    const cabeca = new THREE.Vector3(c.pos.x, 0.55, c.pos.z);
    const candidatos = [0.4, -0.4, 0.9, -0.9, 1.5, -1.5, 2.2, -2.2].map((a) => {
      const x = dir.x * Math.cos(a) - dir.z * Math.sin(a), z = dir.z * Math.cos(a) + dir.x * Math.sin(a);
      return new THREE.Vector3(c.pos.x + x * 2.3, 0.6, c.pos.z + z * 2.3);
    });
    const baixa = this._lugarLivre(cabeca, candidatos, [c.mesh, ...(c.amarras ?? [])], true);
    const anda = Math.max(0, Math.min(1.1, d - 1.3));
    this.state = 'resgateCao';
    this.intro = {
      t: 0, dir, d, anda, baixa, solto: false, roteiro: this.roteiro(FALAS_FASE.caramelo_resgate, 0.6),
      // onde ele senta, na frente da câmera do Rafael abaixado (perto, mas com ele inteiro no quadro)
      sentar: new THREE.Vector3(p.pos.x - dir.x * (anda + 1.5), 0, p.pos.z - dir.z * (anda + 1.5)),
    };
    this.intro.fim = this.intro.roteiro.at(-1).ate + 0.5;
    this.camIntro = new THREE.PerspectiveCamera(40, this.game.aspect, 0.05, 200);
    // uma luz quente do lado do Rafael, para o pelo dele não sumir no escuro do casarão
    this.luzIntro.intensity = 9;
    this.luzIntro.position.set(c.pos.x + dir.x * 1.8, 1.6, c.pos.z + dir.z * 1.8);
    this.hud.apresentar('', '', '', { pular: false });
    som.abaixarMusica(-6, this.intro.fim);
  }

  _atualizarResgateCao(dt, t) {
    const it = this.intro, c = this.caramelo, p = this.player, cam = this.camIntro;
    it.t += dt;
    if (!it.solto && it.t > 3.6) {
      it.solto = true;
      c.soltar();
      c.latido = 0.5;
      this.opts.story?.setFlag('caramelo');
    }
    if (!it.solto) c.update(dt, t, { player: p, zombies: [], world: this.world });   // preso: chorando
    else {
      // solto: vem até a câmera e senta olhando para cima
      const dx = it.sentar.x - c.pos.x, dz = it.sentar.z - c.pos.z, d = Math.hypot(dx, dz);
      const anda = d > 0.08;
      if (anda) { const v = Math.min(d, 2.6 * dt); c.pos.x += (dx / d) * v; c.pos.z += (dz / d) * v; }
      c.mesh.rotation.y = Math.atan2(p.pos.x - c.pos.x, p.pos.z - c.pos.z);
      c.latido = Math.max(0, c.latido - dt);
      c.paradoT = anda ? 0 : 1;
      c._pose(t, anda ? 1 : 0, false, !anda);
    }
    if (it.t < 2.2) {
      // baixa, chegando devagar
      const k = 1 - it.t * 0.05;
      cam.position.set(c.pos.x + (it.baixa.x - c.pos.x) * k, 0.6, c.pos.z + (it.baixa.z - c.pos.z) * k);
      cam.lookAt(c.pos.x, 0.5, c.pos.z);
    } else {
      // pelos olhos do Rafael: chega mais perto e se abaixa
      const k = Math.min(1, (it.t - 2.2) / 1.4), e = 1 - Math.pow(1 - k, 3);
      cam.position.set(p.pos.x - it.dir.x * it.anda * e, 1.65 - 0.6 * e, p.pos.z - it.dir.z * it.anda * e);
      cam.lookAt(c.pos.x, 0.45, c.pos.z);
    }
    this._legendar(it);
    if (it.t > it.fim) {
      this.hud.fecharApresentacao();
      this.luzIntro.intensity = 0;
      this.intro = null;
      this.state = 'playing';
      this.hud.showBanner('Caramelo agora anda com você', 2200);
    }
  }

  // Pão de Açúcar: um zumbi grande pega o Rafael de surpresa, por trás, e o Caramelo se joga nele (uns 7 s).
  // O Rafael aparece em terceira pessoa (o modelo das cutscenes, sem mudança) no lugar da câmera do jogo.
  //   0 a 1,3 s   de lado: o zumbi sai de trás e agarra o Rafael (a tela treme)
  //   1,3 a 2,1 s close no Caramelo, de frente, rosnando
  //   2,1 s       plano aberto: ele salta; quando cai, o zumbi cai junto e solta o Rafael
  //   depois      câmera baixa nele, deitado; o rabo mexe uma vez e para; a câmera sobe e entra o cartão
  sacrificar() {
    this.sacrificou = true;
    const p = this.player, c = this.caramelo;
    const f = p.direcao(new THREE.Vector3());
    f.y = 0;
    f.normalize();
    const rafa = criarPersonagem('rafael');
    rafa.position.set(p.pos.x, 0, p.pos.z);
    rafa.rotation.y = Math.atan2(f.x, f.z);
    this.scene.add(rafa);
    const z = new Zombie(this.scene, 'caminhante', p.pos.x - f.x * 2.6, p.pos.z - f.z * 2.6, 4);
    z.mesh.scale.multiplyScalar(1.35);
    this.world.resolve(z.pos, z.radius);
    z.mesh.rotation.y = Math.atan2(p.pos.x - z.pos.x, p.pos.z - z.pos.z);
    this.zombies.push(z);
    const emCena = [rafa, z.mesh, c.mesh];
    // o lado da câmera: o que tem a vista livre do meio da ação (entre o Rafael e o zumbi)
    const meio = new THREE.Vector3(p.pos.x - f.x * 1.1, 1.4, p.pos.z - f.z * 1.1);
    const lado = new THREE.Vector3(f.z, 0, -f.x);
    const de = (s, dist, y, frente = 0) => new THREE.Vector3(meio.x + lado.x * s * dist + f.x * frente, y, meio.z + lado.z * s * dist + f.z * frente);
    const ladoLivre = this._lugarLivre(meio, [de(1, 5.6, 1.7), de(-1, 5.6, 1.7), de(1, 4.2, 1.6), de(-1, 4.2, 1.6), de(1, 5.6, 1.7, 1.5), de(-1, 5.6, 1.7, 1.5), de(1, 5.6, 1.7, -1.5), de(-1, 5.6, 1.7, -1.5)], emCena, true);
    // o lado escolhido vale para o resto da cena (o plano aberto e o Caramelo ficam desse lado: eixo da ação)
    if ((ladoLivre.x - meio.x) * lado.x + (ladoLivre.z - meio.z) * lado.z < 0) lado.negate();
    // o Caramelo fica desse lado, à vista, virado para o zumbi
    c.pos.set(p.pos.x + lado.x * 2.2 + f.x * 0.4, 0, p.pos.z + lado.z * 2.2 + f.z * 0.4);
    this.world.resolve(c.pos, 0.35);
    c.mesh.rotation.y = Math.atan2(z.pos.x - c.pos.x, z.pos.z - c.pos.z);
    // close no focinho: de frente para ele, um pouco de lado, com a ação atrás
    const paraZ = new THREE.Vector3(z.pos.x - c.pos.x, 0, z.pos.z - c.pos.z).normalize();
    const focinho = new THREE.Vector3(c.pos.x, 0.45, c.pos.z);
    const close = this._lugarLivre(focinho, [0.5, -0.5, 0.9, -0.9].map((a) => {
      const v = paraZ.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      return new THREE.Vector3(c.pos.x + v.x * 2.1, 0.6, c.pos.z + v.z * 2.1);
    }), emCena, true);
    const aberto = this._lugarLivre(new THREE.Vector3(meio.x, 0.9, meio.z), [de(1, 7.4, 2.3, 1.2), de(1, 6.2, 2.1, -1), de(1, 7.4, 2.3, -1.2), de(1, 5, 1.9), de(1, 5.6, 2.6, 2.4),
      de(1, 6.5, 3.3), de(1, 6.5, 3.4, 2.2), de(1, 6.5, 3.4, -2.2), de(1, 4.6, 3.0, 1.2)], emCena, true);
    this.state = 'sacrificio';
    this.intro = { t: 0, f, lado, rafa, alvo: z, de: z.pos.clone(), tremor: 0, meio, emCena, lugar: { ladoLivre, close, aberto } };
    this.camIntro = new THREE.PerspectiveCamera(42, this.game.aspect, 0.05, 200);
    this.luzIntro.intensity = 18;
    this.luzIntro.position.set(meio.x + lado.x * 2.5, 2.6, meio.z + lado.z * 2.5);
    this.hud.apresentar('', '', '', { pular: false });
    som.abaixarMusica(-8, 8);
  }

  // Finalização do chefe final (Missao, um aperto de E): cena curta com faixas de cinema.
  //   0 a 2,4 s   câmera baixa girando em volta dele, de joelhos
  //   2,4 s       corte para os olhos do Rafael, mirando a cabeça; aos 2,9 s o golpe final
  //   2,9 a 5,6 s a câmera se afasta e sobe enquanto ele cai
  finalizar(z) {
    const p = this.player;
    this.state = 'finalizacao';
    if (document.pointerLockElement) document.exitPointerLock();
    this.intro = { z, t: 0, giro: Math.atan2(p.pos.x - z.pos.x, p.pos.z - z.pos.z) + 0.9, golpe: false };
    // com falas (o Vilela de joelhos e a resposta do Rafael), a volta e o olhar do Rafael esticam para caber
    const falas = FALAS_FASE[`${z.type}_finalizacao`];
    const it = this.intro;
    it.roteiro = falas ? this.roteiro(falas, 0.4) : [];
    it.t1 = falas ? it.roteiro[0].ate + 0.15 : 2.4;
    it.t2 = falas?.length > 1 ? it.roteiro.at(-1).ate + 0.1 : it.t1 + 0.5;
    it.fim = it.t2 + 2.7;
    this.camIntro = new THREE.PerspectiveCamera(40, this.game.aspect, 0.05, 300);
    const fc = z.def.fases?.[z.faseChefe];
    this.hud.apresentar(fc?.nome ?? z.def.nome, '', 'Finalização', { chefe: true, pular: false });
    som.abaixarMusica(-10, it.fim);
  }

  _atualizarFinalizacao(dt, t) {
    const it = this.intro, z = it.z, p = this.player, cam = this.camIntro;
    it.t += dt;
    z.update(dt, t, p, this.zombies, this.world);
    this.zombies.forEach((o) => { if (o !== z && o.morto) o.update(dt, t, p, this.zombies, this.world); });
    const tam = z.mesh.scale.x;
    const cabeca = new THREE.Vector3(z.pos.x, z.pos.y + 1.15 * tam, z.pos.z);
    if (it.roteiro.length) this._legendar(it);
    if (it.t < it.t1) {
      // de longe o bastante para caber ele inteiro, de joelhos, com o céu atrás
      const a = it.giro + it.t * 0.3, r = 3.1 * tam;
      cam.position.set(z.pos.x + Math.sin(a) * r, 0.5 + 0.45 * tam, z.pos.z + Math.cos(a) * r);
      cam.lookAt(z.pos.x, z.pos.y + 0.85 * tam, z.pos.z);
    } else if (it.t < it.t2) {
      // pelos olhos do Rafael, chegando um pouco mais perto
      const k = (it.t - it.t1) / (it.t2 - it.t1);
      const dx = z.pos.x - p.pos.x, dz = z.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      cam.position.set(p.pos.x + (dx / d) * k * 0.6, 1.65, p.pos.z + (dz / d) * k * 0.6);
      cam.lookAt(cabeca);
    } else {
      if (!it.golpe) {
        it.golpe = true;
        const dx = z.pos.x - p.pos.x, dz = z.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
        this.fx.acertoZumbi(cabeca, true);
        som.acerto({ pos: cabeca, cabeca: true, morte: true, combo: 1 });
        this.rig.tremer(0.35);
        z.rendido = false;
        z.invulneravel = false;
        z.morrer({ x: dx / d, z: dz / d });
        z.abatido = true;
        this.contarAbate(z, true);
        it.de = cam.position.clone();
      }
      // afasta e sobe devagar, olhando o corpo
      const k = Math.min(1, (it.t - it.t2) / 2.7), e = 1 - Math.pow(1 - k, 3);
      const dx = it.de.x - z.pos.x, dz = it.de.z - z.pos.z, d = Math.hypot(dx, dz) || 1;
      cam.position.set(z.pos.x + (dx / d) * (d + e * 3), 1.65 + e * 3.2, z.pos.z + (dz / d) * (d + e * 3));
      cam.lookAt(z.pos.x, 0.6, z.pos.z);
    }
    if (it.t > it.fim) {
      this.hud.fecharApresentacao();
      this.intro = null;
      this.state = 'playing';
      this.missao.chefeFinal.estado = 'fim';
      this.missao.extraiu = true;   // acabou a fase: direto para a tela de resultado (sem esperar o mouse travar)
      this.checkEnd();
    }
  }

  _atualizarSacrificio(dt, t) {
    const it = this.intro, c = this.caramelo, z = it.alvo, r = it.rafa, cam = this.camIntro, f = it.f, L = it.lugar;
    it.t += dt;
    const R = r.position;
    if (!it.caiu) {
      // o zumbi chega por trás e agarra
      const k = Math.min(1, it.t / 0.9), e = k * k * (3 - 2 * k);
      z.pos.x = it.de.x + (R.x - f.x * 0.6 - it.de.x) * e;
      z.pos.z = it.de.z + (R.z - f.z * 0.6 - it.de.z) * e;
      zerarPose(z);
      animateHumanoid(z.mesh, t, it.t < 0.9 ? 1 : 0);
      z.visual?.animar?.(t, z);
      if (it.t > 0.9 && !it.agarrou) {
        it.agarrou = true;
        it.tremor = 0.12;
        r.rotation.x = -0.14;   // puxado para trás
        som.zumbi(z.type, 'grito', z.pos, 1.4);
      }
    }
    if (!it.pulou) {
      if (it.t > 1.3 && !it.rosnou) { it.rosnou = true; som.zumbi(z.type, 'rosnado', z.pos, 1.2); }
      c.latido = it.t > 1.3 ? 0.3 : 0;   // boca aberta, rosnando
      c._pose(t, 0);
      if (it.t > 2.1) { it.pulou = true; c.pular(z.pos); }
    } else c.update(dt, t, { player: this.player, zombies: [], world: this.world });
    if (c.estado === 'morto' && !it.caiu) {
      it.caiu = true;
      it.tCaiu = it.t;
      z.hit(99999, { x: -f.x, z: -f.z }, { forca: 2 });   // cai para trás, longe do Rafael
      this.contarAbate(z, false);
      this.opts.story?.setFlag('caramelo_morto');
      r.rotation.x = 0;
      c.abano = 1.4;   // o rabo mexe uma vez e para
      it.tremor = 0.2;
      // a volta final: a câmera do lado oposto ao Rafael, com o cachorro entre os dois (as pernas dele ficam
      // atrás, nunca na frente), no primeiro desses ângulos com a vista livre; gira de volta para esse eixo
      const base = Math.atan2(c.pos.x - R.x, c.pos.z - R.z);
      const chao = new THREE.Vector3(c.pos.x, 0.3, c.pos.z);
      const ponto = (a) => new THREE.Vector3(c.pos.x + Math.sin(a) * 2.4, 0.9, c.pos.z + Math.cos(a) * 2.4);
      const angs = [0, 0.5, -0.5, 0.9, -0.9].map((d) => base + d);
      const livre = this._lugarLivre(chao, angs.map(ponto), [c.mesh, z.mesh, r], true);
      it.orbita = angs.find((a) => ponto(a).distanceTo(livre) < 0.01) ?? base;
      it.giro = it.orbita > base + 0.01 ? -1 : 1;
    }
    this.zombies.forEach((o) => { if (o.morto) o.update(dt, t, this.player, this.zombies, this.world); });
    if (it.caiu) {
      // o Rafael se vira para ele
      let diff = Math.atan2(c.pos.x - R.x, c.pos.z - R.z) - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * (1 - Math.exp(-3 * dt));
    }
    const m = it.meio;
    if (!it.pulou && it.t < 1.3) {
      // de lado: o Rafael e o zumbi chegando atrás dele, chegando devagar
      const k = 1 - it.t * 0.04;
      cam.position.set(m.x + (L.ladoLivre.x - m.x) * k, L.ladoLivre.y, m.z + (L.ladoLivre.z - m.z) * k);
      cam.lookAt(m.x, 1.45, m.z);
    } else if (!it.pulou) {
      // close no Caramelo, de frente, rosnando
      cam.position.copy(L.close);
      cam.lookAt(c.pos.x, 0.5, c.pos.z);
    } else if (!it.caiu || it.t < it.tCaiu + 0.8) {
      // plano aberto: o salto
      cam.position.copy(L.aberto);
      cam.lookAt(m.x, 0.9, m.z);
    } else {
      // baixa, girando devagar em volta dele; depois sobe
      const u = it.t - it.tCaiu - 0.8;
      const a = it.orbita + u * 0.12 * (it.giro ?? 1);
      cam.position.set(c.pos.x + Math.sin(a) * 2.4, 0.9 + Math.max(0, u - 1.2) * 0.45, c.pos.z + Math.cos(a) * 2.4);
      cam.lookAt(c.pos.x, 0.3, c.pos.z);
      if (u > 1.2 && !it.cartao) { it.cartao = true; this.hud.cartao('Caramelo', 'Ele pulou na frente. Ninguém mandou.', 'Bom garoto'); }
    }
    if (it.tremor > 0) {
      cam.position.x += (Math.random() - 0.5) * it.tremor;
      cam.position.y += (Math.random() - 0.5) * it.tremor;
      it.tremor = Math.max(0, it.tremor - dt * 0.5);
    }
    if (it.caiu && it.t > it.tCaiu + 5) {
      this.hud.fecharApresentacao();
      this.scene.remove(r);
      disposeObject(r);
      this.luzIntro.intensity = 0;
      this.intro = null;
      this.state = 'playing';
    }
  }

  // Som dos zumbis (gemidos, grito ao ver, rosnado antes do golpe, vozes das ações especiais, morte),
  // passos do Rafael, a tensão da música e o coração quando a vida está baixa.
  atualizarSom(dt) {
    const p = this.player;
    som.passos(p, p.pos, p.noChao, this.chao, dt);
    this.desdeTiro += dt;
    let tensao = 0;
    for (const z of this.zombies) {
      const k = z.mesh.scale.x;
      if (z.morto) {
        if (!z._somMorte) { z._somMorte = true; if (!z.explodiu) som.zumbi(z.type, 'morte', z.pos, k); }
        continue;
      }
      const d = Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z);
      if (z.estado !== 'parado') tensao = Math.max(tensao, 1);
      if (z.estado === 'cacando' && d < 18) tensao = 2;
      if (z.def.chefe) tensao = 3;
      if (z._somEstado !== z.estado) {
        if (z.estado === 'cacando' && z._somEstado) som.zumbi(z.type, 'grito', z.pos, k);
        z._somEstado = z.estado;
      }
      if (z._somAcao !== z.acao) {
        z._somAcao = z.acao;
        const a = z.acao;
        if (a === 'cuspindo') som.borbulha(z.pos, z.acaoT);
        else if (a === 'preparando') { som.pisada(z.pos, k); som.zumbi(z.type, 'rosnado', z.pos, k); }
        else if (a === 'investindo') som.zumbi(z.type, 'grito', z.pos, k);
        else if (a === 'chamando') som.zumbi(z.type, 'grito', z.pos, k * 1.2);
        else if (a === 'preparaGiro') som.apito(z.pos);
        else if (a === 'preparaArco' || a === 'preparaOnda') som.zumbi(z.type, 'rosnado', z.pos, k);
      }
      const golpe = z.preparo > 0;
      if (golpe && !z._somGolpe) som.zumbi(z.type, 'rosnado', z.pos, k);
      z._somGolpe = golpe;
      z._somT = (z._somT ?? Math.random() * 4) - dt;
      if (z._somT <= 0 && d < 28) {
        z._somT = z.estado === 'cacando' ? 1.8 + Math.random() * 2.2 : 3.5 + Math.random() * 5;
        if (!z.acao) som.zumbi(z.type, 'gemido', z.pos, k);
      }
    }
    if (this.desdeTiro < 3 && tensao >= 1) tensao = Math.max(tensao, 2);
    som.intensidade(tensao);
    som.vida(p.hp / p.maxHp);
  }

  // bússola: zumbis caçando por perto, o chefe, os últimos que sobraram e o Caramelo para resgatar
  atualizarBussola() {
    const p = this.player;
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const rel = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z; return { angulo: Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy), dist: Math.hypot(dx, dz) }; };
    const marcas = [];
    const vivos = this.vivos;
    const ultimos = this.waves.state === 'active' && vivos.length <= 3;
    const cacando = [];
    for (const z of vivos) {
      const r = rel(z.pos.x, z.pos.z);
      if (z.def.chefe) marcas.push({ ...r, tipo: 'chefe' });
      else if (ultimos) marcas.push({ ...r, tipo: 'ultimo' });
      else if (z.estado === 'cacando' && r.dist < 40) cacando.push({ ...r, tipo: 'zumbi' });
    }
    cacando.sort((a, b) => a.dist - b.dist);
    marcas.push(...cacando.slice(0, 6));
    const c = this.caramelo;
    if (c && c.estado === 'preso') marcas.push({ ...rel(c.pos.x, c.pos.z), tipo: 'amigo' });
    marcas.push(...this.missao.marcas(rel));
    for (const z of vivos) if (z.marcado) marcas.push({ ...rel(z.pos.x, z.pos.z), tipo: 'objetivo' });
    this.hud.bussola((-p.yaw * 180) / Math.PI, marcas);
  }

  seguirSombra() {
    const sol = this.lights.sun, p = this.player.pos;
    const texel = 68 / sol.shadow.mapSize.x;   // anda de texel em texel para a sombra não tremer
    const x = Math.round(p.x / texel) * texel, z = Math.round(p.z / texel) * texel;
    sol.position.set(x - 18, 30, z + 12);
    sol.target.position.set(x, 0, z);
  }

  // mapa grande: quando sobram poucos e ninguém cai há um tempo, eles sentem o cheiro do Rafael e vêm
  chamarUltimos(dt) {
    this.ultimoAbate += dt;
    const vivos = this.vivos;
    if (this.waves.state !== 'active' || vivos.length === 0 || vivos.length > 3 || this.ultimoAbate < 14) return;
    for (const z of vivos) if (z.estado !== 'cacando') z.ouvir(this.player.pos);
    if (!this.avisouUltimos) { this.avisouUltimos = true; this.hud.showBanner('Os últimos estão vindo atrás de você', 1800); }
  }

  levouDano() {
    const p = this.player;
    const o = p.ultimoDano;
    p.ultimoDano = null;
    const dx = o.x - p.pos.x, dz = o.z - p.pos.z;
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const angulo = Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy);   // 0 = na frente, positivo = à direita
    this.hud.dano(angulo);
    som.dano();
    this.rig.tremer(0.25);
    this.fx.parar(0.05);
  }

  updateProjectiles(dt) {
    const alvos = [...this.vivos.map((z) => z.mesh), ...this.world.solidos, ...this.missao.alvosNinhos];
    for (const pr of this.projectiles) {
      if (pr.cravado) continue;   // virote espetado no chão, na parede ou num zumbi
      const hit = pr.update(dt, alvos);
      if (!hit) continue;
      const z = zumbiDe(hit.object);
      if (!z) {
        if (hit.object.userData.ninho) this.missao.ferirNinho(hit.object.userData.ninho, pr.damage * (pr.def?.cabeca ?? 1), hit.point);
        else this.fx.faiscas(hit.point);
        som.cravar(hit.point);
        pr.cravar('parede', hit.point);
        continue;
      }
      if (z.morto) continue;
      this.acertar(z, hit, pr.damage, pr.vel.clone().normalize(), pr.def);
      if (this.player.mods.perfura && pr.atravessados.size === 0) {
        pr.atravessados.add(z);
        pr.damage *= 0.5;
      } else {
        pr.cravar('zumbi', hit.point, z.mesh);
        (z.virotes ??= []).push(pr);
      }
    }
    // no máximo 40 virotes espetados pelo mapa (os mais antigos somem)
    const soltos = this.projectiles.filter((pr) => pr.cravado && pr.cravado !== 'zumbi');
    if (soltos.length > 40) soltos.slice(0, soltos.length - 40).forEach((pr) => { pr.alive = false; });
    this.projectiles = this.projectiles.filter((pr) => (pr.alive ? true : (pr.remove(), false)));
  }

  // Zumbi que vai sumir: os virotes presos nele caem no chão (dá para recolher)
  soltarVirotes(z) {
    for (const pr of z.virotes ?? []) {
      this.scene.attach(pr.mesh);
      pr.mesh.position.set(z.pos.x + (Math.random() - 0.5) * 0.8, 0.03, z.pos.z + (Math.random() - 0.5) * 0.8);
      pr.mesh.rotation.set(-0.5 - Math.random() * 0.4, Math.random() * 6.28, 0, 'YXZ');
      pr.cravado = 'chao';
      pr.life = 40;
    }
    z.virotes = null;
  }

  checkEnd() {
    const sair = () => { if (document.pointerLockElement) document.exitPointerLock(); };
    const recorde = this.opts.story?.recordeDa(this.phase.id) ?? 0;   // o melhor placar desta fase até agora
    if (this.player.hp <= 0 || this.missao.falhou) {
      this.state = 'lost';
      sair();
      som.morteJogador();
      som.stinger('derrota');
      som.intensidade(0);
      som.vida(1);
      this.hud.showResult({
        tipo: 'derrota',
        rotulo: `${this.phase.nome} · ${this.missao.info.nome}`,
        titulo: this.missao.falhou ? 'Missão perdida' : 'Você caiu',
        motivo: this.missao.falhou ?? 'Os infectados pegaram o Rafael antes da extração.',
        stats: [
          { nome: 'Abates', valor: this.kills },
          { nome: 'Tempo', valor: this.time, formato: 'tempo' },
          { nome: 'Pontos', valor: this.score },
          ...(recorde ? [{ nome: 'Recorde', valor: recorde }] : []),
        ],
        botoes: [{ texto: 'Tentar de novo', principal: true, acao: () => this.reiniciar() }],
        dica: '<b>R</b> tenta de novo',
      });
    } else if (this.missao.extraiu) {
      this.state = 'won';
      sair();
      som.stinger('vitoria');
      som.intensidade(0);
      som.vida(1);
      const desempenho = calcularDesempenho({
        abates: Math.min(this.kills, Math.ceil(this.waves.totalEnemies * 0.6)), total: Math.ceil(this.waves.totalEnemies * 0.6),
        vida: this.player.hp, vidaMax: this.player.maxHp,
        tempo: this.time, tempoPar: this.phase.tempoPar,
      });
      const reconq = reconquistaDaFase(this.phase.peso, desempenho);
      const stars = estrelas(desempenho);
      const ganho = recompensa({ abates: this.kills, estrelas: stars });
      this.resultado = { fase: this.phase.id, desempenho, estrelas: stars, reconquista: reconq, recursos: ganho, pontos: this.score, abates: this.kills };
      const novoRecorde = recorde > 0 && this.score > recorde;
      const pecas = this.missao.pecasAchadas.length;
      const acess = this.missao.acessoriosAchados.length;
      this.hud.showResult({
        tipo: 'vitoria',
        rotulo: `Missão cumprida · ${this.missao.info.nome}`,
        titulo: `${this.phase.nome} reconquistada`,
        estrelas: stars,
        reconquista: { ganho: reconq, max: this.phase.peso },
        stats: [
          { nome: 'Abates', valor: this.kills },
          { nome: 'Tempo', valor: this.time, formato: 'tempo' },
          { nome: 'Vida', valor: Math.ceil(this.player.hp) },
          { nome: novoRecorde ? 'Novo recorde' : 'Pontos', valor: this.score, destaque: novoRecorde },
          ...(recorde && !novoRecorde ? [{ nome: 'Recorde', valor: recorde }] : []),
        ],
        ganhos: [
          { nome: 'sucata', valor: ganho.sucata },
          { nome: 'suprimentos', valor: ganho.suprimentos },
          ...(pecas ? [{ nome: pecas > 1 ? 'peças de arma' : 'peça de arma', valor: pecas }] : []),
          ...(acess ? [{ nome: acess > 1 ? 'acessórios' : 'acessório', valor: acess }] : []),
        ],
        botoes: this.opts.onVitoria ? [{ texto: 'Continuar', principal: true, acao: () => this.opts.onVitoria(this.resultado) }] : [],
        dica: this.opts.onVitoria ? '<b>Enter</b> continua' : '',
      });
    }
  }

  // arma que entra na mão (também as montadas no meio da missão): vai para a câmera da arma
  prenderArma(modelo) {
    this.camVista.add(modelo);
  }

  render(renderer) {
    if (this.carregando) { renderer.setRenderTarget(null); renderer.clear(); return; }   // tela escura com o banner da fase
    this.pos ??= new PosProcesso(renderer, this.scene, this.rig.active, { grao: 0, vinheta: 0.45 });
    const cam = this.state === 'painel' ? this.apresentacao.camera : CENAS_DA_FASE.includes(this.state) ? this.camIntro : this.rig.active;
    // a câmera da arma copia a do Rafael (posição, giro, tremida e lente); na cutscene a arma não aparece
    const c = this.rig.camera;
    c.updateMatrixWorld();
    c.matrixWorld.decompose(this.camVista.position, this.camVista.quaternion, this.camVista.scale);
    this.camVista.fov = c.fov;
    this.camVista.aspect = c.aspect;
    this.camVista.updateProjectionMatrix();
    this.vista.visible = cam === this.rig.active;
    this.pos.vista(this.vista, this.camVista);
    this.pos.render(cam);
    som.ouvir(cam);
  }

  resize(aspect) {
    this.pos?.resize();
    this.rig.resize(aspect);
    this.apresentacao?.resize();
  }

  dispose() {
    this.apresentacao?.dispose();
    this._calarFala();
    som.pararAmbiente();
    som.vida(1);
    this.modelosAquecidos?.forEach((z) => z.remove());
    this.world?.solidos.forEach((s) => s.geometry?.dispose());   // sólidos de raycast ficam fora da cena
    this.pos?.dispose();
    this.state = 'fim';
    this.canvas?.removeEventListener('click', this._clique);
    if (document.pointerLockElement) document.exitPointerLock();
    this.hud?.destruir();
    disposeObject(this.scene);
  }
}
