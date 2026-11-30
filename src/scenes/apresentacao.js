// Modo apresentação da fase (tecla H), trazido da entrega 4 do repositório de entregas: o jogo para, o ponteiro
// solta e o painel (src/ui/Painel.js) mostra o que as entregas 2 e 3 avaliaram, agora no jogo final:
//   - câmeras: a de 1ª pessoa do jogo, uma orbital (geral), uma fixa no alto e a ortográfica para comparar, com a
//     matriz de projeção montada à mão (src/core/projecao.js) e o campo de visão;
//   - luzes: as cinco fontes da fase, cada uma liga e desliga (a dos postes e do fogo é assada no cenário);
//   - texturas: as imagens de assets/texturas nas peças da fase, sem textura (só a cor média) ou com a grade UV, e o
//     desenho das coordenadas UV de cada peça sobre a imagem.
// Um zumbi caminhante parado (só o modelo, sem comportamento) aparece a 3 m do Rafael, para medir o tamanho na tela
// e mostrar a roupa texturizada. Ao sair, tudo volta como estava.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CameraPerspectiva } from '../core/projecao.js';
import { CATALOGO, texturaImagem, usoDe, corMedia, imagem } from '../world/texturasImagem.js';
import { definirLuzAssada } from '../world/iluminacaoAssada.js';
import { createHumanoid, compactarHumanoide } from '../entities/Humanoid.js';
import { decorarZumbi } from '../entities/visuaisZumbi.js';
import { ZOMBIES } from '../data/zombies.js';
import { criarPainel } from '../ui/Painel.js';

const POR_ARQUIVO = Object.fromEntries(Object.entries(CATALOGO).map(([chave, c]) => [c.arquivo, chave]));
const ROTULOS = {
  calcadao: 'Calçadão', asfalto: 'Avenida', reboco: 'Reboco', concreto: 'Meio-fio', madeira: 'Quiosque',
  telha: 'Telhado', tronco: 'Coqueiro', jeans: 'Calça', malha: 'Camisa', camisaRasgada: 'Roupa do zumbi',
};
// como a geometria de cada peça leva o UV (o tipo da geometria do three.js)
const COMO_GEOMETRIA = {
  PlaneGeometry: 'Plano: u vai de 0 a 1 na largura e v de 0 a 1 na profundidade.',
  BoxGeometry: 'Caixa: cada uma das seis faces vai de 0 a 1 em u e v.',
  CylinderGeometry: 'Cilindro: u dá a volta (0 a 1) e v sobe pela altura (0 a 1).',
  ConeGeometry: 'Cone: u dá a volta e v sobe até a ponta.',
  CapsuleGeometry: 'Cápsula: u dá a volta e v percorre o comprimento.',
  BufferGeometry: 'Malha juntada: as peças iguais do mapa viram uma malha só, e cada peça guarda o UV que tinha.',
};
const COMO_TEXTURA = {
  calcadao: 'A imagem se repete a cada 2,5 m, então as pedrinhas têm o mesmo tamanho na orla inteira. O relevo usa as mesmas coordenadas.',
  asfalto: 'A imagem se repete a cada 4 m ao longo da avenida.',
  reboco: 'A imagem é clara: a cor de cada prédio tinge o reboco.',
  concreto: 'No meio-fio, a imagem se repete 12 vezes nos 52 m da rua: uma junta a cada 4,3 m.',
  madeira: 'O veio fica na horizontal em todas as faces.',
  telha: 'O UV do telhado é calculado em metros (uvMundo): 1,4 m de telhado por imagem.',
  tronco: 'A imagem é quase branca: o marrom é a cor do material, e a textura desenha os anéis por cima.',
  jeans: 'A imagem é clara: cada calça tinge com a sua cor.',
  malha: 'A imagem é clara: cada camisa tinge com a sua cor.',
  camisaRasgada: 'A imagem é clara: a cor da camisa de cada zumbi tinge a roupa encardida.',
};

