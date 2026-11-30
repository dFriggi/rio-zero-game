// Jeito de lutar de cada tipo de zumbi e dos chefes. Cada comportamento roda enquanto o zumbi está caçando:
//   update(z, dt, t, c) devolve false para usar o padrão (andar até o Rafael e bater) ou um número 0..1
//   (quanto ele está andando) quando ele mesmo cuidou do movimento e do ataque.
//   c = { player, dist, pdx, pdz, world }
// Tudo que a cena precisa fazer (cuspe, explosão, onda de choque, chamar a horda, tremor da câmera) sai como
// evento em z.eventos; a ArenaScene e o sistema de ameaças (systems/Ameacas.js) tratam.
// Todo ataque tem aviso: uma pose clara e, no caso do chão, uma marca antes do dano.
import * as THREE from 'three';
import { reassentarTopo } from './andar.js';

const _v = new THREE.Vector3();
const face = (z, dx, dz) => { z.mesh.rotation.y = Math.atan2(dx, dz); };
const viu = (z) => z.estado === 'cacando' && z.semVer < 0.5;

function mover(z, tx, tz, v, dt) {
  const dx = tx - z.pos.x, dz = tz - z.pos.z, d = Math.hypot(dx, dz) || 1;
  if (d < 0.3) return 0;
  z.pos.x += (dx / d) * v * dt;
  z.pos.z += (dz / d) * v * dt;
  face(z, dx, dz);
  return Math.min(1, v / z.def.speed);
}

// --- ataques reaproveitados -------------------------------------------------------------------

// Cuspe de ácido (cuspidor, Matriarca, frascos do Vilela): para, enche a garganta e cospe na frente do Rafael.
function cuspir(z, dt, c, cu) {
  z.cuspeT = (z.cuspeT ?? 1 + Math.random() * 1.5) - dt;
  if (z.acao === 'cuspindo') {
    z.acaoT -= dt;
    face(z, c.pdx, c.pdz);
    if (z.acaoT <= 0) {
      z.acao = null;
      z.cuspeT = cu.intervalo * (0.8 + Math.random() * 0.4);
      const boca = z.mesh.userData.head.getWorldPosition(new THREE.Vector3());
      boca.y -= 0.15 * z.mesh.scale.y;
      // mira um pouco à frente de onde ele está indo
      const p = c.player;
      z.eventos.push({ tipo: 'cuspe', de: boca, alvo: { x: p.pos.x + p.vel.x * 0.3, y: p.pos.y + 1.1, z: p.pos.z + p.vel.z * 0.3 }, cfg: cu });
    }
    return 0;
  }
  if (viu(z) && z.cuspeT <= 0 && c.dist > cu.alcance[0] && c.dist < cu.alcance[1] && z.atordoado <= 0) {
    z.acao = 'cuspindo';
    z.acaoT = cu.preparo;
    return 0;
  }
  return false;
}

// Investida (torcedor, Capitão, Paciente Zero): bate o pé, corre em linha reta e, se bater na parede, fica tonto.
function investida(z, dt, c, iv) {
  z.invT = (z.invT ?? 1.5 + Math.random() * 2) - dt;
  if (z.acao === 'preparando') {
    z.acaoT -= dt;
    face(z, c.pdx, c.pdz);
    if (z.acaoT <= 0) {
      const d = c.dist || 1;
      z.acao = 'investindo';
      z.acaoT = iv.duracao;
      z.dirInv = { x: c.pdx / d, z: c.pdz / d };
      z.acertouInv = false;
      z.eventos.push({ tipo: 'tremor', forca: 0.06 * z.mesh.scale.x });
    }
    return 0;
  }
  if (z.acao === 'investindo') {
    z.acaoT -= dt;
    const ax = z.pos.x, az = z.pos.z, passo = iv.velocidade * dt;
    z.pos.x += z.dirInv.x * passo;
    z.pos.z += z.dirInv.z * passo;
    c.world.resolve(z.pos, z.radius);
    face(z, z.dirInv.x, z.dirInv.z);
    const dist = Math.hypot(c.player.pos.x - z.pos.x, c.player.pos.z - z.pos.z);
    if (!z.acertouInv && dist < z.reach + 0.5 && c.player.alive) {
      z.acertouInv = true;
      if (c.player.takeDamage(iv.dano, z.pos)) z.acertou = true;
      z.eventos.push({ tipo: 'empurrar', dir: z.dirInv, forca: iv.empurrao });
    }
    if (Math.hypot(z.pos.x - ax, z.pos.z - az) < passo * 0.35) {
      // bateu em alguma coisa: fica tonto (a blindagem não protege nesse tempo)
      z.acao = 'tonto';
      z.acaoT = 1.7;
      z.invT = iv.intervalo;
      z.eventos.push({ tipo: 'batida', pos: z.pos.clone(), forca: 0.16 * z.mesh.scale.x });
      return 0;
    }
    if (z.acaoT <= 0) { z.acao = null; z.invT = iv.intervalo; }
    return 1;
  }
  if (z.acao === 'tonto') {
    z.acaoT -= dt;
    if (z.acaoT <= 0) z.acao = null;
    return 0;
  }
  if (viu(z) && z.invT <= 0 && c.dist > iv.alcance[0] && c.dist < iv.alcance[1] && z.atordoado <= 0) {
    z.acao = 'preparando';
    z.acaoT = iv.preparo;
    return 0;
  }
  return false;
}

