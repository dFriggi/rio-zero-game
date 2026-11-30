// Barril com fogo (addFogo em lights.js): tambor de 200 litros de aço com os dois frisos de rolar e a borda de cima,
// a tinta azul quase toda comida pela ferrugem e preta de fuligem em cima; furos batidos perto do pé deixando ver a
// brasa. Dentro, brasa e pedaços de madeira queimada saindo pela boca. A chama são três planos cruzados com um
// shader de ruído que sobe (a cor e a forma mudam com o tempo); um brilho em volta e fagulhas subindo.
// O tambor é uma malha (atlas 512×256 com mapa emissivo); a chama, o brilho e as fagulhas ficam de fora da malha
// juntada (userData.dinamico) e animam pelo uniforme de tempo, que updateLights atualiza.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 512, H = 256, lim = (v) => Math.min(1, Math.max(0, v));
const reg = ([x, y, w, h]) => [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H];
const PX = { lata: [0, 0, 384, 256], dentro: [384, 0, 64, 128], brasa: [384, 128, 128, 128], lenha: [448, 0, 64, 128] };
const R = Object.fromEntries(Object.entries(PX).map(([k, v]) => [k, reg(v)]));
const semente = (s) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const ALTO = 0.9, RAIO = 0.29, BRASA = 0.7;
export const TEMPO = { value: 0 };   // uniforme compartilhado por todas as chamas

let MAT = null;
function materialTambor() {
  if (MAT) return MAT;
  const r = semente(3579), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const e = document.createElement('canvas'); e.width = W; e.height = H;
  const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, W, H);
  // lata: v = altura (canvas de cima = boca). Tinta azul descascando, ferrugem, fuligem subindo
  {
    const [x, y, w, h] = PX.lata;
    g.fillStyle = '#6a3a1e'; g.fillRect(x, y, w, h);
    for (let k = 0; k < 140; k++) { g.fillStyle = `rgba(${40 + r() * 30},${70 + r() * 30},${120 + r() * 30},${0.5 + r() * 0.4})`; g.beginPath(); g.ellipse(x + r() * w, y + h * (0.35 + r() * 0.6), 6 + r() * 26, 4 + r() * 16, r() * 3, 0, 6.28); g.fill(); }
    for (let k = 0; k < 3000; k++) { g.fillStyle = r() < 0.5 ? `rgba(150,80,30,${r() * 0.3})` : `rgba(30,16,8,${r() * 0.3})`; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 3, 1 + r() * 3); }
    const fuligem = g.createLinearGradient(0, y, 0, y + h * 0.65); fuligem.addColorStop(0, 'rgba(10,8,6,0.95)'); fuligem.addColorStop(0.35, 'rgba(14,10,8,0.7)'); fuligem.addColorStop(1, 'rgba(14,10,8,0)');
    g.fillStyle = fuligem; g.fillRect(x, y, w, h);
    for (let k = 0; k < 40; k++) { const px = x + r() * w, l = 30 + r() * 80; const q = g.createLinearGradient(0, y + 40, 0, y + 40 + l); q.addColorStop(0, 'rgba(8,6,4,0.6)'); q.addColorStop(1, 'rgba(8,6,4,0)'); g.fillStyle = q; g.fillRect(px, y + 40, 3 + r() * 8, l); }
    for (const fv of [0.333, 0.667]) { g.fillStyle = 'rgba(200,170,140,0.25)'; g.fillRect(x, y + h * (1 - fv) - 3, w, 2); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x, y + h * (1 - fv) + 1, w, 3); }   // frisos
    // furos batidos perto do pé: pretos com a brasa vermelha no fundo (emissivo)
    for (let k = 0; k < 9; k++) {
      const px = x + (k + 0.3 + r() * 0.4) * (w / 9), py = y + h * (0.8 + r() * 0.06), s = 5 + r() * 4;
      const tri = (ctx) => { ctx.beginPath(); ctx.moveTo(px, py - s); ctx.lineTo(px + s * 0.8, py + s * 0.6); ctx.lineTo(px - s * 0.8, py + s * 0.6); ctx.closePath(); };
      g.fillStyle = '#100604'; tri(g); g.fill(); g.strokeStyle = 'rgba(120,80,50,0.8)'; g.lineWidth = 1.5; tri(g); g.stroke();
      const q = ge.createRadialGradient(px, py, 0, px, py, s); q.addColorStop(0, '#ffb040'); q.addColorStop(0.6, '#d04010'); q.addColorStop(1, '#300800'); ge.fillStyle = q; tri(ge); ge.fill();
    }
  }
  // parede de dentro: preta, com o brilho da brasa subindo do fundo
  { const [x, y, w, h] = PX.dentro; g.fillStyle = '#0c0806'; g.fillRect(x, y, w, h); const q = ge.createLinearGradient(0, y + h, 0, y); q.addColorStop(0, '#a03008'); q.addColorStop(0.5, '#300a02'); q.addColorStop(1, '#000'); ge.fillStyle = q; ge.fillRect(x, y, w, h); }
  // brasa: carvão preto com rachaduras em brasa
  {
    const [x, y, w, h] = PX.brasa;
    g.fillStyle = '#140c08'; g.fillRect(x, y, w, h); ge.fillStyle = '#5a1404'; ge.fillRect(x, y, w, h);
    for (let k = 0; k < 60; k++) { const px = x + r() * w, py = y + r() * h, s = 4 + r() * 10; g.fillStyle = `rgb(${20 + r() * 20},${14 + r() * 10},${10})`; g.beginPath(); g.ellipse(px, py, s, s * 0.7, r() * 3, 0, 6.28); g.fill(); ge.fillStyle = '#000'; ge.beginPath(); ge.ellipse(px, py, s * 0.8, s * 0.5, r() * 3, 0, 6.28); ge.fill(); }
    for (let k = 0; k < 30; k++) { ge.fillStyle = r() < 0.5 ? '#ff9a30' : '#e04a10'; ge.beginPath(); ge.arc(x + r() * w, y + r() * h, 1 + r() * 3, 0, 6.28); ge.fill(); }
  }
  // lenha queimada: carvão em escama com a ponta em brasa (embaixo do canvas = ponta)
  {
    const [x, y, w, h] = PX.lenha;
    g.fillStyle = '#1a120c'; g.fillRect(x, y, w, h);
    for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(60,46,36,0.6)'; g.fillRect(x + r() * w, y + r() * h, 6 + r() * 10, 2); }
    for (let k = 0; k < 18; k++) { ge.strokeStyle = '#c03a08'; ge.lineWidth = 1; const yy = y + h * (0.6 + r() * 0.4); ge.beginPath(); ge.moveTo(x + r() * w, yy); ge.lineTo(x + r() * w, yy + (r() - 0.5) * 8); ge.stroke(); }
    const q = ge.createLinearGradient(0, y + h * 0.85, 0, y + h); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, '#ff8a20'); ge.fillStyle = q; ge.fillRect(x, y + h * 0.85, w, h * 0.15);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const te = new THREE.CanvasTexture(e); te.colorSpace = THREE.SRGBColorSpace;
  MAT = new THREE.MeshStandardMaterial({ map: t, emissiveMap: te, emissive: 0xffffff, emissiveIntensity: 1.6, roughness: 0.85, metalness: 0.3, side: THREE.DoubleSide });
  return MAT;
}

