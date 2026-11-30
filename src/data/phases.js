// Fases da campanha. peso = % da cidade que a fase vale; tempoPar = tempo ideal em segundos.
// waves: os grupos de zumbis da fase, cada um { tipoDeZumbi: quantidade }. Não há mais ondas em sequência: uma parte
// de cada grupo começa no mapa e os ninhos soltam hordas (WaveSystem, Missao). Os mapas têm 96 m de lado (half 48): o centro é feito à
// mão e o resto são quarteirões gerados no estilo do lugar (world/bairro.js).
// Cada fase tem o seu mapa (arena.cenario, em world/mapas/) e apresenta um tipo novo de zumbi; os tipos de antes
// continuam aparecendo. Chefes nas fases 2 e 4, mini-chefes nas fases 3 e 5 e o Vilela como chefe final da fase 6
// (chefeFinal: aparece depois do objetivo; Missao._chefeFinal).
//   resgate: { x, z } onde o Caramelo está amarrado (fase 3)  |  sacrificioCaramelo: a fase em que ele morre
//   briefing: o porquê da missão na história, no painel do mapa do Rio (texto aprovado em 18/11): por que aquele
//   bairro, o que se espera achar lá e a pista que leva ao Vilela
export const PHASES = [
  {
    id: 1, nome: 'Copacabana', peso: 10, tempoPar: 150, arena: { half: 48, cenario: 'copacabana' },
    briefing: 'O Forte não aguenta uma semana cercado. Antes de pensar em cura, a vizinhança: limpar Copacabana em volta da base e trazer o que der de comida e remédio. E uma pergunta que a Helena não larga: ninguém da diretoria da Biovida apareceu em abrigo nenhum desde o Dia 1.',
    waves: [{ caminhante: 10 }, { caminhante: 15 }, { caminhante: 20 }],
  },
  {
    id: 2, nome: 'Lapa', peso: 15, tempoPar: 190, arena: { half: 48, cenario: 'lapa' },
    briefing: 'A Helena precisa saber o que mudaram na G-7, e o protocolo completo ficava com a diretoria. O Marcos fazia a escolta do diretor, o Dr. Augusto Vilela, e sabe onde ele mora: num casarão em Santa Teresa, onde ele guardava cópia de tudo. O caminho sobe pelos Arcos da Lapa, e a Lapa está tomada.',
    waves: [{ caminhante: 8, foliao: 5 }, { caminhante: 8, foliao: 10 }, { caminhante: 5, foliao: 12, mestreSala: 1 }],
  },
  {
    id: 3, nome: 'Santa Teresa', peso: 15, tempoPar: 200, arena: { half: 48, cenario: 'santaTeresa' },
    briefing: 'A casa do Vilela fica no alto do morro: casarão amarelo, portão de ferro. Ninguém sabe se ele ainda está lá. A missão é entrar no bairro e trazer todo papel com o nome da Biovida: protocolo, caderno, recibo.',
    resgate: { x: -15, z: -12.6 },   // dentro do casarão amarelo
    waves: [{ caminhante: 8, foliao: 5, cuspidor: 3 }, { caminhante: 8, foliao: 7, cuspidor: 5 }, { caminhante: 5, foliao: 8, cuspidor: 7, matriarca: 1 }],
  },
  {
    id: 4, nome: 'Maracanã', peso: 20, tempoPar: 240, arena: { half: 48, cenario: 'maracana' },
    briefing: 'Nos papéis de Santa Teresa tinha uma ordem assinada pelo Vilela na semana do vazamento: geradores, diesel e freezers da Biovida mandados para o Maracanã. Ele se preparou antes. Se o que ele leva precisa ficar no frio, a escolta dele passou por lá. E o estádio tem água e gerador, coisa que a cidade não tem desde o Dia 1.',
    // gramado aberto: todo mundo enxerga o Rafael de longe, então menos gente no mapa, 3 ninhos e hordas menores
    ninhos: 3, horda: 4,
    waves: [
      { caminhante: 5, foliao: 3, cuspidor: 2, torcedor: 1 }, { caminhante: 4, foliao: 4, cuspidor: 2, torcedor: 2 },
      { caminhante: 3, foliao: 4, cuspidor: 3, torcedor: 2 }, { caminhante: 3, foliao: 3, torcedor: 1, capitao: 1 },
    ],
  },
  {
    id: 5, nome: 'Pão de Açúcar', peso: 20, tempoPar: 260, arena: { half: 48, cenario: 'paoDeAcucar' },
    briefing: 'No Maracanã ficou o rastro: os geradores da Biovida subiram para o Corcovado. O Vilela está lá em cima, colado na antena do Cristo, a única que alcança o país inteiro. A fórmula da Helena está quase pronta, mas o sinal da antena só atravessa a Baía com a torre do bondinho repetindo. Tomar o Pão de Açúcar liga a cidade ao resto do Brasil, e de lá de cima dá para ver o Corcovado.',
    sacrificioCaramelo: true,
    waves: [{ caminhante: 7, foliao: 7, explosivo: 4 }, { foliao: 5, cuspidor: 5, torcedor: 3, explosivo: 7 }, { foliao: 8, cuspidor: 5, torcedor: 4, explosivo: 7, inchado: 1 }],
  },
  {
    id: 6, nome: 'Cristo Redentor', peso: 20, tempoPar: 290, arena: { half: 48, cenario: 'corcovado' },
    briefing: 'O Vilela está no alto do Corcovado com o protótipo e os infectados que ele comanda. A antena do Cristo é o único jeito de mandar a fórmula para os hospitais. Subir, tomar a antena e acabar com isso.',
    waves: [
      { foliao: 8, cuspidor: 5, explosivo: 4, alfa: 3 }, { foliao: 8, torcedor: 4, explosivo: 5, alfa: 4 },
      { foliao: 8, cuspidor: 5, torcedor: 3, explosivo: 5, alfa: 4 }, { foliao: 5 },
    ],
    // o Vilela só aparece depois do objetivo cumprido (Missao: luta final e finalização)
    chefeFinal: 'vilela',
  },
];
