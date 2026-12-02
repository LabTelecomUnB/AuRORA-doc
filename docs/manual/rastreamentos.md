# Agendamento e acompanhamento de rastreamentos

Um rastreamento reserva uma antena para acompanhar a trajetória prevista de um satélite durante uma passagem. O fluxo começa em **Satélites** e pode ser acompanhado pela página **Rastreamentos**.

**Pré-requisitos:** estar conectado, escolher uma antena e um satélite habilitado e consultar uma passagem futura. Veja como fazer essa seleção em [Satélites e previsão de passagens](satelites.md).

## Agendar uma passagem

1. Em **Satélites**, selecione a antena, o satélite e a passagem desejada.
2. Clique em **Agendar**. A janela **Agendar rastreamento** apresenta o satélite, a data, a janela da passagem, a duração, a elevação máxima e o horário previsto de preparação.
3. Confira o campo **Antena**. Se escolher outra antena nessa janela, aguarde a atualização da trajetória e das verificações antes de continuar.
4. Revise a prévia da trajetória e cada item das verificações: **Antena operacional**, **Horário livre na antena**, **Dados orbitais atualizados**, **Dentro do alcance de apontamento**, **Margem para preparar** e **Antena calibrada**.
5. Leia as mensagens associadas aos avisos ou impedimentos. Resolva os impedimentos antes de enviar a solicitação.
6. Quando o agendamento estiver permitido, clique em **Agendar**.
7. Aguarde a mensagem **Rastreamento agendado**, que confirma o satélite e a antena escolhidos.
8. Abra **Rastreamentos** e consulte a data da passagem para conferir a sessão criada.

Após a confirmação, a sessão aparece na agenda como **Agendado**. Nesse momento, a operação está reservada; a preparação e o movimento ocorrerão depois, conforme o horário e as condições da antena.

[![Janela Agendar rastreamento com resumo da passagem, antena, prévia da trajetória e verificações](../assets/images/manual/rastreamento-agendamento.png)](../assets/images/manual/rastreamento-agendamento.png)

*Confira o horário de preparação e todos os itens antes de confirmar o agendamento.*

Use **Cancelar** para fechar a janela sem criar uma sessão. O botão **Agendar passagem**, na página **Rastreamentos**, leva ao catálogo de satélites para escolher uma passagem.

## Entender as verificações e pendências

Algumas condições impedem reservar a passagem; outras permitem agendar, mas precisam ser resolvidas antes da execução. As indicações da janela ajudam a distinguir esses casos:

| Indicação | Significado | Ação |
| --- | --- | --- |
| Marca de confirmação | O item está atendido na verificação atual. | Prossiga com a revisão dos demais itens. |
| Aviso com triângulo | Existe uma pendência que permite agendar, mas impede iniciar enquanto permanecer. | Combine sua resolução antes do horário de preparação. |
| Impedimento com cruz e **Não é possível agendar** | A condição impede criar a sessão; **Agendar** fica indisponível. | Corrija a causa ou escolha outra passagem ou antena. |

[![Verificações de uma passagem com pendências e mensagens que orientam a decisão de agendar](../assets/images/manual/rastreamento-pendencias.png)](../assets/images/manual/rastreamento-pendencias.png)

*Leia a causa de cada item; uma passagem permitida para agendamento ainda pode exigir preparação da antena.*

Uma calibração pendente, relógio defasado, falha, indisponibilidade de comunicação, buffer de trajetória sem espaço ou outra operação em andamento podem permitir a reserva, mas precisam estar resolvidos para o início. A calibração e o ajuste do relógio são [operações administrativas](configuracao-controlador.md).

Bloqueio da antena, conflito de horário, dados orbitais desatualizados, passagem fora do alcance de apontamento, passagem que exige mais velocidade do que a antena alcança ou pouca antecedência podem impedir o agendamento. Siga a causa exibida pela interface; trocar a antena ou a passagem exige uma nova revisão.

> **Pronto para agendar** indica que a reserva é permitida. Confira também os avisos dos itens. O sistema verifica novamente o estado da antena antes da passagem; todas as pendências precisam estar resolvidas para iniciar.

Se aparecer **Não foi possível verificar a passagem**, aguarde uma nova consulta ou feche e reabra o agendamento. Prossiga somente após obter as verificações. Caso o envio retorne erro, consulte a agenda antes de tentar novamente, pois a sessão pode ter sido criada.

## Consultar a agenda