const noRet = (geo, Q) => {
  const x = geo.index ? geo.toNonIndexed() : geo, uv = x.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Q[0] + lim(uv.getX(i)) * (Q[2] - Q[0]), Q[1] + lim(uv.getY(i)) * (Q[3] - Q[1]));
  return x;
};
let GEO_TAMBOR = null;
function geoTambor() {
  if (GEO_TAMBOR) return GEO_TAMBOR;
  const V = (a, b) => new THREE.Vector2(a, b);
  const fr = (y0) => [V(RAIO, y0 - 0.012), V(RAIO + 0.007, y0 - 0.004), V(RAIO + 0.007, y0 + 0.004), V(RAIO, y0 + 0.012)];
  const perfil = [V(0, 0.008), V(RAIO - 0.02, 0.008), V(RAIO - 0.002, 0.022), V(RAIO, 0.04), ...fr(ALTO / 3), ...fr((ALTO * 2) / 3), V(RAIO, ALTO - 0.025), V(RAIO + 0.006, ALTO - 0.012), V(RAIO + 0.006, ALTO), V(RAIO - 0.008, ALTO + 0.002)];
  const lata = new THREE.LatheGeometry(perfil, 18), uv = lata.attributes.uv, p = lata.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setY(i, p.getY(i) / ALTO);   // v pela altura, não pelo índice do perfil
  const partes = [noRet(lata, R.lata)];
  partes.push(noRet(new THREE.CylinderGeometry(RAIO - 0.008, RAIO - 0.008, ALTO - BRASA, 18, 1, true).translate(0, (ALTO + BRASA) / 2, 0), R.dentro));
  const brasa = new THREE.CircleGeometry(RAIO - 0.008, 18).rotateX(-Math.PI / 2).translate(0, BRASA, 0);
  partes.push(noRet(brasa, R.brasa));
  // lenha saindo pela boca
  const r = semente(97);
  for (let k = 0; k < 4; k++) {
    const pau = new THREE.BoxGeometry(0.045 + r() * 0.02, 0.42 + r() * 0.12, 0.05, 1, 1, 1);
    const a = (k / 4) * 6.28 + r() * 0.6;
    pau.rotateZ(0.35 + r() * 0.3).rotateY(a).translate(Math.cos(a) * 0.08, BRASA + 0.17, -Math.sin(a) * 0.08);
    partes.push(noRet(pau, R.lenha));
  }
  GEO_TAMBOR = mergeGeometries(partes);
  return GEO_TAMBOR;
}

