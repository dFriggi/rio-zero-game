// Início do jogo: menu inicial → prólogo → arena → (vitória) dilema da fase → base andável → missão → arena...
// Antes do Cristo toca o dilema da véspera; vencer o Cristo leva às cenas do final e ao placar da campanha (FimScene).
// As conversas da base tocam a partir do responsável (Marcos e Helena) e voltam para a base.
import { Game } from './core/Game.js';
import { MenuScene } from './scenes/MenuScene.js';
import { CutsceneScene } from './scenes/CutsceneScene.js';
import { ArenaScene } from './scenes/ArenaScene.js';
import { BaseScene } from './scenes/BaseScene.js';
import { StorySystem } from './systems/StorySystem.js';
import { MenuPausa } from './ui/Menus.js';
import { PHASES } from './data/phases.js';
import { MapaRioScene } from './scenes/MapaRioScene.js';
import { FimScene } from './scenes/FimScene.js';
import { sortearMissao } from './systems/Missao.js';
import { ligarSalvamento, lerSave, aplicarSave, baixarArquivo, abrirArquivo, resumoSave } from './systems/Save.js';
import { adiantarEmFatias } from './core/preaquecer.js';
import { TEXTURAS_PARA_ADIANTAR } from './world/texturasPredio.js';
import { carregarImagens } from './world/texturasImagem.js';

// as texturas em imagem (assets/texturas) carregam antes da primeira cena: são poucas e pequenas (~600 KB)
await carregarImagens();
const game = new Game(document.body);
// as texturas grandes dos prédios ficam prontas enquanto o jogador está no menu e no prólogo
if (!new URLSearchParams(location.search).has('semAdiantar')) adiantarEmFatias(TEXTURAS_PARA_ADIANTAR);
let story = new StorySystem();

const pausa = new MenuPausa({
  game,
  podePausar: () => game.scene instanceof ArenaScene && game.scene.state === 'playing',
  onReiniciar: () => irParaArena(),
  onSair: () => irParaMenu(),
});

function irParaMenu() {
  pausa.desativar();
  const save = lerSave();
  game.changeScene(new MenuScene(game, {
    podeContinuar: !!save,
    resumo: resumoSave(save),
    onContinuar: () => continuar(lerSave()),
    onSalvarArquivo: () => baixarArquivo(),
    onCarregarArquivo: async () => {
      const s = await abrirArquivo();
      if (s) continuar(s);
      else if (s === null) irParaMenu();   // arquivo inválido ou cancelado: o menu volta como estava
    },
    onNovaCampanha: () => novaCampanha(),
  }));
}

function novaCampanha() {
  pausa.desativar();
  story = new StorySystem();
  ligarSalvamento(story);
  game.changeScene(new CutsceneScene(game, { story, cenas: ['prologo_abertura'], onFinish: () => irParaMissao() }));
}

const ULTIMA = PHASES[PHASES.length - 1].id;
// a próxima fase da campanha (a última só é jogada uma vez: depois dela vem o final)
const proximaFase = () => PHASES[Math.min(story.fasesConcluidas, PHASES.length - 1)];

// Continuar: carrega o save e volta para a base (ou para a primeira missão, se nenhuma fase foi concluída)
function continuar(save) {
  const nova = new StorySystem();
  if (!aplicarSave(nova, save)) return;
  story = nova;
  ligarSalvamento(story);
  if (story.campanhaConcluida) irParaPlacar();
  else if (story.fasesConcluidas >= ULTIMA) irParaFinal();   // save de antes do final existir: toca agora
  else if (story.fasesConcluidas > 0) irParaBase();
  else irParaMissao();
}

