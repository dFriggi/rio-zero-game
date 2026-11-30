# RIO ZERO – Documento de Design do Jogo (GDD)

> Nome provisório. Jogo 3D em Three.js para Computação Gráfica (UNIFESP). Entrega final: **3 de dezembro de 2026**.
> Tudo marcado com **[DECISÃO]** foi uma escolha minha para destravar o projeto e pode ser mudado pelo grupo.

---

## 1. Visão geral

**Gênero:** ação com tiro automático estilo *Archero*, em arenas fixas, com uma base andável entre as fases (hub) e gestão da cidade. *No jogo atual: tiro em primeira pessoa com mira manual, em mapas abertos de cada ponto turístico; a base também é em primeira pessoa.*
**Modo:** apenas história (campanha de 6 fases).
**Premissa:** um vazamento de uma cepa experimental num laboratório no Rio de Janeiro transforma a cidade em zona de infectados. O jogador é Rafael Duarte, que no futuro será lembrado como o líder da Reconquista do Rio.
**Duração estimada:** 35 a 50 minutos de campanha.

**Pilares**
1. **Combate simples e legal:** parar para atirar, andar para desviar (Archero). *No jogo atual: mirar e atirar em primeira pessoa.*
2. **O Rio como personagem:** cada fase é um ponto turístico reconquistado, e a base cresce visivelmente.
3. **Decisões que pesam:** o que você faz na base muda o combate, os aliados e o final.

---

## 2. Enredo

### 2.1 Narrativa em moldura
O jogo abre em **2041**, na inauguração do Memorial da Reconquista, na Praça Mauá. Uma narradora idosa (Helena, ou outra voz, conforme o final) diz: *"Todo mundo conhece o nome dele. Pouca gente sabe o que custou."* O jogo inteiro é o flashback do **Dia 1 ao Dia 90**. No final, a mesma cena do memorial volta, mudada pelas suas escolhas.

### 2.2 Personagens principais

| Personagem | Papel | Resumo |
|---|---|---|
| **Rafael Duarte** (jogador) | Protagonista | 29 anos, ex-atleta de tiro com arco, segurança noturno do Laboratório Biovida. Calado, teimoso, carrega a culpa de ter estado de plantão na noite do vazamento. |
| **Marcos "Marcão" Tavares** | Braço direito | 38 anos, ex-militar e chefe de segurança do laboratório. Leal, direto, sente que deve a vida a Rafael. Vira o comandante de campo. |
| **Dra. Helena Braga** | Namorada | 30 anos, microbióloga da Biovida. Percebeu cedo que a cepa foi alterada e sabe como produzir o antídoto. Vira o cérebro da operação. |
| **Zeca** | Armeiro / técnico | 19 anos, mecânico de moto, improvisa armas e eletricidade na base. Alívio cômico. |
| **Dona Cida** | Moral da base | 62 anos, cozinheira do Mercado de São Sebastião, cuida dos civis. Dá os dilemas morais mais humanos. |
| **Dr. Augusto Vilela** | Antagonista | Diretor da Biovida. Vendeu a cepa G-7 como arma biológica para um comprador estrangeiro e escondeu o vazamento. No fim, se injeta o protótipo e vira o **Paciente Zero Alfa**. |

### 2.3 Infecção: **Cepa G-7 ("Guanabara")**
Reanima corpos em minutos e fica mais agressiva em locais cheios e quentes. **[DECISÃO]** Ela evolui a cada região, e é por isso que os zumbis mudam de visual e de força ao longo do jogo.

### 2.4 Resumo por ato

**Prólogo – Dia 1, Laboratório Biovida (tutorial)**
Rafael acorda com os alarmes. Corredor escuro, primeiros infectados, primeiras flechas (tutorial de movimento e tiro). Ele encontra Helena presa na sala de pesquisa e Marcos no refúgio da segurança. Helena entrega um pendrive: *"Se eu morrer, isso é a cura."* Os três fogem para Copacabana.

