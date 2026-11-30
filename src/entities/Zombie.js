// Zumbi da arena. Persegue o Rafael, avisa antes de bater (levanta os braços e os olhos brilham), é empurrado
// e cambaleia ao levar tiro, pode queimar (munição incendiária) e cai para trás ao morrer.
// O tiro na cabeça vale mais: quem atira descobre se acertou a cabeça pelo objeto atingido (ehCabeca).
import { ZOMBIES } from '../data/zombies.js';
import { createHumanoid, animateHumanoid, disposeObject, compactarHumanoide } from './Humanoid.js';
import { decorarZumbi } from './visuaisZumbi.js';
import { COMPORTAMENTOS, poseDaAcao, zerarPose } from './comportamentos.js';

const QUEIMA_DPS = 7;

export class Zombie {
  constructor(scene, type, x, z, hpMult = 1) {
    this.scene = scene;
    this.type = type;
    this.def = ZOMBIES[type];
    this.mesh = createHumanoid({
      armsForward: true, ...this.def.look, scale: this.def.scale,
      cache: this.def.chefe ? null : type, pelePropria: this.def.visual === 'explosivo',
    });
    this.visual = decorarZumbi(this.mesh, this.def.visual);
    compactarHumanoide(this.mesh);
    // sombra e frequência da animação são decididas pela cena (só os mais perto fazem sombra; os longe animam menos)
    this.sombra = true;
    this.usarSombra(false);
    this.animarCada = 1;
    this._quadro = Math.floor(Math.random() * 3);
    // quem é o dono da malha (zumbiDe, Projectile.js). Chave própria: userData.zumbi é o jeito do corpo (curvado
    // ou de pé) e a animação lê ele; o Vilela anda como pessoa e, com o objeto ali, os braços dele viravam NaN
    this.mesh.userData.entidade = this;
    this.pos = this.mesh.position;
    this.pos.set(x, 0, z);
    scene.add(this.mesh);

    this.hp = this.hpMax = this.def.hp * hpMult;
    this.radius = this.def.radius;
    this.reach = this.def.reach;
    this.speed = this.def.speed;
    this.acao = null;        // ação especial em andamento (cuspindo, investindo, pavio...): ver comportamentos.js
    this.acaoT = 0;
    this.eventos = [];       // o que a cena precisa fazer (cuspe, explosão, onda, horda, tremor)
    this.faseChefe = 0;
    this.invulneravel = false;
    this.cooldown = 0.6;
    this.preparo = 0;        // > 0: está levantando os braços para bater
    this.atordoado = 0;
    this.empurrao = { x: 0, z: 0 };
    this.flash = 0;
    this.queimando = 0;
    this.morto = false;
    this.morteT = 0;         // 0..1 da animação de queda
    // percepção: parado (vagueia perto de casa) → alerta (ouviu algo, vai até lá) → caçando (viu o Rafael)
    this.estado = 'parado';
    this.casa = { x, z };
    this.alvo = { x, z };
    this.olharT = Math.random() * 0.25;
    this.semVer = 0;
    this.vagarT = 1 + Math.random() * 3;
    this.mesh.rotation.y = Math.random() * Math.PI * 2;
  }

  usarSombra(sim) {
    if (this.sombra === sim) return;
    this.sombra = sim;
    this.mesh.traverse((o) => { if (o.isMesh) o.castShadow = sim; });
  }

  // Barulho (tiro) em p: quem não está caçando vai investigar.
  ouvir(p) {
    if (this.morto || this.estado === 'cacando') return;
    this.estado = 'alerta';
    this.alvo = { x: p.x + (Math.random() - 0.5) * 3, z: p.z + (Math.random() - 0.5) * 3 };
  }

  cacar() {
    if (!this.morto) { this.estado = 'cacando'; this.semVer = 0; }
  }

  get vivo() {
    return !this.morto;
  }

  get removivel() {
    return this.morto && this.morteT >= 1;
  }

