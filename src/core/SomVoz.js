// Narração das cutscenes e das falas dentro das fases (ArenaScene): um MP3 por fala, gravado com o ElevenLabs por dev/vozes.mjs em assets/vozes/.
// O índice (assets/vozes/indice.json) liga "voz|texto" ao arquivo. A voz de uma fala é quem fala; a da narradora
// é 'narradora:helena' ou 'narradora:cida' nos finais (quem conta a história) e 'narradora' antes disso.
// Fala sem arquivo, índice que não existe ou áudio ainda não liberado: a fala fica só no texto (e no murmúrio).
//
// As vozes passam pelo canal 'voz' do Som (direto no master: não abafam com a vida baixa) e, enquanto alguém
// fala, a música abaixa. nivel() dá o volume do momento, para a boca acompanhar.
import { som, db } from './Som.js';

const PASTA = new URL('../../assets/vozes/', import.meta.url);
const ABAIXA_MUSICA = -4;   // dB na música enquanto alguém fala (a das cutscenes já é baixa: -4 deixa ela 20 LU sob a voz)

let indice = null;   // objeto "voz|texto" -> arquivo, depois de carregado
let carregando = null;
const audios = new Map();   // arquivo -> Promise<ArrayBuffer | AudioBuffer | null>
const duracoes = new Map();   // arquivo -> segundos, depois de decodificado

export function carregarIndice() {
  carregando ??= fetch(new URL('indice.json', PASTA))
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}))
    .then((j) => { indice = j; return j; });
  return carregando;
}

// arquivo da fala, ou null. narradora: 'helena' | 'cida' | null (quem conta, quando já se sabe)
export function arquivoDaFala(fala, narradora = null) {
  if (!indice || !fala?.texto || !fala.quem) return null;
  if (fala.quem === 'narradora') {
    return (narradora && indice[`narradora:${narradora}|${fala.texto}`]) ?? indice[`narradora|${fala.texto}`] ?? null;
  }
  return indice[`${fala.quem}|${fala.texto}`] ?? null;
}

// baixa e decodifica (uma vez por arquivo); sem contexto de áudio ainda, guarda só os bytes
function carregar(arquivo) {
  let p = audios.get(arquivo);
  if (!p) {
    p = fetch(new URL(arquivo, PASTA)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    audios.set(arquivo, p);
  }
  if (!som.ctx) return p;
  const decodificado = p.then((b) => (b instanceof ArrayBuffer ? som.ctx.decodeAudioData(b) : b)).catch(() => null)
    .then((b) => { if (b?.duration) duracoes.set(arquivo, b.duration); return b; });
  audios.set(arquivo, decodificado);
  return decodificado;
}

// carrega de antemão as falas de uma cena (as respostas das escolhas também)
export function prepararVozes(falas, narradora = null) {
  for (const f of falas ?? []) {
    if (f.escolha) { f.escolha.opcoes.forEach((o) => prepararVozes(o.resposta, narradora)); continue; }
    const a = arquivoDaFala(f, narradora);
    if (a) carregar(a);
  }
}

// duração do áudio da fala em segundos, se ele já foi carregado (prepararVozes); senão null
export function duracaoDaFala(fala, narradora = null) {
  const a = arquivoDaFala(fala, narradora);
  return a ? duracoes.get(a) ?? null : null;
}

// Toca a fala. Devolve o controle { tocando, nivel(), parar() } ou null se não há áudio para ela.
// abaixarMusica: false quando quem chama já cuida da música (a ArenaScene abaixa a cena inteira de uma vez).
export function tocarVoz(fala, narradora = null, { abaixarMusica = true } = {}) {
  const arquivo = arquivoDaFala(fala, narradora);
  if (!arquivo || !som.ctx || !som.bus?.voz) return null;
  const c = som.ctx;
  const analisador = c.createAnalyser();
  analisador.fftSize = 512;
  analisador.connect(som.bus.voz);
  const amostras = new Float32Array(analisador.fftSize);
  const voz = {
    arquivo, tocando: true, fonte: null, parado: false,
    nivel() {
      if (!voz.fonte || !voz.tocando) return 0;
      analisador.getFloatTimeDomainData(amostras);
      let s = 0;
      for (let i = 0; i < amostras.length; i++) s += amostras[i] * amostras[i];
      return Math.sqrt(s / amostras.length);
    },
    parar() {
      if (voz.parado) return;
      voz.parado = true;
      voz.tocando = false;
      if (voz.fonte) {
        // some em 60 ms em vez de cortar seco (o corte dá estalo)
        const t = c.currentTime;
        voz.saida.gain.setTargetAtTime(0, t, 0.02);
        try { voz.fonte.stop(t + 0.12); } catch { /* já parou */ }
      }
      setTimeout(() => analisador.disconnect(), 200);
      if (abaixarMusica) musica(false);
    },
  };
  voz.saida = c.createGain();
  voz.saida.connect(analisador);
  if (abaixarMusica) musica(true);
  carregar(arquivo).then((buf) => {
    if (voz.parado) return;
    if (!buf || buf instanceof ArrayBuffer) { voz.parar(); return; }   // não deu para decodificar: fica no texto
    const fonte = c.createBufferSource();
    fonte.buffer = buf;
    fonte.connect(voz.saida);
    fonte.onended = () => { voz.tocando = false; if (!voz.parado) { voz.parado = true; if (abaixarMusica) musica(false); } };
    fonte.start();
    voz.fonte = fonte;
  });
  return voz;
}

// abaixa a música enquanto há alguém falando
let falando = 0;
function musica(entra) {
  falando = Math.max(0, falando + (entra ? 1 : -1));
  if (!som.ctx || !som.musicaDuck) return;
  const p = som.musicaDuck.gain, t = som.ctx.currentTime;
  p.cancelScheduledValues(t);
  p.setTargetAtTime(falando ? db(ABAIXA_MUSICA) : 1, t, falando ? 0.08 : 0.4);
}
