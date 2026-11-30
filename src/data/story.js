// Dados da história (área 4). Aqui ficam falas, dilemas, finais e as regras dos medidores.
// Todo o texto (prólogo, dilemas, conversas da base e finais) foi aprovado em 26/10.
// O texto real, as gírias e o tom de cada personagem serão escritos e aprovados cena por cena.
// Os números dos medidores são valores iniciais de balanceamento e podem ser ajustados.

// --- Regras dos medidores (GDD, seção 2.5 e 3) ---------------------------------------------
export const METER_INICIAL = 50;
export const LIMITE_ALTO = 60;          // >= 60 conta como "alto"
export const RECONQUISTA_MINIMA = 60;   // abaixo disso a transmissão falha (final "parcial")

// --- Personagens -----------------------------------------------------------------------------
// "sistema" e "narradora" não aparecem no palco: servem para avisos e narração.
export const PERSONAGENS = {
  rafael: { nome: 'Rafael', cor: '#4ea1ff' },
  marcos: { nome: 'Marcos', cor: '#ff8a4c' },
  helena: { nome: 'Helena', cor: '#6ee7b7' },
  zeca: { nome: 'Zeca', cor: '#facc15' },
  cida: { nome: 'Dona Cida', cor: '#f9a8d4' },
  vilela: { nome: 'Dr. Vilela', cor: '#c084fc' },
  narradora: { nome: 'Narradora', cor: '#cbd5e1' },
  sistema: { nome: '', cor: '#e2e8f0' },
};

// --- Eventos da base que mexem nos medidores (chamados pela área 3: story.registrar('...')) ---
// A bancada do Zeca (armas) não conta para ninguém: só a estação de cada um mexe no medidor dele (acertado em 25/11)
export const EVENTOS = {
  melhoria_armas: {},
  treino_aliados: { marcos: 2 },
  melhoria_muralha: { marcos: 2 },
  melhoria_pesquisa: { helena: 2 },
  melhoria_enfermaria: { helena: 2 },
  civis_salvos: { helena: 2 },
  melhoria_cozinha: { marcos: 1, helena: 1 },
};

// Cada melhoria sobe um nível da estação da base (o nível libera armas: veja OBTENCAO em data/armas.js).
export const ESTACAO_DO_EVENTO = {
  melhoria_armas: 'bancada', melhoria_muralha: 'muralha', melhoria_enfermaria: 'enfermaria', melhoria_cozinha: 'cozinha',
};

// --- Desempenho na fase, por estrelas (chamado pela área 1: story.registrarFase(estrelas)) ---
// Desde 25/11 as estrelas não mexem nos medidores: subiam os dois juntos e salvavam quem o jogador deixou de lado.
// Quem vive no fim sai só dos dilemas, do prólogo e das estações de cada um.
export const DESEMPENHO_FASE = {
  1: {},
  2: {},
  3: {},
};

// --- Cenas ---------------------------------------------------------------------------------
// palco.cenario: 'laboratorio' | 'garagem' | 'memorial' | 'base' | 'cristo' | 'homenagem'
// palco.cao: id de quem segura o Caramelo no colo (opcional)
// personagem: P(id, x, z, olha, pose?) — olha é outro id ou um ponto [x, z]; pose escolhe a pose em vez de sortear
// fala: { quem, texto, efeitos? }   escolha: { escolha: { pergunta, opcoes: [{ texto, efeitos?, resposta? }] } }
// proxima: id da cena que toca em seguida (opcional)
const P = (id, x, z, olha, pose) => ({ id, x, z, olha, pose });

// Palco do Cristo (finais): Rafael no meio, a Helena no console da antena e o Marcos no alto da escadaria.
const palcoCristo = (rafaelOlha) => ({
  cenario: 'cristo',
  personagens: [P('rafael', 0, 1.2, rafaelOlha), P('helena', -3.6, -1.6, 'rafael'), P('marcos', 4.2, -0.2, 'rafael')],
});
const ALFA = 'No alto do Corcovado, o Vilela se injetou o protótipo. Virou o que a gente passou a chamar de Paciente Zero Alfa. O Rafael acabou com ele, mas a horda já subia a escadaria.';

