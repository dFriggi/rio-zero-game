// Efeitos do combate: faíscas e poeira (sem sangue, como pede o GDD), rastro das balas e o controle do tempo
// (parada curta no impacto). Tudo reaproveita buffers: nada é criado por tiro.
import * as THREE from 'three';

const MAX = 600;

export class Efeitos {
  constructor(scene) {
    this.scene = scene;
    // partículas: posição, velocidade, vida e cor por ponto
    this.pos = new Float32Array(MAX * 3);
    this.cor = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.vida = new Float32Array(MAX);
    this.vidaMax = new Float32Array(MAX);
    this.prox = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.cor, 3));
    this.pontos = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, depthWrite: false }));
    this.pontos.frustumCulled = false;
    scene.add(this.pontos);
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -999;

    // rastros de bala (linhas curtas que somem em ~70 ms)
    this.rastros = Array.from({ length: 12 }, () => {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0 }));
      l.frustumCulled = false;
      scene.add(l);
      return { l, vida: 0 };
    });
    this.proxRastro = 0;

    // tempo: parada (segundos reais com o jogo parado)
    this.parada = 0;
  }

  _emitir(p, n, cor, { forca = 4, subida = 2, vida = 0.5, espalha = 0.05 } = {}) {
    const c = new THREE.Color(cor);
    for (let k = 0; k < n; k++) {
      const i = this.prox;
      this.prox = (this.prox + 1) % MAX;
      this.pos[i * 3] = p.x + (Math.random() - 0.5) * espalha;
      this.pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * espalha;
      this.pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * espalha;
      this.vel[i * 3] = (Math.random() - 0.5) * forca;
      this.vel[i * 3 + 1] = Math.random() * subida + subida * 0.3;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * forca;
      const tom = 0.75 + Math.random() * 0.5;
      this.cor[i * 3] = c.r * tom; this.cor[i * 3 + 1] = c.g * tom; this.cor[i * 3 + 2] = c.b * tom;
      this.vida[i] = this.vidaMax[i] = vida * (0.6 + Math.random() * 0.6);
    }
  }

  faiscas(p) { this._emitir(p, 10, 0xffd27a, { forca: 6, subida: 2.5, vida: 0.3 }); }
  poeira(p) { this._emitir(p, 6, 0x8f8a7c, { forca: 2, subida: 1, vida: 0.6 }); }
  acertoZumbi(p, cabeca) { this._emitir(p, cabeca ? 16 : 9, cabeca ? 0x9fbf6a : 0x5f6b4e, { forca: cabeca ? 5 : 3, subida: 2, vida: 0.45 }); }
  queda(p) { this._emitir({ x: p.x, y: 0.4, z: p.z }, 26, 0x7a7466, { forca: 4, subida: 2.6, vida: 0.8, espalha: 0.8 }); }
  brasas(p) { this._emitir(p, 2, 0xff7a20, { forca: 0.6, subida: 1.4, vida: 0.5, espalha: 0.6 }); }

  rastro(de, ate) {
    const r = this.rastros[this.proxRastro];
    this.proxRastro = (this.proxRastro + 1) % this.rastros.length;
    const a = r.l.geometry.attributes.position;
    a.setXYZ(0, de.x, de.y, de.z);
    a.setXYZ(1, ate.x, ate.y, ate.z);
    a.needsUpdate = true;
    r.vida = 0.07;
    r.l.material.opacity = 0.9;
  }

  // parada curta no impacto (o jogo congela por alguns milissegundos)
  parar(seg) { this.parada = Math.max(this.parada, seg); }

  // Recebe o dt real e devolve o dt do jogo (0 na parada).
  escalaTempo(dt) {
    if (this.parada > 0) { this.parada -= dt; return 0; }
    return dt;
  }

  update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.vida[i] <= 0) continue;
      this.vida[i] -= dt;
      if (this.vida[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= 12 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] = Math.max(0.02, this.pos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.pontos.geometry.attributes.position.needsUpdate = true;
    this.pontos.geometry.attributes.color.needsUpdate = true;
    for (const r of this.rastros) {
      if (r.vida <= 0) continue;
      r.vida -= dt;
      r.l.material.opacity = Math.max(0, r.vida / 0.07) * 0.9;
    }
  }
}
