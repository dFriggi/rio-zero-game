// Caramelo: o vira-lata que o Rafael pode resgatar em Santa Teresa (fase 3). Todo em código: corpo em cápsula,
// peito, pescoço, cabeça com focinho escuro e nariz, orelhas caídas, rabo de dois segmentos e quatro patas
// com articulação. Estados:
//   preso      sentado, amarrado num poste, chorando (espera o Rafael soltar)
//   seguindo   com o Rafael andando vai atrás e ao lado; com ele parado vem para a frente e senta à vista
//   atacando   corre até um zumbi que está caçando o Rafael e morde (tira vida e segura o zumbi um instante)
//   pulando    o salto do sacrifício (fase 5)
//   morto      deitado de lado
// Os zumbis não miram nele: ele só morre no momento da história.
// Nas cutscenes ele entra só como modelo (criarModeloCaramelo), no colo de alguém, animado por animarNoColo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { comContorno } from './Humanoid.js';
import { material } from '../world/texturasDetalhe.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });

// Materiais no mesmo estilo do elenco: pelo com textura e relevo e o contorno de luz (comContorno). Feitos na
// primeira vez que o modelo é montado (a textura precisa do canvas) e divididos entre todos os Caramelos.
let M = null;
function materiais() {
  if (M) return M;
  const pelo = (c) => comContorno(material('peloCao', { cor: c, repetir: [2, 2], aspereza: 0.95, relevo: 0.6 }));
  const liso = (c, o = {}) => comContorno(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o }));
  M = {
    pelo: pelo(0xc8823a), dorso: pelo(0xa8662a), claro: pelo(0xe6b47a), branco: pelo(0xf2e8d8), escuro: pelo(0x6a3a1a),
    nariz: liso(0x141010, { roughness: 0.3 }), olho: liso(0x2a160a, { roughness: 0.15 }), brilho: liso(0xffffff, { roughness: 0.2 }),
    boca: liso(0x3a1a14), lingua: liso(0xd8707a, { roughness: 0.5 }), orelhaDentro: liso(0xc89080),
    coleira: liso(0x8a1e1e, { roughness: 0.6 }), plaquinha: liso(0xd8b25a, { metalness: 0.8, roughness: 0.3 }), unha: liso(0x3a3430, { roughness: 0.5 }),
  };
  return M;
}

function peca(g, m, x = 0, y = 0, z = 0, [rx, ry, rz] = [0, 0, 0]) {
  const k = new THREE.Mesh(g, m);
  k.position.set(x, y, z);
  k.rotation.set(rx, ry, rz);
  k.castShadow = true;
  return k;
}
const arred = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 2, r);
const caps = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 10);

