// Estado da história (área 4): medidores ocultos de Marcos e Helena, escolhas e finais.
// Lógica pura, sem Three.js nem DOM: pode ser testada em Node e salva como JSON.
import {
  METER_INICIAL, LIMITE_ALTO, RECONQUISTA_MINIMA,
  EVENTOS, DESEMPENHO_FASE, DILEMAS, FINAIS, ESTACAO_DO_EVENTO,
} from '../data/story.js';
import { ARMAS_INICIAIS, OBTENCAO, PECAS } from '../data/armas.js';
import { ACESSORIOS, COMPATIVEIS, montagemValida } from '../data/acessorios.js';

const MEDIDORES = ['marcos', 'helena'];
const clamp = (v) => Math.max(0, Math.min(100, v));

export class StorySystem {
  constructor(estado = null) {
    this._ouvintes = new Set();
    this.reiniciar();
    if (estado) this.carregar(estado);
  }

  reiniciar() {
    this.valores = { marcos: METER_INICIAL, helena: METER_INICIAL };
    this.flags = new Set();
    this.dilemas = {};      // { fase: indiceDaOpcaoEscolhida }
    this.estacoes = { bancada: 0, muralha: 0, enfermaria: 0, cozinha: 0 };   // nível de cada estação da base
    this.recursos = { sucata: 20, suprimentos: 20 };
    this.pecas = {};        // { arma: peças achadas } (PECAS em armas.js diz quantas montam a arma)
    this.acessorios = new Set();   // acessórios já achados nos mapas (data/acessorios.js)
    // o que o Rafael leva para a rua (escolhido no portão da base): duas armas e a montagem de cada arma
    this.equipado = { armas: [...ARMAS_INICIAIS], montagem: {} };
    this.fasesConcluidas = 0;
    this.reconquista = 0;     // % da cidade reconquistada (soma das fases)
    // pontuação da campanha: o recorde de pontos e de estrelas de cada fase, os abates somados e o final visto
    this.recordes = {};       // { fase: { pontos, estrelas } }
    this.abates = 0;
    this.final = null;        // id do final (FINAIS) quando a campanha termina
    this.historico = [];    // { origem, efeitos } para depurar o balanceamento
    this._avisar();
  }

  get marcos() { return this.valores.marcos; }
  get helena() { return this.valores.helena; }

  nivel(nome) {
    return this.valores[nome] >= LIMITE_ALTO ? 'alto' : 'baixo';
  }

  // Tom das conversas da base na fase: 'alto' se o medidor está no ritmo de chegar a LIMITE_ALTO no fim.
  // A régua sobe de METER_INICIAL (fase 0) até LIMITE_ALTO (última fase), onde ela bate com o final.
  tom(nome, fase) {
    if (!MEDIDORES.includes(nome)) throw new Error(`Medidor desconhecido: ${nome}`);
    const total = Object.keys(DILEMAS).length;
    const regua = METER_INICIAL + ((LIMITE_ALTO - METER_INICIAL) * fase) / total;
    return this.valores[nome] >= regua ? 'alto' : 'baixo';
  }

  aplicarEfeitos(efeitos = {}, origem = '') {
    for (const [nome, delta] of Object.entries(efeitos)) {
      if (!MEDIDORES.includes(nome)) throw new Error(`Medidor desconhecido: ${nome}`);
      this.valores[nome] = clamp(this.valores[nome] + delta);
    }
    if (Object.keys(efeitos).length) this.historico.push({ origem, efeitos: { ...efeitos } });
    this._avisar();
  }

  // Evento da base (melhorias, civis salvos...). Veja EVENTOS em data/story.js.
  registrar(evento) {
    const efeitos = EVENTOS[evento];
    if (!efeitos) throw new Error(`Evento desconhecido: ${evento}`);
    this.aplicarEfeitos(efeitos, `evento:${evento}`);
    const estacao = ESTACAO_DO_EVENTO[evento];
    if (estacao) this.estacoes[estacao] += 1;
  }

  // Recursos da base: ganhar aceita valores negativos (custos dos dilemas) e nunca deixa abaixo de zero.
  ganhar(recursos = {}) {
    for (const [k, v] of Object.entries(recursos)) this.recursos[k] = Math.max(0, (this.recursos[k] ?? 0) + v);
    this._avisar();
  }

  podePagar(custo = {}) {
    return Object.entries(custo).every(([k, v]) => (this.recursos[k] ?? 0) >= v);
  }

  // Paga e devolve true; sem recursos suficientes, não paga nada.
  pagar(custo = {}) {
    if (!this.podePagar(custo)) return false;
    for (const [k, v] of Object.entries(custo)) this.recursos[k] -= v;
    this._avisar();
    return true;
  }

