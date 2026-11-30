// Ataques dos zumbis que existem no mundo depois de lançados: cuspe de ácido (voa em arco e deixa poça),
// onda de choque (anel que cresce no chão: pular por cima evita), cristais do chão (marca vermelha antes,
// depois os cristais sobem) e o clarão das explosões. Sem sangue: ácido verde, poeira e brasa.
import * as THREE from 'three';
import { som } from '../core/Som.js';

const GRAV = 14;
const ray = new THREE.Raycaster();
const _d = new THREE.Vector3();

const geoBola = new THREE.SphereGeometry(0.16, 10, 8);
const geoPoca = new THREE.CircleGeometry(1, 24);
const geoAnel = new THREE.RingGeometry(0.86, 1, 48);
const geoMarca = new THREE.CircleGeometry(1, 24);
const geoCristal = new THREE.ConeGeometry(0.22, 1.6, 5);

export class Ameacas {
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this.cuspes = [];
    this.pocas = [];
    this.ondas = [];
    this.espinhos = [];
    this.claroes = [];
    // uma luz de clarão fixa, reaproveitada (criar luz nova a cada explosão faz o jogo recompilar e engasgar)
    this.luzClarao = new THREE.PointLight(0xff8a30, 0, 16, 2);
    this.luzClarao.userData.fixa = true;
    scene.add(this.luzClarao);
  }

  // de: boca (Vector3), alvo: {x, y, z}, cfg: { velocidade, dano, leque, cor, poca }
  cuspe(de, alvo, cfg) {
    const n = cfg.leque ?? 1;
    const dx = alvo.x - de.x, dz = alvo.z - de.z;
    const dist = Math.hypot(dx, dz) || 1;
    const T = Math.max(0.35, dist / cfg.velocidade);
    for (let i = 0; i < n; i++) {
      const giro = (i - (n - 1) / 2) * 0.22;
      const c = Math.cos(giro), s = Math.sin(giro);
      const vx = (dx * c - dz * s) / T, vz = (dx * s + dz * c) / T;
      const vy = (alvo.y - de.y) / T + 0.5 * GRAV * T;
      const cor = cfg.cor ?? 0x9aff3a;
      const m = new THREE.Mesh(geoBola, new THREE.MeshStandardMaterial({ color: 0x1a2a0a, emissive: cor, emissiveIntensity: 1.6 }));
      m.position.copy(de);
      this.scene.add(m);
      this.cuspes.push({ m, vel: new THREE.Vector3(vx, vy, vz), cfg, cor, vida: 3 });
    }
  }

  poca(x, z, cfg, cor) {
    const m = new THREE.Mesh(geoPoca, new THREE.MeshStandardMaterial({ color: 0x0a1a04, emissive: cor, emissiveIntensity: 0.7, transparent: true, opacity: 0.75, roughness: 0.1, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.04, z);
    m.scale.setScalar(0.2);
    this.scene.add(m);
    this.pocas.push({ m, x, z, raio: cfg.raio, dps: cfg.dps, vida: cfg.duracao, total: cfg.duracao, tique: 0, cor });
  }

  // anel que cresce a partir de pos até cfg.raio
  onda(pos, cfg) {
    const m = new THREE.Mesh(geoAnel, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, 0.08, pos.z);
    this.scene.add(m);
    this.ondas.push({ m, x: pos.x, z: pos.z, r: 0.5, cfg, acertou: false });
  }

  // cristais que brotam: marca vermelha pulsando no chão e, depois do atraso, os cristais sobem
  espinho(x, z, cfg) {
    const marca = new THREE.Mesh(geoMarca, new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: 0.35, depthWrite: false }));
    marca.rotation.x = -Math.PI / 2;
    marca.position.set(x, 0.05, z);
    marca.scale.setScalar(cfg.raio);
    const cristais = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x5a0a10, emissive: 0xff2030, emissiveIntensity: 1.5, flatShading: true });
    for (let i = 0; i < 6; i++) {
      const c = new THREE.Mesh(geoCristal, mat);
      const a = (i / 6) * Math.PI * 2;
      c.position.set(Math.cos(a) * cfg.raio * 0.5 * (i % 2 ? 1 : 0.3), 0, Math.sin(a) * cfg.raio * 0.5 * (i % 2 ? 1 : 0.3));
      c.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6);
      c.scale.y = 0.8 + Math.random() * 0.8;
      cristais.add(c);
    }
    cristais.position.set(x, -1.8, z);
    this.scene.add(marca, cristais);
    this.espinhos.push({ marca, cristais, x, z, cfg, t: 0, acertou: false });
  }

  // clarão de explosão (luz que some rápido) + partículas
  clarao(pos, raio) {
    this.luzClarao.position.set(pos.x, 1.2, pos.z);
    this.luzClarao.distance = raio * 4;
    this.claroes = [{ vida: 0.35 }];
    const p = { x: pos.x, y: 1, z: pos.z };
    this.fx._emitir(p, 60, 0xff8a30, { forca: raio * 3, subida: 4, vida: 0.6, espalha: 1 });
    this.fx._emitir(p, 40, 0x5a5048, { forca: raio * 2, subida: 2.5, vida: 1.1, espalha: 1.2 });
    this.onda(pos, { raio: raio * 1.1, velocidade: 22, dano: 0 });
  }

  // player: Player; solidos: malhas do cenário. Devolve eventos de dano para a cena (HUD e tremor).
  update(dt, player, solidos) {
    const golpes = [];
    const corpo = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z);
    // cuspes
    for (const c of this.cuspes) {
      c.vida -= dt;
      const p = c.m.position;
      c.vel.y -= GRAV * dt;
      _d.copy(c.vel).normalize();
      const passo = c.vel.length() * dt;
      ray.set(p, _d);
      ray.far = passo;
      const bateu = ray.intersectObjects(solidos, false)[0];
      p.addScaledVector(c.vel, dt);
      if (Math.random() < 0.6) this.fx._emitir(p, 1, c.cor, { forca: 0.3, subida: 0.2, vida: 0.3, espalha: 0.1 });
      if (player.alive && p.distanceTo(corpo) < 0.75) {
        if (player.takeDamage(c.cfg.dano, p)) golpes.push({ de: p.clone(), tipo: 'acido' });
        som.respingo(p);
        this.fx._emitir(p, 14, c.cor, { forca: 3, subida: 1.5, vida: 0.4 });
        c.vida = 0;
      } else if (bateu) {
        this.fx._emitir(bateu.point, 12, c.cor, { forca: 3, subida: 1.5, vida: 0.4 });
        som.respingo(bateu.point);
        c.vida = 0;
      } else if (p.y <= 0.05) {
        if (c.cfg.poca) this.poca(p.x, p.z, c.cfg.poca, c.cor);
        som.respingo(p);
        this.fx._emitir(p, 10, c.cor, { forca: 2.5, subida: 1, vida: 0.4 });
        c.vida = 0;
      }
    }
    this.cuspes = this.cuspes.filter((c) => (c.vida > 0 ? true : (this.scene.remove(c.m), c.m.material.dispose(), false)));

    // poças: queimam quem pisa (um tique a cada meio segundo) e somem aos poucos
    for (const pc of this.pocas) {
      pc.vida -= dt;
      const k = Math.min(1, (pc.total - pc.vida) / 0.25);
      pc.m.scale.setScalar(pc.raio * k);
      pc.m.material.opacity = 0.75 * Math.min(1, pc.vida / 0.8);
      pc.tique -= dt;
      if (pc.tique <= 0 && player.alive && player.pos.y < 0.3 && Math.hypot(player.pos.x - pc.x, player.pos.z - pc.z) < pc.raio) {
        pc.tique = 0.5;
        if (player.takeDamage(pc.dps * 0.5, null)) golpes.push({ tipo: 'acido' });
      }
      if (Math.random() < 0.15) this.fx._emitir({ x: pc.x + (Math.random() - 0.5) * pc.raio, y: 0.1, z: pc.z + (Math.random() - 0.5) * pc.raio }, 1, pc.cor, { forca: 0.2, subida: 0.6, vida: 0.5 });
    }
    this.pocas = this.pocas.filter((pc) => (pc.vida > 0 ? true : (this.scene.remove(pc.m), pc.m.material.dispose(), false)));

    // ondas de choque: só pega quem está no chão quando o anel passa
    for (const o of this.ondas) {
      o.r += o.cfg.velocidade * dt;
      o.m.scale.setScalar(o.r);
      o.m.material.opacity = 0.85 * (1 - o.r / o.cfg.raio);
      const d = Math.hypot(player.pos.x - o.x, player.pos.z - o.z);
      if (o.cfg.dano && !o.acertou && player.alive && player.pos.y < 0.45 && Math.abs(d - o.r) < 0.7) {
        o.acertou = true;
        if (player.takeDamage(o.cfg.dano, { x: o.x, z: o.z })) golpes.push({ tipo: 'onda', dir: { x: (player.pos.x - o.x) / (d || 1), z: (player.pos.z - o.z) / (d || 1) } });
      }
      if (Math.random() < 0.5) { const a = Math.random() * Math.PI * 2; this.fx.poeira({ x: o.x + Math.cos(a) * o.r, y: 0.1, z: o.z + Math.sin(a) * o.r }); }
    }
    this.ondas = this.ondas.filter((o) => (o.r < o.cfg.raio ? true : (this.scene.remove(o.m), o.m.material.dispose(), false)));

    // cristais do chão
    for (const e of this.espinhos) {
      e.t += dt;
      const atraso = e.cfg.atraso;
      if (e.t < atraso) {
        e.marca.material.opacity = 0.25 + Math.abs(Math.sin(e.t * 14)) * 0.35;
      } else {
        const k = Math.min(1, (e.t - atraso) / 0.12);
        const desce = e.t > atraso + 0.7 ? Math.min(1, (e.t - atraso - 0.7) / 0.3) : 0;
        e.cristais.position.y = -1.8 + k * 1.9 - desce * 1.9;
        e.marca.material.opacity = 0.6 * (1 - desce);
        if (!e.acertou && k > 0.5) {
          e.acertou = true;
          this.fx._emitir({ x: e.x, y: 0.3, z: e.z }, 16, 0xff3040, { forca: 3, subida: 3, vida: 0.4 });
          som.espinho({ x: e.x, y: 0.4, z: e.z });
          if (player.alive && player.pos.y < 1.2 && Math.hypot(player.pos.x - e.x, player.pos.z - e.z) < e.cfg.raio) {
            if (player.takeDamage(e.cfg.dano, { x: e.x, z: e.z })) golpes.push({ tipo: 'cristal' });
          }
        }
      }
    }
    this.espinhos = this.espinhos.filter((e) => {
      if (e.t < e.cfg.atraso + 1.05) return true;
      this.scene.remove(e.marca, e.cristais);
      e.marca.material.dispose();
      return false;
    });

    for (const c of this.claroes) { c.vida -= dt; this.luzClarao.intensity = 80 * Math.max(0, c.vida / 0.35); }
    this.claroes = this.claroes.filter((c) => c.vida > 0);
    return golpes;
  }
}
