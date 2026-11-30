// Ação dos finais no alto do Corcovado (Dia 90): o que a narradora conta passa a acontecer no palco.
// A horda sobe a escadaria da direita, o Vilela (já Paciente Zero Alfa) fica caído no meio da plataforma, a tela do
// console mostra o sinal da transmissão e o sol nasce quando ele sai. Sem sangue: quem fica para trás some do palco.
//
// As deixas ficam nas falas do roteiro (data/story.js, campo acao) e a CutsceneScene chama cue() em cada fala:
//   horda: 'sobe' | 'segura' | 'avanca' | 'antena' | 'silencio'   o que a horda faz a partir desta fala
//   sinal: 0..1 | 'trava' | 'sai'                                   barra da transmissão (sai: 100% e o sol nasce)
//   mover: { id: [x, z] }                                           quem anda até onde (a cena faz o andar)
//   some: ['id']                                                    quem sai do palco (ficou para trás)
//   plano: 'vilela' | 'escada' | 'antena' | 'cristo'                plano fixo desta fala (senão, a direção de sempre)
//   tremor: n                                                       a câmera treme
import * as THREE from 'three';
import { createHumanoid, compactarHumanoide, animateHumanoid } from '../entities/Humanoid.js';
import { decorarZumbi } from '../entities/visuaisZumbi.js';
import { ZOMBIES } from '../data/zombies.js';

// a escadaria do palco do Cristo (palcos.js): degraus de 0,95 m descendo 0,32 m para a direita, a partir de x = 6,5
const ESCADA = { x0: 6.5, degrau: 0.95, desce: 0.32, z: [-1.3, 2.2] };
const alturaNa = (x) => (x <= ESCADA.x0 ? 0 : -Math.floor((x - ESCADA.x0) / ESCADA.degrau) * ESCADA.desce);
// onde a horda para em cada ordem (x mínimo); "antena": chega pela plataforma até perto do console
const PARADA = { sobe: 9.6, segura: 7.9, avanca: 5.8 };
const ANTENA = new THREE.Vector3(-4.4, 0, -2.4);

// planos fixos (câmera e para onde ela olha): abertos e lentos, sem corte para o rosto
export const PLANOS_ACAO = {
  vilela: { pos: new THREE.Vector3(-0.8, 3.4, 1.4), look: new THREE.Vector3(2.2, 0.6, -6.6), fov: 42 },
  escada: { pos: new THREE.Vector3(3.6, 2.0, 7.2), look: new THREE.Vector3(8.6, -0.2, 0.2), fov: 44 },
  antena: { pos: new THREE.Vector3(-1.4, 1.6, 2.6), look: new THREE.Vector3(-5.8, 2.2, -4.2), fov: 46 },
  cristo: { pos: new THREE.Vector3(0, 1, 9), look: new THREE.Vector3(0, 4.5, -10), fov: 55 },
};

const QUENTE = new THREE.Color(0xffc890);
const TIPOS = ['caminhante', 'foliao', 'caminhante', 'torcedor', 'foliao', 'caminhante', 'alfa'];

function zumbi(tipo) {
  const def = ZOMBIES[tipo];
  const g = createHumanoid({ armsForward: true, ...def.look, scale: Math.min(def.scale ?? 1, 1.15), cache: tipo, pelePropria: def.visual === 'explosivo' });
  decorarZumbi(g, def.visual);
  compactarHumanoide(g);
  return g;
}