export class ModoApresentacao {
  constructor(arena) {
    this.arena = arena;
    this.ativo = false;
  }

  // ---------------------------------------------------------------------------------------------
  // montagem (na primeira vez que abre)
  // ---------------------------------------------------------------------------------------------
  _montar() {
    const a = this.arena;
    const scene = a.scene;
    this.vitrine = this._zumbiVitrine();
    scene.add(this.vitrine);
    this.cameras = this._cameras();
    this.luzes = this._luzes();
    this.texturas = this._texturas();
    // ajudas visuais (G): grade de 1 m e eixos (X vermelho, Y verde, Z azul), como na entrega 1
    const grade = new THREE.GridHelper(60, 60, 0x000000, 0x555555);
    grade.position.y = 0.03;
    const eixos = new THREE.AxesHelper(3);
    eixos.position.y = 0.04;
    this.ajudas = [grade, eixos];
    this.ajudas.forEach((h) => { h.visible = false; scene.add(h); });
    this.montado = true;
  }

  _zumbiVitrine() {
    const def = ZOMBIES.caminhante;
    // mesmo modelo e mesmos materiais dos caminhantes da fase (cache por tipo): o modo de textura vale para todos
    const g = createHumanoid({ armsForward: true, ...def.look, scale: def.scale, cache: 'caminhante' });
    decorarZumbi(g, def.visual);
    compactarHumanoide(g);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.visible = false;
    return g;
  }

  _cameras() {
    const a = this.arena;
    const aspecto = () => a.game.aspect;
    const renderer = a.game.renderer;
    const half = a.phase.arena.half ?? 26;
    // 1) Primeira pessoa: a câmera do jogo, parada onde o Rafael estava
    const primeira = a.rig.camera;
    // 2) Geral: orbital (arrastar gira, roda aproxima), como na entrega 1
    const geral = new CameraPerspectiva(55, aspecto(), 0.1, 400);
    const orbita = new OrbitControls(geral, renderer.domElement);
    orbita.maxPolarAngle = Math.PI / 2.08;
    orbita.minDistance = 1.5;
    orbita.maxDistance = 60;
    orbita.enableDamping = true;
    orbita.dampingFactor = 0.08;
    orbita.enabled = false;
    // 3) Do alto: fixa num canto do mapa, a 16 m, olhando para o meio
    const alto = new CameraPerspectiva(42, aspecto(), 0.1, 400);
    alto.position.set(-half + 2, 16, half + 2);
    alto.lookAt(0, 0, 0);
    const modos = [
      { id: 'primeira', nome: '1ª pessoa', detalhe: 'Pelos olhos do Rafael. É a câmera do jogo.', camera: primeira },
      { id: 'geral', nome: 'Geral', detalhe: 'Orbital: arraste para girar, roda para aproximar.', camera: geral },
      { id: 'alto', nome: 'Do alto', detalhe: 'Fixa num canto do mapa, a 16 m de altura, olhando para o meio.', camera: alto },
    ];
    const ortografica = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
    let indice = 0, orto = false;
    const foco = new THREE.Vector3();

    const distanciaFoco = () => {
      const m = modos[indice];
      if (m.id === 'geral') return geral.position.distanceTo(orbita.target);
      if (m.id === 'primeira') return 10;
      return m.camera.position.distanceTo(foco.copy(a.player.pos).setY(1));
    };
    const atualizarOrto = () => {
      const cam = modos[indice].camera;
      cam.updateMatrixWorld();
      cam.matrixWorld.decompose(ortografica.position, ortografica.quaternion, ortografica.scale);
      const meiaAltura = distanciaFoco() * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2);
      Object.assign(ortografica, { top: meiaAltura, bottom: -meiaAltura, left: -meiaAltura * cam.aspect, right: meiaAltura * cam.aspect, near: cam.near, far: cam.far });
      ortografica.updateProjectionMatrix();
    };

