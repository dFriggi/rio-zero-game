// Missão da fase, no estilo "entra, cumpre e sai": cada ida à cidade sorteia um objetivo e termina na extração.
//   resgate   achar o sobrevivente (E para soltar), levar até a extração; se ele morrer, a missão falha
//   amostras  recolher 3 amostras do vírus (segurar E); recolher faz barulho
//   eliminar  derrubar os 3 infectados marcados (mais fortes, com sinal vermelho em cima)
//   radio     ligar 2 rádios da Defesa Civil e ficar perto até terminar a transmissão (chama a horda)
// Ninhos: colmeias de casulos espalhadas pelo mapa (ver _ninho). Barulho perto (tiro sem silêncio, correr) enche o alerta do ninho;
// cheio, ele estoura e solta uma horda que já vem caçando. Dá para destruir o ninho atirando nele (melhor de longe
// e com a besta, que quase não faz barulho). Feito o objetivo, a extração acende: chegar lá e segurar 3 s.
// Secundária (opcional): caixas com peças da arma que está mais perto de ficar pronta. Fora da missão, uma ou
// duas bolsas com acessórios (mira, silenciador...) ficam jogadas pelo mapa, para quem explorar.
// A ArenaScene cria Missao(arena, tipo), chama update(dt, t, input), barulho(pos, raio) a cada tiro e
// ferirNinho(n, dano) quando um tiro pega num ninho (mesh com userData.ninho).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Zombie } from '../entities/Zombie.js';
import { createHumanoid, animateHumanoid } from '../entities/Humanoid.js';
import { som } from '../core/Som.js';
import { Arma } from '../entities/Arma.js';
import { ARMAS, PECAS } from '../data/armas.js';
import { ACESSORIOS } from '../data/acessorios.js';

export const MISSOES = {
  resgate: { nome: 'Resgate', titulo: 'Resgatar o sobrevivente', texto: 'Um morador mandou sinal de rádio. Ache, solte e traga ele vivo até a extração.' },
  amostras: { nome: 'Amostras', titulo: 'Recolher 3 amostras', texto: 'A Helena precisa de amostras do vírus para a vacina. Estão nos corpos marcados.' },
  eliminar: { nome: 'Caça', titulo: 'Derrubar os 3 marcados', texto: 'Três infectados mais fortes lideram o bairro. Sem eles, a horda se espalha.' },
  radio: { nome: 'Rádio', titulo: 'Ligar os 2 rádios da Defesa Civil', texto: 'Ligue os rádios e fique perto até a mensagem sair. O barulho vai chamar tudo.' },
};
export const sortearMissao = () => { const l = Object.keys(MISSOES); return l[Math.floor(Math.random() * l.length)]; };

