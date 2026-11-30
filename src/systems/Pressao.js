// Medo e pressão na arena: o que faz o combate deixar de ser "andar para trás atirando".
//   - Reforços (pontoPerto/chegou): um zumbi surge perto do Rafael (9 a 20 m), de preferência atrás dele e fora
//     da vista; chega gemendo e alguns vêm correndo.
//   - Susto por trás: uma vez por fase, num momento calmo, um zumbi aparece colado nas costas com uma pancada.
//   - Falsos mortos: corpos caídos pelo mapa que levantam quando o Rafael passa perto.
//   - Agarrão: o golpe de alguns zumbis vira um agarrão (não anda nem atira; E várias vezes para se soltar).
//   - Tensão na tela: a vinheta fecha com a vida baixa e no agarrão.
// A ArenaScene cria uma Pressao(arena) e chama update(dt, t) no laço.
import * as THREE from 'three';
import { Zombie } from '../entities/Zombie.js';
import { ZOMBIES } from '../data/zombies.js';
import { som } from '../core/Som.js';

const APERTOS = 6;          // apertos de E para se soltar
const AGARRAO_MAX = 3.2;    // segundos até a mordida (se não se soltar)

const ray = new THREE.Raycaster();
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

export class Pressao {
  constructor(arena) {
    this.a = arena;
    this.agarrao = null;
    this.esperaAgarrao = 4;     // primeiro agarrão só depois de uns segundos de fase
    this.dormentes = [];
    this.levantando = [];
    this.sustoFeito = -1;       // índice da onda em que o susto por trás já aconteceu
    this.calmo = 0;
    this.vinheta = 0.45;
    const pontos = [...(arena.world.pontos ?? [])];
    const inicio = arena.player.pos;
    const longe = (q, min) => Math.hypot(q.x - inicio.x, q.z - inicio.z) > min;
    // falsos mortos: 2 na fase 1, 3 nas outras
    const tipo = Object.keys(arena.phase.waves[0])[0] ?? 'caminhante';
    const n = arena.phase.id === 1 ? 2 : 3;
    pontos.filter((q) => longe(q, 16)).sort(() => Math.random() - 0.5).slice(0, n).forEach((q) => this.deitar(tipo, q.x, q.z));
  }

  // --- falsos mortos ----------------------------------------------------------------------------------
  deitar(tipo, x, z) {
    const zb = new Zombie(this.a.scene, tipo, x, z);
    this.a.world.resolve(zb.pos, zb.radius);
    zb.mesh.rotation.set(-1.45, Math.random() * 6.28, 0, 'YXZ');
    zb.pos.y = -0.15;
    this.dormentes.push(zb);
  }

  _acordar(t, dt) {
    const p = this.a.player;
    const ativa = this.a.waves.state === 'active';
    for (const zb of this.dormentes) {
      if (!ativa || Math.hypot(zb.pos.x - p.pos.x, zb.pos.z - p.pos.z) > 4.2) continue;
      zb.acordou = true;
      zb.levantar = 0;
      zb.atordoado = 0.75;
      zb.cacar();
      this.a.zombies.push(zb);
      this.levantando.push(zb);
      som.susto(zb.pos);
      som.zumbi(zb.type, 'grito', zb.pos, 1);
      this.a.rig.tremer(0.12);
    }
    this.dormentes = this.dormentes.filter((zb) => !zb.acordou);
    // levanta do chão em 0,6 s (a IA começa travada pelo atordoado)
    for (const zb of this.levantando) {
      zb.levantar = Math.min(1, zb.levantar + dt / 0.6);
      const e = 1 - Math.pow(1 - zb.levantar, 3);
      zb.mesh.rotation.x = -1.45 * (1 - e);
      zb.pos.y = -0.15 * (1 - e);
    }
    this.levantando = this.levantando.filter((zb) => zb.levantar < 1 && !zb.morto);
  }

