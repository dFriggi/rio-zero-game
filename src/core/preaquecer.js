// Adianta trabalho pesado de carga (texturas geradas em código) nos momentos em que o jogo está parado: menu,
// prólogo, cutscenes. Cada fonte é uma função que devolve um gerador (cada next() é um pedaço pequeno) ou null
// se não há nada a fazer. Roda em fatias de poucos milissegundos no tempo ocioso do navegador, então o quadro
// não trava; quando a fase abre, o que já ficou pronto não é refeito.
export function adiantarEmFatias(fontes, fatiaMs = 6) {
  const fila = [...fontes];
  let atual = null;
  const passo = (prazo) => {
    const livre = prazo?.timeRemaining ? prazo.timeRemaining() : fatiaMs;
    const fim = performance.now() + Math.max(2, Math.min(fatiaMs, livre));
    while (performance.now() < fim) {
      if (!atual) {
        const fonte = fila.shift();
        if (!fonte) return;
        atual = fonte();
        if (!atual) continue;
      }
      if (atual.next().done) atual = null;
    }
    agendar();
  };
  const agendar = () => (window.requestIdleCallback ? window.requestIdleCallback(passo, { timeout: 250 }) : setTimeout(passo, 16));
  agendar();
}