// Onda de choque (Capitão, Paciente Zero): ergue os braços e bate no chão; o anel só pega quem está no chão.
function onda(z, dt, c, cfg, { dupla = false } = {}) {
  z.ondaT = (z.ondaT ?? 2.5) - dt;
  if (z.acao === 'preparaOnda') {
    z.acaoT -= dt;
    face(z, c.pdx, c.pdz);
    if (z.acaoT <= 0) {
      z.eventos.push({ tipo: 'onda', pos: z.pos.clone(), cfg }, { tipo: 'tremor', forca: 0.22 });
      if (dupla && !z.segundaOnda) { z.segundaOnda = true; z.acaoT = 0.65; return 0; }
      z.segundaOnda = false;
      z.acao = 'recuperando';
      z.acaoT = 0.8;
      z.ondaT = cfg.intervalo;
    }
    return 0;
  }
  if (viu(z) && z.ondaT <= 0 && c.dist < cfg.raio * 0.75) {
    z.acao = 'preparaOnda';
    z.acaoT = cfg.preparo;
    return 0;
  }
  return false;
}

// Chamar a horda: grita com os braços para cima e aparecem outros em volta.
function chamar(z, dt, tipos, quantos, duracao = 1.2) {
  if (z.acao === 'chamando') {
    z.acaoT -= dt;
    if (z.acaoT <= 0) {
      z.acao = null;
      z.eventos.push({ tipo: 'invocar', pos: z.pos.clone(), tipos, n: quantos });
    }
    return 0;
  }
  z.acao = 'chamando';
  z.acaoT = duracao;
  z.eventos.push({ tipo: 'grito', pos: z.pos.clone() });
  return 0;
}

// Os chefes chamam o bloco quando a vida passa de cada limite (uma vez por limite).
function blocoPorVida(z, dt, cfg) {
  if (z.acao === 'chamando') return chamar(z, dt, cfg.tipos, cfg.quantos);
  const feitos = z.blocosFeitos ?? 0;
  if (z.acao == null && feitos < cfg.limites.length && z.hp / z.hpMax < cfg.limites[feitos]) {
    z.blocosFeitos = feitos + 1;
    return chamar(z, dt, cfg.tipos, cfg.quantos);
  }
  return false;
}

const recuperar = (z, dt) => {
  if (z.acao !== 'recuperando') return false;
  z.acaoT -= dt;
  if (z.acaoT <= 0) z.acao = null;
  return 0;
};

const ocupado = (r) => r !== false && r !== undefined;

