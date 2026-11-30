// Estações da base (Forte de Copacabana): cada uma com o seu responsável, três níveis de melhoria e o efeito.
// Comprar um nível paga os recursos, chama story.registrar(evento) (sobe o nível e mexe nos medidores)
// e muda o jogo: armas novas (OBTENCAO em armas.js), vida, defesa e cura entre as ondas.
// pos: onde o responsável fica no palco da base; o jogador chega perto e aperta E.
export const ESTACOES = {
  bancada: {
    nome: 'Bancada do Zeca', responsavel: 'zeca', evento: 'melhoria_armas', pos: [3.3, -5.7], olha: [3.3, -7],
    niveis: [
      { custo: { sucata: 30 }, texto: 'Serrar os canos de uma escopeta velha', efeito: 'Libera a escopeta de cano serrado' },
      { custo: { sucata: 60 }, texto: 'Montar uma submetralhadora de garagem', efeito: 'Libera a submetralhadora' },
      { custo: { sucata: 100 }, texto: 'Recuperar um fuzil da polícia', efeito: 'Libera o fuzil velho' },
    ],
  },
  enfermaria: {
    nome: 'Enfermaria da Helena', responsavel: 'helena', evento: 'melhoria_enfermaria', pos: [7.2, -3.3], olha: [8.6, -4.2],
    niveis: [
      { custo: { suprimentos: 25 }, texto: 'Macas e soro', efeito: '+15 de vida máxima' },
      { custo: { suprimentos: 50 }, texto: 'Sala de triagem', efeito: '+15 de vida máxima' },
      { custo: { suprimentos: 80 }, texto: 'Laboratório do soro', efeito: '+15 de vida máxima' },
    ],
  },
  muralha: {
    nome: 'Comando do Marcos', responsavel: 'marcos', evento: 'melhoria_muralha', pos: [-6.6, -3.3], olha: [-8, -4.4],
    niveis: [
      { custo: { sucata: 25 }, texto: 'Mais sacos de areia na muralha', efeito: '5% menos dano recebido' },
      { custo: { sucata: 50 }, texto: 'Treino de tiro com os civis', efeito: '5% menos dano recebido' },
      { custo: { sucata: 80 }, texto: 'Coletes de placa para a equipe', efeito: '5% menos dano recebido' },
    ],
  },
  cozinha: {
    nome: 'Cozinha da Dona Cida', responsavel: 'cida', evento: 'melhoria_cozinha', pos: [-2.4, -2.2], olha: [0, -3.6],
    niveis: [
      { custo: { suprimentos: 20 }, texto: 'Marmita para levar na missão', efeito: 'Recupera 10 de vida a cada ninho destruído e libera o facão' },
      { custo: { suprimentos: 40 }, texto: 'Fogão a lenha de verdade', efeito: 'Recupera 20 de vida a cada ninho destruído' },
      { custo: { suprimentos: 70 }, texto: 'Horta no pátio do Forte', efeito: 'Recupera 30 de vida a cada ninho destruído' },
    ],
  },
};

// Efeito dos níveis no Rafael (a ArenaScene aplica no começo da fase).
export function bonusDaBase(estacoes) {
  return {
    vidaMaxima: 100 + 15 * (estacoes.enfermaria ?? 0),
    danoRecebido: Math.pow(0.95, estacoes.muralha ?? 0),
    curaPorOnda: 10 * (estacoes.cozinha ?? 0),
  };
}

// Recompensa da fase vencida: sucata pelos abates, suprimentos pelas estrelas.
export const recompensa = ({ abates, estrelas }) => ({ sucata: abates * 3, suprimentos: estrelas * 12 });
