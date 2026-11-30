// Tipos de zumbi e chefes. Para criar um novo, basta adicionar uma entrada aqui e usar o nome nas ondas
// (data/phases.js). O visual extra de cada tipo fica em entities/visuaisZumbi.js e o jeito de lutar em
// entities/comportamentos.js (o campo "comportamento" escolhe qual).
//   windup: segundos com os braços erguidos antes do golpe (o aviso para o jogador fugir ou derrubar antes)
//   visao: metros que ele enxerga  |  grito: raio em que ele chama os vizinhos quando te vê
//   blindagem: multiplicador do dano fora da cabeça (0,5 = metade)  |  chefe: barra de vida e apresentação grande
//   agarra: chance de o golpe virar um agarrão (o Rafael fica preso e aperta E para se soltar: systems/Pressao.js)
export const ZOMBIES = {
  // Fase 1 – Copacabana: turista infectado
  caminhante: {
    nome: 'Caminhante',
    hp: 60, speed: 3.1, damage: 14, attackInterval: 1.1, windup: 0.45, agarra: 0.4,
    visao: 16, grito: 9, reach: 1.5, radius: 0.5, score: 10, scale: 1,
    apresentacao: 'Turista que não voltou da praia. Lento e distraído, mas nunca anda sozinho: quando um te vê, grita e o resto vem.',
    visual: 'turista',
    look: { skin: 0x8fa391, shirt: 0xff6f91, pants: 0x2a9d8f, shoes: 0xd9c9a3, hair: 0x3b2f2f, eyes: 0xaa0000 },
  },
  // Fase 2 – Lapa: folião do último bloco
  foliao: {
    nome: 'Folião',
    hp: 42, speed: 4.7, damage: 10, attackInterval: 0.75, windup: 0.3, agarra: 0.22,
    visao: 18, grito: 15, reach: 1.4, radius: 0.45, score: 12, scale: 0.95,
    visual: 'foliao',
    apresentacao: 'Saiu no bloco e nunca mais parou. Fraco, mas rápido e em bando: um grito e a rua inteira corre atrás de você.',
    look: { skin: 0x9aa58f, shirt: 0xd03a8a, pants: 0x2a2a6a, shoes: 0x1a1a1a, hair: 0x1a1210, eyes: 0xaa0000 },
  },
  // Fase 3 – Santa Teresa: cuspidor
  cuspidor: {
    nome: 'Cuspidor',
    hp: 70, speed: 2.6, damage: 12, attackInterval: 1.2, windup: 0.5,
    visao: 22, grito: 9, reach: 1.5, radius: 0.5, score: 16, scale: 1,
    visual: 'cuspidor', comportamento: 'cuspir',
    cuspe: { alcance: [4.5, 17], preparo: 0.75, intervalo: 3.4, dano: 13, velocidade: 15, poca: { raio: 1.4, dps: 9, duracao: 3.5 } },
    apresentacao: 'O pescoço inchou de ácido. Ele não corre até você: para, enche a garganta e cospe de longe. Quando a boca acender verde, saia do lugar.',
    look: { skin: 0x8a9a6a, shirt: 0x5a6a7a, pants: 0x3a3a2a, shoes: 0x2a2018, hair: 0x2a2a1a, eyes: 0x9aff3a },
  },
  // Fase 4 – Maracanã: torcedor bruto
  torcedor: {
    nome: 'Torcedor Bruto',
    hp: 240, speed: 2.3, damage: 24, attackInterval: 1.3, windup: 0.6,
    visao: 18, grito: 10, reach: 1.9, radius: 0.68, score: 30, scale: 1.3, blindagem: 0.5,
    visual: 'torcedor', comportamento: 'investida',
    investida: { alcance: [4, 13], preparo: 0.9, velocidade: 12, duracao: 1.1, dano: 30, intervalo: 5.5, empurrao: 9 },
    apresentacao: 'Grande, lento e coberto de tampa de bueiro. Tiro no corpo quase não entra: mire na cabeça. Quando ele bater o pé, vai correr em linha reta. Saia da frente e deixe ele bater na parede.',
    look: { skin: 0x8a9a88, shirt: 0x8a1a1a, pants: 0x1a1a1a, shoes: 0x1a1a1a, hair: 0x1a1210, eyes: 0xaa0000 },
  },
  // Fase 5 – Pão de Açúcar: explosivo
  explosivo: {
    nome: 'Explosivo',
    hp: 38, speed: 4.3, damage: 0, attackInterval: 1, windup: 0.4,
    visao: 18, grito: 9, reach: 1.4, radius: 0.55, score: 18, scale: 1.05,
    visual: 'explosivo', comportamento: 'explodir',
    explosao: { gatilho: 2.6, pavio: 0.95, raio: 3.8, dano: 46 },
    apresentacao: 'O corpo virou uma bolsa de gás. Corre até você e estoura. Derrube de longe, de preferência no meio dos outros.',
    look: { skin: 0xa8906a, shirt: 0x6a5a3a, pants: 0x3a2a1a, shoes: 0x1a1a1a, hair: 0x2a1a10, eyes: 0xff8a20 },
  },
  // Fase 6 – Cristo Redentor: alfa
  alfa: {
    nome: 'Alfa',
    hp: 200, speed: 4.4, damage: 24, attackInterval: 0.9, windup: 0.38,
    visao: 26, grito: 16, reach: 1.7, radius: 0.55, score: 40, scale: 1.15,
    visual: 'alfa', comportamento: 'invocar',
    invocar: { intervalo: 9, quantos: 2, maximo: 4, tipos: ['caminhante', 'foliao'], grito: 1 },
    apresentacao: 'Os cristais nas costas mandam nos outros. Rápido e forte, e quando grita, a horda aparece. Derrube antes do segundo grito.',
    look: { skin: 0x6a6a7a, shirt: 0x2a2a30, pants: 0x1a1a20, shoes: 0x111111, hair: 0x111111, eyes: 0xff2020 },
  },

  // --- mini-chefes --------------------------------------------------------------------------
  matriarca: {
    nome: 'A Matriarca', chefe: true, titulo: 'Mini-chefe de Santa Teresa',
    hp: 520, speed: 2.2, damage: 20, attackInterval: 1.2, windup: 0.6,
    visao: 40, grito: 20, reach: 1.9, radius: 0.75, score: 120, scale: 1.45,
    visual: 'cuspidor', comportamento: 'cuspir',
    cuspe: { alcance: [3, 22], preparo: 0.9, intervalo: 2.6, dano: 16, velocidade: 15, leque: 3, poca: { raio: 1.8, dps: 11, duracao: 4.5 } },
    apresentacao: 'A dona do casarão. O ácido dela sai em leque: três jatos de uma vez. Não fique parado, e não lute dentro da poça.',
    look: { skin: 0x7a8a5a, shirt: 0x6a3a5a, pants: 0x2a2a2a, shoes: 0x2a2018, hair: 0x9a9a9a, eyes: 0x9aff3a },
  },
  inchado: {
    nome: 'O Inchado', chefe: true, titulo: 'Mini-chefe do Pão de Açúcar',
    hp: 600, speed: 2.4, damage: 0, attackInterval: 1, windup: 0.4,
    visao: 40, grito: 20, reach: 1.6, radius: 0.9, score: 140, scale: 1.7,
    visual: 'explosivo', comportamento: 'explodir',
    explosao: { gatilho: 3.2, pavio: 1.4, raio: 6.5, dano: 70, filhotes: 3 },
    apresentacao: 'Era funcionário do bondinho. Agora carrega gás para derrubar o morro. Quando estoura, solta outros menores. Mantenha distância.',
    look: { skin: 0xa8906a, shirt: 0xb02a20, pants: 0x2a2a3a, shoes: 0x1a1a1a, hair: 0x2a1a10, eyes: 0xff8a20 },
  },

  // --- chefes -------------------------------------------------------------------------------
  // Fase 2 – Lapa
  mestreSala: {
    nome: 'Mestre-Sala', chefe: true, titulo: 'Chefe da Lapa',
    hp: 1500, speed: 3.4, damage: 24, attackInterval: 1, windup: 0.55,
    visao: 60, grito: 30, reach: 2.2, radius: 0.7, score: 400, scale: 1.35,
    visual: 'mestreSala', comportamento: 'mestreSala',
    giro: { preparo: 0.7, duracao: 1.3, velocidade: 10, dano: 22, intervalo: 4 },
    arco: { preparo: 0.6, raio: 3.6, angulo: 1.25, dano: 30, empurrao: 8 },
    bloco: { limites: [0.66, 0.33], quantos: 5, tipos: ['foliao'] },
    apresentacao: 'Ainda dança. Gira pelo salão com o bastão e varre tudo em volta. Quando ele girar, pule para o lado. Quando cair a vida, ele chama o bloco.',
    look: { skin: 0x9aa094, shirt: 0xf0ece0, pants: 0xf0ece0, shoes: 0xe8e4d8, hair: 0x1a1210, eyes: 0xff2020, jaqueta: true, fecho: 'botoes' },
  },
  // Fase 4 – Maracanã
  capitao: {
    nome: 'Capitão da Torcida', chefe: true, titulo: 'Chefe do Maracanã',
    hp: 2800, speed: 2.5, damage: 32, attackInterval: 1.4, windup: 0.7,
    visao: 60, grito: 30, reach: 2.8, radius: 1.05, score: 600, scale: 2.05, blindagem: 0.55,
    visual: 'capitao', comportamento: 'capitao',
    investida: { alcance: [7, 26], preparo: 1.1, velocidade: 14, duracao: 1.4, dano: 38, intervalo: 6, empurrao: 14 },
    onda: { preparo: 1.1, raio: 13, velocidade: 11, dano: 28, intervalo: 4.5 },
    bloco: { limites: [0.6, 0.3], quantos: 3, tipos: ['torcedor', 'foliao', 'foliao'] },
    apresentacao: 'Comandava a arquibancada e ainda comanda. Quando ele bater no chão, vem uma onda: pule por cima. Corpo blindado, cabeça não.',
    look: { skin: 0x8a9a88, shirt: 0x1a1a1a, pants: 0x1a1a1a, shoes: 0x111111, hair: 0x111111, eyes: 0xff2020 },
  },
  // Fase 6 – Corcovado: três fases de luta
  vilela: {
    nome: 'Dr. Augusto Vilela', chefe: true, titulo: 'Diretor da Biovida', finalizavel: true,   // cai e espera o golpe final (Missao)
    hp: 3600, speed: 3.2, damage: 22, attackInterval: 1, windup: 0.5,
    visao: 60, grito: 40, reach: 2, radius: 0.6, score: 1000, scale: 1,
    visual: 'vilela', comportamento: 'vilela',
    fases: [
      { ate: 0.66, nome: 'Dr. Augusto Vilela', rotulo: 'Fase 1 de 3', escala: 1 },
      { ate: 0.33, nome: 'Paciente Zero', rotulo: 'Fase 2 de 3', escala: 1.7, texto: 'Ele se injetou o protótipo. Agora ataca de perto, avança rápido e bate no chão.' },
      { ate: 0, nome: 'Paciente Zero Alfa', rotulo: 'Fase 3 de 3', escala: 2.15, texto: 'Os cristais tomaram tudo. Fique de olho no chão: onde ficar vermelho, o cristal vai sair.' },
    ],
    cuspe: { alcance: [3, 26], preparo: 0.55, intervalo: 2.4, dano: 15, velocidade: 17, leque: 3, cor: 0xff3040, poca: { raio: 1.5, dps: 10, duracao: 3.5 } },
    investida: { alcance: [3.5, 14], preparo: 0.5, velocidade: 15, duracao: 0.6, dano: 28, intervalo: 3.2, empurrao: 10 },
    onda: { preparo: 0.9, raio: 12, velocidade: 12, dano: 26, intervalo: 6.5 },
    espinhos: { atraso: 0.95, raio: 1.7, dano: 30, intervalo: 4, quantos: 4 },
    bloco: { intervalo: 13, quantos: 3, tipos: ['caminhante', 'foliao', 'alfa'] },
    apresentacao: 'Vendeu a cepa, escondeu o vazamento e fugiu para cá com a última amostra. Ele ainda acha que pode controlar isso.',
    // o mesmo Vilela das cutscenes (LOOKS.vilela em scenes/palcos.js): terno escuro, cabelo grisalho
    look: { skin: 0xe0b48c, shirt: 0x1f2937, pants: 0x111827, shoes: 0x1a1a1a, hair: 0x9ca3af, eyes: 0x111111, jaqueta: true, zumbi: false, armsForward: false, fecho: 'botoes', calcado: 'social' },
  },
};
