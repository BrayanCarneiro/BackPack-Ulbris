# Perfil do aventureiro

Interface implementada em 30/11/2026, agora com **Resumo, Estatísticas e Histórico reais para contas**.
A proposta considera o ciclo
atual do Ulbris: jornadas, Arthur, organização de equipamentos, fusões e infinito.

## Abas implementadas

| Aba | Conteúdo e interação |
| --- | --- |
| Resumo | Totais da carreira, última aventura e conquistas em destaque; atalhos para histórico e conquistas. |
| Conquistas | Oito exemplos, com estado, categoria, condição, progresso e data; filtros por estado e categoria. |
| Histórico | Contas: jornadas reais paginadas, resultado, modo, datas, contadores, ouro e formação final com reserva. Visitantes: seis exemplos. |
| Estatísticas | Batalhas, vitórias, derrotas, empates, taxa de vitória, jornadas conquistadas e recordes. |
| Conta | Nome, data de criação, personagem e saída da conta; visitante pode retornar ao acesso. |

O acesso de visitante fica em **Explorar prévia do perfil**. Funciona também na
publicação estática quando não existe uma API. O fluxo de cadastro/login permanece
no painel existente. As abas suportam setas, Home e End; o painel usa rolagem
vertical em telas pequenas e acompanha os temas escuro/claro e a qualidade baixa.

## O que é real e o que é simulado

- Nome e data de criação são da conta autenticada. Visitantes recebem identidade
  explicitamente ilustrativa. O retrato continua sendo o Arthur existente.
- Exemplos de carreira estão em `src/data/profilePreview.js`, separados do serviço
  de autenticação e dos saves. Não são persistidos nem concedem recompensas.
- Para contas, Resumo e Estatísticas são calculados sobre todas as jornadas
  concluídas no banco, incluindo páginas ainda não abertas do Histórico. Empates
  entram no total de batalhas e no denominador da taxa de vitória. A meta de dez
  vitórias conta como conquistada mesmo se a jornada terminar em derrota no infinito.
- A última aventura usa a data de conclusão, independentemente da ordem de envio.
  Recordes mostram vitórias e rodadas por jornada; classes são agrupadas nos totais.
- Visitantes continuam com dados demonstrativos. Conquistas ainda são exemplos
  para todos. Resumo, Estatísticas e Histórico reais têm estados vazio, carregando,
  erro e nova tentativa, sem substituir falhas por exemplos.
- A formação real aparece em grade 8×8, com legenda numerada, nomes, posições,
  rotações, mochilas equipadas e reserva. É consulta, sem reabrir partidas.
- Os detalhes também mostram maior dano causado em um golpe e total de dano
  recebido na jornada. Registros antigos sem contagem mostram `—`; contagens
  parciais indicam quantas batalhas foram registradas, como na tela de vitória.

## Histórico local implementado

- `journey_history` usa chave única por conta e identificador da jornada. A API
  exige sessão e `X-Run-Owner`; outro jogador não pode ler ou gravar seus registros.
- O início e o identificador acompanham o save ativo. Saves antigos continuam
  aceitos; seu início aparece como não registrado, sem inventar uma data.
- A derrota é arquivada ao esgotar as vidas. Na décima vitória, a escolha
  **Terminar** arquiva; escolher infinito mantém a mesma jornada até seu fim.
- A formação é capturada antes de processar fusões na última batalha. O arquivo
  guarda definições das peças, posições, giros e reserva, além da formação da
  décima vitória quando existente. Mudanças futuras no catálogo não alteram essa
  cópia. Contadores e ouro final já incluem o resultado processado.
- Uma fila própria em `localStorage`, separada do save ativo e por conta, guarda
  resultados ainda não enviados. Começar outra jornada não substitui esses dados.
  Ao entrar novamente na mesma conta, o envio é repetido. Falhas de autenticação
  ou validação preservam a cópia e aparecem ao consultar o histórico.
- O servidor insere cada resultado uma única vez; tentativas idênticas retornam
  o registro existente. Resultado diferente para a mesma jornada recebe conflito.
- `GET /api/history?offset=0` lista 20 resumos por página, com `nextOffset`.
  `GET /api/history/:id` retorna os detalhes. `POST /api/history` recebe o save
  terminal versionado em `{ raw }`, validando dono, fase, contadores e formação.
- `GET /api/history/stats` exige a mesma sessão e dono e agrega os resumos de
  todas as jornadas da conta, sem carregar as mochilas. Retorna totais, recordes,
  jornadas no infinito, uso por classe e o resumo da última conclusão. A consulta
  tenta reenviar resultados pendentes antes de carregar os totais e avisa se ainda
  há registros aguardando envio. Uma conta nova recebe zeros e nenhuma última aventura.
- Histórico e jornadas ativas usam o mesmo SQLite local. A tabela nova é aditiva;
  contas e saves existentes não são apagados. Depois de confirmar o envio, limpar
  o navegador não remove o histórico do banco. Antes disso, apagar os dados do
  site remove também resultados ainda pendentes.
- Jornadas encerradas antes desta implementação não podem ser reconstruídas.
  Jornadas abandonadas/substituídas não contam como concluídas nesta entrega.
- Estes são resultados locais enviados pelo cliente, com validação estrutural.
  Ainda não há reprodução das compras e do combate no servidor; o arquivo não
  serve como resultado competitivo oficial. Também não há log de cada batalha
  ou de cada fusão — essa coleta será necessária para certas conquistas.

## Próximas entregas para concluir o perfil real

1. Concluído: calcular Resumo e Estatísticas a partir de todo o histórico real.
2. Registrar eventos de batalha/fusão necessários às conquistas, mesmo se o item for vendido.
3. Calcular conquistas e progresso no servidor; definir catálogo definitivo e recompensas.
4. Permitir editar apresentação, título e avatar com persistência e validação.
5. Implementar recuperação de acesso e definir visibilidade pública/privada.

Ranking e PvP dependem de seus modos reais; não há posição competitiva inventada
no perfil atual. Nível e experiência também dependem de regras de progressão ainda
não definidas. Datas e condições de conquista atuais são apenas propostas visuais.

## Verificação

`npm test`, `npm run build` e `node scripts/smoke-accounts.mjs`.
O smoke usa banco temporário e Edge headless para conferir acesso de visitante,
abas, filtros, expansão de jornadas, navegação por teclado, ausência de rolagem
horizontal em 1440×900, 320×568, 390×844 e 844×390, além dos fluxos existentes de
contas e isolamento de saves. Também conclui uma jornada pelo fluxo da tela de
resultado com a API de histórico bloqueada, reenvia o registro, consulta mochila
e reserva e confirma a recuperação após limpar o armazenamento do navegador.
Isso não substitui testes em celulares reais.