  concluirFase(fase, reconquistaDaFase) {
    if (fase > this.fasesConcluidas) { this.fasesConcluidas = fase; this.reconquista += reconquistaDaFase; }
    this._avisar();
  }

  // Armas que o Rafael já tem: as do começo, mais as liberadas pela base e pelas escolhas (OBTENCAO).
  arsenal() {
    const tem = (r) => (r.dilema ? this.dilemas[r.dilema.fase] === r.dilema.opcao : (this.estacoes[r.estacao.id] ?? 0) >= r.estacao.nivel);
    const montadas = Object.keys(PECAS).filter((id) => (this.pecas[id] ?? 0) >= PECAS[id]);
    return [...new Set([...ARMAS_INICIAIS, ...Object.keys(OBTENCAO).filter((id) => OBTENCAO[id].some(tem)), ...montadas])];
  }

  // As duas armas que vão para a missão, cada uma com os acessórios que o Rafael já tem: [{ id, montagem }]
  equipamento() {
    const arsenal = this.arsenal();
    let armas = this.equipado.armas.filter((id) => arsenal.includes(id)).slice(0, 2);
    for (const id of [...ARMAS_INICIAIS, ...arsenal]) if (armas.length < 2 && !armas.includes(id)) armas.push(id);
    return armas.map((id) => ({ id, montagem: this.montagemDe(id) }));
  }

  montagemDe(id) {
    const m = montagemValida(id, this.equipado.montagem[id]);
    for (const [enc, ac] of Object.entries(m)) if (!this.acessorios.has(ac)) delete m[enc];
    return m;
  }

  equipar(armas, montagem = this.equipado.montagem) {
    this.equipado = { armas: armas.slice(0, 2), montagem: JSON.parse(JSON.stringify(montagem)) };
    this._avisar();
  }

  // Acessório achado num mapa. Se uma das armas levadas aceita e está com o encaixe vazio, ele já entra nela.
  // Devolve { arma } (a arma em que entrou, ou null), ou null se o Rafael já tinha esse acessório.
  ganharAcessorio(id) {
    if (!ACESSORIOS[id] || this.acessorios.has(id)) return null;
    this.acessorios.add(id);
    const enc = ACESSORIOS[id].encaixe;
    const arma = this.equipado.armas.find((a) => (COMPATIVEIS[a] ?? []).includes(id) && !this.montagemDe(a)[enc]) ?? null;
    if (arma) (this.equipado.montagem[arma] ??= {})[enc] = id;
    this._avisar();
    return { arma };
  }

  // uma peça achada; devolve { n, total, montou }
  ganharPeca(id) {
    this.pecas[id] = Math.min(PECAS[id], (this.pecas[id] ?? 0) + 1);
    this._avisar();
    return { n: this.pecas[id], total: PECAS[id], montou: this.pecas[id] >= PECAS[id] };
  }

  // Placar de uma partida vencida: guarda o recorde da fase e soma os abates.
  // Devolve { recorde, anterior }: recorde = true quando os pontos passaram o melhor anterior.
  registrarPlacar({ fase, pontos = 0, estrelas = 0, abates = 0 }) {
    const ant = this.recordes[fase] ?? { pontos: 0, estrelas: 0 };
    this.recordes[fase] = { pontos: Math.max(ant.pontos, pontos), estrelas: Math.max(ant.estrelas, estrelas) };
    this.abates += abates;
    this._avisar();
    return { recorde: pontos > ant.pontos, anterior: ant.pontos };
  }

  recordeDa(fase) { return this.recordes[fase]?.pontos ?? 0; }

  // Placar da campanha: soma dos recordes de cada fase.
  placar() {
    const fases = Object.values(this.recordes);
    return {
      pontos: fases.reduce((a, f) => a + f.pontos, 0),
      estrelas: fases.reduce((a, f) => a + f.estrelas, 0),
      abates: this.abates,
      reconquista: this.reconquista,
    };
  }

  get campanhaConcluida() { return this.final !== null; }

  // Desempenho ao fim de uma fase: 1, 2 ou 3 estrelas.
  registrarFase(estrelas) {
    const n = Math.max(1, Math.min(3, Math.round(estrelas)));
    this.aplicarEfeitos(DESEMPENHO_FASE[n], `fase:${n}estrelas`);
  }

