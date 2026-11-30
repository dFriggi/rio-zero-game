// Armas (GDD 4.1). Cada uma tem um papel no combate; todas são improvisadas ou gastas, do Rio em colapso.
// Besta e pistola vêm desde a fase 1; as outras saem da bancada do Zeca na base (?armas=todas libera para teste).
// Valores pensados para o combate ser tenso: pente curto, recarga que deixa você exposto, cabeça vale mais.
//   tipo: 'projetil' (voa e cai), 'hitscan' (acerta na hora) ou 'corpo' (golpe de perto)
//   dano: por tiro (por chumbo, na escopeta)  |  cabeca: multiplicador do tiro na cabeça
//   intervalo: segundos entre tiros  |  pente: tiros por carregador  |  recarga: segundos
//   dispersao: [quadril, mirando] em radianos  |  recuo: chute da câmera por tiro  |  fovMira: lente ao mirar
//   ruido: metros em que os zumbis escutam o tiro (besta e facão são quase silenciosos)
//   luneta: mirando, mostra a visão pela luneta  |  alcance: metros (no facão, o tamanho do golpe)
// Munição é infinita (o mapa tem zumbi demais para contar bala): o que pesa é o pente curto e a recarga.
export const ARMAS = {
  besta: {
    nome: 'Besta improvisada', tipo: 'projetil', dano: 70, cabeca: 2, intervalo: 0.3, pente: 1, recarga: 1.05,
    velocidade: 78, gravidade: 3, dispersao: [0.006, 0], recuo: 0.045, fovMira: 46, automatica: false, empurrao: 3, ruido: 7,
  },
  pistola: {
    nome: 'Pistola 9 mm', tipo: 'hitscan', dano: 24, cabeca: 2, intervalo: 0.15, pente: 12, recarga: 1.3,
    alcance: 70, dispersao: [0.018, 0.003], recuo: 0.028, fovMira: 60, automatica: false, empurrao: 1.4, ruido: 26,
  },
  revolver: {
    nome: 'Revólver .38', tipo: 'hitscan', dano: 55, cabeca: 2.5, intervalo: 0.55, pente: 6, recarga: 2.1,
    alcance: 80, dispersao: [0.02, 0.002], recuo: 0.075, fovMira: 58, automatica: false, empurrao: 2.4, ruido: 30,
  },
  submetralhadora: {
    nome: 'Submetralhadora de garagem', tipo: 'hitscan', dano: 13, cabeca: 1.6, intervalo: 0.075, pente: 25, recarga: 1.8,
    alcance: 45, dispersao: [0.035, 0.016], recuo: 0.012, fovMira: 64, automatica: true, empurrao: 0.6, ruido: 30,
  },
  escopeta: {
    nome: 'Escopeta de cano serrado', tipo: 'hitscan', dano: 12, chumbos: 9, cabeca: 1.4, intervalo: 0.35, pente: 2, recarga: 1.9,
    alcance: 22, dispersao: [0.085, 0.07], recuo: 0.11, fovMira: 68, automatica: false, empurrao: 1.1, ruido: 34,
  },
  fuzil: {
    nome: 'Fuzil velho', tipo: 'hitscan', dano: 20, cabeca: 2, intervalo: 0.11, pente: 20, recarga: 2.3,
    alcance: 90, dispersao: [0.026, 0.005], recuo: 0.018, fovMira: 52, automatica: true, empurrao: 0.9, ruido: 34,
  },
  rifle: {
    nome: 'Rifle de caça', tipo: 'hitscan', dano: 95, cabeca: 3, intervalo: 1.1, pente: 5, recarga: 2.6,
    alcance: 140, dispersao: [0.06, 0], recuo: 0.09, fovMira: 22, luneta: true, automatica: false, empurrao: 3, ruido: 40,
  },
  facao: {
    nome: 'Facão', tipo: 'corpo', dano: 60, cabeca: 1.5, intervalo: 0.55, pente: Infinity, recarga: 0,
    alcance: 2.3, dispersao: [0, 0], recuo: 0.02, fovMira: 78, automatica: false, empurrao: 2.5, ruido: 2,
  },
};

export const ARMAS_INICIAIS = ['besta', 'pistola'];

// Como cada arma é obtida: pela evolução da base (nível da estação) ou por uma escolha de dilema.
// O lado do Marcos dá armas; o lado da Helena dá cura e enfermaria (melhorias de vida, na base).
//   estacao: { bancada | cozinha | enfermaria | muralha, nivel }   dilema: { fase, opcao }
export const OBTENCAO = {
  revolver: [{ dilema: { fase: 1, opcao: 0 } }],                          // munição do Leme vem com um .38
  facao: [{ estacao: { id: 'cozinha', nivel: 1 } }],                       // da cozinha da Dona Cida
  escopeta: [{ estacao: { id: 'bancada', nivel: 1 } }],                    // o Zeca serra os canos
  submetralhadora: [{ estacao: { id: 'bancada', nivel: 2 } }],
  fuzil: [{ dilema: { fase: 3, opcao: 0 } }, { estacao: { id: 'bancada', nivel: 3 } }],   // técnicos resgatados
  rifle: [{ dilema: { fase: 4, opcao: 0 } }],                              // Maracanã como base de defesa
};
// Peças: o jeito principal de ganhar arma. Cada missão tem uma missão secundária de peças (caixas trancadas com
// peças de uma arma); juntou todas, o Zeca monta na hora e a arma entra na mão (systems/Missao.js). Depois ela
// fica no arsenal para escolher no portão da base.
export const PECAS = { facao: 1, revolver: 2, escopeta: 3, submetralhadora: 3, fuzil: 4, rifle: 4 };

export const TODAS_AS_ARMAS = ['besta', 'pistola', 'revolver', 'submetralhadora', 'escopeta', 'fuzil', 'rifle', 'facao'];
