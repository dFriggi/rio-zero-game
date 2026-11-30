// Navegação do deck: setas/espaço/PageUp/PageDown, Home/End, N mostra as notas, F tela cheia. #3 abre o slide 3.
const palco = document.getElementById('palco');
const slides = [...palco.querySelectorAll('.slide')];
const notas = document.getElementById('notas');
let atual = 0;

function escalar() {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = `scale(${k}) translate(-50%, -50%)`;
}

function ir(i) {
  atual = Math.max(0, Math.min(slides.length - 1, i));
  slides.forEach((s, j) => s.classList.toggle('ativo', j === atual));
  slides.forEach((s, j) => s.querySelectorAll('video').forEach((v) => { if (j !== atual) v.pause(); }));
  const n = slides[atual].querySelector('aside.notas');
  notas.innerHTML = n ? n.innerHTML : '<i>Sem notas neste slide.</i>';
  const pag = slides[atual].querySelector('.pagina');
  if (pag) pag.textContent = `${atual + 1} / ${slides.length}`;
  history.replaceState(null, '', '#' + (atual + 1));
}

addEventListener('keydown', (e) => {
  if (e.target.closest?.('video')) return;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); ir(atual + 1); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); ir(atual - 1); }
  else if (e.key === 'Home') ir(0);
  else if (e.key === 'End') ir(slides.length - 1);
  else if (e.key.toLowerCase() === 'n') notas.classList.toggle('aberto');
  else if (e.key.toLowerCase() === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
// clique: metade direita avança, metade esquerda volta (fora de vídeo, link e botão)
addEventListener('click', (e) => {
  if (e.target.closest('video, a, button, #notas')) return;
  ir(atual + (e.clientX > innerWidth / 2 ? 1 : -1));
});
// botões na tela, para quando o teclado não chega à página
const nav = document.createElement('div');
nav.className = 'deck-nav';
nav.innerHTML = '<button aria-label="Slide anterior">‹</button><button aria-label="Próximo slide">›</button>';
const [antes, depois] = nav.querySelectorAll('button');
antes.onclick = () => ir(atual - 1);
depois.onclick = () => ir(atual + 1);
document.body.append(nav);
const estilo = document.createElement('style');
estilo.textContent = `.deck-nav { position: fixed; right: 16px; bottom: 16px; display: flex; gap: 8px; z-index: 50; opacity: .35; transition: opacity .2s; }
.deck-nav:hover { opacity: 1; }
.deck-nav button { width: 44px; height: 44px; border-radius: 50%; border: 1px solid #b7ff3b; background: #0b0b0bcc; color: #b7ff3b; font-size: 26px; line-height: 1; cursor: pointer; }
@media print { .deck-nav { display: none; } }`;
document.head.append(estilo);
addEventListener('resize', escalar);
slides.forEach((s, j) => { const p = s.querySelector('.pagina'); if (p) p.textContent = `${j + 1} / ${slides.length}`; });
escalar();
ir((parseInt(location.hash.slice(1), 10) || 1) - 1);