  // Aplica o efeito da opção escolhida e devolve a opção (com os recursos para a área 3).
  escolherDilema(fase, indice) {
    const opcao = DILEMAS[fase]?.opcoes[indice];
    if (!opcao) throw new Error(`Dilema ${fase}, opção ${indice} não existe`);
    this.aplicarEfeitos(opcao.efeitos, `dilema:${fase}`);
    this.dilemas[fase] = indice;
    return opcao;
  }

  setFlag(nome) { this.flags.add(nome); }
  temFlag(nome) { return this.flags.has(nome); }

  // Escolhe o final. reconquistaTotal vai de 0 a 100.
  resolverFinal(reconquistaTotal) {
    if (typeof reconquistaTotal !== 'number' || Number.isNaN(reconquistaTotal)) {
      throw new Error('resolverFinal precisa da Reconquista total (número de 0 a 100)');
    }
    const nm = this.nivel('marcos');
    const nh = this.nivel('helena');
    const [id, def] = Object.entries(FINAIS).find(([, f]) => f.requer.marcos === nm && f.requer.helena === nh);
    const parcial = reconquistaTotal < RECONQUISTA_MINIMA;
    return {
      id,
      parcial,
      cenas: parcial ? ['final_parcial', def.cena] : [def.cena],
      medidores: { ...this.valores },
    };
  }

  // Por que esse final (quadro do placar): de onde veio cada ponto dos dois medidores, somado por tipo de origem
  // (histórico). { marcos: { valor, nivel, dilemas, prologo, base, fases }, helena: {...}, limite }
  // "fases" só aparece em saves antigos, de quando as estrelas ainda mexiam nos medidores.
  motivosDoFinal() {
    const tipo = (origem) => (origem.startsWith('dilema:') ? 'dilemas' : origem.startsWith('evento:') ? 'base'
      : origem.startsWith('fase:') ? 'fases' : 'prologo');
    const r = { limite: LIMITE_ALTO };
    for (const nome of MEDIDORES) r[nome] = { valor: this.valores[nome], nivel: this.nivel(nome), dilemas: 0, prologo: 0, base: 0, fases: 0 };
    for (const { origem, efeitos } of this.historico) {
      for (const [nome, delta] of Object.entries(efeitos)) if (r[nome]) r[nome][tipo(origem)] += delta;
    }
    return r;
  }

  // Save: objeto simples, para a área 3 guardar no localStorage.
  salvar() {
    return {
      versao: 1,
      valores: { ...this.valores },
      flags: [...this.flags],
      dilemas: { ...this.dilemas },
      estacoes: { ...this.estacoes },
      recursos: { ...this.recursos },
      pecas: { ...this.pecas },
      acessorios: [...this.acessorios],
      equipado: JSON.parse(JSON.stringify(this.equipado)),
      fasesConcluidas: this.fasesConcluidas,
      reconquista: this.reconquista,
      recordes: JSON.parse(JSON.stringify(this.recordes)),
      abates: this.abates,
      final: this.final,
      historico: this.historico.map((h) => ({ ...h })),
    };
  }

  carregar(estado) {
    if (!estado || estado.versao !== 1) throw new Error('Save da história incompatível');
    for (const nome of MEDIDORES) this.valores[nome] = clamp(Number(estado.valores?.[nome] ?? METER_INICIAL));
    this.flags = new Set(estado.flags ?? []);
    this.dilemas = { ...(estado.dilemas ?? {}) };
    this.estacoes = { ...this.estacoes, ...(estado.estacoes ?? {}) };
    this.recursos = { ...this.recursos, ...(estado.recursos ?? {}) };
    this.pecas = { ...(estado.pecas ?? {}) };
    this.acessorios = new Set((estado.acessorios ?? []).filter((id) => ACESSORIOS[id]));
    // save antigo: o silenciador da pistola vinha em peças; agora é um acessório
    if ((this.pecas.silenciador ?? 0) >= 2) this.acessorios.add('silenciador');
    delete this.pecas.silenciador;
    this.equipado = { armas: [...ARMAS_INICIAIS], montagem: {}, ...(estado.equipado ?? {}) };
    this.fasesConcluidas = estado.fasesConcluidas ?? 0;
    this.reconquista = estado.reconquista ?? 0;
    this.recordes = JSON.parse(JSON.stringify(estado.recordes ?? {}));
    this.abates = estado.abates ?? 0;
    this.final = estado.final ?? null;
    this.historico = (estado.historico ?? []).map((h) => ({ ...h }));
    this._avisar();
  }

  // Ouvinte para a interface (ex.: painel de depuração). Devolve a função de cancelar.
  aoMudar(fn) {
    this._ouvintes.add(fn);
    return () => this._ouvintes.delete(fn);
  }

  _avisar() {
    this._ouvintes.forEach((fn) => fn(this));
  }
}
