// Peças visuais dos cenários das cutscenes (área 4): céu, silhuetas do Rio, mar, palmeiras, velas, partículas.
// Tudo é gerado em código (canvas e geometrias simples), sem arquivos de imagem.
// PROVISÓRIO: cores e formas aguardam a aprovação do visual.
import * as THREE from 'three';
import { texturaImagem, relevoDe } from '../world/texturasImagem.js';

export const rng = (seed) => {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

export function textura(w, h, desenhar, { repetir = false, rep = [1, 1], compartilhada = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repetir) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
  }
  t.userData.compartilhada = compartilhada;
  return t;
}

// Libera geometrias, materiais e texturas (menos as compartilhadas) de uma cena inteira.
export function liberar(raiz) {
  raiz.traverse((o) => {
    o.geometry?.dispose();
    if (o.material) {
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
        for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) {
          if (m[k] && !m[k].userData.compartilhada) m[k].dispose();
        }
        m.dispose();
      });
    }
  });
}

// --- Brilho (sprite aditivo) -----------------------------------------------------------------
let brilhoTex = null;
export function brilho(cor, tamanho, opacidade = 1) {
  brilhoTex ??= textura(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, { compartilhada: true });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: brilhoTex, color: cor, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: opacidade, fog: false,
  }));
  s.scale.setScalar(tamanho);
  return s;
}

// --- Céu com sol -----------------------------------------------------------------------------
// paradas: [[0, '#cor topo'], ..., [1, '#cor horizonte']]; sol: { dir:[x,y,z], cor, tamanho }
export function ceu(scene, { paradas, sol }) {
  const mapa = textura(8, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    paradas.forEach(([p, c]) => g.addColorStop(p, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(160, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: mapa, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  dome.renderOrder = -20;
  scene.add(dome);
  if (sol) {
    const dir = new THREE.Vector3(...sol.dir).normalize();
    const halo = brilho(sol.cor, sol.tamanho, 0.9);
    const nucleo = brilho(0xffffff, sol.tamanho * 0.22, 1);
    [halo, nucleo].forEach((s, i) => {
      s.position.copy(dir).multiplyScalar(150);
      s.renderOrder = -19 + i;
      scene.add(s);
    });
  }
  return dome;
}

// --- Silhuetas (desenhadas num canvas panorâmico; a base do canvas é o chão) ----------------
export const silhueta = {
  morros(ctx, W, H, r, { base = 0.3, amp = 0.2 } = {}) {
    const ondas = Array.from({ length: 4 }, (_, i) => ({ a: 0.5 + r() * 0.5, k: (i + 1) * 2 + Math.floor(r() * 3), p: r() * 6.28 }));
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) {
      let s = 0;
      ondas.forEach(({ a, k, p }, i) => { s += (a / (i + 1)) * Math.sin((x / W) * Math.PI * 2 * k + p); });
      ctx.lineTo(x, H * (1 - base - amp * ((s + 1.6) / 3.2)));
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  },
  // Pão de Açúcar + Morro da Urca com o bondinho, centrado em u (0..1 do panorama)
  paoDeAcucar(ctx, W, H, u, esc = 1) {
    const cx = u * W;
    const cupula = (x0, larg, alt, exp) => {
      ctx.beginPath();
      ctx.moveTo(x0 - larg, H);
      for (let i = -1; i <= 1.0001; i += 0.02) {
        const y = H - alt * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(i), exp)), 1 / 1.7);
        ctx.lineTo(x0 + i * larg, y);
      }
      ctx.lineTo(x0 + larg, H);
      ctx.closePath();
      ctx.fill();
    };
    cupula(cx - 150 * esc, 130 * esc, H * 0.3, 2.2);   // Morro da Urca
    cupula(cx + 20 * esc, 115 * esc, H * 0.62, 2.6);   // Pão de Açúcar
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 150 * esc, H - H * 0.31);
    ctx.lineTo(cx + 20 * esc, H - H * 0.62);
    ctx.stroke();
  },
  // Corcovado com o Cristo Redentor no topo
  cristo(ctx, W, H, u, esc = 1) {
    const cx = u * W;
    const alt = H * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - 330 * esc, H);
    for (let i = -1; i <= 1.0001; i += 0.02) {
      ctx.lineTo(cx + i * 330 * esc, H - alt * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(i), 1.7)), 0.9));
    }
    ctx.lineTo(cx + 330 * esc, H);
    ctx.closePath();
    ctx.fill();
    const topo = H - alt;
    ctx.fillRect(cx - 2.5, topo - 30, 5, 32);
    ctx.fillRect(cx - 14, topo - 25, 28, 4);
    ctx.beginPath();
    ctx.arc(cx, topo - 33, 3.2, 0, 7);
    ctx.fill();
  },
  predios(ctx, W, H, r, { minH = 0.15, maxH = 0.5, janelas = 0.0, quebrados = 0.0, janelaCor = '#ffd9a0' } = {}) {
    let x = 0;
    while (x < W) {
      const w = 14 + r() * 36;
      const h = H * (minH + r() * (maxH - minH));
      const topo = H - h;
      ctx.fillRect(x, topo, w, h);
      if (r() < 0.25) ctx.fillRect(x + w / 2 - 1, topo - 10 - r() * 14, 2, 24);
      if (r() < quebrados) {
        ctx.beginPath();
        ctx.moveTo(x, topo);
        ctx.lineTo(x + w * 0.3, topo - 8);
        ctx.lineTo(x + w * 0.55, topo + 6);
        ctx.lineTo(x + w * 0.8, topo - 5);
        ctx.lineTo(x + w, topo);
        ctx.closePath();
        ctx.fill();
      }
      if (janelas > 0) {
        const antes = ctx.fillStyle;
        ctx.fillStyle = janelaCor;
        for (let jy = topo + 8; jy < H - 6; jy += 11) for (let jx = x + 4; jx < x + w - 5; jx += 9) if (r() < janelas) ctx.fillRect(jx, jy, 3, 4);
        ctx.fillStyle = antes;
      }
      x += w + r() * 8;
    }
  },
  fumaca(ctx, W, H, u, altura = 0.7, cor = 'rgba(70,55,60,0.55)') {
    const cx = u * W;
    const antes = ctx.fillStyle;
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const y = H - t * H * altura;
      const rad = 12 + t * 46;
      const g = ctx.createRadialGradient(cx + Math.sin(i * 1.7) * 10 * t, y, 0, cx + Math.sin(i * 1.7) * 10 * t, y, rad);
      g.addColorStop(0, cor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad - 20, y - rad, rad * 2 + 40, rad * 2);
    }
    ctx.fillStyle = antes;
  },
};

