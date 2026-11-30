# Rio Zero · Entrega final: o jogo completo

Computação Gráfica · UNIFESP · 3 de dezembro de 2026

| Integrante | RA |
| --- | --- |
| Felipe Pinto Zanata | 176287 |
| Davi Gonçalves Friggi | 176479 |
| João Pedro Soldera Snabaitis Markues | 176531 |
| João Pedro Navarro Okita | 176530 |
| João Pedro Carneiro da Costa | 176528 |
| Guilherme Pombo Takayama Augusto | 176500 |

<p><img src="prints/final/01-menu.jpg" width="100%" alt="Menu inicial do Rio Zero"></p>

*O menu inicial, com o memorial da Praça Mauá ao fundo.*

## 1. Como executar

Como nas entregas anteriores, o projeto precisa de um servidor local, porque os módulos ES não abrem com duplo clique:

```bash
python -m http.server 8000
```

Depois, abra `http://localhost:8000` e escolha **Novo jogo**. Na primeira execução é preciso internet, porque o three.js vem por CDN. O jogo salva sozinho no navegador. O menu também carrega e grava o save num arquivo `.json`.

| Tecla | Ação |
| --- | --- |
| **W A S D** | Andar |
| **Mouse** | Olhar e mirar |
| **Clique esquerdo / direito** | Atirar / mirar com precisão |
| **R** | Recarregar (na derrota: tentar de novo) |
| **Espaço** | Pular |
| **Shift** ou **C** | Agachar. Correndo, desliza |
| **1 a 8**, **Q** ou rodinha | Trocar de arma |
| **E** | Interagir: pegar itens, soltar reféns e o Caramelo, usar a base, finalizar o Vilela |
| **F** | Lanterna |
| **M** | Liga e desliga o som |
| **Esc** | Pausa |
| **Espaço** ou **Enter** | Avançar o diálogo |
| **1 a 9** | Escolher uma resposta no dilema |
| **H** (na fase) | Modo apresentação, com o painel das entregas 2 e 3 |

## 2. Da entrega 4 ao jogo final

A entrega 4 tinha uma partida: a orla de Copacabana, três ondas, duas armas e a pontuação. A entrega final é a campanha inteira descrita na proposta: seis bairros do Rio, uma base entre as fases, a história com escolhas e quatro finais.

| | Entrega 4 | Entrega final |
| --- | --- | --- |
| Jogo | Uma partida de três ondas | Campanha de 6 fases, do prólogo ao final, com placar da campanha |
| Fases | Copacabana | Copacabana, Lapa, Santa Teresa, Maracanã, Pão de Açúcar e Cristo Redentor |
| Objetivo | Sobreviver às ondas | Missão sorteada (resgate, amostras, caça ou rádio) e extração |
| Armas | Besta e pistola | 8 armas e 8 acessórios, escolhidos no portão da base |
| Inimigos | Caminhante | 6 tipos de zumbi e 4 chefes, cada um com um jeito de lutar |
| Entre as fases | Nada | Base andável no Forte de Copacabana, com 4 estações e melhorias |
| História | Nenhuma | Prólogo, cutscenes dirigidas, dilemas, medidores de Marcos e Helena e 4 finais |
| Som | Gerado em código | Gerado em código, música adaptativa e narração dublada nas cutscenes |
| Código | 5,2 mil linhas em 25 arquivos | 29 mil linhas em 93 arquivos |

## 3. O ciclo da campanha

Cada dia de campanha segue o mesmo ciclo:

1. **Briefing no mapa do Rio.** Uma carta tática mostra a cidade tomada, o Forte e a rota até o bairro. O painel explica por que ir até lá e qual é a missão sorteada.
2. **A fase.** O Rafael entra no bairro, cumpre o objetivo, destrói ninhos e chega à extração.
3. **O resultado.** O jogo calcula o desempenho (abates 40%, vida 30%, tempo 20%, objetivo extra 10%), dá de 1 a 3 estrelas e soma a Reconquista da cidade.
4. **O dilema.** Marcos e Helena discordam sobre o próximo passo, e o jogador escolhe quem apoia.
5. **A base.** O Rafael anda pelo Forte, conversa com o grupo e investe Sucata e Suprimentos nas estações.

