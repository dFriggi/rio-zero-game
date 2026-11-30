# Rio Zero – Jogo 3D de Computação Gráfica (UNIFESP)

Jogo 3D em **Three.js**, em grupo: tiro em primeira pessoa no Rio de Janeiro durante um apocalipse zumbi. Planejamento completo, enredo e cronograma em [`docs/GDD.md`](docs/GDD.md).

**Entrega final: 3 de dezembro de 2026.**

## Como rodar

Os módulos ES precisam de um servidor local (abrir o `index.html` com duplo clique **não funciona**). Escolha uma opção:

- **VS Code**: extensão *Live Server* → botão direito no `index.html` → *Open with Live Server*
- **Python**: `python -m http.server 8000` e abra http://localhost:8000
- **Node**: `npx serve`

Precisa de internet na primeira execução (o Three.js é carregado por CDN).

## Controles

| Tecla | Ação |
|---|---|
| WASD | Andar |
| Mouse | Olhar e mirar |
| Botão esquerdo / direito | Atirar / mirar com precisão |
| R | Recarregar (na tela de derrota: tentar de novo) |
| Espaço | Pular |
| Shift / C | Agachar (correndo: deslizar) |
| 1 a 8 / Q / rodinha | Trocar de arma |
| E | Interagir: pegar itens, soltar reféns e o Caramelo, usar a base, finalizar o Vilela |
| F | Lanterna |
| M | Ligar e desligar o som |
| Esc | Pausar |
| Espaço / Enter | Avançar o diálogo |
| 1 a 9 | Escolher uma resposta |

## O que o jogo tem

- **Tiro em primeira pessoa** com 8 armas (besta, pistola, revólver, submetralhadora, escopeta, fuzil, rifle e facão) e acessórios.
- **6 fases no Rio:** Copacabana, Lapa, Santa Teresa, Maracanã, Pão de Açúcar e Cristo Redentor.
  - Cada fase tem missão com objetivo, extração, ondas de zumbis, ninhos e chefes.
  - Cada mapa é montado em código com peças do Rio: orelhão, ônibus, carros, amendoeiras, prédios com um estilo por bairro e o Cristo.
- **Base no Forte:** estações de melhoria, conversas e dilemas com o Marcos e a Helena, que mudam a confiança de cada um.
- **História:** prólogo, o Caramelo (resgatado em Santa Teresa), a luta final com o Vilela no Cristo, que termina com um aperto de E e uma cena de finalização, e 4 finais mais o final parcial.
- **Pontuação:** pontos, estrelas e abates por fase, recorde de cada fase, % de Reconquista e o placar da campanha no fim (`FimScene`).
- **Vitória e derrota** com tela de resultado, tentar de novo e save da campanha.
- **Som** gerado em código (música, ambiente, armas e o murmúrio das falas).

## Estrutura

```
index.html, style.css
src/
├── main.js            # fluxo da campanha: menu, prólogo, base, mapa do Rio, fase, finais e placar
├── core/              # Game (loop e troca de cena), Input, CameraRig, pós-processo, qualidade e som
├── scenes/            # MenuScene, BaseScene, MapaRioScene, ArenaScene, CutsceneScene, FimScene e os palcos das cenas
├── entities/          # Humanoid, Player, Zombie, Caramelo, armas e acessórios
├── systems/           # StorySystem, Missao, WaveSystem, ReconquistaSystem, Pressao, Save, habilidades
├── data/              # fases, zumbis, armas, base e o texto da história (story.js)
├── world/             # Arena e mapas/, kit de peças (kitMapa, ruaRio, cristo, prédios), luzes e texturas procedurais
└── ui/                # HUD, menus e identidade visual
dev/                   # páginas de teste: tudo.html (todas as cenas), vitrine.html (uma peça em 4 ângulos), cena.html
tests/                 # story.test.mjs (node) e mudo.html (o jogo sem som, para testes no navegador)
docs/                  # GDD.md e historia.md
```

**Dica:** fases e zumbis são **dados**. Para criar um zumbi novo, adicione uma entrada em `src/data/zombies.js` e use o nome nas ondas de `src/data/phases.js`.

Para conferir a lógica da história: `node tests/story.test.mjs`.

## Checklist dos requisitos da disciplina

| Requisito | Onde está |
|---|---|
| WebGL via Three.js | `index.html` (importmap) |
| Jogo 3D | FPS de sobrevivência em 6 mapas do Rio |
| 2+ personagens complexos | `src/entities/Humanoid.js` (Rafael, elenco e zumbis articulados), `Caramelo.js` |
| Múltiplas câmeras | `CameraRig.js` (primeira pessoa), câmeras das cutscenes, da base, do mapa do Rio e das apresentações de chefe |
| Projeção perspectiva | `PerspectiveCamera` em todas as cenas |
| Múltiplas fontes de luz | `src/world/lights.js` e os mapas (hemisférica, direcional, pontual, spot, fogo) |
| Múltiplas texturas | `src/world/textures.js`, `texturasDetalhe.js`, `texturasPredio.js` (procedurais, em canvas) |
| Movimentação e controles | `Player.js`, `Input.js` |
| Interações e regras | colisão (`Arena.js`, `kitMapa.js`), proximidade com a tecla E (`Missao.js`, `ArenaScene.js`) |
| Pontuação | HUD, `ReconquistaSystem.js`, recordes em `StorySystem.js`, `FimScene.js` |
| Objetivo e conclusão | missão de cada fase, vitória e derrota com tentar de novo, os finais e o placar da campanha |

## Git para o grupo

### Primeira vez (quem criou o repositório)
```bash
git init
git add .
git commit -m "Base do projeto"
git branch -M main
git remote add origin https://github.com/USUARIO/NOME-DO-REPO.git
git push -u origin main
```
Depois: GitHub → *Settings → Collaborators* → adicionar os colegas.

### Demais integrantes
```bash
git clone https://github.com/USUARIO/NOME-DO-REPO.git
```

### Fluxo de trabalho de cada pessoa
```bash
git checkout main && git pull          # sempre atualizar antes de começar
git checkout -b minha-tarefa           # uma branch por tarefa
# ...editar arquivos...
git add .
git commit -m "Descrição do que fiz"
git push -u origin minha-tarefa        # depois abrir o Pull Request no GitHub
```

### Regras combinadas
1. Ninguém dá push direto na `main`; tudo entra por Pull Request.
2. Cada pessoa cuida de uma área (veja a divisão no GDD) para evitar conflitos.
3. Commits pequenos e com mensagem clara.
4. Antes de abrir o PR, rodar o jogo e conferir que não quebrou.

## Publicar o jogo

O jogo é estático e está publicado na **Vercel** (projeto `rio-zero`). O `.vercelignore` deixa de fora os testes e o material de desenvolvimento. Para publicar de novo: `vercel --prod` na raiz do repositório.
