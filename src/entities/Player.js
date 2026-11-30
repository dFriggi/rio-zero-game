// Rafael Duarte em primeira pessoa: anda com WASD na direção do olhar, mira com o mouse, pula, agacha e desliza.
// O movimento tem aceleração e atrito (arrancada rápida, freio curto) e controle no ar, para o combate ser ágil.
// Deslizar (agachar correndo) dá um embalo; pular no meio do deslize mantém a velocidade.
import * as THREE from 'three';
import { Arma } from './Arma.js';
import { ARMAS_INICIAIS } from '../data/armas.js';

const GRAVIDADE = 24;
const PULO = 8.2;
const ACEL_CHAO = 11;      // quanto da velocidade desejada é alcançado por segundo (estilo Quake)
const ACEL_AR = 2.2;
const ATRITO = 9;
const ATRITO_DESLIZE = 1.1;
const SENSIBILIDADE = 0.0022;
const OLHO = { pe: 1.65, agachado: 1.1, deslizando: 0.95 };

export class Player {
  constructor(scene, { armas = ARMAS_INICIAIS } = {}) {
    this.pos = new THREE.Vector3(0, 0, 10);
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.noChao = true;
    this.agachado = false;
    this.deslize = 0;
    this.esperaDeslize = 0;
    this.alturaOlho = OLHO.pe;
    this.radius = 0.45;

    this.maxHp = 100;
    this.hp = this.maxHp;
    this.velocidade = 7.5;
    // modificadores das habilidades (SkillSystem)
    this.mods = { cadencia: 1, recarga: 1, velocidade: 1, danoRecebido: 1, perfura: false, queima: false };

    // cada arma: o id ou { id, montagem } (acessórios escolhidos no portão da base)
    this.armas = armas.map((a) => (typeof a === 'string' ? new Arma(a) : new Arma(a.id, a.montagem)));
    this.slot = 0;
    this.mirando = false;
    this.fovAlvo = 78;
    this.invuln = 0;
    this.alive = true;
    this.deadT = 0;
    this.ultimoDano = null;   // de onde veio o último golpe (para o HUD mostrar a direção)
    this.preso = false;       // agarrado por um zumbi: não anda, não pula e não atira (Pressao.js)
  }

  get arma() {
    return this.armas[this.slot];
  }

  // Direção do olhar (para frente, com a inclinação da cabeça).
  direcao(alvo = new THREE.Vector3()) {
    const cp = Math.cos(this.pitch);
    return alvo.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
  }

  takeDamage(n, origem) {
    if (!this.alive || this.invuln > 0) return false;
    this.hp = Math.max(0, this.hp - n * this.mods.danoRecebido);
    this.invuln = 0.35;
    this.ultimoDano = origem ? { x: origem.x, z: origem.z } : null;
    if (this.hp <= 0) this.alive = false;
    return true;
  }

  trocarArma(slot) {
    if (slot === this.slot || !this.armas[slot]) return;
    this.slot = slot;
    this.arma.sacar();
  }