// Camada panorâmica em volta do palco. desenhar(ctx, W, H, r) usa ctx.fillStyle = cor.
export function panorama(scene, { raio, altura, cor, seed = 1, desenhar, ordem = 0 }) {
  const W = 3072, H = 384;
  const mapa = textura(W, H, (ctx) => {
    ctx.fillStyle = cor;
    desenhar(ctx, W, H, rng(seed));
  });
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(raio, raio, altura, 64, 1, true),
    new THREE.MeshBasicMaterial({ map: mapa, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false })
  );
  m.position.y = altura / 2;
  m.renderOrder = -10 + ordem;
  scene.add(m);
  return m;
}

// --- Mar com o brilho do sol ----------------------------------------------------------------
export function mar(scene, { z0, paradas, brilhoCor = '#ffd3a0', inclinacao = -0.3 }) {
  const S = 1024;
  const mapa = textura(S, S, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);   // topo = horizonte, base = perto
    paradas.forEach(([p, c]) => g.addColorStop(p, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const r = rng(7);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 900; i++) ctx.fillRect(r() * w, r() * h, 8 + r() * 30, 1);
    ctx.fillStyle = brilhoCor;
    for (let i = 0; i < 3800; i++) {
      const t = r();                                   // 0 = horizonte, 1 = perto
      const d = 600 * (1 - t);
      const cx = w / 2 + inclinacao * d * (w / 600) + (r() - 0.5) * (30 + (1 - t) * 40);
      ctx.globalAlpha = 0.25 + r() * 0.6;
      ctx.fillRect(cx, t * h, 2 + r() * 5, 1 + r());
    }
    ctx.globalAlpha = 1;
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600),
    new THREE.MeshBasicMaterial({ map: mapa, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.03, z0 - 300);
  scene.add(m);
  return m;
}

// --- Palmeira low-poly ------------------------------------------------------------------------
export function palmeira(altura = 7, inclin = 0.25, seed = 1) {
  const g = new THREE.Group();
  const r = rng(seed);
  // tronco com os anéis das folhas que caíram (imagem quase branca: o marrom continua o do material)
  const tronco = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 1, map: texturaImagem('tronco.jpg'), normalMap: relevoDe('tronco_relevo.png', 2.5).normal });
  const folha = new THREE.MeshStandardMaterial({ color: 0x2e5a3a, roughness: 0.8, side: THREE.DoubleSide });
  const seg = 6, h = altura / seg;
  let x = 0, y = 0;
  for (let i = 0; i < seg; i++) {
    const ang = inclin * ((i + 0.5) / seg);
    const raio = 0.3 - 0.14 * (i / seg);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(raio * 0.9, raio, h * 1.06, 8), tronco);
    m.position.set(x + Math.sin(ang) * h / 2, y + Math.cos(ang) * h / 2, 0);
    m.rotation.z = -ang;
    m.castShadow = true;
    g.add(m);
    x += Math.sin(ang) * h;
    y += Math.cos(ang) * h;
  }
  const copa = new THREE.Group();
  copa.position.set(x, y, 0);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const fg = new THREE.Group();
    fg.rotation.y = (i / n) * Math.PI * 2 + r() * 0.3;
    let pai = fg;
    for (let j = 0; j < 3; j++) {
      const pivot = new THREE.Group();
      pivot.position.x = j ? 0.95 : 0;
      pivot.rotation.z = -(0.15 + 0.4 * j + r() * 0.1);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.03, 0.55 - j * 0.16), folha);
      leaf.position.x = 0.475;
      leaf.castShadow = true;
      pivot.add(leaf);
      pai.add(pivot);
      pai = pivot;
    }
    copa.add(fg);
  }
  g.add(copa);
  return g;
}