<p>
<img src="prints/final/03-mapa-rio.jpg" width="49%" alt="Briefing no mapa do Rio">
<img src="prints/final/20-base.jpg" width="49%" alt="Base no Forte de Copacabana">
</p>

*À esquerda, o briefing da missão no Maracanã. À direita, a base no Forte de Copacabana.*

| Fase | Bairro | Zumbis novos | Chefe |
| --- | --- | --- | --- |
| 1 | Copacabana | Caminhante (turista infectado) | |
| 2 | Lapa | Folião | |
| 3 | Santa Teresa | Cuspidor | A Matriarca |
| 4 | Maracanã | Torcedor Bruto | Capitão da Torcida |
| 5 | Pão de Açúcar | Explosivo | O Inchado |
| 6 | Cristo Redentor | Alfa | Dr. Augusto Vilela (chefe final) |

<p>
<img src="prints/final/10-fase-copacabana.jpg" width="32%" alt="Copacabana">
<img src="prints/final/11-fase-lapa.jpg" width="32%" alt="Lapa">
<img src="prints/final/12-fase-santa-teresa.jpg" width="32%" alt="Santa Teresa">
<img src="prints/final/13-fase-maracana.jpg" width="32%" alt="Maracanã">
<img src="prints/final/14-fase-pao-de-acucar.jpg" width="32%" alt="Pão de Açúcar">
<img src="prints/final/15-fase-cristo.jpg" width="32%" alt="Cristo Redentor">
</p>

*As seis fases, na ordem da campanha.*

## 4. Combate

O combate continua em primeira pessoa, como na entrega 4, e ganhou peso:

- **Armas.** Besta improvisada, pistola 9 mm, revólver .38, submetralhadora de garagem, escopeta de cano serrado, fuzil velho, rifle de caça e facão. Cada uma tem pente, recarga, cadência, recuo e dispersão próprios. Os modelos são feitos em código e parecem armas improvisadas num Rio em colapso: fita isolante, abraçadeira, madeira lascada.
- **Acessórios.** Mira de ponto vermelho, luneta 4x, silenciador, compensador, pente estendido, carregador rápido, laser e empunhadura, um por encaixe. São achados pelos mapas.
- **Medo e pressão.** Reforços surgem perto do Rafael, de preferência pelas costas e fora da vista. O golpe pode virar um agarrão, e o jogador aperta E para se soltar.
- **Impacto sem sangue.** Faíscas, poeira, rastro das balas, uma parada curta no acerto e tremor da câmera.
- **Habilidades.** Cada ninho destruído deixa o jogador escolher uma habilidade entre três, que vale até o fim da fase.

Cada zumbi avisa o golpe erguendo os braços, com os olhos acesos, e tem um jeito de lutar: o Cuspidor lança ácido em arco, que deixa uma poça; o Explosivo estoura perto do Rafael; os chefes têm barra de vida, apresentação e fases, com onda de choque e cristais que brotam do chão.

<p><img src="prints/final/35-vilela-chefe.jpg" width="100%" alt="Dr. Vilela, o chefe final"></p>

*O Dr. Augusto Vilela, o chefe final, no alto do Corcovado.*

## 5. Base e gestão

A base fica no Forte de Copacabana e é andável em primeira pessoa. Cada estação tem um responsável e uma melhoria:

| Estação | Responsável | O que melhora |
| --- | --- | --- |
| Bancada do Zeca | Zeca | Armas e acessórios |
| Enfermaria da Helena | Helena | Vida |
| Comando do Marcos | Marcos | Defesa e saída em missão |
| Cozinha da Dona Cida | Dona Cida | O grupo inteiro |

As melhorias custam Sucata e Suprimentos, ganhos nas fases. O abrigo cresce com a Reconquista: novos prédios, luzes e civis circulando. No portão, a tela de equipamento deixa levar duas armas e escolher o acessório de cada encaixe.

