# Satélites e previsão de passagens

Use a página **Satélites** para localizar um objeto do catálogo e examinar quando ele poderá ser acompanhado por uma antena. A previsão depende do satélite, da localização da antena e dos dados orbitais disponíveis.

**Pré-requisitos:** estar conectado e ter ao menos uma antena cadastrada e um satélite habilitado no catálogo. A inclusão e a habilitação de satélites são [operações administrativas](administracao-catalogo-usuarios.md).

## Consultar uma passagem

1. Abra **Satélites** no menu principal.
2. No seletor **Antena**, escolha a antena que será usada na observação.
3. Defina a **Data** no seletor ao lado da antena.
4. Na lista do catálogo, preencha **Buscar** com parte do nome ou com o número **NORAD**. Abra os filtros para restringir por **Órbita** ou **Disponibilidade**, se necessário.
5. Selecione o satélite na lista. Confira o nome, o número NORAD e a informação **Efeméride** no painel de detalhes.
6. Em **Próximas passagens**, selecione o horário desejado. A seleção atualiza o resumo da passagem e a visualização de **Trajetória**.
7. Confira **Início**, **Fim**, **Duração** e **Elevação máxima** antes de prosseguir para o agendamento.

Após a seleção, o resumo e as abas da trajetória mostram a passagem para a antena escolhida. Essa consulta não movimenta a antena nem cria um agendamento.

[![Catálogo de satélites com seleção de antena, horários de passagens e trajetória na aba Skyplot](../assets/images/manual/satelites-skyplot.png)](../assets/images/manual/satelites-skyplot.png)

*Catálogo e previsão: confira a antena e o horário selecionado antes de agendar.*

> Em **Hoje**, a previsão cobre as próximas 24 horas e pode incluir passagens de amanhã. Ao selecionar outra data, a consulta considera o dia escolhido. As datas e os horários seguem o fuso horário do navegador; confira o fuso do computador ao planejar uma operação.

A lista pode apresentar **Ver as passagens restantes** para mostrar mais horários. Use **Ocultar lista** para ampliar a área de detalhes e **Mostrar lista** para voltar à seleção de satélites.

## Interpretar as visualizações

As abas **Skyplot**, **Mapa** e **Elevação**, dentro de **Trajetória**, mostram aspectos diferentes da mesma passagem. Selecione o horário na tabela antes de comparar as abas.

### Skyplot

O Skyplot mostra o caminho previsto do satélite no céu visto da antena. A borda representa o horizonte e o centro representa o zênite, diretamente acima da antena. As indicações **N**, **L**, **S** e **O** orientam o azimute; quanto mais próximo do centro, maior a elevação.

Os pontos nas extremidades representam o início e o fim do arco previsto. Ao passar o cursor sobre os elementos do gráfico, a interface apresenta informações da trajetória. Para revisar os conceitos de azimute e elevação, consulte o [glossário](glossario.md).

### Mapa

1. Abra a aba **Mapa**.
2. Localize a estação correspondente à antena selecionada.
3. Compare o arco visível da passagem com a órbita completa e observe as marcações de horário.

O mapa representa a trilha do satélite sobre a superfície da Terra. Use-o para relacionar a passagem à localização da estação; o apontamento dos eixos deve ser interpretado no Skyplot e no perfil de elevação.

[![Trajetória da passagem sobre o mapa, com localização da estação e órbita do satélite](../assets/images/manual/satelites-mapa.png)](../assets/images/manual/satelites-mapa.png)

*A aba Mapa situa a passagem em relação à estação e à trilha orbital.*

### Elevação

1. Abra a aba **Elevação**.
2. Observe como a elevação varia entre o início e o fim da passagem.
3. Identifique o valor máximo e seu horário, indicados acima do pico do gráfico.

Use o perfil de elevação para identificar o intervalo da passagem e o momento em que o satélite estará mais alto no céu visto da antena.

[![Perfil de elevação da passagem com indicação do valor máximo e de seu horário](../assets/images/manual/satelites-elevacao.png)](../assets/images/manual/satelites-elevacao.png)

*A aba Elevação destaca a altura angular máxima e o horário em que ela ocorre.*

## Conferir os dados orbitais

A informação **Efeméride** indica a época dos dados orbitais usados na previsão, acompanhada da identificação **CelesTrak GP**. Como a época indica a referência temporal dos dados orbitais, ela pode ser diferente da data de agendamento da passagem.

Dados antigos podem impedir um novo agendamento. Se aparecer **Dados orbitais indisponíveis**, se a previsão falhar ou se as verificações indicarem dados desatualizados, consulte [Solução de problemas](problemas.md) e informe ao responsável o satélite, seu número NORAD e a antena escolhida.

## Prosseguir para o agendamento

Clique em **Agendar** na passagem escolhida e siga [Agendamento e acompanhamento de rastreamentos](rastreamentos.md). Se a passagem já tiver um rastreamento ativo associado, a ação pode aparecer como **Ver rastreamento**.

## Quando não aparecem passagens

| Mensagem ou situação | Como proceder |
| --- | --- |
| **Nenhum satélite encontrado.** | Revise a busca, os filtros de órbita e disponibilidade e a página atual do catálogo. |
| **Nenhuma antena cadastrada para calcular passagens.** | Solicite a um administrador o cadastro de uma antena com a localização correta. |
| **Nenhuma passagem prevista nas próximas 24 horas.** | Escolha outra data, outro satélite ou outra antena. |
| **Nenhuma passagem prevista neste dia.** | Confira a data e selecione outro dia, se apropriado. |
| **Satélite desabilitado: não pode ser escolhido em novos agendamentos.** | Solicite ao administrador a verificação do catálogo. Para consultar satélites desabilitados, use **Disponibilidade → Todas**. |
| **Não foi possível calcular as passagens.** | Confira a mensagem exibida, tente consultar novamente e encaminhe a falha ao responsável se persistir. |
