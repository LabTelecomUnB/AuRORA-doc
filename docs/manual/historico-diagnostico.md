# Histórico e diagnóstico

Use **Histórico** para consultar o que ocorreu com uma antena e **Diagnóstico** para examinar sua leitura atual. Ambas as abas estão disponíveis aos usuários autenticados.

## Consultar o histórico de posição

1. Abra **Antenas** e selecione o equipamento.
2. Abra **Histórico**.
3. Em **Histórico de posição**, escolha o **Intervalo**: **1 h**, **6 h** e **24 h** mostram o período que termina agora; **Dia** mostra um dia inteiro, de 00:00 a 24:00. A aba abre em **6 h**.
4. Com **Dia**, escolha a data no campo ou use **Dia anterior** e **Próximo dia** para percorrer os dias; **Hoje** volta ao dia atual.
5. Confira em **Exibindo** o período mostrado no gráfico.
6. Leia o gráfico: a faixa **Comando** no topo, **Azimute** no meio e **Elevação** embaixo compartilham o mesmo eixo de horário. Posicione o cursor em qualquer ponto para ver o horário, o azimute, a elevação e o comando daquele instante.

A posição só é registrada quando muda, então uma linha horizontal indica que a antena ficou parada. O gráfico começa pela última posição registrada antes do período e a mantém até o fim do período ou até o instante da consulta. A mensagem **Nenhuma posição registrada até o fim deste intervalo.** indica que não há registro algum até lá.

### Identificar o comando de cada trecho

A faixa **Comando** mostra, uma única vez, cada comando que explica um trecho da posição:

| Na faixa Comando | Significado |
| --- | --- |
| Trecho colorido | Período em que a posição resulta de um **Movimento manual** ou de um **Rastreamento**. Quando o trecho é largo o bastante, o rótulo mostra o tipo e quem pediu. |
| Marca estreita de **Calibração** | A posição salta porque o controlador passou a adotar os valores informados, sem movimento. |
| Sem trecho | **Sem comando registrado**: nenhum comando explica a posição, como em um deslocamento feito fora do sistema. |

A legenda ao lado de **Comando** identifica as cores. Os mesmos comandos aparecem na lista **Comandos**, mais abaixo na aba.

### Ampliar um trecho

- Arraste na horizontal sobre o gráfico para ampliar o trecho marcado.
- Selecione um trecho da faixa **Comando** para ampliar exatamente aquele movimento ou rastreamento.

**Exibindo** passa a mostrar o trecho ampliado. Use **Voltar** para desfazer a última ampliação e **Restaurar** para ver o intervalo inteiro. Trocar o intervalo ou o dia também mostra o novo período inteiro. A roda do mouse rola a página normalmente, mesmo com o cursor sobre o gráfico.

[![Aba Histórico com gráficos de azimute e elevação e filtros dos eventos da antena.](../assets/images/manual/historico.png)](../assets/images/manual/historico.png)

*Histórico de posição e eventos. A consulta reúne amostras de posição, falhas e comandos; o intervalo do gráfico é escolhido no topo da seção.*

## Consultar falhas e comandos

Na mesma aba, use o **Filtro** abaixo do gráfico:

| Filtro | Conteúdo apresentado |
| --- | --- |
| **Todos** | Seções **Falhas** e **Atividade**. |
| **Alertas** | Histórico de falhas detectadas na antena. |
| **Comandos** | Atividade dos comandos, com responsável, solicitação, estado e horário. |

### Acompanhar uma falha

1. Selecione **Alertas** ou **Todos**.
2. Localize o tipo de falha e o eixo afetado, quando houver.
3. Confira os instantes de detecção e encerramento. Quando disponíveis, compare as posições **Observada** e **esperada**.
4. Verifique se a ocorrência está **Ativa** ou **Encerrada**.
5. Use **Anterior** e **Próxima** caso a lista tenha várias páginas.

Use os horários e o estado da ocorrência para identificar quando a falha apareceu e se deixou de ser observada. Como ocorrências encerradas permanecem no histórico, a presença de uma falha na lista não significa que ela continua ativa.

### Confirmar o resultado de um comando

1. Selecione **Comandos** ou **Todos**.
2. Identifique a solicitação pelo responsável, pelo tipo de ação e pelo horário.
3. Leia o estado e, quando apresentado, o motivo de falha ou cancelamento.

| Estado | Como interpretar |
| --- | --- |
| **Pendente** | A solicitação foi registrada e aguarda execução. |
| **Em execução** | O comando está sendo executado ou aguardando a confirmação do equipamento. |
| **Concluída** | O resultado esperado foi confirmado pelo controlador. |
| **Falhou** | O comando não terminou com o resultado esperado. Leia o motivo junto ao estado. |
| **Cancelada** | A solicitação foi cancelada ou substituída/interrompida por uma parada. Confira o motivo. |

O estado permite distinguir um pedido aceito de uma operação concluída. Se ele permanecer **Em execução** sem novas leituras, verifique a comunicação antes de tentar outro comando.

Administradores também veem **Ver na auditoria**, que abre os registros da antena na [Auditoria](auditoria.md). O histórico de comandos e a auditoria têm funções diferentes: o primeiro acompanha as operações da antena; a segunda permite consultar as ações registradas no sistema.

## Examinar o diagnóstico atual

1. Na antena, abra **Diagnóstico**. A partir de um aviso de **Falha ativa** na **Visão geral**, você também pode usar **Ver diagnóstico**.
2. Leia o resumo no topo: **Todas as leituras estão normais.** ou a quantidade de leituras fora do normal, acompanhada dos itens afetados.
3. Confira as seções conforme a dúvida que está investigando.

| Seção | O que conferir |
| --- | --- |
| **Controlador** | Comunicação, data e hora, firmware, endereço, modo de funcionamento, alarmes globais, fim de curso e erro de configuração. Confira também se o relógio está adiantado ou atrasado em relação ao servidor. |
| **Percurso** | Estado do percurso, espaço disponível para pontos da trajetória e sincronismo. |
| **Azimute** e **Elevação** | Posições atual, desejada e de frenagem; velocidades; motor habilitado; movimento; direção; rampas; sincronismo; alarme do driver e sensores de fim de curso. |
| **Alimentação** | Tensões mínima, média e máxima medidas entre a leitura anterior e a atual. |

Relacione as leituras destacadas ao alerta ou à operação indisponível. Ao solicitar ajuda, inclua esses dados para que o responsável pelo equipamento possa investigar a mesma condição.

[![Aba Diagnóstico com resumo das leituras e dados do controlador e dos eixos.](../assets/images/manual/diagnostico.png)](../assets/images/manual/diagnostico.png)

*Diagnóstico da antena. As leituras destacadas indicam condições que precisam ser verificadas antes da próxima operação.*

**Sem telemetria do controlador** significa que não há uma leitura atual disponível para montar o diagnóstico. Confira a última leitura no cabeçalho e consulte [Solução de problemas](problemas.md). O histórico de posições e ocorrências continua sendo útil para investigar o que aconteceu antes da perda de comunicação.

O estado de um sensor ou alarme descreve o que o controlador reportou; mudar de aba ou atualizar a página não elimina a condição. Ajustes de relógio, calibração e configuração são realizados por administradores em [Configuração e manutenção](configuracao-controlador.md).

## Informações para encaminhar um problema

Ao solicitar ajuda ao administrador ou ao responsável técnico, informe o nome da antena, o horário da ocorrência, a ação solicitada, o estado do comando e o texto do alerta. Inclua o eixo afetado e a última leitura quando estiverem disponíveis. Esses dados ajudam a localizar a mesma ocorrência no histórico e na auditoria.