**Ato I – Fugir e se firmar (Fases 1 e 2)**
- **Fase 1 – Copacabana.** Primeira base: o Forte de Copacabana, que vira o hub. Rafael conhece Zeca e Dona Cida. Marcos assume a defesa.
- **Fase 2 – Lapa.** Os Arcos da Lapa viram corredor de resgate. Sobreviventes pedem abrigo e surge o primeiro dilema de gestão. Helena começa a testar um soro com sangue de infectados.

**Ato II – Tomar a cidade (Fases 3 e 4)**
- **Fase 3 – Santa Teresa.** Ladeiras e a Escadaria Selarón. Helena descobre que a cepa foi alterada de propósito e o nome de Vilela aparece. Marcos quer ir atrás dele já. Helena pede paciência. O grupo racha pela primeira vez.
- **Fase 4 – Maracanã.** O estádio vira hospital e centro de comando. Pico de tensão entre os três e primeira grande perda de aliados (civis) que depende do seu desempenho.

**Ato III – A última subida (Fases 5 e 6)**
- **Fase 5 – Pão de Açúcar.** O bondinho tem a torre de comunicação. Helena precisa dela para transmitir a fórmula. Marcos lidera o ataque e Rafael cobre.
- **Fase 6 – Cristo Redentor.** Vilela se esconde no Corcovado com o protótipo. Batalha final, transmissão da cura e o momento do sacrifício (ver finais).

### 2.5 Evolução dos relacionamentos
Dois medidores ocultos aparecem como "cenas" e diálogos, nunca como barra na tela:

- **Confiança de Marcos (0–100):** sobe quando você investe em armamento e treino, cumpre as missões dele e termina fases sem perder muita vida. Cai se você ignora o plano dele ou deixa a base desprotegida.
- **Vínculo com Helena (0–100):** sobe quando você investe em pesquisa e enfermaria, protege civis e escolhe o caminho cuidadoso. Cai se você a deixa de lado ou joga com a vida de inocentes.

Cada fase tem 1 cena de base para cada um dos dois (conversa, discussão ou momento de calma). O tom da cena muda conforme o valor.

---

## 3. Finais

O **desempenho nas fases** (estrelas, Reconquista %) e as **decisões na base** alimentam os dois medidores acima. No clímax do Cristo, uma cena de sacrifício é resolvida por eles:

| Condição | Final |
|---|---|
| Confiança de Marcos **alta** e Vínculo com Helena **alto** | **Final Verdadeiro:** todos vivem, a cura é transmitida, o Memorial tem os três juntos. |
| Confiança de Marcos **baixa** e Vínculo com Helena **alto** | **Marcos morre** segurando a escada do Cristo para Rafael e Helena subirem. |
| Confiança de Marcos **alta** e Vínculo com Helena **baixo** | **Helena morre** ao ficar na antena para terminar a transmissão. |
| Ambos **baixos** | **Final Amargo:** a cidade é reconquistada, mas Rafael perde os dois. Ele é o líder que ninguém acompanha. |

**Regra extra:** se a **Reconquista total** terminar abaixo de 60%, a transmissão falha e todos os finais viram a versão "cidade parcialmente reconquistada" (créditos mudam, tom mais sombrio). **[DECISÃO]**
Limites numéricos iniciais: "alto" = 60 ou mais, "baixo" = menos de 60. Ajustar no teste.

---

## 4. Estrutura do jogo (loop)

```
BASE (andável)  →  Decisões e melhorias  →  Escolhe a fase no mapa do Rio
      ↑                                                  ↓
Resultado (estrelas, Reconquista %, recursos)  ←  ARENA (ondas de zumbis + chefe)
```

*No jogo atual: as fases são sequenciais. O mapa do Rio (`MapaRioScene`) é o briefing que mostra a missão sorteada da fase, não um seletor. Cada fase é uma missão (objetivo e depois extração) em vez de ondas.*

### 4.1 Combate (estilo Archero, arena fixa por fase)

