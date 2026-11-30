// Deixa o mapa leve depois de montado (o que o Krunker faz: pouca coisa para a placa desenhar).
//   1) Junta as malhas paradas numa malha só por região (células de 48 m) e por material parecido: centenas
//      de desenhos viram algumas dezenas, e a célula fora da tela ainda é descartada inteira.
//      Os sólidos originais continuam existindo fora da cena só para o raycast (tiro e visão dos zumbis).
//   2) Luzes: cada luz pontual do mapa vira só um dado (posição, cor, intensidade) e é assada no cenário
//      (iluminacaoAssada.js): nos vértices dos objetos e num mapa de luz no chão. Nenhuma luz pontual real.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { assarVertices, materialAssado, tingirVertices } from './iluminacaoAssada.js';

const CELULA = 48;   // células grandes: poucos desenhos; a neblina e o corte da câmera cuidam do resto

// assinatura do material: dois materiais iguais (mesma cor, textura, brilho...) viram um só
function assinatura(m) {
  const c = (x) => (x ? x.getHexString() : '-');
  // texturas clonadas da mesma imagem com a mesma repetição contam como iguais
  const t = (x) => (x ? `${x.source?.uuid ?? x.uuid}:${x.repeat.x.toFixed(2)},${x.repeat.y.toFixed(2)}` : '-');
  return [m.type, c(m.color), c(m.emissive), m.emissiveIntensity, m.roughness, m.metalness, t(m.map), t(m.normalMap), t(m.emissiveMap), m.normalScale?.x,
    m.transparent, m.opacity, m.side, m.flatShading, m.vertexColors].join('|');
}
// com a luz assada, o PBR vira Lambert (sem aspereza nem metal) e a cor vai para os vértices: a assinatura fica
// só com o que muda o shader ou a textura, e as peças de cores diferentes dividem o mesmo desenho
const vaiParaLambert = (m) => m.isMeshStandardMaterial || m.isMeshLambertMaterial;
function assinaturaAssada(m) {
  const t = (x) => (x ? `${x.source?.uuid ?? x.uuid}:${x.repeat.x.toFixed(2)},${x.repeat.y.toFixed(2)}` : '-');
  return ['assado', m.emissive ? m.emissive.getHexString() : '-', m.emissiveIntensity, t(m.map), t(m.normalMap), t(m.emissiveMap), m.normalScale?.x,
    m.transparent, m.opacity, m.side, m.flatShading, m.alphaTest].join('|');
}

function podeJuntar(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.visible) return false;
  if (o.userData.dinamico || o.userData.chao || o.renderOrder !== 0) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || m.fog === false || m.depthWrite === false) return false;
  for (let p = o.parent; p; p = p.parent) if (p.userData?.dinamico) return false;
  return true;
}

// todas as geometrias no mesmo formato: indexadas, com position, normal e uv (e nada mais)
function normalizar(geo, matriz) {
  const g = geo.clone();
  g.applyMatrix4(matriz);
  for (const nome of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(nome)) g.deleteAttribute(nome);   // color e bake são gravados depois
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = n > 65535 ? new Uint32Array(n) : new Uint16Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  g.clearGroups();
  return g;
}

// luzes: lista de listaDeLuzes() — a luz delas é gravada nos vértices antes de juntar
export function juntarMalhas(scene, solidos, luzes = null) {
  scene.updateMatrixWorld(true);
  const solidosSet = new Set(solidos);
  const grupos = new Map();
  const tirar = [];
  scene.traverse((o) => {
    if (!podeJuntar(o)) return;
    const p = o.getWorldPosition(new THREE.Vector3());
    const corNosVertices = !!luzes && vaiParaLambert(o.material);
    const sig = corNosVertices ? assinaturaAssada(o.material) : assinatura(o.material);
    const chave = `${Math.floor(p.x / CELULA)},${Math.floor(p.z / CELULA)}|${sig}|${o.castShadow}|${o.receiveShadow}`;
    if (!grupos.has(chave)) grupos.set(chave, { material: o.material, sig, corNosVertices, sombra: o.castShadow, recebe: o.receiveShadow, geos: [] });
    const g = normalizar(o.geometry, o.matrixWorld);
    if (luzes) assarVertices(g, luzes);
    if (corNosVertices) tingirVertices(g, o.material.color);
    grupos.get(chave).geos.push(g);
    tirar.push(o);
  });
  let antes = tirar.length, depois = 0;
  const assados = new Map();
  for (const o of tirar) {
    o.parent.remove(o);
    if (!solidosSet.has(o)) o.geometry.dispose?.();   // os sólidos ficam para o raycast (a matriz já está calculada)
  }
  for (const g of grupos.values()) {
    const geo = g.geos.length === 1 ? g.geos[0] : mergeGeometries(g.geos, false);
    if (!geo) continue;
    g.geos.forEach((x) => { if (x !== geo) x.dispose(); });
    let mat = g.material;
    if (luzes) { const k = g.sig; if (!assados.has(k)) assados.set(k, materialAssado(mat, g.corNosVertices)); mat = assados.get(k); }
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = g.sombra;
    m.receiveShadow = g.recebe;
    m.matrixAutoUpdate = false;
    scene.add(m);
    depois++;
  }
  // grupos vazios que sobraram (carros, bancos) saem da cena
  const vazios = [];
  scene.traverse((o) => { if (o.isGroup && o !== scene && o.children.length === 0) vazios.push(o); });
  vazios.forEach((o) => o.parent?.remove(o));
  return { antes, depois };
}

// Troca as luzes pontuais do mapa por um conjunto fixo que segue a câmera.
export function criarLuzesProximas(scene) {
  scene.updateMatrixWorld(true);
  const virtuais = [];
  const tirar = [];
  scene.traverse((o) => {
    if (!o.isPointLight || o.userData.fixa) return;
    o.userData.mundo = o.getWorldPosition(new THREE.Vector3());
    virtuais.push(o);
    tirar.push(o);
  });
  tirar.forEach((o) => o.parent.remove(o));
  const n = 0;   // a luz das lâmpadas está assada no cenário: nenhuma luz pontual de verdade
  const slots = Array.from({ length: n }, () => {
    const l = new THREE.PointLight(0xffffff, 0, 10, 2);
    l.userData.fixa = true;
    scene.add(l);
    return { l, fonte: null, k: 0 };
  });
  let espera = 0;
  return {
    virtuais,
    // pos: câmera. Escolhe as luzes mais perto (pesando a força de cada uma) e acende aos poucos.
    atualizar(pos, dt) {
      espera -= dt;
      if (espera <= 0) {
        espera = 0.2;
        const perto = virtuais
          .map((v) => ({ v, d: v.userData.mundo.distanceTo(pos) - Math.min(v.distance || 20, 25) * 0.4 }))
          .sort((a, b) => a.d - b.d).slice(0, n).map((x) => x.v);
        const livres = slots.filter((s) => !perto.includes(s.fonte));
        for (const v of perto) {
          if (slots.some((s) => s.fonte === v)) continue;
          const s = livres.shift();
          if (!s) break;
          s.fonte = v;
          s.k = 0;
        }
      }
      for (const s of slots) {
        const v = s.fonte;
        if (!v) { s.l.intensity = 0; continue; }
        s.k = Math.min(1, s.k + dt * 3);
        s.l.position.copy(v.userData.mundo);
        s.l.color.copy(v.color);
        s.l.distance = v.distance;
        s.l.decay = v.decay;
        s.l.intensity = v.intensity * s.k;
      }
    },
  };
}