// --- comportamentos --------------------------------------------------------------------------
export const COMPORTAMENTOS = {
  cuspir: {
    update(z, dt, t, c) {
      const cu = z.def.cuspe;
      const r = cuspir(z, dt, c, cu);
      if (ocupado(r)) return r;
      // quando vê o Rafael de longe, não corre até ele: chega até a distância do cuspe e espera o próximo
      if (viu(z) && c.dist > cu.alcance[0] + 1.5 && c.dist < cu.alcance[1] * 0.7) return 0.0001;
      return false;
    },
  },

  investida: {
    update(z, dt, t, c) { return investida(z, dt, c, z.def.investida); },
  },

  explodir: {
    update(z, dt, t, c) {
      const ex = z.def.explosao;
      if (z.acao === 'pavio') {
        z.acaoT -= dt;
        if (z.acaoT <= 0) { z.explodir(); return 0; }
        return mover(z, c.player.pos.x, c.player.pos.z, z.speed * 0.55, dt);
      }
      if (z.estado !== 'cacando') return false;
      if (c.dist < ex.gatilho) {
        z.acao = 'pavio';
        z.acaoT = ex.pavio;
        z.eventos.push({ tipo: 'pavio', pos: z.pos.clone() });
        return 0;
      }
      return mover(z, c.player.pos.x, c.player.pos.z, z.speed, dt);   // nunca bate: só corre e estoura
    },
  },

  invocar: {
    update(z, dt, t, c) {
      const iv = z.def.invocar;
      z.invocarT = (z.invocarT ?? 2.5 + Math.random() * 3) - dt;
      if (z.acao === 'chamando') {
        const r = chamar(z, dt, iv.tipos, iv.quantos);
        if (z.acao == null) { z.invocados = (z.invocados ?? 0) + iv.quantos; z.invocarT = iv.intervalo; }
        return r;
      }
      if (viu(z) && z.invocarT <= 0 && (z.invocados ?? 0) < iv.maximo) return chamar(z, dt, iv.tipos, iv.quantos, iv.grito);
      return false;
    },
  },

  // Mestre-Sala: gira pelo salão até o Rafael, varre em arco de perto e circula em volta esperando a hora.
  mestreSala: {
    update(z, dt, t, c) {
      const d = z.def;
      const furia = z.hp < z.hpMax * 0.33 ? 1.25 : 1;
      let r = blocoPorVida(z, dt, d.bloco);
      if (ocupado(r)) return r;
      r = recuperar(z, dt);
      if (ocupado(r)) return r;
      z.giroT = (z.giroT ?? 2) - dt;
      z.arcoT = (z.arcoT ?? 0) - dt;
      if (z.acao === 'preparaGiro') {
        z.acaoT -= dt;
        z.mesh.rotation.y += dt * 7;
        if (z.acaoT <= 0) {
          z.acao = 'girando';
          z.acaoT = d.giro.duracao;
          const p = c.player;
          const alvo = { x: p.pos.x + p.vel.x * 0.4 - z.pos.x, z: p.pos.z + p.vel.z * 0.4 - z.pos.z };
          const n = Math.hypot(alvo.x, alvo.z) || 1;
          z.dirGiro = { x: alvo.x / n, z: alvo.z / n };
          z.acertouGiro = false;
        }
        return 0;
      }
      if (z.acao === 'girando') {
        z.acaoT -= dt;
        z.pos.x += z.dirGiro.x * d.giro.velocidade * furia * dt;
        z.pos.z += z.dirGiro.z * d.giro.velocidade * furia * dt;
        z.mesh.rotation.y += dt * 24;
        z.eventos.push({ tipo: 'confete', pos: z.pos });
        if (!z.acertouGiro && c.dist < 1.9 && c.player.alive) {
          z.acertouGiro = true;
          if (c.player.takeDamage(d.giro.dano, z.pos)) z.acertou = true;
          z.eventos.push({ tipo: 'empurrar', dir: z.dirGiro, forca: 7 });
        }
        if (z.acaoT <= 0) { z.acao = 'recuperando'; z.acaoT = 0.55; z.giroT = d.giro.intervalo / furia; }
        return 1;
      }
      if (z.acao === 'preparaArco') {
        z.acaoT -= dt;
        face(z, c.pdx, c.pdz);
        if (z.acaoT <= 0) {
          // varrida: pega quem estiver no raio e na frente dele
          const f = { x: Math.sin(z.mesh.rotation.y), z: Math.cos(z.mesh.rotation.y) };
          const ang = Math.acos(Math.max(-1, Math.min(1, (c.pdx * f.x + c.pdz * f.z) / (c.dist || 1))));
          if (c.dist < d.arco.raio && ang < d.arco.angulo && c.player.alive) {
            if (c.player.takeDamage(d.arco.dano, z.pos)) z.acertou = true;
            z.eventos.push({ tipo: 'empurrar', dir: { x: c.pdx / (c.dist || 1), z: c.pdz / (c.dist || 1) }, forca: d.arco.empurrao });
          }
          z.eventos.push({ tipo: 'tremor', forca: 0.08 });
          z.acao = 'recuperando';
          z.acaoT = 0.6;
          z.arcoT = 1.8;
        }
        return 0;
      }
      if (!viu(z)) return false;
      if (c.dist < d.arco.raio * 0.85 && z.arcoT <= 0) { z.acao = 'preparaArco'; z.acaoT = d.arco.preparo / furia; return 0; }
      if (c.dist > 4 && c.dist < 22 && z.giroT <= 0) { z.acao = 'preparaGiro'; z.acaoT = d.giro.preparo; return 0; }
      // circula em volta do Rafael (passo de dança), chegando aos poucos
      z.orbita = z.orbita ?? (Math.random() < 0.5 ? 1 : -1);
      const a = Math.atan2(z.pos.x - c.player.pos.x, z.pos.z - c.player.pos.z) + z.orbita * 0.6;
      const raio = Math.max(2.2, c.dist - 1.2);
      return mover(z, c.player.pos.x + Math.sin(a) * raio, c.player.pos.z + Math.cos(a) * raio, z.speed * furia, dt);
    },
  },

  // Capitão da Torcida: investida de longe, onda de choque de perto (duas seguidas quando está com pouca vida).
  capitao: {
    update(z, dt, t, c) {
      const d = z.def;
      let r = blocoPorVida(z, dt, d.bloco);
      if (ocupado(r)) return r;
      r = recuperar(z, dt);
      if (ocupado(r)) return r;
      if (z.acao === 'preparaOnda' || (z.acao == null && c.dist < 9)) {
        r = onda(z, dt, c, d.onda, { dupla: z.hp < z.hpMax * 0.5 });
        if (ocupado(r)) return r;
      }
      r = investida(z, dt, c, d.investida);
      if (ocupado(r)) return r;
      return false;
    },
  },

  // Vilela em três fases: o doutor joga frascos e foge; o Paciente Zero avança e bate no chão; o Alfa faz
  // brotar cristais do chão e chama alfas. Entre uma fase e outra ele se transforma (sem levar dano).
  vilela: {
    update(z, dt, t, c) {
      const d = z.def;
      const frac = z.hp / z.hpMax;
      const alvo = frac > d.fases[0].ate ? 0 : frac > d.fases[1].ate ? 1 : 2;
      if (z.acao === 'transformando') {
        z.acaoT -= dt;
        const k = 1 - Math.max(0, z.acaoT) / 2.6;
        const s = z.escalaDe + (z.escalaPara - z.escalaDe) * (k * k * (3 - 2 * k));
        z.mesh.scale.setScalar(s);
        if (z.acaoT <= 0) {
          z.faseChefe = z.faseNova;
          z.visual?.mudarFase?.(z.faseChefe);
          z.invulneravel = false;
          z.radius = d.radius * s;
          z.reach = d.reach * s;
          z.speed = d.speed * (z.faseChefe === 1 ? 1.4 : 1.6);
          z.acao = null;
          z.cuspeT = z.invT = z.ondaT = z.espT = 1;
        }
        return 0;
      }
      if (alvo > z.faseChefe && z.acao == null) {
        z.acao = 'transformando';
        z.acaoT = 2.6;
        z.invulneravel = true;
        z.escalaDe = z.mesh.scale.x;
        z.escalaPara = d.fases[alvo].escala;
        z.faseNova = alvo;
        z.eventos.push({ tipo: 'faseChefe', fase: alvo }, { tipo: 'tremor', forca: 0.15 });
        return 0;
      }
      let r = recuperar(z, dt);
      if (ocupado(r)) return r;
      if (z.acao === 'chamando') return chamar(z, dt, z.tiposBloco, d.bloco.quantos);
      z.blocoT = (z.blocoT ?? 6) - dt;
      if (z.blocoT <= 0 && viu(z) && z.acao == null && z.faseChefe !== 1) {
        z.blocoT = d.bloco.intervalo;
        z.tiposBloco = z.faseChefe === 0 ? ['caminhante', 'foliao', 'foliao'] : ['alfa', 'foliao', 'foliao'];
        return chamar(z, dt, z.tiposBloco, d.bloco.quantos);
      }
      if (z.faseChefe === 0) {
        r = cuspir(z, dt, c, d.cuspe);
        if (ocupado(r)) return r;
        if (!viu(z)) return false;
        // mantém distância: foge quando o Rafael chega perto, se aproxima quando ele some de vista
        const nx = c.pdx / (c.dist || 1), nz = c.pdz / (c.dist || 1);
        if (c.dist < 8) return mover(z, z.pos.x - nx * 4 + nz * 2, z.pos.z - nz * 4 - nx * 2, z.speed * 1.1, dt);
        if (c.dist > 15) return mover(z, c.player.pos.x, c.player.pos.z, z.speed, dt);
        face(z, c.pdx, c.pdz);
        return 0;
      }
      // fases 2 e 3
      if (z.faseChefe === 2) {
        z.espT = (z.espT ?? 2) - dt;
        if (z.espT <= 0 && viu(z)) {
          z.espT = d.espinhos.intervalo;
          const p = c.player;
          const alvos = [{ x: p.pos.x, z: p.pos.z }, { x: p.pos.x + p.vel.x * 0.6, z: p.pos.z + p.vel.z * 0.6 }];
          for (let i = 2; i < d.espinhos.quantos; i++) { const a = Math.random() * Math.PI * 2; alvos.push({ x: p.pos.x + Math.cos(a) * 2.6, z: p.pos.z + Math.sin(a) * 2.6 }); }
          z.eventos.push({ tipo: 'espinhos', alvos, cfg: d.espinhos });
        }
      }
      if (z.acao === 'preparaOnda' || (z.acao == null && c.dist < 7)) {
        r = onda(z, dt, c, d.onda, { dupla: z.faseChefe === 2 });
        if (ocupado(r)) return r;
      }
      r = investida(z, dt, c, d.investida);
      if (ocupado(r)) return r;
      return false;
    },
  },
};