> **No jogo atual:** o combate é em primeira pessoa, com mira manual (o mouse trava na tela, o botão esquerdo atira e o direito mira). Não há mais ondas (`WaveSystem.js` só povoa o mapa no começo): cada fase é uma missão, com objetivo e depois extração. Ninhos geram hordas, e as habilidades (1 entre 3) vêm dos 2 primeiros ninhos destruídos. Mini-chefes só nas fases 3 e 5. As partes abaixo registram o plano original.
- **Mover:** WASD ou setas. **Atirar:** automático, só quando o personagem está parado, mirando o inimigo mais próximo.
- **Ondas:** de 3 a 5 por fase, com chefe nas fases 2, 4 e 6 e mini-chefe nas demais. **[DECISÃO]** *No jogo atual: sem ondas; chefes nas fases 2, 4 e 6 e mini-chefes só nas fases 3 e 5.*
- **Evolução durante a fase:** ao fim de cada onda (*no jogo atual: ao destruir cada um dos 2 primeiros ninhos*), escolher 1 entre 3 habilidades temporárias, que valem até o fim da fase. Elas são realistas e pequenas, para ajudar sem deixar o jogo fácil, e algumas têm custo. Cada uma só pode ser escolhida uma vez por fase:
  - **Recarga rápida:** atira 15% mais rápido.
  - **Tiro perfurante:** o tiro atravessa um zumbi e chega no de trás com metade do dano.
  - **Munição incendiária:** quem é atingido queima por 3 s, mas a recarga fica 10% mais lenta.
  - **Fôlego:** corre 10% mais rápido.
  - **Curativo improvisado:** cura 25% da vida na hora, sem aumentar a vida máxima.
  - **Colete improvisado:** 15% menos dano recebido, mas 5% mais lento.

  Os textos e ícones ficam em `src/ui/EscolhaHabilidade.js`; os números acima têm que bater com o efeito no jogo.
- **Armas (permanentes, melhoradas na base):** Besta improvisada → Pistola → Escopeta → Fuzil. Todas disparam projéteis (leve de implementar). *No jogo atual: 8 armas (besta, pistola, revólver, submetralhadora, escopeta, fuzil, rifle e facão), liberadas por peças (`src/data/armas.js`) e com acessórios.*
- **Aliados em combate:** Marcos dá tiros de cobertura e Helena cura ao longo da fase. Os dois ficam mais fortes com o medidor correspondente. *No jogo atual: nenhum aliado luta; só o cachorro Caramelo acompanha, nas fases 3 a 5.*
- **Obstáculos:** cada arena tem elementos do cenário (carros, barracas, caixas) que bloqueiam tiros e movimento.

### 4.2 Zumbis (mais fortes e diferentes a cada região)

| Fase | Tipo novo | Visual (low-poly em código) | Comportamento |
|---|---|---|---|
| 1 Copacabana | **Caminhante** | Turista: roupa de praia, pele cinza, andar torto | Lento, ataque corpo a corpo |
| 2 Lapa | **Folião** | Fantasia e confete, olhos vermelhos | Rápido, em grupos |
| 3 Santa Teresa | **Cuspidor** | Pescoço inchado, bolhas verdes | Atira ácido à distância |
| 4 Maracanã | **Torcedor Bruto** | Camisa rasgada, corpo grande e blindado | Lento, muita vida, investida |
| 5 Pão de Açúcar | **Explosivo** | Corpo inchado, brilho laranja | Corre e explode perto do jogador |
| 6 Cristo Redentor | **Alfa** | Cristais vermelhos nas costas | Rápido, forte, invoca outros |

Cada fase reaproveita os tipos anteriores com mais vida e dano, então a dificuldade sobe de forma natural.

**Chefes [DECISÃO]**
- Fase 2: **Mestre-Sala** (dança, ataque em arco).
- Fase 4: **Capitão da Torcida** (gigante, onda de choque).
- Fase 6: **Paciente Zero Alfa / Dr. Vilela** (3 fases de luta).

### 4.3 Base / hub (andável, visualmente viva)
Entre as fases, o jogador anda livremente por uma **área segura** cujo tamanho depende da Reconquista %:

