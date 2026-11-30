// Testes da história (área 4). Sem dependências: node tests/story.test.mjs
import assert from 'node:assert/strict';
import {
  PERSONAGENS, EVENTOS, DESEMPENHO_FASE, CENAS, DILEMAS, CONVERSAS, FINAIS, LIMITE_ALTO, RECONQUISTA_MINIMA, FALAS_FASE,
} from '../src/data/story.js';
import { PHASES } from '../src/data/phases.js';
import { StorySystem } from '../src/systems/StorySystem.js';

let ok = 0;
const teste = (nome, fn) => { fn(); ok++; console.log(`  ok  ${nome}`); };
const MEDIDORES = ['marcos', 'helena'];
const efeitosValidos = (ef = {}) => Object.keys(ef).every((k) => MEDIDORES.includes(k));

console.log('Integridade dos dados');

teste('toda fala usa um personagem que existe', () => {
  const conferir = (falas, onde) => falas.forEach((f) => {
    if (f.escolha) f.escolha.opcoes.forEach((o) => conferir(o.resposta ?? [], onde));
    else assert.ok(PERSONAGENS[f.quem], `${onde}: personagem desconhecido "${f.quem}"`);
  });
  Object.entries(CENAS).forEach(([id, c]) => conferir(c.falas, id));
  Object.entries(DILEMAS).forEach(([fase, d]) => {
    assert.ok(PERSONAGENS[d.quem], `dilema ${fase}: personagem "${d.quem}"`);
    conferir(d.falas ?? [], `dilema ${fase}`);
    d.opcoes.forEach((o) => conferir(o.resposta ?? [], `dilema ${fase}`));
  });
  Object.entries(CONVERSAS).forEach(([fase, porQuem]) => Object.entries(porQuem).forEach(([quem, c]) => {
    conferir(c.alto, `conversa ${fase} ${quem} (alto)`);
    conferir(c.baixo, `conversa ${fase} ${quem} (baixo)`);
  }));
});
teste('as falas das cenas dentro da fase usam personagens que existem e não vêm vazias', () => {
  Object.entries(FALAS_FASE).forEach(([id, falas]) => {
    assert.ok(falas.length, `${id}: sem falas`);
    falas.forEach((f) => { assert.ok(PERSONAGENS[f.quem], `${id}: personagem "${f.quem}"`); assert.ok(f.texto?.trim(), `${id}: fala vazia`); });
  });
});
teste('toda fase tem o briefing da história para o mapa do Rio', () => {
  PHASES.forEach((f) => assert.ok(f.briefing?.length > 40, `fase ${f.id} sem briefing`));
});

teste('"proxima" e os finais apontam para cenas que existem', () => {
  Object.entries(CENAS).forEach(([id, c]) => { if (c.proxima) assert.ok(CENAS[c.proxima], `${id} -> ${c.proxima}`); });
  Object.entries(FINAIS).forEach(([id, f]) => assert.ok(CENAS[f.cena], `final ${id}`));
  assert.ok(CENAS.final_parcial);
});

teste('os personagens no palco existem e têm cenário válido', () => {
  const cenarios = ['laboratorio', 'garagem', 'memorial', 'base', 'cristo', 'homenagem'];   // PALCOS em scenes/palcos.js
  const palcos = [
    ...Object.values(CENAS).map((c) => c.palco),
    ...Object.values(DILEMAS).map((d) => d.palco),
    ...Object.values(CONVERSAS).flatMap((porQuem) => Object.values(porQuem).map((c) => c.palco)),
  ];
  palcos.forEach((p) => {
    assert.ok(cenarios.includes(p.cenario), `cenário "${p.cenario}"`);
    p.personagens.forEach((x) => {
      assert.ok(PERSONAGENS[x.id] && !['sistema', 'narradora'].includes(x.id), `personagem no palco: ${x.id}`);
      if (typeof x.olha === 'string') assert.ok(p.personagens.some((o) => o.id === x.olha), `"${x.id}" olha para quem não está no palco: ${x.olha}`);
    });
  });
});

