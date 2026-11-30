// Câmera do combate: primeira pessoa, nos olhos do Rafael (projeção perspectiva).
// É a única câmera da arena; o jogo continua tendo outras nas cutscenes, no menu e na base.
// Além de seguir o olhar do jogador, ela dá o "peso" do combate: chute do recuo, tremor ao levar dano,
// balanço ao andar, mergulho ao pousar, abertura de lente ao deslizar e a queda quando ele morre.
import { CameraPerspectiva } from './projecao.js';

const FOV = 78;

export class CameraRig {
  constructor(aspect) {
    this.camera = new CameraPerspectiva(FOV, aspect, 0.05, 400);   // matriz montada à mão (projecao.js)
    this.camera.rotation.order = 'YXZ';
    this.fov = FOV;
    this.chute = 0;        // recuo vertical (some sozinho)
    this.chuteLado = 0;    // recuo para o lado
    this.tremor = 0;
    this.balanco = 0;
    this.pouso = 0;        // mergulho rápido ao cair no chão
    this.altura = 1.65;
  }

  get active() {
    return this.camera;
  }

  recuo(vertical, lado = 0) {
    this.chute += vertical;
    this.chuteLado += lado;
  }

  tremer(forca) {
    this.tremor = Math.max(this.tremor, forca);
  }

  pousar(forca) {
    this.pouso = Math.max(this.pouso, forca);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  snap(player) {
    this.altura = player.alturaOlho;
    this.update(player, 0);
  }

  update(player, dt) {
    const c = this.camera;
    const k = (v) => 1 - Math.exp(-v * dt);
    this.chute -= this.chute * k(12);
    this.chuteLado -= this.chuteLado * k(10);
    this.tremor -= this.tremor * k(7);
    this.pouso -= this.pouso * k(9);
    this.altura += (player.alturaOlho - this.altura) * k(14);

    // balanço ao andar no chão, proporcional à velocidade
    const vel = Math.hypot(player.vel.x, player.vel.z);
    const andando = player.noChao && vel > 0.5 ? Math.min(1, vel / 7.5) : 0;
    this.balanco += dt * (6 + vel * 1.1) * (andando > 0 ? 1 : 0);
    const bobY = Math.sin(this.balanco * 2) * 0.045 * andando;
    const bobX = Math.cos(this.balanco) * 0.03 * andando;

    const tx = (Math.random() - 0.5) * this.tremor;
    const ty = (Math.random() - 0.5) * this.tremor;
    const morte = player.alive ? 0 : player.deadT;

    c.position.set(player.pos.x, player.pos.y + this.altura * (1 - morte * 0.75) + bobY - this.pouso + ty * 0.3, player.pos.z);
    c.rotation.set(
      player.pitch + this.chute + ty * 0.04,
      player.yaw + this.chuteLado + tx * 0.04,
      morte * 0.9 + bobX * 0.15,
    );
    // direita da câmera para o balanço lateral
    c.position.x += Math.cos(player.yaw) * bobX;
    c.position.z -= Math.sin(player.yaw) * bobX;

    const alvo = player.fovAlvo ?? FOV;
    if (Math.abs(this.fov - alvo) > 0.01) {
      this.fov += (alvo - this.fov) * k(16);
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
  }
}