export const CENAS = {
  // --- Prólogo (GDD 2.1 e 2.4). Texto aprovado. ---
  // No jogo, o tutorial (corredor escuro, primeiros infectados) entra antes de prologo_laboratorio.
  prologo_abertura: {
    titulo: 'Praça Mauá, 2041',
    palco: { cenario: 'memorial', personagens: [] },
    falas: [
      { quem: 'narradora', texto: 'Todo mundo conhece o nome dele. Pouca gente sabe o que custou.' },
      { quem: 'narradora', texto: 'Hoje tem banda, discurso e criança correndo onde um dia foi trincheira. A cidade esquece rápido. Eu não consegui.' },
      { quem: 'narradora', texto: 'Foram noventa dias pra tomar o Rio de volta. Ponto turístico por ponto turístico, rua por rua.' },
      { quem: 'narradora', texto: 'E tudo começou numa madrugada, num laboratório onde ninguém devia estar acordado. Ele estava.' },
    ],
    proxima: 'prologo_laboratorio',
  },

  prologo_laboratorio: {
    titulo: 'Dia 1 – Laboratório Biovida',
    palco: {
      cenario: 'laboratorio',
      personagens: [P('rafael', -1.6, 0.5, 'helena'), P('helena', 1.2, -0.3, 'rafael')],
    },
    falas: [
      { quem: 'sistema', texto: 'ALERTA: falha de contenção no Nível 3. Portas da pesquisa bloqueadas. Mantenha a calma.' },
      { quem: 'rafael', texto: 'Helena! Para de esmurrar o vidro, eu tô abrindo.' },
      { quem: 'helena', texto: 'Rafa... Trancaram a gente aqui dentro. O protocolo devia abrir as portas, não fechar.' },
      { quem: 'rafael', texto: 'Tinha gente no corredor. Gente não. Não sei o que era aquilo.' },
      { quem: 'helena', texto: 'Era a G-7. Nos testes ela levava dias pra reanimar. Isso aí foi questão de minutos. Essa não é a cepa que eu estudei.' },
      { quem: 'rafael', texto: 'Eu tava de plantão. Bem aqui embaixo. E não vi nada.' },
      { quem: 'helena', texto: 'Ninguém viu, amor. Não era pra ninguém ver.' },
      { quem: 'helena', texto: 'Toma. Guarda isso melhor do que você guarda a si mesmo. Se eu morrer, isso é a cura.' },
      { quem: 'rafael', texto: 'Ninguém vai morrer hoje.' },
      { quem: 'helena', texto: 'Promete só o que dá pra cumprir, Rafa.' },
      { quem: 'marcos', texto: 'Rafa, na escuta? Aqui é o Marcão. Tô no refúgio da segurança, saída da garagem. Pega a doutora e vem.' },
      { quem: 'rafael', texto: 'Tô com ela. Chegando.' },
      { quem: 'marcos', texto: 'Anda rápido e atira mais rápido ainda. Isso aqui virou bloco de Carnaval do capeta.' },
    ],
    proxima: 'prologo_fuga',
  },

  prologo_fuga: {
    titulo: 'Refúgio da segurança',
    palco: {
      cenario: 'garagem',   // a garagem da Biovida, onde o Marcos se entocou (outro lugar que o laboratório)
      personagens: [P('rafael', -2.5, 0, 'marcos'), P('helena', 0, -1, 'rafael'), P('marcos', 2.5, 0, 'rafael')],
    },
    falas: [
      { quem: 'marcos', texto: 'Até que enfim. Já tava achando que ia ter que buscar vocês dois no colo.' },
      { quem: 'rafael', texto: 'Cadê o resto do turno?' },
      { quem: 'marcos', texto: 'Não teve a mesma sorte que a gente. Depois a gente fala disso. Agora não.' },
      { quem: 'marcos', texto: 'Papo reto: a Biovida já era. A van tá na garagem, tanque cheio. A gente vai pro Forte de Copacabana.' },
      { quem: 'marcos', texto: 'Tem muro, gerador e água. E eu conheço quem ainda tá lá dentro.' },
      { quem: 'helena', texto: 'Espera. Minhas amostras e meus cadernos ficaram na sala fria. Sem eles eu começo a cura do zero.' },
      { quem: 'marcos', texto: 'Doutora, com todo respeito: a sala fria é colada no Nível 3. Lá tá mais cheio que Maracanã em dia de final.' },
      {
        escolha: {
          pergunta: 'O que Rafael decide?',
          opcoes: [
            {
              texto: 'A gente busca as amostras. Eu vou na frente.',
              efeitos: { helena: 3 },
              resposta: [
                { quem: 'helena', texto: 'Obrigada. Cinco minutos, eu juro.' },
                { quem: 'marcos', texto: 'Cinco minutos. No sexto eu ligo a van, com ou sem vocês.' },
              ],
            },
            {
              texto: 'O Marcão tem razão. A gente sai agora.',
              efeitos: { marcos: 3 },
              resposta: [
                { quem: 'marcos', texto: 'Isso. Primeiro a gente sobrevive, depois a gente salva o mundo.' },
                { quem: 'helena', texto: 'Tá bom. Mas se esse pendrive for tudo o que sobrou, ele não sai do seu bolso, Rafa.' },
              ],
            },
          ],
        },
      },
      { quem: 'marcos', texto: 'Bora. Ninguém fica pra trás, e ninguém para pra olhar.' },
      { quem: 'narradora', texto: 'Naquela noite ficou claro que o Rio tem muita saída. O difícil é achar uma que não esteja ocupada.' },
    ],
  },

  // --- Caramelo (texto aprovado em 27/10; a despedida e a homenagem acertadas em 18/11: o Corcovado é só no Dia 90) ---
  // chegada: depois da fase 3, se o Rafael soltou o cachorro em Santa Teresa. O Rafael chega com ele no colo.
  caramelo_chegada: {
    titulo: 'Dia 29 – Um a mais no Forte',
    palco: { cenario: 'base', cao: 'rafael', personagens: [P('rafael', -2.3, 1.3, 'zeca'), P('zeca', 0.8, 0.2, 'rafael'), P('cida', 2.9, 1.3, 'rafael'), P('helena', -0.5, -1.3, 'rafael'), P('marcos', -3.8, -0.6, 'rafael')] },
    falas: [
      { quem: 'zeca', texto: 'Aí, chefe! Quem é esse aí? Tá com mais fome que eu.' },
      { quem: 'cida', texto: 'Coitadinho, só osso. Vem cá, meu filho, que sobrou feijão.' },
      { quem: 'rafael', texto: 'Tava amarrado na casa do Vilela. Deixaram ele lá pra morrer.' },
      { quem: 'helena', texto: 'Então ele é a única coisa boa que saiu daquela casa.' },
      { quem: 'marcos', texto: 'Se latir na hora certa, vale mais que dois vigias.' },
      { quem: 'rafael', texto: 'Caramelo. Ele vai se chamar Caramelo.' },
      { quem: 'zeca', texto: 'Caramelo? Original, chefe. Metade do Brasil chama assim.' },
      { quem: 'rafael', texto: 'Por isso mesmo. Ele é daqui.' },
    ],
  },

  // despedida: depois da fase 5, se ele morreu no Pão de Açúcar
  caramelo_adeus: {
    titulo: 'Dia 66 – A fogueira',
    palco: { cenario: 'base', personagens: [P('rafael', -2.3, 1.3, 'zeca'), P('zeca', 0.8, 0.2, 'rafael'), P('cida', 2.9, 1.3, 'rafael'), P('helena', -0.5, -1.3, 'rafael'), P('marcos', -3.8, -0.6, 'rafael')] },
    falas: [
      { quem: 'zeca', texto: 'Me contaram que ele pulou na frente, chefe. Ninguém mandou.' },
      { quem: 'rafael', texto: 'Eu sei.' },
      { quem: 'cida', texto: 'Bicho sabe quem é dele. Escolheu você no primeiro dia e escolheu de novo hoje.' },
      { quem: 'helena', texto: 'Ele te tirou de lá vivo, Rafa. Deixa ele ter feito isso.' },
      { quem: 'marcos', texto: 'Quando a gente subir o Corcovado, ele vai junto, do jeito que der.' },
      { quem: 'narradora', texto: 'Ninguém comeu direito naquela noite. A Dona Cida deixou um prato do lado da fogueira mesmo assim.' },
    ],
  },

  // homenagem: na manhã seguinte à despedida (depois do dilema 5), no alto da muralha do Forte (texto aprovado em 18/11)
  caramelo_homenagem: {
    titulo: 'Dia 67 – O vigia do Forte',
    palco: {
      cenario: 'homenagem',
      personagens: [
        P('rafael', -0.55, -0.05, [0, -1.4], 'maosJuntas'), P('helena', -1.7, -1.0, [0, -1.4], 'maosJuntas'),
        P('marcos', -0.8, -2.55, [0, -1.4], 'bracosCruzados'), P('zeca', 0.75, -2.6, [0, -1.4], 'maosNoBolso'),
        P('cida', 1.85, -1.2, [0, -1.4], 'maosJuntas'),
      ],
    },
    falas: [
      { quem: 'narradora', texto: 'De manhã, antes da van sair pra patrulha, ninguém passou direto pela muralha.' },
      { quem: 'zeca', texto: 'Fiz a cruz com tábua da oficina, chefe. Escrevi o nome dele do jeito que deu.' },
      { quem: 'cida', texto: 'Deixei o feijão dele aí. Bicho que cuida da casa não vai embora com fome.' },
      { quem: 'helena', texto: 'A primeira noite inteira que eu dormi aqui foi com ele latindo pro portão...' },
      { quem: 'marcos', texto: 'Vigia do Forte. Nunca dormiu no turno. Descansa, parceiro.' },
      { quem: 'rafael', texto: 'Tu me escolheu sem eu pedir nada... Cuida do Forte, Caramelo. A gente volta.' },
      { quem: 'narradora', texto: 'Dali em diante, ninguém saía do Forte sem passar ali primeiro.' },
    ],
  },

  // --- Finais (GDD 2.1 e 3) ---
  // Cada final tem duas cenas: o sacrifício no alto do Corcovado (Dia 90) e, em seguida, o memorial de 2041.
  // Texto aprovado (o do Corcovado, em 26/10).
  // A narradora é a Helena quando ela vive e a Dona Cida quando ela morre: só no fim dá pra saber quem contava.

  // Toca antes de qualquer final, se a Reconquista total ficou abaixo de RECONQUISTA_MINIMA.
  // Os finais não dizem se a fórmula chegou ao país inteiro, para não contradizer este trecho.
  final_parcial: {
    titulo: 'A cidade pela metade',
    palco: { cenario: 'memorial', personagens: [] },
    falas: [
      { quem: 'narradora', texto: 'Antes de contar como terminou, eu preciso dizer o que não deu certo.' },
      { quem: 'narradora', texto: 'A transmissão saiu picotada. Metade dos hospitais recebeu a fórmula. A outra metade recebeu chiado.' },
      { quem: 'narradora', texto: 'Até hoje tem bairro do outro lado do muro. A gente chama de Zona Morta, e ninguém gosta de olhar pra lá.' },
      { quem: 'narradora', texto: 'O memorial fala em Reconquista. A verdade é que a gente reconquistou o que deu.' },
    ],
  },

  final_verdadeiro_cristo: {
    titulo: 'Dia 90 – Corcovado',
    acao: true,   // horda, Vilela caído, sinal e amanhecer (scenes/acaoFinal.js)
    palco: palcoCristo('helena'),
    falas: [
      { quem: 'narradora', texto: ALFA, acao: { plano: 'vilela', horda: 'sobe' } },
      { quem: 'helena', texto: 'A antena tá viva! Me dá dois minutos e a fórmula sai pro país inteiro.', acao: { sinal: 0.15 } },
      { quem: 'marcos', texto: 'Dois minutos? Tem uma escadaria inteira subindo atrás da gente, doutora.' },
      { quem: 'rafael', texto: 'Marcão, segura a escada. Eu fico no meio. Ninguém passa.', acao: { mover: { marcos: [6.4, 0.4], helena: [-6.3, -2.6], rafael: [1.2, 0.2] } } },
      { quem: 'marcos', texto: 'Ninguém passa. Ouviu o homem.', acao: { horda: 'segura', tremor: 0.01 } },
      { quem: 'narradora', texto: 'O Marcos segurou a escadaria. A Helena chegou na antena. E o Rafael ficou no meio, cobrindo os dois, como nos noventa dias.', acao: { plano: 'escada', sinal: 0.7 } },
      { quem: 'helena', texto: 'Saiu! Tá saindo, Rafa! Hospital por hospital!', acao: { sinal: 'sai' } },
      { quem: 'marcos', texto: 'Então sobe todo mundo, que essa escada eu não seguro pra sempre!', acao: { mover: { marcos: [-1.6, -1.6], rafael: [-2.8, -0.6] } } },
      { quem: 'narradora', texto: 'Às cinco e quarenta da manhã o sinal saiu da antena. E pela primeira vez ninguém precisou ficar pra trás.', acao: { plano: 'cristo', horda: 'silencio' } },
    ],
    proxima: 'final_verdadeiro',
  },

  final_verdadeiro: {
    titulo: 'Praça Mauá, 2041',
    palco: {
      cenario: 'memorial',
      personagens: [P('rafael', -2.5, 1, 'helena'), P('helena', 0, 0, 'rafael'), P('marcos', 2.5, 1, 'rafael')],
    },
    falas: [
      { quem: 'marcos', texto: 'Discurso bonito. Só faltou dizer que eu carreguei vocês dois no colo.' },
      { quem: 'rafael', texto: 'Faltou dizer muita coisa.' },
      { quem: 'helena', texto: 'Por isso que eu tô contando, amor.' },
      { quem: 'helena', texto: 'Todo mundo conhece o nome dele. Pouca gente sabe o que custou. Eu sei. E dessa vez a gente pagou junto.' },
    ],
  },

  final_marcos_morre_cristo: {
    titulo: 'Dia 90 – Corcovado',
    acao: true,   // horda, Vilela caído, sinal e amanhecer (scenes/acaoFinal.js)
    palco: palcoCristo('marcos'),
    falas: [
      { quem: 'narradora', texto: ALFA, acao: { plano: 'vilela', horda: 'sobe' } },
      { quem: 'narradora', texto: 'Eles vieram pela escadaria aos montes. O Marcos olhou pra gente uma vez só.', acao: { plano: 'escada', horda: 'avanca', tremor: 0.012 } },
      { quem: 'marcos', texto: 'Sobe. Eu seguro.', acao: { plano: 'escada', mover: { marcos: [6.4, 0.4] }, horda: 'segura' } },
      { quem: 'rafael', texto: 'A gente segura junto, Marcão.' },
      { quem: 'marcos', texto: 'Não. Você escolheu o seu lado faz tempo, moleque. Sobe com ela.' },
      { quem: 'helena', texto: 'Marcos...' },
      { quem: 'marcos', texto: 'Vai, doutora. Faz essa antena valer a pena.', acao: { sinal: 0.2 } },
      { quem: 'narradora', texto: 'Ele não pediu ajuda. Acho que, no fim, ele já não esperava que o Rafa fosse dar.', acao: { plano: 'escada', mover: { rafael: [-3.4, -3.6], helena: [-6.3, -2.6] }, sinal: 0.55 } },
      { quem: 'narradora', texto: 'A gente subiu. Ele ficou. Quando o sinal saiu da antena, a escada já estava em silêncio.', acao: { plano: 'escada', sinal: 'sai', horda: 'silencio', some: ['marcos'] } },
    ],
    proxima: 'final_marcos_morre',
  },

  final_marcos_morre: {
    titulo: 'Praça Mauá, 2041',
    palco: { cenario: 'memorial', personagens: [P('rafael', -1.5, 1, 'helena'), P('helena', 1.5, 1, 'rafael')] },
    falas: [
      { quem: 'rafael', texto: 'Ele vivia dizendo que tinha me carregado no colo. Lá em cima foi verdade.' },
      { quem: 'helena', texto: 'Tem um degrau lá no Cristo com o nome dele riscado a faca. Ninguém sabe quem fez. Eu sei.' },
      { quem: 'helena', texto: 'Todo mundo conhece o nome do Rafael. Pouca gente sabe que quem segurou a escada foi o Marcão.' },
    ],
  },

  final_helena_morre_cristo: {
    titulo: 'Dia 90 – Corcovado',
    acao: true,   // horda, Vilela caído, sinal e amanhecer (scenes/acaoFinal.js)
    palco: palcoCristo('helena'),
    falas: [
      { quem: 'narradora', texto: ALFA, acao: { plano: 'vilela', horda: 'sobe', sinal: 0.45 } },
      { quem: 'helena', texto: 'Travou! A transmissão parou no meio!', acao: { plano: 'antena', sinal: 'trava', mover: { helena: [-6.3, -2.6] } } },
      { quem: 'narradora', texto: 'A antena travou no meio da transmissão. Alguém tinha que ficar segurando o comando enquanto o resto descia.', acao: { plano: 'escada' } },
      { quem: 'marcos', texto: 'Tão subindo pelos dois lados. Rafa, a gente tem que ir agora!', acao: { horda: 'avanca', tremor: 0.012 } },
      { quem: 'helena', texto: 'Vão vocês. Eu seguro o comando até o sinal sair inteiro.' },
      { quem: 'rafael', texto: 'Eu fico com você.' },
      { quem: 'helena', texto: 'Não fica. Você nunca ficou. Desce, Rafael. É questão de minutos.' },
      { quem: 'narradora', texto: 'A Helena mandou os dois embora. Disse que era questão de minutos. Ela sempre foi ruim de calcular o próprio tempo.', acao: { plano: 'cristo', mover: { rafael: [1.5, 7.5], marcos: [3.0, 7.5] }, sinal: 0.75 } },
      { quem: 'narradora', texto: 'Quando o último sinal saiu, ela ainda estava lá em cima.', acao: { plano: 'antena', sinal: 'sai', horda: 'antena', some: ['rafael', 'marcos'] } },
    ],
    proxima: 'final_helena_morre',
  },

  final_helena_morre: {
    titulo: 'Praça Mauá, 2041',
    palco: {
      cenario: 'memorial',
      personagens: [P('rafael', -1.8, 1, 'marcos'), P('marcos', 1.8, 1, 'rafael'), P('cida', 0, -0.4, 'rafael')],
    },
    falas: [
      { quem: 'marcos', texto: 'A gente ganhou a guerra que eu queria ganhar. Ela tava lutando outra.' },
      { quem: 'rafael', texto: 'No primeiro dia ela me deu um pendrive e disse: se eu morrer, isso é a cura. Eu achei que era exagero.' },
      { quem: 'cida', texto: 'Todo mundo conhece o nome dele. Pouca gente sabe o que custou. Eu sei, meu filho. Eu servi o prato de todo mundo que pagou.' },
    ],
  },

  final_amargo_cristo: {
    titulo: 'Dia 90 – Corcovado',
    acao: true,   // horda, Vilela caído, sinal e amanhecer (scenes/acaoFinal.js)
    palco: palcoCristo('marcos'),
    falas: [
      { quem: 'narradora', texto: ALFA, acao: { plano: 'vilela', horda: 'sobe', sinal: 0.3 } },
      { quem: 'marcos', texto: 'Eu vou na frente. Do meu jeito. Não espera ordem, porque eu não vou esperar a sua.', acao: { plano: 'escada', mover: { marcos: [7.6, 0.4] } } },
      { quem: 'rafael', texto: 'Marcão, espera!' },
      { quem: 'narradora', texto: 'O Marcos já não esperava ordem nenhuma do Rafa. Subiu do jeito dele, na frente, sozinho. Não desceu.', acao: { plano: 'escada', mover: { marcos: [10.5, 0.4] }, horda: 'segura' } },
      { quem: 'helena', texto: 'Rafa, a porta da antena! Alguém tem que segurar essa porta!', acao: { some: ['marcos'], horda: 'avanca', sinal: 0.6, tremor: 0.012 } },
      { quem: 'rafael', texto: 'Aguenta, eu tô chegando!', acao: { mover: { rafael: [-2.6, -1.0] } } },
      { quem: 'narradora', texto: 'A Helena ficou na antena sem ninguém pra cobrir a porta. Quando o sinal saiu, a porta já tinha cedido.', acao: { plano: 'antena', horda: 'antena', sinal: 'sai', some: ['helena'] } },
      { quem: 'narradora', texto: 'O Rafael desceu o Corcovado com a cidade inteira nas mãos e mais ninguém do lado.', acao: { plano: 'cristo', horda: 'silencio' } },
    ],
    proxima: 'final_amargo',
  },

  final_amargo: {
    titulo: 'Praça Mauá, 2041',
    palco: { cenario: 'memorial', personagens: [P('rafael', 1, 1, 'cida'), P('cida', -1.2, 0.3, 'rafael')] },
    falas: [
      { quem: 'rafael', texto: 'Botaram uma estátua minha ali. Ficou parecida. Ficou sozinha também.' },
      { quem: 'cida', texto: 'Você salvou a cidade, meu filho. Só esqueceu de salvar quem tava do seu lado.' },
      { quem: 'cida', texto: 'Todo mundo conhece o nome dele. Pouca gente sabe o que custou. Custou tudo.' },
    ],
  },
};

