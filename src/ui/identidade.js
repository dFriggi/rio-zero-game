// Identidade visual do Rio Zero (área 4): cores, fontes e as logos oficiais.
// Vem da prancha de identidade do jogo. Toda a interface (menus, HUD, diálogo) deve usar daqui.
//   usarIdentidade()                põe as variáveis de cor e fonte no :root e carrega as fontes (uma vez só)
//   criarLogo({ largura, versao })  devolve a logo como <img>; versao: 'principal' (RIO ZERO) ou 'rz' (monograma)
// As logos ficam em src/ui/logo/. São os SVGs do grupo, só com o enquadramento fechado e sem os pontinhos
// soltos que sobraram da vetorização.

export const COR = {
  preto: '#0b0b0b',        // fundos
  cinzaEscuro: '#1f1f1f',  // UI e textos
  cinzaClaro: '#a7a7a7',   // informações
  verde: '#b7ff3b',        // destaque e ação
  branco: '#eaeaea',       // contraste
};

// Cor das cenas 3D da área 4: escurece e tira a saturação do canvas (filtro CSS) enquanto a cena está ativa,
// para o 3D combinar com a identidade. No menu fica mais escuro, porque tem texto por cima; nas cutscenes,
// mais claro, para os rostos continuarem legíveis no close-up.
export const FILTRO = {
  menu: 'saturate(0.3) brightness(0.6) contrast(1.08)',
  cena: 'saturate(0.35) brightness(0.82) contrast(1.1)',
};

// Aplica o filtro e devolve a função que volta o canvas ao que era (chamar no dispose da cena).
export function filtrarCanvas(canvas, filtro) {
  const antes = canvas.style.filter;
  canvas.style.filter = filtro;
  return () => { canvas.style.filter = antes; };
}

const FONTES = 'https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;800;900&family=Space+Grotesk:wght@500;700&display=swap';

const LOGOS = {
  principal: new URL('./logo/logo-rio-zero.svg', import.meta.url).href,
  rz: new URL('./logo/logo-rz.svg', import.meta.url).href,
};

const CSS = `
:root {
  --rz-preto: ${COR.preto}; --rz-cinza-escuro: ${COR.cinzaEscuro}; --rz-cinza-claro: ${COR.cinzaClaro};
  --rz-verde: ${COR.verde}; --rz-branco: ${COR.branco};
  --rz-titulo: 'Space Grotesk', system-ui, 'Segoe UI', sans-serif;
  --rz-texto: 'Montserrat', system-ui, 'Segoe UI', sans-serif;
  --rz-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
.rz-logo { display: block; height: auto; user-select: none; -webkit-user-drag: none; pointer-events: none; }
`;

let pronto = false;
export function usarIdentidade() {
  if (pronto) return;
  pronto = true;
  const links = [['preconnect', 'https://fonts.googleapis.com'], ['preconnect', 'https://fonts.gstatic.com', true], ['stylesheet', FONTES]];
  for (const [rel, href, cors] of links) {
    const l = document.createElement('link');
    l.rel = rel;
    l.href = href;
    if (cors) l.crossOrigin = '';
    document.head.append(l);
  }
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
}

export function criarLogo({ largura = '320px', versao = 'principal' } = {}) {
  usarIdentidade();
  const img = document.createElement('img');
  img.className = 'rz-logo';
  img.src = LOGOS[versao];
  img.alt = 'Rio Zero';
  img.draggable = false;
  img.style.width = largura;
  return img;
}
