// Desempenho da fase e % de Reconquista (ver GDD, seção 4.5).
// Desempenho = abates 40% + vida restante 30% + tempo 20% + civis/objetivo extra 10%.
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function calcularDesempenho({ abates, total, vida, vidaMax, tempo, tempoPar, bonus = 1 }) {
  const a = total > 0 ? abates / total : 1;
  const v = vidaMax > 0 ? vida / vidaMax : 0;
  const tm = clamp01(1 - Math.max(0, tempo - tempoPar) / tempoPar);
  return clamp01(0.4 * a + 0.3 * v + 0.2 * tm + 0.1 * bonus);
}

export function reconquistaDaFase(peso, desempenho) {
  return peso * desempenho;
}

export function estrelas(desempenho) {
  return desempenho >= 0.85 ? 3 : desempenho >= 0.6 ? 2 : 1;
}