// --- Falas das cenas dentro da fase (legendas no HUD, ArenaScene). Texto aprovado em 18/11. -----------------
// Cada lista toca em ordem; o tempo de cada fala sai do tamanho do texto (ArenaScene.roteiro).
export const FALAS_FASE = {
  // Santa Teresa: o Rafael acha o cachorro amarrado no casarão do Vilela e solta
  caramelo_resgate: [
    { quem: 'rafael', texto: 'Ei... calma. Calma. Quem te largou aqui, hein?' },
    { quem: 'rafael', texto: 'Pronto. Vem comigo.' },
  ],
  // Cristo: apresentação do Vilela na luta final (o "Quer ver?" puxa a fase 2, quando ele se injeta o protótipo)
  vilela_apresentacao: [
    { quem: 'vilela', texto: 'Noventa dias pra subir uma escada. A doutora Helena sempre foi lenta.' },
    { quem: 'rafael', texto: 'Ela fez a cura que você escondeu.' },
    { quem: 'vilela', texto: 'Cura? A G-7 não é doença, rapaz. É o que vem depois da gente. Quer ver?' },
  ],
  // Cristo: o Vilela de joelhos, antes do golpe final
  vilela_finalizacao: [
    { quem: 'vilela', texto: 'Sem mim, ninguém desfaz isso.' },
    { quem: 'rafael', texto: 'A Helena desfaz.' },
  ],
};