- **Muralha de segurança:** sobe de nível, aumenta a Segurança da base.
- **Bancada do Zeca:** melhorar armas e dano.
- **Enfermaria da Helena:** vida máxima, cura de aliados, pesquisa da cura.
- **Quadro de comando do Marcos:** treino de aliados e escolha de missões. *No jogo atual: "Comando do Marcos", onde fica a melhoria da muralha (`melhoria_muralha`).*
- **Cozinha da Dona Cida:** moral dos civis, bônus de resistência.
- **Mapa do Rio:** escolhe a próxima fase e mostra a Reconquista %. *No jogo atual: briefing da missão sorteada; as fases seguem em sequência.*

**Visualização da área segura [DECISÃO]:** ao vencer uma fase, a base ganha novos prédios, luzes e civis circulando, e um **círculo de luz no chão** cresce até o novo raio. Dá pra ver o progresso só andando.

### 4.4 Gestão e decisões
Cada fase termina com **1 dilema** na base. O jogador decide como usar os recursos (**Sucata** e **Suprimentos**) e a escolha melhora uma área e mexe nos medidores de relacionamento.

| Fase | Dilema (exemplo) |
|---|---|
| 1 | Gastar os primeiros suprimentos em **armas** ou em **remédios** |
| 2 | **Aceitar** os sobreviventes (mais moral, menos suprimento) ou **recusar** |
| 3 | Missão de **resgate arriscada** (Marcos) ou **proteger a pesquisa** (Helena) |
| 4 | Usar o Maracanã como **base de defesa** ou como **hospital** |
| 5 | Religar a energia da **torre de comunicação** ou reforçar a **muralha** |
| 6 | Decisão final antes do Cristo: quem fica à frente da equipe de ataque |

### 4.5 Reconquista % e pontuação
Cada fase vale uma parcela da cidade e o desempenho define quanto dela você realmente conquista:

| Fase | Peso na cidade |
|---|---|
| 1 Copacabana | 10% |
| 2 Lapa | 15% |
| 3 Santa Teresa | 15% |
| 4 Maracanã | 20% |
| 5 Pão de Açúcar | 20% |
| 6 Cristo Redentor | 20% |

**Desempenho da fase (0–100%)** = abates (40%) + vida restante (30%) + tempo (20%) + civis salvos/objetivo extra (10%).
**Reconquista da fase** = peso × desempenho. A pontuação final do jogador soma os pontos de abate, estrelas (1 a 3 por fase) e a Reconquista total.

---

## 5. Requisitos da disciplina: como o projeto atende

| Requisito | Como aparece no jogo |
|---|---|
| **WebGL / Three.js** | Todo o jogo em Three.js |
| **Jogo 3D** | Versão 3D simplificada de Archero com tema próprio |
| **2+ personagens complexos** | Rafael, Marcos, Helena, Zeca, Dona Cida e 6 tipos de zumbi + chefes, todos compostos por várias partes articuladas |
| **Múltiplas câmeras** | (1) Base: terceira pessoa. (2) Combate: top-down inclinada fixa. (3) Cutscenes: câmera cinematográfica. (4) Introdução de chefe e mapa do Rio. *No jogo atual: base e combate em primeira pessoa; cutscenes e briefing do mapa com câmera própria.* |
| **Projeção perspectiva** | Todas as câmeras são `PerspectiveCamera` |
| **Múltiplas fontes de luz** | Sol/Lua por fase (direcional), postes e tochas (pontuais), holofotes (spot), fogo e explosões, luz ambiente |
| **Múltiplas texturas** | Calçadão de Copacabana (ondas preto e branco), asfalto, paralelepípedo, tijolo, concreto do estádio, grama, madeira, metal do bondinho, areia (*a textura de areia não é usada no jogo atual*) |
| **Jogabilidade** | Movimento, tiro automático, desvio, habilidades. *No jogo atual: mira manual em primeira pessoa.* |
| **Pontuação** | Pontos, estrelas e Reconquista % |
| **Objetivo / conclusão** | Reconquistar o Rio e chegar a um dos 4 finais |

---

## 6. Arquitetura técnica