// Ninhos: a horda de um ninho só sai se o mapa tiver espaço (TETO_VIVOS) e se nenhum outro ninho estourou há pouco
// (FOLGA_ESTOUROS). Sem isso, num mapa aberto como o Maracanã um tiro acordava dois ou três ninhos de uma vez.
const TETO_VIVOS = 22;
const FOLGA_ESTOUROS = 20;
const ESPERA_NINHO = 40;   // depois de estourar, o ninho fica surdo por esse tempo

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
// mancha da infecção no chão: roxo escuro no meio sumindo para fora, com veias finas saindo em raio
function manchaDaInfeccao() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(30,8,14,0.95)');
  grad.addColorStop(0.55, 'rgba(40,10,18,0.7)');
  grad.addColorStop(1, 'rgba(40,10,18,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(120,30,30,0.55)';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.lineWidth = 1 + (i % 3);
    g.beginPath();
    g.moveTo(128, 128);
    for (let k = 1; k <= 6; k++) g.lineTo(128 + Math.cos(a + Math.sin(k + i) * 0.25) * k * 19, 128 + Math.sin(a + Math.sin(k + i) * 0.25) * k * 19);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// esporo redondo e macio (o ponto padrão é um quadrado)
function pontoRedondo() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
const COR_CALMA = new THREE.Color(0xff6a30), COR_PERIGO = new THREE.Color(0xff1a10);
const GEO_CASULO = {
  casca: new THREE.SphereGeometry(1, 14, 10),
  calice: new THREE.CylinderGeometry(0.16, 0.3, 0.2, 9),
  corpo: new THREE.CapsuleGeometry(0.11, 0.16, 3, 7),
  cabeca: new THREE.SphereGeometry(0.085, 8, 6),
  mancha: new THREE.CircleGeometry(3.4, 40),
};

const M = {
  // ninho (colmeia de casulos): massa escura, veias acesas, casca translúcida, vulto lá dentro, mancha e esporos
  massa: std(0x4a262e, { roughness: 0.45, emissive: 0x1a0408, emissiveIntensity: 1 }),
  veia: new THREE.MeshStandardMaterial({ color: 0x3a1214, emissive: 0xff4a20, emissiveIntensity: 0.18, roughness: 0.4 }),
  casulo: new THREE.MeshStandardMaterial({ color: 0xc8845c, emissive: 0xff6a30, emissiveIntensity: 0.18, roughness: 0.2, transparent: true, opacity: 0.55, depthWrite: false }),
  vulto: new THREE.MeshBasicMaterial({ color: 0x120607 }),
  mancha: new THREE.MeshBasicMaterial({ map: manchaDaInfeccao(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  esporo: new THREE.PointsMaterial({ color: 0xffb070, size: 0.09, map: pontoRedondo(), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }),
  amostra: new THREE.MeshStandardMaterial({ color: 0x9aff6a, emissive: 0x6aff2a, emissiveIntensity: 1.8, roughness: 0.2 }),
  metal: std(0x3a3f46, { metalness: 0.5, roughness: 0.5 }),
  tela: new THREE.MeshStandardMaterial({ color: 0x0a1a10, emissive: 0x3aff8a, emissiveIntensity: 1.2 }),
  raio: new THREE.MeshBasicMaterial({ color: 0xb7ff3b, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  marca: new THREE.MeshBasicMaterial({ color: 0xff3030 }),
  achado: new THREE.MeshBasicMaterial({ color: 0x9adfff }),
};

export class Missao {
  constructor(arena, tipo) {
    this.a = arena;
    this.tipo = MISSOES[tipo] ? tipo : sortearMissao();
    this.info = MISSOES[this.tipo];
    this.feito = false;       // objetivo cumprido: extração aberta
    this.extraiu = false;
    this.falhou = null;       // texto do motivo, se falhar
    this.itens = [];          // pontos do objetivo: { pos, mesh, feito, progresso }
    this.ninhos = [];
    this.segurar = 0;
    const p = arena.player.pos;
    // pontos do mapa longe do começo, embaralhados
    // nem ninho nem objetivo em cima do Caramelo amarrado (Santa Teresa): a cena do resgate precisa da sala livre
    const cao = arena.caramelo?.estado === 'preso' ? arena.caramelo.pos : null;
    this.pontos = [...(arena.world.pontos ?? [])].filter((q) => Math.hypot(q.x - p.x, q.z - p.z) > 18 && (!cao || Math.hypot(q.x - cao.x, q.z - cao.z) > 8)).sort(() => Math.random() - 0.5);
    this.tipoZumbi = Object.keys(arena.phase.waves[0]).find((t) => !arena.ehChefe(t)) ?? 'caminhante';
    const n = arena.phase.ninhos ?? (arena.phase.id === 1 ? 3 : 4);
    this.folgaEstouro = 0;
    for (let i = 0; i < n; i++) this._ninho(this._ponto());
    this['_montar_' + this.tipo]();
    this.pecasAchadas = [];        // para a tela de resultado
    this.acessoriosAchados = [];
    this._montarSecundaria();
    this._espalharAcessorios();
  }

  // --- missão secundária: peças de uma arma ------------------------------------------------------
  // A arma da vez é a que está mais perto de ficar pronta. Uma ou duas caixas trancadas com peças dela ficam no
  // mapa (marca clara na bússola); segurar E abre, faz barulho e dá uma peça. É opcional: a extração não espera.
  _montarSecundaria() {
    const st = this.a.opts.story;
    const tem = new Set([...(st?.arsenal() ?? []), ...this.a.player.armas.map((x) => x.id)]);
    const prog = (id) => (st?.pecas[id] ?? 0) / PECAS[id];
    const l = Object.keys(PECAS).filter((id) => !tem.has(id) && prog(id) < 1).sort((x, y) => prog(y) - prog(x) + (Math.random() - 0.5) * 0.3);
    const arma = l[0];
    if (!arma) return;
    const faltam = PECAS[arma] - (st?.pecas[arma] ?? 0);
    this.secundaria = { arma, nome: ARMAS[arma].nome, caixas: [], abertas: 0, feita: false };
    for (let i = 0; i < Math.min(2, faltam); i++) this.secundaria.caixas.push(this._caixaDePecas(this._ponto()));
  }

  _caixaDePecas(pos) {
    const g = new THREE.Group();
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 0.55), std(0x2a3a2a, { metalness: 0.3 }));
    corpo.position.y = 0.23;
    const faixa = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.57), new THREE.MeshBasicMaterial({ color: 0xe8e0c8 }));
    faixa.position.y = 0.34;
    const trava = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.04), std(0x9a9a92, { metalness: 0.7, roughness: 0.3 }));
    trava.position.set(0, 0.26, 0.3);
    g.add(corpo, faixa, trava);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.position.copy(pos);
    g.rotation.y = Math.random() * 6.28;
    this.a.scene.add(g);
    return { pos, mesh: g, progresso: 0, aberta: false };
  }

  _abrirCaixaDePecas(cx) {
    const a = this.a, sec = this.secundaria;
    cx.aberta = true;
    a.scene.remove(cx.mesh);
    this.barulho(cx.pos, 18);
    a.sentidos.alertar(cx.pos, 12);
    sec.abertas++;
    const st = a.opts.story;
    const r = st ? st.ganharPeca(sec.arma) : { n: PECAS[sec.arma], total: PECAS[sec.arma], montou: true };
    this.pecasAchadas.push(sec.arma);
    som.ui('habilidade');
    if (!r.montou) { a.hud.coleta(`Peça da ${sec.nome} ${r.n}/${r.total}`); if (sec.abertas >= sec.caixas.length) sec.feita = true; return; }
    // completou: o Zeca monta pelo rádio e a arma entra na mão agora (e fica no arsenal da base)
    sec.feita = true;
    const p = a.player;
    const arma = new Arma(sec.arma, st?.montagemDe(sec.arma));
    p.armas.push(arma);
    a.prenderArma(arma.modelo);
    p.trocarArma(p.armas.length - 1);
    a.hud.showBanner(`${sec.nome} montada`, 2600, 'O Zeca montou pelo rádio: já está na sua mão');
  }

  // --- acessórios jogados pelo mapa (não são missão) ------------------------------------------------
  // Uma bolsa com um brilho fraco onde der: chegar perto e apertar E pega. Só aparecem os que o Rafael não tem.
  _espalharAcessorios() {
    const st = this.a.opts.story;
    const faltam = Object.keys(ACESSORIOS).filter((id) => !st?.acessorios.has(id)).sort(() => Math.random() - 0.5);
    this.achados = faltam.slice(0, 2).map((id) => {
      const pos = this._ponto();
      const g = new THREE.Group();
      const bolsa = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.28), std(0x3a4230, { roughness: 1 }));
      bolsa.position.y = 0.1;
      const tampa = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.04, 0.2), std(0x2e3426, { roughness: 1 }));
      tampa.position.set(0, 0.21, -0.03);
      const fecho = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.02), std(0x111111));
      fecho.position.set(0, 0.16, 0.145);
      const brilho = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M.achado);
      brilho.position.set(0.12, 0.24, 0.05);
      g.add(bolsa, tampa, fecho, brilho);
      g.traverse((o) => { if (o.isMesh && o !== brilho) o.castShadow = true; });
      g.position.copy(pos);
      g.rotation.y = Math.random() * 6.28;
      this.a.scene.add(g);
      return { id, pos, mesh: g, brilho, pego: false };
    });
  }

  _pegarAcessorio(ac) {
    const a = this.a;
    ac.pego = true;
    a.scene.remove(ac.mesh);
    som.ui('pegar');
    const st = a.opts.story;
    const r = st?.ganharAcessorio(ac.id);
    this.acessoriosAchados.push(ac.id);
    const nome = ACESSORIOS[ac.id].nome;
    // entrou numa arma que está na mão: troca o modelo agora, para ver o acessório
    const i = r?.arma ? a.player.armas.findIndex((x) => x.id === r.arma) : -1;
    if (i >= 0) {
      const p = a.player, velha = p.armas[i];
      velha.modelo.removeFromParent();
      const nova = new Arma(velha.id, st.montagemDe(velha.id));
      nova.municao = Math.min(nova.def.pente, velha.municao);
      a.prenderArma(nova.modelo);
      p.armas[i] = nova;
      if (p.slot === i) nova.sacar();
      a.hud.showBanner(`${nome} encontrado`, 2400, `Já encaixado na ${ARMAS[velha.id].nome.toLowerCase()}`);
    } else a.hud.showBanner(`${nome} encontrado`, 2400, 'Equipe numa arma no portão da base');
  }

  _ponto() {
    // o sorteio em volta do ponto não pode jogar a peça num canto fechado (atrás de balcão, entre muro e caixa):
    // tenta o ponto mexido, depois o ponto exato, depois o próximo da lista
    const chega = this.a.world.alcanca ?? (() => true);
    const v = new THREE.Vector3();
    for (let tent = 0; tent < 6; tent++) {
      const q = this.pontos.shift() ?? { x: (Math.random() - 0.5) * 60, z: (Math.random() - 0.5) * 60 };
      v.set(q.x + (Math.random() - 0.5) * 2, 0, q.z + (Math.random() - 0.5) * 2);
      this.a.world.resolve(v, 0.8);
      if (chega(v)) return v;
      v.set(q.x, 0, q.z);
      this.a.world.resolve(v, 0.8);
      if (chega(v)) return v;
    }
    return v;
  }

  // --- ninhos ---------------------------------------------------------------------------------------
  // Colmeia de casulos: um monte de massa orgânica escura, meio enterrado e diferente em cada ninho; veias acesas
  // que descem por ele e seguem como raízes pelo chão; casulos translúcidos acesos por dentro, cada um com a sombra
  // de um zumbi encolhido; a mancha da infecção no chão e esporos subindo. Sem sangue. Com o alerta, os casulos
  // incham e brilham mais, e tudo pulsa mais rápido (animar, chamado no update). Sem luz de verdade: o brilho é do
  // material (vários ninhos com luz pesariam o mapa inteiro).
  _ninho(pos) {
    const g = new THREE.Group();
    const r = (() => { let s = Math.floor(Math.abs(pos.x * 7919 + pos.z * 104729)) % 2147483646 + 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    const E = { x: 1.5, y: 0.62, z: 1.3 };   // escala do monte
    // relevo do monte: ondas sobre a direção, iguais nas emendas da geometria
    const ondas = Array.from({ length: 5 }, () => ({ d: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), k: 2 + r() * 4, f: r() * 6.28, a: 0.05 + r() * 0.08 }));
    const relevo = (d) => 1 + ondas.reduce((s, o) => s + Math.sin(d.dot(o.d) * o.k + o.f) * o.a, 0);
    const naSuperficie = (d, folga = 0) => { const k = relevo(d) + folga; return new THREE.Vector3(d.x * k * E.x, d.y * k * E.y + 0.12, d.z * k * E.z); };

    let geo = new THREE.IcosahedronGeometry(1, 3);
    geo.deleteAttribute('normal');
    geo.deleteAttribute('uv');
    geo = mergeVertices(geo);
    const pp = geo.attributes.position, d = new THREE.Vector3();
    for (let i = 0; i < pp.count; i++) { d.fromBufferAttribute(pp, i).normalize(); const v = naSuperficie(d); pp.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    const monte = new THREE.Mesh(geo, M.massa);
    monte.castShadow = monte.receiveShadow = true;
    g.add(monte);

    // veias: do alto do monte descendo pela superfície e seguindo como raiz pelo chão, cada uma com o seu rumo
    const veia = M.veia.clone();
    const nVeias = 7;
    for (let i = 0; i < nVeias; i++) {
      const az = (i / nVeias) * 6.28 + r() * 0.5;
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const el = 1.25 - (k / 8) * 1.3;   // do alto até a base
        const a = az + Math.sin(k * 0.9 + i) * 0.12;
        pts.push(naSuperficie(new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), 0.012));
      }
      const base = pts[pts.length - 1], comp = 1.4 + r() * 1.8;
      for (let k = 1; k <= 5; k++) {
        const a = az + Math.sin(k * 1.3 + i * 2) * 0.25;
        const rr = Math.hypot(base.x, base.z) + (k / 5) * comp;
        pts.push(new THREE.Vector3(Math.cos(a) * rr, 0.04, Math.sin(a) * rr));
      }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.02 + r() * 0.018, 5), veia));
    }

    // casulos: em cima e em volta do monte, apontando para fora, cada um com a sombra de um zumbi encolhido
    const casca = M.casulo.clone();
    const bolhas = [];
    const nCasulos = 6 + Math.floor(r() * 3);
    for (let i = 0; i < nCasulos; i++) {
      const noChao = i >= nCasulos - 2;
      const az = r() * 6.28, el = noChao ? 0 : 0.35 + r() * 0.9;
      const dir = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
      const pos0 = noChao ? new THREE.Vector3(Math.cos(az) * (E.x + 0.35), 0, Math.sin(az) * (E.z + 0.35)) : naSuperficie(dir, -0.05);
      const tam = 0.75 + r() * 0.35;
      const c = new THREE.Group();
      c.position.copy(pos0);
      const rumo = noChao ? new THREE.Vector3(Math.cos(az) * 0.25, 1, Math.sin(az) * 0.25) : new THREE.Vector3(dir.x * 0.5, 1, dir.z * 0.5);   // de pé, um pouco para fora
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rumo.normalize());
      const pele = new THREE.Mesh(GEO_CASULO.casca, casca);
      pele.scale.set(0.3 * tam, 0.6 * tam, 0.3 * tam);
      pele.position.y = 0.5 * tam;
      const calice = new THREE.Mesh(GEO_CASULO.calice, M.massa);
      calice.scale.setScalar(tam);
      calice.castShadow = true;
      // a sombra encolhida lá dentro: corpo dobrado e cabeça baixa
      const vulto = new THREE.Group();
      const corpo = new THREE.Mesh(GEO_CASULO.corpo, M.vulto);
      corpo.rotation.z = 0.5;
      const cabeca = new THREE.Mesh(GEO_CASULO.cabeca, M.vulto);
      cabeca.position.set(0.07, 0.14, 0.02);
      vulto.add(corpo, cabeca);
      vulto.scale.setScalar(tam);
      vulto.position.y = 0.48 * tam;
      vulto.rotation.y = r() * 6.28;
      c.add(calice, vulto, pele);
      g.add(c);
      bolhas.push(c);
    }

    // a mancha da infecção no chão
    const mancha = new THREE.Mesh(GEO_CASULO.mancha, M.mancha);
    mancha.rotation.x = -Math.PI / 2;
    mancha.rotation.z = r() * 6.28;
    mancha.position.y = 0.03;
    mancha.raycast = () => {};
    g.add(mancha);

    // esporos subindo devagar
    const N = 26, esp = new Float32Array(N * 3), vel = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const a = r() * 6.28, rr = 0.4 + r() * 2.2;
      esp.set([Math.cos(a) * rr, r() * 3, Math.sin(a) * rr], i * 3);
      vel[i] = 0.15 + r() * 0.35;
    }
    const geoEsp = new THREE.BufferGeometry();
    geoEsp.setAttribute('position', new THREE.BufferAttribute(esp, 3));
    const esporos = new THREE.Points(geoEsp, M.esporo);
    esporos.raycast = () => {};
    g.add(esporos);

    g.position.copy(pos);
    g.rotation.y = r() * 6.28;
    this.a.scene.add(g);
    const n = {
      g, pos, bolhas, hp: 160, alerta: 0, espera: 0, vivo: true,
      // brilho dos casulos e das veias com o alerta (0..1) e a batida; os esporos sobem e voltam para baixo
      animar(t, dt, alerta) {
        const batida = Math.max(0, Math.sin(t * (2 + alerta * 4)));
        casca.emissive.copy(COR_CALMA).lerp(COR_PERIGO, alerta);   // de laranja calmo a vermelho de perigo
        casca.emissiveIntensity = 0.18 + alerta * 1.2 + batida * (0.1 + alerta * 0.5);   // fraco em paz: o brilho da fase estoura fácil
        veia.emissiveIntensity = 0.18 + alerta * 1.3 + batida * (0.15 + alerta * 0.5);   // apagadas em paz, acendem com o alerta
        for (let i = 0; i < N; i++) {
          esp[i * 3 + 1] += vel[i] * dt * (1 + alerta * 2);
          if (esp[i * 3 + 1] > 3.2) esp[i * 3 + 1] = 0.1;
        }
        geoEsp.attributes.position.needsUpdate = true;
      },
    };
    g.traverse((o) => { if (o.isMesh) o.userData.ninho = n; });
    g.updateMatrixWorld(true);
    this.ninhos.push(n);
  }

  get alvosNinhos() {
    return this.ninhos.filter((n) => n.vivo).map((n) => n.g);
  }

  // tiro, passo de corrida ou amostra recolhida em pos: quanto mais perto e mais alto, mais o ninho acorda
  barulho(pos, raio) {
    for (const n of this.ninhos) {
      if (!n.vivo || n.espera > 0) continue;
      const d = Math.hypot(n.pos.x - pos.x, n.pos.z - pos.z);
      const alcance = raio * 1.2;
      if (d < alcance) n.alerta += 12 + 40 * (1 - d / alcance);
    }
  }

  ferirNinho(n, dano, ponto) {
    if (!n.vivo) return;
    n.hp -= dano;
    n.alerta += 8;   // ferido, ele se agita
    this.a.fx.acertoZumbi(ponto, false);
    if (n.hp > 0) return;
    n.vivo = false;
    this.a.fx.queda(n.pos);
    this.a.fx.queda(n.pos);
    som.explosao(n.pos, 2.5);
    this.a.score += 60;
    this.a.hud.abate({ nome: 'Ninho', pontos: 60 });
    this.a.scene.remove(n.g);
    // os dois primeiros ninhos derrubados valem uma habilidade (o que antes vinha no fim da onda)
    this.ninhosDerrubados = (this.ninhosDerrubados ?? 0) + 1;
    if (this.ninhosDerrubados <= 2) this.a.escolherHabilidade();
  }

  _estourar(n) {
    const a = this.a;
    const livre = TETO_VIVOS - a.vivos.length;
    // mapa cheio ou outro ninho acabou de estourar: este segura (fica inchado, mas não solta ninguém ainda)
    if (this.folgaEstouro > 0 || livre < 2) { n.alerta = 85; return; }
    n.alerta = 0;
    n.espera = ESPERA_NINHO;
    this.folgaEstouro = FOLGA_ESTOUROS;
    const tipos = Object.keys(a.phase.waves[Math.max(0, a.waves.index)] ?? a.phase.waves[0]).filter((t) => !a.ehChefe(t));
    const qtd = Math.min(livre, a.phase.horda ?? (a.phase.id === 1 ? 4 : 5 + Math.floor(a.phase.id / 2)));
    for (let i = 0; i < qtd; i++) {
      const tipo = tipos[i % tipos.length] ?? 'caminhante';
      const ang = (i / qtd) * 6.28;
      const z = new Zombie(a.scene, tipo, n.pos.x + Math.cos(ang) * 1.8, n.pos.z + Math.sin(ang) * 1.8, 1 + 0.15 * Math.max(0, a.waves.index));
      a.world.resolve(z.pos, z.radius);
      z.cacar();
      z.speed *= 1.2;
      a.zombies.push(z);
    }
    som.susto(n.pos);
    som.zumbi(tipos[0] ?? 'caminhante', 'grito', n.pos, 1.3);
    a.rig.tremer(0.08);
    a.hud.showBanner('Um ninho acordou', 1800, 'A horda está vindo');
  }

  // --- objetivos ------------------------------------------------------------------------------------
  _montar_resgate() {
    const pos = this._ponto();
    const vip = createHumanoid({ skin: 0xc68642, shirt: 0xd8c8a0, pants: 0x3a3a3a, hair: 0x1a1a1a });
    vip.position.copy(pos);
    this.a.scene.add(vip);
    this.vip = { mesh: vip, pos: vip.position, hp: 100, estado: 'preso' };
    this.itens.push({ pos: vip.position, tipo: 'vip' });
  }

  _montar_amostras() {
    for (let i = 0; i < 3; i++) {
      const pos = this._ponto();
      const g = new THREE.Group();
      const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.35), M.metal);
      caixa.position.y = 0.15;
      const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 10), M.amostra);
      tubo.position.y = 0.48;
      g.add(caixa, tubo);
      g.position.copy(pos);
      this.a.scene.add(g);
      this.itens.push({ pos, mesh: g, tubo, tipo: 'amostra', feito: false, progresso: 0 });
    }
  }

  _montar_eliminar() {
    const a = this.a;
    for (let i = 0; i < 3; i++) {
      const pos = this._ponto();
      const z = new Zombie(a.scene, this.tipoZumbi, pos.x, pos.z, 3.5);
      z.mesh.scale.multiplyScalar(1.15);
      z.marcado = true;
      const sinal = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 4), M.marca);
      sinal.rotation.x = Math.PI;
      sinal.position.y = 2.55;
      z.mesh.add(sinal);
      a.zombies.push(z);
      this.itens.push({ pos: z.pos, zumbi: z, tipo: 'marcado', feito: false });
    }
  }

  _montar_radio() {
    for (let i = 0; i < 2; i++) {
      const pos = this._ponto();
      const g = new THREE.Group();
      const corpo = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.45), M.metal);
      corpo.position.y = 0.75;
      const tela = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.02), M.tela);
      tela.position.set(-0.1, 0.8, 0.235);
      const antena = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 4), M.metal);
      antena.position.set(0.3, 1.7, 0);
      const pe = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.48, 0.5), M.metal);
      pe.position.y = 0.24;
      g.add(corpo, tela, antena, pe);
      g.position.copy(pos);
      this.a.scene.add(g);
      this.itens.push({ pos, mesh: g, tipo: 'radio', feito: false, ligado: false, progresso: 0 });
    }
  }

  _abrirExtracao() {
    if (this.a.phase.chefeFinal && !this.chefeFinal) { this._chamarChefeFinal(); return; }
    this.feito = true;
    const p = this.a.player.pos;
    const cands = [...(this.a.world.pontos ?? [])].map((q) => ({ q, d: Math.hypot(q.x - p.x, q.z - p.z) })).filter((c) => c.d > 22 && c.d < 45);
    const q = cands[Math.floor(Math.random() * cands.length)]?.q ?? { x: -p.x * 0.8, z: -p.z * 0.8 };
    this.extracao = new THREE.Vector3(q.x, 0, q.z);
    this.a.world.resolve(this.extracao, 1.5);
    const raio = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 40, 20, 1, true), M.raio);
    raio.position.set(this.extracao.x, 20, this.extracao.z);
    const anel = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.7, 32), new THREE.MeshBasicMaterial({ color: 0xb7ff3b, side: THREE.DoubleSide }));
    anel.rotation.x = -Math.PI / 2;
    anel.position.set(this.extracao.x, 0.05, this.extracao.z);
    this.a.scene.add(raio, anel);
    this.marcaExtracao = [raio, anel];
    som.stinger('ondaLimpa');
    this.a.hud.showBanner('Objetivo cumprido', 2600, 'Vá para a extração (marca verde)');
  }

  // --- luta final (fase com chefeFinal: o Cristo) ------------------------------------------------------
  // Objetivo cumprido: em vez da extração, o Vilela aparece num ponto aberto, longe do Rafael. Ao chegar perto
  // (ou se ele vier), a apresentação do chefe toca e os ninhos somem. Derrubado, ele cai de joelhos, quem ele
  // chamou cai junto, e o Rafael chega perto e aperta E: a cena da finalização (ArenaScene.finalizar) toca,
  // e depois disso a fase termina (e vem o final da história).
  _chamarChefeFinal() {
    this.feito = true;
    const a = this.a, p = a.player.pos;
    const cands = [...(a.world.pontos ?? [])].filter((q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d > 24 && d < 46; });
    cands.sort((u, v) => Math.hypot(u.x, u.z) - Math.hypot(v.x, v.z));   // o mais aberto: perto do meio do mapa
    const q = cands[0] ?? { x: -p.x * 0.6, z: -p.z * 0.6 };
    const z = a.spawnZombie(a.phase.chefeFinal, Math.max(0, a.waves.index), false, { pos: q, esperar: true });
    z.mesh.rotation.y = Math.atan2(p.x - z.pos.x, p.z - z.pos.z);
    z.aguardando = true;   // fica no lugar até o Rafael chegar perto
    this.chefeFinal = { z, estado: 'esperando' };
    som.stinger('novo');
    a.hud.showBanner(`${z.def.nome} apareceu`, 3200, 'Vá atrás dele: a marca vermelha na bússola');
  }

  // devolve [aviso, progresso] quando a luta final quer o aviso da tela, ou null
  _lutaFinal(dt, input, dist) {
    const f = this.chefeFinal, z = f.z, a = this.a, p = a.player;
    const d = dist(z.pos);
    if (f.estado === 'esperando') {
      if (d < 18 || z.hp < z.hpMax) {   // chegou perto ou atirou de longe
        f.estado = 'luta';
        z.aguardando = false;
        for (const n of this.ninhos) if (n.vivo) { n.vivo = false; a.fx.queda(n.pos); a.scene.remove(n.g); }   // só ele agora
        z.cacar();
        a.apresentar(z, 'chefe');
      }
      return null;
    }
    if (f.estado === 'luta') {
      if (!z.rendido) return null;
      f.estado = 'caido';
      a.pressao.pausada = true;
      for (const o of a.vivos) if (o !== z) { o.abatido = true; o.morrer(null); }   // quem ele chamou cai junto
      a.rig.tremer(0.25);
      som.stinger('ondaLimpa');
      a.hud.showBanner(`${z.def.nome} caiu`, 2600, 'Chegue perto e finalize');
      return null;
    }
    const tam = z.mesh.scale.x;   // na última fase ele tem mais que o dobro do tamanho
    if (f.estado === 'caido') {
      if (d >= 2.6 + 1.3 * tam) return null;
      if (input.wasPressed('KeyE')) { f.estado = 'cena'; a.finalizar(z); }   // a ArenaScene toca a cena, marca 'fim' e já vai para o resultado
      return [`Finalizar o ${z.def.nome.replace('Dr. Augusto ', '')}`, null];
    }
    return null;
  }

  // --- laço -----------------------------------------------------------------------------------------
  update(dt, t, input) {
    const a = this.a, p = a.player;
    const dist = (v) => Math.hypot(v.x - p.pos.x, v.z - p.pos.z);
    let aviso = null, progresso = null;   // progresso: a barra de segurar o E embaixo do aviso

    // ninhos: pulsam, o alerta cai devagar, correr perto acorda
    const vel = Math.hypot(p.vel.x, p.vel.z);
    this.folgaEstouro = Math.max(0, this.folgaEstouro - dt);
    let perto = null;
    for (const n of this.ninhos) {
      if (!n.vivo) continue;
      n.espera = Math.max(0, n.espera - dt);
      const d = dist(n.pos);
      if (vel > 6 && d < 10 && !p.agachado) n.alerta += 9 * dt;
      n.alerta = Math.max(0, n.alerta - 3 * dt);
      const k = 1 + Math.sin(t * (2 + n.alerta / 25)) * (0.06 + n.alerta / 900);
      n.bolhas.forEach((b, i) => b.scale.setScalar(k + n.alerta / 400 + Math.sin(t * 3 + i) * 0.05));   // incham com o alerta
      n.animar?.(t, dt, n.alerta / 100);
      if (n.alerta >= 100) this._estourar(n);
      if (d < 15 && (!perto || d < perto.d)) perto = { n, d };
    }
    a.hud.ninho(perto ? perto.n.alerta / 100 : null);

    if (this.tipo === 'resgate' && this.vip) {
      const v = this.vip;
      if (v.estado === 'preso') {
        if (dist(v.pos) < 2.2) { aviso = 'Soltar o sobrevivente'; if (input.wasPressed('KeyE')) { v.estado = 'seguindo'; a.hud.showBanner('Ele vai com você', 1600, 'Leve até a extração'); this._abrirExtracao(); } }
        animateHumanoid(v.mesh, t, 0);
      } else if (v.estado === 'seguindo') {
        const dx = p.pos.x - v.pos.x, dz = p.pos.z - v.pos.z, d = Math.hypot(dx, dz);
        let mov = 0;
        if (d > 2.2) { const s = Math.min(6.5, d * 2) * dt; v.pos.x += (dx / d) * s; v.pos.z += (dz / d) * s; mov = 1; }
        a.world.resolve(v.pos, 0.4);
        v.mesh.rotation.y = Math.atan2(dx, dz);
        animateHumanoid(v.mesh, t, mov);
        for (const z of a.vivos) if (Math.hypot(z.pos.x - v.pos.x, z.pos.z - v.pos.z) < 1.4) v.hp -= 9 * dt;
        if (v.hp <= 0) { this.falhou = 'O sobrevivente não resistiu'; v.estado = 'morto'; v.mesh.rotation.x = -1.4; }
      }
    }

    // secundária: caixas de peças
    for (const cx of this.secundaria?.caixas ?? []) {
      if (cx.aberta || dist(cx.pos) >= 2) continue;
      aviso = `Segure para abrir a caixa de peças (${this.secundaria.nome})`;
      cx.progresso = input.isDown('KeyE') ? cx.progresso + dt / 1.6 : Math.max(0, cx.progresso - dt);
      progresso = cx.progresso;
      if (cx.progresso >= 1) this._abrirCaixaDePecas(cx);
    }
    // acessórios: brilho piscando de leve; perto, E pega
    for (const ac of this.achados) {
      if (ac.pego) continue;
      ac.brilho.scale.setScalar(0.8 + Math.sin(t * 4 + ac.pos.x) * 0.3);
      if (dist(ac.pos) < 1.8) { aviso = `Pegar ${ACESSORIOS[ac.id].nome.toLowerCase()}`; if (input.wasPressed('KeyE')) this._pegarAcessorio(ac); }
    }

    for (const it of this.itens) {
      if (it.feito) continue;
      if (it.tipo === 'amostra') {
        it.tubo.rotation.y += dt * 2;
        if (dist(it.pos) < 2) {
          aviso = 'Segure para recolher a amostra';
          it.progresso = input.isDown('KeyE') ? it.progresso + dt / 1.3 : Math.max(0, it.progresso - dt);
          progresso = it.progresso;
          if (it.progresso >= 1) { it.feito = true; a.scene.remove(it.mesh); som.ui('pegar'); a.hud.coleta('Amostra recolhida'); this.barulho(it.pos, 22); a.sentidos.alertar(it.pos, 16); }
        }
      } else if (it.tipo === 'marcado') {
        if (it.zumbi.morto) { it.feito = true; a.hud.coleta('Marcado derrubado'); }
      } else if (it.tipo === 'radio') {
        const d = dist(it.pos);
        if (!it.ligado && d < 2.2) {
          aviso = 'Ligar o rádio';
          if (input.wasPressed('KeyE')) { it.ligado = true; som.apito(it.pos); this.barulho(it.pos, 40); a.sentidos.alertar(it.pos, 30); }
        }
        if (it.ligado) {
          if (d < 6) it.progresso += dt / 16;
          if (d < 12) { aviso = `Transmitindo ${Math.round(it.progresso * 100)}%${d >= 6 ? '  ·  fique perto do rádio' : ''}`; progresso = it.progresso; }
          if (it.progresso >= 1) { it.feito = true; som.ui('confirmar'); a.hud.coleta('Mensagem enviada'); }
        }
      }
    }
    const feitos = this.itens.filter((i) => i.feito).length;
    if (!this.feito && this.tipo !== 'resgate' && feitos === this.itens.length) this._abrirExtracao();

    if (this.chefeFinal) { const r = this._lutaFinal(dt, input, dist); if (r) [aviso, progresso] = r; }

    // extração: chegar e segurar 3 s (o chefe da fase precisa ter caído; o sobrevivente precisa estar junto)
    if (this.extracao) {
      this.marcaExtracao[0].material.opacity = 0.16 + Math.sin(t * 3) * 0.06;
      if (dist(this.extracao) < 3) {
        const chefe = a.vivos.some((z) => z.def.chefe);
        const vipLonge = this.vip && Math.hypot(this.vip.pos.x - this.extracao.x, this.vip.pos.z - this.extracao.z) > 4.5;
        if (chefe) aviso = 'Derrube o chefe antes de sair';
        else if (vipLonge) aviso = 'Espere o sobrevivente';
        else {
          this.segurar += dt;
          aviso = `Extraindo ${Math.min(100, Math.round((this.segurar / 3) * 100))}%`;
          progresso = this.segurar / 3;
          if (this.segurar >= 3) this.extraiu = true;
        }
      } else this.segurar = 0;
    }

    if (!a.pressao.agarrao) a.hud.aviso(aviso ?? a._avisoCaramelo ?? null, aviso ? progresso : null);
    a.hud.objetivo(this.chefeFinal ? `Vá atrás do ${this.chefeFinal.z.def.nome.replace('Dr. Augusto ', '')}` : this.feito ? 'Extração' : this.info.titulo, this._detalhe(feitos));
    const sec = this.secundaria;
    if (sec) a.hud.secundaria(sec.feita ? `Peças da ${sec.nome}` : `Achar peças da ${sec.nome}`, this._detalheSecundaria(), sec.feita);
  }

  _detalhe(feitos) {
    const cf = this.chefeFinal;
    if (cf) return { esperando: 'Siga a marca vermelha', luta: 'Derrube ele', caido: 'Chegue perto e finalize', cena: 'Acabou', fim: 'Acabou' }[cf.estado];
    if (this.feito) return this.vip ? `Sobrevivente ${Math.max(0, Math.ceil(this.vip.hp))}%` : 'Chegue à marca verde';
    if (this.tipo === 'resgate') return 'Siga a marca na bússola';
    return `${feitos} / ${this.itens.length}`;
  }

  _detalheSecundaria() {
    const sec = this.secundaria, st = this.a.opts.story;
    const n = st?.pecas[sec.arma] ?? sec.abertas, total = PECAS[sec.arma];
    if (sec.feita) return n >= total ? 'Arma montada' : `Peças ${n} / ${total} · o resto fica para outra missão`;
    return `Caixas ${sec.abertas} / ${sec.caixas.length} · peças ${n} / ${total}`;
  }

  // marcas da bússola: objetivo, extração, caixas de peças, acessórios perto e ninhos perto
  marcas(rel) {
    const m = [];
    if (this.extracao) m.push({ ...rel(this.extracao.x, this.extracao.z), tipo: 'extracao' });
    else for (const it of this.itens) if (!it.feito) m.push({ ...rel(it.pos.x, it.pos.z), tipo: 'objetivo' });
    for (const cx of this.secundaria?.caixas ?? []) if (!cx.aberta) m.push({ ...rel(cx.pos.x, cx.pos.z), tipo: 'caixa' });
    for (const ac of this.achados) { if (ac.pego) continue; const r = rel(ac.pos.x, ac.pos.z); if (r.dist < 14) m.push({ ...r, tipo: 'achado' }); }
    if (this.vip && this.vip.estado === 'seguindo') m.push({ ...rel(this.vip.pos.x, this.vip.pos.z), tipo: 'amigo' });
    for (const n of this.ninhos) { if (!n.vivo) continue; const r = rel(n.pos.x, n.pos.z); if (r.dist < 30) m.push({ ...r, tipo: 'ninho' }); }
    return m;
  }
}