// --- Dilemas (um por fase, na base, depois de reconquistar a fase) --------------------------
// Texto aprovado. GDD 2.4 e 4.4. No dilema 3, a fonte dos técnicos (o rádio da casa) e o protótipo entraram em 18/11.
// falas: a conversa antes da pergunta. quem: quem apresenta o dilema.
// efeitos: medidores  |  recursos: o que a base ganha/perde (aplicado pela área 3).
// Nomes de recursos ('sucata', 'suprimentos') a confirmar com a área 3.
// A opção 0 é sempre do lado do Marcos e a 1 do lado da Helena: +6 para quem agrada e -3 para o outro.
const doMarcos = (opcao) => ({ ...opcao, efeitos: { marcos: 6, helena: -3 } });
const daHelena = (opcao) => ({ ...opcao, efeitos: { helena: 6, marcos: -3 } });

// Palco da base: Rafael à esquerda, olhando para quem apresenta o dilema (o primeiro da lista).
const VAGAS_BASE = [[0.8, 0.2], [2.9, 1.3], [-0.5, -1.3]];
const palcoBase = (...ids) => ({
  cenario: 'base',
  personagens: [P('rafael', -2.3, 1.3, ids[0]), ...ids.map((id, i) => P(id, ...VAGAS_BASE[i], 'rafael'))],
});