  update(dt, input, ctx) {
    if (!this.alive) {
      this.deadT = Math.min(1, this.deadT + dt * 1.6);
      this.vel.set(0, 0, 0);
      return;
    }
    this.invuln = Math.max(0, this.invuln - dt);
    this.deslize = Math.max(0, this.deslize - dt);
    this.esperaDeslize = Math.max(0, this.esperaDeslize - dt);

    // olhar
    const sens = SENSIBILIDADE * (this.mirando ? 0.6 : 1);
    this.yaw -= input.mouse.dx * sens;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - input.mouse.dy * sens));

    // trocar de arma: números, Q ou a rodinha do mouse
    for (let i = 0; i < this.armas.length; i++) if (input.wasPressed('Digit' + (i + 1))) this.trocarArma(i);
    const n = this.armas.length;
    if (input.wasPressed('KeyQ') || input.mouse.roda > 0) this.trocarArma((this.slot + 1) % n);
    if (input.mouse.roda < 0) this.trocarArma((this.slot - 1 + n) % n);

    // direção desejada, relativa ao olhar
    const frente = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) - (input.isDown('KeyS', 'ArrowDown') ? 1 : 0);
    const lado = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) - (input.isDown('KeyA', 'ArrowLeft') ? 1 : 0);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = -sy * frente + cy * lado;
    let wz = -cy * frente - sy * lado;
    if (this.preso) wx = wz = 0;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }

    const agachar = input.isDown('ShiftLeft', 'ShiftRight', 'KeyC');
    const velH = Math.hypot(this.vel.x, this.vel.z);
    if (agachar && !this.agachado && this.noChao && velH > 5.5 && this.esperaDeslize <= 0) {
      // deslize: embalo na direção em que já está indo
      const f = Math.max(velH, 12) / velH;
      this.vel.x *= f;
      this.vel.z *= f;
      this.deslize = 0.75;
      this.esperaDeslize = 1;
      ctx.aoDeslizar?.();
    }
    this.agachado = agachar;

    const desejada = this.velocidade * this.mods.velocidade * (this.mirando ? 0.72 : 1) * (this.agachado && this.deslize <= 0 ? 0.5 : 1);
    if (this.noChao) {
      const atrito = this.deslize > 0 ? ATRITO_DESLIZE : ATRITO;
      const v = Math.hypot(this.vel.x, this.vel.z);
      if (v > 0) {
        const nova = Math.max(0, v - v * atrito * dt - (v < 1 ? 4 * dt : 0));
        this.vel.x *= nova / v;
        this.vel.z *= nova / v;
      }
      if (this.deslize <= 0 && wl > 0) this._acelerar(wx, wz, desejada, ACEL_CHAO, dt);
      if (input.wasPressed('Space') && !this.preso) {
        this.vel.y = PULO;
        this.noChao = false;
        this.deslize = 0;
      }
    } else {
      if (wl > 0) this._acelerar(wx, wz, Math.min(desejada, 1.6), ACEL_AR * 6, dt);
      this.vel.y -= GRAVIDADE * dt;
    }

    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y <= 0) {
      if (!this.noChao) ctx.aoPousar?.(Math.min(1, -this.vel.y / 14));
      this.pos.y = 0;
      this.vel.y = 0;
      this.noChao = true;
    }
    ctx.world.resolve(this.pos, this.radius);

    const olho = this.deslize > 0 ? OLHO.deslizando : this.agachado ? OLHO.agachado : OLHO.pe;
    this.alturaOlho += (olho - this.alturaOlho) * (1 - Math.exp(-14 * dt));

    if (!this.armas.length) { this.fovAlvo = 78; return; }   // na base o Rafael anda sem arma na mão

    // arma: mirar (botão direito), recarregar (R), atirar (botão esquerdo; a automática segura)
    const arma = this.arma;
    this.mirando = input.mouseDown(2) && !arma.recarregando && arma.troca < 0.3;
    this.fovAlvo = this.mirando ? arma.def.fovMira : this.deslize > 0 ? 86 : 78;
    if (input.wasPressed('KeyR')) arma.recarregar(this.mods);
    const gatilho = arma.def.automatica ? input.mouseDown(0) : input.mouseClicked(0);
    if (gatilho && !this.preso && arma.atirar(this.mods)) ctx.disparar(this, arma);
    arma.update(dt, this.mods);
  }

  // Aceleração estilo Quake: só soma o que falta para chegar na velocidade desejada naquela direção.
  _acelerar(wx, wz, desejada, acel, dt) {
    const atual = this.vel.x * wx + this.vel.z * wz;
    const falta = desejada - atual;
    if (falta <= 0) return;
    const soma = Math.min(acel * desejada * dt, falta);
    this.vel.x += wx * soma;
    this.vel.z += wz * soma;
  }
}