// O vira-lata caramelo: dorso mais escuro, peito e ponta do rabo brancos, máscara escura no focinho, pintas claras
// em cima dos olhos, orelhas meio caídas (dobram na ponta), rabo enrolado para cima, meia branca nas patas da
// frente, dedos e unhas, e a coleira vermelha com a plaquinha
function criarModelo() {
  const m = materiais();
  const g = new THREE.Group();
  const corpo = new THREE.Group();
  corpo.position.y = 0.42;
  corpo.add(
    peca(caps(0.15, 0.42), m.pelo, 0, 0, 0, [Math.PI / 2, 0, 0]),
    peca(caps(0.12, 0.36), m.claro, 0, -0.05, 0.02, [Math.PI / 2, 0, 0]),
    peca(arred(0.28, 0.26, 0.2, 0.08), m.pelo, 0, 0.03, 0.27),                        // peito
    peca(arred(0.19, 0.2, 0.06, 0.03), m.branco, 0, -0.01, 0.355),                     // mancha branca do peito
  );
  const dorso = peca(caps(0.11, 0.36), m.dorso, 0, 0.075, -0.01, [Math.PI / 2, 0, 0]);
  dorso.scale.set(1.05, 1, 0.55);
  corpo.add(dorso);
  // tufos do peito e anca das patas de trás
  [[-0.05, -0.12, 0.34, 0.3], [0.04, -0.13, 0.345, -0.2], [0, -0.14, 0.33, 0]].forEach(([x, y, z, rz]) => corpo.add(peca(arred(0.06, 0.07, 0.05, 0.02), m.branco, x, y, z, [0.3, 0, rz])));
  [-1, 1].forEach((l) => corpo.add(peca(arred(0.08, 0.2, 0.2, 0.07), m.pelo, l * 0.105, -0.03, -0.2)));

  // pescoço, coleira com a plaquinha e cabeça
  const pescoco = new THREE.Group();
  pescoco.position.set(0, 0.12, 0.33);
  pescoco.add(
    peca(caps(0.085, 0.12), m.pelo, 0, 0.06, 0.03),
    peca(arred(0.1, 0.12, 0.05, 0.02), m.branco, 0, 0.02, 0.1),                         // garganta
    peca(new THREE.TorusGeometry(0.09, 0.02, 6, 16), m.coleira, 0, 0.04, 0.03, [Math.PI / 2, 0, 0]),
    peca(new THREE.TorusGeometry(0.012, 0.004, 4, 8), m.plaquinha, 0, 0.012, 0.125),
    peca(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 14), m.plaquinha, 0, -0.022, 0.127, [Math.PI / 2, 0, 0]),
  );
  const cabeca = new THREE.Group();
  cabeca.position.set(0, 0.17, 0.08);
  cabeca.add(
    peca(arred(0.2, 0.18, 0.2, 0.07), m.pelo),
    peca(arred(0.1, 0.05, 0.12, 0.025), m.dorso, 0, 0.075, -0.02),                     // topo da cabeça mais escuro
    peca(arred(0.12, 0.075, 0.14, 0.035), m.pelo, 0, -0.025, 0.14),                    // focinho
    peca(arred(0.1, 0.04, 0.12, 0.018), m.claro, 0, -0.07, 0.135),                     // queixo
    peca(arred(0.105, 0.065, 0.06, 0.025), m.escuro, 0, -0.022, 0.19),                 // máscara escura na ponta
    peca(arred(0.058, 0.036, 0.035, 0.013), m.nariz, 0, -0.002, 0.222),
  );
  [-1, 1].forEach((l) => {
    cabeca.add(
      peca(arred(0.009, 0.01, 0.006, 0.003), m.boca, l * 0.013, -0.006, 0.24),         // narina
      peca(arred(0.085, 0.08, 0.08, 0.03), m.claro, l * 0.075, -0.04, 0.06),           // bochecha
      peca(arred(0.045, 0.045, 0.02, 0.015), m.olho, l * 0.055, 0.028, 0.1),
      peca(arred(0.012, 0.012, 0.006, 0.004), m.brilho, l * 0.055 + 0.01, 0.04, 0.111),
      peca(arred(0.038, 0.018, 0.012, 0.006), m.claro, l * 0.055, 0.068, 0.1),          // pinta clara em cima do olho
    );
    // orelha meio caída: a base em pé e a ponta dobrada para a frente
    const orelha = new THREE.Group();
    orelha.position.set(l * 0.075, 0.08, -0.02);
    orelha.rotation.z = l * -0.5;
    orelha.add(
      peca(arred(0.075, 0.075, 0.03, 0.012), m.pelo, 0, 0.035, 0),
      peca(arred(0.045, 0.055, 0.008, 0.004), m.orelhaDentro, 0, 0.035, 0.017),
      peca(arred(0.07, 0.06, 0.022, 0.01), m.escuro, 0, 0.055, 0.045, [1.95, 0, 0]),
    );
    cabeca.add(orelha);
  });
  // boca (abre ao latir) com a língua de fora
  const boca = peca(arred(0.08, 0.016, 0.09, 0.006), m.boca, 0, -0.075, 0.15);
  boca.add(peca(arred(0.045, 0.01, 0.07, 0.005), m.lingua, 0.012, -0.012, 0.035, [0.25, 0, 0]));
  cabeca.add(boca);
  pescoco.add(cabeca);
  corpo.add(pescoco);

  // rabo enrolado para cima, com a ponta branca (três segmentos, abana)
  const rabo = new THREE.Group();
  rabo.position.set(0, 0.08, -0.34);
  rabo.add(
    peca(caps(0.042, 0.11), m.pelo, 0, 0.05, -0.04, [-0.6, 0, 0]),
    peca(caps(0.04, 0.09), m.dorso, 0, 0.15, -0.06, [-0.05, 0, 0]),
    peca(caps(0.045, 0.07), m.branco, 0, 0.23, -0.02, [0.9, 0, 0]),
  );
  corpo.add(rabo);
  g.add(corpo);

  // patas: coxa (pivô) → canela (pivô) → pata com três dedos e unhas; meia branca nas da frente
  const patas = [[-0.09, 0.26], [0.09, 0.26], [-0.09, -0.24], [0.09, -0.24]].map(([x, z], i) => {
    const frente = i < 2;
    const p = new THREE.Group();
    p.position.set(x, 0.4, z);
    p.add(peca(caps(frente ? 0.052 : 0.058, 0.12), m.pelo, 0, -0.1, 0));
    const baixo = new THREE.Group();
    baixo.position.y = -0.2;
    baixo.add(peca(caps(0.04, 0.12), frente ? m.claro : m.pelo, 0, -0.08, 0));
    const pe = frente ? m.branco : m.claro;
    baixo.add(peca(arred(0.085, 0.05, 0.1, 0.022), pe, 0, -0.17, 0.02));
    [-0.026, 0, 0.026].forEach((dx) => baixo.add(
      peca(arred(0.026, 0.035, 0.04, 0.012), pe, dx, -0.178, 0.072),
      peca(arred(0.01, 0.01, 0.014, 0.004), m.unha, dx, -0.19, 0.094),
    ));
    p.add(baixo);
    p.userData.baixo = baixo;
    g.add(p);
    return p;
  });
  g.userData = { corpo, cabeca, pescoco, rabo, patas, boca };
  return g;
}

