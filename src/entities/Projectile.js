// Virote da besta: voa rápido, cai um pouco com a gravidade e acerta o que estiver no caminho entre um quadro e o
// outro (teste de segmento com raycast, para não atravessar nada mesmo em alta velocidade).
// Quando acerta, crava: na parede e no chão fica espetado e pode ser recolhido (passe por cima); no zumbi fica
// preso no corpo e cai no chão quando ele some. Haste de madeira, ponta de aço e duas penas vermelhas.
import * as THREE from 'three';

const geoHaste = new THREE.CylinderGeometry(0.011, 0.011, 0.5, 6).rotateX(Math.PI / 2);
const geoPonta = new THREE.ConeGeometry(0.022, 0.07, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.28);
const geoPena = new THREE.PlaneGeometry(0.05, 0.09).rotateX(Math.PI / 2).translate(0, 0, 0.2);
const matHaste = new THREE.MeshStandardMaterial({ color: 0xc8a878, roughness: 0.8, emissive: 0x3a2a14, emissiveIntensity: 0.5 });
const matPonta = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.7, roughness: 0.35 });
const matPena = new THREE.MeshStandardMaterial({ color: 0xc02a20, side: THREE.DoubleSide, roughness: 0.9, emissive: 0x501008, emissiveIntensity: 0.6 });
const ray = new THREE.Raycaster();
const _dir = new THREE.Vector3();
const _alvo = new THREE.Vector3();

export function modeloVirote() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geoHaste, matHaste), new THREE.Mesh(geoPonta, matPonta));
  const a = new THREE.Mesh(geoPena, matPena), b = new THREE.Mesh(geoPena, matPena);
  a.rotation.z = Math.PI / 2;
  g.add(a, b);
  g.traverse((o) => { o.castShadow = false; });
  return g;
}

export class Projectile {
  // opts: { velocidade, gravidade, dano, vida }
  constructor(scene, origin, dir, { velocidade = 70, gravidade = 5, dano = 50, vida = 2.5 } = {}) {
    this.scene = scene;
    this.mesh = modeloVirote();
    this.mesh.position.copy(origin);
    this.vel = dir.clone().multiplyScalar(velocidade);
    this.gravidade = gravidade;
    this.damage = dano;
    this.life = vida;
    this.alive = true;
    this.cravado = null;             // 'chao' | 'zumbi' quando parou
    this.atravessados = new Set();   // zumbis já atravessados (tiro perfurante)
    this._olhar();
    scene.add(this.mesh);
  }

  _olhar() {
    // a ponta do modelo aponta para -z: lookAt de um Object3D aponta +z, então olha para trás do voo
    this.mesh.lookAt(_alvo.copy(this.mesh.position).sub(this.vel));
  }

  // alvos: objetos para o raycast (zumbis vivos + sólidos). Devolve a interseção do quadro, se houver.
  update(dt, alvos) {
    if (this.cravado) return null;
    const p = this.mesh.position;
    this.vel.y -= this.gravidade * dt;
    const passo = this.vel.length() * dt;
    _dir.copy(this.vel).normalize();
    ray.set(p, _dir);
    ray.far = passo;
    const hits = ray.intersectObjects(alvos, true);
    const hit = hits.find((h) => !this.atravessados.has(zumbiDe(h.object)));
    if (hit) return hit;
    p.addScaledVector(this.vel, dt);
    this._olhar();
    // bateu no chão: crava inclinado, com metade da haste para fora
    if (p.y <= 0.03) {
      p.y = 0.03;
      this.cravar('chao');
      return null;
    }
    this.life -= dt;
    if (this.life <= 0) this.alive = false;
    return null;
  }

  // para o virote no ponto do impacto. zumbi: fica preso no corpo dele (anda junto)
  cravar(tipo, ponto = null, zumbiMesh = null) {
    this.cravado = tipo;
    if (ponto) this.mesh.position.copy(ponto).addScaledVector(_dir.copy(this.vel).normalize(), 0.12);
    if (zumbiMesh) zumbiMesh.attach(this.mesh);
    this.life = tipo === 'zumbi' ? Infinity : 40;
  }

  remove() {
    this.mesh.parent?.remove(this.mesh);
  }
}

// Sobe pelos pais até achar o zumbi dono do objeto (ou null se for cenário).
export function zumbiDe(obj) {
  for (let o = obj; o; o = o.parent) if (o.userData?.entidade) return o.userData.entidade;
  return null;
}
