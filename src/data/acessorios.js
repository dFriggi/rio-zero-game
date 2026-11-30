// Acessórios das armas: achados pelos mapas (não são missão: estão jogados por aí, brilhando de leve) e
// equipados no portão da base, antes de sair. Cada arma tem até quatro encaixes, um acessório em cada.
// efeito: multiplicadores sobre a ficha da arma (data/armas.js); o que não aparece fica igual.
//   dispersaoMira / dispersaoQuadril / dispersaoAndando  ·  recuo  ·  ruido  ·  dano  ·  pente  ·  recarga
//   fovMira: troca a lente ao mirar  ·  luneta: mirando, mostra a visão pela luneta
export const ENCAIXES = {
  mira: 'Mira',
  boca: 'Cano',
  pente: 'Carregador',
  trilho: 'Trilho',
};

export const ACESSORIOS = {
  reflex: { nome: 'Mira de ponto vermelho', encaixe: 'mira', texto: 'Mirando, o tiro abre bem menos.', efeito: { dispersaoMira: 0.5 } },
  luneta: { nome: 'Luneta 4x', encaixe: 'mira', texto: 'Aproxima de longe. Ruim no aperto.', efeito: { dispersaoMira: 0.2, fovMira: 26, luneta: true } },
  silenciador: { nome: 'Silenciador', encaixe: 'boca', texto: 'Quase não acorda os ninhos. Bate um pouco menos.', efeito: { ruido: 0.2, dano: 0.9 } },
  compensador: { nome: 'Compensador', encaixe: 'boca', texto: 'A arma sobe bem menos a cada tiro.', efeito: { recuo: 0.55 } },
  estendido: { nome: 'Pente estendido', encaixe: 'pente', texto: 'Metade a mais de balas por pente.', efeito: { pente: 1.5, recarga: 1.12 } },
  rapido: { nome: 'Carregador rápido', encaixe: 'pente', texto: 'Recarrega na metade do tempo.', efeito: { recarga: 0.6 } },
  laser: { nome: 'Laser', encaixe: 'trilho', texto: 'Atirando sem mirar, acerta muito mais.', efeito: { dispersaoQuadril: 0.5 } },
  empunhadura: { nome: 'Empunhadura', encaixe: 'trilho', texto: 'Menos coice e mais firme andando.', efeito: { recuo: 0.7, dispersaoAndando: 0.4 } },
};

// o que encaixa em cada arma (o facão não leva nada; a luneta do rifle já vem presa nele)
export const COMPATIVEIS = {
  besta: ['reflex', 'luneta', 'rapido', 'laser'],
  pistola: ['reflex', 'silenciador', 'compensador', 'estendido', 'rapido', 'laser'],
  revolver: ['reflex', 'compensador', 'rapido', 'laser'],
  submetralhadora: ['reflex', 'silenciador', 'compensador', 'estendido', 'rapido', 'laser', 'empunhadura'],
  escopeta: ['reflex', 'rapido', 'laser', 'empunhadura'],
  fuzil: ['reflex', 'luneta', 'silenciador', 'compensador', 'estendido', 'rapido', 'laser', 'empunhadura'],
  rifle: ['silenciador', 'rapido'],
  facao: [],
};

// Ficha da arma com os acessórios aplicados. montagem: { encaixe: idDoAcessorio }
export function aplicarAcessorios(def, montagem = {}) {
  const d = { ...def, dispersao: [...def.dispersao] };
  for (const id of Object.values(montagem)) {
    const e = ACESSORIOS[id]?.efeito;
    if (!e) continue;
    if (e.dispersaoMira) d.dispersao[1] *= e.dispersaoMira;
    if (e.dispersaoQuadril) d.dispersao[0] *= e.dispersaoQuadril;
    if (e.dispersaoAndando) d.dispersaoAndando = (d.dispersaoAndando ?? 1) * e.dispersaoAndando;
    if (e.recuo) d.recuo *= e.recuo;
    if (e.ruido) d.ruido *= e.ruido;
    if (e.dano) d.dano *= e.dano;
    if (e.pente && Number.isFinite(d.pente)) d.pente = Math.round(d.pente * e.pente);
    if (e.recarga) d.recarga *= e.recarga;
    if (e.fovMira) d.fovMira = e.fovMira;
    if (e.luneta) d.luneta = true;
  }
  return d;
}

// só o que a arma aceita, um por encaixe
export function montagemValida(arma, montagem = {}) {
  const ok = {};
  for (const [enc, id] of Object.entries(montagem)) {
    if (ACESSORIOS[id]?.encaixe === enc && (COMPATIVEIS[arma] ?? []).includes(id)) ok[enc] = id;
  }
  return ok;
}