## 6. História, escolhas e finais

O jogador é o Rafael Duarte. Com a médica Helena e o ex-segurança Marcos, ele sai da Biovida no prólogo e passa 90 dias retomando o Rio até chegar ao Cristo Redentor, onde está o Dr. Vilela. No caminho, resgata o Caramelo, um vira-lata, em Santa Teresa.

<p>
<img src="prints/final/02-prologo.jpg" width="49%" alt="Prólogo no laboratório">
<img src="prints/final/22-caramelo.jpg" width="49%" alt="Cena na base">
</p>

*Cutscenes com câmera dirigida: o prólogo no laboratório e uma cena na base.*

As cutscenes escolhem um plano para cada fala (aberto, close, por cima do ombro, contra-plongée nas falas fortes), sempre com a câmera em movimento lento. Os personagens têm pose com apoio (sentado num caixote, encostado numa pilastra), gestos de quem fala e reações de quem escuta. Mais de 250 falas foram dubladas, uma voz por personagem, e a boca mexe no ritmo do áudio.

### Os medidores e os finais

Marcos e Helena têm um medidor de confiança escondido, que começa em 50. Quem chega a 60 volta vivo do Corcovado:

| O que muda o medidor | Quanto |
| --- | --- |
| Apoiar o personagem num dilema | +6 para ele, −3 para o outro |
| Escolhas do prólogo | +3 |
| Cada nível da estação dele na base | +2 |
| Cozinha da Dona Cida | +1 para os dois |

Com os dois medidores, saem quatro finais: o verdadeiro (os dois voltam), o Marcos morre, a Helena morre e o final amargo. No Corcovado, a narração vira ação: a horda sobe a escadaria, o Vilela Alfa fica caído no meio da plataforma, quem fica para trás segura a escada ou a antena, e o sol nasce quando o sinal de rádio sai.

<p>
<img src="prints/final/30-final-vilela-caido.jpg" width="49%" alt="Vilela caído no Corcovado">
<img src="prints/final/31-final-marcos-escada.jpg" width="49%" alt="Marcos segura a escadaria">
</p>

*O final no Corcovado: o Vilela caído e o Marcos segurando a escadaria.*

Depois do final vem o placar da campanha, com o quadro **"Por que esse final"**: ele mostra o medidor de cada um, de onde vieram os pontos e quanto faltou para 60. Por último aparece a tela de agradecimento, com o nome do grupo.

<p>
<img src="prints/final/33-placar-por-que.jpg" width="49%" alt="Placar com o quadro Por que esse final">
<img src="prints/final/34-agradecimento.jpg" width="49%" alt="Tela de agradecimento">
</p>

## 7. Personagens

Todos os personagens são montados em código pelo construtor de humanoides (`src/entities/Humanoid.js`), um grupo de peças em que os braços e as pernas são encadeados (ombro → cotovelo → mão, quadril → joelho → pé), para girar cada articulação a partir da anterior. Cada um tem figurino com história: o Rafael com barba rala, curativo, arco e aljava; o Marcos com colete gasto e rádio; a Helena com jaleco, óculos e estetoscópio; o Zeca com óculos de solda e chave inglesa; a Dona Cida com avental de farinha; o Vilela de terno de risca de giz e caneta injetora. Os zumbis usam a mesma base com o visual de cada tipo por cima: fantasia de folião, pescoço inchado do Cuspidor, placas do Torcedor, barriga de gás do Explosivo e cristais do Alfa.

O andar acompanha a velocidade de verdade (o pé não escorrega), com quadril e ombros girando ao contrário e o joelho dobrando na hora certa. O Caramelo também é feito em código, com corpo em cápsula, orelhas caídas e rabo de dois segmentos.

## 8. Cenários, luzes e texturas

