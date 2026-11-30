// Acabamento da imagem: brilho nas luzes fortes (postes, fogo, janelas acesas, neon, olhos dos zumbis),
// e um passe final com correção de cor (sombra fria, luz quente), vinheta e granulação de filme (só nas cutscenes).
// O brilho roda em meia resolução para pesar pouco em placa de vídeo integrada.
//   const pos = new PosProcesso(renderer, scene, camera); ... pos.render(camera); pos.resize();
//   pos.vista(cenaDaArma, cameraDaArma): a arma na mão é desenhada por cima do cenário, com a luz dela
//   (a lanterna não estoura a arma e a arma não atravessa a parede quando o Rafael encosta).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { baixa } from './qualidade.js';

const ACABAMENTO = {
  uniforms: { tDiffuse: { value: null }, tempo: { value: 0 }, vinheta: { value: 0.9 }, grao: { value: 0.045 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float tempo; uniform float vinheta; uniform float grao; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float luma = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      // sombras puxam para o azul-esverdeado, luzes para o âmbar
      c.rgb = mix(c.rgb, c.rgb * vec3(0.86, 0.97, 1.08), (1.0 - smoothstep(0.0, 0.45, luma)) * 0.6);
      c.rgb = mix(c.rgb, c.rgb * vec3(1.07, 1.0, 0.9), smoothstep(0.5, 1.0, luma) * 0.5);
      c.rgb = (c.rgb - 0.5) * 1.06 + 0.5;
      float d = distance(vUv, vec2(0.5));
      c.rgb *= mix(1.0, smoothstep(0.85, 0.25, d), vinheta * 0.55);
      if (grao > 0.0) c.rgb += (hash(vUv * 1000.0 + tempo) - 0.5) * grao;
      gl_FragColor = c;
    }`,
};

// Desfoque de profundidade (só nas cutscenes, opção profundidade): o que está longe do ponto de foco borra.
// Em dois passos, para pesar pouco em placa integrada: (1) em meia resolução, junta amostras numa espiral (uma
// amostra só borra o ponto se o borrão dela chega até ali, e o que está atrás de algo nítido não vaza por cima
// dele) e guarda no alfa quanto aquele ponto borra; (2) em resolução cheia, mistura a imagem nítida com a borrada
// conforme esse alfa (o borrão de quem está na frente vaza um pouco por cima do fundo nítido, como numa lente).
const DIST = `
  uniform sampler2D tProf; uniform float perto; uniform float longe; uniform float foco; uniform float forca;
  float dist(vec2 uv) {
    float z = texture2D(tProf, uv).x * 2.0 - 1.0;
    return 2.0 * perto * longe / (longe + perto - z * (longe - perto));
  }
  float borrao(float d) { return clamp(abs(d - foco) / d * forca, 0.0, 1.0); }`;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const JUNTAR = `
  uniform sampler2D tDiffuse; uniform vec2 passo; uniform float raio; varying vec2 vUv;
  ${DIST}
  void main() {
    float d0 = dist(vUv);
    float b0 = borrao(d0);
    vec3 soma = texture2D(tDiffuse, vUv).rgb;
    float peso = 1.0, alcance = b0;
    for (int i = 0; i < AMOSTRAS; i++) {
      float r = sqrt((float(i) + 0.5) / float(AMOSTRAS));
      float a = float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * raio * passo;
      float d = dist(uv);
      float b = borrao(d);
      float w = smoothstep(r - 0.2, r, b);
      if (d > d0) w *= smoothstep(r - 0.2, r, b0);
      soma += texture2D(tDiffuse, uv).rgb * w;
      peso += w;
      if (d < d0) alcance = max(alcance, b * w);   // borrão de quem está na frente chegando aqui
    }
    gl_FragColor = vec4(soma / peso, alcance);
  }`;
const MISTURAR = `
  uniform sampler2D tDiffuse; uniform sampler2D tBorrado; varying vec2 vUv;
  ${DIST}
  void main() {
    vec4 c0 = texture2D(tDiffuse, vUv);
    vec4 b = texture2D(tBorrado, vUv);
    float k = smoothstep(0.03, 0.3, max(borrao(dist(vUv)), b.a));
    gl_FragColor = vec4(mix(c0.rgb, b.rgb, k), c0.a);
  }`;

// Cor de cada cena (só nas cutscenes, opção cor): roda depois da saída, já em sRGB, como um filtro CSS. Faz o
// que o filtro da identidade fazia (saturação, brilho, contraste, com a mesma conta do CSS) e por cima tinge as
// sombras e as luzes com as cores da cena; e desenha as faixas pretas de cinema (faixa = fração da altura).
const COR = {
  uniforms: {
    tDiffuse: { value: null }, saturacao: { value: 1 }, brilho: { value: 1 }, contraste: { value: 1 },
    sombra: { value: new THREE.Color(1, 1, 1) }, luz: { value: new THREE.Color(1, 1, 1) }, tom: { value: 0 }, faixa: { value: 0 },
  },
  vertexShader: VERT,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float saturacao; uniform float brilho; uniform float contraste;
    uniform vec3 sombra; uniform vec3 luz; uniform float tom; uniform float faixa; varying vec2 vUv;
    const vec3 PESO = vec3(0.2126, 0.7152, 0.0722);
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, PESO);
      // tingimento: a cor da sombra embaixo, a da luz em cima (normalizadas: só mudam o tom, não o brilho)
      vec3 ts = sombra / max(dot(sombra, PESO), 0.001), tl = luz / max(dot(luz, PESO), 0.001);
      float k = smoothstep(0.08, 0.7, l);
      c.rgb *= mix(vec3(1.0), mix(ts, tl, k), tom);
      c.rgb = mix(vec3(dot(c.rgb, PESO)), c.rgb, saturacao);
      c.rgb = (c.rgb * brilho - 0.5) * contraste + 0.5;
      if (vUv.y < faixa || vUv.y > 1.0 - faixa) c.rgb = vec3(0.0);
      gl_FragColor = vec4(clamp(c.rgb, 0.0, 1.0), c.a);
    }`,
};

class PasseFoco extends Pass {
  constructor(amostras) {
    super();
    // uniforms divididos pelos dois passos (focar() e resize() mexem aqui)
    this.uniforms = {
      tDiffuse: { value: null }, tProf: { value: null }, tBorrado: { value: null }, passo: { value: new THREE.Vector2() },
      perto: { value: 0.1 }, longe: { value: 200 }, foco: { value: 4 }, forca: { value: 0 }, raio: { value: 10 },
    };
    this.juntar = new THREE.ShaderMaterial({ defines: { AMOSTRAS: amostras }, uniforms: this.uniforms, vertexShader: VERT, fragmentShader: JUNTAR });
    this.misturar = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: MISTURAR });
    this.meia = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.uniforms.tBorrado.value = this.meia.texture;
    this.quad = new FullScreenQuad(this.juntar);
  }

  setSize(w, h) {
    this.meia.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
  }

  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    this.uniforms.tProf.value = readBuffer.depthTexture;
    this.quad.material = this.juntar;
    renderer.setRenderTarget(this.meia);
    this.quad.render(renderer);
    this.quad.material = this.misturar;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose() {
    this.meia.dispose();
    this.juntar.dispose();
    this.misturar.dispose();
    this.quad.dispose();
  }
}