// --- Velas ------------------------------------------------------------------------------------
export function velas(scene, posicoes, seed = 3) {
  const r = rng(seed);
  const cera = new THREE.MeshStandardMaterial({ color: 0xf1e8d2, roughness: 0.9 });
  const chama = new THREE.MeshBasicMaterial({ color: 0xffc766 });
  const itens = posicoes.map(([x, y, z]) => {
    const alt = 0.14 + r() * 0.14;
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, alt, 8), cera);
    v.position.set(x, y + alt / 2, z);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 6), chama);
    c.position.set(x, y + alt + 0.05, z);
    const b = brilho(0xffa94d, 0.7, 0.55);
    b.position.set(x, y + alt + 0.06, z);
    scene.add(v, c, b);
    return { b, fase: r() * 6.28 };
  });
  return (t) => itens.forEach(({ b, fase }) => {
    b.scale.setScalar(0.62 + Math.sin(t * 9 + fase) * 0.06 + Math.sin(t * 23 + fase * 2) * 0.03);
  });
}

// --- Flores (instanciadas) --------------------------------------------------------------------
export function flores(scene, areas, seed = 5) {
  const r = rng(seed);
  const total = areas.reduce((s, a) => s + a.n, 0);
  const haste = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.3, 0.025), new THREE.MeshStandardMaterial({ color: 0x2f5d3a }), total);
  const cabeca = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.09, 0.11), new THREE.MeshStandardMaterial({ roughness: 0.7 }), total);
  const cores = [0xe8e2d0, 0xd94b5b, 0xf2c14e, 0xe27bb0, 0xffffff].map((c) => new THREE.Color(c));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let i = 0;
  areas.forEach(({ x, z, w, d, y = 0, n }) => {
    for (let k = 0; k < n; k++, i++) {
      const px = x + (r() - 0.5) * w, pz = z + (r() - 0.5) * d;
      const alt = 0.25 + r() * 0.15;
      e.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(px, y + alt / 2, pz), q, new THREE.Vector3(1, alt / 0.3, 1));
      haste.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(px, y + alt, pz), q, new THREE.Vector3(1, 1, 1));
      cabeca.setMatrixAt(i, m);
      cabeca.setColorAt(i, cores[Math.floor(r() * cores.length)]);
    }
  });
  scene.add(haste, cabeca);
}