// briefing no mapa do Rio (objetivo sorteado) e depois a fase
function irParaMissao() {
  pausa.desativar();
  if (story.campanhaConcluida) { irParaPlacar(); return; }
  if (story.fasesConcluidas >= ULTIMA) { irParaFinal(); return; }
  // a véspera do Cristo: o dilema da fase 6 decide quem lidera a subida, então toca antes da missão. As conversas
  // da fase 6 vêm logo depois (a base não volta antes do final, e o tom delas já bate com o final escolhido).
  if (proximaFase().id === ULTIMA && story.dilemas[ULTIMA] === undefined) {
    game.changeScene(new CutsceneScene(game, {
      story, cenas: [{ dilema: ULTIMA }, { conversa: { fase: ULTIMA, quem: 'marcos' } }, { conversa: { fase: ULTIMA, quem: 'helena' } }],
      onFinish: ({ resultado }) => { if (resultado) story.ganhar(resultado.recursos); irParaMissao(); },
    }));
    return;
  }
  const missao = sortearMissao();
  game.changeScene(new MapaRioScene(game, { story, fase: proximaFase().id, missao, onPartir: () => irParaArena(missao), onVoltar: () => irParaBase() }));
}

let ultimaMissao = null;
function irParaArena(missao = ultimaMissao) {
  ultimaMissao = missao;
  game.changeScene(new ArenaScene(game, proximaFase(), { story, missao, onVitoria: aoVencer }));
  pausa.ativar();
}

function aoVencer(r) {
  pausa.desativar();
  const primeiraVez = r.fase > story.fasesConcluidas;
  story.registrarFase(r.estrelas);
  story.registrarPlacar(r);
  story.ganhar(r.recursos);
  story.concluirFase(r.fase, r.reconquista);
  if (!primeiraVez) { irParaBase(); return; }
  if (r.fase === ULTIMA) { irParaFinal(); return; }   // o dilema da véspera já tocou antes da missão
  // dilema da fase ao chegar na base (os recursos da escolha entram ou saem).
  // Caramelo: a chegada depois de Santa Teresa toca antes do dilema; depois do Pão de Açúcar, a despedida (Dia 66)
  // toca antes do dilema e a homenagem (Dia 67, manhã seguinte) depois, para as datas não voltarem.
  const antes = r.fase === 3 && story.temFlag('caramelo') ? ['caramelo_chegada']
    : r.fase === 5 && story.temFlag('caramelo_morto') ? ['caramelo_adeus'] : [];
  const depois = r.fase === 5 && story.temFlag('caramelo_morto') ? ['caramelo_homenagem'] : [];
  game.changeScene(new CutsceneScene(game, {
    story, cenas: [...antes, { dilema: r.fase }, ...depois],
    onFinish: ({ resultado }) => { if (resultado) story.ganhar(resultado.recursos); irParaBase(); },
  }));
}

// o final que as escolhas e a Reconquista decidiram (StorySystem.resolverFinal), depois o placar da campanha
function irParaFinal() {
  pausa.desativar();
  const f = story.resolverFinal(story.reconquista);
  story.final = f.id;
  story.setFlag(`final_${f.id}`);   // setFlag não avisa: o salvamento sai junto com o próximo aviso
  story.ganhar({});
  game.changeScene(new CutsceneScene(game, { story, cenas: f.cenas, onFinish: () => irParaPlacar({ agradecer: true }) }));
}

// agradecer: a tela de agradecimento com os nomes entra antes do placar (logo depois do final; não no "Continuar")
function irParaPlacar({ agradecer = false } = {}) {
  pausa.desativar();
  game.changeScene(new FimScene(game, { story, agradecer, onNovaCampanha: () => novaCampanha(), onMenu: () => irParaMenu() }));
}

function irParaBase() {
  pausa.desativar();
  game.changeScene(new BaseScene(game, {
    story,
    onMissao: () => irParaMissao(),
    onConversa: (fase, quem) => game.changeScene(new CutsceneScene(game, { story, conversa: { fase, quem }, onFinish: () => irParaBase() })),
  }));
}

irParaMenu();
game.start();
// testes automáticos (tests/mudo.html?teste): o jogo e a campanha ficam acessíveis no console
if (new URLSearchParams(location.search).has('teste')) window.rz = { game, get story() { return story; }, irParaFinal, irParaPlacar, aoVencer, irParaMissao };