// desenha uma cena por cima da imagem que já está no buffer, limpando só a profundidade
class PasseVista extends Pass {
  constructor(cena, camera) {
    super();
    this.cena = cena;
    this.camera = camera;
    this.needsSwap = false;
  }

  render(renderer, writeBuffer, readBuffer) {
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clearDepth();
    renderer.render(this.cena, this.camera);
    renderer.autoClear = auto;
  }
}

export class PosProcesso {
  // jogo (arena e base): sem granulação e vinheta leve, para enxergar bem; cutscenes: o visual de filme inteiro
  // profundidade (desligada por padrão): liga o desfoque de profundidade; o foco é dado a cada quadro em focar()
  // cor (desligada por padrão): liga o passe de cor da cena e das faixas de cinema; ajustado em corDaCena()
  constructor(renderer, scene, camera, { brilho = 0.55, grao = 0.045, vinheta = 0.9, profundidade = false, cor = false } = {}) {
    this.renderer = renderer;
    const w = window.innerWidth, h = window.innerHeight;
    if (profundidade) {
      // o cenário é desenhado num alvo com a profundidade guardada numa textura, para o desfoque ler
      const pr = renderer.getPixelRatio();
      const alvo = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(w * pr, h * pr) });
      this.composer = new EffectComposer(renderer, alvo);
      // o segundo alvo nasce como cópia e dividiria a mesma textura de profundidade (ler e escrever nela ao mesmo tempo dá preto)
      this.composer.renderTarget2.depthTexture = new THREE.DepthTexture(w * pr, h * pr);
    } else {
      this.composer = new EffectComposer(renderer);
    }
    this.passeCena = new RenderPass(scene, camera);
    // qualidade baixa: sem brilho (o passe mais caro); alta: brilho em 1/4 da resolução
    this.bloom = baixa() ? null : new UnrealBloomPass(new THREE.Vector2(w / 4, h / 4), brilho, 0.45, 0.78);
    this.acabamento = new ShaderPass(ACABAMENTO);
    this.acabamento.uniforms.grao.value = grao;
    this.acabamento.uniforms.vinheta.value = vinheta;
    this.composer.addPass(this.passeCena);
    if (profundidade) {
      // placa integrada: menos amostras (o borrão fica um pouco mais granulado, mas pesa menos)
      this.passeFoco = new PasseFoco(baixa() ? 10 : 16);
      this.passeFoco.enabled = false;
      this.composer.addPass(this.passeFoco);
    }
    if (this.bloom) this.composer.addPass(this.bloom);
    this.composer.addPass(this.acabamento);
    this.composer.addPass(new OutputPass());
    if (cor) {
      this.passeCor = new ShaderPass(COR);
      this.composer.addPass(this.passeCor);
    }
    this.resize();
  }

  vista(cena, camera) {
    if (this.passeVista) return;
    this.passeVista = new PasseVista(cena, camera);
    this.composer.insertPass(this.passeVista, 1);   // logo depois do cenário: o brilho do tiro passa pelo bloom
  }

  // foco do desfoque de profundidade: distância (metros) do que fica nítido e força (0 = sem desfoque, 1 = cheio)
  focar(distancia, forca) {
    if (!this.passeFoco) return;
    const u = this.passeFoco.uniforms;
    u.foco.value = distancia;
    u.forca.value = forca;
    this.passeFoco.enabled = forca > 0.02;   // sem desfoque, o passe nem roda
  }

  // cor da cena: { saturacao, brilho, contraste, sombra, luz (cores), tom (0 a 1), faixa (fração da altura) }
  corDaCena(o) {
    if (!this.passeCor) return;
    const u = this.passeCor.uniforms;
    for (const k of ['saturacao', 'brilho', 'contraste', 'tom', 'faixa']) if (o[k] !== undefined) u[k].value = o[k];
    if (o.sombra !== undefined) u.sombra.value.set(o.sombra);
    if (o.luz !== undefined) u.luz.value.set(o.luz);
  }

  render(camera) {
    this.passeCena.camera = camera;
    if (this.passeFoco) {
      const u = this.passeFoco.uniforms;
      u.perto.value = camera.near;
      u.longe.value = camera.far;
    }
    this.acabamento.uniforms.tempo.value = (performance.now() / 1000) % 100;
    this.composer.render();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloom?.resolution.set(w / 4, h / 4);
    if (this.passeFoco) {
      const pr = this.renderer.getPixelRatio();
      this.passeFoco.uniforms.passo.value.set(1 / (w * pr), 1 / (h * pr));
      this.passeFoco.uniforms.raio.value = Math.round(h * pr * 0.014);   // borrão máximo: 1,4% da altura
    }
  }

  dispose() {
    this.composer.dispose();
  }
}