// --- Partículas flutuantes (poeira, brasas) ----------------------------------------------------
export function particulas(scene, { n = 120, caixa = [24, 8, 18], centro = [0, 0, -2], cor = 0xffc080, tamanho = 0.09, subida = 0.25, deriva = 0.4, opacidade = 0.8 }) {
  const r = rng(11);
  const base = new Float32Array(n * 3), fase = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    base[i * 3] = centro[0] + (r() - 0.5) * caixa[0];
    base[i * 3 + 1] = r() * caixa[1];
    base[i * 3 + 2] = centro[2] + (r() - 0.5) * caixa[2];
    fase[i] = r() * 6.28;
  }
  const pos = new Float32Array(base);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  brilho(0xffffff, 1);   // garante a textura compartilhada
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    map: brilhoTex, color: cor, size: tamanho * 6, transparent: true, opacity: opacidade,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  pts.frustumCulled = false;
  scene.add(pts);
  return (t) => {
    for (let i = 0; i < n; i++) {
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.6 + fase[i]) * deriva;
      pos[i * 3 + 1] = (base[i * 3 + 1] + t * subida * (0.5 + (fase[i] % 1))) % caixa[1];
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.5 + fase[i]) * deriva;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// --- Luz direcional com sombra cobrindo o palco -------------------------------------------------
export function sol(scene, cor, intensidade, pos, area = 18) {
  const l = new THREE.DirectionalLight(cor, intensidade);
  l.position.set(...pos);
  l.castShadow = true;
  l.shadow.mapSize.set(1024, 1024);
  const c = l.shadow.camera;
  c.left = -area; c.right = area; c.top = area; c.bottom = -area; c.near = 1; c.far = 90;
  l.shadow.bias = -0.0005;
  scene.add(l);
  return l;
}