Os seis mapas são montados com um kit de peças do Rio (`src/world/kitMapa.js`): prédios onde dá para entrar, carros, ônibus, orelhões, amendoeiras, mesas de bar, barricadas, barris com fogo e lixo. Cada bairro tem o seu estilo de prédio: sobrados na Lapa, modernistas em Copacabana, art déco no Pão de Açúcar e concreto aparente no Corcovado.

A luz dos postes, do fogo e das janelas é **assada** na carga (`src/world/iluminacaoAssada.js`): em vez de dezenas de luzes calculadas a cada pixel, ela é gravada uma vez nos vértices e num mapa de luz no chão. As texturas da entrega 3 voltaram como imagens geradas em código, com mapa de relevo, e o modo apresentação (tecla H) ainda mostra as coordenadas UV. Por cima de tudo, um pós-processamento dá brilho às luzes fortes, corrige a cor e põe vinheta.

## 9. Divisão do trabalho, problemas e soluções

O grupo dividiu o jogo em seis áreas, cada uma com um responsável e um conjunto de arquivos. A tabela abaixo mostra o que cada área entregou. Nas subseções, os problemas que apareceram e como foram resolvidos, conforme o histórico do repositório.

| Área | Responsável | O que entregou |
| --- | --- | --- |
| 1. Núcleo e combate do jogador | Guilherme Pombo | Estados do jogo, Rafael em 1ª pessoa, 8 armas e acessórios, habilidades, medo e pressão, som e música |
| 2. Inimigos e chefes | João Pedro Carneiro da Costa | 6 zumbis, 4 chefes, ataques especiais, ninhos e balanceamento das fases |
| 3. Base e gestão | Davi Friggi | Forte andável, estações e melhorias, mapa do Rio e missões, equipamento, Reconquista e save |
| 4. História e interface | Felipe Zanata | Diálogos, dilemas, medidores, finais, cutscenes, narração, menus, HUD e identidade visual |
| 5. Arte dos personagens | João Pedro Navarro Okita | Elenco com figurino, visual dos zumbis e chefes, Caramelo, animações e modelos das armas |
| 6. Cenários, luzes e texturas | João Pedro Soldera | 6 mapas, prédios por bairro, peças de rua, texturas, iluminação assada e pós-processamento |

### Área 1 · Núcleo e combate (Guilherme Pombo)

| Problema | Solução |
| --- | --- |
| O jogo travava quando surgia um zumbi novo na onda: o shader era compilado na hora | Os zumbis passaram a ser pré-compilados na carga, as peças e os materiais foram divididos e a sombra ficou só nos zumbis mais perto |
| Com muitos tiros seguidos, o som engasgava | Os tiros e as vozes dos zumbis são montados uma vez na carga (`SomBanco.js`) e tocados como buffer |
| Em notebooks, o navegador rodava o jogo na placa integrada e ficava lento | O jogo pede a placa dedicada, detecta a placa integrada e baixa a qualidade sozinho, com resolução dinâmica na fase e na base |
| O combate virava "andar para trás atirando" | Sistema de pressão: reforços pelas costas, sustos, agarrão e munição contada |

### Área 2 · Inimigos e chefes (João Pedro Carneiro da Costa)

| Problema | Solução |
| --- | --- |
| O Maracanã ficava injogável: os ninhos soltavam hordas demais ao mesmo tempo | Um ninho só solta a horda com menos de 22 zumbis vivos, nunca dois em menos de 20 s, e fica 40 s quieto depois. O Maracanã ficou com 3 ninhos e hordas de 4 |
| Objetivos, ninhos e zumbis às vezes nasciam dentro de prédios fechados, sem como chegar | O mapa calcula a área andável a partir do começo, com a mesma colisão do jogo, e descarta os pontos fora dela |
| O Vilela chefe aparecia sem os braços | A animação de pessoa lia o objeto do zumbi no lugar errado e gerava NaN nos braços. O dono da malha passou para um campo próprio (`userData.entidade`) |

### Área 3 · Base e gestão (Davi Friggi)

