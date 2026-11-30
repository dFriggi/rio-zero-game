// Iluminação "assada" (pré-calculada na carga), como nos jogos leves de navegador: em vez de dezenas de luzes
// calculadas a cada pixel, a luz dos postes, do fogo e dos interiores é gravada uma vez:
//   - nos vértices dos prédios e objetos (atributo "bake", somado como brilho próprio no shader) e uma
//     sombra de contato perto do chão (cor do vértice)
//   - no chão, num mapa de luz (lightMap: as poças de luz) e num mapa de oclusão (aoMap: a sombra suave
//     embaixo de prédios, carros e caixas), desenhados num canvas que cobre o mapa inteiro
// O resultado usa MeshLambertMaterial (sombreamento simples e barato) e continua recebendo a lua e a lanterna.
import * as THREE from 'three';

const INV_PI = 1 / Math.PI;
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// luzes virtuais (PointLight fora da cena) em listas simples para o laço
export function listaDeLuzes(virtuais) {
  return virtuais.map((v) => ({
    x: v.userData.mundo.x, y: v.userData.mundo.y, z: v.userData.mundo.z,
    r: v.color.r, g: v.color.g, b: v.color.b,
    i: v.userData.base ?? v.intensity, dist: v.distance || 20,
  }));
}

// irradiância de uma luz pontual a distância d (mesma conta do three: inverso do quadrado com janela suave)
function atenuacao(L, d) {
  const k = d / L.dist;
  if (k >= 1) return 0;
  const jan = Math.pow(1 - k * k * k * k, 2);
  return (L.i * jan) / Math.max(d * d, 1);
}

// grava "color" (oclusão perto do chão) e "bake" (luz das lâmpadas) numa geometria já em coordenadas do mundo
export function assarVertices(geo, luzesTodas) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, n = pos.count;
  // só as lâmpadas cujo alcance encosta na caixa da peça (as outras dariam zero em todo vértice): o mapa tem
  // dezenas de lâmpadas e cada peça só fica perto de poucas
  if (!geo.boundingBox) geo.computeBoundingBox();
  const cx = geo.boundingBox;
  const luzes = luzesTodas.filter((L) => {
    const dx = Math.max(cx.min.x - L.x, 0, L.x - cx.max.x), dy = Math.max(cx.min.y - L.y, 0, L.y - cx.max.y), dz = Math.max(cx.min.z - L.z, 0, L.z - cx.max.z);
    return dx * dx + dy * dy + dz * dz <= L.dist * L.dist;
  });
  const temLuz = luzes.length > 0;
  const cor = new Float32Array(n * 3), bake = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    let ao = 0.42 + 0.58 * suave(0, 1.8, y);
    if (ny < -0.5) ao *= 0.65;                       // face de baixo (marquises, mesas) é mais escura
    cor[i * 3] = cor[i * 3 + 1] = cor[i * 3 + 2] = ao;
    let br = 0, bg = 0, bb = 0;
    if (temLuz) for (const L of luzes) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > L.dist * L.dist) continue;
      const d = Math.sqrt(d2) || 1e-3;
      const ndl = (dx * nx + dy * ny + dz * nz) / d;
      if (ndl <= 0) continue;
      const e = atenuacao(L, d) * ndl * INV_PI;
      br += L.r * e; bg += L.g * e; bb += L.b * e;
    }
    bake[i * 3] = br * ao; bake[i * 3 + 1] = bg * ao; bake[i * 3 + 2] = bb * ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  geo.setAttribute('bake', new THREE.BufferAttribute(bake, 3));
}

// cores muito escuras sobem (mesmo tom, mais claro): sem as luzes em tempo real, quase-preto vira mancha preta
function clarear(cor) {
  const c = cor.clone();
  const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  if (lum < 0.1) c.multiplyScalar(Math.min(4, 0.1 / Math.max(lum, 0.004)));
  return c;
}

// a cor do material (já clareada) multiplicada na cor dos vértices: peças que só mudam de cor passam a dividir
// um material (corNosVertices em materialAssado) e viram um desenho só. A conta do shader é a mesma (cor × vColor).
export function tingirVertices(geo, cor) {
  const c = clarear(cor), a = geo.attributes.color.array;
  for (let i = 0; i < a.length; i += 3) { a[i] *= c.r; a[i + 1] *= c.g; a[i + 2] *= c.b; }
}

// Quanto da luz assada aparece (1 = toda). O modo apresentação (tecla H) apaga e acende a luz dos postes e do fogo
// por aqui: um uniforme só, dividido por todos os materiais assados, e a força do mapa de luz no chão.
export const LUZ_ASSADA = { value: 1 };
export function definirLuzAssada(k, scene) {
  LUZ_ASSADA.value = k;
  scene.traverse((o) => { if (o.material?.userData?.luzMapa) o.material.lightMapIntensity = o.material.userData.luzMapa * k; });
}

// material assado: troca o PBR por Lambert e soma a luz gravada nos vértices como brilho próprio
export function materialAssado(m, corNosVertices = false) {
  const l = m.isMeshStandardMaterial || m.isMeshLambertMaterial ? new THREE.MeshLambertMaterial({
    color: corNosVertices ? 0xffffff : clarear(m.color), map: m.map, normalMap: m.normalMap, normalScale: m.normalScale,
    emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity,
    transparent: m.transparent, opacity: m.opacity, side: m.side, flatShading: m.flatShading, alphaTest: m.alphaTest,
  }) : null;
  if (!l) return m;
  l.vertexColors = true;
  l.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec3 bake;\nvarying vec3 vBake;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vBake = bake;');
    sh.uniforms.luzAssada = LUZ_ASSADA;
    sh.fragmentShader = 'uniform float luzAssada;\nvarying vec3 vBake;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vBake * diffuseColor.rgb * luzAssada;');
  };
  l.customProgramCacheKey = () => 'rz-assado';
  return l;
}