  // --- reforços perto e fora da vista -----------------------------------------------------------------
  // ponto entre 9 e 20 m do Rafael, o mais "atrás" e escondido possível; null se o mapa não tiver pontos
  pontoPerto() {
    const p = this.a.player;
    const f = p.direcao(_a);
    const olho = _b.set(p.pos.x, p.pos.y + p.alturaOlho, p.pos.z);
    const cands = (this.a.world.pontos ?? []).map((q) => {
      const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d < 9 || d > 20) return null;
      const atras = -(dx * f.x + dz * f.z) / d;   // 1 = bem atrás
      return { q, d, nota: atras + Math.random() * 0.6 };
    }).filter(Boolean).sort((x, y) => y.nota - x.nota).slice(0, 6);
    for (const c of cands) {
      ray.set(olho, new THREE.Vector3(c.q.x - olho.x, 1.4 - olho.y, c.q.z - olho.z).normalize());
      ray.far = c.d;
      if (ray.intersectObjects(this.a.world.solidos, false).length) return c.q;   // tem parede no meio: não vê
    }
    return cands[0]?.q ?? null;
  }

  // chamado pela arena logo depois de criar um reforço
  chegou(z) {
    z.estado = 'alerta';
    z.alvo = { x: this.a.player.pos.x, z: this.a.player.pos.z };
    if (Math.random() < 0.4 && !z.def.chefe) z.speed *= 1.45;   // esse vem correndo
    som.zumbi(z.type, 'gemido', z.pos, z.mesh.scale.x);
  }

  // uma vez por fase, num momento calmo: um zumbi surge atrás do Rafael (um dos tipos da fase)
  _sustoPorTras(dt) {
    const a = this.a, w = a.waves, p = a.player;
    if (w.state !== 'active' || this.sustoFeito === w.index || this.agarrao) { this.calmo = 0; return; }
    const perto = a.vivos.some((z) => Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z) < 10);
    this.calmo = perto ? 0 : this.calmo + dt;
    if (this.calmo < 9) return;
    const f = p.direcao(_a);
    const x = p.pos.x - f.x * 4.2, z = p.pos.z - f.z * 4.2;
    const tipo = w.queue.length ? w.queue.shift() : (Object.keys(a.phase.waves[w.index])[0] ?? 'caminhante');
    if (ZOMBIES[tipo]?.chefe) { w.queue.unshift(tipo); return; }
    const zb = new Zombie(a.scene, tipo, x, z, 1 + 0.15 * w.index);
    a.world.resolve(zb.pos, zb.radius);
    zb.cacar();
    zb.cooldown = 0.9;
    a.zombies.push(zb);
    this.sustoFeito = w.index;
    this.calmo = 0;
    som.susto(zb.pos);
    som.zumbi(zb.type, 'grito', zb.pos, 1.1);
  }

  // --- agarrão ---------------------------------------------------------------------------------------
  _agarrar(dt) {
    const a = this.a, p = a.player;
    this.esperaAgarrao -= dt;
    for (const z of a.vivos) {
      if (!z.querAgarrar) continue;
      z.querAgarrar = false;
      if (this.agarrao || this.esperaAgarrao > 0 || !p.alive) { p.takeDamage(z.def.damage, z.pos); continue; }
      this.agarrao = { z, t: 0, apertos: 0, mordida: 0.9 };
      z.agarrando = true;
      p.preso = true;
      p.takeDamage(z.def.damage * 0.5, z.pos);
      som.zumbi(z.type, 'rosnado', z.pos, 1);
      a.rig.tremer(0.14);
    }
    const g = this.agarrao;
    if (!g) return;
    g.t += dt;
    // a câmera é puxada para o zumbi
    const dx = g.z.pos.x - p.pos.x, dz = g.z.pos.z - p.pos.z;
    let giro = Math.atan2(-dx, -dz) - p.yaw;
    giro = Math.atan2(Math.sin(giro), Math.cos(giro));   // entre -π e π, sem laço (um yaw enorme travaria a aba)
    p.yaw += giro * (1 - Math.exp(-7 * dt));
    p.pitch += (0.02 - p.pitch) * (1 - Math.exp(-5 * dt));
    // ele fica colado (não deixa o Rafael escapar andando)
    const d = Math.hypot(dx, dz) || 1;
    g.z.pos.x = p.pos.x + (dx / d) * 0.95;
    g.z.pos.z = p.pos.z + (dz / d) * 0.95;
    if (a.game.input.wasPressed('KeyE')) { g.apertos++; a.rig.tremer(0.05); som.passo('pedra', 1.2); }
    g.mordida -= dt;
    if (g.mordida <= 0) { g.mordida = 0.9; p.takeDamage(g.z.def.damage * 0.45, g.z.pos); }
    a.hud.agarrado(g.apertos / APERTOS);
    if (g.apertos >= APERTOS) this._soltar(true);
    else if (g.t > AGARRAO_MAX) { p.invuln = 0; p.takeDamage(g.z.def.damage * 1.6, g.z.pos); som.dano(1.4); this._soltar(false); }
    else if (g.z.morto || !p.alive) this._soltar(false);
  }

  _soltar(empurrou) {
    const g = this.agarrao, a = this.a, p = a.player;
    if (!g) return;
    this.agarrao = null;
    p.preso = false;
    g.z.agarrando = false;
    this.esperaAgarrao = 5;
    a.hud.agarrado(null);
    if (empurrou && !g.z.morto) {
      // empurra e deixa ele tonto: a chance de acertar a cabeça
      const dx = g.z.pos.x - p.pos.x, dz = g.z.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
      g.z.empurrao.x += (dx / d) * 9;
      g.z.empurrao.z += (dz / d) * 9;
      g.z.atordoado = 1.4;
      g.z.cooldown = 1.6;
      a.rig.tremer(0.1);
      som.acerto({ pos: g.z.pos, cabeca: false, morte: false });
      a.hud.coleta('Empurrou!');
    }
  }

  // --- laço -------------------------------------------------------------------------------------------
  update(dt, t) {
    this._agarrar(dt);
    // pausada: no fim da luta final (o Vilela caído) ninguém mais levanta nem surge
    if (!this.pausada) {
      this._acordar(t, dt);
      this._sustoPorTras(dt);
    }
    const p = this.a.player;
    // lanterna: perto de um zumbi ela diminui (senão o rosto dele vira um clarão branco)
    const lan = this.a.lanterna;
    if (lan) {
      const maisPerto = this.a.vivos.reduce((m, z) => Math.min(m, Math.hypot(z.pos.x - p.pos.x, z.pos.z - p.pos.z)), 99);
      const k = this.agarrao ? 0.2 : Math.min(1, Math.max(0.25, (maisPerto - 1) / 7));   // começa a baixar a uns 8 m
      lan.userData.base ??= lan.intensity;
      lan.intensity += (lan.userData.base * k - lan.intensity) * (1 - Math.exp(-10 * dt));
    }
    // vinheta: fecha com a vida baixa e no agarrão
    const vida = p.hp / p.maxHp;
    const alvo = 0.45 + Math.max(0, 0.5 - vida) * 1.1 + (this.agarrao ? 0.55 : 0);
    this.vinheta += (alvo - this.vinheta) * (1 - Math.exp(-4 * dt));
    const u = this.a.pos?.acabamento?.uniforms?.vinheta;
    if (u) u.value = this.vinheta;
  }
}