teste('cada final começa no Corcovado e segue para o memorial de 2041', () => {
  Object.entries(FINAIS).forEach(([id, f]) => {
    const cristo = CENAS[f.cena];
    assert.equal(cristo.palco.cenario, 'cristo', `final ${id}`);
    assert.equal(CENAS[cristo.proxima]?.palco.cenario, 'memorial', `final ${id} -> ${cristo.proxima}`);
  });
});

teste('efeitos só mexem em medidores válidos', () => {
  Object.values(EVENTOS).forEach((e) => assert.ok(efeitosValidos(e)));
  Object.values(DESEMPENHO_FASE).forEach((e) => assert.ok(efeitosValidos(e)));
  Object.values(DILEMAS).forEach((d) => d.opcoes.forEach((o) => assert.ok(efeitosValidos(o.efeitos))));
  Object.values(CENAS).forEach((c) => c.falas.forEach((f) => {
    if (f.escolha) f.escolha.opcoes.forEach((o) => assert.ok(efeitosValidos(o.efeitos)));
  }));
});

teste('existe um dilema para cada fase de 1 a 6, com pelo menos 2 opções', () => {
  for (let fase = 1; fase <= 6; fase++) {
    assert.ok(DILEMAS[fase], `falta o dilema da fase ${fase}`);
    assert.ok(DILEMAS[fase].opcoes.length >= 2);
  }
});

teste('existe uma conversa do Marcos e uma da Helena em cada fase, com os tons alto e baixo', () => {
  for (let fase = 1; fase <= 6; fase++) {
    for (const quem of MEDIDORES) {
      const c = CONVERSAS[fase]?.[quem];
      assert.ok(c, `falta a conversa da fase ${fase} com ${quem}`);
      assert.ok(c.alto?.length && c.baixo?.length, `conversa ${fase} ${quem}: falta um dos tons`);
    }
  }
});

teste('em todo dilema a opção 0 é do lado do Marcos e a 1 do lado da Helena', () => {
  Object.entries(DILEMAS).forEach(([fase, d]) => {
    assert.ok(d.opcoes[0].efeitos.marcos > 0 && d.opcoes[0].efeitos.helena < 0, `dilema ${fase}, opção 0`);
    assert.ok(d.opcoes[1].efeitos.helena > 0 && d.opcoes[1].efeitos.marcos < 0, `dilema ${fase}, opção 1`);
  });
});

console.log('StorySystem');

teste('os medidores começam em 50 e ficam entre 0 e 100', () => {
  const s = new StorySystem();
  assert.equal(s.marcos, 50);
  s.aplicarEfeitos({ marcos: 999 });
  assert.equal(s.marcos, 100);
  s.aplicarEfeitos({ helena: -999 });
  assert.equal(s.helena, 0);
});

teste('evento, medidor ou dilema inexistente dá erro claro', () => {
  const s = new StorySystem();
  assert.throws(() => s.registrar('nao_existe'), /Evento desconhecido/);
  assert.throws(() => s.aplicarEfeitos({ zeca: 1 }), /Medidor desconhecido/);
  assert.throws(() => s.escolherDilema(9, 0), /não existe/);
  assert.throws(() => s.resolverFinal('80'), /Reconquista/);
});

teste('salvar e carregar devolvem o mesmo estado', () => {
  const a = new StorySystem();
  a.escolherDilema(1, 0);
  a.registrar('melhoria_pesquisa');
  a.setFlag('conheceu_zeca');
  const b = new StorySystem(JSON.parse(JSON.stringify(a.salvar())));
  assert.deepEqual(b.valores, a.valores);
  assert.deepEqual(b.dilemas, a.dilemas);
  assert.ok(b.temFlag('conheceu_zeca'));
  assert.throws(() => new StorySystem({ versao: 99 }), /incompatível/);
});

teste('o tom das conversas sobe de régua a cada fase e, na última, bate com o final', () => {
  const s = new StorySystem();
  s.valores = { marcos: 53, helena: 50 };
  assert.equal(s.tom('marcos', 1), 'alto');
  assert.equal(s.tom('marcos', 6), 'baixo');
  assert.equal(s.tom('helena', 1), 'baixo');
  for (const v of [0, 59, 60, 100]) {
    s.valores = { marcos: v, helena: v };
    assert.equal(s.tom('marcos', 6), s.nivel('marcos'));
  }
  assert.throws(() => s.tom('zeca', 1), /Medidor desconhecido/);
});