export const DILEMAS = {
  1: {
    fase: 1,
    quem: 'cida',
    titulo: 'Dia 3 – O caminhão da farmácia',
    palco: palcoBase('cida', 'marcos', 'helena'),
    falas: [
      { quem: 'cida', texto: 'Rafael, meu filho, é rápido, que a panela não espera.' },
      { quem: 'cida', texto: 'O Zeca achou um caminhão de farmácia tombado na Barata Ribeiro. Remédio, soro, curativo. Coisa de primeira.' },
      { quem: 'marcos', texto: 'E o pessoal do Leme troca a carga toda por munição e peça. Com isso o Zeca arma metade do Forte.' },
      { quem: 'helena', texto: 'Ou a gente guarda tudo. Aqui, um corte infeccionado mata antes de qualquer zumbi.' },
      { quem: 'cida', texto: 'Eu não entendo de guerra nem de micróbio. Mas os dois não dá. Decide você.' },
    ],
    pergunta: 'O que fazer com a carga da farmácia?',
    opcoes: [
      doMarcos({
        texto: 'Troca por munição. Sem defesa não tem enfermaria.',
        recursos: { sucata: 20 },
        resposta: [
          { quem: 'marcos', texto: 'Decisão de quem já viu cerco. Amanhã cedo a bancada do Zeca tá cheia.' },
          { quem: 'helena', texto: 'Tomara que ninguém precise de antibiótico antes disso.' },
        ],
      }),
      daHelena({
        texto: 'Guarda os remédios. Arma a gente arruma depois.',
        recursos: { suprimentos: 20 },
        resposta: [
          { quem: 'helena', texto: 'Obrigada. Vou montar a enfermaria no paiol velho.' },
          { quem: 'marcos', texto: 'Então reza pra eles não virem essa semana, doutora.' },
        ],
      }),
    ],
  },

  2: {
    fase: 2,
    quem: 'cida',
    titulo: 'Dia 14 – Os sobreviventes da Lapa',
    palco: palcoBase('cida', 'marcos', 'helena'),
    falas: [
      { quem: 'cida', texto: 'Tem quarenta pessoas no portão. Vieram a pé da Lapa, por baixo dos Arcos. Criança, idoso, gente machucada.' },
      { quem: 'marcos', texto: 'Quarenta bocas e nenhuma arma. E ninguém aqui sabe dizer quem foi mordido e quem só ralou o joelho.' },
      { quem: 'helena', texto: 'Eu sei. Me dá uma hora com eles na enfermaria e eu separo quem tá limpo.' },
      { quem: 'helena', texto: 'E quem não estiver... vai me ajudar a testar o soro. É horrível, mas é a única pista que eu tenho.' },
      { quem: 'cida', texto: 'A comida dá pra quem já tá aqui dentro. Com eles, aperta pra todo mundo.' },
    ],
    pergunta: 'O que fazer com os sobreviventes da Lapa?',
    opcoes: [
      doMarcos({
        texto: 'Dá água e comida pra estrada, mas eles não entram.',
        recursos: { suprimentos: -5 },
        resposta: [
          { quem: 'marcos', texto: 'É duro, mas é o certo. O Forte não aguenta quarenta a mais.' },
          { quem: 'cida', texto: 'Eu mesma vou lá entregar as marmitas. Pelo menos isso, né?' },
        ],
      }),
      daHelena({
        texto: 'Abre o portão. Ninguém fica do lado de fora.',
        recursos: { suprimentos: -15 },
        resposta: [
          { quem: 'helena', texto: 'Eu cuido da triagem. Ninguém entra sem passar por mim.' },
          { quem: 'marcos', texto: 'Então eu dobro o turno na muralha. E torço pra sua triagem não errar.' },
        ],
      }),
    ],
  },

  3: {
    fase: 3,
    quem: 'helena',
    titulo: 'Dia 29 – O nome no arquivo',
    palco: palcoBase('helena', 'marcos'),
    falas: [
      { quem: 'helena', texto: 'Rafa, eu achei. Nos papéis da casa de Santa Teresa. A G-7 foi modificada de propósito.' },
      { quem: 'helena', texto: 'A assinatura no protocolo é dele. Do próprio Vilela.' },
      { quem: 'helena', texto: 'E não era só a G-7. Ele tinha uma versão mais forte, um protótipo, guardado fora da Biovida.' },
      { quem: 'marcos', texto: 'Eu sabia. Aquele engomadinho nunca desceu no subsolo, mas assinava tudo.' },
      { quem: 'marcos', texto: 'E o rádio da casa tava ligado. Três técnicos da Biovida chamando o Vilela, presos no Largo dos Guimarães. Eles trabalhavam com ele. Hoje à noite eu trago eles.' },
      { quem: 'helena', texto: 'Com a equipe inteira? O soro tá na fase mais delicada. Uma queda de energia aqui e eu perco três semanas.' },
      { quem: 'helena', texto: 'Ninguém sai do Rio, Marcos. O Vilela não vai a lugar nenhum. A gente tem tempo. O soro não.' },
      { quem: 'marcos', texto: 'Tempo é o que ele quer que a gente ache que tem.' },
    ],
    pergunta: 'Pra onde vai a equipe esta noite?',
    opcoes: [
      doMarcos({
        texto: 'Resgate. A gente busca os técnicos hoje.',
        recursos: { suprimentos: -10 },
        resposta: [
          { quem: 'marcos', texto: 'Isso. Saímos às duas. Ninguém acende lanterna.' },
          { quem: 'helena', texto: 'Vai, então. Mas quando a luz cair aqui, lembra que foi escolha sua.' },
        ],
      }),
      daHelena({
        texto: 'A equipe fica. A pesquisa vem primeiro.',
        recursos: {},
        resposta: [
          { quem: 'helena', texto: 'Obrigada, Rafa. Eu juro que isso vai valer a pena.' },
          { quem: 'marcos', texto: 'Três pessoas lá fora esperando a gente. Espero que o seu soro saiba disso.' },
        ],
      }),
    ],
  },

  4: {
    fase: 4,
    quem: 'helena',
    titulo: 'Dia 45 – O que o Maracanã vai ser',
    palco: palcoBase('helena', 'marcos'),
    falas: [
      { quem: 'helena', texto: 'O Maracanã tem água, gerador e espaço pra quinhentas macas. É o hospital que essa cidade não tem desde o Dia 1.' },
      { quem: 'marcos', texto: 'E é a melhor posição da Zona Norte. Do anel superior eu vigio três bairros. Lá é quartel, não enfermaria.' },
      { quem: 'helena', texto: 'Quartel pra proteger quem, Marcos? Se a gente não cuidar das pessoas, vai defender cadeira vazia.' },
      { quem: 'marcos', texto: 'E se a gente não defender, a doutora vai tratar zumbi de maca.' },
      { quem: 'helena', texto: 'Rafa. Dessa vez não dá pra agradar os dois.' },
    ],
    pergunta: 'O que o Maracanã vai ser?',
    opcoes: [
      doMarcos({
        texto: 'Base de defesa. Primeiro a gente segura o território.',
        recursos: { sucata: -20 },
        resposta: [
          { quem: 'marcos', texto: 'Vou botar os holofotes no anel superior. Ninguém chega sem a gente ver.' },
          { quem: 'helena', texto: 'Então eu atendo no vestiário. De novo.' },
        ],
      }),
      daHelena({
        texto: 'Hospital. É pra isso que a gente tá lutando.',
        recursos: { suprimentos: -20 },
        resposta: [
          { quem: 'helena', texto: 'Obrigada. Até o fim da semana o gramado vira enfermaria.' },
          { quem: 'marcos', texto: 'Hospital sem muro é bufê, Rafa. Vou fazer o que der com o que sobrou.' },
        ],
      }),
    ],
  },

  5: {
    fase: 5,
    quem: 'zeca',
    titulo: 'Dia 66 – Cobre pra uma coisa só',
    palco: palcoBase('zeca', 'marcos', 'helena'),
    falas: [
      { quem: 'zeca', texto: 'Seguinte, chefe: achei cobre e diesel num depósito na Urca. Dá pra uma coisa só, e olhe lá.' },
      { quem: 'zeca', texto: 'Ou eu religo a torre do bondinho, ou eu reforço a muralha. As duas, só se o Marcão me arrumar um milagre.' },
      { quem: 'helena', texto: 'A fórmula tá pronta. Mas só serve se chegar em todo hospital do país. Sem a torre, ela morre aqui com a gente.' },
      { quem: 'marcos', texto: 'E o trecho leste da muralha tá no osso. Um explosivo derrubou metade ontem. Mais uma investida e eles entram.' },
      { quem: 'zeca', texto: 'Eu só aperto parafuso. Quem manda é você, Rafa. Sem pressão. Muita pressão, na real.' },
    ],
    pergunta: 'Onde o Zeca usa o material?',
    opcoes: [
      doMarcos({
        texto: 'Na muralha. Sem base, não sobra ninguém pra transmitir nada.',
        recursos: { sucata: -15 },
        resposta: [
          { quem: 'marcos', texto: 'Valeu. Vou botar dois turnos no trecho leste.' },
          { quem: 'helena', texto: 'Então, se precisar, eu subo lá e religo aquela torre na mão.' },
          { quem: 'zeca', texto: 'Fechou. Milagre eu não faço, mas gambiarra é comigo mesmo.' },
        ],
      }),
      daHelena({
        texto: 'Na torre. A cura tem que sair daqui.',
        recursos: { sucata: -20 },
        resposta: [
          { quem: 'helena', texto: 'Obrigada. Em três dias a gente tem sinal até em Manaus.' },
          { quem: 'marcos', texto: 'Beleza. Quando a muralha cair, eu seguro ela nas costas.' },
          { quem: 'zeca', texto: 'Fechou. Milagre eu não faço, mas gambiarra é comigo mesmo.' },
        ],
      }),
    ],
  },

  6: {
    fase: 6,
    quem: 'marcos',
    titulo: 'Dia 89 – A véspera do Cristo',
    palco: palcoBase('marcos', 'helena'),
    falas: [
      { quem: 'marcos', texto: 'É amanhã. O Vilela tá no Corcovado com o protótipo e os infectados que ele comanda.' },
      { quem: 'marcos', texto: 'O plano é simples: eu vou na frente com a equipe de choque, abro caminho na escadaria e vocês sobem atrás.' },
      { quem: 'helena', texto: 'O plano é a transmissão, Marcos. A antena fica lá em cima. Se eu não chegar nela, nada disso valeu.' },
      { quem: 'helena', texto: 'A equipe tem que ir comigo. No meu ritmo.' },
      { quem: 'marcos', texto: 'No seu ritmo a gente chega lá em cima devagar e cercado.' },
      { quem: 'marcos', texto: 'Rafa. Noventa dias. Quem vai na frente?' },
    ],
    pergunta: 'Quem lidera a subida do Corcovado?',
    opcoes: [
      doMarcos({
        texto: 'O Marcão. Ninguém conhece guerra como ele.',
        recursos: {},
        resposta: [
          { quem: 'marcos', texto: 'Pode deixar. Só não demora pra subir, que eu não sou de ferro.' },
          { quem: 'helena', texto: 'Volta inteiro, tá? Lá em cima eu não vou ter tempo de te costurar.' },
        ],
      }),
      daHelena({
        texto: 'A Helena. A cura é o objetivo, o resto é escolta.',
        recursos: {},
        resposta: [
          { quem: 'helena', texto: 'Obrigada por confiar. Eu chego naquela antena nem que seja a última coisa que eu faça.' },
          { quem: 'marcos', texto: 'Então eu fico na retaguarda. Alguém tem que segurar a escada.' },
        ],
      }),
    ],
  },
};