Evolução da base já criada. Tudo continua em Three.js, sem dependência de arquivos de arte.

> **No jogo atual**, o que existe de fato em `src/` é a árvore abaixo. A árvore do plano original (mais adiante) não foi seguida em alguns pontos: o save é `systems/Save.js` (não existe `core/Save.js`), o som é `core/Som*.js` (não existe `core/Audio.js`), o mapa é `scenes/MapaRioScene.js` (não existe `MapScene.js`), os chefes saem de `Zombie.js` com dados em `data/zombies.js` (não existem `Boss.js` nem `Ally.js`) e as melhorias ficam em `data/base.js` (não existem `UpgradeSystem.js` nem `data/upgrades.js`).

```
src/
├── main.js                # fluxo: menu, prólogo, missão, arena, final, placar
├── core/
│   ├── Game.js, Input.js, CameraRig.js, PosProcesso.js, qualidade.js
│   └── Som.js, SomAmbiente.js, SomBanco.js, SomMusica.js
├── scenes/
│   ├── BaseScene.js       # hub andável (primeira pessoa)
│   ├── ArenaScene.js      # combate
│   ├── CutsceneScene.js   # diálogos e câmera cinematográfica
│   ├── MapaRioScene.js    # briefing da missão da fase
│   ├── MenuScene.js, FimScene.js
│   └── palcos.js          # cenários das cutscenes (laboratorio, memorial, base, cristo, garagem, homenagem)
├── entities/
│   ├── Player.js, Humanoid.js, Caramelo.js
│   ├── Zombie.js          # tipos de zumbi e chefes (dados em data/zombies.js)
│   ├── Arma.js, Projectile.js
│   └── ...
├── systems/
│   ├── Missao.js          # objetivo, ninhos, extração, chefe final
│   ├── Pressao.js, WaveSystem.js (só povoa o mapa)
│   ├── SkillSystem.js     # habilidades temporárias
│   ├── StorySystem.js     # diálogos, medidores e placar
│   ├── ReconquistaSystem.js
│   └── Save.js            # localStorage
├── data/
│   ├── phases.js          # 6 fases
│   ├── zombies.js, armas.js, acessorios.js
│   ├── story.js           # falas, dilemas, finais
│   └── base.js            # estações e melhorias da base
├── world/                 # cenários procedurais; mapas/*.js, kitMapa.js, ruaRio.js, cristo.js
└── ui/                    # HUD, diálogos, menus
```

**Árvore do plano original (referência):**

```
src/
├── main.js                # inicia o jogo
├── core/
│   ├── Game.js            # máquina de estados: MENU, BASE, ARENA, CUTSCENE, RESULTADO, FINAL
│   ├── Input.js           # teclado
│   ├── Save.js            # localStorage (progresso, medidores, upgrades)
│   └── Audio.js           # opcional
├── scenes/
│   ├── BaseScene.js       # hub andável
│   ├── ArenaScene.js      # combate por ondas
│   ├── CutsceneScene.js   # diálogos e câmera cinematográfica
│   └── MapScene.js        # mapa do Rio / escolha de fase
├── entities/
│   ├── Player.js          # Rafael
│   ├── Ally.js            # Marcos, Helena
│   ├── Zombie.js          # tipos de zumbi (dados em data/zombies.js)
│   ├── Boss.js
│   └── Projectile.js
├── systems/
│   ├── WaveSystem.js
│   ├── SkillSystem.js     # habilidades temporárias
│   ├── UpgradeSystem.js   # melhorias da base
│   ├── StorySystem.js     # diálogos e medidores
│   └── ReconquistaSystem.js
├── data/
│   ├── phases.js          # 6 fases: pesos, ondas, tipos, cenário
│   ├── zombies.js
│   ├── story.js           # falas, dilemas, finais
│   └── upgrades.js
├── world/                 # cenários procedurais de cada ponto turístico
└── ui/                    # HUD, diálogos, menus
```

**Princípio:** fases, zumbis, falas e melhorias são **dados** (arquivos em `data/`), então o grupo adiciona conteúdo sem mexer na lógica.