teste('as armas vêm da base e das escolhas dos dilemas', () => {
  const s = new StorySystem();
  assert.deepEqual(s.arsenal(), ['besta', 'pistola']);
  s.escolherDilema(1, 0);
  assert.ok(s.arsenal().includes('revolver'));
  s.registrar('melhoria_armas');
  assert.ok(s.arsenal().includes('escopeta') && !s.arsenal().includes('submetralhadora'));
  s.registrar('melhoria_cozinha');
  assert.ok(s.arsenal().includes('facao'));
  const b = new StorySystem(JSON.parse(JSON.stringify(s.salvar())));
  assert.deepEqual(b.arsenal(), s.arsenal());
});

teste('o ouvinte é avisado a cada mudança e pode ser cancelado', () => {
  const s = new StorySystem();
  let n = 0;
  const parar = s.aoMudar(() => n++);
  s.registrar('civis_salvos');
  parar();
  s.registrar('civis_salvos');
  assert.equal(n, 1);
});

console.log('Finais (os 4 caminhos do GDD)');

// Simula uma campanha completa: escolhas dos 6 dilemas, estrelas por fase e investimentos na base.
function campanha({ dilemas, estrelas, eventos = [] }) {
  const s = new StorySystem();
  dilemas.forEach((op, i) => s.escolherDilema(i + 1, op));
  for (let f = 0; f < 6; f++) s.registrarFase(estrelas);
  eventos.forEach((e) => s.registrar(e));
  return s;
}
const MARCOS = [0, 0, 0, 0, 0, 0];
const HELENA = [1, 1, 1, 1, 1, 1];
const EQUILIBRADO = [0, 1, 0, 1, 0, 1];
const TODOS_EVENTOS = Object.keys(EVENTOS);