| Problema | Solução |
| --- | --- |
| Depois de vencer o Cristo, o jogo voltava para a base e mandava para o Cristo de novo, sem final | Vencer a fase 6 toca o final escolhido e o placar da campanha. O dilema da véspera passou para antes da missão |
| O briefing no mapa do Rio nem sempre enquadrava o bairro de destino | A câmera do mapa passou a ir até a região do destino e manter o alvo na tela |
| A bancada de armas e as estrelas das fases mexiam na confiança de Marcos e Helena, e o final ficava difícil de entender | Agora só os dilemas, o prólogo e a estação de cada um contam. O placar explica o resultado |

### Área 4 · História e interface (Felipe Zanata)

| Problema | Solução |
| --- | --- |
| O jogador ia para as fases sem saber por quê (furos na história) | Cada fase ganhou um briefing de história no mapa do Rio, e as falas foram revisadas para fechar os furos |
| Um jogador apoiou só a Helena e o Marcos sobreviveu mesmo assim | A regra foi corrigida (item da área 3), ganhou testes automáticos e o placar passou a mostrar "Por que esse final" |
| A câmera das cutscenes às vezes ficava tapada por um cone, um banco ou um poste | Antes de cada plano, o jogo testa se a vista até o rosto está livre e escolhe o lado menos tapado |
| O final era só narrado e parecia fraco | O final no Corcovado passou a mostrar a ação: horda na escadaria, quem fica para trás sai de cena e o sol nasce quando o sinal sai |

### Área 5 · Arte dos personagens (João Pedro Navarro Okita)

| Problema | Solução |
| --- | --- |
| O estilo dos personagens não convencia | No mesmo dia testamos personagens em blocos e rostos em pixel art. Nenhum dos dois ficou melhor, e voltamos à versão em peças arredondadas, somando detalhe por cima |
| A camisa aparecia por cima e pelos lados da jaqueta | A jaqueta ganhou laterais e ombros |
| O Caramelo saía do campo de visão e não dava para olhar para ele | Ele passou a sentar à vista quando o Rafael para |

### Área 6 · Cenários, luzes e texturas (João Pedro Soldera)

| Problema | Solução |
| --- | --- |
| Tela preta ao entrar numa fase | A varanda com grade usava uma variável fora do alcance. Corrigido em 29/10 |
| Dezenas de luzes de postes e fogo pesavam demais | Iluminação assada na carga, no estilo dos jogos leves de navegador |
| Prédios de fundo apareciam nas quinas do mapa | Os prédios de fundo foram tirados das quinas |
| As texturas em imagem da entrega 3 tinham ficado de fora do jogo final | Voltaram como imagens geradas em código, com relevo, e o painel H mostra as coordenadas UV |
| A escadaria do palco do Cristo ficava enterrada na plataforma | A plataforma e a mureta foram abertas no vão da escada |

## 10. Testes

A lógica da história (`StorySystem`) é pura, sem three.js nem DOM, e tem testes automáticos em Node (`tests/story.test.mjs`): os quatro finais, a regra dos medidores, o caso de apoiar só um dos dois e as deixas da cena final. Para rodar:

```bash
node --test tests/story.test.mjs
```

As cenas foram conferidas com prints, sem som, a cada mudança de visual.

## 11. Arquivos

```
index.html, style.css
src/
├── main.js        fluxo da campanha: menu, prólogo, base, mapa do Rio, fase, finais e placar
├── core/          loop e troca de cena, entrada, câmera, pós-processamento, qualidade e som
├── scenes/        menu, base, mapa do Rio, fase, cutscenes, placar e os palcos das cenas
├── entities/      humanoide, Rafael, zumbis, Caramelo, armas e acessórios
├── systems/       história, missão, ondas, Reconquista, pressão, save e habilidades
├── data/          fases, zumbis, armas, base e o texto da história
├── world/         mapas e kit de peças, luzes e texturas
└── ui/            HUD, menus, diálogo e identidade visual
assets/            texturas e as vozes das cutscenes
tests/             testes da história
docs/              documento de design (GDD) e a história
```

## 12. Agradecimento

Obrigado por jogar Rio Zero.
