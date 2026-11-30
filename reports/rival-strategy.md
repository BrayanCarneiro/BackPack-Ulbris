# Rivais com sinergias a partir da rodada 8

Implementado em 30/11/2026. Atributos dos itens, receitas, passiva de Arthur e
curva de dificuldade foram preservados. A mudança está nas decisões de compra,
venda e organização dos rivais do nível Normal ou superior. Fácil e Muito fácil
mantêm a política simplificada sem estrelas.

## Decisões da IA

- Até a rodada 7, o fluxo anterior permanece. Na oitava, o rival escolhe um
  estilo que aproveita as armas que conseguiu comprar: baluarte (lança e espadas
  pesadas), fogo (adagas e queimadura), machados ou evolução de espadas.
  A preferência varia entre grupos e perfis e desempata estilos compatíveis.
- Cada compra considera a mochila completa, o consumo conjunto de estamina,
  precisão, crítico, dano sob pressão de bloqueios, queimadura, sangramento,
  armaduras, geração, cura, resistência, fadiga e melhorias por fusão.
- A avaliação usa a construção de atributos do próprio motor de combate.
  Projeta uma luta de 20 segundos para estimar energia e dano e acrescenta uma
  avaliação de sobrevivência e fadiga. É uma heurística, não uma simulação exata
  da luta nem um modelo treinado. Não consulta a mochila do jogador.
- Suportes só recebem valor de combate quando suas estrelas atingem alvos
  compatíveis. Celeridade respeita o teto real do motor; poções de vigor ganham
  valor quando a demanda de energia supera a oferta. Armaduras encostadas nas
  armas entram pelo bônus real de Arthur.
- O organizador compara a disposição existente e até três ordens de montagem,
  testando posições e quatro giros legais. Mantém identidades, formatos e Juramento.
  Ingredientes conectados recebem crédito e o Ferro pode priorizar evoluções de
  armas em vez de ser consumido primeiro por um escudo vizinho.
- Compras podem incluir a venda de uma peça anterior. As ações usam `buy`,
  `sell` e `reroll` da sessão real; não surgem itens exclusivos de fusão na loja.
  A partir da oitava rodada, o saldo acumulado pode financiar melhorias. Normal
  permite até quatro renovações; níveis com limites maiores preservam esses limites.
- A busca limita a 28 decisões por loja, até duas armas e limites por tipo de
  suporte. O cache de geometria é limitado a 96 entradas e não contém dados de
  identidade das peças. O cache de carreiras e o limite de 30 rodadas de treino
  continuam limitando a geração de inimigos distantes.

## Comparação final

A referência anterior foi capturada antes de alterar a IA e está preservada em
`rival-strategy-before.json`. O arquivo `rival-strategy-after.json` guarda as
mochilas finais, métricas e resultados da implementação aplicada.

São seis grupos de adversários, nas rodadas 7, 8, 9, 10, 15 e 20. Até a décima
rodada, a dificuldade é Normal (3); nas rodadas 15 e 20, é Médio difícil (5),
compatível com o primeiro trecho do infinito. Cada mochila nova enfrenta a antiga
do mesmo grupo, rodada e dificuldade, com 20 sementes e os dois lados invertidos:
240 combates por rodada, 1.440 ao todo. A rodada 7 serve de controle; suas seis
mochilas são exatamente iguais às anteriores, verificadas pelo script.

| Rodada | Vitórias da IA nova | Derrotas | Empates |
| --- | ---: | ---: | ---: |
| 8 | 207/240 (86,25%) | 16 | 17 |
| 9 | 206/240 (85,83%) | 0 | 34 |
| 10 | 240/240 (100%) | 0 | 0 |
| 15 | 207/240 (86,25%) | 32 | 1 |
| 20 | 240/240 (100%) | 0 | 0 |

Foram 1.100 vitórias, 48 derrotas e 52 empates nos 1.200 combates das rodadas
alteradas. Isso demonstra maior força contra as formações anteriores desta
amostra; não é a taxa de derrota de jogadores humanos. Sementes repetidas,
mochilas compartilhadas e lados invertidos não são observações independentes.
Seis grupos não cobrem todos os 32 grupos do jogo.

Na rodada 10, os suportes ofensivos ativos por mochila passaram de
0,67 para 1,83; o ouro restante da IA nova foi 3,17 em média. Na rodada 20,
foram 3,17 suportes ativos em média, com uso real de cristais e equipamentos
defensivos para sobreviver à fadiga. O painel antigo já continha muitos itens
defensivos; só aumentar armadura não era suficiente para vencê-lo.

A geração de todos os 36 registros, com suas carreiras e lutas de treino,
levou aproximadamente 35 segundos no ambiente local, contra 14 segundos da
referência. Isso não é o tempo de um clique nem uma medição de FPS ou celular.
As carreiras são reutilizadas ao consultar novamente o mesmo rival.

## Verificação

- Testes específicos: posição legal de lança e armaduras, estrelas de celeridade,
  fusão de adagas de fogo, suporte de energia, venda/compra com saldo reproduzível,
  isolamento do cache, escolha de estilo e receita da Espada Grande.
- Auditoria dos 32 grupos reproduz ofertas, compras, vendas, renda, posições e
  fusões através de batalhas reais de treino até as rodadas 9, 10 e 11.
- `npm test`, `npm run build` e `node scripts/smoke-endless.mjs` verificam a suíte,
  produção e entrada em batalha/infinito no navegador.

Para repetir a comparação usando a referência preservada:

```powershell
node scripts/benchmark-rival-strategy.mjs after
```

Ainda cabe validar a dificuldade com jogadores, especialmente a transição da
rodada 7 para a 8 e composições maduras com Excalibur. Esta bateria não demonstra
que todas as builds estão equilibradas nem que deixou de existir uma composição
capaz de dominar o infinito.