// --- Lua com halo (na direção dir, como o sol do ceu) --------------------------------------------
let luaTex = null;
export function lua(scene, { dir, tamanho = 8, cor = 0xf4f6ff, halo = 0xa8b8ff, haloForca = 0.22 }) {
  luaTex ??= textura(128, 128, (ctx, w, h) => {
    const r = rng(77);
    const g = ctx.createRadialGradient(w * 0.46, h * 0.44, 0, w / 2, h / 2, w * 0.46);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.75, '#e8ecf4'); g.addColorStop(0.97, '#b8c0d0'); g.addColorStop(1, 'rgba(184,192,208,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w * 0.46, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 6; i++) {   // mares (manchas mais escuras, bem de leve)
      ctx.fillStyle = `rgba(150,160,180,${0.08 + r() * 0.1})`;
      ctx.beginPath(); ctx.ellipse(w * (0.25 + r() * 0.5), h * (0.25 + r() * 0.5), 6 + r() * 16, 5 + r() * 12, r() * 3, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(160,168,185,${0.08 + r() * 0.1})`; ctx.beginPath(); ctx.arc(w * (0.1 + r() * 0.8), h * (0.1 + r() * 0.8), 1 + r() * 2.5, 0, 7); ctx.fill(); }
  }, { compartilhada: true });
  const d = new THREE.Vector3(...dir).normalize().multiplyScalar(150);
  const disco = new THREE.Sprite(new THREE.SpriteMaterial({ map: luaTex, color: cor, fog: false, depthWrite: false, transparent: true }));
  disco.scale.setScalar(tamanho);
  const brilhoLua = brilho(halo, tamanho * 3.2, haloForca);
  [brilhoLua, disco].forEach((s, i) => { s.position.copy(d); s.renderOrder = -19 + i; scene.add(s); });
  return disco;
}

// --- Estrelas na metade de cima do céu (um desenho só) ---------------------------------------------
export function estrelas(scene, { n = 380, raio = 150, minAlt = 0.18, brilhoMax = 1, seed = 21 } = {}) {
  const r = rng(seed);
  const pos = new Float32Array(n * 3), cor = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, y = minAlt + Math.pow(r(), 0.7) * (1 - minAlt), rr = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * rr * raio, y * raio, Math.sin(a) * rr * raio], i * 3);
    const b = (0.25 + Math.pow(r(), 3) * 0.75) * brilhoMax * Math.min(1, (y - minAlt) * 4);
    cor.set([b * 0.9, b * 0.94, b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
  pts.renderOrder = -19.5;
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
}

// --- Colunas de fumaça subindo da cidade (todas num desenho só) -------------------------------------
// Cada coluna é uma fila de baforadas que nascem embaixo, crescem, entortam com o vento e somem no alto.
// colunas: [{ u, raio, altura, larg, vel }]; u segue o panorama (0..1 em volta). Fica entre as duas camadas
// do panorama (renderOrder), sem gravar profundidade. Devolve (t) => void.
let fumacaTex = null;
export function colunasFumaca(scene, colunas, { baixo = 0x4a3a3a, alto = 0x6a7088, opacidade = 0.8, vento = [1, 0, 0.25], baforadas = 9, ordem = -9.5, seed = 5 } = {}) {
  fumacaTex ??= textura(128, 128, (ctx, w, h) => {
    const r = rng(91);
    for (let i = 0; i < 16; i++) {
      const x = w * (0.3 + r() * 0.4), y = h * (0.3 + r() * 0.4), rad = w * (0.16 + r() * 0.2), v = Math.round(150 + r() * 105);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${v},${v},${v},0.35)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    const img = ctx.getImageData(0, 0, w, h);   // grão de fumaça e borda que some
    for (let i = 0; i < img.data.length; i += 4) {
      const px = (i / 4) % w, py = Math.floor(i / 4 / w), dd = Math.hypot(px - w / 2, py - h / 2) / (w / 2);
      img.data[i + 3] *= Math.max(0, 1 - dd * dd) * (0.8 + r() * 0.4);
    }
    ctx.putImageData(img, 0, 0);
  }, { compartilhada: true });
  const r = rng(seed);
  const n = colunas.length * baforadas;
  const centro = new Float32Array(n * 4 * 3), canto = new Float32Array(n * 4 * 2), info = new Float32Array(n * 4 * 4), idx = [];
  let k = 0;
  colunas.forEach(({ u, raio = 96, altura = 50, larg = 12, vel = 0.012 }) => {
    const a = u * Math.PI * 2, cx = Math.sin(a) * raio, cz = Math.cos(a) * raio;
    for (let b = 0; b < baforadas; b++, k++) {
      const fase = (b + r() * 0.5) / baforadas;
      for (let c = 0; c < 4; c++) {
        const v = k * 4 + c;
        centro.set([cx, 0, cz], v * 3);
        canto.set([c % 2 ? 1 : -1, c > 1 ? 1 : -1], v * 2);
        info.set([fase, altura, larg * (0.85 + r() * 0.3), vel], v * 4);
      }
      idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 2, k * 4 + 1, k * 4 + 3);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(centro, 3));
  geo.setAttribute('aCanto', new THREE.BufferAttribute(canto, 2));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  geo.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTempo: { value: 0 }, uMapa: { value: fumacaTex }, uBaixo: { value: new THREE.Color(baixo) }, uAlto: { value: new THREE.Color(alto) },
      uOpac: { value: opacidade }, uVento: { value: new THREE.Vector3(...vento) },
    },
    vertexShader: `
      attribute vec2 aCanto; attribute vec4 aInfo;
      uniform float uTempo; uniform vec3 uVento;
      varying vec2 vUv; varying float vA; varying float vU;
      void main() {
        float u = fract(aInfo.x + uTempo * aInfo.w);
        vec3 c = position + vec3(0.0, u * aInfo.y, 0.0) + uVento * (u * u * aInfo.y * 0.55);
        float s = aInfo.z * (0.45 + 0.75 * u) * (0.8 + 0.4 * fract(aInfo.x * 53.7));
        float giro = aInfo.x * 6.28 + uTempo * 0.06;
        vec2 q = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * aCanto;
        vec4 mv = modelViewMatrix * vec4(c, 1.0);
        mv.xy += q * s + vec2(sin(aInfo.x * 91.3), cos(aInfo.x * 47.1)) * aInfo.z * 0.22 * (0.3 + u);   // baforadas fora da linha: a coluna não vira cone
        vUv = aCanto * 0.5 + 0.5; vU = u;
        vA = smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.5, 1.0, u));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMapa; uniform vec3 uBaixo; uniform vec3 uAlto; uniform float uOpac;
      varying vec2 vUv; varying float vA; varying float vU;
      void main() {
        vec4 t = texture2D(uMapa, vUv);
        vec3 c = mix(uBaixo, uAlto, smoothstep(0.0, 0.7, vU)) * (0.75 + 0.45 * t.r);
        gl_FragColor = vec4(c, t.a * vA * uOpac);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = ordem;
  scene.add(m);
  return (t) => { mat.uniforms.uTempo.value = t; };
}

// Clarão de fogo no pé do horizonte (pinta no canvas do panorama, embaixo das colunas de fumaça)
export function claraoFogo(ctx, W, H, u, { larg = 70, alt = 0.35, cor = '255,120,50', forca = 0.55 } = {}) {
  const cx = u * W, antes = ctx.fillStyle;
  const g = ctx.createRadialGradient(cx, H, 0, cx, H, larg * 1.6);
  g.addColorStop(0, `rgba(${cor},${forca})`); g.addColorStop(0.4, `rgba(${cor},${forca * 0.35})`); g.addColorStop(1, `rgba(${cor},0)`);
  ctx.fillStyle = g;
  ctx.save(); ctx.translate(cx, H); ctx.scale(1, (alt * H) / (larg * 1.6)); ctx.translate(-cx, -H);
  ctx.fillRect(cx - larg * 1.6, H - larg * 1.6, larg * 3.2, larg * 1.6);
  ctx.restore();
  ctx.fillStyle = antes;
}
