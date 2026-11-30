# Área 4 – História e interface

Guia de quem escreve a história e de quem vai integrar. Responsável: Felipe (Z4nata).

## Estado atual

A **estrutura** está pronta e testada, e **todo o texto da história está aprovado**:
- o prólogo (`prologo_abertura`, `prologo_laboratorio` e `prologo_fuga`);
- os 6 dilemas;
- as 12 conversas da base, cada uma com tom alto e baixo;
- os 4 finais (cada um com a cena do sacrifício no Corcovado e o epílogo no memorial) e o final parcial.

A **interface** tem o HUD, a caixa de diálogo, o menu inicial e o menu de pausa, todos no visual da identidade do jogo (`src/ui/identidade.js`). A caixa de diálogo usa o tema `rio-zero` por padrão. Os temas antigos (`minimalista`, `hq` e `terminal`) continuam disponíveis na página de teste.

Os personagens das cutscenes estão definidos: os looks em `palcos.js` são finais. O 3D das cutscenes e do menu fica escuro e com pouca cor, como na identidade: é um filtro no canvas (`FILTRO` em `identidade.js`) que sai quando a cena termina, então a arena não é afetada.

Ainda para decidir com o responsável:
- os valores de balanceamento dos medidores.

## Como testar

Com um servidor local rodando na raiz do projeto (veja o README), abra `http://localhost:8000/dev/historia.html`.

A página toca cenas, dilemas, conversas e finais, troca o tema da caixa de diálogo e mostra os medidores ocultos para depurar o balanceamento.

Os menus têm a página `http://localhost:8000/dev/menu.html`. Ela faz o caminho completo: menu inicial, prólogo e arena da fase 1, onde o Esc abre a pausa. Com `?arena` a página começa direto na arena, e com `?save` o botão "Continuar" aparece ativo.

Para os testes automáticos da lógica:

```bash
node tests/story.test.mjs
```

## Como escrever conteúdo (`src/data/story.js`)

**Cena** (`CENAS`):

```js
minha_cena: {
  titulo: 'Dia 1 – Laboratório Biovida',            // aparece antes das falas (opcional)
  palco: {
    cenario: 'laboratorio',                         // 'laboratorio' | 'memorial' | 'base' | 'cristo' | 'garagem' | 'homenagem'
    personagens: [P('rafael', -2.5, 0, 'helena')],  // id, x, z e quem ele olha
  },
  falas: [
    { quem: 'rafael', texto: '...' },
    { quem: 'sistema', texto: '...' },              // 'sistema' e 'narradora' não aparecem no palco
    { escolha: { pergunta: '...', opcoes: [
      { texto: '...', efeitos: { helena: 3 }, resposta: [{ quem: 'helena', texto: '...' }] },
    ] } },
  ],
  proxima: 'outra_cena',                            // toca em seguida (opcional)
}
```

**Dilema** (`DILEMAS`, um por fase): tem `titulo`, `palco` (use `palcoBase('quem apresenta', ...outros)`), `falas` (a conversa antes da pergunta), `pergunta` e `opcoes`. A opção 0 é sempre do lado do Marcos, com `doMarcos({...})`, e a 1 do lado da Helena, com `daHelena({...})`. Elas já aplicam +6 para um lado e -3 para o outro. Cada opção tem `recursos`, que a base aplica, e `resposta`, com as reações.

**Conversa da base** (`CONVERSAS[fase].marcos` e `CONVERSAS[fase].helena`): `conversa(quem, falasAlto, falasBaixo)`. Não mexe nos medidores, só mostra em que pé eles estão. O tom é escolhido na hora em que a conversa toca, por `story.tom(quem, fase)`. A régua sobe de 50 na fase 0 até 60 na fase 6, então o tom diz se o jogador está no ritmo de chegar ao final com aquele personagem vivo. Na fase 6 o tom é o mesmo que decide o final. As falas não citam a escolha do dilema, porque a conversa pode tocar antes ou depois dele.

**Medidores:** valores iniciais em `METER_INICIAL` (50). `LIMITE_ALTO` (60) separa "alto" de "baixo". `EVENTOS` e `DESEMPENHO_FASE` definem o que a base e o desempenho nas fases mudam.

O `tests/story.test.mjs` confere se a história tem erro (personagem inexistente, cena que não existe, medidor errado) e se os 4 caminhos do GDD levam aos 4 finais. Rode antes de abrir o Pull Request.

## Contrato com as outras áreas

Quem integra só usa estas chamadas. Ninguém precisa mexer nos arquivos da área 4.

```js
import { StorySystem } from './systems/StorySystem.js';
import { CutsceneScene } from './scenes/CutsceneScene.js';

const story = new StorySystem();             // uma instância para o jogo todo
```