// --- Conversas na base (GDD 2.5) --------------------------------------------------------------
// Texto aprovado. Uma do Marcos e uma da Helena em cada visita à base (a mesma do dilema).
// Não mexem nos medidores: mostram em que pé eles estão. alto e baixo são as duas versões do tom,
// escolhidas na hora em que a conversa toca por story.tom(quem, fase). Na fase 6 o tom bate com o final,
// então a conversa da fase 6 deve tocar depois do dilema 6.
// As falas não citam o que foi escolhido no dilema: a conversa pode tocar antes ou depois dele.
const conversa = (quem, alto, baixo) => ({ palco: palcoBase(quem), alto, baixo });

export const CONVERSAS = {
  1: {
    marcos: conversa('marcos', [
      { quem: 'marcos', texto: 'Ô, moleque. Senta aí um minuto. Coisa rara nesse Forte: ninguém atirando.' },
      { quem: 'marcos', texto: 'Não te agradeci direito. Na garagem, na hora da van, aquele que pulou em mim... se a tua flecha erra, eu não tava aqui.' },
      { quem: 'rafael', texto: 'Eu não errei.' },
      { quem: 'marcos', texto: 'Por isso mesmo. Te devo uma. E eu pago minhas dívidas, nem que seja de um em um zumbi.' },
    ], [
      { quem: 'marcos', texto: 'Muralha norte remendada, duas sentinelas por turno, munição contada. Mais alguma ordem?' },
      { quem: 'rafael', texto: 'Marcão, não precisa falar assim comigo.' },
      { quem: 'marcos', texto: 'Precisa sim. Na Biovida ninguém levava nada a sério, e olha no que deu.' },
      { quem: 'marcos', texto: 'Eu faço a minha parte, Rafa. Espero que você faça a sua.' },
    ]),
    helena: conversa('helena', [
      { quem: 'helena', texto: 'Olha o que o Zeca me arrumou: um microscópio de escola. Tem até adesivo de dinossauro.' },
      { quem: 'helena', texto: 'É ridículo e é a melhor coisa que me aconteceu essa semana. Tirando você, claro.' },
      { quem: 'rafael', texto: 'Claro.' },
      { quem: 'helena', texto: 'Ei. Eu vi você olhando o mar ontem. Não foi culpa sua, Rafa. Fala isso em voz alta um dia, nem que seja pra mim.' },
    ], [
      { quem: 'helena', texto: 'Agora não, Rafael. Tô contando amostra.' },
      { quem: 'rafael', texto: 'Você comeu alguma coisa hoje?' },
      { quem: 'helena', texto: 'A Dona Cida já perguntou. O Zeca também. Pelo jeito todo mundo aqui se preocupa comigo.' },
      { quem: 'helena', texto: 'Desculpa. É que eu tô sozinha nisso. A cura não vai sair de discurso.' },
    ]),
  },

  2: {
    marcos: conversa('marcos', [
      { quem: 'marcos', texto: 'Viu o Mestre-Sala? Três metros de fantasia e nenhum ritmo. Pior desfile que eu já vi.' },
      { quem: 'rafael', texto: 'Você chorou quando ele caiu.' },
      { quem: 'marcos', texto: 'Era confete no olho, moleque. Respeita.' },
      { quem: 'marcos', texto: 'Falando sério: os Arcos tão limpos. Pela primeira vez a gente tem caminho seguro até o Centro. Bom trabalho.' },
    ], [
      { quem: 'marcos', texto: 'Os Arcos tão limpos. Perdi dois homens no corredor da Mem de Sá.' },
      { quem: 'marcos', texto: 'Eu pedi cobertura no flanco esquerdo. Não veio.' },
      { quem: 'rafael', texto: 'Eu tava segurando os foliões do outro lado.' },
      { quem: 'marcos', texto: 'Eu sei onde você tava. Só tô dizendo onde você não tava.' },
    ]),
    helena: conversa('helena', [
      { quem: 'helena', texto: 'Rafa, vem cá, rápido! Olha essa lâmina.' },
      { quem: 'helena', texto: 'Sangue de infectado com o soro. As células pararam de se multiplicar por vinte minutos. Vinte minutos!' },
      { quem: 'rafael', texto: 'Isso é bom?' },
      { quem: 'helena', texto: 'É ridiculamente pouco e é a melhor notícia desde o Dia 1. Me beija antes que eu volte a ser pessimista.' },
    ], [
      { quem: 'helena', texto: 'O soro segurou a infecção por vinte minutos. Eu ia te contar ontem, mas você tava no muro com o Marcos.' },
      { quem: 'rafael', texto: 'Vinte minutos é bom, não é?' },
      { quem: 'helena', texto: 'É um começo. Que eu comemorei sozinha, com uma lâmina e um microscópio de escola.' },
      { quem: 'helena', texto: 'Tudo bem. Vai lá. Eles precisam de você na muralha.' },
    ]),
  },

  3: {
    marcos: conversa('marcos', [
      { quem: 'marcos', texto: 'Eu sei que a doutora acha que eu quero vingança.' },
      { quem: 'marcos', texto: 'E quero. Mas não é só isso. Tinha vinte e três pessoas no meu turno na Biovida. Eu sei o nome de todas.' },
      { quem: 'rafael', texto: 'A gente vai pegar ele, Marcão.' },
      { quem: 'marcos', texto: 'Eu sei que vai. Por isso eu ainda tô aqui, e não caçando ele sozinho por aí.' },
    ], [
      { quem: 'marcos', texto: 'A gente sabe quem fez. E cada dia que passa é mais um dia pra ele.' },
      { quem: 'marcos', texto: 'Toda vez que eu falo em ir atrás dele, você olha pra Helena antes de responder.' },
      { quem: 'rafael', texto: 'Eu olho pra todo mundo, Marcão.' },
      { quem: 'marcos', texto: 'Eu vim por você, Rafa. Tô começando a esquecer o porquê.' },
    ]),
    helena: conversa('helena', [
      { quem: 'helena', texto: 'Eu trabalhei quatro anos pra ele. Ele me deu parabéns no meu aniversário. Comprou bolo.' },
      { quem: 'helena', texto: 'E esse tempo todo ele vendia o que eu pesquisava pra fazer isso com a cidade.' },
      { quem: 'rafael', texto: 'Você não tinha como saber.' },
      { quem: 'helena', texto: 'Eu sei. Mas eu vou saber como desfazer. Isso eu juro. Fica comigo até lá?' },
      { quem: 'rafael', texto: 'Até o fim.' },
    ], [
      { quem: 'helena', texto: 'O Marcos quer sair caçando o Vilela pela cidade. E você tá deixando ele te convencer.' },
      { quem: 'rafael', texto: 'Ele perdeu gente, Helena.' },
      { quem: 'helena', texto: 'Todo mundo perdeu, Rafael. Eu perdi quatro anos de trabalho e o homem que eu achava que era meu mentor.' },
      { quem: 'helena', texto: 'Mas tudo bem. Aqui quem grita mais leva. Eu nunca fui de gritar.' },
    ]),
  },

  4: {
    marcos: conversa('marcos', [
      { quem: 'marcos', texto: 'A última vez que eu entrei no Maracanã foi com meu pai, num Fla-Flu. Ele xingou o juiz do primeiro ao último minuto.' },
      { quem: 'marcos', texto: 'Hoje eu entrei de fuzil e saí carregando gente. Não era assim que eu queria voltar.' },
      { quem: 'rafael', texto: 'E o seu pai?' },
      { quem: 'marcos', texto: 'Tá em Campo Grande. Ou tava. Prefiro achar que tá xingando algum juiz por aí.' },
    ], [
      { quem: 'marcos', texto: 'Teve gente que não saiu do Maracanã hoje. Gente que eu prometi que ia proteger.' },
      { quem: 'marcos', texto: 'Eu pedi mais homens na arquibancada norte. Três vezes.' },
      { quem: 'rafael', texto: 'Não dava pra cobrir tudo.' },
      { quem: 'marcos', texto: 'Dava, Rafa. Só não era prioridade. Fica tranquilo, eu sei qual é o meu lugar.' },
    ]),
    helena: conversa('helena', [
      { quem: 'helena', texto: 'Hoje uma menina me perguntou se zumbi sente dor. Eu disse que não sei.' },
      { quem: 'helena', texto: 'Ela falou: então você também não sabe tudo. E foi embora rindo. Primeira risada que eu escuto em semanas.' },
      { quem: 'rafael', texto: 'Você também não ri faz tempo.' },
      { quem: 'helena', texto: 'Então me faz rir. Conta de novo como você caiu da arquibancada fugindo do Capitão da Torcida.' },
    ], [
      { quem: 'helena', texto: 'Você viu quantos a gente perdeu hoje? Eu vi. Um por um, na maca.' },
      { quem: 'rafael', texto: 'Helena...' },
      { quem: 'helena', texto: 'Não precisa. Eu sei que você fez o que dava. Só que o que dava nunca chega.' },
      { quem: 'helena', texto: 'Vai dormir, Rafael. Eu ainda tenho trabalho.' },
    ]),
  },

  5: {
    marcos: conversa('marcos', [
      { quem: 'marcos', texto: 'Bondinho do Pão de Açúcar com zumbi explodindo do lado. Se o moleque de dez anos que eu fui visse isso, ia achar o máximo.' },
      { quem: 'marcos', texto: 'Você me cobriu bem lá em cima. Nem olhei pra trás. Sabia que você tava lá.' },
      { quem: 'rafael', texto: 'Sempre vou estar.' },
      { quem: 'marcos', texto: 'Não promete isso. Promete só que, se der ruim no Cristo, você não volta pra me buscar.' },
    ], [
      { quem: 'marcos', texto: 'Lá em cima eu olhei pra trás três vezes pra ver se você ainda tava me cobrindo.' },
      { quem: 'marcos', texto: 'Em guerra, se você precisa olhar pra trás, já tá morto.' },
      { quem: 'rafael', texto: 'Eu tava lá, Marcão.' },
      { quem: 'marcos', texto: 'Tava. Mas eu não tinha certeza. E isso, no Cristo, vai custar caro.' },
    ]),
    helena: conversa('helena', [
      { quem: 'helena', texto: 'A fórmula tá pronta, Rafa. Pronta mesmo. Testei três vezes e fiquei com medo de testar a quarta.' },
      { quem: 'helena', texto: 'Sabe o que eu vou fazer quando isso acabar? Dormir doze horas. Depois abrir uma padaria. Sem micróbio, só fermento.' },
      { quem: 'rafael', texto: 'Fermento é micróbio.' },
      { quem: 'helena', texto: 'Olha só, você prestou atenção em mim esses anos todos. Que lindo. Cala a boca.' },
    ], [
      { quem: 'helena', texto: 'A fórmula tá pronta.' },
      { quem: 'rafael', texto: 'Isso é incrível, Helena.' },
      { quem: 'helena', texto: 'É. Eu achei que ia sentir alguma coisa quando terminasse. Não senti nada.' },
      { quem: 'helena', texto: 'Acho que eu gastei tudo o que eu tinha pra sentir nesses sessenta dias.' },
    ]),
  },

  6: {
    marcos: conversa('marcos', [
      { quem: 'marcos', texto: 'Última noite. Trouxe uma cerveja que eu tava guardando desde o Dia 1. Quente, mas é cerveja.' },
      { quem: 'marcos', texto: 'Amanhã, se eu falar pra você subir, você sobe. Sem discussão.' },
      { quem: 'rafael', texto: 'Só se você subir junto.' },
      { quem: 'marcos', texto: 'Combinado, moleque. A gente desce os três. Depois você me paga uma gelada.' },
    ], [
      { quem: 'marcos', texto: 'Amanhã eu faço o meu trabalho. Você faz o seu.' },
      { quem: 'rafael', texto: 'Marcão, depois de tudo...' },
      { quem: 'marcos', texto: 'Depois de tudo, Rafa, eu ainda tô aqui. Isso tem que bastar.' },
      { quem: 'marcos', texto: 'Vai dormir. Eu fico de guarda. Como sempre.' },
    ]),
    helena: conversa('helena', [
      { quem: 'helena', texto: 'Não consigo dormir. Fica aqui comigo um pouco.' },
      { quem: 'helena', texto: 'Lembra do pendrive? Você ainda carrega ele no bolso. Eu vi.' },
      { quem: 'rafael', texto: 'Você mandou eu não largar.' },
      { quem: 'helena', texto: 'Mandei. Amanhã, quando tudo acabar, você me devolve. Aí eu sei que deu certo.' },
    ], [
      { quem: 'helena', texto: 'Amanhã eu subo até a antena. Com ou sem escolta.' },
      { quem: 'rafael', texto: 'Eu vou com você.' },
      { quem: 'helena', texto: 'Vai? No Dia 1 você também disse que ninguém ia morrer.' },
      { quem: 'helena', texto: 'Morreu muita gente, Rafael. Eu só espero não ser a próxima.' },
    ]),
  },
};

// --- Finais (GDD, seção 3) ---------------------------------------------------------------------
// cena: a primeira cena do final (o Corcovado), que segue sozinha para o memorial pelo "proxima".
export const FINAIS = {
  verdadeiro: { cena: 'final_verdadeiro_cristo', requer: { marcos: 'alto', helena: 'alto' } },
  marcos_morre: { cena: 'final_marcos_morre_cristo', requer: { marcos: 'baixo', helena: 'alto' } },
  helena_morre: { cena: 'final_helena_morre_cristo', requer: { marcos: 'alto', helena: 'baixo' } },
  amargo: { cena: 'final_amargo_cristo', requer: { marcos: 'baixo', helena: 'baixo' } },
};