    return {
      modos,
      get indice() { return indice; },
      get modo() { return modos[indice]; },
      get ortografico() { return orto; },
      // a câmera que vai para o render
      get camera() { return orto ? ortografica : modos[indice].camera; },
      selecionar(i) {
        indice = (i + modos.length) % modos.length;
        orbita.enabled = modos[indice].id === 'geral';
        if (orto) atualizarOrto();
      },
      proxima() { this.selecionar(indice + 1); },
      alternarOrto(valor = !orto) {
        orto = valor;
        if (orto) atualizarOrto();
      },
      // leva a câmera geral até uma peça (painel de texturas). Peças de personagem são vistas de frente; os planos
      // enormes do chão e as malhas juntadas mostram só um trecho perto do Rafael.
      focar(objeto, deFrente = false) {
        orto = false;
        this.selecionar(1);
        objeto.updateWorldMatrix(true, false);
        const caixa = new THREE.Box3().setFromObject(objeto);
        const centro = caixa.getCenter(new THREE.Vector3());
        let raio = caixa.getSize(new THREE.Vector3()).length() / 2;
        if (raio > 12) {
          const p = a.player.pos;
          centro.set(THREE.MathUtils.clamp(p.x, caixa.min.x, caixa.max.x), THREE.MathUtils.clamp(1, caixa.min.y, caixa.max.y), THREE.MathUtils.clamp(p.z, caixa.min.z, caixa.max.z));
          raio = 3;
        }
        const dist = THREE.MathUtils.clamp(raio * 3.2, 1.6, 30);
        const d = deFrente
          ? objeto.getWorldDirection(new THREE.Vector3()).setY(0).normalize().add(new THREE.Vector3(0, 0.35, 0))
          : new THREE.Vector3(0.55, 0.5, 0.7);
        orbita.target.copy(centro);
        geral.position.copy(centro).addScaledVector(d.normalize(), dist);
        orbita.update();
      },
      definirFov(graus) {
        const cam = modos[indice].camera;
        cam.fov = THREE.MathUtils.clamp(Math.round(graus), 15, 110);
        cam.updateProjectionMatrix();
        if (orto) atualizarOrto();
      },
      // ao abrir: a orbital começa atrás do Rafael, olhando para onde ele olhava
      comecar() {
        const p = a.player.pos;
        const dir = new THREE.Vector3(-Math.sin(a.player.yaw), 0, -Math.cos(a.player.yaw));
        orbita.target.set(p.x + dir.x * 3, 1.2, p.z + dir.z * 3);
        geral.position.set(p.x - dir.x * 3.5 + dir.z * 2.5, 3.2, p.z - dir.z * 3.5 - dir.x * 2.5);
        orbita.update();
        indice = 0; orto = false; orbita.enabled = false;
        this.fovJogo = primeira.fov;
      },
      // ao sair: a câmera do jogo volta com a lente que tinha
      terminar() {
        primeira.fov = this.fovJogo;
        primeira.updateProjectionMatrix();
        orbita.enabled = false;
        orto = false;
        indice = 0;
      },
      resize() {
        for (const m of modos) { m.camera.aspect = aspecto(); m.camera.updateProjectionMatrix(); }
        if (orto) atualizarOrto();
      },
      atualizar() {
        if (orbita.enabled) orbita.update();
        if (orto) atualizarOrto();
      },
      dispose() { orbita.dispose(); },
    };
  }

  _luzes() {
    const a = this.arena;
    const L = a.lights;
    const lamps = a.world.lamps ?? [];
    const fogos = a.world.fogos ?? [];
    const helpers = new THREE.Group();
    helpers.visible = false;
    a.scene.add(helpers);
    const lista = [
      { nome: 'Céu noturno', tipo: 'HemisphereLight', cor: L.hemi.color.getHex(), luzes: [L.hemi],
        papel: 'Difusa, vem do céu inteiro. Sem ela, o que não recebe luz direta fica preto.' },
      { nome: 'Lua', tipo: 'DirectionalLight', cor: L.sun.color.getHex(), luzes: [L.sun],
        papel: 'Raios paralelos e frios. É a única que faz sombra no cenário, e a sombra segue o Rafael.' },
      { nome: 'Brilho da cidade', tipo: 'DirectionalLight', cor: L.preenche.color.getHex(), luzes: [L.preenche],
        papel: 'Do lado oposto da lua, quente e sem sombra: o que está de costas para a lua não some no preto.' },
      { nome: 'Postes e fogo', tipo: `PointLight × ${lamps.length + fogos.length} (assada)`, cor: 0xffc880, luzes: [], assada: true,
        papel: 'Calculada uma vez na carga e gravada nos vértices e no chão. Custa quase nada por quadro.' },
      { nome: 'Lanterna do Rafael', tipo: 'SpotLight', cor: a.lanterna.color.getHex(), luzes: [a.lanterna],
        papel: 'Cone de luz preso na câmera. Anda e gira com o Rafael (liga e desliga no jogo com F).' },
    ];
    for (const f of lista) { f.ligada = true; f.base = f.luzes.map((l) => l.intensity); }
    // sinais visíveis de cada fonte que apagam junto (lâmpada, brilho em volta, chama)
    const aplicar = (f) => {
      f.luzes.forEach((l, i) => (l.intensity = f.ligada ? f.base[i] : 0));
      if (f.assada) {
        definirLuzAssada(f.ligada ? 1 : 0, a.scene);
        for (const l of lamps) {
          if (l.userData.bulbo) l.userData.bulbo.material.emissiveIntensity = f.ligada ? 2 : 0;
          if (l.userData.halo) l.userData.halo.visible = f.ligada;
        }
        for (const fg of fogos) fg.chama.visible = f.ligada;
      }
    };
    // fontes: os ajudantes do three.js e uma bolinha em cada luz assada
    const hs = [new THREE.HemisphereLightHelper(L.hemi, 1.5), new THREE.DirectionalLightHelper(L.sun, 3), new THREE.DirectionalLightHelper(L.preenche, 3), new THREE.SpotLightHelper(a.lanterna)];
    hs.forEach((h) => helpers.add(h));
    const bola = new THREE.SphereGeometry(0.25, 10, 6);
    for (const v of a.world.luzes?.virtuais ?? []) {
      const m = new THREE.Mesh(bola, new THREE.MeshBasicMaterial({ color: v.color, wireframe: true, fog: false }));
      m.position.copy(v.userData.mundo);
      helpers.add(m);
    }
    return {
      fontes: lista,
      get helpersVisiveis() { return helpers.visible; },
      alternar(i) { const f = lista[i]; if (!f) return; f.ligada = !f.ligada; aplicar(f); },
      solo(i) { lista.forEach((f, k) => { f.ligada = k === i; aplicar(f); }); },
      todas() { lista.forEach((f) => { f.ligada = true; aplicar(f); }); },
      alternarHelpers() { helpers.visible = !helpers.visible; },
      // a força de cada luz pode ter mudado no jogo (mapa, lanterna): guarda de novo ao abrir
      comecar() { for (const f of lista) f.base = f.luzes.map((l) => l.intensity); },
      atualizar() { if (helpers.visible) hs.forEach((h) => h.update?.()); },
    };
  }

  _texturas() {
    const a = this.arena;
    // materiais da fase que usam uma imagem de assets/texturas (pelo nome da textura, que é o arquivo)
    const registro = new Map();   // material → { chave, map, normalMap, cor, malhas }
    const coletar = () => {
      a.scene.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          const chave = m?.map && POR_ARQUIVO[m.map.name];
          if (!chave) continue;
          if (!registro.has(m)) registro.set(m, { chave, map: m.map, normalMap: m.normalMap, cor: m.color.clone(), malhas: [] });
          registro.get(m).malhas.push(o);
        }
      });
    };
    let modo = 'normal';
    const grade = texturaImagem(CATALOGO.gradeUV.arquivo);
    const grades = new Map();
    const gradeCom = (map) => {
      const k = `${map.repeat.x}|${map.repeat.y}|${map.offset.x}|${map.offset.y}`;
      if (!grades.has(k)) { const g = usoDe(grade, map.repeat.x, map.repeat.y); g.offset.copy(map.offset); grades.set(k, g); }
      return grades.get(k);
    };
    const medias = new Map();
    const media = (chave) => (medias.has(chave) ? medias.get(chave) : medias.set(chave, corMedia(CATALOGO[chave].arquivo)).get(chave));
    const aplicar = () => {
      for (const [m, r] of registro) {
        if (modo === 'uv') { m.map = gradeCom(r.map); m.normalMap = null; m.color.set(0xffffff); }
        else if (modo === 'sem') { m.map = null; m.normalMap = null; m.color.copy(r.cor).multiply(media(r.chave)); }
        else { m.map = r.map; m.normalMap = r.normalMap; m.color.copy(r.cor); }
        m.needsUpdate = true;
      }
    };
    const pos = new THREE.Vector3();
    const esfera = new THREE.Sphere();
    // a peça de exemplo de cada textura: a mais perto do Rafael (as malhas juntadas ficam no mundo, então a
    // distância vem da esfera da geometria)
    const maisPerto = (malhas) => {
      let melhor = null, dMin = Infinity;
      for (const o of malhas) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        esfera.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        const d = Math.max(0, esfera.center.distanceTo(pos) - esfera.radius);
        if (d < dMin) { dMin = d; melhor = o; }
      }
      return melhor;
    };
    const lista = Object.keys(ROTULOS).map((chave) => ({ chave, rotulo: ROTULOS[chave], mesh: null, materiais: new Set(), repeticao: [1, 1, 0, 0], como: '' }));
    const montarLista = () => {
      pos.copy(a.player.pos);
      for (const item of lista) {
        item.materiais.clear();
        const malhas = [];
        for (const [m, r] of registro) if (r.chave === item.chave) { item.materiais.add(m); malhas.push(...r.malhas); }
        // roupa: a peça do zumbi da vitrine, vista de frente
        const doZumbi = malhas.filter((o) => { let p = o; while (p && p !== this.vitrine) p = p.parent; return !!p; });
        item.mesh = maisPerto(doZumbi.length ? doZumbi : malhas);
        item.deFrente = doZumbi.length > 0;
        if (!item.mesh) continue;
        const mats = Array.isArray(item.mesh.material) ? item.mesh.material : [item.mesh.material];
        const map = registro.get(mats.find((m) => item.materiais.has(m))).map;
        item.repeticao = [map.repeat.x, map.repeat.y, map.offset.x, map.offset.y];
        item.como = `${COMO_GEOMETRIA[item.mesh.geometry.type] ?? 'Geometria própria, com o UV calculado no código.'} ${COMO_TEXTURA[item.chave] ?? ''}`;
      }
    };
    const self = this;
    return {
      lista,
      catalogo: CATALOGO,
      outras: Object.values(CATALOGO).filter((c) => !c.onde),
      url: (arquivo) => imagem(arquivo).src,
      imagem,
      get modo() { return modo; },
      definirModo(m) { modo = m; aplicar(); },
      focar(item) { self.cameras.focar(item.mesh, item.deFrente); },
      comecar() { registro.clear(); coletar(); montarLista(); },
    };
  }

  // quem medir na aba de câmeras: o zumbi da vitrine e os dois zumbis vivos mais perto
  _medir() {
    const a = this.arena;
    const vivos = a.zombies.filter((z) => !z.morto).sort((p, q) => p.pos.distanceToSquared(a.player.pos) - q.pos.distanceToSquared(a.player.pos)).slice(0, 2);
    return [
      { nome: 'Zumbi da vitrine', pos: this.vitrine.position, altura: 1.9 * (ZOMBIES.caminhante.scale ?? 1) },
      ...vivos.map((z) => ({ nome: z.def.nome, pos: z.pos, altura: 1.9 * (z.def.scale ?? 1) })),
    ];
  }

  // ---------------------------------------------------------------------------------------------
  // abrir, fechar e o quadro
  // ---------------------------------------------------------------------------------------------
  abrir() {
    if (!this.montado) this._montar();
    const a = this.arena;
    this.ativo = true;
    document.body.classList.add('modo-apresentacao');
    // o zumbi da vitrine a 3 m, de frente para o Rafael
    const p = a.player.pos;
    const dx = -Math.sin(a.player.yaw), dz = -Math.cos(a.player.yaw);
    this.vitrine.position.set(p.x + dx * 3, 0, p.z + dz * 3);
    this.vitrine.rotation.y = Math.atan2(-dx, -dz);
    this.vitrine.visible = true;
    this.vitrine.updateMatrixWorld(true);
    this.cameras.comecar();
    this.luzes.comecar();
    this.texturas.comecar();
    // o painel nasce na primeira vez, depois de achar as peças texturizadas da fase
    this.painel ??= criarPainel({ cameras: this.cameras, luzes: this.luzes, medir: () => this._medir(), texturas: this.texturas });
    this.painel.alternarVisivel(true);
    this.painel.sincronizar();
  }

  fechar() {
    if (!this.ativo) return;
    this.ativo = false;
    document.body.classList.remove('modo-apresentacao');
    this.texturas.definirModo('normal');
    this.luzes.todas();
    if (this.luzes.helpersVisiveis) this.luzes.alternarHelpers();
    this.ajudas.forEach((h) => (h.visible = false));
    this.cameras.terminar();
    this.vitrine.visible = false;
    this.painel.alternarVisivel(false);
  }

  get camera() { return this.cameras.camera; }

  // teclas do modo apresentação (as mesmas das entregas 2 e 3) e o quadro
  update(dt, input) {
    let mudou = false;
    const shift = input.isDown('ShiftLeft', 'ShiftRight');
    if (input.wasPressed('KeyC')) { this.cameras.proxima(); mudou = true; }
    if (input.wasPressed('KeyP')) { this.cameras.alternarOrto(); mudou = true; }
    if (input.wasPressed('Minus') || input.wasPressed('NumpadSubtract')) { this.cameras.definirFov(this.cameras.modo.camera.fov - 5); mudou = true; }
    if (input.wasPressed('Equal') || input.wasPressed('NumpadAdd')) { this.cameras.definirFov(this.cameras.modo.camera.fov + 5); mudou = true; }
    for (let i = 0; i < 5; i++) {
      if (input.wasPressed(`Digit${i + 1}`) || input.wasPressed(`Numpad${i + 1}`)) {
        if (shift) this.luzes.solo(i); else this.luzes.alternar(i);
        mudou = true;
      }
    }
    if (input.wasPressed('Digit0') || input.wasPressed('Numpad0')) { this.luzes.todas(); mudou = true; }
    if (input.wasPressed('KeyL')) { this.luzes.alternarHelpers(); mudou = true; }
    if (input.wasPressed('KeyT')) { this.painel.mostrarAba('texturas'); this.texturas.definirModo(this.texturas.modo === 'sem' ? 'normal' : 'sem'); mudou = true; }
    if (input.wasPressed('KeyU')) { this.painel.mostrarAba('texturas'); this.texturas.definirModo(this.texturas.modo === 'uv' ? 'normal' : 'uv'); mudou = true; }
    if (input.wasPressed('KeyG')) this.ajudas.forEach((h) => (h.visible = !h.visible));
    if (mudou) this.painel.sincronizar();
    this.cameras.atualizar();
    this.luzes.atualizar();
    this.painel.atualizar(dt);
  }

  resize() {
    if (!this.painel) return;
    this.cameras.resize();
    this.painel.sincronizar();
  }

  dispose() {
    if (!this.montado) return;
    this.fechar();
    this.cameras.dispose();
    this.painel?.destruir();
  }
}
