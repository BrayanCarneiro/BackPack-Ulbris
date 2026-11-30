# Mochila de Excalibur informada pelo jogador

Registro anterior à [redução do dano base para 18](excalibur-damage-adjustment.md).
Os números abaixo preservam o diagnóstico com dano base 20.

Diagnóstico em 30/11/2026. As 18 peças foram reproduzidas nas colunas, linhas
e giros informados, com verificação de colisão e suporte. A lista não incluía
as mochilas de suporte: foram usadas quatro mochilas 4×4 cobrindo a grade,
comparando cobertura neutra com a Mochila do Cavaleiro no quadrante inicial.
Esta última foi a hipótese utilizada na tabela abaixo.

## Atributos e interações

- Vida inicial: 46. Armadura inicial: 23,9, ou 23 com cobertura neutra.
- Excalibur: 22,66 de dano por acerto, 100% de precisão, 10% de crítico,
  multiplicador crítico de 1,5, recarga de 2,25 s e custo de 3 de estamina.
- As duas Pedras de amolar atingem a espada: `(20 + 0,6) × 1,10 = 22,66`.
  O Escudo de ferro e o Peitoral Vampírico encostam nela, dando 10% pela passiva.
- A Pedra da celeridade atinge a espada. Depois de gastar a reserva de energia,
  a regeneração de 1 de estamina/s limita a frequência sustentada dos ataques.
  Portanto, 22,66 / 2,25 não é o dano sustentado indefinido desta composição.
- A cada quinto ataque, a espada acrescenta luz e 5 de armadura. A Última Luz
  cura uma vez, e o Anel gera armadura uma vez ao acumular perda de vida.
- O Vampírico cura 20% da vida perdida por dano não letal. Duas Poções de vida
  e a Poção de vigor acrescentam sustentação, sem equivaler a cura infinita.
- O Cristal vermelho está apontando para o Peitoral Vampírico; não atinge a
  espada. A composição também não possui fonte de queimadura. Esse cristal
  não aumenta o dano da arma nesta disposição.

## Resultados contra os rivais atuais

Cada grupo foi testado com 20 sementes, dos dois lados da arena. O jogador
usou a mesma mochila pronta em todas as lutas, sem compras ou evolução.

| Rodada | Dificuldade | Grupos | Vitórias | Derrotas |
| --- | --- | ---: | ---: | ---: |
| 10 | Normal (3) | 6 | 240/240 (100%) | 0 |
| 20 | Médio difícil (5) | 6 | 158/240 (65,83%) | 82 |
| 30 | Difícil (6) | 4 | 106/160 (66,25%) | 54 |
| 60 | DEUS (9) | 4 | 158/160 (98,75%) | 2 |

A rodada 60 usa o limite atual de 30 rodadas de treinamento dos rivais. Os
grupos são estáveis por semente, mas mudar a dificuldade altera as compras e
fusões ao longo da carreira. Mais recursos não garantem uma formação melhor:
o resultado no nível DEUS reforça a necessidade de validar as composições,
além de simplesmente aumentar o orçamento.

Na rodada 20, 80 das 82 derrotas vieram dos dois grupos que também construíram
Excalibur. Contra os quatro restantes, o jogador venceu 158 de 160 vezes.
Esta amostra indica grande vantagem da arma sobre essas alternativas.

## Sensibilidade do dano

Experimento separado, alterando **somente a arma do jogador em memória**.
Os seis rivais da rodada 20 mantiveram seus atributos originais. Cada linha
tem 240 lutas com as mesmas sementes e lados invertidos.

| Arma do jogador | Vitórias | Derrotas | Empates |
| --- | ---: | ---: | ---: |
| Excalibur atual, dano base 20 | 158 | 82 | 0 |
| Excalibur com dano base 16 | 99 | 141 | 0 |
| Excalibur com dano base 14 | 58 | 178 | 4 |
| Espada Grande atual | 0 | 240 | 0 |

A troca pela Espada Grande muda também precisão, estamina e efeitos, e tem
outro custo de aquisição. Não é uma comparação de armas com investimento igual.
Os candidatos de dano também não representam um patch global: reduzir o dano
de todas as Excaliburs alteraria as armas dos rivais, ao contrário deste painel.

Nenhum atributo do jogo foi modificado. Os resultados não demonstram
invencibilidade matemática nem equilíbrio geral: cobrem poucos grupos e uma
única mochila pronta. Servem como cenário fixo para avaliar ajustes futuros.

Arquivos: `excalibur-backpack-diagnosis.json` e
`excalibur-backpack-sensitivity.json`. O diagnóstico principal pode ser repetido
com `node scripts/diagnose-excalibur-backpack.mjs`.
