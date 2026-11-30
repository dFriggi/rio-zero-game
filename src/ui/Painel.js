// Painel do modo apresentação (tecla H na fase, com o jogo parado), trazido da entrega 4 do repositório de
// entregas. Três abas: texturas (modos, objetos e coordenadas UV), câmeras e projeção (fov, matriz e tamanho na
// tela, perspectiva × ortográfica) e luzes. Tudo também tem tecla (veja a barra de ajuda embaixo).
// Os dados vêm de src/scenes/apresentacao.js; aqui fica só a tela.
import * as THREE from 'three';
import { conferirComThree } from '../core/projecao.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const num = (v, casas = 1) => v.toFixed(casas).replace('.', ',');
const MAX_TRIS = 2500;   // malhas juntadas são enormes: o desenho do UV mostra só o começo delas

export function criarPainel({ cameras, luzes, medir, texturas }) {
  estilo();
  const el = document.createElement('aside');
  el.id = 'painel';
  el.setAttribute('aria-label', 'Controles do modo apresentação');
  el.innerHTML = `
    <h1>Rio <span>Zero</span> · Apresentação</h1>
    <p class="sub">Jogo parado: texturas, câmeras e luzes da fase. <kbd>H</kbd> volta ao jogo.</p>
    <div class="abas" role="tablist">
      <button type="button" role="tab" data-aba="texturas">Texturas</button>
      <button type="button" role="tab" data-aba="cameras">Câmeras</button>
      <button type="button" role="tab" data-aba="luzes">Luzes</button>
    </div>

    <section data-aba="texturas">
    <h2>Modo <kbd>T</kbd> <kbd>U</kbd></h2>
    <div class="botoes">
      <button type="button" data-modo="normal">Com textura</button>
      <button type="button" data-modo="sem">Sem textura</button>
      <button type="button" data-modo="uv">Grade UV</button>
    </div>
    <p class="nota" id="p-modo-nota"></p>
    <h2>Objetos texturizados</h2>
    <div class="lista-tex" id="p-tex-lista"></div>
    <h2>Coordenadas UV</h2>
    <p class="nota" id="p-uv-titulo"></p>
    <canvas id="p-uv" width="288" height="288" aria-label="Coordenadas UV do objeto escolhido sobre a textura"></canvas>
    <div id="p-uv-dados"></div>
    <p class="nota" id="p-uv-como"></p>
    <h2>Outras imagens</h2>
    <p class="nota">Desenhadas pelo mesmo script (ferramentas/gerar_texturas.py), sem peça nesta fase.</p>
    <div class="miniaturas" id="p-outras"></div>
    </section>

    <section data-aba="cameras" hidden>
    <h2>Câmera <kbd>C</kbd></h2>
    <div class="botoes" id="p-cameras"></div>
    <p class="nota" id="p-cam-detalhe"></p>

    <h2>Projeção <kbd>P</kbd></h2>
    <div class="botoes">
      <button type="button" id="p-persp">Perspectiva</button>
      <button type="button" id="p-orto">Ortográfica (comparação)</button>
    </div>
    <label class="linha" for="p-fov-r"><span>Campo de visão vertical <kbd>-</kbd> <kbd>+</kbd></span><b id="p-fov"></b></label>
    <input type="range" id="p-fov-r" min="15" max="110" step="1" />
    <div class="linha"><span>aspecto · perto · longe</span><b id="p-params"></b></div>
    <div class="matriz" id="p-matriz" aria-label="Matriz de projeção"></div>
    <p class="nota" id="p-matriz-nota"></p>
    <h3>O mesmo zumbi perto e longe</h3>
    <div id="p-tamanhos"></div>
    </section>

    <section data-aba="luzes" hidden>
    <h2>Luzes <kbd>1</kbd>–<kbd>5</kbd></h2>
    <p class="nota">Shift + número deixa só ela acesa. <kbd>0</kbd> acende todas. As texturas continuam recebendo cada
    luz: apague as outras e veja a lanterna passar pelo relevo do calçadão e do meio-fio.</p>
    <div id="p-luzes"></div>
    <div class="botoes">
      <button type="button" id="p-todas">Acender todas</button>
      <button type="button" id="p-helpers">Mostrar as fontes <kbd>L</kbd></button>
    </div>
    </section>
  `;
  document.body.append(el);
  const ajuda = document.createElement('div');
  ajuda.id = 'painel-ajuda';
  ajuda.innerHTML = `Modo apresentação · <b>H</b> volta ao jogo &nbsp;·&nbsp; <b>T</b> texturas &nbsp;·&nbsp; <b>U</b> grade UV &nbsp;·&nbsp;
    <b>C</b> câmera &nbsp;·&nbsp; <b>1–5</b> luzes (<b>Shift</b> = só ela, <b>0</b> = todas) &nbsp;·&nbsp;
    <b>P</b> perspectiva × ortográfica &nbsp;·&nbsp; <b>- / +</b> campo de visão &nbsp;·&nbsp; <b>L</b> fontes de luz &nbsp;·&nbsp; <b>G</b> grade`;
  document.body.append(ajuda);

  const $ = (id) => el.querySelector('#' + id);

  // abas
  let aba = 'texturas';
  const botoesAba = [...el.querySelectorAll('.abas button')];
  function mostrarAba(nome) {
    aba = nome;
    botoesAba.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.aba === nome)));
    el.querySelectorAll('section[data-aba]').forEach((s) => (s.hidden = s.dataset.aba !== nome));
  }
  botoesAba.forEach((b) => b.addEventListener('click', () => mostrarAba(b.dataset.aba)));
  mostrarAba(aba);

  // ---------------------------------------------------------------------------------------------
  // Texturas: modo de exibição, lista de objetos e o desenho das coordenadas UV
  // ---------------------------------------------------------------------------------------------
  const notasModo = {
    normal: 'Cada objeto com a sua imagem, repetindo na escala certa e recebendo as luzes da fase.',
    sem: 'Só a cor média de cada textura: dá para ver o que a imagem acrescenta.',
    uv: 'A mesma grade em tudo, com a repetição de cada peça: cada quadrado é 1/8 da imagem. Quadrados iguais e sem entortar mostram que o mapeamento não estica.',
  };
  const botoesModo = [...el.querySelectorAll('[data-modo]')];
  botoesModo.forEach((b) => b.addEventListener('click', () => { texturas.definirModo(b.dataset.modo); sincronizar(); }));

  let escolhido = Math.max(0, texturas.lista.findIndex((i) => i.mesh));
  const botoesTex = texturas.lista.map((item, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item-tex';
    const info = texturas.catalogo[item.chave];
    b.innerHTML = `<img src="${texturas.url(info.arquivo)}" alt="" width="34" height="34"><span><b>${item.rotulo}</b><small>${item.mesh ? info.arquivo : 'não aparece nesta fase'}</small></span>`;
    b.disabled = !item.mesh;
    b.addEventListener('click', () => {
      escolhido = i;
      texturas.focar(item);
      desenharUV();
      sincronizar();
    });
    $('p-tex-lista').append(b);
    return b;
  });
  for (const info of texturas.outras) {
    const f = document.createElement('figure');
    f.innerHTML = `<img src="${texturas.url(info.arquivo)}" alt="${info.nome}" width="56" height="56"><figcaption>${info.nome}</figcaption>`;
    $('p-outras').append(f);
  }

  const tela = $('p-uv');
  const ctx = tela.getContext('2d');

  function desenharUV() {
    const item = texturas.lista[escolhido];
    if (!item?.mesh) return;
    const info = texturas.catalogo[item.chave];
    const imagem = texturas.imagem(info.arquivo);
    const geo = item.mesh.geometry;
    const uv = geo.attributes.uv;
    const indice = geo.index;
    const mats = Array.isArray(item.mesh.material) ? item.mesh.material : null;
    const [rx, ry, ox, oy] = item.repeticao;
    let grupos = geo.groups.length ? geo.groups : [{ start: 0, count: indice ? indice.count : uv.count, materialIndex: 0 }];
    // cilindro e cone: só a lateral (as tampas ficam escondidas e embolariam o desenho)
    const lateral = geo.type === 'CylinderGeometry' || geo.type === 'ConeGeometry';
    if (lateral) grupos = grupos.slice(0, 1);

    // triângulos que usam esta textura, já na coordenada da imagem (UV × repetição + deslocamento)
    const tris = [];
    let total = 0;
    const ponto = (i) => [uv.getX(i) * rx + ox, uv.getY(i) * ry + oy];
    for (const g of grupos) {
      if (mats && !item.materiais.has(mats[g.materialIndex])) continue;
      for (let k = g.start; k < g.start + g.count; k += 3) {
        total++;
        if (tris.length >= MAX_TRIS) continue;
        const a = indice ? indice.getX(k) : k;
        const b = indice ? indice.getX(k + 1) : k + 1;
        const c = indice ? indice.getX(k + 2) : k + 2;
        tris.push([ponto(a), ponto(b), ponto(c)]);
      }
    }
    let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
    for (const t of tris) for (const [u, v] of t) {
      minU = Math.min(minU, u); maxU = Math.max(maxU, u);
      minV = Math.min(minV, v); maxV = Math.max(maxV, v);
    }
    // janela em número inteiro de repetições da imagem. Se a peça couber em até 16 repetições, aparece inteira;
    // os planos enormes do chão mostram só um trecho de 3 × 3.
    const u0 = Math.floor(minU + 1e-6);
    const v0 = Math.floor(minV + 1e-6);
    let du = Math.max(1, Math.ceil(maxU - 1e-6) - u0);
    let dv = Math.max(1, Math.ceil(maxV - 1e-6) - v0);
    const cortado = Math.max(du, dv) > 16;
    if (cortado) du = dv = 3;
    const S = tela.width;
    const escala = S / Math.max(du, dv);
    const px = (u) => (u - u0) * escala;
    const py = (v) => S - (v - v0) * escala;

    ctx.clearRect(0, 0, S, S);
    ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < du; i++) for (let j = 0; j < dv; j++) ctx.drawImage(imagem, i * escala, S - (j + 1) * escala, escala, escala);
    // limites de cada repetição da imagem
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    for (let i = 1; i < du; i++) { ctx.moveTo(i * escala, S); ctx.lineTo(i * escala, S - dv * escala); }
    for (let j = 1; j < dv; j++) { ctx.moveTo(0, S - j * escala); ctx.lineTo(du * escala, S - j * escala); }
    ctx.stroke();
    ctx.setLineDash([]);
    // as arestas dos triângulos, no lugar onde cada vértice cai na imagem
    for (const [larg, cor] of [[3.5, 'rgba(0,0,0,0.65)'], [1.5, '#b7ff3b']]) {
      ctx.strokeStyle = cor;
      ctx.lineWidth = larg;
      ctx.beginPath();
      for (const t of tris) {
        ctx.moveTo(px(t[0][0]), py(t[0][1]));
        ctx.lineTo(px(t[1][0]), py(t[1][1]));
        ctx.lineTo(px(t[2][0]), py(t[2][1]));
        ctx.closePath();
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#b7ff3b';
    for (const t of tris) for (const [u, v] of t) ctx.fillRect(px(u) - 2, py(v) - 2, 4, 4);

    $('p-uv-titulo').textContent = `${item.rotulo}: ${info.arquivo} (${imagem.naturalWidth} × ${imagem.naturalHeight} px)`;
    $('p-uv-dados').innerHTML = `
      <div class="linha"><span>u vai de</span><b>${num(minU, 2)} a ${num(maxU, 2)}</b></div>
      <div class="linha"><span>v vai de</span><b>${num(minV, 2)} a ${num(maxV, 2)}</b></div>
      <div class="linha"><span>repetição da imagem (repeat)</span><b>${num(rx, 2)} × ${num(ry, 2)}</b></div>
      <div class="linha"><span>triângulos com esta textura${lateral ? ' (lateral)' : ''}</span><b>${total.toLocaleString('pt-BR')}</b></div>
      ${info.metros ? `<div class="linha"><span>uma imagem cobre</span><b>${num(info.metros, info.metros % 1 ? 1 : 0)} m</b></div>` : ''}
      ${total > tris.length ? `<p class="nota">Malha juntada: o desenho mostra os ${MAX_TRIS.toLocaleString('pt-BR')} primeiros triângulos.</p>` : ''}
      ${cortado ? '<p class="nota">A peça é maior que a janela: aparecem só 3 × 3 repetições da imagem.</p>' : ''}`;
    $('p-uv-como').textContent = item.como;
  }

  // câmeras
  const botoesCamera = cameras.modos.map((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.nome;
    b.addEventListener('click', () => { cameras.selecionar(i); sincronizar(); });
    $('p-cameras').append(b);
    return b;
  });

  // projeção
  $('p-persp').addEventListener('click', () => { cameras.alternarOrto(false); sincronizar(); });
  $('p-orto').addEventListener('click', () => { cameras.alternarOrto(true); sincronizar(); });
  $('p-fov-r').addEventListener('input', (e) => { cameras.definirFov(Number(e.target.value)); sincronizar(); });
  const celulas = Array.from({ length: 16 }, () => {
    const s = document.createElement('span');
    $('p-matriz').append(s);
    return s;
  });

  // luzes
  const linhasLuz = luzes.fontes.map((f, i) => {
    const linha = document.createElement('div');
    linha.className = 'luz';
    linha.innerHTML = `
      <span class="cor" style="background:${hex(f.cor)}"></span>
      <div class="nome"><b>${i + 1} · ${f.nome}</b><small>${f.tipo}</small><small class="papel">${f.papel}</small></div>
      <button type="button" class="liga"></button>
      <button type="button" class="so" title="Deixar só esta acesa">Só ela</button>`;
    linha.querySelector('.liga').addEventListener('click', () => { luzes.alternar(i); sincronizar(); });
    linha.querySelector('.so').addEventListener('click', () => { luzes.solo(i); sincronizar(); });
    $('p-luzes').append(linha);
    return linha;
  });
  $('p-todas').addEventListener('click', () => { luzes.todas(); sincronizar(); });
  $('p-helpers').addEventListener('click', () => { luzes.alternarHelpers(); sincronizar(); });

  // estado dos botões e textos que só mudam quando o usuário mexe em algo
  function sincronizar() {
    const modo = cameras.modo;
    botoesCamera.forEach((b, i) => b.setAttribute('aria-pressed', String(i === cameras.indice)));
    $('p-cam-detalhe').textContent = modo.detalhe;
    $('p-persp').setAttribute('aria-pressed', String(!cameras.ortografico));
    $('p-orto').setAttribute('aria-pressed', String(cameras.ortografico));
    $('p-fov').textContent = `${Math.round(modo.camera.fov)}°`;
    $('p-fov-r').value = modo.camera.fov;
    $('p-fov-r').disabled = cameras.ortografico;
    linhasLuz.forEach((linha, i) => {
      const f = luzes.fontes[i];
      const b = linha.querySelector('.liga');
      b.textContent = f.ligada ? 'Ligada' : 'Desligada';
      b.setAttribute('aria-pressed', String(f.ligada));
      linha.classList.toggle('apagada', !f.ligada);
    });
    $('p-helpers').setAttribute('aria-pressed', String(luzes.helpersVisiveis));
    botoesModo.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === texturas.modo)));
    $('p-modo-nota').textContent = notasModo[texturas.modo];
    botoesTex.forEach((b, i) => b.setAttribute('aria-pressed', String(i === escolhido)));
  }

  // números que mudam a cada quadro (atualizados 8 vezes por segundo)
  const base = new THREE.Vector3();
  const topo = new THREE.Vector3();
  const centro = new THREE.Vector3();
  const linhasTamanho = [];
  let espera = 0;
  function atualizar(dt) {
    espera -= dt;
    if (espera > 0 || el.hidden || aba !== 'cameras') return;
    espera = 0.125;

    const cam = cameras.camera;
    const persp = cameras.modo.camera;
    // matriz: o three.js guarda por coluna, então o elemento (linha l, coluna c) fica em [c * 4 + l]
    const e = cam.projectionMatrix.elements;
    const chaves = cameras.ortografico ? [0, 5, 10, 14, 15] : [0, 5, 10, 14, 11];
    for (let l = 0; l < 4; l++) {
      for (let c = 0; c < 4; c++) {
        const k = c * 4 + l;
        const v = Math.abs(e[k]) < 5e-4 ? 0 : e[k];
        celulas[l * 4 + c].textContent = v.toFixed(3);
        celulas[l * 4 + c].classList.toggle('chave', chaves.includes(k));
      }
    }
    $('p-params').textContent = `${num(persp.aspect, 2)} · ${num(persp.near, 2)} · ${persp.far}`;
    $('p-matriz-nota').innerHTML = cameras.ortografico
      ? 'Última linha (0, 0, 0, 1): w = 1, não há divisão. O tamanho na tela não depende da distância.'
      : `Última linha (0, 0, −1, 0): w = −z, a GPU divide por w e o que está longe encolhe. Montada em <code>matrizPerspectiva()</code>, em src/core/projecao.js${conferirComThree(persp) ? ', <span class="ok">igual à do three.js</span>' : ''}.`;

    // altura na tela = distância entre os pés e o topo da cabeça depois da projeção.
    // A perspectiva divide pela profundidade (o -z no espaço da câmera), não pela distância em linha reta.
    const alturaTela = window.innerHeight;
    const lista = medir();
    while (linhasTamanho.length < lista.length) {
      const d = document.createElement('div');
      d.className = 'linha';
      $('p-tamanhos').append(d);
      linhasTamanho.push(d);
    }
    linhasTamanho.forEach((d, i) => {
      const m = lista[i];
      d.hidden = !m;
      if (!m) return;
      base.copy(m.pos);
      topo.copy(m.pos).setY(m.pos.y + m.altura);
      centro.copy(m.pos).setY(m.pos.y + m.altura / 2).applyMatrix4(cam.matrixWorldInverse);
      const profundidade = -centro.z;
      centro.applyMatrix4(cam.projectionMatrix);
      base.project(cam);
      topo.project(cam);
      const naTela = Math.abs(centro.x) <= 1 && Math.abs(centro.y) <= 1 && profundidade > 0;
      const px = Math.round((Math.abs(topo.y - base.y) / 2) * alturaTela);
      d.innerHTML = profundidade > 0
        ? `<span>${m.nome}, ${num(profundidade)} m de profundidade</span><b>${px} px${naTela ? '' : ' (fora da tela)'}</b>`
        : `<span>${m.nome}</span><b>atrás da câmera</b>`;
    });
  }

  sincronizar();
  return {
    sincronizar,
    atualizar,
    mostrarAba,
    desenharUV,
    alternarVisivel(v) {
      el.hidden = !v;
      ajuda.hidden = !v;
      if (v) desenharUV();
    },
    destruir() {
      el.remove();
      ajuda.remove();
    },
  };
}