---

## 7. Divisão de trabalho (sugestão para até 5 pessoas)

> **No jogo atual**, alguns arquivos citados abaixo mudaram: não existem `core/Save.js`, `Boss.js`, `UpgradeSystem.js` nem `Ally.js`. A árvore da seção 6 mostra onde cada coisa foi parar (save em `systems/Save.js`, melhorias em `data/base.js`, chefes em `Zombie.js`).

| Pessoa | Responsabilidade principal | Arquivos |
|---|---|---|
| **A – Núcleo e combate do jogador** | Estados do jogo, input, movimento, tiro automático, câmera de combate, colisão | `core/`, `Player.js`, `Projectile.js` |
| **B – Inimigos e chefes** | IA dos zumbis, ondas, chefes, balanceamento | `Zombie.js`, `Boss.js`, `WaveSystem.js`, `data/zombies.js` |
| **C – Base e gestão** | Hub andável, melhorias, dilemas, Reconquista %, save | `BaseScene.js`, `UpgradeSystem.js`, `ReconquistaSystem.js`, `Save.js` |
| **D – História e interface** | Diálogos, cutscenes, medidores, finais, HUD e menus | `StorySystem.js`, `CutsceneScene.js`, `ui/`, `data/story.js` |
| **E – Arte procedural** | Personagens e zumbis em low-poly, texturas, luzes, cenários dos pontos turísticos | `characters`, `textures`, `lights`, `world/` |

Se forem menos de 5, as funções D e E (ou B e C) se juntam.

---

## 8. Cronograma até 3 de dezembro

| Semana | Período | Meta | Entrega verificável |
|---|---|---|---|
| **1** | 22/10 – 29/10 | Fundação | Repositório criado, estados do jogo, Rafael andando e atirando em arena de teste, 2 câmeras |
| **2** | 30/10 – 05/11 | Combate completo | Fase 1 (Copacabana) jogável: Caminhante, ondas, vida, habilidades, resultado |
| **3** | 06/11 – 12/11 | Base e gestão | Hub andável, 3 melhorias funcionando, Reconquista %, save |
| **4** | 13/11 – 19/11 | História | Prólogo, diálogos, Marcos e Helena, fases 2 e 3, zumbis Folião e Cuspidor |
| **5** | 20/11 – 26/11 | Conteúdo restante | Fases 4, 5 e 6, 3 chefes, 4 finais |
| **6** | 27/11 – 03/12 | Polimento | **Congelar funcionalidades em 27/11**, testes, balanceamento, bugs, ensaio da apresentação |

**Regra de ouro:** ter um jogo **completo e jogável do início ao fim** já na semana 5, mesmo com arte simples. Polir depois.

**Plano B se o tempo apertar [DECISÃO]:** cortar primeiro Pão de Açúcar e Santa Teresa (a campanha vira 4 fases), depois reduzir os finais de 4 para 3. Combate, base e pontuação nunca saem.

---

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Escopo grande para 6 semanas | Dados separados da lógica, plano B de corte, jogo completo na semana 5 |
| Conflitos de Git | Cada pessoa em seu conjunto de arquivos, Pull Requests, commits pequenos |
| Desempenho com muitos zumbis | Limite de inimigos em tela, geometrias e materiais reaproveitados |
| Conteúdo violento | Efeitos de impacto estilizados, sem sangue explícito (facilita a apresentação em sala) |

---

## 10. Decisões confirmadas e pendências

**Confirmado (22/10)**
- Enredo aprovado (Helena, Marcos, Vilela e os 4 finais).
- Nome **Rio Zero** serve por enquanto, pode mudar depois.
- Trilha e efeitos sonoros ficam para uma etapa posterior, depois do visual e da jogabilidade.
- Grupo com **6 pessoas**.

**Pendências**
1. O enunciado da disciplina diz **"até 5 componentes no grupo"**. Confirmar com o professor se 6 é aceito ou se alguém precisa sair do grupo, e só então fechar a divisão de trabalho (seção 7).
2. Definir quem é responsável por cada área (seção 7).
