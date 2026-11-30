// Mapa de cada fase. Cada cenário fica em src/world/mapas/ e é montado com o kit (kitMapa.js).
// Devolve a "física" simples (limites, obstáculos, malhas que param tiros, pontos onde os zumbis começam)
// e o ambiente (céu, neblina, luzes) que a ArenaScene aplica.
import { copacabana } from './mapas/copacabana.js';
import { lapa } from './mapas/lapa.js';
import { santaTeresa } from './mapas/santaTeresa.js';
import { maracana } from './mapas/maracana.js';
import { paoDeAcucar } from './mapas/paoDeAcucar.js';
import { corcovado } from './mapas/corcovado.js';

export const MAPAS = { copacabana, lapa, santaTeresa, maracana, paoDeAcucar, corcovado };

export function buildArena(scene, half = 26, cenario = 'copacabana') {
  const montar = MAPAS[cenario];
  if (!montar) throw new Error(`Mapa desconhecido: ${cenario}`);
  return montar(scene, half);
}
