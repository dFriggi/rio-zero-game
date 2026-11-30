// HUD em HTML por cima do canvas (área 4), no visual da identidade (identidade.js). Cria os próprios elementos
// e o próprio CSS: não depende de nada no index.html nem no style.css.
// Sem caixas: o texto fica direto sobre o jogo, com sombra para ler em qualquer fundo, e cada canto tem um papel:
//   alto à esquerda  pontos, combo e objetivo da missão       alto ao centro  bússola com as ameaças + barra do chefe
//   alto à direita   lista de abates                          baixo à esquerda  vida (segmentos), Caramelo, habilidades
//   baixo à direita  armas, munição (uma marca por bala) e recarga
// No meio: mira, marcador de acerto, aviso de interação e o banner de avisos. A ajuda das teclas some sozinha.
import { usarIdentidade } from './identidade.js';
import { EscolhaHabilidade, HABILIDADES, icone } from './EscolhaHabilidade.js';
import { PERSONAGENS } from '../data/story.js';

const CSS = `
.hud-raiz {
  position: fixed; inset: 0; z-index: 10; pointer-events: none;
  font-family: var(--rz-texto); color: var(--rz-branco);
  --hud-perigo: #ff5a4a; --hud-alerta: #ffb23a;
  --hud-sombra: 0 1px 2px rgba(0, 0, 0, 0.85), 0 0 18px rgba(0, 0, 0, 0.55);
  --hud-margem: clamp(14px, 2.4vw, 28px);
}
.hud-raiz :is(.hud-num, .hud-rotulo, .hud-txt) { text-shadow: var(--hud-sombra); }
.hud-rotulo {
  font-family: var(--rz-titulo); font-weight: 700; font-size: 10px; letter-spacing: 0.28em;
  text-transform: uppercase; color: var(--rz-verde);
}
.hud-num { font-family: var(--rz-titulo); font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1; }
.hud-txt { font-size: 12px; font-weight: 500; color: var(--rz-cinza-claro); }

/* --- alto à esquerda: pontos, combo, objetivo --------------------------------------------- */
.hud-onda { position: absolute; top: var(--hud-margem); left: var(--hud-margem); display: grid; gap: 6px; }
.hud-pontos { display: flex; align-items: baseline; gap: 8px; margin-top: 8px; }
.hud-pontos .hud-num { font-size: 18px; }
.hud-combo {
  display: inline-flex; align-items: center; gap: 6px; margin-left: 4px; padding: 3px 8px 3px 7px;
  font-family: var(--rz-titulo); font-weight: 700; font-size: 13px; letter-spacing: 0.08em; color: #0b0b0b;
  background: var(--rz-verde); transform: skewX(-12deg); opacity: 0; transition: opacity 200ms ease-out;
}
.hud-combo.hud-visivel { opacity: 1; }
.hud-combo.hud-pulo { animation: hud-pulo 220ms var(--rz-ease-out); }
@keyframes hud-pulo { from { transform: skewX(-12deg) scale(1.25); } }
.hud-combo-tempo { width: 22px; height: 3px; background: rgba(11, 11, 11, 0.35); transform-origin: left; }

/* --- alto ao centro: bússola ------------------------------------------------------------- */
.hud-bussola {
  position: absolute; top: calc(var(--hud-margem) - 4px); left: 50%; width: min(460px, 52vw); height: 34px; transform: translateX(-50%);
  overflow: hidden; -webkit-mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent); mask-image: linear-gradient(90deg, transparent, #000 18%, #000 82%, transparent);
}
.hud-bussola-faixa { position: absolute; top: 0; left: 50%; height: 100%; will-change: transform; }
.hud-bussola-faixa span { position: absolute; top: 4px; transform: translateX(-50%); font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.08em; text-shadow: var(--hud-sombra); }
.hud-bussola-faixa span.hud-cardeal { color: var(--rz-branco); font-size: 14px; }
.hud-bussola-faixa span.hud-colateral { color: var(--rz-cinza-claro); font-size: 10px; top: 6px; }
.hud-bussola-faixa i { position: absolute; top: 22px; width: 1px; height: 7px; background: rgba(234, 234, 234, 0.55); }
.hud-bussola::before { content: ''; position: absolute; left: 0; right: 0; top: 29px; height: 1px; background: rgba(234, 234, 234, 0.22); }
.hud-bussola { background: linear-gradient(180deg, rgba(11, 11, 11, 0.35), rgba(11, 11, 11, 0)); }
.hud-bussola::after { content: ''; position: absolute; left: 50%; top: 22px; width: 2px; height: 10px; margin-left: -1px; background: var(--rz-verde); box-shadow: 0 0 6px rgba(183, 255, 59, 0.7); }
.hud-marca { position: absolute; top: 20px; left: 50%; width: 0; height: 0; opacity: 0; transition: opacity 160ms ease-out; }
.hud-marca.hud-visivel { opacity: 1; }
.hud-marca b { position: absolute; left: -5px; top: 0; width: 10px; height: 10px; transform: rotate(45deg); background: var(--hud-perigo); box-shadow: 0 0 8px rgba(255, 90, 74, 0.7); }
.hud-marca.hud-chefe b { left: -7px; width: 14px; height: 14px; top: -2px; background: #ff2a2a; outline: 2px solid rgba(255, 220, 210, 0.85); outline-offset: 1px; }
.hud-marca.hud-ultimo b { background: var(--hud-alerta); box-shadow: 0 0 8px rgba(255, 178, 58, 0.7); }
.hud-marca.hud-amigo b { background: var(--rz-verde); box-shadow: 0 0 8px rgba(183, 255, 59, 0.7); border-radius: 50%; transform: none; }
.hud-marca.hud-objetivo b { background: #ffd23a; box-shadow: 0 0 10px rgba(255, 210, 58, 0.8); }
.hud-marca.hud-extracao b { background: var(--rz-verde); box-shadow: 0 0 12px rgba(183, 255, 59, 0.9); width: 14px; height: 14px; left: -7px; top: -2px; }
.hud-marca.hud-ninho b { background: #ff4a8a; box-shadow: 0 0 8px rgba(255, 74, 138, 0.8); border-radius: 50%; transform: none; width: 8px; height: 8px; left: -4px; }
.hud-marca.hud-caixa b { background: #e8e0c8; box-shadow: 0 0 6px rgba(232, 224, 200, 0.6); width: 8px; height: 8px; left: -4px; }
.hud-marca.hud-achado b { background: #9adfff; box-shadow: 0 0 8px rgba(154, 223, 255, 0.8); border-radius: 50%; transform: none; width: 6px; height: 6px; left: -3px; top: 2px; }
.hud-marca.hud-borda b { opacity: 0.6; }
.hud-objetivo-painel { display: grid; gap: 3px; margin-top: 10px; padding-left: 10px; box-shadow: inset 2px 0 0 #ffd23a; }
.hud-objetivo-painel .hud-rotulo { color: #ffd23a; }
.hud-objetivo-titulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 15px; letter-spacing: 0.02em; text-shadow: var(--hud-sombra); }
/* secundária: embaixo do objetivo, menor e na cor das caixas de peças; feita, fica verde e apagada */
.hud-secundaria-painel { display: grid; gap: 2px; margin-top: 8px; padding-left: 10px; box-shadow: inset 2px 0 0 #e8e0c8; transition: opacity 300ms ease-out; }
.hud-secundaria-painel .hud-rotulo { color: #e8e0c8; }
.hud-secundaria-titulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 13px; letter-spacing: 0.02em; text-shadow: var(--hud-sombra); }
.hud-secundaria-painel.hud-feita { opacity: 0.6; box-shadow: inset 2px 0 0 var(--rz-verde); }
.hud-secundaria-painel.hud-feita .hud-rotulo { color: var(--rz-verde); }
.hud-ninho-medidor { position: absolute; left: 50%; top: 64px; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; opacity: 0; transition: opacity 200ms ease-out; }
.hud-ninho-medidor.hud-visivel { opacity: 1; }
.hud-ninho-medidor .hud-rotulo { color: #ff4a8a; }
.hud-ninho-barra { width: 120px; height: 4px; background: rgba(255, 255, 255, 0.15); }
.hud-ninho-barra i { display: block; height: 100%; background: #ff4a8a; transform-origin: left; transition: transform 120ms linear; }
.hud-ninho-medidor.hud-perigo .hud-ninho-barra i { background: #ff2a2a; }
.hud-res-botoes { display: flex; gap: 12px; margin-top: 26px; animation: hud-surge 300ms ease-out backwards; animation-delay: var(--atraso); }
.hud-res-botoes button { pointer-events: auto; cursor: pointer; padding: 12px 22px; border: 1px solid rgba(234, 234, 234, 0.25); background: rgba(11, 11, 11, 0.7); color: var(--rz-branco);
  font-family: var(--rz-titulo); font-weight: 700; font-size: 13px; letter-spacing: 0.16em; text-transform: uppercase; transition: background-color 150ms ease-out, transform 120ms ease-out; }
.hud-res-botoes button.hud-principal { background: var(--rz-verde); border-color: var(--rz-verde); color: #0b0b0b; }
.hud-res-botoes button:active { transform: scale(0.97); }
@media (hover: hover) and (pointer: fine) { .hud-res-botoes button:hover { background: rgba(40, 40, 40, 0.9); } .hud-res-botoes button.hud-principal:hover { background: #c8ff5a; } }
.hud-marca em { position: absolute; top: 14px; left: 0; transform: translateX(-50%); font-style: normal; font-family: var(--rz-titulo); font-weight: 700; font-size: 10px; white-space: nowrap; text-shadow: var(--hud-sombra); }

/* --- alto à direita: abates -------------------------------------------------------------- */
.hud-feed { position: absolute; top: var(--hud-margem); right: var(--hud-margem); display: flex; flex-direction: column; align-items: flex-end; gap: 5px; }
.hud-feed div {
  display: flex; align-items: center; gap: 8px; padding: 4px 10px; font-size: 12px; font-weight: 600; white-space: nowrap;
  background: linear-gradient(90deg, rgba(11, 11, 11, 0), rgba(11, 11, 11, 0.62)); text-shadow: var(--hud-sombra);
  animation: hud-entra 220ms var(--rz-ease-out) backwards; transition: opacity 400ms ease-out, transform 400ms ease-out;
}
.hud-feed div.hud-saindo { opacity: 0; transform: translateX(12px); }
.hud-feed b { font-family: var(--rz-titulo); color: var(--rz-verde); font-variant-numeric: tabular-nums; }
.hud-feed .hud-cabeca-tag { font-family: var(--rz-titulo); font-size: 9px; letter-spacing: 0.18em; padding: 1px 5px; color: #0b0b0b; background: var(--rz-branco); }
.hud-feed .hud-chefe-tag { color: var(--hud-perigo); }
@keyframes hud-entra { from { opacity: 0; transform: translateX(16px); } }

/* --- baixo à esquerda: vida -------------------------------------------------------------- */
.hud-vida { position: absolute; left: var(--hud-margem); bottom: var(--hud-margem); width: min(300px, 38vw); --cor: var(--rz-verde); }
.hud-vida.hud-media { --cor: var(--hud-alerta); }
.hud-vida.hud-baixa { --cor: var(--hud-perigo); }
.hud-vida-topo { display: flex; align-items: flex-end; gap: 10px; margin-bottom: 8px; }
.hud-vida-num { font-size: 46px; color: var(--rz-branco); transition: color 200ms ease-out; }
.hud-vida.hud-baixa .hud-vida-num { color: var(--hud-perigo); animation: hud-batida 900ms ease-in-out infinite; }
@keyframes hud-batida { 0%, 100% { transform: scale(1); } 12% { transform: scale(1.06); } 24% { transform: scale(1); } 36% { transform: scale(1.04); } }
.hud-vida-max { margin-bottom: 5px; }
.hud-vida-barra { position: relative; height: 12px; transform: skewX(-18deg); background: rgba(11, 11, 11, 0.55); box-shadow: 0 0 0 1px rgba(234, 234, 234, 0.1); }
.hud-vida-rastro, .hud-vida-fill { position: absolute; inset: 0; transform-origin: left; }
.hud-vida-rastro { background: rgba(255, 245, 230, 0.8); transition: transform 500ms var(--rz-ease-out) 220ms; }
.hud-vida-fill { background: var(--cor); box-shadow: 0 0 14px color-mix(in srgb, var(--cor) 55%, transparent); transition: transform 120ms ease-out, background-color 200ms ease-out; }
/* cortes entre os segmentos (10 partes) */
.hud-vida-barra::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, transparent 0 calc(10% - 2px), rgba(11, 11, 11, 0.9) calc(10% - 2px) 10%); }
.hud-vida-extras { display: flex; align-items: center; gap: 10px; margin-top: 10px; min-height: 22px; }
.hud-chip { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px; font-family: var(--rz-titulo); font-weight: 700; font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase; background: rgba(11, 11, 11, 0.6); box-shadow: inset 2px 0 0 var(--rz-verde); }
.hud-chip.hud-atacando { box-shadow: inset 2px 0 0 var(--hud-alerta); color: var(--hud-alerta); }
.hud-habs { display: flex; gap: 4px; }
.hud-habs svg { width: 22px; height: 22px; padding: 2px; box-sizing: border-box; fill: none; stroke: var(--rz-verde); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; background: rgba(11, 11, 11, 0.6); animation: hud-sobe 260ms var(--rz-ease-out) backwards; }

/* --- baixo à direita: armas e munição ---------------------------------------------------- */
.hud-arma { position: absolute; right: var(--hud-margem); bottom: var(--hud-margem); display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.hud-slots { display: flex; gap: 4px; margin-bottom: 4px; }
.hud-slots span {
  min-width: 22px; padding: 3px 6px; text-align: center; font-family: var(--rz-titulo); font-weight: 700; font-size: 10px; letter-spacing: 0.08em;
  color: var(--rz-cinza-claro); background: rgba(11, 11, 11, 0.55); transition: color 160ms ease-out, background-color 160ms ease-out;
}
.hud-slots span.hud-ativa { color: #0b0b0b; background: var(--rz-verde); }
.hud-arma-nome { font-family: var(--rz-titulo); font-weight: 700; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; }
.hud-municao { display: flex; align-items: baseline; gap: 6px; }
.hud-municao .hud-num { font-size: 52px; transition: color 160ms ease-out; }
.hud-municao small { font-family: var(--rz-titulo); font-weight: 500; font-size: 18px; color: var(--rz-cinza-claro); }
.hud-municao.hud-pouca .hud-num { color: var(--hud-alerta); }
.hud-municao.hud-vazio .hud-num { color: var(--hud-perigo); }
.hud-balas { display: flex; flex-wrap: wrap-reverse; justify-content: flex-end; gap: 2px; max-width: 190px; }
.hud-balas i { width: 4px; height: 12px; background: var(--rz-branco); box-shadow: 0 0 0 1px rgba(11, 11, 11, 0.5); transition: opacity 90ms linear; }
.hud-balas.hud-grossas i { width: 9px; height: 15px; background: #d8641e; }
.hud-balas i.hud-gasta { opacity: 0.16; }
.hud-recarga { position: relative; width: 190px; height: 3px; background: rgba(234, 234, 234, 0.12); opacity: 0; transition: opacity 140ms ease-out; }
.hud-recarga.hud-ativa { opacity: 1; }
.hud-recarga div { position: absolute; inset: 0; background: var(--rz-verde); transform-origin: left; transform: scaleX(0); }
.hud-dica-r { font-family: var(--rz-titulo); font-weight: 700; font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--hud-alerta); text-shadow: var(--hud-sombra); opacity: 0; transition: opacity 160ms ease-out; }
.hud-dica-r.hud-visivel { opacity: 1; }
.hud-dica-r.hud-recarregando { color: var(--rz-verde); }

/* --- meio: banner de avisos -------------------------------------------------------------- */
.hud-banner {
  position: absolute; top: 24%; left: 50%; display: flex; flex-direction: column; align-items: center; gap: 10px; white-space: nowrap; text-align: center;
  opacity: 0; filter: blur(6px); transform: translateX(-50%) scale(1.06);
  transition: opacity 220ms ease-out, filter 220ms ease-out, transform 220ms ease-out;
}
.hud-banner strong { font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(26px, 4.2vw, 44px); letter-spacing: 0.22em; text-transform: uppercase; text-shadow: 0 4px 26px rgba(0, 0, 0, 0.9); }
.hud-banner span { font-size: 13px; font-weight: 600; letter-spacing: 0.08em; color: var(--rz-cinza-claro); text-shadow: var(--hud-sombra); }
.hud-banner::before { content: ''; width: 56px; height: 2px; background: var(--rz-verde); box-shadow: 0 0 10px rgba(183, 255, 59, 0.6); transform: scaleX(0.2); transition: transform 220ms ease-out; }
.hud-banner.hud-visivel { opacity: 1; filter: blur(0); transform: translateX(-50%) scale(1); transition: opacity 360ms var(--rz-ease-out), filter 420ms var(--rz-ease-out), transform 520ms var(--rz-ease-out); }
.hud-banner.hud-visivel::before { transform: scaleX(1); transition: transform 480ms var(--rz-ease-out) 120ms; }

/* --- ajuda das teclas: aparece no começo e some ------------------------------------------ */
.hud-ajuda {
  position: absolute; bottom: calc(var(--hud-margem) + 2px); left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 14px;
  max-width: min(620px, 46vw); font-size: 11px; color: var(--rz-cinza-claro); text-shadow: var(--hud-sombra);
  opacity: 0; transition: opacity 600ms ease-out;
}
.hud-ajuda.hud-visivel { opacity: 1; transition-duration: 300ms; }
.hud-raiz kbd, .hud-res-dica b {
  display: inline-block; padding: 1px 6px; margin-right: 5px; border-radius: 2px; border: 1px solid #3a3a3a; background: rgba(20, 20, 20, 0.85);
  font-family: var(--rz-titulo); font-weight: 500; font-size: 10px; color: var(--rz-branco); text-shadow: none;
}
.hud-res-dica b { margin: 0 3px; }

/* --- tela de resultado (uma vez por fase: a entrada mais caprichada) ---------------------- */
.hud-resultado {
  position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 24px; box-sizing: border-box; text-align: center; pointer-events: auto;
  background: radial-gradient(ellipse at 50% 45%, rgba(11, 11, 11, 0.7) 0%, rgba(11, 11, 11, 0.93) 72%);
  animation: hud-surge 240ms var(--rz-ease-out) backwards;
}
.hud-res-rotulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.32em; text-transform: uppercase; color: var(--rz-verde); animation: hud-sobe 320ms var(--rz-ease-out) 120ms backwards; }
.hud-derrota .hud-res-rotulo { color: var(--rz-cinza-claro); }
.hud-res-titulo {
  margin: 14px 0 0; max-width: 92vw; font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(28px, 4.6vw, 52px);
  letter-spacing: 0.16em; line-height: 1.1; text-transform: uppercase; text-wrap: balance; text-shadow: 0 6px 30px rgba(0, 0, 0, 0.6);
  animation: hud-titulo 560ms var(--rz-ease-out) 180ms backwards;
}
.hud-res-linha { width: 64px; height: 2px; margin: 22px 0 26px; background: var(--rz-verde); box-shadow: 0 0 12px rgba(183, 255, 59, 0.6); animation: hud-linha 420ms var(--rz-ease-out) 520ms backwards; }
.hud-derrota .hud-res-linha { background: var(--rz-cinza-claro); box-shadow: none; }
.hud-res-estrelas { display: flex; gap: 14px; margin-bottom: 24px; }
.hud-estrela { width: 34px; height: 34px; fill: none; stroke: #4a4a4a; stroke-width: 1.5; stroke-linejoin: round; animation: hud-estrela 360ms var(--rz-ease-out) backwards; animation-delay: calc(700ms + var(--i) * 160ms); }
.hud-estrela.hud-cheia { fill: var(--rz-verde); stroke: var(--rz-verde); filter: drop-shadow(0 0 8px rgba(183, 255, 59, 0.55)); }
.hud-res-motivo { margin: 0 0 22px; max-width: 460px; font-size: 15px; color: var(--rz-branco); animation: hud-sobe 320ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.hud-res-cartao { width: min(560px, 92vw); box-sizing: border-box; text-align: left; background: rgba(17, 17, 17, 0.9); border: 1px solid rgba(234, 234, 234, 0.09); border-radius: 3px; animation: hud-sobe 320ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.hud-res-reconq { padding: 18px 20px 16px; box-shadow: inset 3px 0 0 var(--rz-verde); }
.hud-res-reconq-topo { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; }
.hud-res-nome { font-family: var(--rz-titulo); font-weight: 500; font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--rz-cinza-claro); }
.hud-res-grande { font-family: var(--rz-titulo); font-weight: 700; font-size: 34px; line-height: 1; font-variant-numeric: tabular-nums; color: var(--rz-verde); }
.hud-res-barra { position: relative; height: 6px; margin: 14px 0 8px; background: rgba(234, 234, 234, 0.1); overflow: hidden; }
.hud-res-barra i { position: absolute; inset: 0; background: var(--rz-verde); box-shadow: 0 0 10px rgba(183, 255, 59, 0.5); transform-origin: left; transform: scaleX(var(--frac)); animation: hud-linha 900ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.hud-res-sub { font-size: 12px; color: var(--rz-cinza-claro); }
.hud-res-stats { display: grid; grid-template-columns: repeat(var(--n), 1fr); margin-top: 10px; }
.hud-res-stat { padding: 14px 16px 13px; }
.hud-res-stat + .hud-res-stat { border-left: 1px solid rgba(234, 234, 234, 0.08); }
.hud-res-valor { display: block; margin-top: 6px; font-family: var(--rz-titulo); font-weight: 700; font-size: 24px; font-variant-numeric: tabular-nums; color: var(--rz-branco); white-space: nowrap; }
.hud-res-destaque .hud-res-nome, .hud-res-destaque .hud-res-valor { color: var(--rz-verde); }
/* tela do fim da campanha (FimScene): só o resultado aparece, sem o resto do HUD da arena */
.hud-res-porque { padding: 14px 20px 12px; margin-bottom: 10px; }
.hud-res-porque-linha { margin-top: 10px; }
.hud-res-porque-topo { display: flex; justify-content: space-between; align-items: baseline; }
.hud-res-porque-quem { font-family: var(--rz-titulo); font-weight: 700; font-size: 15px; color: var(--cor); }
.hud-res-porque-sorte { font-family: var(--rz-titulo); font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--rz-cinza-claro); }
.hud-res-porque-sorte.hud-vive { color: var(--rz-verde); }
.hud-res-porque-barra { position: relative; height: 5px; margin: 7px 0 6px; background: rgba(234, 234, 234, 0.1); }
.hud-res-porque-barra i { position: absolute; inset: 0; background: var(--cor); transform-origin: left; transform: scaleX(var(--frac)); animation: hud-linha 900ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.hud-res-porque-marca { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--rz-branco); }
.hud-so-resultado .hud-resultado { justify-content: safe center; overflow-y: auto; }
.hud-so-resultado > :not(.hud-resultado) { display: none !important; }
.hud-res-fases { display: grid; grid-template-columns: repeat(2, 1fr); column-gap: 18px; width: min(560px, 92vw); margin-top: 10px; animation: hud-sobe 320ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.hud-res-fase { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 9px 12px; font-size: 12px; color: var(--rz-cinza-claro); border-bottom: 1px solid rgba(234, 234, 234, 0.07); text-align: left; }
.hud-res-fase b { font-family: var(--rz-titulo); font-weight: 700; color: var(--rz-branco); font-variant-numeric: tabular-nums; }
.hud-res-fase i { font-style: normal; color: var(--rz-verde); letter-spacing: 0.1em; }
.hud-res-ganhos { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px; margin-top: 16px; animation: hud-sobe 320ms var(--rz-ease-out) backwards; animation-delay: var(--atraso); }
.hud-res-ganhos > span:first-child { margin-right: 4px; }
.hud-res-ganho { padding: 7px 12px; border: 1px solid rgba(183, 255, 59, 0.3); background: rgba(183, 255, 59, 0.06); font-size: 13px; color: var(--rz-cinza-claro); }
.hud-res-ganho b { margin-right: 6px; font-family: var(--rz-titulo); font-weight: 700; font-size: 15px; color: var(--rz-verde); font-variant-numeric: tabular-nums; }
@media (max-width: 520px) { .hud-res-stats { grid-template-columns: repeat(2, 1fr); } .hud-res-stat:nth-child(3) { border-left: 0; } }
.hud-res-dica { margin: 28px 0 0; font-size: 13px; color: var(--rz-cinza-claro); animation: hud-surge 300ms ease-out backwards; animation-delay: var(--atraso); }
@keyframes hud-surge { from { opacity: 0; } }
@keyframes hud-sobe { from { opacity: 0; transform: translateY(8px); } }
@keyframes hud-titulo { from { opacity: 0; filter: blur(10px); transform: scale(1.08); } }
@keyframes hud-linha { from { transform: scaleX(0); } }
@keyframes hud-estrela { 0% { opacity: 0; transform: scale(0.6) rotate(-12deg); } 70% { opacity: 1; transform: scale(1.12) rotate(0deg); } 100% { transform: scale(1); } }

/* --- mira, acerto, dano, luneta, aviso de travar ----------------------------------------- */
.hud-mira { position: absolute; left: 50%; top: 50%; width: 0; height: 0; --gap: 8px; }
.hud-mira i { position: absolute; background: var(--rz-branco); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.55); transition: transform 60ms linear, opacity 120ms ease-out; }
.hud-mira .h { width: 8px; height: 2px; top: -1px; }
.hud-mira .v { width: 2px; height: 8px; left: -1px; }
.hud-mira .e { right: var(--gap); } .hud-mira .d { left: var(--gap); }
.hud-mira .c { bottom: var(--gap); } .hud-mira .b { top: var(--gap); }
.hud-mira .p { width: 4px; height: 4px; left: -2px; top: -2px; border-radius: 50%; background: var(--rz-verde); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6); }
.hud-mira.hud-mirando i { opacity: 0; }   /* mirando, quem mira é a arma: a retícula some (o ponto também) */
.hud-acerto { position: absolute; left: 50%; top: 50%; width: 0; height: 0; opacity: 0; }
.hud-acerto i { position: absolute; width: 9px; height: 2px; background: var(--rz-branco); left: -4.5px; top: -1px; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5); }
.hud-acerto i:nth-child(1) { transform: rotate(45deg) translateX(11px); } .hud-acerto i:nth-child(2) { transform: rotate(135deg) translateX(11px); }
.hud-acerto i:nth-child(3) { transform: rotate(225deg) translateX(11px); } .hud-acerto i:nth-child(4) { transform: rotate(315deg) translateX(11px); }
.hud-acerto.hud-morte i { background: var(--hud-perigo); box-shadow: 0 0 6px rgba(255, 90, 74, 0.8); }
.hud-acerto.hud-cabeca i { background: var(--rz-verde); box-shadow: 0 0 6px rgba(183, 255, 59, 0.8); }
.hud-acerto.hud-cabeca { transform: scale(1.35); }
.hud-acerto.hud-pisca { animation: hud-acerto 240ms ease-out; }
@keyframes hud-acerto { from { opacity: 1; transform: var(--t, scale(1.15)); } 60% { opacity: 1; } to { opacity: 0; } }
.hud-vinheta { position: absolute; inset: 0; background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 55%, rgba(170, 18, 18, 0.75) 100%); opacity: 0; transition: opacity 300ms ease-out; }
.hud-golpe { position: absolute; inset: 0; background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 40%, rgba(200, 20, 20, 0.55) 100%); opacity: 0; }
.hud-golpe.hud-pisca { animation: hud-golpe 380ms ease-out; }
@keyframes hud-golpe { from { opacity: 1; } to { opacity: 0; } }
.hud-direcao { position: absolute; left: 50%; top: 50%; width: 0; height: 0; opacity: 0; }
.hud-direcao::before { content: ''; position: absolute; left: -46px; top: -150px; width: 92px; height: 26px; border-top: 4px solid rgba(255, 60, 50, 0.9); border-radius: 50% 50% 0 0; filter: drop-shadow(0 0 6px rgba(255, 40, 40, 0.7)); }
.hud-direcao.hud-pisca { animation: hud-golpe 900ms ease-out; }
.hud-travar { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; background: rgba(11, 11, 11, 0.55); pointer-events: auto; cursor: pointer; text-align: center; }
.hud-travar strong { font-family: var(--rz-titulo); font-weight: 700; font-size: 26px; letter-spacing: 0.26em; text-transform: uppercase; }
.hud-travar span { font-size: 13px; color: var(--rz-cinza-claro); }
.hud-luneta { position: absolute; inset: 0; opacity: 0; transition: opacity 120ms ease-out; background: radial-gradient(circle at center, transparent 0, transparent 34vmin, rgba(0, 0, 0, 0.6) 34.4vmin, #000 35vmin); }
.hud-luneta.hud-ativa { opacity: 1; }
.hud-luneta::before, .hud-luneta::after { content: ''; position: absolute; left: 50%; top: 50%; background: rgba(10, 10, 10, 0.85); }
.hud-luneta::before { width: 70vmin; height: 1px; transform: translate(-50%, -50%); }
.hud-luneta::after { width: 1px; height: 70vmin; transform: translate(-50%, -50%); }
.hud-luneta.hud-ativa ~ .hud-mira { opacity: 0; }
.hud-aviso { position: absolute; left: 50%; top: calc(50% + 60px); transform: translateX(-50%); padding: 8px 14px; white-space: nowrap; background: rgba(11, 11, 11, 0.7); box-shadow: inset 2px 0 0 var(--rz-verde); font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; animation: hud-sobe 200ms var(--rz-ease-out); }
.hud-aviso kbd { color: var(--rz-verde); }
.hud-aviso-barra { display: block; height: 3px; margin: 8px -14px -8px; background: rgba(234, 234, 234, 0.14); }
.hud-aviso-barra i { display: block; height: 100%; background: var(--rz-verde); box-shadow: 0 0 8px rgba(183, 255, 59, 0.6); transform-origin: left; }
.hud-aviso.hud-urgente .hud-aviso-barra i { background: #ff5a4a; box-shadow: 0 0 8px rgba(255, 90, 74, 0.6); }
.hud-aviso.hud-urgente { box-shadow: inset 2px 0 0 var(--hud-perigo); color: #fff; font-size: 15px; background: rgba(60, 6, 6, 0.8); }
.hud-coleta { position: absolute; right: var(--hud-margem); bottom: 168px; font-family: var(--rz-titulo); font-weight: 700; font-size: 12px;
  letter-spacing: 0.16em; text-transform: uppercase; color: var(--rz-verde); text-shadow: var(--hud-sombra); opacity: 0; transform: translateY(6px);
  transition: opacity 160ms var(--rz-ease-out), transform 160ms var(--rz-ease-out); }
.hud-coleta.hud-visivel { opacity: 1; transform: none; }
.hud-agarrado-tela { position: absolute; inset: 0; opacity: 0; transition: opacity 120ms ease-out;
  background: radial-gradient(ellipse at center, transparent 30%, rgba(120, 0, 0, 0.55) 100%); }
.hud-agarrado-tela.hud-visivel { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .hud-coleta { transform: none; } }
.hud-oculto { display: none; }

/* --- apresentação de zumbi novo e de chefe ------------------------------------------------ */
.hud-intro { position: absolute; inset: 0; pointer-events: none; }
.hud-intro::before, .hud-intro::after { content: ''; position: absolute; left: 0; right: 0; height: 11vh; background: #000; animation: hud-faixa 500ms var(--rz-ease-out) backwards; }
.hud-intro::before { top: 0; transform-origin: top; } .hud-intro::after { bottom: 0; transform-origin: bottom; }
@keyframes hud-faixa { from { transform: scaleY(0); } }
.hud-intro-cartao { position: absolute; left: clamp(24px, 7vw, 96px); bottom: calc(11vh + 32px); max-width: 460px; }
.hud-intro-rotulo { font-family: var(--rz-titulo); font-weight: 700; font-size: 12px; letter-spacing: 0.32em; text-transform: uppercase; color: var(--rz-verde); animation: hud-sobe 320ms var(--rz-ease-out) 300ms backwards; }
.hud-intro-nome { margin: 10px 0 12px; font-family: var(--rz-titulo); font-weight: 700; font-size: clamp(32px, 5vw, 56px); letter-spacing: 0.14em; text-transform: uppercase; line-height: 1; animation: hud-titulo 560ms var(--rz-ease-out) 420ms backwards; }
.hud-intro-texto { margin: 0; font-size: 15px; line-height: 1.5; color: var(--rz-cinza-claro); animation: hud-surge 400ms ease-out 800ms backwards; }
.hud-intro-pular { position: absolute; right: 24px; bottom: calc(11vh + 24px); font-family: var(--rz-titulo); font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #6e6e6e; }
.hud-raiz.hud-em-intro > :not(.hud-intro) { opacity: 0; transition: opacity 200ms ease-out; }
.hud-intro-chefe .hud-intro-rotulo { color: var(--hud-perigo); }
.hud-intro-chefe .hud-intro-nome { font-size: clamp(40px, 6.5vw, 76px); }
.hud-intro-sem-cartao .hud-intro-cartao { display: none; }
/* legenda das falas nas cenas dentro da fase: centralizada na faixa preta de baixo, nome na cor do personagem */
.hud-legenda { position: absolute; left: 50%; bottom: 5.5vh; transform: translate(-50%, 50%); width: min(760px, calc(100vw - 48px)); text-align: center; font-size: clamp(15px, 1.5vw, 18px); line-height: 1.45; color: var(--rz-branco); text-shadow: 0 1px 2px #000; animation: hud-surge 220ms ease-out backwards; }
.hud-legenda b { margin-right: 0.6em; font-family: var(--rz-titulo); font-size: 0.78em; letter-spacing: 0.2em; text-transform: uppercase; }

/* --- barra do chefe (embaixo da bússola) -------------------------------------------------- */
.hud-chefe { position: absolute; left: 50%; top: calc(var(--hud-margem) + 40px); width: min(520px, 60vw); transform: translateX(-50%); opacity: 0; transition: opacity 300ms ease; }
.hud-chefe.hud-visivel { opacity: 1; }
.hud-chefe-topo { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; font-family: var(--rz-titulo); text-transform: uppercase; text-shadow: var(--hud-sombra); }
.hud-chefe-nome { font-weight: 700; font-size: 15px; letter-spacing: 0.18em; }
.hud-chefe-titulo { font-size: 10px; letter-spacing: 0.24em; color: #ff8a7a; }
.hud-chefe-barra { position: relative; height: 9px; transform: skewX(-18deg); background: rgba(11, 11, 11, 0.75); box-shadow: 0 0 0 1px rgba(255, 90, 74, 0.45); overflow: hidden; }
.hud-chefe-rastro, .hud-chefe-vida { position: absolute; inset: 0; transform-origin: left; }
.hud-chefe-rastro { background: rgba(255, 240, 220, 0.75); transition: transform 600ms var(--rz-ease-out) 250ms; }
.hud-chefe-vida { background: linear-gradient(90deg, #c8261c, #ff5a4a); transition: transform 120ms ease-out; }

/* menos movimento: só opacidade, sem desfoque, escala, pulsação nem números contando */
@media (prefers-reduced-motion: reduce) {
  .hud-resultado, .hud-resultado * { animation-name: hud-surge !important; }
  .hud-banner, .hud-banner.hud-visivel { filter: none; transform: translateX(-50%); }
  .hud-vida.hud-baixa .hud-vida-num, .hud-combo.hud-pulo { animation: none; }
  .hud-vida-rastro, .hud-vida-fill, .hud-chefe-rastro, .hud-chefe-vida { transition: none; }
}
/* tela estreita: a bússola encolhe e a lista de abates desce */
@media (max-width: 1000px) { .hud-ajuda { display: none; } }
@media (max-width: 720px) {
  .hud-feed { top: calc(var(--hud-margem) + 110px); }
  .hud-vida-num { font-size: 36px; } .hud-municao .hud-num { font-size: 40px; }
}
`;

