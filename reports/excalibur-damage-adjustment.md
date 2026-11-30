# Excalibur: redução do dano base de 20 para 18

Aplicado em 30/11/2026. Redução de 10% no dano base, compartilhada por jogadores
e rivais. Receita, tamanho, precisão, recarga, estamina, crítico, Última Luz e
luz/armadura a cada quinto ataque mantêm seus valores.

Na mochila informada pelo jogador, duas Pedras de amolar e 10% da passiva de
Arthur produzem `(18 + 0,6) × 1,10 = 20,46` de dano por acerto normal, contra
22,66 anteriormente. Na arma sem bônus, ataques normais causam 18 e o quinto
ataque causa 23 antes de crítico, bloqueios e reduções.

## Comparação controlada

Foram comparados os danos base 20, 18 e 16, usando a mesma mochila legal do
jogador, as mesmas formações inimigas e as mesmas sementes. A mudança se aplica
às Excaliburs dos dois lados. As compras e posições dos rivais foram congeladas
com a IA e dano anteriores para isolar o efeito no combate.

Cada grupo disputa 20 sementes com lados invertidos. São 800 lutas por valor de
dano, totalizando 2.400 lutas. A Mochila do Cavaleiro foi considerada no quadrante
superior esquerdo, pois o jogador não informou as mochilas de suporte.

| Rodada / dificuldade | Grupos | Dano 20 | Dano 18 aplicado | Dano 16 exploratório |
| --- | ---: | ---: | ---: | ---: |
| 10 / Normal (3) | 6 | 240/240 (100%) | 240/240 (100%) | 240/240 (100%) |
| 20 / Médio difícil (5) | 6 | 158/240 (65,83%) | 130/240 (54,17%) | 99/240 (41,25%) |
| 30 / Difícil (6) | 4 | 106/160 (66,25%) | 94/160 (58,75%) | 81/160 (50,63%) |
| 60 / DEUS (9) | 4 | 158/160 (98,75%) | 150/160 (93,75%) | 137/160 (85,63%) |

As células mostram vitórias da mochila do jogador. Com dano 18, a rodada 60
teve oito derrotas e dois empates. Na rodada 20, a duração média passou de 34,38
para 40,54 segundos e a vida restante média caiu de 16,09 para 11,97.

Foi mantido 18 como primeiro ajuste moderado. A alternativa 16 reduz mais a
vantagem nesse painel, mas representa uma redução de 20% no dano base. Nenhuma
das duas alternativas demonstra equilíbrio geral: a mochila continua muito
forte na amostra de DEUS, e a geração madura dos rivais ainda precisa melhorar.
Não houve mudança adicional de dificuldade ou de outros efeitos nesta entrega.

Uma segunda conferência regenerou os rivais das rodadas 10 e 20 usando o dano
18 já aplicado, com seis grupos e 240 lutas por rodada. O resultado confirmou
240 vitórias na décima e 130 vitórias / 110 derrotas na vigésima. As compras
foram realmente refeitas com os atributos atuais nessa conferência.

## Validação e reprodução

- 332 testes passaram, incluindo dano real normal/imbuído, simetria, efeitos de
  Arthur, escolhas de fusão e auditoria econômica dos 32 grupos de rivais.
- `npm run build` passou; permanece o aviso anterior de tamanho do pacote Phaser.
- O servidor local foi conferido servindo o módulo com dano base 18. As fichas
  leem a mesma fonte de atributos do combate.
- `node scripts/compare-excalibur-damage.mjs` repete a comparação controlada,
  reutilizando `excalibur-damage-opponents.json` para preservar as formações.
- Resultados: `excalibur-damage-comparison.json` e `excalibur-damage-live.json`.

São testes de uma composição pronta, com quatro ou seis grupos, e não jornadas
completas. Não medem frequência de criação da espada ou taxa de vitória humana.
Sementes repetidas e lados invertidos não são observações independentes. Os
ajustes futuros precisam incluir outras composições e experiência dos jogadores.