export const criarModeloCaramelo = criarModelo;

// No colo: patas soltas para baixo (as de trás um pouco dobradas), respirando, rabo abanando, cabeça virando para
// quem fala (olhar: giro em radianos, no espaço do cachorro) e latindo quando ouve o nome (latido > 0).
export function animarNoColo(mesh, t, { olhar = 0, latido = 0 } = {}) {
  const u = mesh.userData;
  u.patas.forEach((p, i) => {
    p.rotation.x = i < 2 ? -0.15 : -0.05 + Math.sin(t * 1.1 + i) * 0.04;
    p.userData.baixo.rotation.x = i < 2 ? 0.15 : 0.35;
  });
  u.corpo.position.y = 0.42 + Math.sin(t * 2.4) * 0.006;
  u.rabo.rotation.y = Math.sin(t * (latido > 0 ? 17 : 9)) * (latido > 0 ? 0.75 : 0.45);
  u.pescoco.rotation.y += (olhar - u.pescoco.rotation.y) * 0.08;
  u.cabeca.rotation.x += ((latido > 0 ? -0.35 : 0.12 + Math.sin(t * 1.3) * 0.05) - u.cabeca.rotation.x) * 0.15;
  u.boca.position.y = -0.07 - (latido > 0 && Math.sin(t * 28) > 0 ? 0.03 : 0);
}

