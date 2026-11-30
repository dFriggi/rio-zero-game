// Cena do menu inicial (área 4): o memorial da Praça Mauá ao entardecer, com a câmera passeando devagar,
// e o MenuInicial por cima. Segue o contrato de cena do Game: init/update/render/resize/dispose.
//
// Uso:
//   game.changeScene(new MenuScene(game, { podeContinuar, onNovaCampanha, onContinuar }))
// Os callbacks trocam de cena; o menu some sozinho no dispose().
import * as THREE from 'three';
import { MenuInicial } from '../ui/Menus.js';
import { FILTRO, filtrarCanvas } from '../ui/identidade.js';
import { montarPalco } from './palcos.js';
import { liberar } from './palcos-visual.js';
import { som } from '../core/Som.js';

// A câmera fica à direita e olha um pouco para a esquerda, para o monumento não ficar atrás do menu.
const CAMERA = { raio: 12.5, altura: 2.6, giro: 0.32, amplitude: 0.1, velocidade: 0.05, olhar: new THREE.Vector3(-2.2, 3.4, -2), fov: 48 };

export class MenuScene {
  constructor(game, opts = {}) {
    this.game = game;
    this.opts = opts;
  }

  init() {
    this.scene = new THREE.Scene();
    this.fx = montarPalco(this.scene, 'memorial');
    som.estadoMusica('menu');
    som.iniciarAmbiente('menu');
    this.camera = new THREE.PerspectiveCamera(CAMERA.fov, this.game.aspect, 0.1, 400);
    this._posicionar(0);
    // o pôr do sol do memorial fica escuro e quase sem cor, como na identidade
    this._desfiltrar = filtrarCanvas(this.game.renderer.domElement, FILTRO.menu);

    this.menu = new MenuInicial(this.opts);
    this.menu.abrir();
  }

  _posicionar(t) {
    const a = CAMERA.giro + Math.sin(t * CAMERA.velocidade * Math.PI * 2) * CAMERA.amplitude;
    this.camera.position.set(Math.sin(a) * CAMERA.raio, CAMERA.altura + Math.sin(t * 0.21) * 0.08, Math.cos(a) * CAMERA.raio);
    this.camera.lookAt(CAMERA.olhar);
  }

  update(dt, t) {
    this.fx?.atualizar(t);
    this._posicionar(t);
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.menu?.destruir();
    this._desfiltrar?.();
    if (this.scene) liberar(this.scene);
  }
}
