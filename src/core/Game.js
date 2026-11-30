// Núcleo: renderer, loop e troca de cena (máquina de estados do jogo).
// Cada cena implementa: init(), update(dt, t), render(renderer), resize(aspect), dispose().
import * as THREE from 'three';
import { Input } from './Input.js';
import { definirQualidade, baixa } from './qualidade.js';

export class Game {
  constructor(container) {
    // notebook com duas placas: pede a dedicada (sem isso o navegador costuma ficar na integrada)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    definirQualidade(this.renderer);
    this.qualidade = baixa() ? 'baixa' : 'alta';
    // placa integrada: resolução 1x e sombra com borda simples (bem mais barata)
    this.resolucaoBase = Math.min(window.devicePixelRatio, baixa() ? 1 : 1.5);
    this.renderer.setPixelRatio(this.resolucaoBase);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = baixa() ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.input = new Input();
    this.clock = new THREE.Clock();
    this.scene = null;

    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.scene?.resize(this.aspect);
    });
  }

  get aspect() {
    return window.innerWidth / window.innerHeight;
  }

  changeScene(scene) {
    this.scene?.dispose();
    // cada cena começa na resolução cheia (a cutscene guarda essa e escala a partir dela)
    if (this.renderer.getPixelRatio() !== this.resolucaoBase) this.renderer.setPixelRatio(this.resolucaoBase);
    this.dinamica = { media: 1 / 60, conta: 0, folga: 0, teto: this.resolucaoBase, baixouEm: -99 };
    this.scene = scene;
    scene.init();
  }

  // Resolução dinâmica (cenas com resolucaoDinamica = true: a fase e a base). Quando o quadro passa de ~21 ms
  // (menos de 48 fps) por meio segundo, desenha com menos pixels, até 60% da resolução, e o navegador estica.
  // Com folga por 4 s, volta aos poucos. Se subir faz cair de novo logo em seguida, aquele degrau vira o teto.
  _ajustarResolucao(dtBruto, t) {
    const d = this.dinamica;
    if (!d || !this.scene?.resolucaoDinamica || dtBruto > 0.25) return;   // aba escondida ou pausa longa: ignora
    if (this.scene.carregando) { d.media = 1 / 60; d.conta = 0; return; }   // subindo shaders: os quadros lentos não contam
    d.media += (dtBruto - d.media) * 0.08;
    if (++d.conta < 30) return;   // reavalia a cada meio segundo, mais ou menos
    d.conta = 0;
    const atual = this.renderer.getPixelRatio(), minimo = this.resolucaoBase * 0.6;
    let nova = atual;
    if (d.media > 1 / 48 && atual > minimo + 0.001) {
      if (t - d.baixouEm < 5 && d.subiu) d.teto = d.subiu - 0.05;   // subiu e não aguentou: não tenta mais esse degrau
      nova = Math.max(minimo, atual - 0.1);
      d.baixouEm = t; d.folga = 0; d.subiu = 0;
    } else if (d.media < 1 / 57 && atual < d.teto - 0.001) {
      if (++d.folga >= 8) { nova = Math.min(d.teto, atual + 0.05); d.folga = 0; d.subiu = nova; d.baixouEm = t; }
    } else d.folga = 0;
    if (nova !== atual) {
      this.renderer.setPixelRatio(nova);
      this.scene.resize?.(this.aspect);
    }
  }

  start() {
    this.renderer.setAnimationLoop(() => {
      const bruto = this.clock.getDelta();
      const dt = Math.min(bruto, 0.05);
      const t = this.clock.elapsedTime;
      this._ajustarResolucao(bruto, t);
      this.scene?.update(dt, t);
      this.scene?.render(this.renderer);
      this.input.endFrame();
    });
  }
}