// Chão: um canvas de luz e um de oclusão cobrindo [-L, L] em x e z; cada plano de chão usa o pedaço dele.
const LUZ_MAX = 4;   // irradiância máxima que o mapa de luz guarda (o lightMapIntensity desfaz a escala)
export function assarChao(chaos, luzes, caixas, obstacles, L) {
  if (!chaos.length) return;
  const S = 1024, px = S / (2 * L);
  const X = (x) => (x + L) * px, Z = (z) => (z + L) * px;
  // luz: cada lâmpada vira um degradê radial com a queda certa no chão (soma das luzes)
  const lc = document.createElement('canvas'); lc.width = lc.height = S;
  const lg = lc.getContext('2d');
  lg.fillStyle = '#000'; lg.fillRect(0, 0, S, S);
  lg.globalCompositeOperation = 'lighter';
  for (const l of luzes) {
    const raio = Math.min(l.dist, 22);
    const g = lg.createRadialGradient(X(l.x), Z(l.z), 0, X(l.x), Z(l.z), raio * px);
    for (let k = 0; k <= 1.0001; k += 0.1) {
      const r = k * raio, h = Math.max(0.3, l.y), d = Math.hypot(r, h);
      const e = (atenuacao(l, d) * (h / d)) / LUZ_MAX;
      const c = (v) => Math.round(Math.min(1, v * e) * 255);
      g.addColorStop(Math.min(1, k), `rgb(${c(l.r)},${c(l.g)},${c(l.b)})`);
    }
    lg.fillStyle = g;
    lg.fillRect(X(l.x) - raio * px, Z(l.z) - raio * px, raio * 2 * px, raio * 2 * px);
  }
  // oclusão: manchas escuras e borradas onde há coisa encostada no chão
  const ac = document.createElement('canvas'); ac.width = ac.height = S;
  const ag = ac.getContext('2d');
  ag.fillStyle = '#fff'; ag.fillRect(0, 0, S, S);
  ag.filter = `blur(${Math.max(2, Math.round(px * 0.6))}px)`;
  ag.fillStyle = 'rgba(0, 0, 0, 0.4)';
  for (const c of caixas) ag.fillRect(X(c.x0 - 0.35), Z(c.z0 - 0.35), (c.x1 - c.x0 + 0.7) * px, (c.z1 - c.z0 + 0.7) * px);
  for (const o of obstacles) { ag.beginPath(); ag.arc(X(o.x), Z(o.z), (o.r + 0.3) * px, 0, Math.PI * 2); ag.fill(); }
  const tLuz = new THREE.CanvasTexture(lc);
  const tAo = new THREE.CanvasTexture(ac);
  for (const t of [tLuz, tAo]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; }
  for (const c of chaos) {
    const geo = c.geometry.parameters;
    const w = geo.width, d = geo.height;
    const x = c.position.x, z = c.position.z;
    const ajustar = (t) => {
      const u = t.clone();
      u.repeat.set(w / (2 * L), d / (2 * L));
      u.offset.set((x - w / 2 + L) / (2 * L), (L - z - d / 2) / (2 * L));
      u.needsUpdate = true;
      return u;
    };
    const m = c.material;
    const nova = new THREE.MeshLambertMaterial({
      color: clarear(m.color), map: m.map, normalMap: m.normalMap, normalScale: m.normalScale, transparent: m.transparent, opacity: m.opacity,
      lightMap: ajustar(tLuz), lightMapIntensity: LUZ_MAX, aoMap: ajustar(tAo), aoMapIntensity: 1,
    });
    nova.userData.luzMapa = LUZ_MAX;
    c.material = nova;
  }
}

// Céu: degradê do horizonte ao alto e o brilho em volta da lua (a neblina usa a cor do horizonte).
export function cupulaDoCeu({ topo = '#0d1a3a', horizonte = '#34386a', baixo = '#0b0c16', brilho = '#9fb4ff', lua = [-60, 70, -110] } = {}) {
  const dir = new THREE.Vector3(...lua).normalize();
  const m = new THREE.ShaderMaterial({
    uniforms: {
      topo: { value: new THREE.Color(topo) }, horizonte: { value: new THREE.Color(horizonte) },
      baixo: { value: new THREE.Color(baixo) }, brilho: { value: new THREE.Color(brilho) }, dirLua: { value: dir },
    },
    vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 topo; uniform vec3 horizonte; uniform vec3 baixo; uniform vec3 brilho; uniform vec3 dirLua; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = mix(horizonte, topo, smoothstep(0.0, 0.6, d.y));
        c = mix(c, baixo, smoothstep(0.0, -0.18, d.y));
        float l = max(dot(d, dirLua), 0.0);
        c += brilho * (pow(l, 40.0) * 0.5 + pow(l, 6.0) * 0.22 + pow(l, 1.5) * 0.06);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(190, 32, 16), m);
  ceu.renderOrder = -20;
  ceu.frustumCulled = false;
  return ceu;
}