// tela do console: "TRANSMITINDO" com a barra, "FALHA" piscando ou "SINAL ENVIADO"
function telaDoSinal() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  let ultimo = '';
  const desenhar = (frac, estado, pisca) => {
    const chave = `${Math.round(frac * 100)}:${estado}:${pisca}`;
    if (chave === ultimo) return;
    ultimo = chave;
    const cor = estado === 'trava' ? '#ff4040' : '#b7ff3b';
    ctx.fillStyle = '#06100a'; ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = cor;
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    const titulo = estado === 'trava' ? (pisca ? 'FALHA NO SINAL' : '') : estado === 'sai' ? 'SINAL ENVIADO' : 'TRANSMITINDO';
    ctx.fillText(titulo, 128, 40);
    ctx.strokeStyle = cor; ctx.lineWidth = 3; ctx.strokeRect(24, 62, 208, 26);
    ctx.fillRect(28, 66, 200 * frac, 18);
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${Math.round(frac * 100)}%  G-7`, 128, 114);
    tex.needsUpdate = true;
  };
  return { tex, desenhar };
}

export function montarAcaoFinal(scene, fx) {
  // --- o Vilela caído: o Paciente Zero Alfa de bruços, com os cristais acesos, no meio da plataforma ---
  const defV = ZOMBIES.vilela;
  const vilela = createHumanoid({ ...defV.look, scale: 1, pelePropria: true });
  const visualV = decorarZumbi(vilela, 'vilela');
  visualV?.mudarFase?.(2);
  compactarHumanoide(vilela);
  const cai = new THREE.Group();
  vilela.rotation.x = Math.PI / 2;          // de bruços, a cabeça para o fundo
  vilela.position.set(0, 0.3, -1.1);
  vilela.userData.armL.rotation.set(-2.6, 0, 0.25);   // braços jogados para a frente, por cima da cabeça
  vilela.userData.armR.rotation.set(-2.9, 0, -0.5);
  vilela.userData.legL.rotation.x = 0.1;
  cai.add(vilela);
  cai.scale.setScalar(defV.fases[2].escala * 0.85);
  cai.position.set(1.8, 0, -6.6);
  cai.rotation.y = Math.PI / 2 - 0.3;   // atravessado no palco, a cabeça para a escadaria
  scene.add(cai);
  const falsoChefe = { faseChefe: 2, preparo: 1 };

  // --- a horda na escadaria ---
  let s = 4242;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const horda = [];
  for (let i = 0; i < 14; i++) {
    const g = zumbi(TIPOS[i % TIPOS.length]);
    const x = 11.5 + (i % 5) * 0.9 + r() * 0.6 + Math.floor(i / 5) * 1.6;
    const z = ESCADA.z[0] + r() * (ESCADA.z[1] - ESCADA.z[0]);
    g.position.set(x, alturaNa(x) - 1.2, z);
    g.rotation.y = -Math.PI / 2;
    g.visible = false;
    scene.add(g);
    horda.push({ g, z, atraso: r() * 1.2, vel: 0.75 + r() * 0.4, folga: r() * 1.4, empurra: r() * 6.28 });
  }
  let ordem = null, ordemT = 0, sumindo = 0;

  // --- sinal da transmissão na tela do console ---
  const tela = telaDoSinal();
  if (fx.tela) { fx.tela.material = new THREE.MeshBasicMaterial({ map: tela.tex }); }
  const sinal = { frac: 0, alvo: 0, estado: 'parado' };

  // --- o nascer do sol: luz quente vinda de trás do Cristo e o céu clareando ---
  const amanhecer = new THREE.DirectionalLight(0xffb070, 0);
  amanhecer.position.set(18, 9, -40);
  scene.add(amanhecer);
  // o clarão do sol no horizonte, atrás do Cristo (aditivo, acende junto com a luz)
  const gc = document.createElement('canvas');
  gc.width = gc.height = 128;
  const gx = gc.getContext('2d'), gr = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(0.25, 'rgba(255,180,100,0.65)'); gr.addColorStop(1, 'rgba(255,140,80,0)');
  gx.fillStyle = gr; gx.fillRect(0, 0, 128, 128);
  const gtex = new THREE.CanvasTexture(gc);
  gtex.colorSpace = THREE.SRGBColorSpace;
  const clarao = new THREE.Sprite(new THREE.SpriteMaterial({ map: gtex, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  clarao.position.set(20, 5, -58);   // na frente do panorama da cidade (raio 92), atrás do Cristo
  clarao.scale.set(80, 48, 1);
  clarao.renderOrder = -2;
  scene.add(clarao);
  const hemi = [];
  scene.traverse((o) => { if (o.isHemisphereLight) hemi.push(o); });
  const sol = { k: 0, alvo: 0 };

  return {
    planos: PLANOS_ACAO,

    // deixas de uma fala (o mover, o some, o plano e o tremor a CutsceneScene faz)
    cue(acao) {
      if (acao.horda) { ordem = acao.horda; ordemT = 0; horda.forEach((h) => { if (ordem !== 'silencio') h.g.visible = true; }); }
      if (acao.sinal !== undefined) {
        if (acao.sinal === 'trava') { sinal.estado = 'trava'; sinal.alvo = sinal.frac; }
        else if (acao.sinal === 'sai') { sinal.estado = 'sai'; sinal.alvo = 1; sol.alvo = 1; }
        else { sinal.estado = 'transmitindo'; sinal.alvo = acao.sinal; }
      }
    },

    update(dt, t) {
      visualV?.animar?.(t, falsoChefe);
      ordemT += dt;
      // horda: sobe degrau por degrau até a parada da ordem, se espreme na linha e empurra no lugar
      if (ordem === 'silencio') sumindo = Math.min(1, sumindo + dt * 0.5);
      horda.forEach((h, i) => {
        if (!h.g.visible) return;
        const p = h.g.position;
        let alvoX = PARADA[ordem] ?? PARADA.sobe;
        let alvoZ = h.z;
        if (ordem === 'antena') { alvoX = ANTENA.x + 1.2 + (i % 4) * 0.7; alvoZ = ANTENA.z + 1.4 + Math.floor(i / 4) * 0.8 - (i % 2) * 0.5; }
        const fila = Math.floor(i / 5) * 1.1 + h.folga * 0.4;   // os de trás ficam atrás
        const destino = new THREE.Vector2(alvoX + (ordem === 'antena' ? 0 : fila), alvoZ);
        const andou = ordemT > h.atraso;
        const dx = destino.x - p.x, dz = destino.y - p.z, d = Math.hypot(dx, dz);
        let mov = 0;
        if (andou && d > 0.05) {
          const passo = Math.min(d, h.vel * dt);
          p.x += (dx / d) * passo;
          p.z += (dz / d) * passo;
          h.g.rotation.y = Math.atan2(dx, dz);
          mov = 1;
        } else if (ordem !== 'sobe') {
          // espremidos na linha: empurram no lugar, olhando para o palco
          p.x += Math.sin(t * 3 + h.empurra) * 0.004;
          h.g.rotation.y = -Math.PI / 2 + Math.sin(t * 1.3 + h.empurra) * 0.25;
          mov = 0.35;
        }
        const yAlvo = alturaNa(p.x);
        p.y += (yAlvo - p.y) * Math.min(1, dt * 6);   // sobe o degrau
        animateHumanoid(h.g, t, mov);
        if (sumindo > 0) {
          p.y -= dt * 0.8;   // somem descendo a escada (a escada fica em silêncio)
          if (sumindo >= 1) h.g.visible = false;
        }
      });
      // sinal: a barra anda devagar até o alvo (no "trava" pisca vermelho e para)
      sinal.frac += (sinal.alvo - sinal.frac) * (1 - Math.exp(-0.6 * dt));
      const pisca = sinal.estado === 'trava' && Math.sin(t * 7) > 0;
      tela.desenhar(sinal.frac, sinal.estado, pisca);
      if (fx.luzTela) {
        fx.luzTela.color.setHex(sinal.estado === 'trava' ? 0xff3030 : 0xb7ff3b);
        if (sinal.estado === 'trava') fx.luzTela.intensity = pisca ? 12 : 3;
      }
      // sol nascendo (uns 4 s)
      sol.k += (sol.alvo - sol.k) * (1 - Math.exp(-0.5 * dt));
      amanhecer.intensity = sol.k * 4;
      clarao.material.opacity = sol.k * 0.95;
      // a intensidade do céu é da cena (luz dos planos); o amanhecer clareia a cor dele
      hemi.forEach((h) => { h.userData.cor ??= h.color.clone(); h.color.copy(h.userData.cor).lerp(QUENTE, sol.k * 0.5).multiplyScalar(1 + sol.k * 0.7); });
    },
  };
}
