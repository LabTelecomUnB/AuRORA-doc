# Solução de problemas

Comece pela mensagem apresentada e pelo horário da **Última leitura** da antena. Em seguida, procure a situação correspondente nas tabelas abaixo. Para relacionar o aviso ao resultado de uma operação, consulte o [histórico e o diagnóstico](historico-diagnostico.md).

## Acesso e atualização

| Situação | Como proceder |
| --- | --- |
| **Usuário ou senha inválidos** | Confira o e-mail, use a recuperação de senha e solicite ao administrador a verificação de conta ativa. |
| Link de recuperação inválido ou expirado | Solicite outro link e use o mais recente. Veja [Acesso e sessão](acesso.md). |
| **Acesso negado** ou opção administrativa ausente | Confira seu perfil no menu da conta. Solicite ao administrador a avaliação do acesso necessário. |
| **Sua sessão expirou** | Entre novamente e confira o estado atual da operação antes de reenviar comandos. |
| **A cada 5 segundos** no indicador de atualização | O acompanhamento ao vivo está indisponível e a tela consulta os dados periodicamente. Confira também a última leitura: a atualização da tela e a comunicação com a antena são indicadores diferentes. |
| **Leitura desatualizada** ou ausência de telemetria | Aguarde uma leitura recente. Se persistir, informe ao responsável a antena e o horário da última leitura para verificar a comunicação com o controlador. |
| Meteorologia desatualizada ou indisponível | Observe o horário da medição. A informação pode ser a última observação válida; solicite a verificação se a indisponibilidade persistir. |

## Controle da antena

| Situação | Como proceder |
| --- | --- |
| Antena **Bloqueada** | Leia o motivo. Somente um administrador pode liberar o uso após verificar a condição. |
| Antena **Falha** | Abra **Diagnóstico**, identifique os indicadores fora do normal e solicite a verificação do equipamento. |
| Movimento indisponível por motores desabilitados | Confira os eixos e use o controle de motores descrito em [Controle manual](controle.md), quando apropriado. |
| Antena em rastreamento ativo | Acompanhe a sessão. Para assumir o controle manual, interrompa o rastreamento e aguarde a confirmação da parada. |
| Valor fora do intervalo permitido | Corrija posição, incremento ou velocidade usando os limites exibidos no formulário. Um incremento é aplicado à posição atual. |
| **Comando aceito. Aguardando confirmação do controlador.** | Acompanhe a posição, o movimento e o histórico. O aceite do pedido não confirma que o destino foi alcançado. |
| **A leitura do controlador não confirmou o resultado** | Confira a posição e o estado atual no diagnóstico e registre a mensagem da falha antes de solicitar uma nova operação. |
| Solicitação de parada aceita, mas há movimento ou leitura antiga | Continue acompanhando a telemetria e acione o responsável pela operação. A mensagem de aceite não confirma a parada física. |
| Alarme de driver ou posição fora de sincronismo | Solicite a verificação do conjunto e da posição real. A redefinição do driver não substitui a calibração. |

[![Diagnóstico de uma antena com alarme no driver do eixo de azimute](../assets/images/manual/diagnostico.png)](../assets/images/manual/diagnostico.png)

*Exemplo de falha simulada. Identifique o eixo e a indicação apresentada ao comunicar o problema.*

## Passagens e rastreamentos

Uma passagem pode ter impedimentos para agendar ou pendências que precisam ser resolvidas antes do início. Leia a mensagem completa para identificar o caso e siga as orientações de [verificação do rastreamento](rastreamentos.md#entender-as-verificacoes-e-pendencias).

| Situação | Como proceder |
| --- | --- |
| Não há passagens na consulta | Confira satélite, antena, data e localização cadastrada. Em **Hoje**, a consulta considera as próximas 24 horas. |
| Dados orbitais indisponíveis ou desatualizados | Informe ao responsável o satélite e seu número NORAD. A previsão depende da disponibilidade e da atualidade dos dados orbitais. |
| A antena já tem rastreamento no horário | Consulte a agenda e escolha outra passagem ou antena. Um cancelamento durante a execução pode continuar reservando o restante da janela. |
| Antena precisa ser calibrada | Solicite a um administrador a conferência da posição real e a calibração antes da preparação da passagem. |
| Relógio do controlador defasado | Solicite ao administrador o ajuste em **Configuração** e confira se a pendência foi resolvida. |
| Passagem fora do alcance de apontamento | A trajetória não cabe nos limites de azimute ou elevação configurados na antena. Uma passagem que cruza o norte é aceita quando cabe nesses limites. Escolha outra passagem ou equipamento compatível. |
| Passagem exige mais velocidade do que a antena alcança | Entre dois pontos da trajetória, um eixo precisaria girar mais rápido do que a velocidade máxima configurada. É comum em passagens perto do zênite. Escolha outra passagem ou equipamento compatível. |
| Passagem começa cedo demais | Escolha uma passagem com tempo suficiente para a preparação. |
| Antena ocupada, sem comunicação, em falha ou com o buffer de trajetória sem espaço na preparação | Resolva a condição antes do início da janela. A sessão pode falhar se não conseguir iniciar a tempo. |
| Sessão **Falhou** | Abra seu detalhe, leia **Motivo da falha** e confira o estado da antena. O agendamento não garante a execução. |

## Informações para solicitar ajuda

Ao encaminhar um problema ao responsável pelo laboratório, reúna:

- Nome da antena e endereço do controlador exibido na interface.
- Data, horário e fuso utilizados.
- Ação solicitada e mensagem apresentada.
- Horário da última leitura e indicadores de movimento, comunicação e falha.
- Satélite, número NORAD e janela da passagem, quando houver rastreamento.
- Screenshot do estado observado e, quando disponível, referência da sessão ou do evento de auditoria.

Não inclua senhas nem links de recuperação nas informações compartilhadas. O administrador pode complementar a análise consultando a [auditoria](auditoria.md).