export class Caramelo {
  constructor(scene, x, z, estado = 'seguindo') {
    this.scene = scene;
    this.mesh = criarModelo();
    this.pos = this.mesh.position;
    this.pos.set(x, 0, z);
    scene.add(this.mesh);
    this.estado = estado;
    this.alvo = null;
    this.mordida = 0;
    this.latido = 0;
    this.fase = Math.random() * 6;
    this.pulo = 0;
    if (estado === 'preso') {
      // poste com a corda
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.4, 8), mat(0x4a3a2a));
      poste.position.set(x + 0.6, 0.7, z);
      const corda = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 5), mat(0xb8a888));
      corda.rotation.z = Math.PI / 2.4;
      corda.position.set(x + 0.32, 0.55, z);
      this.amarras = [poste, corda];
      scene.add(poste, corda);
    }
  }

  soltar() {
    this.estado = 'seguindo';
    this.amarras?.forEach((o) => this.scene.remove(o));
    this.amarras = null;
    this.latido = 0.6;
  }

  // Salto do sacrifício na direção de um ponto (o zumbi que ia acertar o Rafael).
  pular(ponto) {
    this.estado = 'pulando';
    this.pulo = 0;
    this.de = this.pos.clone();
    this.para = new THREE.Vector3(ponto.x, 0, ponto.z);
  }

  // ctx: { player, zombies (vivos), world }
  update(dt, t, { player, zombies = [], world }) {
    const u = this.mesh.userData;
    let velocidade = 0;
    if (this.estado === 'morto') { this.abano = Math.max(0, (this.abano ?? 0) - dt); return this._pose(t, 0, true); }
    if (this.estado === 'preso') {
      u.cabeca.rotation.x = 0.3 + Math.sin(t * 3) * 0.08;   // cabeça baixa, chorando
      return this._pose(t, 0, false, true);
    }
    if (this.estado === 'pulando') {
      this.pulo = Math.min(1, this.pulo + dt * 1.8);
      this.pos.lerpVectors(this.de, this.para, this.pulo);
      this.pos.y = Math.sin(this.pulo * Math.PI) * 0.9;
      this.mesh.rotation.y = Math.atan2(this.para.x - this.de.x, this.para.z - this.de.z);
      if (this.pulo >= 1) this.estado = 'morto';
      return this._pose(t, 1.5);
    }

    const dPlayer = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z);
    // escolhe um zumbi que esteja caçando o Rafael e perto dele
    if (!this.alvo || this.alvo.morto || dPlayer > 16) {
      this.alvo = null;
      let melhor = 9;
      for (const z of zombies) {
        if (z.morto || z.estado !== 'cacando') continue;
        const d = Math.hypot(z.pos.x - player.pos.x, z.pos.z - player.pos.z);
        if (d < melhor) { melhor = d; this.alvo = z; }
      }
    }
    this.estado = this.alvo ? 'atacando' : 'seguindo';

    let tx, tz;
    if (this.alvo) {
      tx = this.alvo.pos.x; tz = this.alvo.pos.z;
      const d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
      if (d < 1.1) {
        this.mordida -= dt;
        if (this.mordida <= 0) {
          this.mordida = 0.9;
          const dir = { x: (tx - this.pos.x) / (d || 1), z: (tz - this.pos.z) / (d || 1) };
          if (this.alvo.hit(15, dir, { forca: 0.8 })) this.abate = this.alvo;   // a ArenaScene conta o abate
          this.alvo.atordoado = Math.max(this.alvo.atordoado, 0.5);
          this.latido = 0.25;
        }
      } else velocidade = 9;
    } else {
      // andando, ele vai atrás e ao lado do Rafael; com o Rafael parado um instante, ele vem para a frente,
      // um pouco de lado, e senta olhando para ele (fica à vista da câmera em primeira pessoa)
      const sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
      const andando = Math.hypot(player.vel?.x ?? 0, player.vel?.z ?? 0) > 0.6;
      this.paradoT = andando ? 0 : (this.paradoT ?? 0) + dt;
      if (this.paradoT > 0.9) {
        tx = player.pos.x - sy * 2.3 + cy * 0.7;
        tz = player.pos.z - cy * 2.3 - sy * 0.7;
      } else {
        tx = player.pos.x + sy * 1.8 + cy * 1.1;
        tz = player.pos.z + cy * 1.8 - sy * 1.1;
      }
      const d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
      velocidade = d > 6 ? 9 : d > 0.6 ? 4 : 0;
      if (velocidade === 0 && this.paradoT > 0.9) {
        // sentado na frente: vira para o Rafael e levanta a cabeça
        let diff = Math.atan2(player.pos.x - this.pos.x, player.pos.z - this.pos.z) - this.mesh.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        this.mesh.rotation.y += diff * (1 - Math.exp(-6 * dt));
      }
    }
    if (velocidade > 0) {
      const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz) || 1;
      this.pos.x += (dx / d) * velocidade * dt;
      this.pos.z += (dz / d) * velocidade * dt;
      let alvoGiro = Math.atan2(dx, dz), diff = alvoGiro - this.mesh.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.mesh.rotation.y += diff * (1 - Math.exp(-10 * dt));
      world?.resolve(this.pos, 0.35);
    }
    this.latido = Math.max(0, this.latido - dt);
    this._pose(t, velocidade / 4, false, velocidade === 0 && !this.alvo);
  }

  _pose(t, corrida, deitado = false, sentado = false) {
    const u = this.mesh.userData;
    const c = t * (corrida > 1 ? 16 : 10) + this.fase;
    if (deitado) {
      this.mesh.rotation.z = Math.PI / 2;
      this.pos.y = 0.15;
      // abano: segundos em que o rabo ainda mexe, fraco, antes de parar (a cena do sacrifício liga)
      u.rabo.rotation.y = (this.abano ?? 0) > 0 ? Math.sin(t * 7) * 0.35 * Math.min(1, this.abano) : 0;
      return;
    }
    u.patas.forEach((p, i) => {
      const s = Math.sin(c + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7 * Math.min(1, corrida);
      p.rotation.x = s;
      p.userData.baixo.rotation.x = Math.max(0, -s) * 0.8;
    });
    // sentado: patas de trás dobradas e corpo inclinado
    u.corpo.rotation.x = sentado ? -0.5 : 0;
    u.corpo.position.y = sentado ? 0.36 : 0.42 + Math.abs(Math.sin(c)) * 0.03 * Math.min(1, corrida);
    if (sentado) { u.patas[2].rotation.x = u.patas[3].rotation.x = -1.2; }
    u.rabo.rotation.y = Math.sin(t * (this.estado === 'preso' ? 4 : 12)) * (this.estado === 'preso' ? 0.2 : 0.6);
    u.boca.position.y = -0.07 - (this.latido > 0 ? 0.03 : 0);
    // sentado na frente do Rafael ele olha para cima, para a câmera
    const olhaCima = sentado && (this.paradoT ?? 0) > 0.9 ? -0.22 : 0;
    if (this.estado !== 'preso') u.cabeca.rotation.x = this.latido > 0 ? -0.25 : olhaCima + Math.sin(t * 2) * 0.05;
  }

  remove() {
    this.scene.remove(this.mesh);
    this.amarras?.forEach((o) => this.scene.remove(o));
  }
}
