// População da fase: não tem mais ondas. Logo no começo os infectados da fase (as "ondas" de phases.js somadas,
// uma parte delas) nascem espalhados pelo mapa e ficam lá; quem traz mais gente são os ninhos (Missao) e os
// reforços da Pressao. A fase acaba na extração, não quando o mapa esvazia.
// Mantém os campos que o resto do jogo lê: state ('delay' | 'spawning' | 'active'), index, total, queue.
import { ZOMBIES } from '../data/zombies.js';

const FRACAO = 0.55;   // parte das ondas somadas que já começa no mapa
const MAXIMO = 30;     // teto de comuns no mapa no começo (os chefes vêm sempre, além disso)

export class WaveSystem {
  constructor(waves, { spawn }) {
    this.waves = waves;
    this.spawn = spawn;               // (tipo, indiceDaOnda, reforco) => void
    this.index = -1;
    this.state = 'delay';
    this.timer = 1.5;
    this.queue = [];                  // fica vazia: a Pressao pega um tipo da fase quando precisa
    this.fila = [];
    const comuns = [], chefes = [];
    waves.forEach((w, i) => Object.entries(w).forEach(([tipo, n]) => {
      for (let k = 0; k < n; k++) (ZOMBIES[tipo]?.chefe ? chefes : comuns).push({ tipo, i });
    }));
    comuns.sort(() => Math.random() - 0.5);
    this.fila = [...comuns.slice(0, Math.min(MAXIMO, Math.round(comuns.length * FRACAO))), ...chefes];
    this.totalEnemies = this.fila.length;
  }

  get total() {
    return this.waves.length;
  }

  update(dt) {
    if (this.state === 'delay') {
      this.timer -= dt;
      if (this.timer <= 0) this.state = 'spawning';
    } else if (this.state === 'spawning') {
      // três por quadro para não engasgar
      for (let i = 0; i < 3 && this.fila.length; i++) { const z = this.fila.shift(); this.spawn(z.tipo, z.i, false); }
      if (!this.fila.length) { this.state = 'active'; this.index = this.waves.length - 1; }
    }
  }
}