let css = null;
function estilo() {
  if (css) return;
  css = document.createElement('style');
  css.textContent = `
#painel { --p-fundo: rgba(10, 11, 16, 0.9); --p-borda: rgba(234, 234, 234, 0.1); --p-texto: #eaeaea; --p-fraco: #9a9ca6; --p-destaque: #b7ff3b;
  position: fixed; top: 16px; left: 16px; z-index: 30; width: min(330px, calc(100vw - 32px)); max-height: calc(100vh - 96px);
  overflow-y: auto; padding: 14px 16px; background: var(--p-fundo); border: 1px solid var(--p-borda); border-radius: 6px;
  font: 12px system-ui, sans-serif; color: var(--p-texto); box-sizing: border-box; }
#painel[hidden], #painel-ajuda[hidden] { display: none; }
#painel * { box-sizing: border-box; }
#painel h1 { margin: 0; font-size: 14px; letter-spacing: 0.12em; text-transform: uppercase; }
#painel h1 span, #painel .ok, #painel-ajuda b { color: var(--p-destaque); }
#painel h2 { margin: 14px 0 7px; font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--p-destaque); }
#painel h3 { margin: 10px 0 4px; font-size: 11px; font-weight: 600; color: #cfcfcf; }
#painel p { margin: 5px 0 2px; }
#painel .sub, #painel .nota, #painel .luz .papel { color: var(--p-fraco); line-height: 1.45; }
#painel code { font: 11px ui-monospace, Consolas, monospace; color: #d8d8d8; }
#painel .abas { display: flex; gap: 4px; margin-top: 10px; border-bottom: 1px solid var(--p-borda); }
#painel .abas button { border: 0; border-bottom: 2px solid transparent; border-radius: 0; background: none; padding: 6px 8px; color: var(--p-fraco); }
#painel .abas button[aria-selected="true"] { color: var(--p-texto); border-bottom-color: var(--p-destaque); }
#painel .botoes { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
#painel button { padding: 6px 9px; font: 600 12px system-ui, sans-serif; color: var(--p-texto); background: #1c1c21;
  border: 1px solid #2e2e35; border-radius: 4px; cursor: pointer; transition: background-color 150ms ease, border-color 150ms ease, transform 100ms ease; }
#painel button:disabled { opacity: 0.45; cursor: default; }
#painel button[aria-pressed="true"] { background: var(--p-destaque); color: #0b0b0b; border-color: var(--p-destaque); }
@media (hover: hover) and (pointer: fine) { #painel button:not(:disabled):hover { border-color: var(--p-destaque); } }
#painel button:not(:disabled):active { transform: scale(0.97); }
#painel button:focus-visible, #painel input:focus-visible { outline: 2px solid var(--p-destaque); outline-offset: 2px; }
#painel kbd { padding: 0 4px; font: 600 10px ui-monospace, Consolas, monospace; color: #d0d0d0; background: #17171b; border: 1px solid #3a3a42; border-radius: 3px; }
#painel .linha { display: flex; justify-content: space-between; gap: 8px; margin: 4px 0; color: #cfcfcf; font-variant-numeric: tabular-nums; }
#painel input[type="range"] { width: 100%; accent-color: var(--p-destaque); }
#painel .matriz { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2px; margin-top: 6px; font: 11px ui-monospace, Consolas, monospace; font-variant-numeric: tabular-nums; }
#painel .matriz span { padding: 3px 5px; text-align: right; background: #141418; border-radius: 2px; color: #8f919a; }
#painel .matriz span.chave { color: var(--p-destaque); }
#painel .lista-tex { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
#painel .item-tex { display: flex; align-items: center; gap: 7px; padding: 4px; text-align: left; }
#painel .item-tex img { flex: none; border-radius: 2px; }
#painel .item-tex span { min-width: 0; }
#painel .item-tex b, #painel .item-tex small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#painel .item-tex small { font-weight: 400; font-size: 10px; color: var(--p-fraco); }
#painel .item-tex[aria-pressed="true"] small { color: #1b1b1b; }
#painel canvas { display: block; width: 100%; max-width: 288px; aspect-ratio: 1; margin: 6px 0; background: #141418; border-radius: 3px; }
#painel .miniaturas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
#painel .miniaturas figure { margin: 0; text-align: center; color: var(--p-fraco); font-size: 10px; }
#painel .miniaturas img { display: block; width: 100%; height: auto; border-radius: 2px; }
#painel .luz { display: grid; grid-template-columns: 10px 1fr auto auto; align-items: start; gap: 6px 8px; margin: 8px 0; }
#painel .luz .cor { width: 10px; height: 10px; margin-top: 3px; border-radius: 2px; }
#painel .luz .nome b, #painel .luz .nome small { display: block; }
#painel .luz .nome small { color: var(--p-fraco); font-size: 11px; line-height: 1.4; }
#painel .luz button { padding: 4px 7px; font-size: 11px; }
#painel .luz.apagada .nome b, #painel .luz.apagada .cor { opacity: 0.4; }
#painel-ajuda { position: fixed; left: 16px; bottom: 16px; z-index: 30; max-width: calc(100vw - 32px); padding: 8px 12px;
  background: rgba(0, 0, 0, 0.6); font: 13px/1.5 system-ui, sans-serif; color: #eaeaea; pointer-events: none; }
`;
  document.head.append(css);
}
