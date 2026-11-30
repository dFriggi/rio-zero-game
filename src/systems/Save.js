// Jogo salvo: a campanha inteira (StorySystem.salvar: medidores, escolhas, base, recursos, fases, Caramelo)
// mais os tipos de zumbi já apresentados. Fica no navegador (localStorage, salva sozinho a cada mudança)
// e pode virar um arquivo no computador (rio-zero-save.json) para guardar ou levar para outra máquina.
//   ligarSalvamento(story)   salva sozinho sempre que a história muda
//   lerSave()                o save guardado no navegador (ou null)
//   baixarArquivo()          baixa o save atual como arquivo
//   abrirArquivo()           abre um arquivo de save; devolve o save (ou null se cancelar ou for inválido)
const CHAVE = 'rz-save';

function montar(story) {
  let vistos = [];
  try { vistos = JSON.parse(localStorage.getItem('rz-zumbis-vistos') ?? '[]'); } catch { /* sem storage */ }
  return { jogo: 'rio-zero', versao: 1, salvoEm: new Date().toISOString(), historia: story.salvar(), zumbisVistos: vistos };
}

function valido(s) {
  return s && s.jogo === 'rio-zero' && s.versao === 1 && s.historia?.versao === 1;
}

export function salvarAgora(story) {
  try { localStorage.setItem(CHAVE, JSON.stringify(montar(story))); return true; } catch { return false; }
}

let desligar = null;
export function ligarSalvamento(story) {
  desligar?.();
  let espera = null;
  // junta várias mudanças seguidas num salvamento só
  desligar = story.aoMudar(() => { clearTimeout(espera); espera = setTimeout(() => salvarAgora(story), 150); });
  salvarAgora(story);
}

export function lerSave() {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
    return valido(s) ? s : null;
  } catch { return null; }
}

// põe um save (do navegador ou de um arquivo) na história e devolve true se deu certo
export function aplicarSave(story, s) {
  if (!valido(s)) return false;
  story.carregar(s.historia);
  try {
    if (Array.isArray(s.zumbisVistos)) localStorage.setItem('rz-zumbis-vistos', JSON.stringify(s.zumbisVistos));
    localStorage.setItem(CHAVE, JSON.stringify(s));
  } catch { /* sem storage: vale só nesta sessão */ }
  return true;
}

export function baixarArquivo() {
  const s = lerSave();
  if (!s) return false;
  const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const dia = s.salvoEm.slice(0, 10);
  a.download = `rio-zero-save-${dia}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

export function abrirArquivo() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const f = input.files?.[0];
      if (!f) { resolve(null); return; }
      try {
        const s = JSON.parse(await f.text());
        resolve(valido(s) ? s : null);
      } catch { resolve(null); }
    };
    input.click();
  });
}

// texto curto para o menu: "Fase 3 · 42% da cidade · 3.120 pontos · 27/10, 14:32"
export function resumoSave(s) {
  if (!s) return '';
  const h = s.historia;
  const quando = new Date(s.salvoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const pontos = Object.values(h.recordes ?? {}).reduce((a, f) => a + (f.pontos ?? 0), 0);
  const etapa = h.final ? 'Campanha concluída' : `Fase ${Math.min(6, (h.fasesConcluidas ?? 0) + 1)}`;
  return `${etapa} · ${Math.round(h.reconquista ?? 0)}% da cidade · ${pontos.toLocaleString('pt-BR')} pontos · ${quando}`;
}
