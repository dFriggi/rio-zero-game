// Habilidades temporárias da fase (GDD 4.1): no fim de cada onda o jogador escolhe 1 entre 3.
// Cada uma só pode ser escolhida uma vez por fase. Os efeitos mexem nos modificadores do Player;
// os textos e ícones que o jogador vê ficam em ui/EscolhaHabilidade.js (os números têm que bater).
export const EFEITOS = {
  recarga_rapida: (p) => { p.mods.cadencia *= 1.15; },
  perfurante: (p) => { p.mods.perfura = true; },
  incendiaria: (p) => { p.mods.queima = true; p.mods.recarga *= 1.1; },
  folego: (p) => { p.mods.velocidade *= 1.1; },
  curativo: (p) => { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25); },
  colete: (p) => { p.mods.danoRecebido *= 0.85; p.mods.velocidade *= 0.95; },
};

export class SkillSystem {
  constructor() {
    this.pegas = new Set();
  }

  // Sorteia até n habilidades que ainda não foram pegas nesta fase.
  sortear(n = 3) {
    const livres = Object.keys(EFEITOS).filter((id) => !this.pegas.has(id));
    for (let i = livres.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [livres[i], livres[j]] = [livres[j], livres[i]];
    }
    return livres.slice(0, n);
  }

  aplicar(id, player) {
    const efeito = EFEITOS[id];
    if (!efeito) throw new Error(`Habilidade desconhecida: ${id}`);
    efeito(player);
    this.pegas.add(id);
  }
}