| Quem | Quando | Chamada |
|---|---|---|
| **Área 3 (base)** | O jogador melhora algo | `story.registrar('melhoria_armas')` (veja `EVENTOS` para os nomes) |
| **Área 3 (base)** | Depois de reconquistar a fase | `game.changeScene(new CutsceneScene(game, { story, dilema: fase, onFinish: ({ resultado }) => aplicar(resultado.recursos) }))` |
| **Área 3 (base)** | O jogador fala com o Marcos ou a Helena na base | `game.changeScene(new CutsceneScene(game, { story, conversa: { fase, quem: 'marcos' }, onFinish }))`. Depois, `story.temFlag('conversa_3_marcos')` diz se ela já tocou. Na fase 6, tocar depois do dilema 6. |
| **Área 3 (save)** | Salvar e carregar | `story.salvar()` devolve um objeto simples; `new StorySystem(objeto)` recupera |
| **Área 1 (núcleo)** | Fim de cada fase | `story.registrarFase(estrelas)` |
| **Área 1 (núcleo)** | Ao destruir cada um dos 2 primeiros ninhos da fase (não há mais ondas): escolher 1 de 3 habilidades | `const id = await this.hud.escolherHabilidade(['recarga_rapida', 'incendiaria', 'colete'], { onda })`. Os textos e ícones ficam em `src/ui/EscolhaHabilidade.js` (ids: `recarga_rapida`, `perfurante`, `incendiaria`, `folego`, `curativo`, `colete`; os efeitos e números estão no GDD 4.1). Pare o combate até a promessa voltar. Habilidade nova: mande `{ id, nome, descricao }` em vez do id |
| **Área 1 (núcleo)** | Fim da fase | `hud.showResult({ tipo, rotulo, titulo, motivo, estrelas, reconquista, stats, fases, ganhos, botoes, dica })`, um objeto só (veja `Hud.js`). Na derrota a tela oferece "Tentar de novo" |
| **Área 1 (núcleo)** | Tocar uma cena | `game.changeScene(new CutsceneScene(game, { story, cenas: ['id'], onFinish }))` |
| **Qualquer** | Fim do jogo | `const f = story.resolverFinal(reconquistaTotal)`, depois `new CutsceneScene(game, { story, cenas: f.cenas, onFinish })`. No jogo, `irParaFinal()` do `main.js` faz isso e segue para o placar (`FimScene`) |

`onFinish` é chamado quando a cena acaba. É nele que a área que chamou volta para a sua própria cena. Os nomes dos recursos (`sucata`, `suprimentos`) precisam ser confirmados com a área 3.

### Menus (integração no `main.js`, arquivo compartilhado)

O menu inicial é uma cena (`MenuScene`) com o memorial ao fundo. A pausa é um objeto só para o jogo todo: ela é ligada quando a partida começa e desligada quando sai da arena. Com a pausa aberta, o jogo congela (o laço de animação para e volta com `game.start()`) e as teclas não chegam ao jogo. A pausa também abre sozinha se a aba perde o foco no meio da partida. O fluxo real está no `src/main.js`, e o da página `dev/menu.js` é parecido:

```js
const pausa = new MenuPausa({ game, onReiniciar: () => irParaArena(), onSair: () => irParaMenu() });

function irParaMenu() {
  pausa.desativar();
  game.changeScene(new MenuScene(game, {
    podeContinuar: !!save,                 // existe save
    onNovaCampanha: () => novaCampanha(),  // prólogo, depois irParaMissao()
    onContinuar: () => continuar(lerSave()),
  }));
}
```

O caminho da campanha: `novaCampanha()` toca o prólogo e chama `irParaMissao()`, que abre a `MapaRioScene` (o briefing da missão sorteada, não um seletor de fase) e dali segue para a arena. O `aoVencer` registra o placar da fase; depois da fase 6, `irParaFinal()` resolve o final, toca as cenas e chama `irParaPlacar()` (`FimScene`, com "Nova campanha" e "Menu inicial"). O save existe e o "Continuar" funciona (`systems/Save.js`).

A `ArenaScene` já chama `this.hud.destruir()` no `dispose()`, então o HUD sai da tela junto com a arena.

## Arquivos da área

| Arquivo | O que faz |
|---|---|
| `src/data/story.js` | Personagens, cenas, dilemas, finais e regras dos medidores |
| `src/systems/StorySystem.js` | Medidores, escolhas, finais e save (sem Three.js, testável em Node) |
| `src/ui/DialogueBox.js` | Caixa de diálogo e escolhas. Tema `rio-zero` (identidade) por padrão, mais 3 temas antigos |
| `src/ui/Hud.js` | HUD da arena no visual da identidade (vida, objetivo, ninhos, pontos, banner, ajuda e tela de resultado) |
| `src/ui/identidade.js` | Identidade visual: cores, fontes (Montserrat e Space Grotesk) e as logos. Toda tela da área 4 usa daqui |
| `src/ui/logo/` | Logos oficiais em SVG: `logo-rio-zero.svg` (principal) e `logo-rz.svg` (monograma) |
| `src/ui/Menus.js` | Menu inicial e menu de pausa, com as listas de controles e de créditos |
| `src/ui/EscolhaHabilidade.js` | Tela de escolha de habilidade ao destruir um ninho (3 cartas, teclado e mouse), com os textos e ícones das 6 habilidades do GDD |
| `src/scenes/CutsceneScene.js` | Cena 3D com câmera que foca em quem fala |
| `src/scenes/MenuScene.js` | Fundo do menu inicial: o memorial ao entardecer, com a câmera passeando |
| `src/scenes/FimScene.js` | Placar da campanha depois do final: pontos, estrelas, abates, reconquista e recordes por fase, com Nova campanha e Menu inicial |
| `src/scenes/palcos.js` | Cenários (`laboratorio`, `memorial`, `base`, `cristo`, `garagem` e `homenagem`) e os looks dos personagens (finais). Um palco pode ter o próprio plano aberto (`plano`), como o do Cristo, de baixo para cima |
| `dev/historia.html`, `dev/historia.js` | Página de teste da história |
| `dev/menu.html`, `dev/menu.js` | Página de teste dos menus (fluxo completo até a arena) |
| `dev/hud.html`, `dev/hud.js` | Página de teste do HUD na arena: escolha de habilidade, vida, banner e resultado |
| `tests/story.test.mjs` | Testes automáticos |

Os looks em `palcos.js` são finais (export `LOOKS`).