const ESTRELA = 'M12 2.8 L14.7 8.9 L21.3 9.5 L16.3 13.9 L17.8 20.4 L12 17 L6.2 20.4 L7.7 13.9 L2.7 9.5 L9.3 8.9 Z';
const menosMovimento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const PONTOS_CARDEAIS = [['N', 0], ['NE', 45], ['L', 90], ['SE', 135], ['S', 180], ['SO', 225], ['O', 270], ['NO', 315]];
const GRAUS_VISIVEIS = 130;   // quanto da volta a bússola mostra

function svg(d, classe = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (classe) s.setAttribute('class', classe);
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}

function estrela(cheia, i) {
  const s = svg(ESTRELA, `hud-estrela${cheia ? ' hud-cheia' : ''}`);
  s.style.setProperty('--i', i);
  return s;
}

// O número sobe de 0 até o valor em 700 ms (ease-out), começando junto com o bloco.
function contar(alvo, final, formatar, atrasoMs) {
  if (menosMovimento() || !final) { alvo.textContent = formatar(final); return; }
  alvo.textContent = formatar(0);
  const inicio = performance.now() + atrasoMs;
  const passo = (agora) => {
    if (!alvo.isConnected) return;
    const k = Math.min(1, Math.max(0, (agora - inicio) / 700));
    alvo.textContent = formatar(final * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

const formatos = {
  int: (n) => Math.round(n).toLocaleString('pt-BR'),
  pct: (n) => `+${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
  pctTotal: (n) => `${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`,
  tempo: (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`,
};

function statResultado(s, atrasoMs) {
  const e = el(s.destaque ? 'hud-res-stat hud-res-destaque' : 'hud-res-stat');
  const valor = el('hud-res-valor', 'span');
  e.append(el('hud-res-nome', 'span', s.nome), valor);
  contar(valor, s.valor, formatos[s.formato ?? 'int'], atrasoMs);
  return e;
}

// Ajuda dos controles da arena (primeira pessoa).
const AJUDA = [['WASD', 'andar'], ['Mouse', 'mirar'], ['Clique', 'atirar'], ['R', 'recarregar'], ['Espaço', 'pular'], ['Shift', 'deslizar'], ['1 / 2', 'arma'], ['E', 'interagir'], ['F', 'lanterna'], ['M', 'som'], ['Esc', 'pausar']];

let cssInjetado = false;
function injetarCss() {
  usarIdentidade();
  if (cssInjetado) return;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.append(s);
  cssInjetado = true;
}

function el(classe, tag = 'div', texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function cartaoIntro(nome, t, rotulo) {
  const cartao = el('hud-intro-cartao');
  cartao.append(el('hud-intro-rotulo', 'span', rotulo), el('hud-intro-nome', 'h2', nome), el('hud-intro-texto', 'p', t ?? ''));
  return cartao;
}

// só mexe no DOM quando o valor muda (o HUD é atualizado a cada quadro)
function texto(e, v) { const s = String(v); if (e.textContent !== s) e.textContent = s; }

export class Hud {
  constructor({ parent = document.body } = {}) {
    injetarCss();
    // A arena cria um Hud novo a cada partida: o da partida anterior sai.
    document.querySelectorAll('.hud-raiz').forEach((e) => e.remove());

    this.raiz = el('hud-raiz');

    // alto à esquerda: pontos, combo e o objetivo da missão (não tem mais ondas)
    const onda = el('hud-onda');
    this.ondaPainel = onda;
    const pontos = el('hud-pontos');
    this.pontosEl = el('hud-num', 'span');
    this.comboEl = el('hud-combo');
    this.comboTxt = el('', 'span');
    this.comboTempo = el('hud-combo-tempo');
    this.comboEl.append(this.comboTxt, this.comboTempo);
    pontos.append(this.pontosEl, el('hud-txt', 'span', 'pontos'), this.comboEl);
    onda.append(pontos);

    // alto ao centro: bússola (faixa com 3 voltas para dar a volta sem salto) e marcas de ameaça
    this.bussolaEl = el('hud-bussola');
    this.faixa = el('hud-bussola-faixa');
    this.bussolaEl.append(this.faixa);
    this.pxPorGrau = 0;
    this.marcas = [];

    // alto à direita: abates
    this.feed = el('hud-feed');

    // baixo à esquerda: vida
    this.vidaEl = el('hud-vida');
    const vt = el('hud-vida-topo');
    this.vidaNum = el('hud-num hud-vida-num', 'span');
    this.vidaMax = el('hud-txt hud-vida-max', 'span');
    vt.append(this.vidaNum, this.vidaMax);
    const barra = el('hud-vida-barra');
    this.vidaRastro = el('hud-vida-rastro');
    this.vidaFill = el('hud-vida-fill');
    barra.append(this.vidaRastro, this.vidaFill);
    this.extras = el('hud-vida-extras');
    this.caramelo = el('hud-chip hud-oculto', 'span');
    this.habs = el('hud-habs');
    this.extras.append(this.caramelo, this.habs);
    this.vidaEl.append(el('hud-rotulo', 'span', 'Vida'), vt, barra, this.extras);

    // baixo à direita: armas
    const arma = el('hud-arma');
    this.slots = el('hud-slots');
    this.armaNome = el('hud-arma-nome hud-txt');
    this.municaoEl = el('hud-municao');
    this.municaoNum = el('hud-num', 'span');
    this.municaoMax = el('', 'small');
    this.municaoEl.append(this.municaoNum, this.municaoMax);
    this.balas = el('hud-balas');
    this.recarga = el('hud-recarga');
    this.recargaFill = el('');
    this.recarga.append(this.recargaFill);
    this.dicaR = el('hud-dica-r');
    arma.append(this.slots, this.armaNome, this.municaoEl, this.balas, this.recarga, this.dicaR);

    // FPS: vinhetas de vida baixa e de golpe, direção do dano, mira e marcador de acerto
    this.vinheta = el('hud-vinheta');
    this.golpe = el('hud-golpe');
    this.direcao = el('hud-direcao');
    this.lunetaEl = el('hud-luneta');
    this.miraEl = el('hud-mira');
    ['h e', 'h d', 'v c', 'v b', 'p'].forEach((c) => this.miraEl.append(el(c, 'i')));
    this.acertoEl = el('hud-acerto');
    for (let i = 0; i < 4; i++) this.acertoEl.append(el('', 'i'));
    this.travar = el('hud-travar hud-oculto');
    this.travar.append(el('', 'strong', 'Clique para jogar'), el('', 'span', 'WASD anda · mouse mira · clique atira · R recarrega · Espaço pula · Shift desliza'));
    this.travar.addEventListener('click', () => this._aoClicar?.());

    this.banner = el('hud-banner');
    this.bannerTit = el('', 'strong');
    this.bannerSub = el('', 'span');
    this.banner.append(this.bannerTit, this.bannerSub);

    this.ajuda = el('hud-ajuda');
    for (const [teclas, acao] of AJUDA) {
      const item = el('', 'span');
      teclas.split(' / ').forEach((t) => item.append(el('', 'kbd', t)));
      item.append(acao);
      this.ajuda.append(item);
    }

    this.overlay = el('hud-resultado hud-oculto');

    this.raiz.append(this.vinheta, this.golpe, this.direcao, this.lunetaEl, onda, this.bussolaEl, this.feed, this.vidaEl, arma,
      this.miraEl, this.acertoEl, this.banner, this.ajuda, this.travar, this.overlay);
    parent.append(this.raiz);
    this._bannerTimeout = null;
    this._hp = null;
    this._combo = { n: 0, ate: 0 };
  }

  // --- vida --------------------------------------------------------------------------------
  setHp(hp, max) {
    const k = Math.max(0, hp / max);
    const chave = `${Math.ceil(hp)}/${max}`;
    if (this._hp !== chave) {
      this._hp = chave;
      texto(this.vidaNum, Math.ceil(hp));
      texto(this.vidaMax, `/ ${max}`);
      this.vidaFill.style.transform = `scaleX(${k.toFixed(3)})`;
      this.vidaRastro.style.transform = `scaleX(${k.toFixed(3)})`;
      this.vidaEl.classList.toggle('hud-media', k <= 0.5 && k > 0.25);
      this.vidaEl.classList.toggle('hud-baixa', k <= 0.25);
    }
    this.vinheta.style.opacity = k < 0.35 ? String(0.35 + (1 - k / 0.35) * 0.5) : '0';
  }

  // Caramelo e habilidades da fase (embaixo da vida). caramelo: 'seguindo' | 'atacando' | null
  setEstado({ caramelo = null, habilidades = [] } = {}) {
    const c = this.caramelo;
    c.classList.toggle('hud-oculto', !caramelo);
    c.classList.toggle('hud-atacando', caramelo === 'atacando');
    if (caramelo) texto(c, caramelo === 'atacando' ? 'Caramelo atacando' : 'Caramelo');
    const chave = habilidades.join(',');
    if (this._habs !== chave) {
      this._habs = chave;
      this.habs.textContent = '';
      for (const id of habilidades) {
        const s = icone(HABILIDADES[id]?.icone ?? 'flecha');
        s.setAttribute('class', '');
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        t.textContent = HABILIDADES[id]?.nome ?? id;
        s.append(t);
        this.habs.append(s);
      }
    }
  }

  // --- pontos, combo ------------------------------------------------------
  setScore(s) { texto(this.pontosEl, s.toLocaleString('pt-BR')); }

  combo(n) {
    texto(this.comboTxt, `×${n}`);
    this._combo = { n, ate: performance.now() + 2500 };
    const c = this.comboEl;
    c.classList.add('hud-visivel');
    c.classList.remove('hud-pulo');
    void c.offsetWidth;
    c.classList.add('hud-pulo');
  }

  // --- bússola -----------------------------------------------------------------------------
  // rumo: para onde o Rafael olha, em graus (0 = norte, 90 = leste). marcas: [{ angulo (rad, relativo à frente,
  // positivo = direita), tipo: 'zumbi' | 'chefe' | 'ultimo' | 'amigo', dist }]
  bussola(rumo, marcas = []) {
    if (!this.pxPorGrau) {
      const w = this.bussolaEl.clientWidth;
      if (!w) return;
      this.pxPorGrau = w / GRAUS_VISIVEIS;
      for (let volta = -1; volta <= 1; volta++) {
        for (let g = 0; g < 360; g += 15) {
          const x = (g + volta * 360) * this.pxPorGrau;
          const card = PONTOS_CARDEAIS.find((p) => p[1] === g);
          if (card) {
            const s = el(card[0].length === 1 ? 'hud-cardeal' : 'hud-colateral', 'span', card[0]);
            s.style.left = `${x}px`;
            this.faixa.append(s);
          } else {
            const i = el('', 'i');
            i.style.left = `${x}px`;
            this.faixa.append(i);
          }
        }
      }
    }
    const r = ((rumo % 360) + 360) % 360;
    this.faixa.style.transform = `translateX(${(-r * this.pxPorGrau).toFixed(1)}px)`;
    // marcas: reaproveita os elementos
    while (this.marcas.length < marcas.length) {
      const m = el('hud-marca');
      m.append(el('', 'b'), el('', 'em'));
      this.bussolaEl.append(m);
      this.marcas.push(m);
    }
    const meio = GRAUS_VISIVEIS / 2 - 6;
    this.marcas.forEach((m, i) => {
      const a = marcas[i];
      if (!a) { m.classList.remove('hud-visivel'); return; }
      let g = (a.angulo * 180) / Math.PI;
      const borda = Math.abs(g) > meio;
      g = Math.max(-meio, Math.min(meio, g));
      m.className = `hud-marca hud-visivel hud-${a.tipo}${borda ? ' hud-borda' : ''}`;
      m.style.transform = `translateX(${(g * this.pxPorGrau).toFixed(1)}px)`;
      texto(m.lastChild, ['chefe', 'amigo', 'ultimo', 'objetivo', 'extracao', 'caixa'].includes(a.tipo) ? `${Math.round(a.dist)} m` : '');
    });
    // o combo some quando o tempo dele acaba
    const c = this._combo;
    if (c.n) {
      const resto = (c.ate - performance.now()) / 2500;
      if (resto <= 0) { c.n = 0; this.comboEl.classList.remove('hud-visivel'); }
      else this.comboTempo.style.transform = `scaleX(${resto.toFixed(3)})`;
    }
  }

  // --- abates ------------------------------------------------------------------------------
  abate({ nome, pontos = 0, cabeca = false, chefe = false }) {
    const d = el('');
    const n = el(chefe ? 'hud-chefe-tag' : '', 'span', nome);
    d.append(n);
    if (cabeca) d.append(el('hud-cabeca-tag', 'span', 'Cabeça'));
    if (pontos) d.append(el('', 'b', `+${pontos}`));
    this.feed.prepend(d);
    while (this.feed.children.length > 5) this.feed.lastChild.remove();
    setTimeout(() => { d.classList.add('hud-saindo'); setTimeout(() => d.remove(), 420); }, 2600);
  }

  // --- armas -------------------------------------------------------------------------------
  // armas: lista de Arma do Player, slot: índice da atual
  setArmas(armas, slot) {
    const chave = armas.map((a) => a.id).join(',') + ':' + slot;
    if (this._slots === chave) return;
    this._slots = chave;
    this.slots.textContent = '';
    armas.forEach((a, i) => this.slots.append(el(i === slot ? 'hud-ativa' : '', 'span', String(i + 1))));
  }

  setMunicao(arma) {
    const def = arma.def;
    texto(this.armaNome, def.nome);
    const infinita = def.pente === Infinity;
    texto(this.municaoNum, infinita ? '—' : arma.municao);
    texto(this.municaoMax, infinita ? '' : '/ ∞');
    const chave = `${arma.id}:${def.pente}`;
    if (this._balas !== chave) {
      this._balas = chave;
      this.balas.textContent = '';
      this.balas.classList.toggle('hud-grossas', def.pente <= 2);
      if (!infinita) for (let i = 0; i < Math.min(def.pente, 30); i++) this.balas.append(el('', 'i'));
    }
    if (!infinita) [...this.balas.children].forEach((b, i) => b.classList.toggle('hud-gasta', i >= arma.municao));
    const r = arma.progressoRecarga;
    const pouca = !infinita && arma.municao > 0 && arma.municao <= Math.max(1, Math.floor(def.pente * 0.25));
    this.municaoEl.classList.toggle('hud-pouca', pouca);
    this.municaoEl.classList.toggle('hud-vazio', !infinita && arma.municao === 0 && r === null);
    this.recarga.classList.toggle('hud-ativa', r !== null);
    if (r !== null) this.recargaFill.style.transform = `scaleX(${r.toFixed(3)})`;
    const dica = r !== null ? 'Recarregando' : (pouca || (!infinita && arma.municao === 0)) ? 'R  recarregar' : '';
    texto(this.dicaR, dica);
    this.dicaR.classList.toggle('hud-visivel', !!dica);
    this.dicaR.classList.toggle('hud-recarregando', r !== null);
  }

  // espalhamento em radianos: a mira abre com a dispersão; mirando, sobra só o ponto
  mira(espalhamento, mirando) {
    this.miraEl.style.setProperty('--gap', `${Math.round(6 + espalhamento * 420)}px`);
    this.miraEl.classList.toggle('hud-mirando', mirando);
  }

  acerto({ morte = false, cabeca = false } = {}) {
    const a = this.acertoEl;
    a.classList.remove('hud-pisca');
    a.classList.toggle('hud-morte', morte && !cabeca);
    a.classList.toggle('hud-cabeca', cabeca);
    void a.offsetWidth;   // reinicia a animação
    a.classList.add('hud-pisca');
  }

  // angulo: de onde veio o golpe, em radianos (0 = na frente, positivo = à direita)
  dano(angulo) {
    for (const e of [this.golpe, this.direcao]) { e.classList.remove('hud-pisca'); void e.offsetWidth; e.classList.add('hud-pisca'); }
    this.direcao.style.transform = `rotate(${angulo}rad)`;
  }

  // Sem o mouse travado (e jogando), mostra o "clique para jogar". A ajuda das teclas aparece no começo.
  setTravado(travado) {
    this.travar.classList.toggle('hud-oculto', travado);
    if (travado && !this._ajudaMostrada) {
      this._ajudaMostrada = true;
      this.ajuda.classList.add('hud-visivel');
      setTimeout(() => this.ajuda.classList.remove('hud-visivel'), 12000);
    }
  }

  // aviso de interação no meio da tela; progresso (0..1) mostra a barra de quanto falta segurando o E
  aviso(t, progresso = null) {
    if (!this.avisoEl) {
      this.avisoEl = el('hud-aviso hud-oculto');
      this.avisoTxt = el('', 'span');
      this.avisoBarra = el('hud-aviso-barra hud-oculto');
      this.avisoFill = el('', 'i');
      this.avisoBarra.append(this.avisoFill);
      this.avisoEl.append(this.avisoTxt, this.avisoBarra);
      this.raiz.append(this.avisoEl);
    }
    this.avisoEl.classList.toggle('hud-oculto', !t);
    if (t && this.avisoEl.dataset.t !== t) { this.avisoEl.dataset.t = t; this.avisoTxt.innerHTML = `<kbd>E</kbd> ${t}`; }
    const barra = !!t && progresso !== null;
    this.avisoBarra.classList.toggle('hud-oculto', !barra);
    if (barra) this.avisoFill.style.transform = `scaleX(${Math.max(0, Math.min(1, progresso)).toFixed(3)})`;
  }

  // item recolhido (amostra, peça de arma...): aviso curto perto da munição
  coleta(t) {
    if (!this.coletaEl) { this.coletaEl = el('hud-coleta'); this.raiz.append(this.coletaEl); }
    this.coletaEl.textContent = t;
    this.coletaEl.classList.add('hud-visivel');
    clearTimeout(this._coletaT);
    this._coletaT = setTimeout(() => this.coletaEl.classList.remove('hud-visivel'), 1300);
  }

  // agarrado por um zumbi: a borda da tela fica vermelha e o aviso pede para apertar E (progresso 0..1, null sai)
  agarrado(progresso) {
    if (!this.agarradoEl) { this.agarradoEl = el('hud-agarrado-tela'); this.raiz.prepend(this.agarradoEl); }
    const sim = progresso != null;
    this.agarradoEl.classList.toggle('hud-visivel', sim);
    this.aviso(sim ? 'Solte-se! Aperte várias vezes' : null, sim ? progresso : null);
    this.avisoEl.classList.toggle('hud-urgente', sim);
  }

  luneta(ativa) { this.lunetaEl.classList.toggle('hud-ativa', ativa); }

  aoClicarParaJogar(fn) { this._aoClicar = fn; }

  // Apresentação de um tipo de zumbi novo (o resto do HUD some enquanto ela está na tela).
  // pular: false na cena que não se pula (finalização do chefe final)
  // nome vazio: só as faixas de cinema, sem cartão (cena com legendas, como a do Caramelo amarrado)
  apresentar(nome, t, rotulo = 'Novo infectado', { chefe = false, pular = true } = {}) {
    this.fecharApresentacao();
    const intro = el(`hud-intro${chefe ? ' hud-intro-chefe' : ''}${nome ? '' : ' hud-intro-sem-cartao'}`);
    if (nome) intro.append(cartaoIntro(nome, t, rotulo));
    if (pular) intro.append(el('hud-intro-pular', 'span', 'Espaço para continuar'));
    this.raiz.append(intro);
    this.raiz.classList.add('hud-em-intro');
    this._intro = intro;
  }

  // Barra de vida do chefe embaixo da bússola; nome null esconde.
  chefe(nome, fracao = 1, titulo = '') {
    if (!nome) { this._chefe?.classList.remove('hud-visivel'); return; }
    if (!this._chefe) {
      this._chefe = el('hud-chefe');
      const topo = el('hud-chefe-topo');
      this._chefeNome = el('hud-chefe-nome', 'span');
      this._chefeTitulo = el('hud-chefe-titulo', 'span');
      topo.append(this._chefeNome, this._chefeTitulo);
      const barra = el('hud-chefe-barra');
      this._chefeRastro = el('hud-chefe-rastro');
      this._chefeVida = el('hud-chefe-vida');
      barra.append(this._chefeRastro, this._chefeVida);
      this._chefe.append(topo, barra);
      this.raiz.append(this._chefe);
    }
    this._chefe.classList.add('hud-visivel');
    texto(this._chefeNome, nome);
    texto(this._chefeTitulo, titulo ?? '');
    const k = Math.max(0, Math.min(1, fracao)).toFixed(3);
    if (this._chefeK !== k) {
      this._chefeK = k;
      this._chefeVida.style.transform = `scaleX(${k})`;
      this._chefeRastro.style.transform = `scaleX(${k})`;
    }
  }

  // Cartão que entra no meio de uma cena já aberta com apresentar('') (as faixas não piscam)
  cartao(nome, t, rotulo) {
    if (!this._intro) { this.apresentar(nome, t, rotulo, { pular: false }); return; }
    this._intro.querySelector('.hud-intro-cartao')?.remove();
    this._intro.classList.remove('hud-intro-sem-cartao');
    this._intro.prepend(cartaoIntro(nome, t, rotulo));
  }

  // Legenda de uma fala numa cena dentro da fase (quem: id de PERSONAGENS); null apaga. Fica dentro das faixas
  // de cinema se a apresentação estiver aberta, e some junto com ela.
  legenda(quem, fala) {
    this._legenda?.remove();
    this._legenda = null;
    if (!fala) return;
    const p = PERSONAGENS[quem] ?? { nome: '', cor: '#e2e8f0' };
    const e = el('hud-legenda', 'p');
    if (p.nome) { const b = el('', 'b', p.nome); b.style.color = p.cor; e.append(b); }
    e.append(fala);
    (this._intro ?? this.raiz).append(e);
    this._legenda = e;
  }

  fecharApresentacao() {
    this._legenda?.remove();
    this._legenda = null;
    this._intro?.remove();
    this._intro = null;
    this.raiz.classList.remove('hud-em-intro');
  }

  // Banner no meio: título grande e, se vier, uma linha embaixo.
  showBanner(t, ms = 2000, sub = '') {
    texto(this.bannerTit, t);
    texto(this.bannerSub, sub);
    this.bannerSub.classList.toggle('hud-oculto', !sub);
    this.banner.classList.add('hud-visivel');
    clearTimeout(this._bannerTimeout);
    this._bannerTimeout = setTimeout(() => this.banner.classList.remove('hud-visivel'), ms);
  }

  // Tela de resultado da missão (uma vez por fase).
  // { tipo: 'vitoria'|'derrota', rotulo, titulo, motivo, estrelas (0..3), reconquista: { ganho, max, sub? },
  //   stats: [{ nome, valor, formato: 'int'|'tempo' }], ganhos: [{ nome, valor }], botoes: [{ texto, acao, principal }], dica }
  // fases (fim da campanha): [{ nome, pontos, estrelas }], o placar de cada fase em duas colunas
  showResult({ tipo = 'vitoria', rotulo, titulo, motivo, estrelas: nEstrelas, porque = null, reconquista, stats = [], fases = [], ganhos = [], botoes = [], dica = '' }) {
    const vitoria = tipo === 'vitoria';
    const o = this.overlay;
    o.className = `hud-resultado ${vitoria ? 'hud-vitoria' : 'hud-derrota'}`;
    o.textContent = '';
    o.append(el('hud-res-rotulo', 'span', rotulo ?? (vitoria ? 'Missão cumprida' : 'Missão perdida')), el('hud-res-titulo', 'h1', titulo), el('hud-res-linha'));

    // cada parte entra um pouco depois da anterior
    let atraso = 700;
    const proximo = (ms) => { const a = atraso; atraso += ms; return a; };
    if (nEstrelas !== undefined) {
      const linha = el('hud-res-estrelas');
      for (let i = 0; i < 3; i++) linha.append(estrela(i < nEstrelas, i));
      o.append(linha);
      atraso += 3 * 160 + 120;
    }
    if (motivo) {
      const m = el('hud-res-motivo', 'p', motivo);
      m.style.setProperty('--atraso', `${proximo(120)}ms`);
      o.append(m);
    }
    // fim da campanha: por que esse final. Uma linha por personagem com o medidor, a marca de quem vive e de onde
    // vieram os pontos. porque = [{ nome, cor, valor, limite, vive, partes: ['Dilemas −9', ...] }]
    if (porque?.length) {
      const c = el('hud-res-cartao hud-res-porque');
      c.style.setProperty('--atraso', `${proximo(160)}ms`);
      c.append(el('hud-res-nome', 'span', 'Por que esse final'));
      porque.forEach((p) => {
        const linha = el('hud-res-porque-linha');
        linha.style.setProperty('--cor', p.cor);
        const topo = el('hud-res-porque-topo');
        topo.append(el('hud-res-porque-quem', 'b', p.nome), el(`hud-res-porque-sorte${p.vive ? ' hud-vive' : ''}`, 'span', p.vive ? 'Voltou' : 'Não voltou'));
        const barra = el('hud-res-porque-barra');
        const fill = el('', 'i');
        fill.style.setProperty('--frac', Math.min(1, p.valor / 100));
        const marca = el('hud-res-porque-marca', 'u');
        marca.style.left = `${p.limite}%`;
        barra.append(fill, marca);
        linha.append(topo, barra, el('hud-res-sub', 'span', `${p.valor} de ${p.limite} para voltar · ${p.partes.join(' · ')}`));
        c.append(linha);
      });
      o.append(c);
    }
    if (reconquista) {
      const a = proximo(160);
      const c = el('hud-res-cartao hud-res-reconq');
      c.style.setProperty('--atraso', `${a}ms`);
      const topo = el('hud-res-reconq-topo');
      const num = el('hud-res-grande', 'span');
      topo.append(el('hud-res-nome', 'span', 'Reconquista da cidade'), num);
      const barra = el('hud-res-barra');
      const fill = el('', 'i');
      fill.style.setProperty('--frac', Math.min(1, reconquista.ganho / reconquista.max));
      barra.append(fill);
      c.append(topo, barra, el('hud-res-sub', 'span', reconquista.sub ?? `de ${reconquista.max}% que este bairro vale para o Rio`));
      o.append(c);
      contar(num, reconquista.ganho, reconquista.sub ? formatos.pctTotal : formatos.pct, a);
    }
    if (stats.length) {
      const a = proximo(160);
      const g = el('hud-res-cartao hud-res-stats');
      g.style.setProperty('--n', stats.length);
      g.style.setProperty('--atraso', `${a}ms`);
      stats.forEach((s) => g.append(statResultado(s, a)));
      o.append(g);
    }
    if (fases.length) {
      const g = el('hud-res-fases');
      g.style.setProperty('--atraso', `${proximo(140)}ms`);
      fases.forEach((f) => {
        const c = el('hud-res-fase');
        const b = el('', 'b', f.pontos.toLocaleString('pt-BR'));
        c.append(el('', 'span', f.nome), b, el('', 'i', '★'.repeat(f.estrelas) + '☆'.repeat(3 - f.estrelas)));
        g.append(c);
      });
      o.append(g);
    }
    ganhos = ganhos.filter((x) => x.valor > 0);
    if (ganhos.length) {
      const g = el('hud-res-ganhos');
      g.style.setProperty('--atraso', `${proximo(140)}ms`);
      g.append(el('hud-res-nome', 'span', 'Levou para a base'));
      ganhos.forEach((x) => {
        const c = el('hud-res-ganho', 'span');
        const b = el('', 'b', `+${x.valor}`);
        c.append(b, x.nome);
        g.append(c);
      });
      o.append(g);
    }
    if (botoes.length) {
      const linha = el('hud-res-botoes');
      linha.style.setProperty('--atraso', `${proximo(100)}ms`);
      botoes.forEach((b) => {
        const bt = el(b.principal ? 'hud-principal' : '', 'button', b.texto);
        bt.type = 'button';
        bt.addEventListener('click', () => b.acao());
        linha.append(bt);
      });
      o.append(linha);
    }
    if (dica) {
      const d = el('hud-res-dica', 'p');
      d.innerHTML = dica;
      d.style.setProperty('--atraso', `${proximo(0)}ms`);
      o.append(d);
    }
  }

  // objetivo da missão (alto à esquerda, embaixo dos pontos)
  objetivo(titulo, detalhe) {
    if (!this.objetivoEl) {
      this.objetivoEl = el('hud-objetivo-painel');
      this.objetivoTitulo = el('hud-objetivo-titulo');
      this.objetivoDetalhe = el('hud-txt');
      this.objetivoEl.append(el('hud-rotulo', 'span', 'Objetivo'), this.objetivoTitulo, this.objetivoDetalhe);
      this.ondaPainel.append(this.objetivoEl);
    }
    texto(this.objetivoTitulo, titulo);
    texto(this.objetivoDetalhe, detalhe);
  }

  // missão secundária (peças de arma), embaixo do objetivo
  secundaria(titulo, detalhe, feita = false) {
    if (!this.secundariaEl) {
      this.secundariaEl = el('hud-secundaria-painel');
      this.secundariaRotulo = el('hud-rotulo', 'span');
      this.secundariaTitulo = el('hud-secundaria-titulo');
      this.secundariaDetalhe = el('hud-txt');
      this.secundariaEl.append(this.secundariaRotulo, this.secundariaTitulo, this.secundariaDetalhe);
      this.ondaPainel.append(this.secundariaEl);
    }
    texto(this.secundariaRotulo, feita ? 'Secundária · feita' : 'Secundária');
    texto(this.secundariaTitulo, titulo);
    texto(this.secundariaDetalhe, detalhe);
    this.secundariaEl.classList.toggle('hud-feita', feita);
  }

  // alerta do ninho mais perto (0..1); null esconde
  ninho(frac) {
    if (!this.ninhoEl) {
      this.ninhoEl = el('hud-ninho-medidor');
      const barra = el('hud-ninho-barra');
      this.ninhoFill = el('', 'i');
      barra.append(this.ninhoFill);
      this.ninhoEl.append(el('hud-rotulo', 'span', 'Ninho'), barra);
      this.raiz.append(this.ninhoEl);
    }
    this.ninhoEl.classList.toggle('hud-visivel', frac != null);
    if (frac == null) return;
    this.ninhoFill.style.transform = `scaleX(${Math.min(1, frac).toFixed(3)})`;
    this.ninhoEl.classList.toggle('hud-perigo', frac > 0.7);
  }

  hideResult() { this.overlay.classList.add('hud-oculto'); }

  // Escolha de habilidade ao destruir um ninho (EscolhaHabilidade.js). Devolve uma promessa com o id escolhido:
  //   const id = await hud.escolherHabilidade(['recarga_rapida', 'incendiaria', 'colete']);
  escolherHabilidade(ids, opcoes) {
    this._escolha ??= new EscolhaHabilidade();
    return this._escolha.mostrar(ids, opcoes);
  }


  destruir() {
    clearTimeout(this._bannerTimeout);
    this._escolha?.fechar();
    this.raiz.remove();
  }
}
