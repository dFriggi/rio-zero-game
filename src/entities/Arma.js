// Arma na mão do Rafael: pente, recarga, cadência, dispersão (munição fora do pente é infinita), e o modelo em primeira pessoa
// (arma + mãos presos na câmera), que balança ao andar, chuta no recuo, abaixa na recarga e centraliza ao mirar.
import * as THREE from 'three';
import { ARMAS } from '../data/armas.js';
import { brilho } from '../scenes/palcos-visual.js';
import { MODELOS } from './modelosArmas.js';
import { encaixar, alturaDaMira } from './modelosAcessorios.js';
import { aplicarAcessorios, montagemValida } from '../data/acessorios.js';
import { som } from '../core/Som.js';

// posição da arma na tela: no quadril (direita, embaixo) e mirando (centro)
const QUADRIL = new THREE.Vector3(0.24, -0.24, -0.5);
const MIRA = {
  besta: new THREE.Vector3(0, -0.1, -0.42), pistola: new THREE.Vector3(0, -0.13, -0.42), revolver: new THREE.Vector3(0, -0.12, -0.42),
  submetralhadora: new THREE.Vector3(0, -0.1, -0.44), escopeta: new THREE.Vector3(0, -0.1, -0.44), facao: new THREE.Vector3(0.22, -0.22, -0.5),
  rifle: new THREE.Vector3(0, -0.17, -0.3),
};
const MIRA_PADRAO = new THREE.Vector3(0, -0.09, -0.46);

export class Arma {
  // montagem: { mira, boca, pente, trilho } com os ids dos acessórios (data/acessorios.js)
  constructor(id, montagem = {}) {
    this.id = id;
    this.montagem = montagemValida(id, montagem);
    this.def = aplicarAcessorios(ARMAS[id], this.montagem);
    this.silenciada = this.montagem.boca === 'silenciador';
    this.municao = this.def.pente;
    this.espera = 0;
    this.recarga = 0;
    this.calor = 0;          // aumenta a dispersão com tiros seguidos
    this.coice = 0;          // animação do recuo no modelo
    this.troca = 1;          // 1 = acabou de sacar (sobe de baixo)

    const { g, boca: bocaModelo, pente } = MODELOS[id]();
    const { boca, feixe } = encaixar(id, g, this.montagem, bocaModelo, pente);
    this.feixe = feixe ?? null;           // laser: o feixe some quando a arma sai da frente
    this.alturaOtica = alturaDaMira(id, this.montagem.mira);   // com mira encaixada, o centro dela vai para a altura do olho
    this.modelo = g;
    this.pente = pente ?? null;
    this.pentePos = pente ? pente.position.clone() : null;
    this.golpe = 0;          // facão: 1 = começou o golpe
    this.escondida = false;  // rifle mirando pela luneta: o modelo sai da frente
    this.boca = new THREE.Object3D();
    this.boca.position.copy(boca);
    g.add(this.boca);
    this.clarao = brilho(0xffd28a, 0.35, 0);
    this.clarao.position.copy(boca);
    this.luzClarao = new THREE.PointLight(0xffc070, 0, 6, 2);
    this.luzClarao.position.copy(boca);
    g.add(this.clarao, this.luzClarao);
    g.traverse((o) => { o.castShadow = false; o.frustumCulled = false; });
    g.position.copy(QUADRIL);
  }

  get recarregando() {
    return this.recarga > 0;
  }

  get progressoRecarga() {
    return this.recarregando ? 1 - this.recarga / this.duracaoRecarga : null;
  }

  dispersao(mirando, movendo, noAr) {
    const [quadril, mira] = this.def.dispersao;
    return (mirando ? mira : quadril) * (1 + this.calor) + (movendo ? 0.012 * (this.def.dispersaoAndando ?? 1) : 0) + (noAr ? 0.03 : 0);
  }

  // Tenta atirar; devolve true se saiu o tiro. Pente vazio começa a recarga sozinho.
  atirar(mods) {
    if (this.espera > 0 || this.recarregando || this.troca > 0.3) return false;
    if (this.municao <= 0) { this.recarregar(mods); return false; }   // pente vazio: recarrega sozinho
    this.municao -= 1;
    this.espera = this.def.intervalo / mods.cadencia;
    this.calor = Math.min(2, this.calor + 0.45);
    this.coice = 1;
    if (this.def.tipo === 'corpo') { this.golpe = 1; return true; }   // facão: sem clarão
    if (this.modelo.userData.tambor) this.modelo.userData.tambor.rotation.y += Math.PI / 3;
    this.luzClarao.intensity = 30;
    this.clarao.material.opacity = 1;
    this.clarao.material.rotation = Math.random() * 6.28;
    return true;
  }