1. Abra **Rastreamentos** no menu principal.
2. Escolha a **Data** desejada.
3. Abra os filtros para selecionar uma **Antena**, um **Satélite** ou um **Estado**. Use **Limpar filtros** para voltar à consulta sem essas restrições.
4. Consulte a **Linha do tempo do dia**, disponível em telas maiores, e a lista **Rastreamentos do dia**. As sessões mostram a antena, o satélite, o horário, a duração e o estado.
5. Selecione uma sessão na linha do tempo ou na lista para abrir seus detalhes.

A agenda apresenta as sessões da data e dos filtros escolhidos. Se ela estiver vazia, revise os filtros antes de concluir que não há rastreamentos.

[![Agenda de rastreamentos com filtros, linha do tempo por antena e sessões do dia](../assets/images/manual/rastreamentos-agenda.png)](../assets/images/manual/rastreamentos-agenda.png)

*A agenda reúne as sessões por data; abra uma sessão para acompanhar a operação.*

Os horários seguem o fuso do navegador. Confira a data ao procurar uma passagem próxima da meia-noite.

## Acompanhar uma sessão

1. Abra a sessão pela agenda ou pela ação **Ver rastreamento** em uma passagem já agendada.
2. Confira o satélite, a antena e a data no cabeçalho.
3. Consulte **Etapas** para acompanhar o agendamento, a preparação, o rastreamento e o encerramento. Horários marcados como **previsto** representam o planejamento.
4. Observe a **Trajetória**. Durante uma operação ativa, o gráfico distingue o trecho planejado correspondente ao tempo já transcorrido e o trecho restante. Quando há telemetria disponível, também apresenta a posição informada pela antena.
5. Em **Resumo**, confira a janela, a duração, a elevação máxima, quem agendou a sessão e quando ela foi criada.
6. Use **Abrir antena** para consultar a visão geral, os alertas e o diagnóstico do equipamento.

[![Detalhe de uma sessão com trajetória, etapas da operação e resumo do rastreamento](../assets/images/manual/rastreamento-detalhe.png)](../assets/images/manual/rastreamento-detalhe.png)

*O detalhe reúne o planejamento e o estado atual da sessão.*

| Estado | O que significa para o operador |
| --- | --- |
| **Agendado** | A passagem está reservada e aguarda a preparação. |
| **Preparando** | O sistema iniciou a preparação da antena e da trajetória. |
| **Em execução** | A antena está executando o seguimento da passagem. |
| **Concluído** | A execução terminou com confirmação de conclusão. |
| **Falhou** | A operação não pôde iniciar ou terminar como previsto. Confira **Motivo da falha**. |
| **Cancelado** | A sessão foi cancelada antes do início ou interrompida e encerrada. |

Durante a execução, a tela apresenta o tempo restante. O avanço do horário ou da barra de progresso não substitui o estado final: aguarde **Concluído**, **Falhou** ou **Cancelado** para conhecer o resultado.

## Cancelar ou interromper

1. Abra a sessão na agenda.
2. Confira a antena, o satélite, a data e o estado para identificar a operação correta.
3. Se a sessão estiver **Agendado** ou **Preparando**, clique em **Cancelar rastreamento**. Se estiver **Em execução**, clique em **Interromper**.
4. Aguarde a atualização do estado e confira o encerramento. Se a antena já estiver em operação, a solicitação aciona a parada; o clique não confirma que o equipamento parou fisicamente.
5. Abra a antena para conferir o movimento e a atualização da telemetria. Em caso de dúvida, consulte [Controle manual](controle.md) e [Histórico e diagnóstico](historico-diagnostico.md).

O resultado depende da etapa da sessão: uma sessão futura é cancelada, enquanto uma sessão iniciada só termina após a confirmação da parada. Depois de encerrada, ela permanece disponível para consulta e deixa de apresentar a ação de cancelamento.

Uma sessão interrompida durante a execução pode continuar reservando o restante de sua janela. Se um novo agendamento for recusado por conflito, confira a janela anterior e a mensagem exibida.

## Se o rastreamento falhar

Abra a sessão e leia **Motivo da falha** antes de enviar outro comando. Verifique também os alertas da antena. Como uma antena ocupada, dados orbitais indisponíveis e uma falha do controlador exigem providências diferentes, consulte a situação correspondente em [Solução de problemas](problemas.md). Ao encaminhar o caso ao responsável, inclua data, horário, antena, satélite e a mensagem apresentada.