// --- chama --------------------------------------------------------------------------------------------------------
const RUIDO = /* glsl */`
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { s += a * ruido(p); p *= 2.03; a *= 0.5; } return s; }
`;
let MAT_CHAMA = null;
function materialChama() {
  if (MAT_CHAMA) return MAT_CHAMA;
  MAT_CHAMA = new THREE.ShaderMaterial({
    uniforms: { uTempo: TEMPO },
    vertexShader: /* glsl */`
      attribute float aSemente; varying vec2 vUv; varying float vSemente;
      void main() { vUv = uv; vSemente = aSemente + modelMatrix[3].x * 1.7 + modelMatrix[3].z * 2.3;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTempo; varying vec2 vUv; varying float vSemente;
      ${RUIDO}
      void main() {
        vec2 p = vUv; float t = uTempo + vSemente * 3.1;
        float n = fbm(vec2(p.x * 3.0 + vSemente * 5.0, p.y * 2.4 - t * 2.3));
        float m = fbm(vec2(p.x * 6.0 - vSemente, p.y * 5.0 - t * 3.7));
        float larg = mix(0.44, 0.03, pow(p.y, 0.8));
        float dx = abs(p.x - 0.5 + (n - 0.5) * 0.35 * p.y);
        float forma = smoothstep(larg, larg * 0.25, dx) * smoothstep(1.0, 0.35, p.y + (n - 0.5) * 0.5 + (m - 0.5) * 0.2) * smoothstep(0.0, 0.06, p.y);
        float calor = clamp(forma * (0.55 + 0.7 * n) * (1.15 - p.y * 0.4), 0.0, 1.0);
        vec3 cor = mix(vec3(0.75, 0.12, 0.01), vec3(1.0, 0.5, 0.08), smoothstep(0.15, 0.55, calor));
        cor = mix(cor, vec3(1.0, 0.88, 0.55), smoothstep(0.65, 0.95, calor));
        gl_FragColor = vec4(cor * 1.5, calor);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  return MAT_CHAMA;
}
let GEO_CHAMA = null;
function geoChama() {
  if (GEO_CHAMA) return GEO_CHAMA;
  const planos = [0, 1, 2].map((k) => { const p = new THREE.PlaneGeometry(0.7, 1.2).translate(0, 0.6, 0).rotateY((k * Math.PI) / 3); p.setAttribute('aSemente', new THREE.Float32BufferAttribute(new Array(4).fill(k * 0.37), 1)); return p; });
  GEO_CHAMA = mergeGeometries(planos);
  return GEO_CHAMA;
}
// fagulhas: pontos que sobem e voltam ao começo, piscando
let MAT_FAGULHA = null, GEO_FAGULHA = null;
function fagulhas() {
  if (!GEO_FAGULHA) {
    const r = semente(661), n = 22, pos = new Float32Array(n * 3), fase = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = r() * 6.28, rr = r() * 0.18; pos.set([Math.cos(a) * rr, 0, Math.sin(a) * rr], i * 3); fase[i] = r(); }
    GEO_FAGULHA = new THREE.BufferGeometry();
    GEO_FAGULHA.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    GEO_FAGULHA.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    GEO_FAGULHA.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  }
  MAT_FAGULHA ??= new THREE.ShaderMaterial({
    uniforms: { uTempo: TEMPO },
    vertexShader: /* glsl */`
      uniform float uTempo; attribute float aFase; varying float vVida;
      void main() { float s = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.61;
        float v = fract(uTempo * (0.35 + aFase * 0.3) + aFase + s); vVida = v;
        vec3 p = position + vec3(sin(v * 9.0 + aFase * 20.0) * 0.12 * v, v * 1.9, cos(v * 7.0 + aFase * 13.0) * 0.12 * v);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.0 - v) * 42.0 / -mv.z; }`,
    fragmentShader: /* glsl */`
      varying float vVida;
      void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        float a = (1.0 - vVida) * smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(1.0, 0.6, 0.18) * 1.6, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(GEO_FAGULHA, MAT_FAGULHA);
  p.frustumCulled = false;
  return p;
}
let TEX_BRILHO = null;
function brilho() {
  if (!TEX_BRILHO) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, 'rgba(255,170,80,0.9)'); q.addColorStop(0.3, 'rgba(255,120,40,0.35)'); q.addColorStop(1, 'rgba(255,100,30,0)');
    g.fillStyle = q; g.fillRect(0, 0, 64, 64);
    TEX_BRILHO = new THREE.CanvasTexture(c); TEX_BRILHO.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX_BRILHO, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(2.4);
  return s;
}

// tambor (malha estática) e chama (grupo que anima, com a base na boca do tambor), na origem
export function criarFogo() {
  const tambor = new THREE.Mesh(geoTambor(), materialTambor());
  tambor.castShadow = tambor.receiveShadow = true;
  const chama = new THREE.Group();
  const planos = new THREE.Mesh(geoChama(), materialChama());
  planos.frustumCulled = false;
  const halo = brilho(); halo.position.y = 0.45;
  chama.add(planos, halo, fagulhas());
  chama.position.y = BRASA;
  chama.rotation.y = Math.random() * 6.28;
  chama.traverse((o) => { o.userData.dinamico = true; });
  return { tambor, chama };
}