  // O objeto atingido pelo tiro faz parte da cabeça?
  ehCabeca(obj) {
    const cabeca = this.mesh.userData.head;
    for (let o = obj; o; o = o.parent) if (o === cabeca) return true;
    return false;
  }

  // dir: direção do tiro (x, z) para o empurrão. Devolve true se morreu agora.
  // cabeca: o tiro pegou na cabeça (a blindagem não protege a cabeça, nem quando ele está tonto)
  hit(dano, dir, { forca = 1.5, queimar = false, cabeca = false } = {}) {
    if (this.morto) return false;
    if (this.invulneravel) { this.flash = 0.05; return false; }
    if (!cabeca && this.def.blindagem && this.acao !== 'tonto') { dano *= this.def.blindagem; this.blindou = true; }
    this.hp -= dano;
    this.flash = 0.09;
    // os grandes quase não cambaleiam, e nada interrompe uma investida ou um giro no meio
    const pesado = this.def.chefe || this.def.blindagem;
    this.atordoado = Math.max(this.atordoado, pesado ? 0.03 : 0.18);
    this.preparo = 0;                     // levar tiro interrompe o golpe
    if (this.acao === 'cuspindo' && !this.def.chefe) this.acao = null;
    const k = forca / (this.mesh.scale.x * this.mesh.scale.x);
    if (dir) { this.empurrao.x += dir.x * k; this.empurrao.z += dir.z * k; }
    if (queimar) this.queimando = 3;
    this.cacar();
    if (this.hp <= 0 && this.def.finalizavel) { this.renderSe(); return false; }   // o chefe final cai e espera o golpe final
    if (this.hp <= 0) { this.morrer(dir); return true; }
    return false;
  }

  // Chefe final derrotado: cai de joelhos, para de lutar e fica invulnerável até a finalização (Missao).
  renderSe() {
    this.hp = 0.01;
    this.rendido = true;
    this.rendidoT = 0;
    this.invulneravel = true;
    this.acao = null;
    this.preparo = 0;
    this.mesh.rotation.order = 'YXZ';   // curva para a frente dele, seja qual for o lado em que está virado
  }

  morrer(dir) {
    this.morto = true;
    this.morteT = 0;
    this.giroMorte = dir ? Math.atan2(dir.x, dir.z) : this.mesh.rotation.y;
    if (this.def.explosao) this.explodir();   // o explosivo estoura também quando é derrubado
  }

  // Explosivo: estoura onde está (a cena aplica o dano em volta) e some.
  explodir() {
    if (this.explodiu) return;
    this.explodiu = true;
    this.morto = true;
    this.morteT = 1;
    this.mesh.visible = false;
    this.eventos.push({ tipo: 'explosao', pos: this.pos.clone(), cfg: this.def.explosao, fonte: this });
  }