  recarregar(mods) {
    if (this.recarregando || this.municao >= this.def.pente) return;
    this.duracaoRecarga = this.def.recarga * mods.recarga;
    this.recarga = this.duracaoRecarga;
    this.etapaSom = 0;
    som.recarga(this.id, 'sai');
  }

  sacar() {
    this.troca = 1;
    som.sacar();
  }

  update(dt, mods) {
    this.espera -= dt;
    this.calor = Math.max(0, this.calor - dt * 2.2);
    if (this.recarregando) {
      this.recarga -= dt;
      // o pente entra no meio e a arma engatilha no fim
      const pr = 1 - this.recarga / this.duracaoRecarga;
      if (this.etapaSom === 0 && pr > 0.55) { this.etapaSom = 1; som.recarga(this.id, 'entra'); }
      if (this.etapaSom === 1 && pr > 0.88) { this.etapaSom = 2; som.recarga(this.id, 'trava'); }
      if (this.recarga <= 0) {
        this.recarga = 0;
        this.municao = this.def.pente;
      }
    } else if (this.municao <= 0 && this.espera <= 0) {
      this.recarregar(mods);
    }
    if (this.modelo.userData.virote) this.modelo.userData.virote.visible = this.municao > 0;
  }

  // Anima o modelo preso na câmera. balanco vem da câmera; olhar = movimento do mouse neste frame.
  animar(dt, { mirando, balanco, andando, olharX, olharY }) {
    const k = (v) => 1 - Math.exp(-v * dt);
    this.coice -= this.coice * k(14);
    this.troca = Math.max(0, this.troca - dt * 3.2);
    const g = this.modelo;
    const base = mirando ? (MIRA[this.id] ?? MIRA_PADRAO) : QUADRIL;
    const bob = mirando ? 0.15 : 1;
    const alvoX = base.x + Math.cos(balanco) * 0.012 * andando * bob - olharX * 0.0006;
    const alvoY = (mirando && this.alturaOtica !== null ? -this.alturaOtica : base.y) + Math.abs(Math.sin(balanco)) * 0.014 * andando * bob + olharY * 0.0006 - this.troca * 0.35;
    const alvoZ = base.z + this.coice * 0.07;
    g.position.x += (alvoX - g.position.x) * k(18);
    g.position.y += (alvoY - g.position.y) * k(18);
    g.position.z += (alvoZ - g.position.z) * k(30);
    // recarga: a arma abaixa e gira para o lado e volta no fim
    const r = this.progressoRecarga;
    const giroRecarga = r === null ? 0 : Math.sin(r * Math.PI);
    g.rotation.x = this.coice * 0.16 + giroRecarga * -0.55 - this.troca * 0.6;
    g.rotation.z = giroRecarga * 0.5 + (mirando ? 0 : 0.04);
    g.rotation.y = -olharX * 0.0004;
    // o pente cai e volta durante a recarga
    if (this.pente) {
      const queda = r === null ? 0 : Math.sin(Math.min(1, r * 1.4) * Math.PI);
      this.pente.position.set(this.pentePos.x, this.pentePos.y - queda * 0.22, this.pentePos.z + queda * 0.05);
    }
    // facão: golpe em arco da direita para a esquerda
    if (this.golpe > 0) {
      this.golpe = Math.max(0, this.golpe - dt * 4.5);
      const s = Math.sin((1 - this.golpe) * Math.PI);
      g.rotation.y += s * 1.2;
      g.rotation.x += -s * 0.6;
      g.position.x -= s * 0.18;
    }
    // rifle: mirando pela luneta, a arma sai da tela (o HUD mostra a luneta)
    this.escondida = !!this.def.luneta && mirando && Math.abs(g.position.x - base.x) < 0.03;
    if (this.feixe) this.feixe.visible = !this.escondida;
    // clarão do tiro some rápido
    this.luzClarao.intensity *= Math.exp(-dt * 40);
    this.clarao.material.opacity *= Math.exp(-dt * 45);
  }
}