// --- poses de cada ação (por cima da animação de andar) ---------------------------------------
export function poseDaAcao(z, t) {
  const u = z.mesh.userData;
  if (!z.acao) return;
  const k = z.acaoT ?? 0;
  switch (z.acao) {
    case 'cuspindo':
      u.head.rotation.x = -0.45 + Math.sin(t * 30) * 0.03;
      u.tronco.rotation.x = -0.12;
      u.armL.rotation.x = u.armR.rotation.x = -0.4;
      break;
    case 'preparando':
      u.tronco.rotation.x = -0.25;
      u.armL.rotation.x = u.armR.rotation.x = 0.7;
      u.legR.rotation.x = -0.5 + Math.abs(Math.sin(t * 14)) * 0.5;   // bate o pé
      break;
    case 'investindo':
      u.tronco.rotation.x = 0.6;
      u.head.rotation.x = 0.4;
      u.armL.rotation.x = u.armR.rotation.x = 0.9;
      break;
    case 'tonto':
      u.head.rotation.z = Math.sin(t * 9) * 0.45;
      u.armL.rotation.x = u.armR.rotation.x = -0.25;
      u.tronco.rotation.x = 0.35;
      break;
    case 'pavio':
      u.armL.rotation.x = u.armR.rotation.x = -2.5 + Math.sin(t * 40) * 0.1;
      u.armL.rotation.z = 0.5; u.armR.rotation.z = -0.5;
      u.head.rotation.x = -0.4;
      break;
    case 'chamando':
    case 'transformando':
      u.armL.rotation.x = u.armR.rotation.x = -2.7 + Math.sin(t * 20) * 0.08;
      u.armL.rotation.z = 0.6; u.armR.rotation.z = -0.6;
      u.head.rotation.x = -0.55;
      u.tronco.rotation.x = -0.2;
      break;
    case 'preparaGiro':
    case 'girando':
      u.armL.rotation.x = u.armR.rotation.x = -1.4;
      u.armL.rotation.z = 1.2; u.armR.rotation.z = -1.2;
      break;
    case 'preparaArco':
      u.armR.rotation.x = -2.6;
      u.armR.rotation.z = -0.9;
      u.tronco.rotation.y = 0.6;
      break;
    case 'preparaOnda':
      u.armL.rotation.x = u.armR.rotation.x = -3 + Math.min(0.4, k);
      u.tronco.rotation.x = -0.3;
      break;
    default:
  }
  reassentarTopo(z.mesh);   // ombros e cabeça acompanham o tronco da pose
}

// devolve as articulações para o lugar antes da animação do quadro (as poses mexem em eixos que a animação
// de andar não reseta)
export function zerarPose(z) {
  const u = z.mesh.userData;
  u.armL.rotation.z = u.armR.rotation.z = 0;   // a animação de andar põe a abertura dos ombros de novo
  u.tronco.rotation.x = u.zumbi ? 0.16 : 0;
  u.head.rotation.x = u.zumbi ? 0.18 : 0;
  u.legR.rotation.x = 0;
  _v.set(0, 0, 0);
}