  // sentidos: { ve(zumbi) => boolean (tem linha de visão), alertar(pos, raio) } — vem da ArenaScene
  update(dt, t, player, zombies, world, sentidos) {
    const u = this.mesh.userData;
    if (this.morto) {
      // cai de costas na direção do tiro e afunda um pouco
      this.morteT = Math.min(1, this.morteT + dt * 2.4);
      const e = 1 - Math.pow(1 - this.morteT, 3);
      this.mesh.rotation.set(-e * 1.45, this.giroMorte + Math.PI, 0, 'YXZ');
      this.pos.y = -e * 0.15;
      this.pos.x += this.empurrao.x * dt;
      this.pos.z += this.empurrao.z * dt;
      this.empurrao.x *= Math.exp(-6 * dt);
      this.empurrao.z *= Math.exp(-6 * dt);
      u.mats.shirt.emissive.setHex(0x000000);
      return;
    }

    if (this.aguardando) {
      // chefe final esperando o Rafael chegar (Missao): parado, virando devagar para ele
      let giro = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.mesh.rotation.y;
      giro = Math.atan2(Math.sin(giro), Math.cos(giro));
      this.mesh.rotation.y += giro * (1 - Math.exp(-2 * dt));
      this.estado = 'parado';
      return;
    }
    if (this.rendido) {
      // de joelhos, curvado para a frente, respirando pesado
      this.rendidoT = Math.min(1, this.rendidoT + dt * 1.6);
      const e = 1 - Math.pow(1 - this.rendidoT, 3);
      this.mesh.rotation.x = e * 0.5 + Math.sin(t * 2.2) * 0.03;
      this.pos.y = -e * 0.32 * this.mesh.scale.x;
      this.flash = Math.max(0, this.flash - dt);
      return;
    }
    const def = this.def;
    this.flash = Math.max(0, this.flash - dt);
    this.atordoado = Math.max(0, this.atordoado - dt);
    if (this.queimando > 0) {
      this.queimando -= dt;
      this.hp -= QUEIMA_DPS * dt;
      if (this.hp <= 0) { this.morrer(null); this.morreuQueimado = true; return; }
    }
    const brasa = this.queimando > 0 && Math.sin(t * 30) > 0;
    u.mats.shirt.emissive.setHex(this.flash > 0 ? 0xffffff : brasa ? 0xff5a10 : 0x000000);

    const pdx = player.pos.x - this.pos.x;
    const pdz = player.pos.z - this.pos.z;
    const dist = Math.hypot(pdx, pdz) || 1;

    // olhar em volta: vê o Rafael se ele estiver perto, na frente (ou colado) e sem parede no meio
    this.olharT -= dt;
    if (this.olharT <= 0 && sentidos && player.alive) {
      this.olharT = 0.25;
      const fx = Math.sin(this.mesh.rotation.y), fz = Math.cos(this.mesh.rotation.y);
      const naFrente = (pdx * fx + pdz * fz) / dist > Math.cos(1.2);
      const alcance = this.estado === 'cacando' ? def.visao * 1.4 : def.visao;
      const ve = dist < alcance && (naFrente || dist < 3.5 || this.estado === 'cacando') && sentidos.ve(this);
      if (ve) {
        if (this.estado !== 'cacando') sentidos.alertar(this.pos, def.grito ?? 9);   // grita: os vizinhos vêm junto
        this.cacar();
        this.alvo = { x: player.pos.x, z: player.pos.z };
      } else if (this.estado === 'cacando') {
        this.semVer += 0.25;
        if (this.semVer > 6) this.estado = 'alerta';   // perdeu de vista: vai até onde viu por último
      }
    }

    // agarrando o Rafael: fica colado nele, de braços estendidos e olhos acesos, até ser empurrado (Pressao.js)
    if (this.agarrando) {
      this.mesh.rotation.y = Math.atan2(pdx, pdz);
      zerarPose(this);
      animateHumanoid(this.mesh, t, 0);
      u.armL.rotation.x = u.armR.rotation.x = -1.5 + Math.sin(t * 18) * 0.08;
      u.head.rotation.x = 0.25 + Math.sin(t * 11) * 0.1;
      u.mats.eyes.emissive.setHex(0xff2020);
      u.mats.eyes.emissiveIntensity = 3;
      return;
    }

    // comportamento especial (cuspir, investir, explodir, chefes): se ele cuidar do quadro, o padrão não roda
    const comp = COMPORTAMENTOS[def.comportamento];
    const especial = comp && player.alive && this.atordoado <= 0.05 ? comp.update(this, dt, t, { player, dist, pdx, pdz, world }) : false;
    const livre = especial === false || especial === undefined;

    // para onde ir
    let tx, tz, v = 0;
    if (!livre) {
      tx = this.pos.x; tz = this.pos.z;
    } else if (this.estado === 'cacando') {
      tx = player.pos.x; tz = player.pos.z; v = this.speed;
    } else if (this.estado === 'alerta') {
      tx = this.alvo.x; tz = this.alvo.z; v = this.speed * 0.75;
      if (Math.hypot(tx - this.pos.x, tz - this.pos.z) < 1) { this.estado = 'parado'; this.casa = { x: this.pos.x, z: this.pos.z }; }
    } else {
      this.vagarT -= dt;
      if (this.vagarT <= 0) {
        this.vagarT = 3 + Math.random() * 4;
        this.alvo = { x: this.casa.x + (Math.random() - 0.5) * 6, z: this.casa.z + (Math.random() - 0.5) * 6 };
      }
      tx = this.alvo.x; tz = this.alvo.z; v = this.speed * 0.25;
    }
    const dx = tx - this.pos.x, dz = tz - this.pos.z;
    const dAlvo = Math.hypot(dx, dz) || 1;

    // andar (parado enquanto cambaleia ou prepara o golpe)
    let andando = livre ? 0 : especial;
    const perto = this.estado === 'cacando' ? this.reach * 0.75 : 0.4;
    if (livre && this.atordoado <= 0 && this.preparo <= 0 && dAlvo > perto) {
      const vv = v * (this.queimando > 0 ? 1.15 : 1);
      this.pos.x += (dx / dAlvo) * vv * dt;
      this.pos.z += (dz / dAlvo) * vv * dt;
      andando = v > 0 ? Math.min(1, v / this.speed) : 0;
      this.mesh.rotation.y = Math.atan2(dx, dz);
    }
    this.pos.x += this.empurrao.x * dt;
    this.pos.z += this.empurrao.z * dt;
    this.empurrao.x *= Math.exp(-8 * dt);
    this.empurrao.z *= Math.exp(-8 * dt);

    // separação: zumbis não ficam empilhados
    for (const o of zombies) {
      if (o === this || o.morto) continue;
      const ox = this.pos.x - o.pos.x, oz = this.pos.z - o.pos.z;
      const d = Math.hypot(ox, oz);
      const min = this.radius + o.radius;
      if (d < min && d > 1e-4) {
        const push = (min - d) * 0.5;
        this.pos.x += (ox / d) * push;
        this.pos.z += (oz / d) * push;
      }
    }
    world.resolve(this.pos, this.radius);
    if (this.estado === 'cacando' && livre) this.mesh.rotation.y = Math.atan2(pdx, pdz);

    // golpe com aviso: prepara (braços sobem, olhos acendem) e só acerta se o Rafael ainda estiver perto
    this.cooldown -= dt;
    if (this.preparo > 0) {
      this.preparo -= dt;
      if (this.preparo <= 0) {
        if (dist < this.reach * 1.25 && player.alive) {
          // às vezes, em vez de bater, ele agarra (a cena decide se pode: um agarrão por vez, com pausa entre eles)
          if (def.agarra && !player.preso && Math.random() < def.agarra) this.querAgarrar = true;
          else if (player.takeDamage(def.damage, this.pos)) this.acertou = true;
        }
        this.cooldown = def.attackInterval;
      }
    } else if (livre && def.damage > 0 && this.estado === 'cacando' && dist < this.reach && this.cooldown <= 0 && player.alive && this.atordoado <= 0) {
      this.preparo = def.windup;
    }

    // longe ou fora da tela: a pose só é refeita a cada poucos quadros (a IA e o movimento seguem todo quadro);
    // ataque em preparo ou ação especial anima sempre, porque é o aviso para o jogador
    this._quadro = (this._quadro + 1) % this.animarCada;
    if (this._quadro !== 0 && this.preparo <= 0 && !this.acao) return;
    zerarPose(this);
    animateHumanoid(this.mesh, t, andando);
    poseDaAcao(this, t);
    this.visual?.animar?.(t, this);
    if (this.preparo > 0) {
      const p = 1 - this.preparo / def.windup;
      u.armL.rotation.x = u.armR.rotation.x = -1.45 - p * 1.2;
      u.mats.eyes.emissive.setHex(0xff2020);
      u.mats.eyes.emissiveIntensity = 1 + p * 2;
    } else {
      u.mats.eyes.emissive.copy(u.mats.eyes.color);   // volta ao brilho fraco de sempre
      u.mats.eyes.emissiveIntensity = 0.6;
    }
  }

  remove() {
    this.scene.remove(this.mesh);
    disposeObject(this.mesh);
  }
}