teste('sempre do lado do Marcos: Helena morre', () => {
  assert.equal(campanha({ dilemas: MARCOS, estrelas: 2 }).resolverFinal(90).id, 'helena_morre');
});
teste('sempre do lado da Helena: Marcos morre', () => {
  assert.equal(campanha({ dilemas: HELENA, estrelas: 2 }).resolverFinal(90).id, 'marcos_morre');
});
teste('equilibrado e investindo na base: todos vivem', () => {
  const s = campanha({ dilemas: EQUILIBRADO, estrelas: 2, eventos: TODOS_EVENTOS });
  assert.equal(s.resolverFinal(90).id, 'verdadeiro');
  assert.ok(s.marcos >= LIMITE_ALTO && s.helena >= LIMITE_ALTO);
});
teste('equilibrado sem investir na base: final amargo', () => {
  assert.equal(campanha({ dilemas: EQUILIBRADO, estrelas: 1 }).resolverFinal(90).id, 'amargo');
});
teste('Reconquista abaixo do mínimo vira final parcial, em todos os caminhos', () => {
  const r = campanha({ dilemas: EQUILIBRADO, estrelas: 3 }).resolverFinal(RECONQUISTA_MINIMA - 1);
  assert.equal(r.parcial, true);
  assert.deepEqual(r.cenas, ['final_parcial', FINAIS[r.id].cena]);
  assert.equal(campanha({ dilemas: EQUILIBRADO, estrelas: 3 }).resolverFinal(RECONQUISTA_MINIMA).parcial, false);
});
// Caso do Felipe (25/11): só investiu na Helena e o Marcos sobreviveu, porque as 3 estrelas subiam os dois
// medidores e a bancada do Zeca contava para o Marcos. Agora quem vive sai só dos dilemas, do prólogo e da estação
// de cada um.
teste('só investindo na Helena, o Marcos morre mesmo com 3 estrelas e a bancada do Zeca cheia', () => {
  const s = campanha({ dilemas: HELENA, estrelas: 3, eventos: ['melhoria_armas', 'melhoria_armas', 'melhoria_armas', 'melhoria_enfermaria', 'melhoria_enfermaria', 'melhoria_cozinha'] });
  assert.equal(s.resolverFinal(90).id, 'marcos_morre');
});
teste('um dilema só do lado do Marcos não salva ele, nem com 3 estrelas e a bancada', () => {
  const s = campanha({ dilemas: [0, 1, 1, 1, 1, 1], estrelas: 3, eventos: ['melhoria_armas', 'melhoria_armas', 'melhoria_armas', 'melhoria_cozinha', 'melhoria_cozinha', 'melhoria_cozinha'] });
  assert.ok(s.marcos < LIMITE_ALTO, `marcos ${s.marcos}`);
  assert.equal(s.resolverFinal(90).id, 'marcos_morre');
});
teste('estrelas e a bancada do Zeca não mexem em quem vive', () => {
  const s = new StorySystem();
  for (let f = 0; f < 6; f++) s.registrarFase(3);
  s.registrar('melhoria_armas');
  assert.deepEqual(s.valores, { marcos: 50, helena: 50 });
  for (let f = 0; f < 6; f++) s.registrarFase(1);
  assert.deepEqual(s.valores, { marcos: 50, helena: 50 });
});
teste('o comando do Marcos e a enfermaria da Helena ainda pesam', () => {
  const s = new StorySystem();
  s.registrar('melhoria_muralha');
  s.registrar('melhoria_enfermaria');
  assert.deepEqual(s.valores, { marcos: 52, helena: 52 });
});
teste('o quadro do placar explica de onde veio cada ponto dos medidores', () => {
  const s = campanha({ dilemas: [0, 1, 1, 1, 1, 1], estrelas: 3, eventos: ['melhoria_muralha', 'melhoria_enfermaria'] });
  s.aplicarEfeitos({ helena: 3 }, 'cena:prologo_fuga');
  const m = s.motivosDoFinal();
  assert.equal(m.limite, LIMITE_ALTO);
  assert.deepEqual(m.marcos, { valor: 43, nivel: 'baixo', dilemas: -9, prologo: 0, base: 2, fases: 0 });
  assert.deepEqual(m.helena, { valor: 82, nivel: 'alto', dilemas: 27, prologo: 3, base: 2, fases: 0 });
  for (const nome of ['marcos', 'helena']) {
    const x = m[nome];
    assert.equal(50 + x.dilemas + x.prologo + x.base + x.fases, x.valor);
  }
});
teste('todas as combinações de medidores levam a um final com cenas que existem', () => {
  for (const m of [0, 59, 60, 100]) for (const h of [0, 59, 60, 100]) for (const rec of [0, 100]) {
    const s = new StorySystem();
    s.valores = { marcos: m, helena: h };
    s.resolverFinal(rec).cenas.forEach((c) => assert.ok(CENAS[c], `cena ${c}`));
  }
});
teste('as deixas de ação dos finais no Corcovado são válidas', () => {
  const PLANOS = ['vilela', 'escada', 'antena', 'cristo'], HORDA = ['sobe', 'segura', 'avanca', 'antena', 'silencio'];
  for (const { cena } of Object.values(FINAIS)) {
    const c = CENAS[cena];
    assert.ok(c.acao, `${cena} sem ação`);
    const noPalco = new Set(c.palco.personagens.map((p) => p.id));
    const saiu = new Set();
    c.falas.forEach((f, i) => {
      const onde = `${cena}, fala ${i}`;
      assert.ok(!saiu.has(f.quem), `${onde}: ${f.quem} fala depois de sair do palco`);
      const a = f.acao;
      if (!a) return;
      if (a.plano) assert.ok(PLANOS.includes(a.plano), `${onde}: plano ${a.plano}`);
      if (a.horda) assert.ok(HORDA.includes(a.horda), `${onde}: horda ${a.horda}`);
      if (a.sinal !== undefined) assert.ok(a.sinal === 'trava' || a.sinal === 'sai' || (a.sinal >= 0 && a.sinal <= 1), `${onde}: sinal`);
      Object.keys(a.mover ?? {}).forEach((id) => assert.ok(noPalco.has(id), `${onde}: ${id} não está no palco`));
      (a.some ?? []).forEach((id) => { assert.ok(noPalco.has(id), `${onde}: ${id} não está no palco`); noPalco.delete(id); saiu.add(id); });
    });
    assert.ok(c.falas.some((f) => f.acao?.sinal === 'sai'), `${cena}: o sinal não sai`);
  }
});

console.log(`\n${ok} testes passaram.`);
